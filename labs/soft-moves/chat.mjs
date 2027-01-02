/* How a character on the flat stage moves at the size of a chat, in numbers. No browser, no picture. README.md beside this file says what each number means.

     node chat.mjs                   all motions, at 168 and 360 px, for the figures in tests/run/figures
     node chat.mjs --only idle,laugh             idle breath talk turn nod laugh mood poke press drag rate pause long fold cost
     node chat.mjs --figure my-character.json    a character file with a pair in `soft`
     node chat.mjs --sides 120,240 --set '{"lively":1.7}' --json

     node chat.mjs --scale 0.6                   the same character with a chest .6 times as large

   --worse: engines made worse on purpose, each against the limits of --check; exit code 1 when one passes. --tries "half as quick" only these.
   --check: exit code 1 when a chest as drawn goes too little or too much at 168 px, does not come to rest as drawn or folds.
   --set is laid over the settings of both halves before the file is read. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url'; import { ROOT } from '../../tests/run/kit.mjs';

const args = process.argv.slice(2), take = (n, or = '') => { const i = args.indexOf('--' + n); return i < 0 ? or : args.splice(i, 2)[1]; };
const json = args.includes('--json'), checks = args.includes('--check'), worse = args.includes('--worse'), root = path.resolve(take('root', ROOT)), sides = take('sides', '168,360').split(',').map(Number), set = JSON.parse(take('set', '{}')), scale = Number(take('scale', '1'));
const wanted = take('only'), only = wanted ? wanted.split(',') : checks ? ['idle', 'talk', 'turn', 'laugh', 'poke', 'press', 'pause', 'fold'] : null, given = take('figure'), tries = take('tries'), dir = path.join(root, 'tests/run/figures');
const { kitOf } = await import(pathToFileURL(path.join(root, 'tests/run/kit.mjs')).href), kit = kitOf({ root });
const files = given ? [path.resolve(given)] : fs.readdirSync(dir).sort().map((f) => path.join(dir, f));

/* --scale 1.5: the same character with a chest so many times as large, grown from the middle of its upper edge; the head stays. What
   would reach past the picture gets a larger one, of the same scale on the screen: the edge of a picture is held still, and would hold the chest too. */
const grown = (file) => { if (scale === 1) return file; const walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o.soft)) { const l = o.soft.filter((s) => s.body); if (l.length) { const x = l.reduce((a, s) => a + s.at[0], 0) / l.length, y = Math.min(...l.map((s) => s.at[1] - s.size[1])); l.forEach((s) => [s, s.other].filter(Boolean).forEach((q) => { q.at = [x + (q.at[0] - x) * scale, y + (q.at[1] - y) * scale]; q.size = q.size.map((v) => v * scale); })); } } Object.values(o).forEach(walk); }; walk(file.parts);
  let most = 0; const ends = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o.soft)) o.soft.filter((s) => s.body).forEach((s) => [s, s.other].filter(Boolean).forEach((q) => { const r = Math.max(...q.size); most = Math.max(most, q.at[0] + r * 1.35, q.at[1] + r * 1.35); })); Object.values(o).forEach(ends); }; ends(file.parts);
  const was = file.size[0], now = Math.ceil(most); if (now > was) { file.drawn = was; file.size = [now, now]; file.parts.forEach((p) => { if (p.art && p.art.at) p.art.at = [0, 0, now, now]; }); } return file; };

const WORSE = { 'half as lively again': { lively: 1.5 }, 'hardly lively': { lively: .6 }, 'twice as damped': { damp: .6 }, 'hardly damped': { damp: .1 }, 'half as quick': { hz: 1.4 }, 'far too quick': { hz: 4.6 } };

const DT = 1 / 60, span = (l) => l.reduce((a, b) => Math.max(a, b), -Infinity) - l.reduce((a, b) => Math.min(a, b), Infinity), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const middle = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1], r1 = (v, n = 1) => (Number.isFinite(v) ? +v.toFixed(n) : null);
const alike = (a, b) => { const A = mean(a), B = mean(b), s = (f) => a.reduce((t, _, i) => t + f(a[i] - A, b[i] - B), 0); return s((x, y) => x * y) / Math.sqrt(s((x) => x * x) * s((_, y) => y * y) || 1); };
const soften = (file, more) => { const f = JSON.parse(JSON.stringify(file)), walk = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o.soft)) o.soft.forEach((s) => { if (s.body || s.pair) Object.assign(s, more, more.inputs ? { inputs: Object.assign({}, s.inputs, more.inputs) } : {}); }); Object.values(o).forEach(walk); }; walk(f.parts); return f; };

/* One character, and its two halves in pixels of the screen. */
function open(file, side, more = {}, calm = false) {
  const k = side / (file.drawn || file.size[0]), one = kit.figure(soften(soften(file, set), more), { side: Math.round(k * file.size[0]), calm }), names = [1, 2].map((n) => one.halves.find((s) => s.half === n).name);
  const at = () => names.map((n) => one.at(n).map((v) => v * k));
  return { one, k, names, mind: one.mind, half: names.map((n) => one.halves.find((s) => s.name === n)), at, head: one.head.h * k, go: (seconds, each, dt = DT) => Array.from({ length: Math.round(seconds / dt) }, (_, i) => { if (each) each(i * dt, i); one.step(dt); return at(); }) };
}
const reach = (rows, h) => Math.hypot(span(rows.map((r) => r[h][0])), span(rows.map((r) => r[h][1])));
const pieces = (rows, n) => Array.from({ length: Math.floor(rows.length / n) }, (_, i) => rows.slice(i * n, (i + 1) * n));
/* seen: of all seconds, how many in which it goes a pixel or more. still: the longest stretch within half a pixel, s. */
function seen(rows) {
  let still = 0; [0, 1].forEach((h) => { let from = 0, lo = [9e9, 9e9], hi = [-9e9, -9e9]; rows.forEach((r, i) => { [0, 1].forEach((c) => { lo[c] = Math.min(lo[c], r[h][c]); hi[c] = Math.max(hi[c], r[h][c]); }); if (Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) > .5) { from = i; lo = r[h].slice(); hi = r[h].slice(); } still = Math.max(still, (i - from) * DT); }); });
  return { seen: [0, 1].map((h) => r1(mean(pieces(rows, 60).map((p) => (reach(p, h) >= 1 ? 1 : 0))), 2)), still: r1(still) };
}
const both = (rows, c, more) => ({
  px: [0, 1].map((h) => r1(reach(rows, h), 2)), usual5s: [0, 1].map((h) => r1(middle(pieces(rows, 300).map((p) => reach(p, h))), 2)), ofHead: [0, 1].map((h) => r1(100 * reach(rows, h) / c.head)),
  sideways: [0, 1].map((h) => r1(span(rows.map((r) => r[h][0])) / (span(rows.map((r) => r[h][1])) || 1), 2)),
  apartPx: r1(span(rows.map((r) => r[0][1] - r[1][1])), 2), alike: r1(alike(rows.map((r) => r[0][1]), rows.map((r) => r[1][1])), 2), ...seen(rows), ...more
});
const voice = (mind) => (t, i) => mind.level(i % 170 > 140 ? 0 : .12 + .1 * Math.sin(i * .42) ** 2);
const settles = (rows, ends, h) => { const most = Math.max(...rows.map((r) => Math.hypot(...r[h]))); let last = 0; rows.forEach((r, i) => { if (Math.hypot(...r[h]) > Math.max(.05 * most, .1)) last = i; }); return r1(Math.max(0, last * DT - ends), 2); };
const swing = (rows, from, h) => { const held = rows[from][h], long = Math.hypot(...held) || 1; return r1(Math.max(0, ...rows.slice(from).map((r) => -(r[h][0] * held[0] + r[h][1] * held[1]) / long)) / long, 2); };
/* A finger as the stage lays it on (HAND in hand.js). way: where it goes meanwhile, in pixels. */
function finger(file, side, { down = .13, way = null, at = [0, 0], on = 0, after = 2.5 } = {}) {
  const c = open(file, side, {}, true); c.go(.5); const s = c.half[on], hand = c.one.press({ at: [s.at[0] + at[0] * s.size[0], s.at[1] + at[1] * s.size[1]], share: .42, takes: .85 }), most = hand.most, [x, y] = hand.from, away = [-x, .35 - y], long = Math.hypot(...away) || 1, far = Math.min(Math.max(.42 * most, 8 / c.k), .8 * most), ease = (u) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };
  let free = false; const rows = c.go(down + after, (t) => { if (t >= down) { if (!free) hand.free(); free = true; return; } const k = ease((t + DT) / .09), by = way ? way.map((v) => v / c.k * ease(t / down)) : [0, 0]; hand.to([0, 1].map((n) => by[n] + away[n] / long * far * k).concat(-.8 * most * k)); });
  const end = Math.max(0, Math.round(down / DT) - 1), m = (h) => Math.max(...rows.map((r) => Math.hypot(...r[h])));
  return { px: [r1(m(on), 2), r1(m(1 - on), 2)], otherShare: r1(m(1 - on) / m(on), 2), firstPxAfter: r1(rows.findIndex((r) => Math.hypot(...r[on]) >= 1) * DT, 2), settles: settles(rows, down, on), past: swing(rows, end, on), leftPx: r1(Math.max(...rows.slice(-6).map((r) => Math.hypot(...r[on]))), 3) };
}
/* The map of shifts of one part: does it fold, and how much larger or smaller is what is seen of it. */
function mapOf(c) {
  let fold = 9, area = 0, n = 0; const [W, H] = c.one.rig.size;
  c.half.forEach((s, h) => {
    const g = 24, e = 2, X = s.size[0], Y = s.size[1]; let a = 0, m = 0;
    for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
      const u = (i + .5) / g * 2.4 - 1.2, v = (j + .5) / g * 2.4 - 1.2, p = [s.at[0] + u * X, s.at[1] + v * Y]; if (p[0] < 4 || p[1] < 4 || p[0] > W - 4 || p[1] > H - 4) continue;
      const R = (q) => c.one.read(s.name, q), [l, r, t, b] = [R([p[0] - e, p[1]]), R([p[0] + e, p[1]]), R([p[0], p[1] - e]), R([p[0], p[1] + e])];
      const det = (1 - (r[0] - l[0]) / 2 / e) * (1 - (b[1] - t[1]) / 2 / e) - (r[1] - l[1]) / 2 / e * (b[0] - t[0]) / 2 / e; fold = Math.min(fold, det); if (u * u + v * v < 1) { a += det; m++; }
    }
    if (m) { area = Math.max(area, Math.abs(a / m - 1)); n++; }
  });
  return [fold, area];
}
const TURN = { length: 2000, tracks: { 'head.turn': [[0, 0], [450, -.85], [1000, -.85], [1500, .85], [2000, 0]] } }, NOD = { length: 900, tracks: { 'head.nod': [[0, 0], [220, .7], [520, -.15], [900, 0]] } };
const NONE = { talk: 0, turn: 0, nod: 0, mood: 0, idle: 0, breath: 0 };
const quietly = (c, clip, seconds, k) => { c.mind.play(clip); return both(c.go(seconds), c, k); };
const laughs = (file, side, dt = DT) => { const c = open(file, side); c.go(1); c.mind.mood('happy'); c.mind.play('laugh'); return [c, c.go(2.5, null, dt)]; };

const MOTIONS = {
  idle: (f, s) => { const c = open(f, s); c.go(1); return both(c.go(60), c); },
  breath: (f, s) => { const c = open(f, s, { inputs: { ...NONE, breath: 1, laugh: 0 } }); c.go(1); return both(c.go(30), c); },
  talk: (f, s) => { const c = open(f, s); c.go(1); c.mind.state('talking'); return both(c.go(60, voice(c.mind)), c); },
  turn: (f, s) => { const c = open(f, s, { inputs: { ...NONE, turn: 1 } }); c.go(1); return quietly(c, TURN, 2.6); },
  nod: (f, s) => { const c = open(f, s, { inputs: { ...NONE, nod: 1 } }); c.go(1); return quietly(c, NOD, 1.6); },
  laugh: (f, s) => { const [c, rows] = laughs(f, s); return both(rows, c); },
  mood: (f, s) => { const c = open(f, s, { inputs: { ...NONE, mood: 1 } }); c.go(1); c.mind.mood('surprised'); return both(c.go(1.5), c); },
  poke: (f, s) => finger(f, s), behind: (f, s) => finger(f, s, { on: 1 }), press: (f, s) => finger(f, s, { down: 1.5, at: [0, -.5] }), drag: (f, s) => finger(f, s, { down: .6, way: [0, -25 * s / 168] }),
  /* The same laugh, drawn at other rates: how far its course is from the one at 60 a second, at the same moments. */
  rate: (f, s) => { const at = (rows, dt, t) => rows[Math.min(rows.length - 1, Math.max(0, Math.round(t / dt) - 1))], base = laughs(f, s, 1 / 60)[1]; return Object.fromEntries([['at30', 1 / 30], ['at20', 1 / 20], ['at120', 1 / 120]].map(([k, dt]) => { const rows = laughs(f, s, dt)[1]; return [k, r1(reach(rows, 0) / reach(base, 0), 2)]; })); },
  /* The page was away for so many seconds while the character talked. */
  pause: (f, s) => Object.fromEntries([.25, 1, 5, 60].map((gap) => { const c = open(f, s); c.go(1); c.mind.state('talking'); c.go(2, voice(c.mind)); const was = c.at()[0]; c.one.step(gap); const rows = [c.at()].concat(c.go(1, voice(c.mind))); return [gap + 's', r1(Math.max(...rows.map((r) => Math.hypot(r[0][0] - was[0], r[0][1] - was[1]))), 2)]; })),
  /* Ten minutes, half of them talking: does it build up, fade or repeat. */
  long: (f, s) => { const c = open(f, s), ms = []; for (let m = 0; m < 10; m++) { c.mind.state(m % 2 ? 'talking' : 'idle'); const rows = c.go(60, m % 2 ? voice(c.mind) : null); ms.push([r1(reach(rows, 0), 2), rows]); } const y = (m) => ms[m][1].map((r) => r[0][1]), lag = (a, b) => { let best = -1; for (let d = -240; d <= 240; d += 6) { const u = a.slice(300, 3000), v = b.slice(300 + d, 3000 + d); best = Math.max(best, alike(u, v)); } return best; }; return { idleMinutes: [0, 2, 4, 6, 8].map((m) => ms[m][0]), talkMinutes: [1, 3, 5, 7, 9].map((m) => ms[m][0]), repeats: r1(Math.max(lag(y(1), y(5)), lag(y(3), y(9))), 2), drift: r1(Math.hypot(mean(ms[8][1].map((r) => r[0][0])) - mean(ms[0][1].map((r) => r[0][0])), mean(y(8)) - mean(y(0))), 2) }; },
  fold: (f, s) => { const run = (c, seconds, each) => { let fold = 9, area = 0; for (let i = 0; i < seconds * 60; i++) { if (each) each(i * DT, i); c.one.step(DT); if (i % 3) continue; const [a, b] = mapOf(c); fold = Math.min(fold, a); area = Math.max(area, b); } return { least: r1(fold, 2), areaPct: r1(100 * area) }; }; const l = open(f, s); l.go(1); l.mind.mood('happy'); l.mind.play('laugh'); const t = open(f, s); t.go(1); t.mind.state('talking'); const p = open(f, s, {}, true); p.go(.5); const h = p.half[0], hand = p.one.press({ at: h.at, share: .42, takes: .85 }); return { laugh: run(l, 2), talk: run(t, 8, voice(t.mind)), press: run(p, 1.5, (t1) => (t1 < .8 ? hand.to([0, .42 * hand.most * Math.min(1, t1 / .09), -.8 * hand.most * Math.min(1, t1 / .09)]) : hand.free())) }; },
  cost: (f, s) => { const c = open(f, s); c.mind.state('talking'); c.go(2, voice(c.mind)); const t = performance.now(); for (let i = 0; i < 300; i++) { c.mind.level(.15); c.one.step(DT); } return { msPerPicture: r1((performance.now() - t) / 300, 2) }; }
};
const out = worse ? [] : files.map((name) => { const file = grown(JSON.parse(fs.readFileSync(name, 'utf8'))); return { figure: path.basename(name, '.json'), sides: Object.fromEntries(sides.map((s) => [s, Object.fromEntries(Object.keys(MOTIONS).filter((k) => !only || only.includes(k)).map((k) => [k, MOTIONS[k](file, s)]))])) }; });
if (json) console.log(JSON.stringify(out, null, 1));
else out.forEach((o) => Object.entries(o.sides).forEach(([s, m]) => { console.log(`\n${o.figure}, ${s} px`); Object.entries(m).forEach(([k, v]) => console.log('  ' + k.padEnd(7) + Object.entries(v).map(([a, b]) => `${a} ${typeof b === 'object' && !Array.isArray(b) ? JSON.stringify(b) : Array.isArray(b) ? b.join('/') : b}`).join('  '))); }));

/* From, to, at 168 px: what one sees at a glance, and what would look like jelly. px: the whole way in the time; alike: how much the two halves do the same.
   No one has measured this on people at the size of a chat: the limits lie around what this engine does, close enough that one half as lively again or twice as damped fails (--worse). */
const LIMITS = {
  idle: { px: [2, 8], alike: [-1, .97] }, talk: { px: [3, 5.8], alike: [-1, .85] }, turn: { px: [.8, 5] }, laugh: { px: [5.3, 8.3] },
  poke: { px: [2.5, 11], settles: [.12, .7], past: [.13, .5], leftPx: [0, .02] }, press: { leftPx: [0, .02] }, pause: { '60s': [0, 2.6] }, fold: { '*': [.05, 2] }
};
/* A larger chest may go further on the picture, up to the same share of its own size. It never has to do less than one as drawn. */
const fair = (n, [a, b]) => (n === 'px' || n === '60s' ? [a * Math.min(1, scale), b * scale] : [a, b]);
const faults = (name, k, v, as = {}) => Object.entries(LIMITS[k] || {}).flatMap(([n, by]) => {
  const got = n === '*' ? Object.values(v).map((q) => q.least) : [v[n]].flat().slice(0, k === 'poke' ? 1 : 2), [a, b] = fair(n, by);
  return got.every((q) => q >= a && q <= b) ? [] : [`${name} ${k} ${n} ${got.join('/')}, from ${r1(a)} to ${r1(b)}`];
}).concat(as[k] && v.px.some((q, h) => q < as[k].px[h] * .98) ? [`${name} ${k} ${v.px.join('/')} px, less than with a chest as drawn: ${as[k].px.join('/')}`] : []);
if (checks) out.forEach((o) => {
  const m = o.sides['168'] || {}, as = scale > 1 && m.laugh ? { laugh: MOTIONS.laugh(JSON.parse(fs.readFileSync(path.join(given ? path.dirname(files[0]) : dir, o.figure + '.json'), 'utf8')), 168) } : {};
  Object.entries(m).flatMap(([k, v]) => faults(o.figure, k, v, as)).forEach((text) => { process.exitCode = 1; console.log('NOT: ' + text); });
});
/* Engines made worse on purpose: each has to fail somewhere, or the limits are worth nothing. */
if (worse) Object.entries(WORSE).filter(([name]) => !tries || tries.split(',').includes(name)).forEach(([name, more]) => {
  const found = files.flatMap((f) => { const file = soften(grown(JSON.parse(fs.readFileSync(f, 'utf8'))), more); return ['laugh', 'poke'].flatMap((k) => faults(path.basename(f, '.json'), k, MOTIONS[k](file, 168))); });
  console.log(`${found.length ? 'fails ' : 'PASSES'}  ${name.padEnd(24)} ${found.length ? `${found.length} times, such as ${found[0]}` : ''}`); if (!found.length) process.exitCode = 1;
});
