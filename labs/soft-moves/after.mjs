/* What a soft part still does by itself once the body stands: after a hop, after a dead stop in a run, after a slap, after a turn. Plain half balls, numbers only.

     node after.mjs [--only normal,athletic,anime] [--covers bare,bra,sport] [--moves hop,stop,slap,turn] [--set '{"damp":0.3}'] [--way '{}'] [--check] [--root <another checkout>]

   first: how far it was thrown or sank before, mm; then every turning point after it, up +, down -; after a turn of 80 degrees to its side.
   swings: how many turning points after the first can be seen, 2 % of its radius or more; left: how much is left from one to the next.
   size: by how much the volume changes at most; over: faces of the skin turned over, at the worst moment. --check: exit code 1 outside the limits at the end. */
import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { shapes, softFigure, MOVES, fmt as f } from './moves.mjs';
import { FIGURES } from './figures.mjs';
const arg = (n, or) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1]; };
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], { sin, cos, PI, min, max, abs } = Math, FPS = 60;
const bones = (q) => { const o = {}; for (const [n, r] of [['chest', [0, 1.15, -.05]], ['hips', [0, .95, -.05]]]) o[n] = { R: q.R, r, p: r.map((v, k) => v + q.p[k]) }; return o; };
/* Seconds in, how the trunk lies out, and when it stands. hop: the one of the page in labs/soft-demo, .17 m high. stop: a run, and from one picture to the next it stands. */
const HOP = (t) => { const a = min(1, max(0, (t - .2) / .42)), y = t < .2 ? -.05 * sin(PI * t / .2) : .68 * a * (1 - a); return { R: I, p: [0, t > .62 ? -.03 * sin(PI * min(1, (t - .62) / .2)) : y, 0] }; };
const LIMITS = { bare: { bust: [2, 5], buttocks: [1, 4] }, bra: { bust: [1, 4], buttocks: [0, 4] }, sport: { bust: [0, 2], buttocks: [0, 3] } };
const RUNS = Math.round(3.2 / MOVES.run.T / 2) * 2 * MOVES.run.T;
const RY = (a) => [cos(a), 0, sin(a), 0, 1, 0, -sin(a), 0, cos(a)], ease = (k) => { const q = min(1, max(0, k)); return q * q * (3 - 2 * q); };
const ACTS = { hop: { at: HOP, from: .62, secs: 1.2 }, stop: { at: (t) => MOVES.run.pose(min(t, RUNS)), from: RUNS, secs: RUNS, run: true }, slap: { at: () => ({ R: I, p: [0, 0, 0] }), from: .2, secs: .2, slap: true },
  turn: { at: (t) => ({ R: RY(80 * PI / 180 * ease((t - .1) / .45)), p: [0, 0, 0] }), from: .55, secs: .55, side: true } };
/* L: [seconds, mm] of the tip against the trunk, which stands from `from` on; R: the radius in mm */
export function swingsOf(L, from, R) {
  /* What is counted starts with the furthest it goes once the trunk stands or the hand has landed. */
  const end = L[L.length - 1][1], y = L.filter((q) => q[0] > from - 1e-6).map(([t, v]) => [t - from, v - end]), turns = [];
  for (let i = 1; i < y.length - 1; i++) if ((y[i][1] - y[i - 1][1]) * (y[i + 1][1] - y[i][1]) < 0 && abs(y[i][1]) > .1) turns.push(y[i]);
  const top = turns.reduce((b, q, i) => (abs(q[1]) > abs(turns[b][1]) ? i : b), 0), swings = [];          // the furthest of each side between two passes through rest
  turns.slice(top).forEach((q) => { const l = swings[swings.length - 1]; if (l && l[1] * q[1] > 0) { if (abs(q[1]) > abs(l[1])) swings[swings.length - 1] = q; } else swings.push(q); });
  let still = 0; y.forEach(([t, v]) => { if (abs(v) > 1) still = t; });
  return { swings, seen: swings.slice(1).filter((q) => abs(q[1]) >= .02 * R).length, left: swings.slice(1, 4).map((q, i) => abs(q[1] / swings[i][1])), still };
}
/* { R, first, turns: [[seconds after the trunk stands or the hand lands, mm], ...] of the tip against the trunk, along up and down or along the slap; still: seconds until it stays within 1 mm } */
export function after(build, act, { kind = 'bust', cover = 'bare', set = null, way = null, make = softFigure } = {}) {
  const A = ACTS[act], R = FIGURES[build][kind].R, S = shapes([{ kind, R, material: cover }]); if (set) S.masses.forEach((m) => { m.set = { ...(m.set || {}), ...set }; });
  const s = make(S.masses, { ...S.places }, { height: 1.7, way: { build, ...way } }), e = S.tips[0] * 3, out = S.masses[0].axis[2], L = []; let hit = false, size = 0, over = 0;
  const { pos, tri } = S.places, at = (u, i) => [0, 1, 2].map((k) => pos[i * 3 + k] + (u ? u[i * 3 + k] : 0)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], less = (a, b) => a.map((v, k) => v - b[k]);
  const faces = []; for (let t = 0; t < tri.length; t += 3) if (tri[t] >= S.span[0][0] && tri[t] < S.span[0][1]) faces.push([tri[t], tri[t + 1], tri[t + 2]]);
  const look = (u) => { let sum = 0; const n = faces.map((q) => { const [a, b, c] = q.map((i) => at(u, i)), o = cross(less(b, a), less(c, a)); sum += dot(a, cross(b, c)); return o; }); return [sum, n]; }, [full, first] = look(null);
  for (let i = 1; i <= Math.round((A.secs + 5) * FPS); i++) {
    const t = i / FPS, n = Math.floor(t / MOVES.run.T);
    /* From below and in front, a third of the way down from the tip: what a slap upwards does. */
    if (A.slap && !hit && t >= A.from) { hit = true; const rim = S.span[0], low = rim[0] + 1 + (Math.round(rim[2] * .33) - 1) * rim[3] + Math.round(rim[3] * 3 / 4); s.touch('slap', [0, 1, 2].map((k) => S.places.pos[low * 3 + k]), [0, .8, -.6 * out]); }
    const u = s.step(1 / FPS, bones(A.at(t)), A.run && t <= RUNS && n > Math.floor((t - 1 / FPS) / MOVES.run.T) ? { [n % 2 ? 'left' : 'right']: true } : {}); L.push([t, 1e3 * u[e + (A.side ? 0 : 1)]]);
    if (i % 2) { const [sum, now] = look(u); size = max(size, 100 * abs(sum / full - 1)); over = max(over, now.filter((v, q) => dot(v, first[q]) < 0).length); }
  }
  return { R: R * 1e3, ...swingsOf(L, A.from, R * 1e3), size, over, L };
}
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  const root = arg('root', ''), make = root ? (await import(pathToFileURL(path.resolve(root, 'labs/soft-moves/moves.mjs')).href)).softFigure : softFigure;
  for (const kind of arg('kinds', 'bust').split(',')) for (const b of arg('only', 'normal,athletic,anime').split(',')) for (const c of arg('covers', 'bare,bra,sport').split(',')) for (const a of arg('moves', 'hop,stop,slap,turn').split(',')) {
    const r = after(b, a, { kind, cover: c, set: JSON.parse(arg('set', 'null')), way: JSON.parse(arg('way', 'null')), make });
    console.log(`${kind.padEnd(9)} ${b.padEnd(8)} ${c.padEnd(5)} ${a.padEnd(4)} | ${r.swings.slice(0, 7).map((q) => `${q[1] > 0 ? '+' : ''}${q[1].toFixed(q[1] > 9.95 ? 0 : 1)}`).join(' ').padEnd(44)} | seen ${r.seen} | left ${r.left.map((v) => v.toFixed(2)).join(' ')} | still ${f(r.still, 2)} s | size ${f(r.size, 2)} %, over ${r.over}`);
    /* Ours, there is no measured body for it: bare it swings on so that it can be seen, in a sports bra hardly, and nothing rings on. A turn ends softly and may leave nothing. */
    const [least, high] = LIMITS[c]?.[kind === 'buttocks' ? 'buttocks' : 'bust'] || [0, 9], low = a === 'turn' ? 0 : least; if (process.argv.includes('--check') && !(r.seen >= low && r.seen <= high && r.size < .5 && !r.over)) { process.exitCode = 1; console.log(`  NOT: ${r.seen} swings to be seen, from ${low} to ${high}, size under .5, nothing over`); }
  }
}
