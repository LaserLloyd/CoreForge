/* A plain test shape in any size: a ball that hangs from a board by a neck, or half a ball on it while it is small. Plain maths, no body. Metres, y up, z to the front. */
const { hypot, max, min, sqrt, PI, sin, cos, abs } = Math, cl = (v, a = 0, b = 1) => max(a, min(b, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
/* across: half the board; neck: the widest it can be fixed; high: where; way: 1 to the front, -1 to the back; two: one each side */
export const PARTS = {
  bust: { names: ['leftBreast', 'rightBreast'], bone: 'upperChest', high: 1.25, neck: .08, way: 1, like: .08 },
  buttocks: { names: ['leftButtock', 'rightButtock'], bone: 'hips', high: .95, neck: .08, way: -1, like: .092 },
  belly: { names: ['belly'], bone: 'hips', high: 1.05, neck: .15, way: 1, like: .11 },
  thigh: { names: ['leftThigh', 'rightThigh'], bone: 'hips', high: .75, neck: .08, way: 1, like: .08 }
};
export const BOARD = { half: .17, back: -.2, low: .6, top: 1.5 };
export function shape(kind, R, { round = 48, rings = 28, far = 1 } = {}) {
  const K = PARTS[kind], two = K.names.length > 1, B = min(.95 * R, K.neck), out1 = cl((R / B - 1.05) / .6), cz = R * (.12 + .9 * out1), cy = -R * (.06 + .5 * out1);
  const pos = [], nor = [], W = [], tri = [], who = [], n = K.names.length, masses = [], tips = [], rim = [];
  K.names.forEach((name, k) => {
    const s = two ? (k ? -1 : 1) : 0, ax = two ? .085 * (kind === 'bust' ? 1 : 1) : 0, cx = two ? max(ax, R + .004) : 0;
    const A = [s * ax, K.high, 0], C = [s * cx, K.high + cy, cz], start = pos.length / 3;
    /* A round cone from the neck to the ball, cut off at the board. */
    const a = [A[0], A[1], -.02], b2 = B, d = C.map((v, i) => v - a[i]), l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, l = sqrt(l2), rr = b2 - R, a2 = l2 - rr * rr, il2 = 1 / l2;
    const sdf = (p) => { const pa = p.map((v, i) => v - a[i]), y = pa[0] * d[0] + pa[1] * d[1] + pa[2] * d[2], z = y - l2, x2 = pa.reduce((q, v, i) => q + (v * l2 - d[i] * y) ** 2, 0), y2 = y * y * l2, z2 = z * z * l2, k0 = Math.sign(rr) * rr * rr * x2;
      let q; if (a2 <= 0) q = R > b2 ? hypot(...p.map((v, i) => v - C[i])) - R : hypot(...pa) - b2; else if (Math.sign(z) * a2 * z2 > k0) q = sqrt(x2 + z2) * il2 - R; else if (Math.sign(y) * a2 * y2 < k0) q = sqrt(x2 + y2) * il2 - b2; else q = (sqrt(x2 * a2 * il2) + y * rr) * il2 - b2; return max(q, -p[2]); };
    const heart = [C[0], C[1], max(C[2], .25 * R)], axis = (() => { const q = heart.map((v, i) => v - A[i]), m = hypot(...q); return q.map((v) => v / m); })();
    const X = (() => { const q = [axis[2], 0, -axis[0]], m = hypot(...q) || 1; return q.map((v) => v / m); })(), Y = [axis[1] * X[2] - axis[2] * X[1], axis[2] * X[0] - axis[0] * X[2], axis[0] * X[1] - axis[1] * X[0]];
    const ray = (u) => { let lo = 0, hi = 4 * (R + l); for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (sdf(heart.map((v, q) => v + u[q] * m)) < 0) lo = m; else hi = m; } return heart.map((v, q) => v + u[q] * lo); };
    const fixedR = (() => { let t = 0; for (let i = 0; i < 64; i++) { const g = i / 64 * 2 * PI; let lo = 0, hi = 3 * R; for (let q = 0; q < 30; q++) { const m = (lo + hi) / 2; if (sdf([A[0] + cos(g) * m, A[1] + sin(g) * m, 1e-6]) < 0) lo = m; else hi = m; } t = max(t, lo); } return t; })();
    const put = (u) => { const p = ray(u), e = 1e-4, g = [0, 1, 2].map((i) => sdf(p.map((v, q) => v + (q === i ? e : 0))) - sdf(p.map((v, q) => v - (q === i ? e : 0)))), m = hypot(...g) || 1;
      /* How much it goes along: nothing where it is fixed to the board, all of it a little further on. */
      const off = p[2] < 1e-5 ? 0 : hypot(max(0, hypot(p[0] - A[0], p[1] - A[1]) - fixedR * .9), p[2]);
      pos.push(p[0], p[1], p[2] * K.way); nor.push(g[0] / m, g[1] / m, g[2] / m * K.way); const row = new Array(n).fill(0); row[k] = sm(off / (.35 * min(R, .15))); W.push(...row); };
    put(axis);
    for (let j = 1; j < rings; j++) { const t = PI * j / rings; for (let i = 0; i < round; i++) { const g = i / round * 2 * PI; put([0, 1, 2].map((q) => axis[q] * cos(t) + sin(t) * (X[q] * cos(g) + Y[q] * sin(g)))); } }
    put(axis.map((v) => -v));
    const id = (j, i) => (j === 0 ? start : j === rings ? start + 1 + (rings - 1) * round : start + 1 + (j - 1) * round + (i % round)), add = (a, b, c) => { if (a === b || b === c || a === c) return; tri.push(...(K.way > 0 ? [a, b, c] : [a, c, b])); };
    const t0 = tri.length; for (let j = 0; j < rings; j++) for (let i = 0; i < round; i++) { add(id(j, i), id(j + 1, i), id(j + 1, i + 1)); add(id(j, i), id(j + 1, i + 1), id(j, i + 1)); }
    who.push({ start, end: pos.length / 3, t0, t1: tri.length }); tips.push(start);
    masses.push({ name, bone: K.bone, centre: [A[0], A[1], 0], radius: R, axis: [s * .148, -.02, K.way * .989] });
  });
  const P = Float64Array.from(pos), T = Uint32Array.from(tri); if (volume(P, T, who[0]) < 0) for (let t = 0; t < T.length; t += 3) { const q = T[t]; T[t] = T[t + 1]; T[t + 1] = q; }
  return { kind, R, pos: P, tri: T, places: { pos, nor, W, tri: T }, masses, who, tips, way: K.way, bone: K.bone, high: K.high };
}
export function volume(P, T, { t0, t1 }) { let v = 0; for (let t = t0; t < t1; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3; v += P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) + P[a + 1] * (P[b + 2] * P[c] - P[b] * P[c + 2]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); } return v / 6 * 1000; }
/* How deep a place is in the board. */
export const inBoard = (x, y, z, way) => { const B = BOARD, d = min(B.half - abs(x), y - B.low, B.top - y, -z * way, z * way - B.back); return d > 0 ? d : 0; };
