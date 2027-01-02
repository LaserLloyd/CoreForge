/* How a chest moves, in numbers, without a browser. README.md beside this file says what each of them means.

     node tests/run/measure.mjs                                   the figures in figures/, with the engine of this checkout
     node tests/run/measure.mjs my-character.json                 a character file of one's own, with a pair in `soft`
     node tests/run/measure.mjs --engine new.js                   the same, beside today's engine
     node tests/run/measure.mjs --root ../another-checkout        the same, beside another checkout of the kit
     node tests/run/measure.mjs --json                            as JSON */
import fs from 'node:fs';
import path from 'node:path';
import { kitOf, HERE } from './kit.mjs';

const args = process.argv.slice(2), take = (name) => { const i = args.indexOf(name); return i < 0 ? '' : args.splice(i, 2)[1]; };
const engine = take('--engine'), root = take('--root'), json = args.includes('--json'), given = args.filter((a) => a !== '--json');
const files = given.length ? given : fs.readdirSync(path.join(HERE, 'figures')).sort().map((f) => path.join(HERE, 'figures', f));
const kits = [['today', kitOf()]].concat(engine ? [['new', kitOf({ engine })]] : [], root ? [['other', kitOf({ root })]] : []);

const DT = 1 / 60, MM = 1 / 220;          // a head is 220 mm high
/* A made-up walk: the trunk goes 20 mm up and down from its middle with every step and 20 mm to each side with every second one; a stride is
   64 pictures. The stage has no walk of its own; this is what a host that walks the figure would give to `carry`. */
const WALK = { steps: 1.875, up: 20 * MM, side: 20 * MM, soon: .67, lasts: 12, from: 3 };
const walkAt = (t, h) => {
  const k = Math.min(1, t / WALK.soon) * h, w = 2 * Math.PI * WALK.steps * t;
  return [WALK.side * k * Math.sin(w / 2), WALK.up * k * Math.sin(w), 0];
};

const most = (list) => list.reduce((a, b) => Math.max(a, Math.abs(b)), 0), span = (list) => Math.max(...list) - Math.min(...list);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length, far = ([x, y]) => Math.hypot(x, y);
const together = (a, b) => {
  const A = mean(a), B = mean(b), sum = (f) => a.reduce((s, _, i) => s + f(a[i] - A, b[i] - B), 0);
  return sum((x, y) => x * y) / Math.sqrt(sum((x) => x * x) * sum((_, y) => y * y) || 1);
};
/* How much of a list goes at one rate, and when in it: [how far, angle]. */
const beatOf = (list, hz, t0) => {
  let c = 0, s = 0; const m = mean(list);
  list.forEach((v, i) => { const w = 2 * Math.PI * hz * (t0 + i * DT); c += (v - m) * Math.cos(w); s += (v - m) * Math.sin(w); });
  return [Math.hypot(c, s) * 2 / list.length, Math.atan2(s, c)];
};
/* From -half a beat to half a beat, in ms. */
const late = (a, b, hz) => { const d = (a - b) / 2 / Math.PI; return (d - Math.round(d)) / hz * 1000; };

/* Goes on by n pictures and writes down where both halves are. */
const go = (one, names, n, each) => Array.from({ length: n }, (_, i) => { one.step(DT, each ? each(i) : {}); return names.map((name) => one.at(name)); });

function walk(make, names, h) {
  const n = Math.round(WALK.lasts / DT), path1 = Array.from({ length: n + 1 }, (_, i) => walkAt(i * DT, h)), all = go(make(), names, n, (i) => ({ figure: path1[i] }));
  const first = Math.round(WALK.from / DT), stride = 2 / WALK.steps / DT, long = Math.floor((n - first) / stride) * stride, end = first + Math.round(long);
  const trunk = [0, 1].map((c) => path1.slice(first, end).map((p) => p[c])), out = { halves: [], step: Math.round(stride / 2) };
  names.forEach((_, k) => {
    const [x, y] = [0, 1].map((c) => all.slice(first, end).map((row) => row[k][c])), t0 = first * DT;
    const steps = Array.from({ length: Math.floor(y.length / stride * 2) }, (_, i) => span(y.slice(Math.round(i * stride / 2), Math.round((i + 1) * stride / 2) + 1)));
    const body = beatOf(trunk[1], WALK.steps, t0), part = beatOf(y.map((v, i) => v + trunk[1][i]), WALK.steps, t0);
    const back = Math.round(stride), off = y.slice(back).map((v, i) => Math.hypot(v - y[i], x[i + back] - x[i]));
    out.halves.push({
      up: mean(steps), side: span(x), late: late(part[1], body[1], WALK.steps), over: part[0] / body[0], beat: beatOf(y, WALK.steps, t0)[1],
      builds: mean(steps.slice(-4)) / mean(steps.slice(0, 4)), strays: Math.sqrt(mean(off.map((v) => v * v)) / mean(x.map((v, i) => (v - mean(x)) ** 2 + (y[i] - mean(y)) ** 2))), y, x
    });
  });
  const [a, b] = out.halves;
  out.same = together(a.y, b.y); out.sameSide = together(a.x, b.x); out.apart = Math.abs(late(b.beat, a.beat, WALK.steps));
  /* It stops dead, at eight moments of a stride: the worst of them. */
  out.rings = 0;
  for (let m = 0; m < 8; m++) {
    const stop = Math.round(4 / DT + m / 8 * stride), rows = go(make(), names, stop + 240, (i) => ({ figure: path1[Math.min(i, stop)] }));
    names.forEach((_, k) => {
      const was = most(rows.slice(stop - Math.round(stride), stop).map((row) => far(row[k]))); let last = 0;
      rows.slice(stop).forEach((row, i) => { if (far(row[k]) > .05 * was) last = i; });
      out.rings = Math.max(out.rings, last * DT);
    });
  }
  return out;
}

/* A hand lies on the middle of one half, takes it down by three tenths of its half height, stays half a second and lets go. */
function pushed(make, names, which) {
  const one = make(), half = one.halves.find((s) => s.name === names[which]);
  let hand = null; const way = half.size[1] * .3, free = 45;
  const rows = go(one, names, 420, (i) => {
    if (i === 10) hand = one.press({ at: half.at });
    if (i >= 10 && i < free) hand.to([0, way * Math.min(1, (i - 10) / 8), 0]);
    if (i === free) hand.free();
    return {};
  });
  const mine = rows.map((r) => r[which]), its = rows.map((r) => r[1 - which]), held = mine[free - 1], long = far(held) || 1, after = mine.slice(free);
  let last = 0; after.forEach((v, i) => { if (far(v) > .05 * long) last = i; });
  const back = after.map(([x, y]) => -(x * held[0] + y * held[1]) / long);          // beyond its rest, on the other side
  return { mine: most(mine.slice(0, free).map(far)), its: most(its.slice(0, free).map(far)), settles: last * DT, over: Math.max(0, ...back) / long, rest: most(rows.slice(-10).flatMap((r) => r.map(far))) };
}

/* A voice, and a laugh, as the stage plays them. */
function plays(make, names, what) {
  const one = make({ calm: false }), { mind } = one;
  go(one, names, 60); if (what === 'laugh') { mind.mood('happy'); mind.play('laugh'); } else mind.state('talking');
  const rows = go(one, names, what === 'laugh' ? 150 : 480, (i) => { if (what === 'talk') mind.level(i % 170 > 140 ? 0 : .12 + .1 * Math.sin(i * .42) ** 2); return {}; });
  const [a, b] = names.map((_, k) => rows.map((r) => r[k][1]));
  return { same: together(a, b), goes: [span(a), span(b)] };
}

/* The one step to the side that the stage does have: the event `step` (events.js), 1.1 s, there and back. */
function stepped(make, names, kit) {
  const event = kit.S.eventsOf(); event.start('step');
  const rows = go(make(), names, 240, () => ({ push: event.step(DT) })), ways = names.map((_, k) => rows.map((r) => r[k])), ends = Math.round(1.1 / DT);
  return {
    same: together(ways[0].map((v) => v[1]), ways[1].map((v) => v[1])), goes: ways.map((w) => most(w.map(far))),
    still: ways.map((w) => { let last = 0; w.forEach((v, i) => { if (far(v) > .05 * most(w.map(far))) last = i; }); return Math.max(0, last - ends) * DT; })
  };
}

function costOf(make) {
  const { soft, head } = make(), still = [0, 0, 0, 0], run = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { soft.step(DT, still, still, 0, false, [0, 0], { figure: walkAt(i * DT, head.h) }); soft.draw(); } return (performance.now() - t) / n; };
  run(200); return run(400);
}

function measured(kit, file) {
  const make = (more) => kit.figure(file, more), one = make(), names = [1, 2].map((n) => one.halves.find((s) => s.half === n).name), h = one.head.h;
  const pct = (v) => 100 * v / h, W = walk(make, names, h), P = [0, 1].map((k) => pushed(make, names, k)), L = plays(make, names, 'laugh'), T = plays(make, names, 'talk'), E = stepped(make, names, kit);
  const both = (f) => W.halves.map(f);
  return [
    ['Walk: up and down in a step, % of the head', both((v) => pct(v.up)), 1], ['Walk: sideways in a stride, % of the head', both((v) => pct(v.side)), 1],
    ['Walk: sideways as a share of up and down', both((v) => v.side / v.up), 2], ['Walk: behind the trunk, ms', both((v) => v.late), 0],
    ['Walk: how far it goes, trunk = 1', both((v) => v.over), 2], ['Walk: last steps against first, 1 = no build-up', both((v) => v.builds), 2],
    ['Walk: strays from its path of a stride ago, 0 = the same', both((v) => v.strays), 2], ['Walk: two halves in step, up and down', [W.same], 2],
    ['Walk: two halves in step, sideways', [W.sameSide], 2], ['Walk: one half behind the other, ms', [W.apart], 0], ['Walk: still after a dead stop, s', [W.rings], 2],
    ['One step to the side: in step, up and down', [E.same], 2], ['One step to the side: each goes, % of the head', E.goes.map(pct), 1], ['One step to the side: still after, s', E.still, 2],
    ['Push on one half: that one goes, % of the head', P.map((p) => pct(p.mine)), 1], ['Push on one half: the other goes, share of that', P.map((p) => p.its / p.mine), 2],
    ['Let go: still after, s', P.map((p) => p.settles), 2], ['Let go: past its rest, share of the push', P.map((p) => p.over), 2], ['Let go: away from rest 6 s later, dots', P.map((p) => p.rest), 2],
    ['Laugh: in step', [L.same], 2], ['Laugh: each goes, % of the head', L.goes.map(pct), 1], ['Talk: in step', [T.same], 2], ['Talk: each goes, % of the head', T.goes.map(pct), 1],
    ['Cost on this machine, ms a picture', [costOf(make)], 2]
  ];
}

const columns = [];
files.forEach((name) => {
  const file = JSON.parse(fs.readFileSync(name, 'utf8'));
  kits.forEach(([who, kit]) => columns.push({ name: path.basename(name, '.json') + (kits.length > 1 ? ', ' + who : ''), rows: measured(kit, file) }));
});
if (json) console.log(JSON.stringify(columns.map(({ name, rows }) => ({ name, rows: Object.fromEntries(rows.map(([k, v]) => [k, v])) })), null, 1));
else {
  const line = (cells) => '| ' + cells.join(' | ') + ' |', say = (v, n) => v.map((x) => x.toFixed(n).replace(/^-(0(\.0+)?)$/, '$1')).join(' / ');
  console.log([line([''].concat(columns.map((c) => c.name))), line(['---'].concat(columns.map(() => '---'))), ...columns[0].rows.map(([label, , n], i) => line([label].concat(columns.map((c) => say(c.rows[i][1], n)))))].join('\n'));
}
