// node volume.mjs [--kind bust] [--sizes 80,240,450] [--covers bare,tight,bra,sport] [--minutes 3] [--root <other checkout>]: flesh can't be squeezed: what each side holds, in every picture of every move. Exit code 1 when it is over the limit.
import { pathToFileURL } from 'node:url'; import { shape, volume } from './shape.mjs'; import { MOVES, poseAt, engineOf } from './moves.mjs'; import { options } from '../soft-shapes/say.js';
const { abs, max, min } = Math;
/* Least and most of what each side holds, and of each eighth of it as the blocks inside have it, as a share more or less than drawn. minutes: that long a walk, then it stands as drawn. */
export function keeps(make, S, cover, move, { fps = 60, minutes = 0, body } = {}) {
  const s = make(S.masses.map((m) => ({ ...m, material: cover })), S.places, { height: 1.7, body }), P = Float64Array.from(S.pos), v0 = S.who.map((q) => volume(S.pos, S.tri, q)), o = { less: 0, more: 0, partLess: 0, partMore: 0, own: 0 }, end = Math.round((minutes ? minutes * 60 : MOVES[move].secs) * fps); let groups = null;
  const see = (i) => {
    for (let k = 0; k < P.length; k++) P[k] = S.pos[k] + s.shift[k]; S.who.forEach((h, k) => { const v = volume(P, S.tri, h) / v0[k] - 1; o.less = min(o.less, v); o.more = max(o.more, v); });
    if (!s.masses[0].deep || i % 2) return;
    groups = groups || s.masses.map((m) => m.deep.blocks.map(({ c, filled }) => { const mid = [0, 1, 2].map((k) => c.reduce((v, q) => v + q.x[k] / 8, 0)), wide = [1, 2, 4].map((e, k) => abs(c[e].x[k] - c[0].x[k])); return { key: mid.reduce((v, x, k) => v + (x > m.deep.heart[k] ? 1 << k : 0), 0), room: wide[0] * wide[1] * wide[2] * filled }; }));
    s.masses.forEach((m, a) => { const z = m.flesh.blockSizes(), sum = Array.from({ length: 8 }, () => [0, 0]); groups[a].forEach((g, n) => { sum[g.key][0] += g.room; sum[g.key][1] += g.room * z[n]; }); o.own = max(o.own, abs(sum.reduce((v, q) => v + q[1], 0) / sum.reduce((v, q) => v + q[0], 0) - 1)); sum.forEach(([all, now]) => { if (all > 0) { o.partLess = min(o.partLess, now / all - 1); o.partMore = max(o.partMore, now / all - 1); } }); });
  };
  for (let i = 0; i <= end; i++) { const { b, strikes } = poseAt(S, move, i, fps, minutes > 0); s.step(1 / fps, { [S.bone]: b, chest: b }, strikes, [0, -1, 0]); see(i); }
  if (minutes) { const r = [0, S.high - .15, 0], b = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: r, r }; s.step(1, { [S.bone]: b, chest: b }, {}, [0, -1, 0]); for (let i = 0; i < 600; i++) s.step(1 / fps, { [S.bone]: b, chest: b }, {}, [0, -1, 0]); see(1); o.end = max(...S.who.map((h, k) => abs(volume(P, S.tri, h) / v0[k] - 1))); }
  return { ...o, left: max(...s.shift.map(abs)), rests: s.rests };
}
/* What a side holds as it is seen is set right in every picture (flesh-size.js), so less and more can only fail when that does. What the blocks inside do by
   themselves, before that, is own, all of them together, and partLess and partMore, the worst eighth of them: that is where a weak solver shows.
   Seen: 1 % from 150 mm on, 2 % below. Own: .5 % and 1.5 %. An eighth, for the moment of a blow: 3 % and 10 %. */
export const within = (q, mm) => max(-q.less, q.more) <= (mm >= 150 ? .01 : .02) && q.own <= (mm >= 150 ? .005 : .015) && max(-q.partLess, q.partMore) <= (mm >= 150 ? .03 : .1);
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { o } = options({ kind: 'bust', sizes: [80, 240, 450], covers: 'bare,tight,bra,sport', minutes: 0, root: '' }, 0, 'node volume.mjs [--kind bust] [--sizes 80,240] [--covers bare,bra] [--minutes 3]'), make = engineOf(o.root), p = (v) => (v * 100).toFixed(2); let bad = 0;
  for (const mm of [].concat(o.sizes)) { const S = shape(o.kind, mm / 1000); for (const cover of o.covers.split(',')) { const L = (o.minutes ? ['even'] : Object.keys(MOVES)).map((move) => { const q = keeps(make, S, cover, move, { minutes: o.minutes }), ok = within(q, mm) && (!o.minutes || (q.end < 1e-6 && q.left < 1e-6 && q.rests)); if (!ok) bad++; return `${move} ${p(q.less)}/${p(q.more)} (own ${(q.own * 100).toFixed(1)}, ${(q.partLess * 100).toFixed(0)}/${(q.partMore * 100).toFixed(0)})${o.minutes ? ` at the end ${p(q.end)}, left ${(q.left * 1000).toFixed(4)} mm` : ''}${ok ? '' : ' NOT'}`; }); console.log(String(mm).padStart(3), cover.padEnd(6), L.join('  ')); } }
  console.log(bad ? `${bad} over the limit` : 'all within the limit'); if (bad) process.exitCode = 1;
}
