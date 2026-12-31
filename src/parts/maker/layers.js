  /* ---- A picture in layers: what is behind the character stands still, and what hangs loose beside it moves by itself. No page in here, so tests run it alone. ---- */

  /* A coarse grid over a picture, read between its cells: at(x, y) of n numbers each. */
  function gridOf(w, h, size) {
    const nx = ceil(w / size), ny = ceil(h / size);
    const at = (v, n, x, y, out) => { const u = clamp((x + .5) / size - .5, 0, nx - 1), q = clamp((y + .5) / size - .5, 0, ny - 1), i = min(nx - 1, floor(u)), j = min(ny - 1, floor(q)), i1 = min(nx - 1, i + 1), j1 = min(ny - 1, j + 1), a = u - i, b = q - j; for (let c = 0; c < n; c++) out[c] = (v[(j * nx + i) * n + c] * (1 - a) + v[(j * nx + i1) * n + c] * a) * (1 - b) + (v[(j1 * nx + i) * n + c] * (1 - a) + v[(j1 * nx + i1) * n + c] * a) * b; return out; };
    return { nx, ny, at };
  }
  const REACH = .045, eased = (k) => k * k * (3 - 2 * k);

  /* roomOf(p, painted, alpha): the place without the character. Away from it these are the dots of the picture itself; behind it and a good way around it, where hairs too fine
     for a cut-out end, it is what a service painted, in the light of the picture: how far the two differ is measured where both show the same and carried on to where they do not.
     painted.d null: nothing was painted, because the background is plain; its own colours go on behind the character. */
  function roomOf(p, painted, alpha) {
    const { w, h } = p, paint = painted.d, size = max(1, ceil(max(w, h) / 128)), { nx, ny, at } = gridOf(w, h, size), n = nx * ny, near = new Float32Array(n).fill(1e6), D = 1.4142, reach = max(2, REACH * max(w, h) / size), cell = (x, y) => floor(y / size) * nx + floor(x / size);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > .03) near[cell(x, y)] = 0;
    const from = (o, q, by) => { if (near[q] + by < near[o]) near[o] = near[q] + by; };
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = y * nx + x; if (x) from(o, o - 1, 1); if (y) { from(o, o - nx, 1); if (x) from(o, o - nx - 1, D); if (x < nx - 1) from(o, o - nx + 1, D); } }
    for (let y = ny - 1; y >= 0; y--) for (let x = nx - 1; x >= 0; x--) { const o = y * nx + x; if (x < nx - 1) from(o, o + 1, 1); if (y < ny - 1) { from(o, o + nx, 1); if (x < nx - 1) from(o, o + nx + 1, D); if (x) from(o, o + nx - 1, D); } }
    const much = near.map((v) => eased(clamp((reach - v) / (reach * .5)))), off = new Float32Array(n * 3), dots = new Uint32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = cell(x, y), i = (y * w + x) * 4; if (much[o]) continue; dots[o]++; for (let c = 0; c < 3; c++) off[o * 3 + c] += p.d[i + c] - (paint ? paint[i + c] : 0); }
    const mean = [0, 0, 0]; let known = 0; for (let o = 0; o < n; o++) if (dots[o]) { known++; for (let c = 0; c < 3; c++) mean[c] += off[o * 3 + c] = (paint ? clamp(off[o * 3 + c] / dots[o], -40, 40) : off[o * 3 + c] / dots[o]); }
    for (let o = 0; o < n; o++) if (!dots[o]) for (let c = 0; c < 3; c++) off[o * 3 + c] = mean[c] / max(1, known);
    for (let turn = 0; turn < 400; turn++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const o = y * nx + x; if (dots[o]) continue; const l = x ? o - 1 : o, r = x < nx - 1 ? o + 1 : o, u = y ? o - nx : o, v = y < ny - 1 ? o + nx : o; for (let c = 0; c < 3; c++) off[o * 3 + c] = (off[l * 3 + c] + off[r * 3 + c] + off[u * 3 + c] + off[v * 3 + c]) / 4; }
    const d = new Uint8ClampedArray(p.d), m = [0], q = [0, 0, 0]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!at(much, 1, x, y, m)[0]) continue; at(off, 3, x, y, q); const i = (y * w + x) * 4; for (let c = 0; c < 3; c++) d[i + c] = p.d[i + c] * (1 - m[0]) + ((paint ? paint[i + c] : 0) + q[c]) * m[0]; }
    return { w, h, d };
  }
  /* liftedFrom(p, alpha, room): the picture with the colour of the room taken out of its edge, so that a hair brings no rim of wall along. Over its own room it is the picture as it was. */
  function liftedFrom(p, alpha, room) {
    const d = new Uint8ClampedArray(p.d); for (let k = 0; k < alpha.length; k++) { const a = alpha[k]; if (a > .98 || a < .004) continue; for (let c = k * 4; c < k * 4 + 3; c++) d[c] = (p.d[c] - (1 - a) * room.d[c]) / max(a, .08); }
    return { w: p.w, h: p.h, d };
  }
  /* looseOf(alpha, w, h, [x, y]): what the cut-out shows beside the character and not joined to it: a tail that comes in from the side. `main` is the cut-out without them; each of `parts` has its own
     cover in `box`, where it is held (at the edge of the picture, the lowest place, or nearest to the character) and its tip. x, y: a point on the head. */
  function looseOf(alpha, w, h, [hx, hy]) {
    const size = max(1, ceil(max(w, h) / 256)), nx = ceil(w / size), ny = ceil(h / size), n = nx * ny, high = new Float32Array(n), mark = new Int32Array(n).fill(-1), found = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = floor(y / size) * nx + floor(x / size); high[o] = max(high[o], alpha[y * w + x]); }
    const round4 = (o) => [o % nx ? o - 1 : -1, o % nx < nx - 1 ? o + 1 : -1, o - nx, o + nx].filter((q) => q >= 0 && q < n);
    for (let o = 0; o < n; o++) { if (mark[o] >= 0 || high[o] < .5) continue; const cells = [o]; mark[o] = found.length; for (let i = 0; i < cells.length; i++) round4(cells[i]).forEach((q) => { if (mark[q] < 0 && high[q] >= .5) { mark[q] = found.length; cells.push(q); } }); found.push(cells); }
    const head = mark[min(ny - 1, max(0, floor(hy / size))) * nx + min(nx - 1, max(0, floor(hx / size)))], first = head >= 0 ? head : found.reduce((b, c, i) => (b < 0 || c.length > found[b].length ? i : b), -1); if (first < 0) return { main: alpha, parts: [] };
    /* The soft rim goes to whatever it is nearest to. */
    const line = found.flat(); for (let i = 0; i < line.length; i++) round4(line[i]).forEach((q) => { if (mark[q] < 0 && high[q] > 0) { mark[q] = mark[line[i]]; line.push(q); } });
    const main = new Float32Array(alpha), parts = [];
    found.forEach((cells, id) => {
      if (id === first || cells.length < n * .004) return; const spot = (o) => [(o % nx + .5) * size, (floor(o / nx) + .5) * size], all = []; mark.forEach((v, o) => { if (v === id) all.push(o); }); const xs = all.map((o) => o % nx), ys = all.map((o) => floor(o / nx)), x0 = min(...xs) * size, y0 = min(...ys) * size, x1 = min(w, (max(...xs) + 1) * size), y1 = min(h, (max(...ys) + 1) * size);
      const low = cells.filter((o) => o >= n - nx), side = cells.filter((o) => o % nx === 0 || o % nx === nx - 1 || o < nx), ends = low.length ? low : side.length ? side : [cells.reduce((a, b) => (span(spot(a), [hx, hy]) < span(spot(b), [hx, hy]) ? a : b))], held = [0, 1].map((c) => ends.reduce((s, o) => s + spot(o)[c], 0) / ends.length), tip = spot(cells.reduce((a, b) => (span(spot(a), held) > span(spot(b), held) ? a : b)));
      const cover = new Float32Array((x1 - x0) * (y1 - y0)); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (mark[floor(y / size) * nx + floor(x / size)] === id) { cover[(y - y0) * (x1 - x0) + x - x0] = alpha[y * w + x]; main[y * w + x] = 0; }
      parts.push({ box: [x0, y0, x1 - x0, y1 - y0], cover, at: held, tip });
    });
    return { main, parts };
  }
