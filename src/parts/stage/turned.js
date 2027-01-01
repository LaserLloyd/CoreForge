  /* ---- Soft parts in a head that is drawn from another side ----
     Based on: the registration of two pictures by least squares (Lucas and Kanade, 1981), coarse to fine, with less weight on what does
     not fit (Huber, 1964). Own code.
     A frame of a turn is a picture of all of the character. It is shown whole, so hair, neck and shoulders are those of one drawing; and
     what is soft on the body moves in it as it does in the picture. But the drawn body is not quite where it is there: it sways a little,
     and turns along. So for each frame it is looked up once where the soft parts lie in it.

       const t = turnedOf(soft, size);          // null when nothing on the body is soft
       t.map();                                 // the shifts of this moment, for all that a frame shows as one picture
       t.seek(n, …)                             // the same in pieces (pieces.js), before it is needed
       t.lies(n, image, laid, frame, before);   // [a, b, c, d, x, y]: the place (px, py) of frame n is (a px + c py + x, b px + d py + y) of the picture

     What goes with the head is left out, as a frame has its hair and cheeks elsewhere: there the frame is what is seen. */
  const LOOKS_AT = [24, 48, 96], ROUNDS_EACH = 8, SAME = [1, 0, 0, 1, 0, 0];
  const FAR_OFF = .8, SCALED = [.7, 1.4], SLANTED = .25;          // beyond that it is no other view of the same body: a share of the part's half width, how much wider or narrower, and how aslant
  /* A sheet of turns is large, and reading a small piece of it unpacks all of it, with the page waiting. So a small copy is made beside the page when it comes (warm). */
  const COPIES = new WeakMap(), COPIED_AS = .25;
  function turnedOf(soft, size) {
    const onBody = soft.items.filter((q) => (q.body ? (q.s.on || SOFT_BODIES[q.s.kind].on) !== 'head' : q.cloth));
    const items = onBody.filter((q) => !q.worn);          // what is worn over a part shows how that goes
    if (!items.length) return null;
    const newMap = () => ({
      width: MAP, height: MAP, two: true, data: new Float32Array(MAP * MAP * 2), far: 0, turn: 0,
      deep: { width: MAP, height: MAP, data: new Float32Array(MAP * MAP), turn: 0 }
    });
    const out = newMap(), one = items.length > 1 ? newMap() : null, found = new Map();
    const layered = items.some((q) => soft.mapFor(q.s.name));
    let shown = '', still = null;
    const clear = (m) => {
      m.data.fill(0);
      m.deep.data.fill(0);
      m.far = 0;
    };

    /* Parts with pictures of their own each show all of themselves, so where two lie over each other both know the whole way. In one
       picture that place goes one way: the way of the one that goes further there counts more. */
    function blend() {
      for (let i = 0; i < MAP * MAP; i++) {
        const x = one.data[i * 2], y = one.data[i * 2 + 1], u = out.data[i * 2], v = out.data[i * 2 + 1];
        const a = abs(x) + abs(y), b = abs(u) + abs(v), all = a + b;
        if (!a) continue;
        out.data[i * 2] = (x * a + u * b) / all;
        out.data[i * 2 + 1] = (y * a + v * b) / all;
        out.deep.data[i] = (one.deep.data[i] * a + out.deep.data[i] * b) / all;
      }
      out.far = max(out.far, one.far);
    }
    function map() {
      const list = items.map((q) => q.body || q.cloth), state = list.map((o) => o.moved + ':' + o.now[1][1]).join();
      if (state === shown) return out;
      shown = state;
      clear(out);
      list.filter((o) => o.moved).forEach((o, n) => {
        if (!layered || !n) {
          o.write(out);
          return;
        }
        clear(one);
        o.write(one);
        blend();
      });
      out.turn = ++out.deep.turn;
      return out;
    }

    /* The piece of the picture that is looked at: the soft parts and a little around them; and how much each place of it counts. */
    let view = null;
    function look() {
      const ovals = onBody.filter((q) => q.body && q.body.there).map((q) => q.body.shape);
      if (!ovals.length) return false;
      const reach = (n, pick, way) => pick(...ovals.map((o) => o.middle[n] + way * max(...o.oval) * 1.35));
      const x0 = max(0, reach(0, min, -1)), y0 = max(0, reach(1, min, -1)), x1 = min(size[0], reach(0, max, 1)), y1 = min(size[1], reach(1, max, 1));
      const wide = x1 - x0, tall = y1 - y0, most = max(wide, tall);
      if (!(wide > 8 && tall > 8)) return false;
      const half = ovals.reduce((n, o) => n + o.half, 0) / ovals.length;
      const levels = LOOKS_AT.map((n) => {
        const w = max(6, round(wide / most * n)), h = max(6, round(tall / most * n)), counts = new Float32Array(w * h);
        for (let i = 0; i < w * h; i++) {
          const x = x0 + (i % w + .5) / w * wide, y = y0 + (floor(i / w) + .5) / h * tall;
          const off = min(...ovals.map((o) => Math.hypot(x - o.middle[0], y - o.middle[1]) / max(...o.oval)));
          counts[i] = 1 - smooth(clamp((off - .8) / .55));
        }
        const canvas = canvasOf(w, h), g = canvas.getContext('2d', { willReadFrequently: true });
        g.imageSmoothingQuality = 'high';
        return { w, h, g, counts };
      });
      view = { x0, y0, wide, tall, half, levels, still: null };
      return true;
    }
    /* How light each place of it is, of what put() draws in the dots of the picture. What is empty counts as a grey of its own. */
    function lightsOf({ w, h, g }, put) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, w, h);
      g.setTransform(w / view.wide, 0, 0, h / view.tall, -view.x0 * w / view.wide, -view.y0 * h / view.tall);
      put(g);
      const { data } = g.getImageData(0, 0, w, h), light = new Float32Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const a = data[i * 4 + 3] / 255;
        light[i] = (data[i * 4] * .3 + data[i * 4 + 1] * .59 + data[i * 4 + 2] * .11) * a + 110 * (1 - a);
      }
      return light;
    }
    /* One round: how the way there has to change so that both are alike, for all places at once. Gives how unlike they were. */
    function round1({ w, h, counts }, from, to, at, change) {
      const A = new Float64Array(64), sums = new Float64Array(8), step = new Float64Array(8);
      let off = 0, all = 0;
      for (let i = 0; i < w * h; i++) {
        if (!counts[i]) continue;
        const u = (i % w + .5) / w * 2 - 1, v = (floor(i / w) + .5) / h * 2 - 1;
        const x = ((at[0] * u + at[2] * v + at[4]) + 1) / 2 * w - .5, y = ((at[1] * u + at[3] * v + at[5]) + 1) / 2 * h - .5;
        if (x < 1 || y < 1 || x > w - 2.01 || y > h - 2.01) continue;
        const cx = floor(x), cy = floor(y), r = x - cx, t = y - cy, j = cy * w + cx;
        const read = (k) => (to[k] * (1 - r) + to[k + 1] * r) * (1 - t) + (to[k + w] * (1 - r) + to[k + w + 1] * r) * t;
        const gx = (read(j + 1) - read(j - 1)) / 4 * w, gy = (read(j + w) - read(j - w)) / 4 * h, there = read(j);
        const miss = from[i] - at[6] * there - at[7], much = counts[i] * (abs(miss) > 12 ? 12 / abs(miss) : 1);
        step.set([gx * u, gy * u, gx * v, gy * v, gx, gy, there / 100, 1]);
        for (let a = 0; a < 8; a++) {
          sums[a] += step[a] * miss * much;
          for (let b = a; b < 8; b++) A[a * 8 + b] += step[a] * step[b] * much;
        }
        off += min(abs(miss), 40) * counts[i];
        all += counts[i];
      }
      for (let a = 0; a < 8; a++) {
        for (let b = 0; b < a; b++) A[a * 8 + b] = A[b * 8 + a];
        /* Plain skin says little: what it does not say stays as it was, first of all how much wider or slanted it is. */
        A[a * 9] += (a < 4 ? 260 : a < 6 ? 40 : .01) * all / 10 + 1e-6;
      }
      if (solved(A, sums, 8)) for (let a = 0; a < 8; a++) change[a] = a === 6 ? sums[a] / 100 : sums[a];
      return all ? off / all : 1e9;
    }
    function solved(A, b, n) {
      for (let k = 0; k < n; k++) {
        if (!(A[k * n + k] > 1e-12)) return false;
        for (let r = k + 1; r < n; r++) {
          const f = A[r * n + k] / A[k * n + k];
          for (let c = k; c < n; c++) A[r * n + c] -= f * A[k * n + c];
          b[r] -= f * b[k];
        }
      }
      for (let k = n - 1; k >= 0; k--) {
        for (let c = k + 1; c < n; c++) b[k] -= A[k * n + c] * b[c];
        b[k] /= A[k * n + k];
      }
      return true;
    }
    /* near: a frame beside it that is known already, to begin from. In pieces (pieces.js). */
    function* find(laid, [large, sx, sy, sw, sh, at1], near) {
      if (!view && !look()) return SAME;
      const { x0, y0, wide, tall, levels, half } = view, sheet = COPIES.get(large) || large, k = sheet.width / (large.naturalWidth || large.width);
      const still1 = (g) => laid.forEach((o) => g.drawImage(COPIES.get(o.image) || o.image, ...o.at));
      const turned1 = (g) => g.drawImage(sheet, sx * k, sy * k, sw * k, sh * k, ...at1);
      yield;
      view.still = view.still || levels.map((l) => lightsOf(l, still1));
      yield;
      const now = levels.map((l) => lightsOf(l, turned1));
      yield;
      const unlike = (at) => round1(levels[2], now[2], view.still[2], at, new Float64Array(8)), change = new Float64Array(8);
      let at = near ? inView(near) : [...SAME, 1, 0];
      const start = [...SAME, 1, 0];
      for (const [n, l] of levels.entries()) {
        for (let k = 0; k < ROUNDS_EACH; k++) {
          change.fill(0);
          round1(l, now[n], view.still[n], at, change);
          at = at.map((v, i) => v + change[i]);
          yield;
        }
      }
      const lies = outOfView(at), x = x0 + wide / 2, y = y0 + tall / 2;
      const moved = Math.hypot(lies[0] * x + lies[2] * y + lies[4] - x, lies[1] * x + lies[3] * y + lies[5] - y);
      const good = lies.every(Number.isFinite) && moved < half * FAR_OFF && [0, 3].every((k) => lies[k] > SCALED[0] && lies[k] < SCALED[1])
        && max(abs(lies[1]), abs(lies[2])) < SLANTED && unlike(at) <= unlike(start);
      return good ? lies : near || SAME;
    }
    /* The same way in shares of the piece, -1 to 1, and in dots of the picture. */
    function outOfView(at) {
      const { x0, y0, wide, tall } = view, p = wide / 2, q = tall / 2, mx = x0 + p, my = y0 + q;
      const [a, b, c, d] = [at[0], at[1] * q / p, at[2] * p / q, at[3]];
      return [a, b, c, d, mx + at[4] * p - a * mx - c * my, my + at[5] * q - b * mx - d * my];
    }
    function inView([a, b, c, d, x, y]) {
      const { x0, y0, wide, tall } = view, p = wide / 2, q = tall / 2, mx = x0 + p, my = y0 + q;
      return [a, b * p / q, c * q / p, d, (a * mx + c * my + x - mx) / p, (b * mx + d * my + y - my) / q, 1, 0];
    }
    /* frame(n): the sheet, where on it frame n is, and its place on the picture. before: a Map, of each frame the one nearer to the front. It is
       looked for from there, so it is the same whichever way the head came. */
    function* seek(n, image, laid, frame, before) {
      if (still !== image) {
        still = image;
        view = null;
        found.clear();
      }
      const line = [];
      for (let k = n; k !== undefined && !found.has(k) && !line.includes(k); k = before.get(k)) line.unshift(k);
      for (const k of line) {
        let way = SAME;
        /* A picture from another place of the web may be shown but not read: then the parts are where the picture has them. */
        try { way = yield* find(laid, frame(k), found.get(before.get(k))); } catch (e) { /* SAME */ }
        if (!found.has(k)) found.set(k, way);
      }
      return found.get(n);
    }
    return { map, has: (n) => found.has(n), lies: (...given) => atOnce(seek(...given)), seek };
  }
