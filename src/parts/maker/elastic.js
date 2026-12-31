  /* ---- A drawing that came back a little different: a mole three dots lower, a jaw line beside the old one ----
     One move and one size for the whole picture (align.js) cannot put that right, and in motion every such line jumps. So the new picture is pulled
     onto the resting one piece by piece, everywhere but in the features that were to change: at a grid of points the small piece around each is
     looked for in the new picture, and what was found, smoothed, is how far to pull. Twice: broadly, then finer for small marks. */
  const elastic = (base, next, moving, area, most) => max(pull(base, next, moving, area, most, 72, .017, 1.6), pull(base, next, moving, area, most * .4, 150, .012, 1.3));
  function pull(base, next, moving, area, most, cells, size, soft) {
    const { w, h } = base, g = max(6, round(w / cells)), half = round(w * size), step = max(1, round(w / 512)), W = Math.ceil(w / g), H = Math.ceil(h / g), reach = max(2, round(most / step)), found = [0, 1, 2].map(() => new Float32Array(W * H));
    for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
      const x = min(w - 1, u * g), y = min(h - 1, v * g), q = y * w + x; if (area[q] <= 0 || moving[q] > .3) continue; const spots = [];
      let low = 255, high = 0; for (let j = -half; j <= half; j += step) for (let i = -half; i <= half; i += step) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= w || b >= h || moving[b * w + a] > .3) continue; const k = (b * w + a) * 4, s = grey(base.d, k); spots.push([a, b, k]); low = min(low, s); high = max(high, s); }
      if (spots.length < 40 || high - low < 40) continue;                                    // nothing here to hold on to
      const off = (dx, dy, enough) => { let s = 0; for (const [a, b, k] of spots) { const o = (clamp(b + dy, 0, h - 1) * w + clamp(a + dx, 0, w - 1)) * 4; s += min(90, abs(base.d[k] - next.d[o]) + abs(base.d[k + 1] - next.d[o + 1]) + abs(base.d[k + 2] - next.d[o + 2])); if (s > enough) break; } return s; };
      const still = off(0, 0, 1e9), each = spots.length; let best = [still, 0, 0];
      /* Along a line every place fits alike: then the nearest one counts. */
      for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) { const far = hypot(i, j) * step; if (far > most) continue; const s = off(i * step, j * step, best[0]) + far * each * .12; if (s < best[0]) best = [s, i * step, j * step]; }
      if (best[0] > each * 40) continue; const o = v * W + u, sure = 1 + (still - best[0]) / each / 10; found[0][o] = best[1] * sure; found[1][o] = best[2] * sure; found[2][o] = sure;
    }
    const wide = found.map((a) => blurred(a, W, H, soft)), S = [0, 1].map((c) => ({ w: W, h: H, d: wide[c].map((v, i) => v / (wide[2][i] + .02)) })), out = { w, h, d: new Uint8ClampedArray(next.d) }; let pulled = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const q = y * w + x; if (area[q] <= 0) continue; const a = clamp(x / g, 0, W - 1.01), b = clamp(y / g, 0, H - 1.01), k0 = min(1, area[q] * 4), dx = readAt(S[0], a, b) * k0, dy = readAt(S[1], a, b) * k0; if (abs(dx) + abs(dy) < .05) continue; pulled = max(pulled, hypot(dx, dy));
      const X = clamp(x + dx, 0, w - 1.01), Y = clamp(y + dy, 0, h - 1.01), i = floor(X), j = floor(Y), s = X - i, t = Y - j, k = (j * w + i) * 4, o = q * 4; for (let c = 0; c < 4; c++) out.d[o + c] = (next.d[k + c] * (1 - s) + next.d[k + 4 + c] * s) * (1 - t) + (next.d[k + w * 4 + c] * (1 - s) + next.d[k + w * 4 + 4 + c] * s) * t;
    }
    next.d.set(out.d); return pulled;
  }

  /* A mask grown by R dots, as a square. */
  function grown(seen, w, h, R) {
    const row = new Float32Array(w * h), wide = new Float32Array(w * h), run = (from, to, at, n) => { for (const back of [false, true]) { let last = -1e9; for (let i = 0; i < n; i++) { const q = at(back ? n - 1 - i : i); if (from[q]) last = i; if (i - last <= R) to[q] = 1; } } };
    for (let y = 0; y < h; y++) run(seen, row, (x) => y * w + x, w); for (let x = 0; x < w; x++) run(row, wide, (y) => y * w + x, h); return wide;
  }
  /* The patch of a drawing that lies where it should: exactly what became another, and a little around it. No light, no pulling, no seam: flat colours and
     lines show every such help. The colours get one amount for all, found where both are the same. `from`: ovals the change has to hang together with; `area`:
     how far it may go. Gives { mask, d, cut }: the patch, its colours, and which share of it lies at the edge of the area, cut off. */
  function justChanged(base, next, from, area) {
    const { w, h } = base, d = new Uint8ClampedArray(next.d), apart = new Float32Array(w * h), r = max(2, round(w / 250)), by = [0, 1, 2].map((c) => { const l = []; for (let i = 0; i < area.length; i += 5) if (area[i] > .05 && alike(base, next, i * 4, 20)) l.push(base.d[i * 4 + c] - next.d[i * 4 + c]); return l.length > 100 ? middle(l) : 0; });
    for (let i = 0; i < area.length; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] += by[c]; if (area[i] > .02) apart[i] = hypot(base.d[i * 4] - d[i * 4], base.d[i * 4 + 1] - d[i * 4 + 1], base.d[i * 4 + 2] - d[i * 4 + 2]); }
    const far = blurred(apart, w, h, 1), seen = new Uint8Array(w * h), heap = [], start = maskOf(from, w, .02); for (let i = 0; i < far.length; i++) if (start[i] > .5 && far[i] > 24) { seen[i] = 1; heap.push(i); }
    while (heap.length) { const q = heap.pop(), x = q % w, y = floor(q / w); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-r, 0], [r, 0], [0, -r], [0, r]]) { const a = x + i, b = y + j, o = b * w + a; if (a < 0 || b < 0 || a >= w || b >= h || seen[o] || area[o] < .02 || far[o] <= 24) continue; seen[o] = 1; heap.push(o); } }
    let all = 0, cut = 0; for (let i = 0; i < seen.length; i++) if (seen[i]) { all++; if (area[i] < .3) cut++; }
    return { d, cut: all ? cut / all : 0, mask: blurred(grown(seen, w, h, max(3, round(w / 95))), w, h, max(1.5, w / 420)).map((v, i) => clamp(v * 1.12) * clamp(area[i] * 4)) };
  }

  /* Where a drawn mouth really is in the new picture: everything that became another colour and hangs together with the resting mouth, as an oval. */
  function changedRoom(base, next, room, area) {
    const { w, h } = base, r = max(1, round(w / 400)), seen = new Uint8Array(w * h), heap = [], other = (q) => hypot(...[0, 1, 2].map((c) => base.d[q * 4 + c] - next.d[q * 4 + c])) > 60; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = max(0, floor(room.y - room.h)); y < min(h, room.y + room.h); y++) for (let x = max(0, floor(room.x - room.w)); x < min(w, room.x + room.w); x++) { const q = y * w + x; if (((x - room.x) / room.w) ** 2 + ((y - room.y) / room.h) ** 2 < 1 && other(q)) { seen[q] = 1; heap.push(q); } }
    while (heap.length) { const q = heap.pop(), x = q % w, y = floor(q / w); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); for (const [i, j] of [[-r, 0], [r, 0], [0, -r], [0, r], [-1, 0], [1, 0], [0, -1], [0, 1]]) { const a = x + i, b = y + j, o = b * w + a; if (a < 0 || b < 0 || a >= w || b >= h || seen[o] || area[o] < .02 || !other(o)) continue; seen[o] = 1; heap.push(o); } }
    return x1 > x0 ? { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2 * 1.22 + r * 2, h: (y1 - y0) / 2 * 1.14 + r * 2, turn: 0 } : room;
  }

  /* A mole, a scar, a stud: a small spot alone on plain skin, in the resting picture and with plain skin around it in the new one too. There the patch gets a hole:
     so the spot is the very same one in every frame. `size`: the width of the head. `eyes`: where they are, whose lights are no spots. Gives them, [x, y, radius] each. */
  function keepSpots(base, next, mask, size, eyes) {
    const { w, h } = base, most = round(size * .045), gap = max(2, round(size * .014)), seen = new Uint8Array(w * h), R = most, plain = (p, x, y, R) => { const l = [0, 1, 2].map(() => []); for (let a = 0; a < 24; a++) { const i = (clamp(round(y + R * Math.sin(a * Math.PI / 12)), 0, h - 1) * w + clamp(round(x + R * Math.cos(a * Math.PI / 12)), 0, w - 1)) * 4; for (let c = 0; c < 3; c++) l[c].push(p.d[i + c]); } const mid = l.map(middle), odd = l[0].filter((_, a) => hypot(...[0, 1, 2].map((c) => l[c][a] - mid[c])) > 45).length; return { mid, odd }; };
    const kept = [];
    for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) {
      const q = y * w + x; if (mask[q] < .02 || seen[q] || (eyes && eyes[q] > .1)) continue; const i = q * 4, left = (y * w + max(0, x - R)) * 4, right = (y * w + min(w - 1, x + R)) * 4; if (hypot(...[0, 1, 2].map((c) => base.d[i + c] - base.d[left + c])) < 60 || hypot(...[0, 1, 2].map((c) => base.d[i + c] - base.d[right + c])) < 60) continue;
      /* All of the spot, from here; given up as soon as it is larger than a spot. */
      const skin = [0, 1, 2].map((c) => base.d[left + c]), heap = [q], all = []; let x0 = x, x1 = x, y0 = y, y1 = y; seen[q] = 1;
      while (heap.length && x1 - x0 <= most && y1 - y0 <= most) { const k = heap.pop(), a = k % w, b = floor(k / w); all.push(k); x0 = min(x0, a); x1 = max(x1, a); y0 = min(y0, b); y1 = max(y1, b); for (const o of [k - 1, k + 1, k - w, k + w]) if (o > 0 && o < w * h && !seen[o] && hypot(...[0, 1, 2].map((c) => base.d[o * 4 + c] - skin[c])) > 35) { seen[o] = 1; heap.push(o); } }
      if (heap.length || all.length < 9 || x1 - x0 > most || y1 - y0 > most || all.length < (x1 - x0 + 1) * (y1 - y0 + 1) * .5 || max(x1 - x0, y1 - y0) > min(x1 - x0, y1 - y0) * 2 + 1) continue; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = max(x1 - x0, y1 - y0) / 2 + gap, a = plain(base, cx, cy, r + gap), b = plain(next, cx, cy, r + gap), tone = [0, 1, 2].map((c) => average(all.map((k) => [base.d[k * 4 + c], 0]))[0]);
      if (a.odd > 2 || b.odd > 9 || hypot(...a.mid.map((v, c) => v - b.mid[c])) > 40) continue; kept.push([round(cx), round(cy), Math.ceil(max(x1 - x0, y1 - y0) / 2 + gap / 2)]);
      /* Where the new picture has it: between the two places the patch is open, so that it is not there twice. */
      const wide = round(size * .06); let sx = 0, sy = 0, sn = 0; for (let v = max(0, round(cy - wide)); v < min(h, cy + wide); v++) for (let u = max(0, round(cx - wide)); u < min(w, cx + wide); u++) { const k = (v * w + u) * 4; if (hypot(u - cx, v - cy) > wide || hypot(...tone.map((t, c) => t - next.d[k + c])) > 80) continue; const p = plain(next, u, v, r + gap); if (p.odd > 9) continue; sx += u; sy += v; sn++; }
      const own = sn > all.length * .2 && sn < all.length * 2 ? [sx / sn, sy / sn] : [cx, cy], ax = own[0] - cx, ay = own[1] - cy, long = ax * ax + ay * ay || 1, rx = r + gap + abs(ax), ry = r + gap + abs(ay);
      for (let v = max(0, floor(cy - ry)); v <= min(h - 1, cy + ry); v++) for (let u = max(0, floor(cx - rx)); u <= min(w - 1, cx + rx); u++) { const t = clamp(((u - cx) * ax + (v - cy) * ay) / long); mask[v * w + u] *= clamp((hypot(u - cx - ax * t, v - cy - ay * t) - r) / gap); }
    }
    return kept;
  }
