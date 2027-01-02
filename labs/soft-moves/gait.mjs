/* The chest of each of the three figures of builds.mjs in the walk as it is filmed and in the even walk (labs/soft-walk): how far, how often, how late.

     node gait.mjs [--only normal,athletic,anime] [--walk today,even] [--set '{"gainSide":1}'] [--root <another checkout>] */
import fs from 'node:fs';
import { shapes, softFigure, fmt as f } from './moves.mjs';
import { FIGURES } from './figures.mjs';
import { measure } from '../soft-walk/measure.js';
const arg = (n, or) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1]; };
export function gait(build, walk, { set = null, make = softFigure, cover = 'bare' } = {}) {
  const w = JSON.parse(fs.readFileSync(new URL(`../soft-walk/data/walk-${walk}.json`, import.meta.url), 'utf8')), R = FIGURES[build].bust.R, S = shapes([{ kind: 'bust', R, material: cover }]);
  if (set) S.masses.forEach((m) => { m.set = { ...(m.set || {}), ...set }; });
  const s = make(S.masses, { ...S.places }, { height: 1.7, way: { build } }), r0 = [0, 1.15, -.05], r1 = w.rest.upperChest, path = { left: [], right: [] }, left = S.masses.findIndex((m) => /^left/.test(m.name));
  const frames = w.frames.map((k) => ({ phase: k.phase, strikes: k.strike ? { [k.strike]: true } : {}, bones: { upperChest: { R: k.upperChest.slice(0, 9), p: k.upperChest.slice(9) } } }));
  for (const k of frames) { const { R: turn, p } = k.bones.upperChest, u = s.step(1 / w.fps, { chest: { R: turn, r: r0, p: r0.map((v, a) => v + p[a] - r1[a]) } }, k.strikes); S.tips.forEach((e, n) => path[n === left ? 'left' : 'right'].push([u[e * 3], u[e * 3 + 1], u[e * 3 + 2]])); }
  return measure(frames, path, w.fps, R, { from: 2 * w.fps, to: w.stopAsked, stop: w.stands });
}
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) for (const b of arg('only', 'normal,athletic,anime').split(',')) for (const w of arg('walk', 'even,today').split(',')) {
  const m = gait(b, w, { set: JSON.parse(arg('set', 'null')) }), two = (g, d = 0) => `${f(g(m.left), d)}/${f(g(m.right), d)}`;
  console.log(`${b.padEnd(8)} ${w.padEnd(5)} up ${two((s) => s['up/down'].travel)} side ${two((s) => s.sideways.travel)} (${two((s) => s.sideways.travel / s['up/down'].travel, 2)}) front ${two((s) => s['forward/back'].travel)} | turns a stride up ${two((s) => s['up/down'].turnsPerStride, 1)} side ${two((s) => s.sideways.turnsPerStride, 1)}, third sway ${two((s) => s.sideways.harmonics[2] / s.sideways.harmonics[0], 2)} | lowest ${two((s) => s.lowestAfterHeel * 1000)} ms after the heel | gap ${f(m.gapChange)}, apart ${f(m.apartUpDown)}, wander ${two((s) => s['up/down'].wander, 1)}, still ${f(m.ring, 2)}`);
}
