/* Springs of the stage: a mass that follows and settles. Runs in runtime.html and in tools' page like the other parts. */
window.partsSpring = async ({ check, tick, load, done }) => {
  const w = await load('<div id="s" style="width:200px"></div>', { parts: ['stage'] }), S = w.UIComponents.stage.sums, { springOf, SPRINGS, swingOf, softsOf } = S;
  /* A held thing goes 40 to the right in half a second and stops. */
  const go = (t) => { const k = Math.min(1, Math.max(0, (t - .2) / .5)); return 40 * k * k * (3 - 2 * k); };
  const run = (K, rate, secs = 3, path = go) => { const s = springOf(K.hz, K.damp), out = []; for (let i = 0; i <= secs * rate; i++) out.push(s.step(i ? 1 / rate : 0, [path(i / rate), 0])[0]); return Object.assign(out, { s }); };
  const kinds = Object.keys(SPRINGS), bad = (f) => kinds.filter((k) => !f(SPRINGS[k], k));
  check('spring: it stays behind when it starts, goes too far when it stops', bad((K) => { const o = run(K, 60); return Math.min(...o) < -1 && o.indexOf(Math.min(...o)) < 36 && Math.max(...o.slice(36)) > .2; }), []);
  check('spring: a second after the stop less than a twentieth of its swing is left', bad((K) => { const o = run(K, 60), most = Math.max(...o.map(Math.abs)); return o.slice(Math.round(1.75 * 60)).every((v) => Math.abs(v) < most * .06); }), []);
  check('spring: it falls asleep, and gives nothing more', bad((K) => { const o = run(K, 60, 6); return o.s.rests && o[o.length - 1] === 0; }), []);
  check('spring: the same at 30, 60 and 120 pictures a second', bad((K) => { const a = run(K, 30), b = run(K, 60), c = run(K, 120), most = Math.max(...c.map(Math.abs)); return a.every((v, i) => Math.abs(v - c[i * 4]) < most * .06 && Math.abs(b[i * 2] - c[i * 4]) < most * .03); }), []);
  check('spring: it never blows up, whatever comes', bad((K) => { const s = springOf(K.hz, K.damp); let r = 7, most = 0; for (let i = 0; i < 4000; i++) { r = (r * 16807) % 2147483647; const o = s.step([.004, .016, .1, .39, 2, 0, NaN][r % 7], [i % 97 === 0 ? NaN : (r % 400) - 200, r % 90]); most = Math.max(most, Math.abs(o[0]), Math.abs(o[1])); } return most < 900; }), []);
  const face = { head: { x: 500, y: 400, w: 300, h: 400, turn: 0 }, neck: [500, 640] }, size = [1000, 1000];
  const swing = swingOf({ at: [380, 300], tip: [340, 800], spring: { kind: 'pigtail', weight: 1, lively: 1, on: '' } }, face, size), hung = []; for (let i = 0; i < 200; i++) hung.push(swing.step(i ? 1 / 60 : 0, [go(i / 60), 0, 0, 0], [0, 0, 0, 0]));
  check('spring: a pigtail goes no further than its most, and its tip comes after its middle', [hung.every((o) => Math.abs(o[0]) < SPRINGS.pigtail.far && Math.abs(o[2]) < SPRINGS.pigtail.far), hung.findIndex((o) => Math.abs(o[2]) === Math.max(...hung.map((q) => Math.abs(q[2])))) > hung.findIndex((o) => Math.abs(o[0]) === Math.max(...hung.map((q) => Math.abs(q[0]))))], [true, true]);
  const soft = softsOf([{ kind: 'chest', weight: 1, lively: 1, on: '', at: [400, 850], size: [90, 80], turn: 0, hold: [400, 760], beat: 0, mask: '' }, { kind: 'chest', weight: 1, lively: 1, on: '', at: [600, 850], size: [90, 80], turn: 0, hold: [600, 760], beat: 1, mask: '' }], face, size), sheet = soft.sheet({}), at = (x, y, c) => sheet.data[(Math.floor(y / 1000 * 192) * 384 + Math.floor(x / 1000 * 192)) * 4 + c];
  check('soft: whole in the middle, nothing at the edge, at the place that holds it, or beside it', [at(400, 860, 0) > 200, at(400, 762, 0), at(400, 931, 0), at(492, 850, 0), at(600, 860, 0), at(500, 640, 0)].map((v) => (typeof v === 'number' ? v < 3 : v)), [true, true, true, true, true, true]);
  let two = []; for (let i = 0; i < 60; i++) two.push(soft.step(i ? 1 / 60 : 0, [0, 0, 0, 0], [0, go(i / 60) * .6, 0, 0], 0, false).map((o) => o[1]));
  check('soft: two of them go together, one a little later', [two.some((o) => Math.abs(o[0]) > 1), two.some((o) => Math.abs(o[0] - o[1]) > .05), two.every((o) => Math.abs(o[0] - o[1]) < 3)], [true, true, true]);
  check('soft: with less motion nothing moves', soft.step(1 / 60, [40, 0, 0, 0], [0, 30, 0, 0], 1, true), [[0, 0], [0, 0]]);
  const c = w.document.createElement('canvas'); c.width = c.height = 100; const image = c.toDataURL(), rig = (more) => ({ format: 'forge-rig', version: 1, size: [100, 100], images: { p: image }, parts: [{ id: 'f', art: { image: 'p', at: [0, 0, 100, 100], face: Object.assign({ head: { x: 50, y: 40, w: 40, h: 50 } }, more) } }] });
  const got = w.UIComponents.stage.check(rig({ soft: [{ kind: 'chest', at: [40, 80], size: [10, 10], weight: 99, lively: -3 }, { kind: 'jelly', at: [1, 1], size: [9, 9] }, { kind: 'hair' }], bones: [{ at: [20, 20], tip: [10, 60], how: 'hangs', spring: 'pigtail' }, { at: [20, 20], tip: [10, 60], how: 'hangs', spring: 'rubber' }] })), f = got.rig.parts[0].arts.rest.face;
  check('spring: a file says a kind; what is wrong is brought back or left out', [f.soft.length, f.soft[0].weight, f.soft[0].lively, f.bones.map((b) => (b.spring ? b.spring.kind : null)), got.notes.length > 0], [1, 4, 0, ['pigtail', null], true]);
  check('spring: an old file has none', w.UIComponents.stage.check(rig({})).rig.parts[0].arts.rest.face.soft, []);
  done();
};
