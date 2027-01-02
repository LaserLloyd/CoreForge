/* A test block drawn in code: a closed, rounded pillar with two soft domes on its front. Plain maths, no picture, no model.
   Metres, y up, z to the front, as softFigure wants it. Works in a page (window.Rig) and in Node (globalThis.Rig). */
(function (g) {
  const { sin, cos, PI, abs, max, min, sqrt, hypot } = Math, cl = (v, a = 0, b = 1) => max(a, min(b, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
  /* height, half width, half depth to the front, to the back */
  const ROWS = [[.98, .10, .05, .05], [1.0, .15, .085, .085], [1.03, .17, .1, .1], [1.1, .175, .105, .105], [1.2, .175, .105, .105], [1.3, .175, .105, .105], [1.4, .175, .105, .105], [1.47, .17, .1, .1], [1.5, .15, .085, .085], [1.52, .10, .05, .05]];
  function row(y) { let i = 1; while (i < ROWS.length - 1 && ROWS[i][0] < y) i++; const a = ROWS[i - 1], b = ROWS[i], p = ROWS[max(0, i - 2)], n = ROWS[min(ROWS.length - 1, i + 1)], t = cl((y - a[0]) / (b[0] - a[0])); return [1, 2, 3].map((k) => { const m0 = (b[k] - p[k]) / 2, m1 = (n[k] - a[k]) / 2, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * m1; }); }
  /* size: radius of a half; full: how far it stands out */
  g.Rig = function ({ size = .078, full = .062, apart = .082, high = 1.25, around = 132, up = 104 } = {}) {
    const pos = [], W = [], tri = [], y0 = .98, y1 = 1.52;
    const shape = (a, y) => { const [w, f, b] = row(y), c = cos(a), s = sin(a), e = .62, x = w * Math.sign(s) * abs(s) ** e, z = (c > 0 ? f : b) * Math.sign(c) * abs(c) ** e; return [x, y, z]; };
    const C = [1, -1].map((s) => { const a = s * .62, p = shape(a, high); p[0] = s * apart; return p; }), share = [];
    const far = (k, p) => { const dx = p[0] - C[k][0], dy = p[1] - C[k][1]; return hypot(dx, dy) / size; };
    for (let j = 0; j < up; j++) for (let i = 0; i < around; i++) {
      /* denser to the front */
      const u = i / around * 2 * PI, a = u - .55 * sin(u) * 1, y = y0 + (y1 - y0) * j / (up - 1), p = shape(a, y), w = [0, 0];
      if (p[2] > -.01) { let add = [0, 0, 0]; for (let k = 0; k < 2; k++) { const r = far(k, p); if (r < 1) { const h = full * (1 - r * r) ** .78 * (1 - .0 * r); add[0] += h * (k ? -.16 : .16); add[1] -= h * .1; add[2] += h; } w[k] = sm((1.22 - r) / .78); } for (let q = 0; q < 3; q++) p[q] += add[q]; }
      pos.push(...p); W.push(...w); share.push(max(...w));
    }
    for (let j = 0; j < up - 1; j++) for (let i = 0; i < around; i++) { const a = j * around + i, b = j * around + (i + 1) % around, c = a + around, d = b + around; if ((i + j) % 2) tri.push(a, b, c, b, d, c); else tri.push(a, b, d, a, d, c); }
    const lids = []; [0, up - 1].forEach((j, n) => { const m = pos.length / 3; let s = [0, 0, 0]; for (let i = 0; i < around; i++) for (let k = 0; k < 3; k++) s[k] += pos[(j * around + i) * 3 + k] / around; pos.push(...s); W.push(0, 0); for (let i = 0; i < around; i++) { const a = j * around + i, b = j * around + (i + 1) % around; if (n) tri.push(a, b, m); else tri.push(b, a, m); } lids.push(m); });
    const P = Float64Array.from(pos), T = Uint32Array.from(tri), N = Rig.normals(P, T);
    const who = []; for (let i = 0; i < P.length / 3; i++) if (W[i * 2] + W[i * 2 + 1] > .002) who.push(i);
    const pick = (l, n) => who.flatMap((i) => Array.from(l.slice(i * n, i * n + n)));
    const tip = (k) => { let b = 0, f = 9; who.forEach((i, e) => { const r = far(k, [P[i * 3], P[i * 3 + 1]]); if (W[i * 2 + k] > .9 && r < f) { f = r; b = e; } }); return b; };
    return { pos: P, tri: T, nor: N, who, around, up, centres: C, size, full, places: { pos: pick(P, 3), nor: pick(N, 3), W: pick(W, 2) }, tips: [tip(0), tip(1)],
      masses: [0, 1].map((k) => ({ name: (k ? 'right' : 'left') + 'Breast', bone: 'chest', centre: C[k], radius: size, axis: [k ? -.16 : .16, -.1, 1] })) };
  };
  Rig.normals = (P, T) => { const N = new Float64Array(P.length); for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } } for (let i = 0; i < N.length; i += 3) { const l = hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; };
  /* What it holds inside, in litres, by the divergence theorem. */
  Rig.volume = (P, T) => { let v = 0; for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); } return v / 6 * 1000; };
  /* The ways the trunk is carried: seconds in, { R, p } out. What turns does so about the middle of the trunk. */
  const mul = (A, B) => A.map((_, i) => A[(i / 3 | 0) * 3] * B[i % 3] + A[(i / 3 | 0) * 3 + 1] * B[3 + i % 3] + A[(i / 3 | 0) * 3 + 2] * B[6 + i % 3]);
  const RX = (a) => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a)], RY = (a) => [cos(a), 0, sin(a), 0, 1, 0, -sin(a), 0, cos(a)], RZ = (a) => [cos(a), -sin(a), 0, sin(a), cos(a), 0, 0, 0, 1], I = RY(0), D = PI / 180;
  const ease = (t) => sm(t * 2), go = (t, a, b) => sm((t - a) / (b - a));
  Rig.turns = { RX, RY, RZ, mul, I };
  Rig.DRIVES = {
    still: { secs: 2, at: () => ({ R: I, p: [0, 0, 0] }) },
    walk: { secs: 3, stop: 3, at: (t) => { const k = ease(t), w = 2 * PI * 1.9 * t; return { R: mul(RY(5 * D * k * sin(w / 2)), RZ(1.5 * D * k * sin(w / 2 + .4))), p: [.014 * k * sin(w / 2), .02 * k * sin(w), 0] }; } },
    run: { secs: 3, stop: 3, at: (t) => { const k = ease(t), w = 2 * PI * 2.7 * t; return { R: mul(RY(7 * D * k * sin(w / 2)), RZ(1.5 * D * k * sin(w / 2 + .4))), p: [.01 * k * sin(w / 2), .04 * k * sin(w), 0] }; } },
    updown: { secs: 3, stop: 3, at: (t) => ({ R: I, p: [0, .04 * ease(t) * sin(2 * PI * 2.7 * t), 0] }) },
    hop: { secs: 1.2, stop: .62, at: (t) => { const a = cl((t - .2) / .42), y = t < .2 ? -.05 * sin(PI * t / .2) : .17 * 4 * a * (1 - a); return { R: I, p: [0, t > .62 ? -.03 * sin(PI * cl((t - .62) / .2)) : y, 0] }; } },
    turn: { secs: .8, stop: .55, at: (t) => ({ R: RY(80 * D * go(t, .1, .55)), p: [0, 0, 0] }) },
    laugh: { secs: 1.6, stop: 1.6, at: (t) => { const k = sm(t * 6) * (1 - sm((t - 1.1) / .5)); return { R: RX(-1.2 * D * k * (1 + .5 * sin(2 * PI * 4.6 * t))), p: [0, .005 * k * sin(2 * PI * 4.6 * t), 0] }; } },
    lean: { secs: 2.4, at: (t) => ({ R: RX(75 * D * go(t, .1, .9)), p: [0, 0, 0] }) },
    lie: { secs: 3, at: (t) => ({ R: RX(-88 * D * go(t, .1, 1.3)), p: [0, 0, 0] }) },
    side: { secs: 3, at: (t) => ({ R: RZ(85 * D * go(t, .1, 1.1)), p: [0, 0, 0] }) }
  };
  Rig.ABOUT = [0, 1.1, 0];
})(typeof window !== 'undefined' ? window : globalThis);
