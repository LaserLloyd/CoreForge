/* Three figures, each as a whole: normal proportions; trained, with a very large chest and behind; drawn far beyond life on a trained body. Chest, buttocks,
   thighs and belly at once, on a trunk that walks, runs and stands still. Every number has a floor and a ceiling, so neither a stiff one nor a wild one passes.

     node builds.mjs [--only normal,athletic,anime] [--covers bare,bra,sport] [--styled 1] [--record 1] [--root <another checkout>]          exit code 1 when one is outside */
import { performance } from 'node:perf_hooks';
import { shapes, softFigure, MOVES, fmt as f } from './moves.mjs';
import fs from 'node:fs';
import { FIGURES, AFTER, COMES } from './figures.mjs';
import { after } from './after.mjs';
export { FIGURES };
const arg = (n, or) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1]; }, { max, min, hypot, abs, floor, PI, sin, cos, atan2 } = Math;
/* Where in a step something is lowest: the angle of its first harmonic. */
const phase = (L, T) => { let re = 0, im = 0; L.forEach(([t, v]) => { const w = 2 * PI * t / T; re += v * cos(w); im -= v * sin(w); }); return atan2(im, re); };
const styled = Number(arg('styled', 0));
const KINDS = ['bust', 'buttocks', 'thigh', 'belly'];
export const MOST = { size: .5, into: 3, turned: 0, stretch: 1.55, left: .05 };
const bones = (q) => { const o = {}; for (const [n, r] of [['chest', [0, 1.15, -.05]], ['hips', [0, .95, -.05]]]) o[n] = { R: q.R, r, p: r.map((v, k) => v + q.p[k]) }; return o; };
export function trial(name, cover, make = softFigure) {
  const F = FIGURES[name], S = shapes(KINDS.map((kind) => ({ kind, R: F[kind].R, material: kind === 'bust' ? cover : cover === 'bare' ? 'bare' : 'tight' }))), { pos, tri } = S.places;
  const s = make(S.masses, { ...S.places }, { height: 1.7, way: { build: name, styled } }), of = S.masses.map((_, n) => { const l = []; for (let t = 0; t < tri.length; t += 3) if (tri[t] >= S.span[n][0] && tri[t] < S.span[n][1]) l.push(t); return l; });
  const at = (u, i, k) => pos[i * 3 + k] + (u ? u[i * 3 + k] : 0), holds = (u, n) => { let sum = 0; for (const t of of[n]) { const [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]].map((i) => [at(u, i, 0), at(u, i, 1), at(u, i, 2)]); sum += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return sum; };
  const side = (u, t, k0, k1) => [0, 1, 2].map((k) => at(u, tri[t + k1], k) - at(u, tri[t + k0], k)), out = (u, t) => { const a = side(u, t, 0, 1), b = side(u, t, 0, 2); return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
  const full = S.masses.map((_, n) => holds(null, n)), first = of.map((l) => l.map((t) => out(null, t))), long = of.map((l) => l.map((t) => hypot(...side(null, t, 0, 1))));
  const worst = { size: 0, into: 0, turned: 0, stretch: 0 }, parts = {}, ms = [];
  /* How far the left one of a pair reaches past the right one, at the same height and as far out. */
  const into = (u, n) => { const cells = new Map(), key = (i) => floor(at(u, i, 1) / .012) * 1000 + floor(at(u, i, 2) / .012); let most = 0; for (let i = S.span[n + 1][0]; i < S.span[n + 1][1]; i++) cells.set(key(i), max(cells.get(key(i)) ?? -9, at(u, i, 0))); for (let i = S.span[n][0]; i < S.span[n][1]; i++) most = max(most, (cells.get(key(i)) ?? -9) - at(u, i, 0)); return most * 1000; };
  const look = (u) => S.masses.forEach((m, n) => {
    worst.size = max(worst.size, 100 * abs(holds(u, n) / full[n] - 1)); let turned = 0; const l = of[n].map((t, e) => { const v = out(u, t), w = first[n][e]; if (v[0] * w[0] + v[1] * w[1] + v[2] * w[2] < 0) turned++; return hypot(...side(u, t, 0, 1)) / (long[n][e] || 1); }).sort((a, b) => a - b);
    worst.turned = max(worst.turned, turned); worst.stretch = max(worst.stretch, l[floor(l.length * .99)]); if (/^left/.test(m.name)) worst.into = max(worst.into, into(u, n));
  });
  for (const move of ['walk', 'run']) {
    const M = MOVES[move], stride = 2 * M.T, warm = Math.ceil(2.4 / stride) * stride, end = warm + 2 * stride, log = S.masses.map(() => [[9, -9], [9, -9], [9, -9]]), path = S.masses.map(() => []), trunk = [], last = S.masses.map(() => 0); s.restart();
    for (let i = 1; i <= (end + 3) * 60; i++) {
      const t = i / 60, q = M.pose(min(t, end)), n = floor(t / M.T), t0 = performance.now(), u = s.step(1 / 60, bones(q), t <= end && n > floor((t - 1 / 60) / M.T) ? { [n % 2 ? 'left' : 'right']: true } : {});
      if (t <= end) ms.push(performance.now() - t0); if (t >= warm && i % 3 === 0) look(u);
      S.tips.forEach((e, n1) => { if (t >= warm && t <= end) [0, 1, 2].forEach((k) => { log[n1][k][0] = min(log[n1][k][0], u[e * 3 + k]); log[n1][k][1] = max(log[n1][k][1], u[e * 3 + k]); }); });
      if (t >= warm && t <= end) { trunk.push([t, q.p[1]]); S.tips.forEach((e, n1) => path[n1].push([t, u[e * 3 + 1]])); }
      if (t > end) (trial.tail ||= []).push(S.tips.map((e) => [u[e * 3], u[e * 3 + 1], u[e * 3 + 2]]));
    }
    const tail = trial.tail, ends = tail[tail.length - 1]; trial.tail = null; tail.forEach((r, i) => r.forEach((v, n) => { if (hypot(...v.map((q, k) => q - ends[n][k])) > .001) last[n] = (i + 1) / 60; }));
    S.masses.forEach((m, n) => { const p = (parts[m.kind] ||= {}), g = (k) => 1000 * (log[n][k][1] - log[n][k][0]); p[move] = max(p[move] || 0, g(1)); p['side ' + move] = max(p['side ' + move] || 0, g(0)); p['front ' + move] = max(p['front ' + move] || 0, g(2));
      if (!p['late ' + move]) { const way = path[n].slice(1).map((q, i) => (q[1] - path[n][i][1]) / (q[0] - path[n][i][0])); p['late ' + move] = ((phase(trunk, M.T) - phase(path[n], M.T)) / 2 / PI % 1 + 1) % 1 * M.T * 1000; p['falls ' + move] = -min(...way) / max(...way); } p.still = max(p.still || 0, last[n]); });
  }
  let rest = 0; for (; rest < 600 && !s.rests; rest++) s.step(1 / 60, bones(MOVES.walk.pose(0))); worst.left = 0; /* stands as drawn */ { const q = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }; let u; for (let i = 0; i < 480; i++) u = s.step(1 / 60, bones(q)); u.forEach((v) => { worst.left = max(worst.left, abs(v) * 1000); }); }
  /* What they do after a landing and after a slap, by themselves. */
  if (cover === 'bare') for (const kind of ['bust', 'buttocks']) { const a = after(name, 'hop', { kind, make, way: { styled } }), p = parts[kind], [q0, q1, q2, q3] = a.swings; p.seen = a.seen; if (kind === 'bust') { p.lands = q0[0] * 1000; p.first = abs(q0[1]); p.back = abs(q1[1]); p.again = abs(q2 ? q2[1] : 0); p.beat = q3 ? (q3[0] - q1[0]) * 1000 : 0; const b = after(name, 'slap', { kind, make, way: { styled } }); p.slapped = b.seen; } }
  else parts.bust.seen = after(name, 'hop', { cover, make, way: { styled } }).seen;
  ms.sort((a, b) => a - b); return { parts, worst, ms: [ms[ms.length >> 1], ms[floor(ms.length * .98)]] };
}
/* This engine's own numbers, as last written down with --record 1, and how far each may be off: no measured person stands behind them, they only tell that
   nothing has changed by accident. late: milliseconds after the trunk; falls: speed down against speed up; beat: one swing after a hop. */
const OWN = new URL('./own.json', import.meta.url), KEPT = ['walk', 'run', 'side walk', 'side run', 'front walk', 'front run', 'late walk', 'late run', 'falls walk', 'falls run', 'first', 'back', 'beat'];
const own = (name, kind, k) => { const all = (own.all ||= JSON.parse(fs.readFileSync(OWN, 'utf8'))); return all[name]?.[kind]?.[k]; }, OFF = (k) => (/^late/.test(k) ? [0, 12] : /^falls/.test(k) ? [.1, 0] : /^(back|first)/.test(k) ? [.15, 0] : /^(side|front)/.test(k) ? [.13, .3] : [.12, 0]);
/* Of a bare chest's way up and down a garment leaves so much: a bra and a sports bra as measured on people, at the lower end a little less because what the largest wear is made stronger, a suit in between. */
export const LEFT = { tight: { walk: [.35, .9], run: [.5, .9] }, bra: { walk: [.25, .75], run: [.45, .75] }, sport: { walk: [.1, .45], run: [.25, .5] } };
export function faults(name, cover, r, bare) {
  const F = FIGURES[name], out = Object.entries(MOST).filter(([k, v]) => !(r.worst[k] <= v)).map(([k, v]) => `${k} ${f(r.worst[k], 2)}, at most ${v}`);
  const [seen, parts] = [AFTER[cover] || {}, r.parts]; Object.entries(seen).forEach(([kind, [a, b]]) => { const v = parts[kind].seen; if (!(v >= a && v <= b)) out.push(`${kind} after a hop: ${v} swings to be seen, from ${a} to ${b}`); });
  if (cover === 'bare') ['bust', 'buttocks'].forEach((kind) => { const p = parts[kind]; ['walk', 'run'].forEach((k) => {
    const late = p['late ' + k], most = COMES.late[1] * (p.beat || parts.bust.beat); if (!(late >= COMES.late[0] && late <= most)) out.push(`${kind} ${k}: ${f(late)} ms after the trunk, from ${COMES.late[0]} to ${f(most)}`);
    if (!(p['falls ' + k] >= COMES.falls)) out.push(`${kind} ${k}: falls ${f(p['falls ' + k], 2)} times as fast as it rises, at least ${COMES.falls}`); });
    KEPT.forEach((k) => { const v = p[k], was = own(name, kind, k), [a, b] = OFF(k); if (was > 0 && !(abs(v - was) <= was * a + b)) out.push(`${kind} ${k} ${f(v, 2)}, was ${f(was, 2)}`); }); });
  if (cover === 'bare') KINDS.forEach((kind) => { const p = r.parts[kind]; ['walk', 'run', 'still'].forEach((k) => { const [a, b] = F[kind][k]; if (!(p[k] >= a && p[k] <= b)) out.push(`${kind} ${k} ${f(p[k], k === 'still' ? 2 : 1)}, from ${a} to ${b}`); }); if (F[kind].side) ['walk', 'run'].forEach((k) => { const v = p['side ' + k] / p[k], [a, b] = F[kind].side; if (!(v >= a && v <= b)) out.push(`${kind} to its side in a ${k} ${f(v, 2)} of up and down, from ${a} to ${b}`); }); });
  else if (bare) ['walk', 'run'].forEach((k) => { const v = r.parts.bust[k] / bare.parts.bust[k], [a, b] = LEFT[cover][k]; if (!(v >= a && v <= b)) out.push(`chest in ${cover}, ${k}: ${f(v, 2)} of bare, from ${a} to ${b}`); });
  return out;
}
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  let wrong = 0; const kept = {}; console.log('mm up and down, in brackets to the side | still after s\n');
  for (const name of arg('only', Object.keys(FIGURES).join()).split(',')) { let bare = null; for (const cover of arg('covers', 'bare,bra,sport').split(',')) {
    const r = trial(name, cover), bad = styled ? [] : faults(name, cover, r, bare); if (cover === 'bare') bare = r; wrong += bad.length; if (cover === 'bare') kept[name] = Object.fromEntries(['bust', 'buttocks'].map((kind) => [kind, Object.fromEntries(KEPT.filter((k) => r.parts[kind][k] > 0).map((k) => [k, Number(r.parts[kind][k].toPrecision(4))]))]));
    console.log(`${name}, ${cover}`); KINDS.forEach((k) => { const p = r.parts[k]; console.log(`  ${k.padEnd(8)} ${f(FIGURES[name][k].R * 1000)} mm | walk ${f(p.walk, 1, 5)} (${f(p['side walk'], 1)}) | run ${f(p.run, 1, 5)} (${f(p['side run'], 1)}) | ${f(p.still, 2)}`); });
    { const p = r.parts.bust, q = r.parts.buttocks; console.log(`  after a hop ${p.seen}${q.seen == null ? '' : ` and ${q.seen}`} swings to be seen${p.beat ? `, one in ${f(p.beat)} ms; comes ${f(p['late walk'])} and ${f(p['late run'])} ms after the trunk, falls ${f(p['falls walk'], 2)} and ${f(p['falls run'], 2)} times as fast as it rises` : ''}`); }
    console.log(`  size changed by ${f(r.worst.size, 2)} %, one half ${f(r.worst.into, 1)} mm in the other, ${r.worst.turned} faces turned over, longest 1 % of the skin ${f(r.worst.stretch, 2)}, left at the end ${f(r.worst.left, 2)} mm, ${f(r.ms[0], 2)} ms a picture, slowest ${f(r.ms[1], 2)}`);
    bad.forEach((q) => console.log('  NOT: ' + q)); } }
  if (Number(arg('record', 0))) fs.writeFileSync(OWN, JSON.stringify({ ...JSON.parse(fs.readFileSync(OWN, 'utf8')), ...kept }, null, 1) + '\n');
  process.exitCode = wrong ? 1 : 0;
}
