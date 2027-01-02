  /* ---- Takes: further pictures of the same head (RIGS.md, "Takes") ----
     Sums only: how a mouth is described so that two of them can be mixed, and which marks pull one face onto another. */

  /* The frame of a feature: its middle, and half its width as an arrow. Measured in it, 1 is half an eye or half a mouth. */
  const frameOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / 2, (b[1] - a[1]) / 2];
  const inFrame = (p, r) => { const w = r[2] * r[2] + r[3] * r[3], x = p[0] - r[0], y = p[1] - r[1]; return [(x * r[2] + y * r[3]) / w, (y * r[2] - x * r[3]) / w]; };
  const mixed = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

  /* A mouth in a frame: [x, corner, turn, width, line, up, down, chin]. The line is where the lips meet in the middle, the lips are `up` above
     and `down` below it. The corners are told apart from the middle (corner: how far up), as a smile lifts them and leaves the nose alone. */
  function mouthIn(m, at) {
    const a = inFrame(m.from, at), b = inFrame(m.to, at), mid = mixed(a, b, .5), turn = Math.atan2(b[1] - a[1], b[0] - a[0]), hang = (p) => { const q = inFrame(p, at), x = q[0] - mid[0], y = q[1] - mid[1]; return y * cos(turn) - x * sin(turn); };
    const top = hang(m.top), low = max(top, hang(m.bottom)), line = top + (low - top) * .4; return [mid[0], -mid[1], turn, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, line + mid[1], line - top, low - line, mid[1] + max(low + .35, m.chin ? hang(m.chin) : 0)];
  }

  /* How much skin there is between a drawn mouth and the chin. */
  const underOf = (m, at) => (m && m.chin ? max(0, inFrame(m.chin, at)[1] - inFrame(m.bottom, at)[1]) : 1);

  /* Where all that is drawn of a mouth begins and ends, teeth and lips and all, at eight places from corner to corner: [eight above, eight below], in fours; zeros where nobody said. */
  function drawnIn(m, at) {
    if (!m || !m.above || !m.below) return [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; const a = inFrame(m.from, at), b = inFrame(m.to, at), mid = mixed(a, b, .5), turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const all = m.above.concat(m.below).map((p) => { const q = inFrame(p, at), x = q[0] - mid[0], y = q[1] - mid[1]; return y * cos(turn) - x * sin(turn) + mid[1]; }); return [0, 4, 8, 12].map((i) => all.slice(i, i + 4));
  }

  /* The same places on two faces: [[x, y] on the one, [x, y] on the other]. */
  function marksOf(face, take, side) {
    const out = [], put = (a, b) => { if (a && b) out.push([a, b]); }, h = face.head, t = take.head;
    if (take.eyes.length === face.eyes.length) face.eyes.forEach((e, i) => { const o = take.eyes[i]; put(e.from, o.from); put(e.to, o.to); put(e.brow, o.brow); });
    if (face.mouth && take.mouth) ['from', 'to', 'chin'].forEach((k) => { if (face.mouth[k] && take.mouth[k]) out.push([face.mouth[k], take.mouth[k], .01, true]); });
    if (side && take.nose) put([take.nose[0] - side * take.amount * h.w, take.nose[1]], take.nose);
    if (side && t) [[-.5, 0], [.5, 0], [0, -.5]].forEach(([x, y]) => put([h.x + x * h.w, h.y + y * h.h], [t.x + x * t.w, t.y + y * t.h]));
    return out.slice(0, 15);
  }

  /* The outline of a head, hair and all, on either side: where, coming from there, the background ends (the mean of
     four heights beside the forehead). A resting and a
     turned head are brought together there too, or the hair would jump where the pictures change over. It pulls softly, the face goes before it. Nothing where the background is busy. */
  function outlinesOf(h, size, image, take, at) {
    const N = 160, k = N / max(...size), read = (more) => { const c = canvasOf(N, N), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, size[0] * k, size[1] * k); if (more) g.drawImage(take, ...at.map((v) => v * k)); return g.getImageData(0, 0, N, N).data; };
    const W = floor(size[0] * k), edge = (d, y, from, way) => { const p = (x) => { const i = (y * N + x) * 4; return d[i + 3] < 128 ? [-90, -90, -90] : [d[i], d[i + 1], d[i + 2]]; }; let back = p(from), run = 0; for (let n = 1; n < W * .6; n++) { const q = p(from + n * way), far = q.reduce((s, v, c) => s + abs(v - back[c]), 0); if (far > 54) { if (++run > 2) return n > 5 ? (from + (n - 2) * way + .5) / k : null; } else { run = 0; back = back.map((v, c) => v + (q[c] - v) * .2); } } return null; };
    const rest = read(false), now = read(true), out = [];
    [[0, 1], [W - 1, -1]].forEach(([from, way]) => { const got = [-.42, -.3, -.18, -.06].map((part) => { const y = clamp(round((h.y + part * h.h) * k), 0, floor(size[1] * k) - 1), a = edge(rest, y, from, way), b = edge(now, y, from, way); return a !== null && b !== null && abs(a - b) < h.w * .4 && abs(a - h.x) < h.w * 1.3 ? [a, b] : null; }).filter(Boolean); if (got.length < 3) return; const mean = (i) => got.reduce((n, q) => n + q[i], 0) / got.length, y = h.y - h.h * .24; out.push([[mean(0), y], [mean(1), y], .5]); }); return out;
  }

  /* Where each mark is now (k of the way), and how hard it pulls, so that together they bring every one exactly to its place on either picture. */
  function pulls(marks, k, reach, words = 0) {
    const n = marks.length, at = marks.map(([a, b, , mouth]) => mixed(a, b, mouth ? k * (1 - words) : k)), M = at.map((p, i) => at.map((q, j) => exp(-((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) / (reach * reach)) + (i === j ? marks[i][2] || .01 : 0)).concat(marks[i][0][0] - p[0], marks[i][0][1] - p[1], marks[i][1][0] - p[0], marks[i][1][1] - p[1]));
    for (let c = 0; c < n; c++) { let best = c; for (let r = c + 1; r < n; r++) if (abs(M[r][c]) > abs(M[best][c])) best = r; [M[c], M[best]] = [M[best], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let j = c; j < n + 4; j++) M[r][j] -= f * M[c][j]; } }
    return { at, go: M.map((row, i) => row.slice(n).map((v) => v / row[i])) };
  }

  /* How bright the light is on a face, from 0.7 to 1: its brightest twentieth. Teeth are no brighter than that. And how much colour there is
     in it, from 0 to 1: a pencil drawing has a grey mouth. */
  function lightOn(image, size, h) {
    const N = 40, c = canvasOf(N, N), g = c.getContext('2d', { willReadFrequently: true }), k = N / (h.w * .8), l = N / (h.h * .8); g.drawImage(image, -(h.x - h.w * .4) * k, -(h.y - h.h * .4) * l, size[0] * k, size[1] * l);
    const d = g.getImageData(0, 0, N, N).data, all = []; let hue = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { all.push(lightOf(d, i)); hue += max(d[i], d[i + 1], d[i + 2]) - min(d[i], d[i + 1], d[i + 2]); } all.sort((a, b) => a - b); return all.length ? [clamp(all[floor(all.length * .95)] / 255 * 1.1 + .05, .72, 1), clamp(hue / all.length / 14 - .4)] : [1, 1];
  }

  /* A cut-out has nothing behind the head: is a fair part of the picture clear? */
  function isCutOut(image) {
    const c = canvasOf(48, 48), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; let clear = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 9) clear++; return clear > 40;
  }
