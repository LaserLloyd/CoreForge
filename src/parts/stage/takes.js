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

  /* The same places on two faces: [[x, y] on the one, [x, y] on the other]. */
  function marksOf(face, take, side) {
    const out = [], put = (a, b) => { if (a && b) out.push([a, b]); }, h = face.head, t = take.head;
    if (take.eyes.length === face.eyes.length) face.eyes.forEach((e, i) => { const o = take.eyes[i]; put(e.from, o.from); put(e.to, o.to); put(e.brow, o.brow); });
    if (face.mouth && take.mouth) ['from', 'to', 'chin'].forEach((k) => put(face.mouth[k], take.mouth[k]));
    if (side && take.nose) put([take.nose[0] - side * take.amount * h.w, take.nose[1]], take.nose);
    if (side && t) [[-.5, 0], [.5, 0], [0, -.5]].forEach(([x, y]) => put([h.x + x * h.w, h.y + y * h.h], [t.x + x * t.w, t.y + y * t.h]));
    return out.slice(0, MARKS);
  }

  /* Where each mark is now (k of the way), and how hard it pulls, so that together they bring every one exactly to its place on either picture. */
  function pulls(marks, k, reach) {
    const n = marks.length, at = marks.map(([a, b]) => mixed(a, b, k)), M = at.map((p, i) => at.map((q, j) => exp(-((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) / (reach * reach)) + (i === j ? .01 : 0)).concat(marks[i][0][0] - p[0], marks[i][0][1] - p[1], marks[i][1][0] - p[0], marks[i][1][1] - p[1]));
    for (let c = 0; c < n; c++) { let best = c; for (let r = c + 1; r < n; r++) if (abs(M[r][c]) > abs(M[best][c])) best = r; [M[c], M[best]] = [M[best], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let j = c; j < n + 4; j++) M[r][j] -= f * M[c][j]; } }
    return { at, go: M.map((row, i) => row.slice(n).map((v) => v / row[i])) };
  }

  /* How bright the light is on a face, from 0.7 to 1: its brightest twentieth. Teeth are no brighter than that. */
  function lightOn(image, size, h) {
    const N = 40, c = canvasOf(N, N), g = c.getContext('2d', { willReadFrequently: true }), k = N / (h.w * .8), l = N / (h.h * .8); g.drawImage(image, -(h.x - h.w * .4) * k, -(h.y - h.h * .4) * l, size[0] * k, size[1] * l);
    const d = g.getImageData(0, 0, N, N).data, all = []; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) all.push(lightOf(d, i)); all.sort((a, b) => a - b); return all.length ? clamp(all[floor(all.length * .95)] / 255 * 1.1 + .05, .72, 1) : 1;
  }

  /* What evens out a take's light: the usual (median) difference to the picture where the take is half there, at its soft edge. And whether the
     picture is a cut-out, which has nothing behind the head. */
  function lightBetween(image, size, take, at) {
    const N = 48, read = (i, x, y, w, h) => { const c = canvasOf(N, N), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, x, y, w, h); return g.getImageData(0, 0, N, N).data; };
    const a = read(image, -at[0] / at[2] * N, -at[1] / at[3] * N, size[0] / at[2] * N, size[1] / at[3] * N), b = read(take, 0, 0, N, N), off = [[], [], []]; let clear = 0;
    for (let i = 0; i < a.length; i += 4) { if (a[i + 3] < 9) clear++; const x = i / 4 % N, y = floor(i / 4 / N), rim = min(x, y, N - 1 - x, N - 1 - y); if (a[i + 3] > 250 && b[i + 3] > 40 && (b[i + 3] < 215 || rim < 4)) for (let c = 0; c < 3; c++) off[c].push(a[i + c] - b[i + c]); }
    return { light: off.map((l) => (l.length > 12 ? clamp(l.sort((p, q) => p - q)[l.length >> 1] / 255, -.12, .12) : 0)), clear: clear > 20 };
  }
