/* The character of tests/parts-alive.js without a browser: the same figure of plain shapes drawn in numbers, taken apart by the maker as it is, and moved as the
   stage moves it at 168 px. What those checks look for in the picture is read here from the map of shifts, so a fault of them shows before a browser is at hand.

     node tests/run/alive.mjs                       what they look for, in numbers
     node tests/run/alive.mjs --check               exit code 1 when one is outside what tests/parts-alive.js asks for, or the halves go unlike each other under
                                                    one body (tests/parts-chest.js), or a laugh is nearly as small as talking with other chances
     node tests/run/alive.mjs --course              a laugh from picture to picture: each half, across and down, in pixels
     node tests/run/alive.mjs --root ../another     another checkout of the kit
     node tests/run/alive.mjs --seeds 20            as many characters, each with chances of its own, and not only the one of the checks */
import path from 'node:path';
import { kitOf, ROOT } from './kit.mjs';

const args = process.argv.slice(2), take = (n, or) => { const i = args.indexOf('--' + n); return i < 0 ? or : args[i + 1]; };
const kit = kitOf({ root: path.resolve(take('root', ROOT)) }), { S, UI } = kit, M = kit.maker();
const N = 551, SIDE = 168, MAP = 128, head = { x: 285, y: 120, w: 130, h: 165, turn: 0 }, pair = [{ at: [190, 410], size: [124, 103] }, { at: [391, 412], size: [73, 96] }];

/* ---- The figure, drawn in numbers ---- */
const colour = (c) => (c.length === 4 ? [...c.slice(1)].map((v) => parseInt(v + v, 16)) : [1, 3, 5].map((n) => parseInt(c.slice(n, n + 2), 16)));
const curve = (a, c, b) => Array.from({ length: 40 }, (_, i) => { const t = (i + 1) / 40, s = 1 - t; return [0, 1].map((n) => a[n] * s * s + 2 * c[n] * s * t + b[n] * t * t); });
const inside = (l, x, y) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < (l[j][0] - l[i][0]) * (y - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) on = !on; return on; };
function figure() {
  const sum = new Float32Array(N * N * 3), fine = 3;
  const oval = (x, y, a, b, f) => [(u, v) => ((u - x) / a) ** 2 + ((v - y) / b) ** 2 < 1, colour(f)], box = (x, y, w, h, f) => [(u, v) => u >= x && u < x + w && v >= y && v < y + h, colour(f)];
  const body = [[62, N], ...curve([62, N], [48, 259], [246, 239]), [324, 239], ...curve([324, 239], [492, 259], [478, N])], worn = [[0, N], [0, 280], [214, 283], ...curve([214, 283], [285, 400], [356, 283]), [N, 280], [N, N]];
  const shapes = [box(0, 0, N, N, '#dfe6ea'), oval(285, 112, 86, 102, '#5b3a26'), box(259, 170, 52, 99, '#d8a284'), [(x, y) => inside(body, x, y), colour('#d8a284')], oval(285, 120, 65, 82, '#dcab8e'),
    ...[259, 311].flatMap((x) => [oval(x, 116, 14, 8, '#fff'), oval(x, 116, 7, 7, '#333')]), oval(285, 165, 20, 4, '#a8524a'), [(x, y) => inside(body, x, y) && inside(worn, x, y), colour('#2f5fae')], ...pair.map(({ at }, n) => oval(...at, 12, 12, n ? '#0f0' : '#f00'))];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < fine * fine; k++) { const u = x + (k % fine + .5) / fine, v = y + (Math.floor(k / fine) + .5) / fine; let c; for (let n = shapes.length - 1; !c; n--) if (shapes[n][0](u, v)) c = shapes[n][1]; for (let n = 0; n < 3; n++) sum[(y * N + x) * 3 + n] += c[n] / fine / fine; }
  return { w: N, h: N, d: Uint8ClampedArray.from({ length: N * N * 4 }, (_, i) => (i % 4 > 2 ? 255 : sum[(i >> 2) * 3 + i % 4])) };
}
/* A mask at the size of the map: each place the mean of what lies there. */
const small = (w, h, at) => { const k = [w / MAP, h / MAP], n = 4; return { width: MAP, height: MAP, data: Float32Array.from({ length: MAP * MAP }, (_, i) => { let s = 0; for (let q = 0; q < n * n; q++) s += at(Math.floor((i % MAP + (q % n + .5) / n) * k[0]), Math.floor((Math.floor(i / MAP) + (Math.floor(q / n) + .5) / n) * k[1])); return s / n / n; }) }; };
const p = figure(), alpha = Float32Array.from({ length: N * N }, (_, i) => (Math.hypot(p.d[i * 4] - 223, p.d[i * 4 + 1] - 230, p.d[i * 4 + 2] - 234) > 14 ? 1 : 0)), got = M.bustOf(p, alpha, { head, neck: [285, 219] }, pair);
const sheets = { 'top-mask': small(N, N, (x, y) => got.cover[y * N + x]) }, dot = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const images = Object.fromEntries(['picture', 'top-mask', ...got.parts.map((x) => x.name)].map((k) => [k, dot]));
const eye = (x) => ({ from: [x - 14, 116], to: [x + 14, 116], up: [x, 108], down: [x, 124], iris: [x, 116], brow: [x, 97] });
const file = (more) => ({ format: 'forge-rig', version: 1, name: 'Test', size: [N, N], shape: 'full', images, parts: [{ id: 'face', tags: ['head', 'body'], pivot: [N / 2, N], z: 0, moves: {}, art: { image: 'picture', at: [0, 0, N, N], face: { head, neck: [285, 219], eyes: [eye(259), eye(311)], mouth: { from: [265, 165], to: [305, 165], top: [285, 162], middle: [285, 165], bottom: [285, 169], chin: [285, 202] }, soft: got.soft.map((s) => (s.kind === 'bust' ? { ...s, ...more } : s)) } } },
  ...got.parts.map((x, n) => ({ id: x.name, tags: ['body'], pivot: [N / 2, N], z: .1 * (n + 1), moves: {}, art: { image: x.name, at: x.at, with: 'face', of: x.name } }))] });

/* ---- Moved as the stage moves it ---- */
const TALK = 'Good morning. I looked at the plan you sent me yesterday, and I think it works. We could start with the small room, then move on.', k = SIDE / N;
function opened(more, { seed = 7, side = SIDE } = {}) {
  const one = kit.figure(file(more), { side, calm: false, seed, sheets }), { mind } = one, spots = pair.map((q) => q.at);
  /* One drawing: the mind goes on in steps of a sixtieth of a second, the picture in one. */
  const step = (dt) => { let left = dt; for (; left > 1 / 60 + 1e-6; left -= 1 / 60) mind.step(1 / 60); one.step(dt, { thinks: left }); };
  /* Where the spot of each half is seen now: the map says for a place where what is seen there came from. */
  const seen = () => spots.map((s) => { let at = s; for (let i = 0; i < 12; i++) { const d = one.read('top', at); at = [s[0] + d[0], s[1] + d[1]]; } const by = one.trunk(s); return at.map((v, i) => (v + by[i]) * side / N); });
  const watch = (seconds, rate, each) => Array.from({ length: Math.round(seconds * rate) }, () => { step(1 / rate); return each ? each() : seen(); });
  watch(1.5, 10);
  return { one, mind, seen, watch, swings: () => one.soft.swings.map((q) => q.way[1]),
    talk() { const say = S.pacer({ behind: Infinity }); mind.state('talking'); mind.feed(say.add(TALK, 0, true)); mind.feed(say.end(0, false)); },
    laugh() { mind.mood('happy'); mind.play('laugh'); } };
}
const span = (l) => Math.max(...l) - Math.min(...l), way = (out, m) => Math.hypot(span(out.map((q) => q[m][0])), span(out.map((q) => q[m][1]))), apart = (out) => span(out.map((q) => q[0][1] - q[1][1]));
const alike = (l) => { const m = [0, 1].map((n) => l.reduce((t, q) => t + q[n], 0) / l.length), sum = (n, o) => l.reduce((t, q) => t + (q[n] - m[n]) * (q[o] - m[o]), 0); return sum(0, 1) / Math.sqrt(sum(0, 0) * sum(1, 1)); };
function measure(seed) {
  const o = { seed }, talks = opened({}, o); talks.talk(); const t = talks.watch(6, 20), glad = opened({}, o); glad.laugh(); const l = glad.watch(2, 30), calm = opened({}, o).watch(9, 20);
  const both = (more, start, s) => { const c = opened(more, o); c[start](); return alike(c.watch(s, 30, c.swings)); };
  const rests = opened({}, o), at = rests.seen()[1].map((v) => v / k);
  const went = calm.map((q) => q[1].map((v, i) => v / k - pair[1].at[i]));
  return { talk: [0, 1].map((m) => way(t, m)), apart: apart(t), laugh: [0, 1].map((m) => way(l, m)), idle: [0, 1].map((m) => way(calm, m)), laughToTalk: way(l, 0) / way(t, 0), front: { laugh: both({ front: 1 }, 'laugh', 2), talk: both({ front: 1 }, 'talk', 5) }, line: { talk: both({}, 'talk', 5) }, second: at, farIdle: Math.max(...went.map((v) => Math.hypot(...v))) };
}
/* Whatever moves the body moves both: a chest of two equal halves under one drive, how alike they go up and down, and which goes how far. */
function carried(front, hz = 1.875) {
  const halves = [[390, 500], [600, 500]].map((at) => ({ at, size: [106, 110] })), face = { head: { x: 500, y: 200, w: 200, h: 260 }, neck: [500, 340], eyes: [], gravity: [0, 1] };
  const soft = S.softsOf(S.cleanSofts([{ kind: 'bust', name: 'chest', pair: halves, ...(front ? { front } : {}) }], (v) => v, {}, () => {}), face, [1000, 1000]), out = []; soft.load({});
  for (let i = 0; i < 240; i++) { soft.step(1 / 60, [0, 0, 0, 0], [0, 14 * Math.sin(i / 60 * 2 * Math.PI * hz), 0, 0], 0, false, [0, 0], {}); if (i > 60) out.push(soft.swings.map((q) => q.way[1])); }
  return { alike: alike(out), goes: [0, 1].map((n) => span(out.map((q) => q[n]))) };
}
/* At rest, with nothing that moves it, a spot is where it was drawn. */
const still = () => { const c = opened({ inputs: Object.fromEntries(['talk', 'turn', 'nod', 'mood', 'idle', 'breath', 'rise', 'sway', 'tilt', 'push', 'laugh'].map((k) => [k, 0])) }); c.watch(2, 20); const by = c.one.trunk(pair[1].at); return Math.hypot(...c.seen()[1].map((v, i) => v / k - by[i] - pair[1].at[i])); };
const show = (o) => JSON.stringify(o, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v));
const round = (v) => +v.toFixed(3);
if (args.includes('--course')) { const c = opened({}); c.laugh(); c.watch(2.4, 30).forEach((q, i) => console.log((i / 30).toFixed(2), q.flat().map((v) => v.toFixed(1)).join('  '))); process.exit(); }
const seeds = Number(take('seeds', 0)), all = (seeds ? Array.from({ length: seeds }, (_, i) => i + 1) : [7]).map((s) => { const o = measure(s); console.log(show(o)); return o; });
if (args.includes('--check')) {
  const bad = [], check = (what, ok, got) => { if (!ok) bad.push(`${what}: ${JSON.stringify(got)}`); }, [o] = seeds ? [measure(7)] : all, [line, one, two] = [0, 1, 2].map((front) => carried(front)), off = still();
  check('while it talks each half is seen to move', o.talk.every((v) => v >= 2.2 && v < 7), o.talk.map(round)); check('the two never as one block', o.apart >= .6, round(o.apart));
  check('at rest now and then, and less', o.idle[0] >= .9 && o.idle[0] < o.talk[0], o.idle.map(round));
  /* The browser asks for 1.15 with the chances of one character; here it has to be clear with them, and true with others. */
  check('in a laugh clearly more', o.laughToTalk > 1.25, round(o.laughToTalk)); [1, 4, 9].forEach((s) => { const { laughToTalk: r } = measure(s); check(`... and with the chances of ${s}`, r > 1.15, round(r)); });
  check('one in front: in a laugh near each other and not as one', o.front.laugh > .5 && o.front.laugh < .9, round(o.front.laugh));
  check('one in front: speech moves both, and less as one than at a line', o.front.talk > .3 && o.front.talk < .85 && o.front.talk < o.line.talk, [o.front.talk, o.line.talk].map(round));
  check('a spot is near where it was drawn while it lives', Math.max(o.farIdle, Math.hypot(...o.second.map((v, i) => v - pair[1].at[i]))) < 16, [round(o.farIdle), ...o.second.map(round)]); check('... and there when nothing moves it', off < .5, round(off));
  check('one body moves both halves together', [line, one, two].every((q) => q.alike > .9), [line, one, two].map((q) => round(q.alike)));
  check('... and as much whichever lies in front', Math.abs(one.alike - two.alike) < .01 && one.goes[0] > one.goes[1] && two.goes[1] > two.goes[0], [one, two].map((q) => q.goes.map(round)));
  bad.forEach((text) => console.log('NOT: ' + text)); console.log(bad.length ? `${bad.length} not` : 'all as asked'); process.exitCode = bad.length ? 1 : 0;
}
