/* Checks of the soft parts of a figure in space as it walks, hops, leans and lies down (src/parts/stage/flesh.js and flesh-figure.js), and
   of what once broke them. Numbers in, numbers out. tests/runtime.html runs them after tests/parts-bodies.js, with the same env. */
window.partsFigure = async function (env) {
  'use strict';
  const { check, load } = env, w = await load('<div id="host"></div>', { parts: ['stage'], css: ['stage'] });
  const { softFigure, softsOf, cleanSofts } = w.UIComponents.stage.sums, tick = env.tick || (() => new Promise((r) => setTimeout(r, 0)));
  const { sin, cos, abs, max, min, hypot, sqrt, floor, PI } = Math, D = PI / 180, smooth = (t) => t * t * (3 - 2 * t), part = (v) => min(1, max(0, v));

  /* Two domes of 62 mm on a plate, 8 mm from place to place. Their borders do not move, so what is under the skin is a sum over its triangles. */
  const wide = 45, fine = .008, R = .078, C = [[-.085, 1.2, .06], [.085, 1.2, .06]], count = wide * wide, pos = [], nor = [], W = [], tri = [];
  for (let i = 0; i < count; i++) {
    const x = (i % wide - 22) * fine, y = 1.2 + (floor(i / wide) - 22) * fine, r = C.map((c) => hypot(x - c[0], y - c[1]) / R), high = r.map((v) => (v < 1 ? .062 * (1 - v * v) ** .8 : 0));
    pos.push(x, y, .06 + high[0] + high[1]);
    nor.push(0, 0, 1);
    W.push(...r.map((v) => smooth(part((1.25 - v) / .5))));
    if (i % wide < wide - 1 && i < count - wide) tri.push(i, i + 1, i + wide + 1, i, i + wide + 1, i + wide);
  }
  const holds = (shift) => { let sum = 0; for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((e) => pos[tri[t + k] * 3 + e] + (shift ? shift[tri[t + k] * 3 + e] : 0) - (e === 1 ? 1.2 : e ? .06 : 0))); sum += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return sum / 6; };
  const full = holds(), masses = ['left', 'right'].map((side, k) => ({ name: side + 'Breast', bone: 'chest', centre: C[k], radius: R, axis: [0, 0, 1] })), make = (set, way) => softFigure(masses.map((m) => ({ ...m, set })), { pos, nor, W }, { height: 1.7, way });
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], nods = (a) => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a)], bone = (T = I, p = [0, 0, 0]) => ({ chest: { R: T, r: [0, 1.1, 0], p: [p[0], 1.1 + p[1], p[2]] } });
  const middle = (22 * wide + 22 - 11) * 3, run = (s, secs, move, see = () => {}) => { const l = []; for (let i = 0; i < secs * 60; i++) { s.step(1 / 60, move(i / 60)); l.push([...s.shift.slice(middle, middle + 3)]); see(s, i / 60); } return l; }, span = (l, a) => max(...l.map((v) => v[a])) - min(...l.map((v) => v[a]));
  const still = (s) => { let t = 0; while (t < 600 && !s.rests) { s.step(1 / 60, bone()); t++; } return t / 60; };

  /* A step: 40 mm up and down, softly, or 30 mm down within 75 ms before every heel. */
  const walk = (rate) => (t) => bone(I, [0, .02 * part(t * 2) * sin(2 * PI * rate * t), 0]), falls = (rate) => (t) => { const q = t * rate % 1, d = .075 * rate; return bone(I, [0, .03 * (q > 1 - d ? 1 - smooth((q - 1 + d) / d) : smooth(q / (1 - d))), 0]); };
  const ups = (move) => [1.4, 2, 2.6, 3.2, 4, 5, 6].map((rate) => span(run(make(), 3, move(rate)).slice(90), 1) * 1000), soft1 = ups(walk); await tick(); const sharp1 = ups(falls); await tick();
  if (env.say) env.say({ soft1, sharp1 });
  check('figure: no pace wakes it without end: it goes most at some, and less again above', [max(...soft1) < 70, soft1[6] < max(...soft1)], [true, true]);
  check('figure: ... nor does a body that drops sharply before each heel', max(...sharp1) < 75, true);

  { const s = make(), all = []; run(s, 3, (t) => bone(I, [0, .04 * part(t * 2) * sin(2 * PI * 2.7 * t), 0]), () => all.push(holds(s.shift) / full - 1)); const after = still(s); check('figure: in a run it keeps what it holds, within a tenth', [max(...all) < .1, min(...all) > -.1], [true, true]); check('figure: ... and is still within two seconds after it', [after < 2, s.shift.some((v) => v)], [true, false]); }
  await tick();
  { const far = (T) => { const s = make(); return run(s, 3, (t) => bone(nods(T * smooth(part(t))))).pop().map((v) => v * 1000); }, lean = far(75 * D), lie = far(-88 * D); await tick(); check('figure: bent forward it hangs away from the body, and lying down it sinks back into it', [lean[2] > 6, lie[2] < -2], [true, true]); }
  { const a = make(), b = make({}, { show: .5 }), none = make({}, { show: 0 }), la = run(a, 1, walk(2)), lb = run(b, 1, walk(2)), ln = run(none, 1, walk(2)); check('figure: show makes less or more of what is seen and leaves the swing as it is', [la.every((v, i) => v.every((k, c) => abs(k / 2 - lb[i][c]) < 1e-6)), ln.every((v) => v.every((k) => !k)), still(a) === still(b)], [true, true, true]); }
  await tick();
  { const s = make({ far: 0 }); let whole = true; run(s, 1, (t) => bone(nods(.2 * sin(t * 12)), [0, .03 * sin(t * 15), 0]), () => { whole = whole && s.shift.every((v) => abs(v) < .002); }); check('figure: what may not move at all stays where it is, and is a number', whole, true); }

  /* Its ways are not alike: 4 mm to the side at the pace it likes best, and the same at other rates of pictures. */
  { const aside = (set, rate = 60) => { const s = make(set), l = []; for (let i = 0; i < 4 * rate; i++) { const t = i / rate; s.step(1 / rate, bone(I, [.002 * part(t * 2) * sin(2 * PI * 2.6 * t), 0, 0])); if (t > 2) l.push([...s.shift.slice(middle, middle + 3)]); } return span(l, 0) * 1000; }, own1 = aside(), alike = aside({ hzSide: 1, dampSide: 1 });
    check('figure: a sway of 4 mm to the side at the pace it likes best comes out below 12, and each way has numbers of its own', [own1 < 12, own1 < alike * .7], [true, true]);
    await tick(); check('figure: ... at every rate of pictures', [30, 120].map((rate) => abs(aside({}, rate) / own1 - 1) < .12), [true, true]); if (env.say) env.say({ own1, alike }); }
  await tick();
  { const jolt = (push) => span(run(make({ push }), 2, (t) => bone(I, [0, .05 * part(t * 2) * sin(2 * PI * 2.7 * t), 0])).slice(60), 1), l = [.2, .6, 4].map(jolt); check('figure: push holds back what is strong, by as much as it says', [l[0] < l[1], l[1] < l[2]], [true, true]); }
  await tick();

  /* In a picture. */
  const face = { head: { x: 500, y: 400, w: 300, h: 400, turn: 0 }, neck: [500, 640] }, none = [0, 0, 0, 0], picture = (raw) => { const s = softsOf(cleanSofts([raw], (v) => (Array.isArray(v) ? v : null), {}, () => {}), face, [1000, 1000]); s.load({}); return s; };
  { const rests = (rate, tied) => { const s = picture({ kind: 'bust', name: 'chest', pair: [{ at: [390, 500], size: [106, 110] }, { at: [600, 500], size: [106, 110] }], tied }), go = () => { s.step(1 / rate, none, none, 0, false, [0, 0]); s.draw(); }; go(); s.hit({ at: [390, 500], hard: 1 }); for (let i = 0; i < 4 * rate; i++) { go(); if (i > 2 && s.items.every((o) => o.body.flesh.rests)) return true; } return false; };
    check('a tied pair comes to rest also when pictures come slowly', [[30, .8], [15, .6], [15, .8], [12.5, .8]].map((q) => rests(...q)), [true, true, true, true]); }
  await tick();
  { const s = picture({ kind: 'flesh', at: [500, 500], size: [100, 100], lively: 0, set: { far: .5, gain: 1.5 } }); let top = 0; for (let i = 0; i < 60; i++) { s.step(1 / 60, none, none, 0, false, [0, 60 * sin(i / 4)]); const m = s.draw(); if (m) m.data.forEach((v) => { top = max(top, abs(v)); }); } check('lively 0 stands still, whatever else is set', top, 0); }
  if (env.say) env.say({ soft1, sharp1 });
  env.done();
};
