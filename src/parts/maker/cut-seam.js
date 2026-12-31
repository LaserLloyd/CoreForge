  /* ---- Where the picture of a mouth ends, and whether it is still this character's ----
     A patch with the edge of an oval cuts through a beard, a collar, a scarf. The eye finds that line at once when it comes and goes. So the
     edge is looked for: all the way round the mouth, the line on which the two pictures differ least. */

  /* How far two pictures are apart at each cell of k dots, a little blurred: colour, not single hairs. */
  function apartMap(base, next, k, r = 1) {
    const W = floor(base.w / k), H = floor(base.h / k), mean = (p, x, y, c) => { let s = 0, n = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { s += p.d[((y * k + j) * p.w + x * k + i) * 4 + c]; n++; } return s / n; }, D = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) D[y * W + x] = hypot(...[0, 1, 2].map((c) => mean(base, x, y, c) - mean(next, x, y, c)));
    const out = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let v = max(0, y - r); v <= min(H - 1, y + r); v++) for (let u = max(0, x - r); u <= min(W - 1, x + r); u++) { s += D[v * W + u]; n++; } out[y * W + x] = s / n; } return { w: W, h: H, d: out };
  }

  /* seamMask(base, next, mouths, outer, soft): the mask of a mouth. `mouths` are ovals that have to be inside (the mouth before and after), as
     are its `corners`,
     `outer` says how far it may go at most. Rays from the middle of the mouth; one place on each, no more than a step from the one
     beside it, so that together they cost least. Closed: the way round ends where it began. */
  function seamMask(base, next, mouths, corners, outer, soft) {
    const RAYS = 128, STEPS = 48, n = base.w, k = max(2, round(n / 300)), D = apartMap(base, next, k), inner = maskOf(mouths.concat(corners.map(([x, y]) => ({ x, y, w: soft * 1.3, h: soft * 1.3, turn: 0 }))), n, .02), c = [mouths.reduce((s, o) => s + o.x, 0) / mouths.length, mouths.reduce((s, o) => s + o.y, 0) / mouths.length], cost = [], reach = [];
    for (let a = 0; a < RAYS; a++) {
      const u = Math.cos(a / RAYS * 2 * Math.PI), v = Math.sin(a / RAYS * 2 * Math.PI), at = (r) => { const x = floor(c[0] + u * r), y = floor(c[1] + v * r); return x < 0 || y < 0 || x >= n || y >= base.h ? -1 : y * n + x; }; let from = 0, to = 0; for (let r = 0; r < n; r += 2) { const i = at(r); if (i < 0) break; if (inner[i] > .5) from = r; if (outer[i] > .02) to = r; }
      from += soft * .6; to = max(to - soft * .5, from + 2); reach.push([from, to]); cost.push(Array.from({ length: STEPS }, (_, s) => { const r = from + (to - from) * s / (STEPS - 1), d = readAt(D, clamp((c[0] + u * r) / k - .5, 0, D.w - 1.01), clamp((c[1] + v * r) / k - .5, 0, D.h - 1.01)); return d + 2.5 * s / STEPS; }));
    }
    /* A step is a share of its own ray; what counts is how far apart neighbours are in dots. */
    const radius = (a, s) => reach[a][0] + (reach[a][1] - reach[a][0]) * s / (STEPS - 1), walk = (first) => {
      let sum = cost[0].map((v, s) => (first < 0 || s === first ? v : 1e9)); const back = [];
      for (let a = 1; a <= RAYS; a++) { const q = a % RAYS, mine = [], way = []; for (let s = 0; s < STEPS; s++) { let best = 1e12, w = 0; for (let t = max(0, s - 4); t <= min(STEPS - 1, s + 4); t++) { const v = sum[t] + abs(radius(q, s) - radius(a - 1, t)) * .35; if (v < best) { best = v; w = t; } } mine.push(best + cost[q][s]); way.push(w); } back.push(way); sum = mine; }
      let s = first < 0 ? sum.indexOf(min(...sum)) : first; const path = []; for (let a = RAYS; a > 0; a--) { s = back[a - 1][s]; path[a - 1] = s; } return path;
    };
    const path = walk(walk(-1)[RAYS >> 1] >= 0 ? walk(-1)[0] : 0), line = path.map((s, a) => radius(a, s)), smooth3 = line.map((v, a) => (line[(a + RAYS - 1) % RAYS] + 2 * v + line[(a + 1) % RAYS]) / 4), out = new Float32Array(n * base.h);
    for (let y = 0; y < base.h; y++) for (let x = 0; x < n; x++) { const i = y * n + x; if (outer[i] <= 0 && inner[i] <= 0) continue; const dx = x + .5 - c[0], dy = y + .5 - c[1], q = ((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * RAYS, a = floor(q), r = smooth3[a % RAYS] + (smooth3[(a + 1) % RAYS] - smooth3[a % RAYS]) * (q - a), v = clamp((r - hypot(dx, dy)) / soft + .5); out[i] = v * v * (3 - 2 * v); }
    return out;
  }

  /* A strip across the middle of the mouth, from y0 to y1 below the lip line: its mean colour at each step down. */
  function profileOf(p, at, t, half, y0, y1) { const out = []; for (let y = round(y0); y < y1; y++) { const s = [0, 0, 0]; let n = 0; for (let x = -half; x <= half; x += 2) { const [u, v] = from(at, t, x, y).map(floor); if (u < 0 || v < 0 || u >= p.w || v >= p.h) continue; const i = (v * p.w + u) * 4; for (let c = 0; c < 3; c++) s[c] += p.d[i + c]; n++; } out.push(n ? s.map((v) => v / n) : null); } return out; }
  /* How far such a strip has moved up or down in the other picture, and how well it fits there. */
  function movedBy(base, next, at, t, half, y0, y1, up, down) {
    const mine = profileOf(base, at, t, half, y0, y1), all = profileOf(next, at, t, half, y0 - up, y1 + down); let best = { by: 0, off: 1e9 };
    for (let s = -up; s <= down; s++) { let sum = 0, n = 0; mine.forEach((v, i) => { const o = all[i + s + up]; if (v && o) { sum += hypot(v[0] - o[0], v[1] - o[1], v[2] - o[2]); n++; } }); const off = n ? sum / n + abs(s) * .05 : 1e9; if (off < best.off) best = { by: s, off }; } return best;
  }

  /* repainted(base, next, before, after): how much the colours around the mouth are others than before. Places are named by the face (so far
     from the lip to the chin, so far to the side), so that a jaw that went down is compared with itself. Two zones:
     the chin, and above the lip; not right under the lip, where a pout is another thing than skin. Light and fur make 5 to 35; a dark chin that came back white makes more than 80. */
  function repainted(base, next, before, after, size) {
    const spot = (p, m, u, v) => { const t = angleOf(m.from, m.to), a = span(before.from, before.to) / 2, low = v > 0 ? from(m.bottom, t, u * a, v * span(m.bottom, m.chin)) : from(m.top, t, u * a, v * max(a, size * .25)), r = max(2, size * .018), s = [0, 0, 0]; let n = 0; for (let y = -r; y <= r; y += 2) for (let x = -r; x <= r; x += 2) { const i = (clamp(round(low[1] + y), 0, p.h - 1) * p.w + clamp(round(low[0] + x), 0, p.w - 1)) * 4; for (let c = 0; c < 3; c++) s[c] += p.d[i + c]; n++; } return s.map((q) => q / n); };
    const zone = (rows, where) => middle(rows.flatMap((v) => [-.42, -.2, 0, .2, .42].map((u) => hypot(...spot(base, before, u, v).map((q, c) => q - spot(next, where, u, v)[c])))));
    /* The upper lip hardly moves: where the points of the new picture were guessed, on a drawing, its old place counts as well. */
    return [zone([.55, .75], after), min(zone([-.45, -.3], after), zone([-.45, -.3], before))];
  }

  /* What a person would call the colour of the chin and the lips, for the request: "dark", "light", or nothing worth saying. */
  function marksOf(p, { mouth: m }, size) {
    if (!m) return ''; const t = angleOf(m.from, m.to), room = span(m.bottom, m.chin), tone = (y) => { const l = profileOf(p, m.bottom, t, size * .08, y - 3, y + 3).filter(Boolean).map((v) => v[0] * .3 + v[1] * .59 + v[2] * .11); return l.length ? average(l.map((v) => [v, 0]))[0] : 128; }, word = (v) => (v < 75 ? 'dark' : v > 165 ? 'light' : 'coloured');
    const lip = word(tone(room * .15)), chin = word(tone(room * .6)); return `The lower lip and the edge of the mouth are ${lip} and stay ${lip}; the chin is ${chin} and stays ${chin}.`;
  }
