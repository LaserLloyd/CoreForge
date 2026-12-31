  /* ---- Colours of a picture: { w, h, d } with d as in ImageData. No page in here, so tests run it alone. ---- */

  const far = (d, i, c) => hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);
  const grey = (d, i) => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
  const middle = (list) => { const l = list.slice().sort((a, b) => a - b); return l[l.length >> 1] || 0; };
  const hex = (c) => '#' + c.map((v) => clamp(round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  /* The darkest eighth and the mean of a box: for the inside of a mouth and for lashes. */
  function shades(p, b) {
    const l = []; for (let y = max(0, floor(b.y)); y < min(p.h, b.y + b.h); y++) for (let x = max(0, floor(b.x)); x < min(p.w, b.x + b.w); x++) { const i = (y * p.w + x) * 4; if (p.d[i + 3] > 200) l.push([p.d[i], p.d[i + 1], p.d[i + 2], grey(p.d, i)]); }
    if (!l.length) return { dark: [40, 30, 35], mid: [200, 160, 140] };
    l.sort((a, z) => a[3] - z[3]); const mean = (q) => [0, 1, 2].map((c) => q.reduce((s, v) => s + v[c], 0) / q.length); return { dark: mean(l.slice(0, max(1, floor(l.length * .12)))), mid: mean(l) };
  }

  /* backOf(p): how much of each point is character, 0 to 1, on a plain background: whatever can be reached from the rim without a jump
     in colour is background. Null when the rim is not plain enough. */
  function backOf(p) {
    const { w, h, d } = p, n = w * h, seen = new Uint8Array(n), rim = []; for (let x = 0; x < w; x++) rim.push(x); for (let y = 0; y < h * .6; y++) rim.push(y * w, y * w + w - 1);          // not the foot: there the body leaves the picture
    const near = (i, j) => abs(d[i] - d[j]) + abs(d[i + 1] - d[j + 1]) + abs(d[i + 2] - d[j + 2]), usual = [0, 1, 2].map((c) => middle(rim.map((k) => d[k * 4 + c]))); if (rim.filter((k) => far(d, k * 4, usual) < 60).length < rim.length * .85) return null;
    const heap = rim.filter((k) => far(d, k * 4, usual) < 60); heap.forEach((k) => { seen[k] = 1; });
    while (heap.length) { const k = heap.pop(), x = k % w; [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w].forEach((j) => { if (j < 0 || j >= n || seen[j] || near(k * 4, j * 4) > 12 || far(d, j * 4, usual) > 110) return; seen[j] = 1; heap.push(j); }); }
    const out = new Float32Array(n); let kept = 0; for (let k = 0; k < n; k++) { if (seen[k]) continue; kept++; let around = 0; for (const j of [k - 1, k + 1, k - w, k + w, k - w - 1, k - w + 1, k + w - 1, k + w + 1]) if (j >= 0 && j < n && seen[j]) around++; out[k] = around > 5 ? 0 : 1 - around * .13; }
    return kept > n * .05 && kept < n * .95 ? out : null;
  }
  /* filled(p, { size, data }): what the finder says is a person, with the holes filled: a coat or a pigtail it is not sure of has the colours of the parts it is sure of, and
     hangs on to them. Colours are counted where it is sure of a person and where it is sure of none; what is more like the first, wide enough and next to it, joins it, a
     little further each time, but never over a hard edge. Nothing is ever taken away. On half the dots, as { size: [w, h], data }. */
  function filled(p, { size, data }) {
    const k = max(1, ceil(max(p.w, p.h) / 512)), w = floor(p.w / k), h = floor(p.h / k), n = w * h, R = hypot(w, h), s = new Float32Array(n), bin = new Uint16Array(n), from = new Uint32Array(n), C = 48, all = 16 * C * C;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (floor((y + .5) * k) * p.w + floor((x + .5) * k)) * 4, o = y * w + x, g = grey(p.d, i); from[o] = i; const c = (v) => clamp(round((v - g) / 6) + C / 2, 0, C - 1); bin[o] = ((min(255, g) >> 4) * C + c(p.d[i])) * C + c(p.d[i + 2]);
      const u = clamp((x + .5) / w * size - .5, 0, size - 1.001), v = clamp((y + .5) / h * size - .5, 0, size - 1.001), a = floor(u), b = floor(v), q = b * size + a, e = u - a, f = v - b; s[o] = (data[q] * (1 - e) + data[q + 1] * e) * (1 - f) + (data[q + size] * (1 - e) + data[q + size + 1] * e) * f;
    }
    /* How far each point is from the nearest one that is set. */
    const away = (set) => { const d = new Float32Array(n).fill(1e6), D = 1.4142; for (let o = 0; o < n; o++) { if (set(o)) { d[o] = 0; continue; } const x = o % w; let v = d[o]; if (x) v = min(v, d[o - 1] + 1); if (o >= w) { v = min(v, d[o - w] + 1); if (x) v = min(v, d[o - w - 1] + D); if (x < w - 1) v = min(v, d[o - w + 1] + D); } d[o] = v; }
      for (let o = n - 1; o >= 0; o--) { const x = o % w; let v = d[o]; if (x < w - 1) v = min(v, d[o + 1] + 1); if (o < n - w) { v = min(v, d[o + w] + 1); if (x < w - 1) v = min(v, d[o + w + 1] + D); if (x) v = min(v, d[o + w - 1] + D); } d[o] = v; } return d; };
    const count = (of) => { let t = new Float32Array(all), sum = 0; for (let o = 0; o < n; o++) if (of(o)) { t[bin[o]]++; sum++; } for (const step of [1, C, C * C]) { const q = new Float32Array(all); for (let i = 0; i < all; i++) q[i] = t[i] * .5 + ((t[i - step] || 0) + (t[i + step] || 0)) * .25; t = q; } return (o) => t[bin[o]] / max(1, sum) + 1e-5; };
    const sure = new Uint8Array(n); let some = 0; for (let o = 0; o < n; o++) if (s[o] > .9) { sure[o] = 1; some++; } if (!some) return { size: [w, h], data: s };
    const begun = away((o) => s[o] > .5), wide = max(1.5, R * .006), like = new Float32Array(n);
    for (let turn = 0; turn < 8; turn++) {
      const to = away((o) => sure[o] || s[o] >= .5), inn = count((o) => sure[o]), out = count((o) => s[o] < .1 && to[o] > R * .03), raw = new Float32Array(n); for (let o = 0; o < n; o++) raw[o] = Math.log(inn(o) / out(o));
      for (let o = 0; o < n; o++) { const x = o % w; let t = 0, m = 0; for (let j = -w; j <= w; j += w) for (let i = -1; i < 2; i++) { const q = o + j + i; if (q >= 0 && q < n && x + i >= 0 && x + i < w) { t += raw[q]; m++; } } const v = clamp(s[o], .02, .98); like[o] = t / m + Math.log(v / (1 - v)) * .35; }
      const next = away((o) => sure[o]), core = away((o) => !(sure[o] || (like[o] > 0 && next[o] < R * .03 && begun[o] < R * .08))), body = away((o) => core[o] > wide), can = (o) => sure[o] || (body[o] < wide && like[o] > 0);
      /* only what hangs together with the person */
      const heap = [], join = new Uint8Array(n); let more = 0; for (let o = 0; o < n; o++) if (sure[o]) { join[o] = 1; heap.push(o); }
      while (heap.length) { const o = heap.pop(), x = o % w; for (const q of [x ? o - 1 : -1, x < w - 1 ? o + 1 : -1, o - w, o + w]) if (q >= 0 && q < n && !join[q] && can(q) && far(p.d, from[q], [0, 1, 2].map((c) => p.d[from[o] + c])) < 50) { join[q] = 1; more++; heap.push(q); } }
      sure.set(join); if (more < n * .0005) break;
    }
    /* small gaps that are closed all round */
    const seen = new Uint8Array(n); for (let o = 0; o < n; o++) { if (sure[o] || seen[o]) continue; const part = [o]; let edges = 0, sum = 0; seen[o] = 1; for (let i = 0; i < part.length; i++) { const q = part[i], x = q % w; sum += like[q]; if (!x) edges |= 1; if (x === w - 1) edges |= 2; if (q < w) edges |= 4; if (q >= n - w) edges |= 8; for (const r of [x ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) if (r >= 0 && r < n && !sure[r] && !seen[r]) { seen[r] = 1; part.push(r); } } if (part.length < n * .01 && [0, 1, 2, 4, 8].includes(edges) && sum / part.length > -1.5) for (const q of part) sure[q] = 1; }
    for (let o = 0; o < n; o++) if (sure[o]) s[o] = max(s[o], .95); return { size: [w, h], data: s };
  }
  /* A small grid of numbers laid over the whole picture and read at each point: what the finder says is a person. */
  function spread(p, { size, data }) {
    const [sw, sh] = [].concat(size, size), out = new Float32Array(p.w * p.h), at = (x, y) => data[min(sh - 1, max(0, y)) * sw + min(sw - 1, max(0, x))];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const u = (x + .5) / p.w * sw - .5, v = (y + .5) / p.h * sh - .5, i = floor(u), j = floor(v), a = u - i, b = v - j, s = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b, k = clamp((s - .35) / .4); out[y * p.w + x] = k * k * (3 - 2 * k); }
    return out;
  }
  /* Both together: what the finder knows of people says roughly where someone is, the colour of a plain background draws the edge.
     k is a point on the head. Something that is no person is lost to the first; then the colour decides alone. */
  function outline(plain, someone, k) {
    const size = (a) => a.reduce((n, v) => n + v, 0); if (!someone || someone[k] <= .5 || (plain && size(someone) < size(plain) * .8)) return plain;
    return plain ? someone.map((v, i) => (v < .05 || v > .95 ? v : plain[i])) : someone;
  }
  /* snug(p, alpha, r): the edge of a cut-out moved to the edges of the picture: around each point the best straight line from brightness to alpha (a guided filter). */
  function snug(p, alpha, r = 5, least = 60) {
    const { w, h } = p, n = w * h, I = new Float32Array(n), box = (a) => {
      const t = new Float32Array(n), out = new Float32Array(n);
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x < w; x++) { if (x + r < w) s += a[o + x + r]; if (x - r - 1 >= 0) s -= a[o + x - r - 1]; if (x >= 0) t[o + x] = s / (min(w - 1, x + r) - max(0, x - r) + 1); } }
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x]; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x]; if (y >= 0) out[y * w + x] = s / (min(h - 1, y + r) - max(0, y - r) + 1); } }
      return out;
    };
    for (let k = 0; k < n; k++) I[k] = grey(p.d, k * 4);
    const mi = box(I), ma = box(alpha), ii = box(I.map((v) => v * v)), ia = box(I.map((v, k) => v * alpha[k])), a = new Float32Array(n), b = new Float32Array(n); for (let k = 0; k < n; k++) { a[k] = (ia[k] - mi[k] * ma[k]) / (ii[k] - mi[k] * mi[k] + least); b[k] = ma[k] - a[k] * mi[k]; }
    const A = box(a), B = box(b), out = new Float32Array(n); for (let k = 0; k < n; k++) out[k] = clamp((A[k] * I[k] + B[k] - .25) / .5); return out;
  }

  /* barsOf(p): how many rows at the top and at the bottom are a bar that was put on the picture: one flat colour from side to side, perhaps with words in it, that begins
     with a straight line. A plain background is none, because nothing begins there. [top, bottom] in rows. */
  function barsOf(p) {
    const { w, h, d } = p, end = (row) => {
      const at = (x, r) => (row(r) * w + x) * 4, edge = Array.from({ length: 40 }, (_, i) => at(floor((i + .5) * w / 40), 1)), flat = [0, 1, 2].map((c) => middle(edge.map((i) => d[i + c]))), part = (r) => { let n = 0; for (let x = 0; x < w; x++) if (far(d, at(x, r), flat) < 26) n++; return n / w; };
      if (part(0) < .96 || part(1) < .96) return 0; let all = 0;
      for (let r = 0; r < h * .25; r++) { const now = part(r); all += now; if (r > h * .02 && now < .6 && part(r - 4) > .96 && all / (r + 1) > .55) { let jump = 0; for (let x = 0; x < w; x++) if (far(d, at(x, r - 4), [0, 1, 2].map((c) => d[at(x, r + 1) + c])) > 26) jump++; if (jump > w * .55) return r; } }
      return 0;
    };
    return [end((r) => r), end((r) => h - 1 - r)];
  }
