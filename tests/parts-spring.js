/* Checks of the springs of the stage: the solver, what drives it, the shapes it moves. All but the last two need no drawing.
   tests/runtime.html runs them after tests/parts-strips.js, with the same env. */
window.partsSpring = async function (env) {
  'use strict';
  const { check, load } = env, w = await load('<div id="host"></div>', { parts: ['stage'], css: ['stage'] }), S = w.UIComponents.stage.sums, { springOf, chainOf, SPRINGS, MATERIALS, swingOf, softsOf, cleanSpring } = S;
  const kinds = Object.keys(SPRINGS), bad = (f) => kinds.filter((k) => !f(SPRINGS[k], k)), top = (l) => Math.max(...l.map(Math.abs));
  /* What holds it goes 40 to the right in a third of a second and stops. */
  const go = (t) => { const k = Math.min(1, Math.max(0, (t - .2) / .35)); return 40 * k * k * (3 - 2 * k); };
  const run = (K, rate, secs = 3) => { const s = springOf(K), out = []; for (let i = 0; i <= secs * rate; i++) out.push(s.step(i ? 1 / rate : 0, [go(i / rate), 0])[0]); return Object.assign(out, { s }); };
  check('springs: behind at the start, too far at the stop', bad((K) => { const o = run(K, 60); return Math.min(...o) < -1 && o.indexOf(Math.min(...o)) < 34 && Math.max(...o.slice(o.indexOf(Math.min(...o)))) > top(o) * .1; }), []);
  check('springs: a second after the stop a twentieth is left at most', bad((K) => { const o = run(K, 60); return top(o.slice(Math.round(1.6 * 60))) < top(o) * .06; }), []);
  check('springs: they fall asleep and then give nothing', bad((K) => { const o = run(K, 60, 6); return o.s.rests && o[o.length - 1] === 0; }), []);
  check('springs: the same at 30, 60 and 120 pictures a second', bad((K) => { const a = run(K, 30), b = run(K, 60), c = run(K, 120), m = top(c); return a.every((v, i) => Math.abs(v - c[i * 4]) < m * .12) && b.every((v, i) => Math.abs(v - c[i * 2]) < m * .04); }), []);
  check('springs: nothing makes them blow up', bad((K) => { const s = springOf(K); let r = 7, m = 0; for (let i = 0; i < 4000; i++) { r = (r * 16807) % 2147483647; const o = s.step([.004, .016, .1, .39, 2, 0, NaN][r % 7], [i % 97 ? (r % 400) - 200 : NaN, r % 90]); m = Math.max(m, Math.abs(o[0]), Math.abs(o[1])); } return m < 900; }), []);
  const drop = (heavy) => { const s = springOf({ hz: 2, damp: .02, heavy, over: 10 }), y = []; for (let i = 0; i < 240; i++) y.push(s.step(i ? 1 / 120 : 0, [0, i < 6 ? i * 4 : 24])[1]); return y; }, time = (y, f) => y.slice(10).filter(f).length;
  check('springs: a heavy one is longer above its rest than below', [time(drop(.4), (v) => v < -.05) > time(drop(.4), (v) => v > .05) * 1.1, Math.abs(time(drop(0), (v) => v < -.05) / time(drop(0), (v) => v > .05) - 1) < .15], [true, true]);
  const chain = chainOf({ hz: 2, damp: .3 }), first = [], second = []; for (let i = 0; i < 200; i++) { const [a, b] = chain.step(i ? 1 / 60 : 0, [go(i / 60), 0]); first.push(a[0]); second.push(b[0]); }
  check('springs: the second is later than the first', second.findIndex((v) => Math.abs(v) === top(second)) > first.findIndex((v) => Math.abs(v) === top(first)), true);

  const face = { head: { x: 500, y: 400, w: 300, h: 400, turn: 0 }, neck: [500, 640] }, size = [1000, 1000], hung = [], swing = swingOf({ at: [380, 300], tip: [340, 800], spring: cleanSpring('pigtail') }, face, size); for (let i = 0; i < 200; i++) hung.push(swing.step(i ? 1 / 60 : 0, [go(i / 60), 0, 0, 0], [0, 0, 0, 0]));
  check('springs: a pigtail keeps to its most and comes to rest', [hung.every((o) => Math.abs(o[0]) <= SPRINGS.pigtail.far && Math.abs(o[2]) <= SPRINGS.pigtail.far), top(hung.slice(150).flat()) < .01, hung[25][0] > 0], [true, true, true]);
  const region = (more) => Object.assign(cleanSpring('chest'), { at: [400, 850], size: [90, 80], turn: 0, hold: [400, 770], beat: 0, mask: '' }, more), soft = softsOf([region(), region({ at: [600, 850], hold: [600, 770], beat: 1 })], face, size); soft.load({});
  const shift = (s, x, y) => { const i = (Math.floor(y / 1000 * 128) * 128 + Math.floor(x / 1000 * 128)) * 2; return [s.map.data[i], s.map.data[i + 1]]; }, two = [], still = []; let low = 0, high = 0, wide = 0; for (let i = 0; i < 60; i++) { const o = soft.step(i ? 1 / 60 : 0, [0, 0, 0, 0], [0, go(i / 60) * .4, 0, 0], 0, false); soft.draw(); two.push(o.map((q) => q[0][1] + q[1][1])); still.push(...shift(soft, 400, 760), ...shift(soft, 400, 940), ...shift(soft, 500, 640), ...shift(soft, 295, 850)); if (i === 24) { low = shift(soft, 400, 880)[1]; high = shift(soft, 400, 800)[1]; wide = [shift(soft, 360, 870)[0], shift(soft, 440, 870)[0]]; } }
  check('springs: nothing moves where it is held, at its edge, or beside it', top(still) < .25, true);
  check('springs: the free side goes further than the held one', Math.abs(low) > Math.abs(high) * 1.3, true);
  check('springs: longer is narrower', low > 0 ? wide[0] > wide[1] : wide[0] < wide[1], true);
  check('springs: two of a pair go together, but not as one', [top(two.map((o) => o[0])) > 1, two.some((o) => Math.abs(o[0] - o[1]) > .05), top(two.map((o) => o[0] - o[1])) < 3], [true, true, true]);
  const cut = softsOf([region({ at: [400, 960], hold: [400, 860] })], face, size), whole = softsOf([region()], face, size); cut.load({}); whole.load({}); check('springs: a region that runs out of the picture still moves, though its rim is held', cut.items[0].most > whole.items[0].most * .4, true);
  const N = 30, cells = (f) => Array.from({ length: N * N }, (_, i) => f(i % N, Math.floor(i / N))), wall = (x, y) => x >= 20 && y > 8, W = S.weightsOf(N, N, cells((x, y) => (Math.hypot(x - 15, y - 15) < 13 && !wall(x, y) ? 1 : 0)), cells((x, y) => (Math.hypot(x - 14, y - 15) < 3 ? 1 : 0)), cells(() => 0)); let jump = 0; for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) jump = Math.max(jump, Math.abs(W[y * N + x] - W[y * N + x - 1]));
  check('springs: weights are whole on the handle, nothing on what is held, never beyond, and without a step', [W[15 * N + 14], W[15 * N + 22], Math.min(...W) >= 0 && Math.max(...W) <= 1, jump < .4], [1, 0, true, true]);
  check('springs: with less motion nothing moves', soft.step(1 / 60, [40, 0, 0, 0], [0, 30, 0, 0], 1, true).flat(2), [0, 0, 0, 0, 0, 0, 0, 0]);
  const most = (material) => { const s = softsOf([region({ material })], face, size); let m = 0; for (let i = 0; i < 90; i++) m = Math.max(m, ...s.step(i ? 1 / 60 : 0, [0, 0, 0, 0], [0, go(i / 60) * .4, 0, 0], 0, false).flat(2).map(Math.abs)); return m; }, by = Object.keys(MATERIALS).map((k) => [k, most(k)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  check('springs: free moves most, a jacket least', [by[0], by[by.length - 1]], ['free', 'jacket']);

  const c = w.document.createElement('canvas'); c.width = c.height = 100; const image = c.toDataURL(), rig = (more) => ({ format: 'forge-rig', version: 1, size: [100, 100], images: { p: image }, parts: [{ id: 'f', art: { image: 'p', at: [0, 0, 100, 100], face: Object.assign({ head: { x: 50, y: 40, w: 40, h: 50 } }, more) } }] }), of = (got) => got.rig.parts[0].arts.rest.face;
  const got = w.UIComponents.stage.check(rig({ soft: [{ kind: 'chest', at: [40, 80], size: [10, 10], weight: 99, lively: -3 }, { kind: 'jelly', at: [1, 1], size: [9, 9] }, { kind: 'hair' }], bones: [{ at: [20, 20], tip: [10, 60], how: 'hangs', spring: 'pigtail' }, { at: [20, 20], tip: [10, 60], how: 'hangs', spring: 'rubber' }] })), f = of(got);
  check('springs: a file names a kind; what is wrong is brought back or left out', [f.soft.length, f.soft[0].weight, f.soft[0].lively, f.bones.map((b) => (b.spring ? b.spring.kind : null)), got.notes.length > 0], [1, 10, 0, ['pigtail', null], true]);
  check('springs: an old file has none', of(w.UIComponents.stage.check(rig({}))).soft, []);
  env.done();
};
