  /* ---- Springs: what is soft or hangs follows a little later, and settles ----
     A mass on a spring that is held by something that moves: the head, or the shoulders. It lags behind when that starts, goes a little too far when it
     stops, and comes to rest. One spring for all of it: hair, ears, a tail, a scarf, an earring, a chest. Two ways to draw it: a piece that is cut out
     turns about the place where it hangs (bones.js), and a soft region of the picture is pulled along, all of it in the middle and nothing at its edge.

     hz: how often it would swing in a second; damp: 1 comes to rest without a swing. After 3 / (6.3 * hz * damp) seconds a twentieth is left, so every
     kind here is still within a second: longer looks like jelly. gain: how much of the movement it feels, sideways and up and down. far: the most it
     moves, as a share of its own length; it comes near that softly and never hits a wall. hang: 1 stays upright in the world when the head tilts.
     breath: how far a breath lifts it, as a share of its length. */
  const SPRINGS = {
    hair: { hz: 1.5, damp: .4, gain: [.8, .5], far: .1, hang: .5, breath: 0, on: 'head' },             // a wave or a lock: light, held along its side
    pigtail: { hz: 1.15, damp: .45, gain: [1.1, .5], far: .2, hang: .7, breath: 0, on: 'head' },       // long and heavy at the end: slow, and the tip comes last
    ear: { hz: 4.6, damp: .3, gain: [.5, .7], far: .16, hang: 0, breath: 0, on: 'head' },              // an animal's ear stands by itself: stiff, a short tremble
    tail: { hz: 1.3, damp: .42, gain: [1, .6], far: .22, hang: .3, breath: 0, on: 'body' },
    scarf: { hz: 1.3, damp: .55, gain: [.9, .5], far: .14, hang: .6, breath: .003, on: 'body' },       // cloth: the air stops it soon
    hood: { hz: 1.7, damp: .6, gain: [.5, .5], far: .06, hang: 0, breath: .004, on: 'body' },
    earring: { hz: 2.2, damp: .24, gain: [1, .4], far: .3, hang: 1, breath: 0, on: 'head' },           // a small pendulum: hardly any air, so the longest swing
    chest: { hz: 2.3, damp: .38, gain: [.45, 1], far: .05, hang: 0, breath: .012, on: 'body' },        // heavy and held on a broad base: it goes down and up more than sideways, and little of either
    soft: { hz: 1.9, damp: .45, gain: [.7, .8], far: .06, hang: 0, breath: .004, on: 'body' }          // anything else: a belly, a cheek, a cushion
  };
  const STEP = 1 / 240, SOFTS = 8;

  /* springOf(hz, damp).step(dt, goal, pull) → how far it is from where it would be without a spring, [x, y]. goal: where what holds it is; pull: where it
     would rest, counted from there. Steps of one length, and between two pictures the goal moves evenly: so it is the same at 30 and at 120 pictures a second. */
  function springOf(hz, damp) {
    const k = (2 * PI * hz) ** 2, d = 2 * damp * 2 * PI * hz; let at = null, v = [0, 0], was = null, left = 0, rests = true, off = [0, 0];
    const still = (goal, pull) => { was = [goal[0] + pull[0], goal[1] + pull[1]]; at = was.slice(); v = [0, 0]; left = 0; rests = true; off = pull.slice(); return off; };
    return {
      get rests() { return rests; }, reset() { at = null; },
      step(dt, goal, pull = [0, 0]) {
        const to = [goal[0] + pull[0], goal[1] + pull[1]]; if (!at || !(dt > 0) || dt > .4 || !(to[0] - to[0] === 0 && to[1] - to[1] === 0)) return still(goal.map((n) => num(n)), pull.map((n) => num(n)));
        const go = [(to[0] - was[0]) / dt, (to[1] - was[1]) / dt], from = was, before = left; left += dt; let n = 0;
        while (left >= STEP) { left -= STEP; n++; const t = n * STEP - before; for (let i = 0; i < 2; i++) { v[i] += (k * (from[i] + go[i] * t - at[i]) + d * (go[i] - v[i])) * STEP; at[i] += v[i] * STEP; } }
        was = to; const far = max(abs(at[0] - to[0]), abs(at[1] - to[1])), quick = max(abs(v[0]), abs(v[1]), abs(go[0]), abs(go[1])); rests = far < .02 && quick < .2; if (rests) return still(goal, pull);
        /* What is left of a step is carried on, or the picture would stand a little behind at some rates. */
        off = [0, 1].map((i) => at[i] + v[i] * left - to[i] + pull[i]); return off;
      }
    };
  }
  /* Near its most it goes on ever more slowly. */
  const within = (n, most) => (most > 0 ? most * Math.tanh(n / most) : 0);

  /* What moves a point of the picture: pose and body are the numbers bend.js gives the picture. Gives how far the point goes, [x, y], and how the head tilts. */
  function carried(on, at, f, size, pose, body) {
    const h = f.head, low = smooth(clamp((at[1] - f.neck[1] + h.w * .1) / (h.w * .75))); let x = body[0] * (1 - at[1] / size[1]) + body[3] * low, y = -(body[1] + body[2]) * low - pose[3] * smooth(clamp((at[1] - f.neck[1] + h.w * .125) / (h.w * .175)));
    if (on !== 'head') return [x, y, 0];
    const a = pose[2]; x += pose[0] * .8 - a * (at[1] - f.neck[1]); y += pose[1] * .8 + a * (at[0] - f.neck[0]); return [x, y, a];
  }

  /* A soft region: { at, size, turn, hold, kind, mask }. The weights of all of them lie in one small picture, twice four of them in its colours. */
  function softsOf(list, f, size) {
    const N = 192, items = list.map((s, n) => { const K = SPRINGS[s.kind], long = 2 * max(s.size[0], s.size[1]), slow = 1 - .07 * (s.beat || 0); return { s, n, K, long, on: s.on || K.on, spring: springOf(K.hz * slow / sqrt(s.weight), K.damp), now: [0, 0], most: long * K.far * s.lively, steep: 0 }; });
    let sheet = null;
    /* 1 in the middle, 0 at the edge without a corner anywhere, and 0 at the place that holds it. */
    const weight = (s, x, y) => { const c = cos(s.turn * PI / 180), w = sin(s.turn * PI / 180), dx = x - s.at[0], dy = y - s.at[1], r = Math.hypot((dx * c + dy * w) / s.size[0], (dy * c - dx * w) / s.size[1]); if (r >= 1) return 0; let k = smooth(1 - r) * (2 - smooth(1 - r)); if (s.hold) { const hx = s.at[0] - s.hold[0], hy = s.at[1] - s.hold[1], l = hx * hx + hy * hy; if (l > 1) k *= smooth(clamp(((x - s.hold[0]) * hx + (y - s.hold[1]) * hy) / l)); } return k; };
    function draw(pictures) {
      const c = canvasOf(N * 2, N), g = c.getContext('2d'), out = new Uint8Array(N * 2 * N * 4);
      items.forEach((q) => {
        const pic = q.s.mask && pictures[q.s.mask]; let m = null; if (pic) { g.clearRect(0, 0, N * 2, N); g.drawImage(pic, 0, 0, N, N); m = g.getImageData(0, 0, N, N).data; } const w = new Float32Array(N * N); let steep = 0;
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; w[i] = weight(q.s, (x + .5) / N * size[0], (y + .5) / N * size[1]) * (m ? m[i * 4] / 255 * m[i * 4 + 3] / 255 : 1); if (x) steep = max(steep, abs(w[i] - w[i - 1]) * N / size[0]); if (y) steep = max(steep, abs(w[i] - w[i - N]) * N / size[1]); out[(y * N * 2 + x + (q.n > 3 ? N : 0)) * 4 + q.n % 4] = round(w[i] * 255); }
        /* Where the weight falls quickly the picture would fold over itself: such a region moves less. */
        q.most = min(q.most, .55 / max(steep, 1e-6));
      });
      return { width: N * 2, height: N, data: out };
    }
    return {
      items, reset() { items.forEach((q) => { q.spring.reset(); q.now = [0, 0]; }); },
      step(dt, pose, body, breath, calm) {
        items.forEach((q) => {
          if (calm) { q.spring.reset(); q.now = [0, 0]; return; }
          const { s, K } = q, [x, y, a] = carried(q.on, s.hold || s.at, f, size, pose, body), down = s.hold ? s.at[1] - s.hold[1] : s.size[1], side = s.hold ? s.at[0] - s.hold[0] : 0, o = q.spring.step(dt, [x * K.gain[0], y * K.gain[1]], [a * down * K.hang, -a * side * K.hang - breath * K.breath * q.long]); q.now = [within(o[0], q.most), within(o[1], q.most)];
        });
        return items.map((q) => q.now);
      },
      /* The weights as a picture for the card, made once all masks are there. */
      sheet(pictures) { if (!sheet && items.every((q) => !q.s.mask || pictures[q.s.mask])) sheet = draw(pictures); return sheet; }
    };
  }

  /* The same for a piece that is cut out: its turn about `at`, how much longer it gets, and how much further the tip has turned. A long one bends: its tip
     follows its middle with a spring of its own. */
  function swingOf(b, f, size) {
    const K = SPRINGS[b.spring.kind], len = Math.hypot(b.tip[0] - b.at[0], b.tip[1] - b.at[1]), dir = [(b.tip[0] - b.at[0]) / len, (b.tip[1] - b.at[1]) / len], hz = K.hz / sqrt(b.spring.weight), mid = springOf(hz, K.damp), tip = springOf(hz * .8, K.damp * .95), long = len > f.head.h * .5, on = b.spring.on || K.on, most = K.far * b.spring.lively;
    return {
      reset() { mid.reset(); tip.reset(); },
      step(dt, pose, body) {
        const [x, y, a] = carried(on, b.at, f, size, pose, body), goal = [x * K.gain[0], y * K.gain[1]], pull = [a * len * dir[1] * K.hang, -a * len * dir[0] * K.hang], o = mid.step(dt, goal, pull), across = (p) => (p[1] * dir[0] - p[0] * dir[1]) / len, one = within(across(o), most); if (!long) return [one, within((o[0] * dir[0] + o[1] * dir[1]) / len, most * .3), 0];
        const e = tip.step(dt, [goal[0] + o[0], goal[1] + o[1]]); return [one, 0, within(across(e), most * .7)];
      }
    };
  }
  /* From a file: a kind by its name, or { kind, weight, lively, on }. */
  function cleanSpring(raw) { const s = typeof raw === 'string' ? { kind: raw } : raw; if (!plain(s) || !own(SPRINGS, s.kind)) return null; return { kind: s.kind, weight: clamp(num(s.weight, 1), .25, 4), lively: clamp(num(s.lively, 1), 0, 2), on: s.on === 'head' || s.on === 'body' ? s.on : '' }; }
  function cleanSofts(raw, point, images, note) {
    return (Array.isArray(raw) ? raw : []).filter(plain).map((s) => { const spring = cleanSpring(s), at = point(s.at), size = Array.isArray(s.size) && num(s.size[0]) > 1 && num(s.size[1]) > 1 ? [s.size[0], s.size[1]] : null; if (!spring || !at || !size) { note('a soft region left out: it needs a kind, at and size'); return null; } return Object.assign(spring, { at, size, turn: num(s.turn), hold: point(s.hold), beat: clamp(num(s.beat), 0, 3), mask: typeof s.mask === 'string' && own(images, s.mask) ? s.mask : '' }); }).filter(Boolean).slice(0, SOFTS);
  }
