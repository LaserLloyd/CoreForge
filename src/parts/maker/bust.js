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
     Under a half and under cloth lies the colour of what is seen beside it, plainly: only the strip that a moving edge can uncover is ever seen. */
  function bustOf(p, alpha, face, pair) {
    const { w: W, h: H } = p, big = (pair[0].size[0] + pair[1].size[0]) / 2, xs = pair.flatMap(({ at, size }) => [at[0] - size[0] * 1.6, at[0] + size[0] * 1.6]), ys = pair.flatMap(({ at, size }) => [at[1] - size[1] * 1.9, at[1] + size[1] * 1.6]);
    const x0 = max(0, floor(min(...xs))), y0 = max(0, floor(min(...ys))), w = min(W, ceil(max(...xs))) - x0, h = min(H, ceil(max(...ys))) - y0, n = w * h, each = (f) => { const out = new Float32Array(n); for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k++) out[k] = f(x + x0, y + y0, k); return out; };
    const mid = [0, 1].map((c) => (pair[0].at[c] + pair[1].at[c]) / 2), tall = (pair[0].size[1] + pair[1].size[1]) / 2, body = each((x, y) => alpha[y * W + x]), { skin: found, other } = skinOn(p, face, [x0, y0, w, h], alpha, [face.neck, [mid[0], mid[1] - tall * .6], [mid[0], mid[1] - tall]]);
    /* A drawn outline of the skin is as thin as a line: it is no cloth, and goes with the skin. */
    const worn = Float32Array.from(found, (v, k) => (v < .5 && other[k] < .5 && body[k] > .5 ? 1 : 0)), broad = evenly(evenly(worn, w, h, big * .03).map((v) => (v > .8 ? 1 : 0)), w, h, big * .035), skin = Float32Array.from(found, (v, k) => max(v, worn[k] && broad[k] < .02 ? 1 : 0));
    const oval = pair.map(({ at, size }) => each((x, y) => hypot((x - at[0]) / size[0], (y - at[1]) / size[1]))), dots = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const i = ((y0 + floor(k / w)) * W + x0 + k % w) * 4; for (let c = 0; c < 3; c++) dots[k * 3 + c] = p.d[i + c]; }
    /* The line between the two: from row to row the darkest way down near the middle, which is the fold. */
    const l = round(max(4, big * .45)), wide = 2 * l + 1, cost = new Float32Array(h * wide), from = new Int8Array(h * wide), at = (y, s) => clamp(round(mid[0] - x0) + s - l, 0, w - 1), seam = new Float32Array(h);
    for (let y = 0; y < h; y++) for (let s = 0; s < wide; s++) { const k = y * w + at(y, s), dark = (dots[k * 3] + dots[k * 3 + 1] + dots[k * 3 + 2]) / 765; let best = y ? 1e9 : 0; if (y) for (let q = -1; q < 2; q++) if (s + q >= 0 && s + q < wide && cost[(y - 1) * wide + s + q] + abs(q) * .03 < best) { best = cost[(y - 1) * wide + s + q] + abs(q) * .03; from[y * wide + s] = q; } cost[y * wide + s] = best + dark + .25 * ((s - l) / l) ** 2; }
    let s1 = 0; for (let s = 1; s < wide; s++) if (cost[(h - 1) * wide + s] < cost[(h - 1) * wide + s1]) s1 = s; for (let y = h - 1; y >= 0; y--) { seam[y] = at(y, s1); s1 += from[y * wide + s1]; }
    const some = skin.reduce((q, v, k) => q + (min(oval[0][k], oval[1][k]) < 1 ? v : 0), 0), all = body.reduce((q, v, k) => q + (min(oval[0][k], oval[1][k]) < 1 ? v : 0), 0) || 1, dressed = some < all * .97, over = big * .2;
    /* Skin that goes on past the oval lets go slowly; where the figure ends there it is an outline, and goes along whole. */
    const goesOn = (m, x, y) => { const { at: [cx, cy], size } = pair[m], u = (x - cx) / size[0], v = (y - cy) / size[1], far = 1.45 / max(.2, hypot(u, v)), i = round(cx + u * far * size[0]) - x0, j = round(cy + v * far * size[1]) - y0; return i < 0 || i >= w ? 0 : body[clamp(j, 0, h - 1) * w + i]; };
    /* A half: its own skin, and under the cloth a strip more; the lower of the two also past the fold, for when they part. */
    const cloth = each((x, y, k) => { const r = min(oval[0][k], oval[1][k]), rim = min(x - x0, w - 1 - x + x0, y - y0, h - 1 - y + y0 + (y0 + h >= H ? 1e4 : 0)); return (1 - skin[k]) * (1 - other[k]) * body[k] * eased(clamp((1.75 - r) / .3)) * eased(clamp(rim / (big * .2))); });
    /* What is hidden of it is only there where something lies over it, so at rest the picture is as it was. */
    let above = Float32Array.from(skin, () => 0);
    const parts = [1, 0].map((m) => {
      const side = each((x, y) => (m ? -1 : 1) * (seam[y - y0] - (x - x0))), mine = each((x, y, k) => skin[k] * clamp(side[k] + .5) * (body[k] > .5 ? 1 : 0)), seen = Float32Array.from(mine, (v) => (v > .9 ? 1 : 0)), full = poured(dots, 3, seen, w, h), near = evenly(seen, w, h, over / 2);
      const shape = each((x, y, k) => { const r = oval[m][k], up = eased(clamp((pair[m].at[1] - y) / pair[m].size[1] + .5)); return (1 - goesOn(m, x, y) * eased(clamp((oval[1 - m][k] - .9) / .4)) * eased(clamp((r - 1.02 + .17 * up) / (.16 + .24 * up)))) * (1 - eased(clamp((r - 1.35) / .2))) * body[k]; });
      const cut = each((x, y, k) => shape[k] * max(mine[k], eased(clamp(near[k] / .16)) * eased(clamp((side[k] + over) / (over * .6))) * (max(cloth[k] * clamp(side[k] + 1), above[k]) > .01 ? 1 : 0))); above = cut;
      return { name: 'chest-' + (m + 1), full, cut };
    }).reverse();
    if (dressed) { const own2 = Float32Array.from(skin, (v, k) => (v < .1 && other[k] < .5 && body[k] > .5 ? 1 : 0)); parts.push({ name: 'top', full: poured(dots, 3, own2, w, h), cut: cloth }); }
    /* What is under them: all that they cover is given the colours, and the outline, of what stands still around it. */
    const open = Float32Array.from(skin, (_, k) => parts.reduce((q, x) => q * (1 - x.cut[k]), 1)), shut = blurred(Float32Array.from(open, (v, k) => (v < .02 || body[k] < .97 && v < .9 ? 1 : 0)), w, h, 1), still = shut.map((v) => (v < .01 ? 1 : 0)), four = new Float32Array(n * 4); for (let k = 0; k < n; k++) { for (let c = 0; c < 3; c++) four[k * 4 + c] = dots[k * 3 + c]; four[k * 4 + 3] = body[k]; }
    const under = poured(four, 4, still, w, h), d = new Uint8ClampedArray(p.d), low = Float32Array.from(alpha); for (let k = 0; k < n; k++) { const o = (y0 + floor(k / w)) * W + x0 + k % w; for (let c = 0; c < 3; c++) d[o * 4 + c] = under[k * 4 + c]; low[o] = under[k * 4 + 3]; }
    /* Each only as large as what is in it, with a clear rim; at the edge of the picture none, so that nothing opens there. */
    const sheets = parts.map(({ name, full, cut }) => {
      let l0 = w, t0 = h, r0 = -1, b0 = -1; cut.forEach((v, k) => { if (v < .004) return; const x = k % w, y = floor(k / w); l0 = min(l0, x); r0 = max(r0, x); t0 = min(t0, y); b0 = max(b0, y); }); if (r0 < 0) return null; l0 = max(0, l0 - 2); t0 = max(0, t0 - 2); r0 = min(w - 1, r0 + 2); b0 = min(h - 1, b0 + 2);
      const sheet = { w: r0 - l0 + 1, h: b0 - t0 + 1 }; sheet.d = new Uint8ClampedArray(sheet.w * sheet.h * 4); for (let y = 0; y < sheet.h; y++) for (let x = 0; x < sheet.w; x++) { const k = (y + t0) * w + x + l0, o = (y * sheet.w + x) * 4; for (let c = 0; c < 3; c++) sheet.d[o + c] = full[k * 3 + c]; sheet.d[o + 3] = cut[k] * 255; }
      return { name, sheet, at: [x0 + l0, y0 + t0, sheet.w, sheet.h] };
    }).filter(Boolean);
    const soft = [{ kind: 'bust', name: 'chest', pair: pair.map(({ at: a, size }) => ({ at: a.map(round), size: size.map(round) })) }]; let cover = null;
    if (dressed) { cover = new Float32Array(W * H).fill(1); for (let k = 0; k < n; k++) cover[(y0 + floor(k / w)) * W + x0 + k % w] = 1 - skin[k]; soft.push({ kind: 'cloth', name: 'top', over: ['chest'], material: 'tight', mask: 'top-mask', lines: necklines(skin, body, w, h, [mid[0] - x0, mid[1] - y0 - tall * .35], big).map((q) => q.map(([x, y]) => [round(x + x0), round(y + y0)])) }); }
    return { d, alpha: low, parts: sheets, cover, soft };
  }
  /* The edge of the cloth against the skin, seen from the middle of the neckline all round: lines of points that are to stay one curve. */
  function necklines(skin, body, w, h, [cx, cy], big) {
    const lines = []; let line = []; const end = () => { if (line.length > 3) lines.push(line); line = []; };
    for (let a = 0; a <= 72; a++) { const t = Math.PI * (a / 36 - .5), c = Math.cos(t), s = Math.sin(t); let hit = null; for (let r = 2; r < big * 2.6 && !hit; r += 1) { const x = round(cx + c * r), y = round(cy + s * r); if (x < 1 || y < 1 || x > w - 2 || y > h - 2) break; const k = y * w + x; if (body[k] < .5) break; if (skin[k] < .5) hit = [x, y]; } const last = line[line.length - 1]; if (hit && last && hypot(hit[0] - last[0], hit[1] - last[1]) > big * .45) end(); if (hit) line.push(hit); else end(); } end();
    return lines.slice(0, 12);
  }
