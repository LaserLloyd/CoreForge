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
  /* A small square of numbers laid over the whole picture and read at each point: what the finder says is a person. */
  function spread(p, { size, data }) {
    const out = new Float32Array(p.w * p.h), at = (x, y) => data[min(size - 1, max(0, y)) * size + min(size - 1, max(0, x))];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const u = (x + .5) / p.w * size - .5, v = (y + .5) / p.h * size - .5, i = floor(u), j = floor(v), a = u - i, b = v - j, s = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b, k = clamp((s - .35) / .4); out[y * p.w + x] = k * k * (3 - 2 * k); }
    return out;
  }
  /* Both together: what the finder knows of people says roughly where someone is, the colour of a plain background draws the edge.
     k is a point on the head. Something that is no person is lost to the first; then the colour decides alone. */
  function outline(plain, someone, k) {
    const size = (a) => a.reduce((n, v) => n + v, 0); if (!someone || someone[k] <= .5 || (plain && size(someone) < size(plain) * .8)) return plain;
    return plain ? someone.map((v, i) => (v < .05 || v > .95 ? v : plain[i])) : someone;
  }
