// node sizes.mjs [--kind bust] [--sizes 60,80,..] [--moves even,run,..] [--set '{..}'] [--root <other checkout>] [--json file]: one soft part from small to far beyond life: how far it goes, what it keeps, what breaks.
import fs from 'node:fs'; import { performance } from 'node:perf_hooks'; import { pathToFileURL } from 'node:url'; import { shape, volume, inBoard } from './shape.mjs'; import { MOVES, DRIVES, readWalk, engineOf } from './moves.mjs'; import { options } from '../soft-shapes/say.js';
const { hypot, max, min, abs } = Math;
const wide = (l, f) => max(...l.map(f)) - min(...l.map(f));
export function trial(make, kind, R, name, { set, fps = 60, way, each, height = 1.7 } = {}) {
  const S = shape(kind, R), M = MOVES[name], n = S.pos.length / 3, P = Float64Array.from(S.pos), T = S.tri;
  const t0 = performance.now(), s = make(S.masses.map((m) => ({ ...m, ...(set ? { set } : {}) })), { ...S.places }, { height, way }); s.step(1e-9, {}, {}, [0, -1, 0]); const made = performance.now() - t0;
  const w = M.walk && readWalk(M.walk), D = M.drive && DRIVES[M.drive], r0 = w ? w.rest[S.bone] : [0, S.high - .15, 0], v0 = S.who.map((q) => volume(S.pos, T, q)), ticks = [], log = [];
  const face = new Float64Array(T.length / 3 * 3), normal = (out) => { for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2]; out[t] = y1 * z2 - z1 * y2; out[t + 1] = z1 * x2 - x1 * z2; out[t + 2] = x1 * y2 - y1 * x2; } return out; };
  const f0 = normal(Float64Array.from(face)), edges = (() => { const m = new Map(), o = []; for (let t = 0; t < T.length; t += 3) for (let k = 0; k < 3; k++) { const a = T[t + k], b = T[t + (k + 1) % 3], q = a < b ? a * 1e6 + b : b * 1e6 + a; if (m.has(q)) o.push([m.get(q), t, a, b]); else m.set(q, t); } return o; })();
  const cosOf = (f, a, b) => { const l = hypot(f[a], f[a + 1], f[a + 2]) * hypot(f[b], f[b + 1], f[b + 2]); return l > 0 ? (f[a] * f[b] + f[a + 1] * f[b + 1] + f[a + 2] * f[b + 2]) / l : 1; };
  const sharp = edges.map(([a, b]) => cosOf(f0, a, b)), rest = edges.map(([, , a, b]) => hypot(...[0, 1, 2].map((k) => S.pos[a * 3 + k] - S.pos[b * 3 + k])));
  let less = 0, more = 0, folds = 0, deep = 0, over = 0, stretch = 0, broken = false;
  const deep0 = S.who.map(() => 0);
  for (let i = 0; i <= M.secs * fps; i++) {
    const t = i / fps; let b, strikes = {};
    if (w) { const q = w.frames[min(i, M.stop * fps - 1) + 120], f = q[S.bone]; b = { R: f.slice(0, 9), p: f.slice(9), r: r0 }; if (i < M.stop * fps && q.strike) strikes = { [q.strike]: true }; }
    else { const q = (D ? D.at : M.at)(D && D.stop ? min(t, D.stop) : t); b = { R: q.R, r: r0, p: r0.map((v, k) => v + q.p[k]) }; }
    const a = performance.now(); s.step(1 / fps, { [S.bone]: b, chest: b }, strikes, [0, -1, 0]); ticks.push(performance.now() - a);
    const q = s.shift; if (!Number.isFinite(q[0] + q[S.tips[0] * 3] + q[S.tips[0] * 3 + 1])) { broken = true; break; }
    log.push({ t, u: S.tips.map((e) => [q[e * 3], q[e * 3 + 1], q[e * 3 + 2]]) });
    if (each || i % 4 === 0) {
      for (let k = 0; k < n * 3; k++) P[k] = S.pos[k] + q[k];
      S.who.forEach((h, k) => { const v = volume(P, T, h) / v0[k] - 1; less = min(less, v); more = max(more, v); });
      for (let e = 0; e < n; e++) deep = max(deep, inBoard(P[e * 3], P[e * 3 + 1], P[e * 3 + 2], S.way) - inBoard(S.pos[e * 3], S.pos[e * 3 + 1], S.pos[e * 3 + 2], S.way));
      normal(face); let bad = 0, st = []; for (let e = 0; e < edges.length; e++) { const c = cosOf(face, edges[e][0], edges[e][1]); if (c < -.17 && sharp[e] > .5) bad++; }
      edges.forEach(([, , a1, b1], e) => { if (rest[e] > .004) st.push(hypot(P[a1 * 3] - P[b1 * 3], P[a1 * 3 + 1] - P[b1 * 3 + 1], P[a1 * 3 + 2] - P[b1 * 3 + 2]) / rest[e]); }); st.sort((x, y) => x - y); stretch = max(stretch, st[floor(st.length * .99)]);
      folds = max(folds, bad / edges.length);
      if (S.who.length > 1) over = max(over, cross(S, P) );
      if (each) each({ t, P, S, b, i });
    }
  }
  if (broken) return { broken, made };
  const on = log.filter((q) => q.t <= M.stop + .05 && q.t > min(.5, M.stop * .1)), off = log.filter((q) => q.t >= M.stop), end = log[log.length - 1].u, tol = max(.001, .02 * R), still = max(0, ...off.filter((q) => q.u.some((u, k) => hypot(...u.map((v, a) => v - end[k][a])) > tol)).map((q) => q.t - M.stop));
  ticks.sort((a, b) => a - b); const u = (a) => max(...S.who.map((_, k) => wide(on, (q) => q.u[k][a])));
  /* turns up and down after the stop: its own rhythm */
  const end1 = end[0], y = off.map((q) => q.u[0][1] - end1[1]), zero = []; for (let i = 1; i < y.length; i++) if (y[i - 1] * y[i] < 0 && max(...y.slice(i).map(abs)) > tol * .3) zero.push(i - y[i] / (y[i] - y[i - 1]));
  return { x: u(0), y: u(1), z: u(2), far: max(...log.map((q) => max(...q.u.map((v) => hypot(...v))))), less, more, folds, deep, over, stretch, still, hz: zero.length > 1 ? fps / 2 * (zero.length - 1) / (zero[zero.length - 1] - zero[0]) : 0, ms: ticks[floor(ticks.length / 2)], worst: ticks[floor(ticks.length * .98)], made, litres: v0[0], end: end[0] };
}
const floor = Math.floor;
/* How far one is in the other: along lines from side to side, the outermost of one beyond the innermost of the other, above what it is at rest. */
function cross(S, P) { const g = S.R / 9, L = new Map(), key = (e) => Math.round(P[e * 3 + 1] / g) * 1000 + Math.round(P[e * 3 + 2] / g); const [a, b] = S.who; for (let e = a.start; e < a.end; e++) { const k = key(e), v = L.get(k); if (v === undefined || P[e * 3] < v) L.set(k, P[e * 3]); } let d = 0; for (let e = b.start; e < b.end; e++) { const v = L.get(key(e)); if (v !== undefined) d = max(d, P[e * 3] - v); } return d; }
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { o } = options({ kind: 'bust', sizes: [60, 80, 110, 150, 200, 300, 450], moves: Object.keys(MOVES).join(), set: 'null', root: '', json: '' }, 0, 'node sizes.mjs [--kind bust] [--sizes 60,80] [--moves even,run]'), kind = o.kind, sizes = [].concat(o.sizes), moves = o.moves.split(','), set = JSON.parse(o.set), make = engineOf(o.root), all = {};
  console.log(`${kind}: size in mm, move | tip across, up, in (share of the size) | size kept % | folds % | in the board, in the other half (mm) | stretch | still after s | own Hz | ms a picture, making`);
  for (const mm of sizes) for (const m of moves) { const q = trial(make, kind, mm / 1000, m, { set }); all[`${mm} ${m}`] = q; if (q.broken) { console.log(`${mm} ${m} BROKEN`); continue; }
    const f = (v, d = 2, l = 5) => v.toFixed(d).padStart(l); console.log(`${String(mm).padStart(3)} ${m.padEnd(6)} | ${[q.x, q.y, q.z].map((v) => f(v * 1000 / mm)).join(' ')} | ${f(q.less * 100, 1)} ${f(q.more * 100, 1)} | ${f(q.folds * 100, 1)} | ${f(q.deep * 1000, 0, 4)} ${f(q.over * 1000, 0, 4)} | ${f(q.stretch)} | ${f(q.still)} | ${f(q.hz, 1, 4)} | ${f(q.ms)} ${f(q.made, 0, 4)}${m === moves[0] ? `   ${q.litres.toFixed(1)} l` : ''}`); }
  if (o.json) fs.writeFileSync(o.json, JSON.stringify(all));
}
