  /* ---- A mouth from another picture on this face: its jaw, its light and its colour made those of the resting one ----
     Two pictures of one head differ in more than the mouth. Seen one after the other, sixty times a second, a cheek that gets darker, lips
     that turn mauve or a chin that jumps are what makes it look pasted. All in dots of the view; `was` and `now` are the finder's points. */

  /* Up and down along the head, across it, and the middle of the mouth. */
  const axisOf = (f) => { const t = angleOf(f.eyeL.iris, f.eyeR.iris); return { t, down: (a, b) => (b[1] - a[1]) * Math.cos(t) - (b[0] - a[0]) * Math.sin(t) }; };

  /* How much longer the new jaw is than the lower lip explains. A chin goes as far down as the lip does; the rest the service made up. */
  function jawOver(was, now) { const E = sizesOf(was).E, { down } = axisOf(was), over = down(was.chin, now.chin) - max(0, down(was.mouth.bottom, now.mouth.bottom)) - E * .02; return over > E * .02 && over < E * .35 ? over : 0; }
  /* The jaw made that much shorter: squeezed between the lip and the chin, and what is below pulled up, less and less down to the end of the patch. */
  function shorter(p, now, over, h) {
    const lip = now.mouth.below[1], chin = now.chin[1], end = chin + h.h * .16, mid = now.chin[0], out = { w: p.w, h: p.h, d: new Uint8ClampedArray(p.d) };
    for (let y = max(0, floor(lip - over)); y < min(p.h, end); y++) for (let x = max(0, floor(mid - h.w * .7)); x < min(p.w, mid + h.w * .7); x++) {
      const side = clamp((1 - abs(x - mid) / (h.w * .7)) * 2.5), by = over * side * side * (3 - 2 * side), to = chin - by; if (y <= lip || by < .05) continue;
      const v = y < to ? lip + (y - lip) * (chin - lip) / max(1, to - lip) : chin + (y - to) * (end - chin) / (end - to), j = floor(v), b = v - j, i = (j * p.w + x) * 4, n = j < p.h - 1 ? p.w * 4 : 0, o = (y * p.w + x) * 4; for (let c = 0; c < 4; c++) out.d[o + c] = p.d[i + c] * (1 - b) + p.d[i + n + c] * b;
    }
    return out;
  }

  /* How much of each point is lip: between the outer line and the opening, each a bow from corner to corner. */
  function lipMask({ mouth: m }, w, h) {
    const out = new Float32Array(w * h), [cx, cy] = between(m.from, m.to), a = span(m.from, m.to) / 2 || 1, t = angleOf(m.from, m.to), hang = (p) => (p[1] - cy) * Math.cos(t) - (p[0] - cx) * Math.sin(t), outer = [hang(m.above), hang(m.below)], inner = [hang(m.top), hang(m.bottom)], soft = max(1.5, a * .06);
    for (let y = max(0, floor(cy - a * 1.6)); y < min(h, cy + a * 1.8); y++) for (let x = max(0, floor(cx - a * 1.1)); x < min(w, cx + a * 1.1); x++) {
      const dx = x + .5 - cx, dy = y + .5 - cy, u = (dx * Math.cos(t) + dy * Math.sin(t)) / a, v = dy * Math.cos(t) - dx * Math.sin(t); if (abs(u) >= 1) continue; const bow = 1 - u * u, wide = bow ** .6, inside = min(v - outer[0] * wide, outer[1] * wide - v) / soft, open = inner[1] - inner[0] > soft ? min(v - inner[0] * bow, inner[1] * bow - v) / soft : -1;
      out[y * w + x] = clamp(inside + .5) * (1 - clamp(open + .5));
    }
    return out;
  }
  function meanOf(p, mask) { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < mask.length; i++) if (mask[i] > .8 && p.d[i * 4 + 3] > 200) { n++; for (let c = 0; c < 3; c++) s[c] += p.d[i * 4 + c]; } return n > 20 ? s.map((v) => v / n) : null; }
  /* The lips in the colour of the resting ones: all of the tint, and most of the brightness, because an open lip does catch other light. */
  function sameLips(base, next, was, now) {
    const mine = lipMask(now, next.w, next.h), a = meanOf(base, lipMask(was, base.w, base.h)), b = meanOf(next, mine); if (!a || !b) return; const d = a.map((v, c) => v - b[c]), grey = d[0] * .3 + d[1] * .59 + d[2] * .11;
    for (let i = 0; i < mine.length; i++) if (mine[i]) for (let c = 0; c < 3; c++) next.d[i * 4 + c] += (d[c] - grey * .35) * mine[i];
  }

  /* The grain: a service draws a beard softer than it was. How strong the fine part is (what is left of a point without its surroundings) is
     compared between the two over the same places, and the new one made as strong. */
  function sameGrain(base, next, lips, reach) {
    const { w, h } = base, r = 3, low = (p) => { let A = new Float32Array(w * h), B = new Float32Array(w * h); for (let i = 0; i < A.length; i++) A[i] = grey(p.d, i * 4); for (let y = 0; y < h; y++) { let s = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += A[y * w + x + r]; if (x - r - 1 >= 0) s -= A[y * w + x - r - 1]; if (x >= 0) B[y * w + x] = s / (min(w - 1, x + r) - max(0, x - r) + 1); } } A = new Float32Array(w * h); for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += B[(y + r) * w + x]; if (y - r - 1 >= 0) s -= B[(y - r - 1) * w + x]; if (y >= 0) A[y * w + x] = s / (min(h - 1, y + r) - max(0, y - r) + 1); } } return A; }, a = low(base), b = low(next), k = max(2, round(w / 200)), W = floor(w / k), H = floor(h / k), n = max(1, round(reach * .7 / k)), sum = [0, 1].map(() => new Float32Array(W * H));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const q = (y * k + j) * w + x * k + i; if (lips[q] > .05 || abs(a[q] - b[q]) > 45) continue; sum[0][y * W + x] += (grey(base.d, q * 4) - a[q]) ** 2; sum[1][y * W + x] += (grey(next.d, q * 4) - b[q]) ** 2; }
    const wide = sum.map((A) => { const out = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let v = max(0, y - n); v <= min(H - 1, y + n); v++) for (let u = max(0, x - n); u <= min(W - 1, x + n); u++) s += A[v * W + u]; out[y * W + x] = s; } return out; }), gain = { w: W, h: H, d: wide[0].map((v, i) => (wide[1][i] > 20 ? clamp(Math.sqrt(v / wide[1][i]), .75, 1.35) : 1)) };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = y * w + x, g = 1 + (readAt(gain, clamp(x / k - .5, 0, W - 1.01), clamp(y / k - .5, 0, H - 1.01)) - 1) * (1 - lips[q]), more = (grey(next.d, q * 4) - b[q]) * (g - 1); for (let c = 0; c < 3; c++) next.d[q * 4 + c] += more; }
  }

  /* The cheeks and the chin in the light of the resting picture: what is broad in the difference of the two goes, what is fine stays. Lips and
     the inside of the mouth are left out, and so is every place where there is something else now (a jaw over what was neck). */
  function sameLight(base, next, lips, reach, lines) {
    if (!lines) sameGrain(base, next, lips, reach);                // a drawing has none; what would be made stronger are its lines
    const { w, h } = base, k = max(2, round(w / 256)), W = floor(w / k), H = floor(h / k), r = max(1, round(reach / k)); let N = [0, 1, 2, 3].map(() => new Float32Array(W * H));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = y * k * w + x * k, i = q * 4; if (lips[q] > .05 || base.d[i + 3] < 200 || next.d[i + 3] < 200 || !alike(base, next, i, 60)) continue; const o = y * W + x; for (let c = 0; c < 3; c++) N[c][o] = base.d[i + c] - next.d[i + c]; N[3][o] = 1; }
    const box = (A, n, m, step, across) => { const out = new Float32Array(A.length); for (let j = 0; j < m; j++) { let s = 0; for (let i = -r; i < n; i++) { if (i + r < n) s += A[j * across + (i + r) * step]; if (i - r - 1 >= 0) s -= A[j * across + (i - r - 1) * step]; if (i >= 0) out[j * across + i * step] = s / (2 * r + 1); } } return out; };
    for (let turn = 0; turn < 2; turn++) N = N.map((A) => box(box(A, W, H, 1, W), H, W, W, 1)); const S = N.map((d) => ({ w: W, h: H, d }));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = y * w + x, on = 1 - lips[q]; if (on <= 0) continue; const u = clamp(x / k, 0, W - 1.01), v = clamp(y / k, 0, H - 1.01), n = readAt(S[3], u, v); if (n < .04) continue; const share = on * clamp(n * 5) / n; for (let c = 0; c < 3; c++) next.d[q * 4 + c] += readAt(S[c], u, v) * share; }
  }
