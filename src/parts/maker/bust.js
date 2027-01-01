  /* ---- A chest in layers: each half a picture of its own, what is worn over them another, and what is under them complete. Made of the picture's own dots alone. No page in here, so tests run it alone. ---- */

  /* The three numbers a dot is judged by: its hue in two, whatever the light, and a little of its brightness. */
  const hueOf = (d, i) => { const r = d[i], g = d[i + 1], b = d[i + 2], l = (r + g + b) / 3; return [(r - g) / (l + 25), ((r + g) / 2 - b) / (l + 25), l / 255 * .22]; };
  /* skinOn(p, face, box, alpha, from): how much of each dot of the box is skin that hangs together with that at `from`, 0 to 1, and how much is `other` skin. The colours in the box are sorted into a few heaps; a heap is skin when it is as the cheeks are. */
  function skinOn(p, face, [x0, y0, w, h], alpha, from) {
    const { head } = face, near = [], apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), t = num(head.turn) * Math.PI / 180, put = (u, v) => { const x = round(head.x + (u * Math.cos(t) - v * Math.sin(t)) * head.w), y = round(head.y + (u * Math.sin(t) + v * Math.cos(t)) * head.h); for (let j = -3; j < 4; j++) for (let i = -3; i < 4; i++) near.push(hueOf(p.d, (clamp(y + j * 2, 0, p.h - 1) * p.w + clamp(x + i * 2, 0, p.w - 1)) * 4)); };
    [[-.22, .12], [.22, .12], [-.16, .2], [.16, .2], [0, .05]].forEach(([u, v]) => put(u, v)); const mid = [0, 1, 2].map((c) => near.map((q) => q[c]).sort((a, b) => a - b)[near.length >> 1]);
    const some = [], step = max(1, floor(Math.sqrt(w * h / 9000))); for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const k = (y0 + y) * p.w + x0 + x; if (!alpha || alpha[k] > .9) some.push(hueOf(p.d, k * 4)); }
    if (!some.length) return { skin: new Float32Array(w * h), other: new Float32Array(w * h) };
    /* The first heap starts at the skin of the face, each next one at the dot that is furthest from all of them. */
    let heaps = [mid]; while (heaps.length < 7) heaps.push(some.reduce((b, q) => { const n = min(...heaps.map((o) => apart(o, q))); return n > b[0] ? [n, q] : b; }, [-1, mid])[1]);
    for (let turn = 0; turn < 12; turn++) { const sums = heaps.map(() => [0, 0, 0, 0]); some.forEach((q) => { let k = 0; heaps.forEach((o, i) => { if (apart(o, q) < apart(heaps[k], q)) k = i; }); q.forEach((v, c) => { sums[k][c] += v; }); sums[k][3]++; }); heaps = heaps.map((o, i) => (sums[i][3] ? [0, 1, 2].map((c) => sums[i][c] / sums[i][3]) : o)); }
    /* Paler in the light, and deeper in a fold: still skin while it has a good part of the red of it. What has less of it may be skin or something light in the shade: where that ends is decided by the edges. */
    const sure = heaps.map((o) => { const off = hypot(o[0] - mid[0], o[1] - mid[1]), red = o[0] / max(.02, mid[0]); return red > .3 && (off < .24 || (red > 1 && o[2] < mid[2] * .7 && off < .6)) ? (red > .6 ? 1 : 0) : -1; });
    const size = 3, nx = ceil(w / size), ny = ceil(h / size), n = nx * ny, kind = new Int8Array(n), dots = new Float32Array(n * 3);
    for (let o = 0; o < n; o++) { const x = min(w - 1, o % nx * size + 1), y = min(h - 1, floor(o / nx) * size + 1), i = ((y0 + y) * p.w + x0 + x) * 4, q = hueOf(p.d, i); let k = 0; heaps.forEach((v, m) => { if (apart(v, q) < apart(heaps[k], q)) k = m; }); kind[o] = alpha && alpha[i / 4] < .5 ? -1 : sure[k]; for (let c = 0; c < 3; c++) dots[o * 3 + c] = p.d[i + c]; }
    const beside = (o) => [o % nx ? o - 1 : -1, o % nx < nx - 1 ? o + 1 : -1, o - nx, o + nx].filter((q) => q >= 0 && q < n), step2 = (a, b) => hypot(dots[a * 3] - dots[b * 3], dots[a * 3 + 1] - dots[b * 3 + 1], dots[a * 3 + 2] - dots[b * 3 + 2]);
    /* Only the skin that hangs together with the neck: a hand or an arm before the chest is something else. */
    const cellAt = ([x, y]) => clamp(floor((y - y0) / size), 0, ny - 1) * nx + clamp(floor((x - x0) / size), 0, nx - 1), chest = new Set(), first = from.map(cellAt).flatMap((o) => { const l = []; for (let j = -4; j < 5; j++) for (let i = -4; i < 5; i++) { const q = o + j * nx + i; if (q >= 0 && q < n && kind[q] === 1) l.push(q); } return l; }), line = [...new Set(first)]; line.forEach((o) => chest.add(o));
    for (let i = 0; i < line.length; i++) beside(line[i]).forEach((q) => { if (kind[q] === 1 && !chest.has(q)) { chest.add(q); line.push(q); } });
    /* Other skin, an arm beside the chest: neither chest nor cloth. A few dots of that colour are the light on the cloth. */
    const other = new Set(); kind.forEach((v, o) => { if (v !== 1 || chest.has(o) || other.has(o)) return; const l = [o], all = new Set(l); for (let i = 0; i < l.length; i++) beside(l[i]).forEach((q) => { if (kind[q] === 1 && !all.has(q) && !chest.has(q)) { all.add(q); l.push(q); } }); if (l.length > n * .015) l.forEach((q) => other.add(q)); else l.forEach((q) => { kind[q] = -1; }); });
    /* Each place goes to what it is nearer to, and an edge is a long way. */
    const long = new Float32Array(n).fill(1e9), who = new Float32Array(n), rings = []; const reach = (o, far, is) => { if (far < long[o]) { long[o] = far; who[o] = is; const r = min(4000, floor(far)); (rings[r] = rings[r] || []).push(o); } };
    kind.forEach((v, o) => { if (chest.has(o)) reach(o, 0, 1); else if (v) reach(o, 0, other.has(o) ? -1 : 0); });
    for (let r = 0; r < rings.length; r++) for (let i = 0; rings[r] && i < rings[r].length; i++) { const o = rings[r][i]; if (floor(min(4000, long[o])) !== r) continue; beside(o).forEach((q) => reach(q, long[o] + 1 + (step2(o, q) / 5) ** 2, who[o])); }
    const out = new Float32Array(w * h); for (let k = 0; k < out.length; k++) { const x = k % w, y = floor(k / w), o = floor(y / size) * nx + floor(x / size), q = ((y0 + y) * p.w + x0 + x) * 4; let best = 1e9; [o].concat(beside(o)).forEach((c) => { const d = abs(p.d[q] - dots[c * 3]) + abs(p.d[q + 1] - dots[c * 3 + 1]) + abs(p.d[q + 2] - dots[c * 3 + 2]) + (c === o ? 0 : 6); if (d < best) { best = d; out[k] = who[c]; } }); }          // the edge is where the colours change, not where the grid has a line
    return { skin: patched(out.map((v) => max(0, v)), w, h), other: patched(out.map((v) => max(0, -v)), w, h) };
  }
  /* A speck of one inside the other is a light, a seam or a freckle: it goes to what is around it. */
  function patched(list, w, h) {
    const mark = new Int32Array(w * h).fill(-1), out = blurred(list, w, h, 1.2).map((v) => (v > .5 ? 1 : 0)), least = w * h * .012;
    for (let first = 0, id = 0; first < mark.length; first++) {
      if (mark[first] >= 0) continue; const is = out[first] > .5, cells = [first]; mark[first] = id;
      for (let i = 0; i < cells.length; i++) { const k = cells[i], x = k % w; [x ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w].forEach((q) => { if (q >= 0 && q < mark.length && mark[q] < 0 && out[q] > .5 === is) { mark[q] = id; cells.push(q); } }); }
      if (cells.length < least) cells.forEach((k) => { out[k] = is ? 0 : 1; }); id++;
    }
    return blurred(out, w, h, 2).map((v) => clamp((v - .5) * 2 + .5));          // one even line
  }

  /* A wide blur at the price of a small one: three means in a row. */
  function evenly(list, w, h, s) {
    const r = max(1, round(s)); let from = list;
    for (let turn = 0; turn < 3; turn++) for (const [step, many, next, lines] of [[1, w, w, h], [w, h, 1, w]]) { const out = new Float32Array(w * h); for (let l = 0; l < lines; l++) { const o = l * next; let sum = 0; for (let i = -r; i <= r; i++) sum += from[o + clamp(i, 0, many - 1) * step]; for (let i = 0; i < many; i++) { out[o + i * step] = sum / (2 * r + 1); sum += from[o + min(many - 1, i + r + 1) * step] - from[o + max(0, i - r) * step]; } } from = out; }
    return from;
  }
  /* poured(list, wide, known, w, h): what is not known gets the colours around it, evenly: coarse first, then finer. list: `wide` numbers a dot; only the places of `known` (above 0) count. */
  function poured(list, wide, known, w, h) {
    const out = Float32Array.from(list); if (w < 3 || h < 3) return out; const W = ceil(w / 2), H = ceil(h / 2), less = new Float32Array(W * H * wide), has = new Float32Array(W * H); let gaps = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x, o = (y >> 1) * W + (x >> 1), m = known[k]; if (m < 1) gaps = true; has[o] += m; for (let c = 0; c < wide; c++) less[o * wide + c] += list[k * wide + c] * m; } if (!gaps) return out;
    for (let o = 0; o < has.length; o++) { if (has[o]) for (let c = 0; c < wide; c++) less[o * wide + c] /= has[o]; has[o] = min(1, has[o]); }
    const far = poured(less, wide, has, W, H); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x, m = known[k]; if (m >= 1) continue; const u = clamp(x / 2 - .25, 0, W - 1), v = clamp(y / 2 - .25, 0, H - 1), i = min(W - 2 < 0 ? 0 : W - 2, floor(u)), j = min(H - 2 < 0 ? 0 : H - 2, floor(v)), a = u - i, b = v - j, i1 = min(W - 1, i + 1), j1 = min(H - 1, j + 1); for (let c = 0; c < wide; c++) { const q = (far[(j * W + i) * wide + c] * (1 - a) + far[(j * W + i1) * wide + c] * a) * (1 - b) + (far[(j1 * W + i) * wide + c] * (1 - a) + far[(j1 * W + i1) * wide + c] * a) * b; out[k * wide + c] = list[k * wide + c] * m + q * (1 - m); } }
    return out;
  }
  /* bustOf(p, alpha, face, pair): the chest of a picture taken apart. alpha: the figure, 0 to 1; pair: its two halves, [{ at, size }, { at, size }], the left one of the picture first.
     Gives { d, alpha } the picture with what is under them complete; parts [{ name, sheet: { w, h, d }, at }] from behind to the front; cover, where cloth is, or null when there is none; and `soft` for the file.
     Under a half and under cloth lies the colour of what is seen beside it, plainly: only the strip that a moving edge can uncover is ever seen.
     With more said it is taken apart as that says. meet: 'line', the two meet and one cloth spans both; 'left' or 'right', that one lies before the other, and each has its own piece of cloth. wear: 'follows', what is
     worn ends under each half in a fold, which opens when it lifts (fold.js); 'hangs', it goes straight on down; 'hard', it hardly gives; 'auto', by whether a fold is drawn. middle: how far the line between them was moved. */
  /* meetOf(pair): how two halves meet, by where they lie: the larger one before the other when they overlap and are not of one size, as from the side; else at a line. */
  const meetOf = ([a, b]) => { const over = (a.size[0] + b.size[0] - hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])) / min(a.size[0], b.size[0]), more = a.size[0] * a.size[1] / (b.size[0] * b.size[1]); return over < .12 || max(more, 1 / more) < 1.25 ? 'line' : more > 1 ? 'left' : 'right'; };
  /* drawnAs(p, pair): the same by what is drawn, for two that overlap by a good part (two side by side touch too, and one of them is drawn last): the outline of the one in front runs on across the other. Each outline is looked at where it lies inside the other half. */
  const overlap = ([a, b]) => (a.size[0] + b.size[0] - hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])) / min(a.size[0], b.size[0]);
  function drawnAs(p, pair) {
    const first = meetOf(pair); if (first !== 'line' || overlap(pair) < .3) return first;
    const grey1 = (x, y) => { const i = (clamp(round(y), 0, p.h - 1) * p.w + clamp(round(x), 0, p.w - 1)) * 4; return (p.d[i] * .3 + p.d[i + 1] * .59 + p.d[i + 2] * .11) / 255; };
    const clear = pair.map((q, m) => { const o = pair[1 - m]; let all = 0, n = 0; for (let t = 0; t < 96; t++) { const c = Math.cos(t / 48 * Math.PI), s = Math.sin(t / 48 * Math.PI), at1 = (r) => grey1(q.at[0] + c * q.size[0] * r, q.at[1] + s * q.size[1] * r); if (hypot((q.at[0] + c * q.size[0] - o.at[0]) / o.size[0], (q.at[1] + s * q.size[1] - o.at[1]) / o.size[1]) > .9) continue; let best = 0; for (let r = .92; r < 1.09; r += .02) best = max(best, abs(at1(r - .05) - at1(r + .05)), (at1(r - .05) + at1(r + .05)) / 2 - at1(r)); all += best; n++; } return n > 3 ? all / n : 0; });
    return max(...clear) > .03 && max(...clear) > min(...clear) * 1.5 ? (clear[0] > clear[1] ? 'left' : 'right') : 'line';
  }
  /* lookOf(dots, w, h, like, near): what is there beside and below the halves, in short, for whoever paints what goes on under them: base, its colour; second, one that is drawn on it, or null; runs: 'across', 'down' or
     '' for how that one lies. like: what is of that kind, 0 to 1; near: which dots to look at. */
  function lookOf(dots, w, h, like, near) {
    const bins = new Map(), key = (k) => (dots[k * 3] >> 5) * 64 + (dots[k * 3 + 1] >> 5) * 8 + (dots[k * 3 + 2] >> 5), on = []; for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = y * w + x; if (like[k] < .97 || !near(k)) continue; on.push(k); const b = bins.get(key(k)) || [0, 0, 0, 0]; for (let c = 0; c < 3; c++) b[c] += dots[k * 3 + c]; b[3]++; bins.set(key(k), b); }
    if (!on.length) return null; const all = [...bins.values()].sort((a, b) => b[3] - a[3]).map((b) => ({ c: [b[0] / b[3], b[1] / b[3], b[2] / b[3]], n: b[3] })), base = all[0].c, away = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), tone = (c) => { const l = hypot(...c) || 1; return c.map((v) => v / l * 220); };
    /* A fold of it is darker and of the same colour: that is no second one. */
    const others = all.filter((b) => away(b.c, base) > 55 && (away(tone(b.c), tone(base)) > 22 || hypot(...b.c) > hypot(...base) * 1.35)), best = others[0]; if (!best || others.filter((b) => away(b.c, best.c) < 60).reduce((n, b) => n + b.n, 0) < on.length * .07) return { base, second: null, runs: '' };
    const rows = new Map(), columns = new Map(), put = (m, i, v) => { const q = m.get(i) || [0, 0]; q[0] += v; q[1]++; m.set(i, q); }; on.forEach((k) => { const c = [dots[k * 3], dots[k * 3 + 1], dots[k * 3 + 2]], v = away(c, best.c) < away(c, base) ? 1 : 0; put(rows, floor(k / w), v); put(columns, k % w, v); });
    const uneven = (m) => { const l = [...m.values()].filter((q) => q[1] > 5).map((q) => q[0] / q[1]), mean = l.reduce((a, v) => a + v, 0) / (l.length || 1); return l.reduce((a, v) => a + (v - mean) ** 2, 0) / (l.length || 1); }, a = uneven(rows), b = uneven(columns); return { base, second: best.c, runs: a > b * 2 ? 'across' : b > a * 2 ? 'down' : '' };
  }
  const WORN = { follows: 'tight', hangs: 'tight', hard: 'stiff' }, TIES = { follows: .5, hangs: .35, hard: .7, apart: .06 };
  function bustOf(p, alpha, face, pair, { meet = '', wear = '', middle = 0 } = {}) {
    if (meet === 'auto') meet = drawnAs(p, pair); const front = meet === 'left' ? 1 : meet === 'right' ? 2 : 0, asked = !!(meet || wear);
    const { w: W, h: H } = p, big = (pair[0].size[0] + pair[1].size[0]) / 2, xs = pair.flatMap(({ at, size }) => [at[0] - size[0] * 1.6, at[0] + size[0] * 1.6]), ys = pair.flatMap(({ at, size }) => [at[1] - size[1] * 1.9, at[1] + size[1] * (asked ? 2.4 : 1.6)]);
    const x0 = max(0, floor(min(...xs))), y0 = max(0, floor(min(...ys))), w = min(W, ceil(max(...xs))) - x0, h = min(H, ceil(max(...ys))) - y0, n = w * h, each = (f) => { const out = new Float32Array(n); for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) out[k] = f(x + x0, y + y0, k); return out; };
    const mid = [0, 1].map((c) => (pair[0].at[c] + pair[1].at[c]) / 2), tall = (pair[0].size[1] + pair[1].size[1]) / 2, body = each((x, y) => alpha[y * W + x]), { skin: found, other } = skinOn(p, face, [x0, y0, w, h], alpha, [face.neck, [mid[0], mid[1] - tall * .6], [mid[0], mid[1] - tall]]);
    /* A drawn outline of the skin is as thin as a line: it is no cloth, and goes with the skin. */
    const worn = Float32Array.from(found, (v, k) => (v < .5 && other[k] < .5 && body[k] > .5 ? 1 : 0)), broad = evenly(evenly(worn, w, h, big * .03).map((v) => (v > .8 ? 1 : 0)), w, h, big * .035), skin = Float32Array.from(found, (v, k) => max(v, worn[k] && broad[k] < .02 ? 1 : 0));
    const oval = pair.map(({ at, size }) => each((x, y) => hypot((x - at[0]) / size[0], (y - at[1]) / size[1]))), dots = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const i = ((y0 + floor(k / w)) * W + x0 + k % w) * 4; for (let c = 0; c < 3; c++) dots[k * 3 + c] = p.d[i + c]; }
    /* The line between the two: from row to row the darkest way down near the middle, which is the fold. */
    const l = round(max(4, big * .45)), wide = 2 * l + 1, cost = new Float32Array(h * wide), from = new Int8Array(h * wide), at = (y, s) => clamp(round(mid[0] + middle - x0) + s - l, 0, w - 1); let seam = new Float32Array(h);
    for (let y = 0; y < h; y++) for (let s = 0; s < wide; s++) { const k = y * w + at(y, s), dark = (dots[k * 3] + dots[k * 3 + 1] + dots[k * 3 + 2]) / 765; let best = y ? 1e9 : 0; if (y) for (let q = -1; q < 2; q++) if (s + q >= 0 && s + q < wide && cost[(y - 1) * wide + s + q] + abs(q) * .03 < best) { best = cost[(y - 1) * wide + s + q] + abs(q) * .03; from[y * wide + s] = q; } cost[y * wide + s] = best + dark + .25 * ((s - l) / l) ** 2; }
    let s1 = 0; for (let s = 1; s < wide; s++) if (cost[(h - 1) * wide + s] < cost[(h - 1) * wide + s1]) s1 = s; for (let y = h - 1; y >= 0; y--) { seam[y] = at(y, s1); s1 += from[y * wide + s1]; }
    const grey = asked ? greyOf(dots) : null;
    /* One before the other: then it is the side of the front one that parts them. */
    if (front) { const q = pair[front - 1], way = front === 1 ? 1 : -1, first = Float32Array.from({ length: h }, (_, y) => q.at[0] - x0 + way * q.size[0] * Math.sqrt(1 - min(.85, abs((y + y0 - q.at[1]) / q.size[1])) ** 2)), side1 = creases(blurred(grey, w, h, max(.8, big * .012)), w, h, 1, max(1, round(big * .035))); seam = pathOf(h, w, first, max(3, round(big * .22)), (y, x) => -min(.3, side1[y * w + x]) * 3.2).map((x) => clamp(x + way * max(1, big * .045), 0, w - 1)); }          // its drawn line goes with it
    const some = skin.reduce((q, v, k) => q + (min(oval[0][k], oval[1][k]) < 1 ? v : 0), 0), all = body.reduce((q, v, k) => q + (min(oval[0][k], oval[1][k]) < 1 ? v : 0), 0) || 1, dressed = some < all * .97, over = big * .2;
    /* Skin that goes on past the oval lets go slowly; where the figure ends there it is an outline, and goes along whole. */
    const goesOn = (m, x, y) => { const { at: [cx, cy], size } = pair[m], u = (x - cx) / size[0], v = (y - cy) / size[1], far = 1.45 / max(.2, hypot(u, v)), i = round(cx + u * far * size[0]) - x0, j = round(cy + v * far * size[1]) - y0; return i < 0 || i >= w ? 0 : body[clamp(j, 0, h - 1) * w + i]; };
    /* A half: its own skin, and under the cloth a strip more; the lower of the two also past the fold, for when they part. */
    const cloth = each((x, y, k) => { const r = min(oval[0][k], oval[1][k]), rim = min(x - x0, w - 1 - x + x0, y - y0, h - 1 - y + y0 + (y0 + h >= H ? 1e4 : 0)); return (1 - skin[k]) * (1 - other[k]) * body[k] * eased(clamp((1.75 - r) / .3)) * eased(clamp(rim / (big * .2))); });
    /* Where what is worn ends below, when it follows the shape: for each column, over both or for each half. */
    const inBox = pair.map(({ at: [x, y], size }) => ({ at: [x - x0, y - y0], size })), alike = body.map((v, k) => ((dressed ? skin[k] < .1 && other[k] < .02 : skin[k] > .9) ? v : 0)), ends = asked ? endsOf(dots, w, h, body, alike, inBox) : null, past = (k) => !!ends && floor(k / w) >= ends[k % w]; if (ends) for (let k = 0; k < n; k++) if (past(k)) cloth[k] = 0;
    const folds = asked && wear !== 'hangs' && wear !== 'hard' ? (front ? inBox.map((q) => foldOf(grey, w, h, [q], false, ends)) : [foldOf(grey, w, h, inBox, dressed, ends)]) : [];
    const sure = folds.length > 0 && folds.every((f) => f.sure), opens = folds.length > 0 && (wear === 'follows' || !wear || sure), as = opens ? 'follows' : wear === 'hard' ? 'hard' : 'hangs', foldFor = (m) => folds[front ? m : 0].line;
    /* The line that is seen in each column, and the picture without the shadow that lies under it. */
    const lineAt = (x) => { if (!front) return foldFor(0)[x]; const a = foldFor(2 - front)[x], y = clamp(round(a), 0, h - 1); return (front === 1 ? x > seam[y] : x < seam[y]) ? a : foldFor(front - 1)[x]; }, seenLine = opens && Float32Array.from({ length: w }, (_, x) => min(ends ? ends[x] - 1 : h, lineAt(x)));
    /* Where the two lines cross, what is drawn in the corner belongs to the halves: the line runs below it. */
    const cross = opens && front ? [...seenLine].findIndex((v, x) => x >= seam[clamp(round(v), 0, h - 1)] && x > min(...inBox.map((q) => q.at[0]))) : -1;
    const shade = opens && shadeOf(grey, w, h, body, seenLine, tall, ends), source = opens ? dots.slice() : dots;
    if (opens) for (let k = 0; k < n; k++) { const x = k % w + x0, y = floor(k / w), near = max(...pair.map((q) => 1 - eased(clamp((abs(x - q.at[0]) / q.size[0] - .9) / .25))), !front && x > pair[0].at[0] && x < pair[1].at[0] ? 1 : 0); shade[k] = y > seenLine[k % w] ? 1 - (1 - shade[k]) * near * body[k] : 1; if (shade[k] < 1) for (let c = 0; c < 3; c++) source[k * 3 + c] = min(255, dots[k * 3 + c] / shade[k]); }
    const within = (m, k) => (opens && floor(k / w) > (front ? max(foldFor(m)[k % w], seenLine[k % w]) : foldFor(m)[k % w]) ? 0 : 1), sideOf = (m) => each((x, y) => (m ? -1 : 1) * (seam[y - y0] - (x - x0)));
    /* Between the two, below where their outlines cross, is the body: neither takes that along. */
    const ownSide = (m, x, y, k) => (front && opens && y > pair[m].at[1] && (x - pair[m].at[0]) * (m ? -1 : 1) > 0 ? 1 - eased(clamp((oval[m][k] - 1.06) / .04)) : 1), between1 = (k) => front && dressed && min(...[0, 1].map((m) => ownSide(m, k % w + x0, floor(k / w) + y0, k))) < .99;
    /* What is hidden of it is only there where something lies over it, so at rest the picture is as it was. */
    let above = Float32Array.from(skin, () => 0);
    /* Above the front half nothing is drawn where the two part: there one runs into the other. */
    const runs = (y) => (front ? eased(clamp((pair[front - 1].at[1] - y) / pair[front - 1].size[1] * 2.5 - 1.9)) * big * .5 : 0);
    const parts = (front === 1 ? [0, 1] : [1, 0]).flatMap((m) => {
      const side = sideOf(m), before1 = above, reach = front && m !== front - 1 ? big * .45 : over, list = [];
      /* Its own piece of the cloth, where one half lies before the other: the one behind goes on under the one before it. */
      const worn1 = front && dressed ? each((x, y, k) => cloth[k] * within(m, k) * ownSide(m, x, y, k) * max(front === m + 1 ? (runs(y) > 1 ? eased(clamp(side[k] / runs(y) + .5)) : side[k] >= 0 ? 1 : 0) : clamp(side[k] + .5), before1[k] > .01 && (y < pair[m].at[1] || oval[m][k] < 1.04) ? eased(clamp((side[k] + reach) / (reach * .6))) : 0)) : null;
      if (worn1) { const own2 = Float32Array.from(skin, (v, k) => (v < .1 && other[k] < .5 && body[k] > .5 && side[k] > -runs(y0 + floor(k / w)) / 2 - (runs(y0 + floor(k / w)) > 1 ? 1 : 0) && within(m, k) ? 1 : 0)); list.push({ name: 'worn-' + (m + 1), full: poured(dots, 3, own2, w, h), cut: worn1 }); above = Float32Array.from(above, (v, k) => max(v, worn1[k])); }
      const mine = each((x, y, k) => skin[k] * clamp(side[k] + .5) * (body[k] > .5 ? 1 : 0)), seen = Float32Array.from(mine, (v) => (v > .9 ? 1 : 0)), full = poured(dots, 3, seen, w, h), near = evenly(seen, w, h, reach / 2);
      const shape = each((x, y, k) => { const low1 = opens ? eased(clamp((y - pair[m].at[1]) / pair[m].size[1] * 3)) * .3 : 0, r = oval[m][k] - low1, up = eased(clamp((pair[m].at[1] - y) / pair[m].size[1] + .5)); return (1 - goesOn(m, x, y) * eased(clamp((oval[1 - m][k] - .9) / .4)) * eased(clamp((r - 1.02 + .17 * up) / (.16 + .24 * up)))) * (1 - eased(clamp((r - 1.35) / .2))) * body[k] * within(m, k); });
      const over1 = (k) => (worn1 ? max(worn1[k], before1[k]) : max(front ? 0 : cloth[k] * clamp(side[k] + 1), above[k]));
      const cut = each((x, y, k) => shape[k] * max(mine[k], eased(clamp(near[k] / .16)) * eased(clamp((side[k] + reach) / (reach * .6))) * (over1(k) > .01 ? 1 : 0))); above = front ? Float32Array.from(above, (v, k) => max(v, cut[k])) : cut;
      return list.concat({ name: 'chest-' + (m + 1), full, cut });
    }).reverse();
    if (dressed && !front) { const own2 = Float32Array.from(skin, (v, k) => (v < .1 && other[k] < .5 && body[k] > .5 && within(0, k) ? 1 : 0)); parts.push({ name: 'top', full: poured(dots, 3, own2, w, h), cut: opens ? cloth.map((v, k) => v * within(0, k)) : cloth }); }
    /* What is under them: all that they cover is given the colours, and the outline, of what stands still around it. */
    const open = Float32Array.from(skin, (_, k) => parts.reduce((q, x) => q * (1 - x.cut[k]), 1)), below = (k) => opens && floor(k / w) > seenLine[k % w], firm1 = blurred(Float32Array.from(open, (v) => (v < .02 ? 1 : 0)), w, h, max(1, big * .03)), shut = blurred(Float32Array.from(open, (v, k) => (v < .02 || body[k] < .97 && v < .9 && firm1[k] > .02 ? 1 : 0)), w, h, 1)          /* a soft edge of the figure only beside what is wholly covered: where the cover thins out the picture itself is seen */, still = shut.map((v, k) => (v < .01 || below(k) || (open[k] > .02 && between1(k)) || (asked && other[k] > .02) ? 1 : 0)), four = new Float32Array(n * 4); for (let k = 0; k < n; k++) { for (let c = 0; c < 3; c++) four[k * 4 + c] = source[k * 3 + c]; four[k * 4 + 3] = body[k]; }
    const under = poured(four, 4, still.map((v, k) => (past(k) ? 0 : v)), w, h); if (ends) for (let k = 0; k < n; k++) if (still[k] && past(k)) for (let c = 0; c < 4; c++) under[k * 4 + c] = four[k * 4 + c];          // what begins below the cloth stays where it is
    /* Under a fold it is what goes on below it, not an arm beside it: skin under skin, cloth under cloth. */
    if (opens) { /* A strip between the fold and a belt that is all shadow says nothing of the cloth: then it is what lies beside it. */ const thin = (x) => ends[x] < h && ends[x] - seenLine[x] < tall * .16, same = alike.map((v, k) => (past(k) || (thin(k % w) && floor(k / w) > seenLine[k % w]) ? 0 : v)), like = (k) => same[k] > .97 && !(front && abs(k % w - cross) < big * .3 && floor(k / w) < seenLine[k % w] + tall * .22), weave = weaveOf(source, w, h, same, seenLine, tall), own3 = poured(weave.wide, 3, still.map((v, k) => (v && like(k) && (!below(k) || floor(k / w) > seenLine[k % w] + tall * .03) ? 1 : 0)), w, h); for (let k = 0; k < n; k++) { const x = k % w, up = seenLine[x] - floor(k / w); if (still[k] || up < 0) continue; const on = 1 - eased(clamp(up / tall / 1.4 - .3)); for (let c = 0; c < 3; c++) under[k * 4 + c] += (own3[k * 3 + c] - under[k * 4 + c]) * on; } turnedOver(under, source, weave, same, w, h, seenLine, tall, still.map((v, k) => (1 - v) * max(...pair.map((q) => 1 - eased(clamp((abs(k % w + x0 - q.at[0]) / q.size[0] - .85) / .3))), !front && k % w + x0 > pair[0].at[0] && k % w + x0 < pair[1].at[0] ? 1 : 0)), ends); }
    const hidden = asked && new Float32Array(W * H), d = new Uint8ClampedArray(p.d), low = Float32Array.from(alpha); for (let k = 0; k < n; k++) { const o = (y0 + floor(k / w)) * W + x0 + k % w; for (let c = 0; c < 3; c++) d[o * 4 + c] = under[k * 4 + c]; low[o] = under[k * 4 + 3]; if (hidden) hidden[o] = 1 - still[k]; }
    const veilOf = (k) => { const m = front && (seam[floor(k / w)] - k % w) * (front === 1 ? 1 : -1) >= 0 ? front - 1 : front ? 2 - front : seam[floor(k / w)] - k % w >= 0 ? 0 : 1; return parts.find((x) => x.name === (dressed ? (front ? 'worn-' + (m + 1) : 'top') : 'chest-' + (m + 1))); };
    const solid = cross >= 0 && parts.map((x) => x.cut.slice());
    /* The shadow under a half goes with it, as a thin dark veil on its lower edge: when the half lifts it leaves the body. */
    /* Where the two veils meet, each has a part of it and they thin out into one another: pressed apart they leave no edge. Over each other they are as dark as one. */
    const veil = (k, dark) => {
      const to = veilOf(k), other1 = front && parts.find((x) => x !== to && x.name.slice(0, -1) === to.name.slice(0, -1)), share = other1 && !(other1.cut[k] > .004) ? .5 + .5 * eased(clamp(abs(seam[floor(k / w)] - k % w) / (big * .3))) : 1;
      [[to, share], [other1, 1 - share]].forEach(([x, part]) => { if (!x || !part) return; x.cut[k] = 1 - (1 - dark) ** part; for (let c = 0; c < 3; c++) x.full[k * 3 + c] = 0; });
    };
    if (opens) for (let k = 0; k < n; k++) if (shade[k] < .995 && !(veilOf(k).cut[k] > .004)) veil(k, 1 - shade[k]);
    /* In the corner where the two lines cross there are scraps of both that lie on neither half. What is under them goes straight on from one side to the other; what is darker than that, and nothing else, goes with the half it lies at. At rest it is the picture. */
    if (cross >= 0) { const y1 = seenLine[cross], put = (k) => ((y0 + floor(k / w)) * W + x0 + k % w) * 4, l = max(0, round(cross - big * .42)), r = min(w - 1, round(cross + big * .42)), wide = max(1, round(big * .04));
      for (let y = max(0, round(y1 - big * .5)); y < min(h, y1 + big * .6); y++) {
        const side = (x, way) => { const sum = [0, 0, 0, 0]; for (let i = 0; i < wide; i++) { const k = y * w + clamp(x + way * i, 0, w - 1); if (body[k] > .97 && !past(k)) { for (let c = 0; c < 3; c++) sum[c] += d[put(k) + c]; sum[3]++; } } return sum[3] ? sum.slice(0, 3).map((v) => v / sum[3]) : null; }, a = side(l, -1), b = side(r, 1); if (!a || !b) continue;
        for (let x = l; x <= r; x++) {
          const k = y * w + x, o = put(k), fill = 1 - eased(clamp((max(abs(x - cross) / big, abs(y - y1) / big) - .28) / .13)), firm = max(...solid.map((q) => q[k])); if (!fill || body[k] < .97 || past(k)) continue; const t = (x - l) / (r - l || 1), is = [0, 1, 2].map((c) => dots[k * 3 + c]);
          for (let c = 0; c < 3; c++) { const v = d[o + c] + (a[c] + (b[c] - a[c]) * t - d[o + c]) * fill; d[o + c] = firm < .5 ? max(v, is[c]) : v; } if (firm > .97) continue;
          const to = firm > .004 ? parts[solid.findIndex((q) => q[k] === firm)] : veilOf(k); parts.forEach((q, i) => { if (q !== to) q.cut[k] = solid[i][k]; }); const under1 = [0, 1, 2].map((c) => parts.slice().reverse().reduce((v, q) => (q === to ? v : v + (q.full[k * 3 + c] - v) * q.cut[k]), d[o + c]));
          const cut = max(firm, clamp(1 - (is[0] + is[1] + is[2]) / (under1[0] + under1[1] + under1[2] || 1))); if (firm <= .004 && cut < .5) { parts.forEach((q) => { q.cut[k] = 0; }); for (let c = 0; c < 3; c++) d[o + c] = is[c] / (1 - cut); veil(k, cut); continue; } to.cut[k] = cut; if (cut > .004) for (let c = 0; c < 3; c++) to.full[k * 3 + c] = clamp((is[c] - (1 - cut) * under1[c]) / cut, 0, 255);
        } } }
    /* Each only as large as what is in it, with a clear rim; at the edge of the picture none, so that nothing opens there. */
    const sheets = parts.map(({ name, full, cut }) => {
      let l0 = w, t0 = h, r0 = -1, b0 = -1; cut.forEach((v, k) => { if (v < .004) return; const x = k % w, y = floor(k / w); l0 = min(l0, x); r0 = max(r0, x); t0 = min(t0, y); b0 = max(b0, y); }); if (r0 < 0) return null; l0 = max(0, l0 - 2); t0 = max(0, t0 - 2); r0 = min(w - 1, r0 + 2); b0 = min(h - 1, b0 + 2);
      const sheet = { w: r0 - l0 + 1, h: b0 - t0 + 1 }; sheet.d = new Uint8ClampedArray(sheet.w * sheet.h * 4); for (let y = 0; y < sheet.h; y++) for (let x = 0; x < sheet.w; x++) { const k = (y + t0) * w + x + l0, o = (y * sheet.w + x) * 4; for (let c = 0; c < 3; c++) sheet.d[o + c] = full[k * 3 + c]; sheet.d[o + 3] = cut[k] * 255; }
      return { name, sheet, at: [x0 + l0, y0 + t0, sheet.w, sheet.h] };
    }).filter(Boolean);
    const soft = [Object.assign({ kind: 'bust', name: 'chest', pair: pair.map(({ at: a, size }) => ({ at: a.map(round), size: size.map(round) })) }, front ? { front, tied: TIES.apart } : asked && dressed ? { tied: TIES[as] } : {})]; let cover = null;
    if (dressed) { cover = new Float32Array(W * H).fill(1); for (let k = 0; k < n; k++) cover[(y0 + floor(k / w)) * W + x0 + k % w] = 1 - skin[k]; const lines = necklines(skin, body, w, h, [mid[0] - x0, mid[1] - y0 - tall * .35], big).map((q) => q.map(([x, y]) => [round(x + x0), round(y + y0)])), cloth1 = { kind: 'cloth', material: asked ? WORN[as] : 'tight', mask: 'top-mask', lines };
      if (front) soft.push(...[1, 2].map((m) => Object.assign({}, cloth1, { name: 'worn-' + m, over: ['chest-' + m] }))); else soft.push(Object.assign({ kind: 'cloth', name: 'top', over: ['chest'] }, cloth1)); }
    /* What is worn is looked at beside the halves and a little over them, never below the fold: a belt or a skirt begins there. */
    const around = (k) => { const r = min(oval[0][k], oval[1][k]); return !past(k) && r > 1.08 && r < 1.9; }, beside = (k) => { const y = floor(k / w) + y0; return around(k) && pair.some(({ at, size }, m) => y > at[1] - size[1] * 1.3 && y < at[1] + size[1] * .55 && oval[m][k] < 1.9); };
    /* between: the line that was found between them, as points of the picture, for whoever shows it. */
    return Object.assign({ d, alpha: low, parts: sheets, cover, soft }, asked ? { look: Object.assign({ worn: dressed }, lookOf(dots, w, h, alike, beside) || lookOf(dots, w, h, alike, around)), hidden, meet: front ? meet : 'line', wear: as, sure, between: [...seam].map((x, y) => [round(x + x0), y + y0]).filter((_, y) => y % 6 === 0 && inBox.every((q) => abs(y - q.at[1]) < q.size[1] * .7)) } : {});
  }
  /* paintedUnder({ d, alpha, hidden }, w, painted, [x0, y0]): what somebody else painted for the place under the halves, laid into it. Only what is hidden is taken, and its light and colours are led over to those around
     it, so that no edge shows; then its cloth is given the colour of the cloth beside it (`look`), for a painter that keeps what is around and still paints its white too warm. Changes d. painted: { w, h, d }, as large as the picture; x0, y0: where it lies. */
  /* clothLike(d, at, hides, free, w, h, look): the cloth in the fill gets the mean of each colour channel, and the spread, of the cloth in a ring around it. One spread for all three, or a white would take on a tint where it is light. Of two
     colours each is measured by itself, so it does not matter how much of each there is. What is far from the colours of the cloth, such as the skin over a neckline, is not touched, nor is a fill that is meant to be of another colour. */
  function clothLike(d, at, hides, free, w, h, look) {
    const tones = look ? [look.base, look.second].filter(Boolean) : [], n = w * h, r = max(2, round(w * .07)); if (!tones.length) return;
    const apart = (v, o, q) => hypot(v[o] - q[0], v[o + 1] - q[1], v[o + 2] - q[2]), nearest = (v, o) => (tones[1] && apart(v, o, tones[1]) < apart(v, o, tones[0]) ? 1 : 0);
    /* How many hidden dots lie within r of each: some for one in the ring, not all for one at the rim of the fill. */
    const count = (from, step, line, across) => { const out = new Float32Array(n); for (let j = 0; j < across; j++) { const o = j * line; let sum = 0; for (let i = 0; i < r; i++) sum += from[o + min(i, n / across - 1) * step]; for (let i = 0; i < n / across; i++) { if (i + r < n / across) sum += from[o + (i + r) * step]; out[o + i * step] = sum; if (i >= r) sum -= from[o + (i - r) * step]; } } return out; };
    const firm = Float32Array.from(hides, (v) => (v > 0 ? 1 : 0)), near = count(count(firm, 1, w, h), w, 1, w), full = (2 * r + 1) ** 2, sums = tones.map(() => [0, 1].map(() => new Float64Array(7)));
    for (let k = 0; k < n; k++) {
      const o = at(k) * 4; if (o < 0) continue; let s = null; if (!hides[k]) { if (near[k] > .5) { const i = nearest(d, o); if (apart(d, o, tones[i]) < 45) s = sums[i][0]; } } else if (hides[k] > .9 && near[k] < full - .5 && apart(free, k * 3, tones[nearest(free, k * 3)]) < 45) { const i = nearest(d, o); if (apart(d, o, tones[i]) < 100) s = sums[i][1]; }
      if (s) { s[6]++; for (let c = 0; c < 3; c++) { s[c] += d[o + c]; s[3 + c] += d[o + c] ** 2; } }
    }
    const fits = sums.filter(([ring, fill]) => min(ring[6], fill[6]) >= 40).map((two) => { const [a, b] = two.map((s) => { const m = [0, 1, 2].map((c) => s[c] / s[6]); return { m, wide: Math.sqrt(max(0, m.reduce((q, v, c) => q + s[3 + c] / s[6] - v * v, 0) / 3)) }; }); return { to: a.m, from: b.m, gain: clamp((a.wide + 2) / (b.wide + 2), .7, 1.2), much: 1 - eased(clamp((apart(a.m, 0, b.m) - 50) / 40)) }; }); if (!fits.length) return;
    for (let k = 0; k < n; k++) {
      const o = at(k) * 4; if (o < 0 || !hides[k]) continue; let sum = 0, far = 1e9; const is = [d[o], d[o + 1], d[o + 2]], v = [0, 0, 0];
      for (const f of fits) { const q = apart(is, 0, f.from), part = 1 / (1 + q * q); far = min(far, q); sum += part; for (let c = 0; c < 3; c++) v[c] += part * f.much * (f.to[c] + (is[c] - f.from[c]) * f.gain - is[c]); }
      const much = (1 - eased(clamp((far - 60) / 50))) * hides[k] / sum; for (let c = 0; c < 3; c++) d[o + c] = clamp(is[c] + v[c] * much, 0, 255);
    }
  }
  function paintedUnder({ d, alpha, hidden, look }, wide, painted, [x0, y0]) {
    const { w, h } = painted, high = hidden.length / wide, n = w * h, off = new Float32Array(n * 3), known = new Float32Array(n), at = (k) => { const x = k % w + x0, y = floor(k / w) + y0; return x < 0 || y < 0 || x >= wide || y >= high ? -1 : y * wide + x; };
    for (let k = 0; k < n; k++) { const o = at(k); if (o < 0 || hidden[o] > 0 || alpha[o] < .97) continue; known[k] = 1; for (let c = 0; c < 3; c++) off[k * 3 + c] = d[o * 4 + c] - painted.d[k * 4 + c]; }
    const free = new Float32Array(n * 3), hides = new Float32Array(n); for (let k = 0; k < n; k++) { const o = at(k); if (o < 0) continue; hides[k] = hidden[o]; for (let c = 0; c < 3; c++) free[k * 3 + c] = d[o * 4 + c]; }
    const led = poured(off, 3, known, w, h); for (let k = 0; k < n; k++) { const o = at(k); if (o < 0 || !hidden[o]) continue; const rim = eased(clamp(min(k % w, w - 1 - k % w, floor(k / w), h - 1 - floor(k / w)) / (w * .03))) * hidden[o]; for (let c = 0; c < 3; c++) d[o * 4 + c] += (clamp(painted.d[k * 4 + c] + led[k * 3 + c], 0, 255) - d[o * 4 + c]) * rim; }
    clothLike(d, at, hides, free, w, h, look);
  }
  /* The edge of the cloth against the skin, seen from the middle of the neckline all round: lines of points that are to stay one curve. */
  function necklines(skin, body, w, h, [cx, cy], big) {
    const lines = []; let line = []; const end = () => { if (line.length > 3) lines.push(line); line = []; };
    for (let a = 0; a <= 72; a++) { const t = Math.PI * (a / 36 - .5), c = Math.cos(t), s = Math.sin(t); let hit = null; for (let r = 2; r < big * 2.6 && !hit; r += 1) { const x = round(cx + c * r), y = round(cy + s * r); if (x < 1 || y < 1 || x > w - 2 || y > h - 2) break; const k = y * w + x; if (body[k] < .5) break; if (skin[k] < .5) hit = [x, y]; } const last = line[line.length - 1]; if (hit && last && hypot(hit[0] - last[0], hit[1] - last[1]) > big * .45) end(); if (hit) line.push(hit); else end(); } end();
    return lines.slice(0, 12);
  }
