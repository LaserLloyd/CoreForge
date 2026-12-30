  /* ---- Sums. A picture W x H lies with its middle at 0, 0. A state `s` says what is done to it: first turned by quarters
     (`turn`), then flipped, then turned by `angle`. x, y is the middle of the piece that is kept and w, h its size, in pixels
     of the picture as it lies then. The page and the worker both count with these. ---- */
  const START = { turn: 0, flipX: false, flipY: false, angle: 0, light: 0, contrast: 0, colour: 0, warmth: 0 };
  const within = (v, low, high) => Math.min(high, Math.max(low, v));
  const turnOf = (deg) => { const r = (deg * Math.PI) / 180; return [Math.cos(r), Math.sin(r)]; };
  const lying = (s, W, H) => (s.turn % 180 ? [H, W] : [W, H]);

  /** The canvas matrix from the picture to a place where one pixel is `k` large and its middle is at ox, oy. */
  function place(s, k, ox, oy) {
    const [cq, sq] = turnOf(s.turn).map(Math.round), [ca, sa] = turnOf(s.angle), fx = s.flipX ? -k : k, fy = s.flipY ? -k : k;
    return [ca * fx * cq - sa * fy * sq, sa * fx * cq + ca * fy * sq, -ca * fx * sq - sa * fy * cq, -sa * fx * sq + ca * fy * cq, ox, oy];
  }
  /** From a point on the screen back into the picture. */
  function back([a, b, c, d, e, f], x, y) { const n = a * d - b * c, u = x - e, v = y - f; return [(d * u - c * v) / n, (a * v - b * u) / n]; }

  /** How far the piece reaches in the picture's own directions, and where its middle is there. */
  function reach(s) {
    const [c, n] = turnOf(s.angle), up = Math.abs(n);
    return { ex: (s.w * c + s.h * up) / 2, ey: (s.w * up + s.h * c) / 2, x: c * s.x + n * s.y, y: c * s.y - n * s.x };
  }
  function inside(s, W, H) { const [w, h] = lying(s, W, H), r = reach(s); return Math.abs(r.x) + r.ex <= w / 2 + 1e-6 && Math.abs(r.y) + r.ey <= h / 2 + 1e-6; }
  /** The same piece moved, and made smaller where it must be, until it lies in the picture. */
  function fit(s, W, H) {
    const [w, h] = lying(s, W, H), r = reach(s), k = Math.min(1, w / 2 / r.ex, h / 2 / r.ey), [c, n] = turnOf(s.angle);
    const x = within(r.x, r.ex * k - w / 2, w / 2 - r.ex * k), y = within(r.y, r.ey * k - h / 2, h / 2 - r.ey * k);
    return Object.assign({}, s, { w: s.w * k, h: s.h * k, x: c * x - n * y, y: n * x + c * y });
  }
  /** As far from `s` towards `to` as the picture reaches. */
  function pull(s, to, W, H) {
    if (inside(to, W, H)) return to;
    const at = (k) => Object.assign({}, to, ...['x', 'y', 'w', 'h'].map((p) => ({ [p]: s[p] + (to[p] - s[p]) * k })));
    let low = 0, high = 1;
    for (let n = 0; n < 24; n++) { const mid = (low + high) / 2; if (inside(at(mid), W, H)) low = mid; else high = mid; }
    return at(low);
  }
  /** Width through height of a shape by name, or 0 where it is free. */
  function ratioOf(shape, s, W, H) {
    if (shape === 'original') { const [w, h] = lying(s, W, H); return w / h; }
    if (shape === 'square' || shape === 'circle') return 1;
    const [a, b] = String(shape).split(':').map(Number);
    return a / b || 0;
  }
  /** One edge or corner (hx, hy: -1, 0, 1) moved by dx, dy; the one across from it stays. */
  function stretch(s, hx, hy, dx, dy, ratio, W, H) {
    const go = (from, mx, my) => {
      let w = Math.max(1, from.w + hx * mx), h = Math.max(1, from.h + hy * my);
      if (ratio) { if (!hy || (hx && w / from.w > h / from.h)) h = w / ratio; else w = h * ratio; }
      return pull(from, Object.assign({}, from, { w, h, x: from.x + (hx * (w - from.w)) / 2, y: from.y + (hy * (h - from.h)) / 2 }), W, H);
    };
    // Free: one direction after the other, so that the one still moves where the other has come to the end.
    return ratio ? go(s, dx, dy) : go(go(s, dx, 0), 0, dy);
  }

  /** The sliders as one colour matrix: three rows of red, green, blue and what is added (0 to 255). null: nothing changed. */
  function matrixOf(s) {
    if (!s.light && !s.contrast && !s.colour && !s.warmth) return null;
    const c = 1 + s.contrast / 100, k = (1 + s.light / 100) * c, add = 127.5 * (1 - c), v = 1 + s.colour / 100, grey = [.2126, .7152, .0722];
    return [0, 1, 2].flatMap((row) => { const warm = 1 + ((1 - row) * s.warmth) / 400; return [...grey.map((g, n) => (g * (1 - v) + (n === row ? v : 0)) * k * warm), add * warm]; }).map((n) => Math.round(n * 1e5) / 1e5);
  }

  /** Plain numbers for a server, and back. x, y count from the corner of the picture as it lies after `turn`, the flips and `angle`. */
  function toNumbers(s, W, H) {
    const [w, h] = lying(s, W, H), [c, n] = turnOf(s.angle), up = Math.abs(n), round = Math.round;
    return { turn: s.turn, flipX: s.flipX, flipY: s.flipY, angle: s.angle, x: round((w * c + h * up - s.w) / 2 + s.x), y: round((w * up + h * c - s.h) / 2 + s.y), width: round(s.w), height: round(s.h),
      shape: s.shape, light: s.light, contrast: s.contrast, colour: s.colour, warmth: s.warmth, matrix: matrixOf(s), original: { width: W, height: H } };
  }
  function fromNumbers(e, W, H) {
    const s = Object.assign({}, START, { shape: 'free' }), given = e || {};
    Object.keys(s).forEach((key) => { if (given[key] !== undefined) s[key] = given[key]; });
    const [w, h] = lying(s, W, H), [c, n] = turnOf(s.angle), up = Math.abs(n), full = [w * c + h * up, w * up + h * c];
    s.whole = given.width === undefined;
    s.w = s.whole ? w : given.width; s.h = s.whole ? h : given.height;
    s.x = s.whole ? 0 : given.x + (s.w - full[0]) / 2; s.y = s.whole ? 0 : given.y + (s.h - full[1]) / 2;
    return fit(s, W, H);
  }
