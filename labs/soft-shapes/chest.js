// Mounds on a figure: finding them, how much each point belongs to them, how much there is of them. Plain arrays, no packages.
// A figure here is { pos, tri } from glb.js. A frame says which way it faces; all places given and returned are places of the file.
// A mound is { centre, radius, axis }: the middle of its base (inside the body), half the width of the base, and the way it points.
const { min, max, abs, hypot, sqrt, PI } = Math, clamp = (v) => min(1, max(0, v)), smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* faces: the way the figure looks, level. side: its left */
export function frameOf(faces = [0, 0, 1]) { const front = unit([faces[0], 0, faces[2]]), up = [0, 1, 0]; return { side: cross(up, front), up, front }; }
export const into = (F, v) => [dot(F.side, v), dot(F.up, v), dot(F.front, v)], outOf = (F, v) => [0, 1, 2].map((k) => F.side[k] * v[0] + F.up[k] * v[1] + F.front[k] * v[2]);

/* The two furthest places in front, one on each side of the middle, between .6 and .85 of the height, and how far they stand out from the line
   between the skin under and over them. It is a guess: hair or a hand in front of the chest leads it astray, so look at what it says. */
export function findMounds({ pos }, F = frameOf()) {
  const n = pos.length / 3, P = Array.from({ length: n }, (_, i) => into(F, pos.slice(i * 3, i * 3 + 3))); let lo = 1e9, hi = -1e9; for (const p of P) { lo = min(lo, p[1]); hi = max(hi, p[1]); }
  const H = hi - lo, band = P.filter((p) => p[1] > lo + .5 * H && p[1] < lo + .9 * H), xs = band.map((p) => p[0]).sort((a, b) => a - b), mid = (xs[0] + xs[xs.length - 1]) / 2;
  return [1, -1].map((s) => {
    let tip = null; for (const p of band) { const x = (p[0] - mid) * s; if (x > .015 * H && x < .11 * H && p[1] > lo + .6 * H && p[1] < lo + .85 * H && (!tip || p[2] > tip[2])) tip = p; } if (!tip) return null;
    /* the outline from the side, in strips of 1 % of the height */
    const strip = .01 * H, line = new Map(); for (const p of band) if (abs(p[0] - tip[0]) < 1.5 * strip) { const k = Math.round((p[1] - tip[1]) / strip); line.set(k, max(line.get(k) ?? -1e9, p[2])); }
    let [a, b] = [-1, 1].map((way) => { let best = 0, flat = 0; for (let k = way; abs(k) <= 14; k += way) { if (!line.has(k)) continue; if (line.get(k) < (line.get(best) ?? 1e9) - .0015 * H) { best = k; flat = 0; } else if (++flat > 2) break; } return best; }), stands = 0, base = 0;
    /* a body that slopes goes on getting flatter: the mound ends where a sixth of it is left over the line from end to end */
    for (let t = 0; t < 4 && b > a; t++) { const za = line.get(a), zb = line.get(b), on = (k) => za + (zb - za) * (k - a) / (b - a), over = (k) => (line.get(k) ?? on(k)) - on(k); stands = 0; for (let k = a; k <= b; k++) stands = max(stands, over(k)); base = on(0); let c = a, d = b; while (c < 0 && over(c + 1) < stands / 6) c++; while (d > 0 && over(d - 1) < stands / 6) d--; if (c === a && d === b) break; a = c; b = d; } const radius = (b - a) * strip / 2;
    return stands > .01 * H && radius > 0 ? { centre: outOf(F, [tip[0], tip[1] + (a + b) / 2 * strip * .5, base]), radius, axis: F.front, tip: outOf(F, tip), stands } : null;
  });
}
/* how much each point belongs to a mound: 1 on it, 0 from 1.35 of its base on and behind it */
export function shareOf({ pos }, m) {
  const a = unit(m.axis), n = pos.length / 3, out = new Float32Array(n); for (let i = 0; i < n; i++) { const q = [0, 1, 2].map((k) => pos[i * 3 + k] - m.centre[k]), l = dot(q, a), off = sqrt(max(0, dot(q, q) - l * l)); out[i] = (1 - smooth((off / m.radius - .8) / .55)) * smooth(l / m.radius * 2 + .6); } return out;
}
/* the same for two that meet: where they do, they divide each point between them, over a third of a radius */
export function sharesOf(g, M) {
  const S = M.map((m) => shareOf(g, m)); if (M.length !== 2) return S; const [a, b] = M, e = unit(a.centre.map((v, k) => v - b.centre[k])), mid = dot(a.centre.map((v, k) => (v + b.centre[k]) / 2), e), w = min(a.radius, b.radius) / 3;
  for (let i = 0; i < S[0].length; i++) { if (!(S[0][i] && S[1][i])) continue; const t = smooth((g.pos[i * 3] * e[0] + g.pos[i * 3 + 1] * e[1] + g.pos[i * 3 + 2] * e[2] - mid) / w + .5), most = max(S[0][i], S[1][i]); S[0][i] = most * t; S[1][i] = most * (1 - t); } return S;
}
/* rays from one place: gives a way -> how far the first skin is in that way, or Infinity. wide: nothing further than this is looked at */
export function raysFrom({ pos, tri }, from, wide = 1e9) {
  const T = []; for (let f = 0; f < tri.length; f += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const i = tri[f + k] * 3; return [pos[i] - from[0], pos[i + 1] - from[1], pos[i + 2] - from[2]]; }); if (min(hypot(...a), hypot(...b), hypot(...c)) > wide) continue; const u = b.map((v, k) => v - a[k]), v = c.map((w, k) => w - a[k]), mid = a.map((w, k) => (w + b[k] + c[k]) / 3), l = hypot(...mid) || 1, r = max(...[a, b, c].map((p) => hypot(...p.map((w, k) => w - mid[k])))); T.push({ a, u, v, way: mid.map((w) => w / l), near: l - r, cos: r < l ? sqrt(1 - (r / l) ** 2) : -1 }); }
  T.sort((p, q) => p.near - q.near); const hits = (d, all) => { let best = Infinity, count = 0; for (const t of T) { if (!all && t.near > best) break; if (dot(t.way, d) < t.cos - 1e-9) continue; const p = cross(d, t.v), det = dot(t.u, p); if (abs(det) < 1e-16) continue; const s = t.a.map((v) => -v), x = dot(s, p) / det; if (x < 0 || x > 1) continue; const q = cross(s, t.u), y = dot(d, q) / det; if (y < 0 || x + y > 1) continue; const l = dot(t.v, q) / det; if (l > 0) { count++; best = min(best, l); } } return all ? count : best; };
  return { far: (d) => hits(d, false), inside: () => [[.013, .021, 1], [1, .017, .011], [-.9, .3, .2]].filter((d) => hits(unit(d), true) % 2).length > 1 };
}
/* evenly spread ways, no further than `most` degrees from the axis */
export function waysRound(axis, count = 1500, most = 75) { const a = unit(axis), b = unit(cross(abs(a[1]) < .9 ? [0, 1, 0] : [1, 0, 0], a)), c = cross(a, b), end = Math.cos(most * PI / 180); return Array.from({ length: count }, (_, i) => { const z = 1 - (1 - end) * (i + .5) / count, r = sqrt(1 - z * z), t = i * PI * (3 - sqrt(5)); return [0, 1, 2].map((k) => a[k] * z + b[k] * r * Math.cos(t) + c[k] * r * Math.sin(t)); }); }
/* litres between the middle of the base and the skin, within 75 degrees of the axis and no further than half way to the other mound: the same
   question for any two shapes, with no guess at the ribs */
export function sizeInFront(g, m, other, k = 1) { const e = other && other.centre.map((v, q) => v - m.centre[q]), half = other ? dot(e, e) / 2 : 1e9, ray = raysFrom(g, m.centre, 4 * m.radius), W = waysRound(m.axis), part = 2 * PI * (1 - Math.cos(75 * PI / 180)) / W.length; return W.reduce((s, d) => { const to = e ? dot(e, d) : 0, r = min(ray.far(d), to > 0 ? half / to : Infinity); return s + (r < 1e9 ? r ** 3 / 3 * part : 0); }, 0) * k ** 3 * 1000; }
/* litres that a moved skin takes in more than before, weighted by share when given */
export function swept(before, after, tri, share) { let all = 0; for (let f = 0; f < tri.length; f += 3) { const s = share ? (share[tri[f]] + share[tri[f + 1]] + share[tri[f + 2]]) / 3 : 1; if (!s) continue; const one = (P) => { const [a, b, c] = [0, 1, 2].map((k) => P.subarray(tri[f + k] * 3, tri[f + k] * 3 + 3)); return dot(a, cross(b, c)) / 6; }; all += s * (one(after) - one(before)); } return all * 1000; }
/* radius of the half ball that holds as much: what the engine takes as the size of a soft part */
export const radiusOf = (litres) => Math.cbrt(litres / 1000 * 1.5 / PI);
