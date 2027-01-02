/* Checks of the soft parts of a figure in space from ordinary size to far beyond life (src/parts/stage/flesh-layers.js, flesh-worn.js,
   flesh-size.js and flesh-figure.js): what they hold, what is worn, what touches them, and the setting for a small device. Numbers in,
   numbers out. tests/runtime.html runs them after tests/parts-figure.js, with the same env; more of it, with a walk, in labs/soft-sizes. */
window.partsLarge = async function (env) {
  'use strict';
  const { check, load } = env, w = await load('<div id="host"></div>', { parts: ['stage'], css: ['stage'] });
  const { softFigure, figureShapes, outOf } = w.UIComponents.stage.sums, tick = env.tick || (() => new Promise((r) => setTimeout(r, 0)));
  const { sin, cos, abs, max, min, hypot, sqrt, acos, PI } = Math, D = PI / 180, smooth = (t) => t * t * (3 - 2 * t), part = (v) => min(1, max(0, v));

  /* Two balls, each cut off by the board behind them where it is fixed: half a ball while it is small, and more and more of one that hangs out over its foot. */
  function two(R) {
    const foot = min(.95 * R, .08), deep = R > .1 ? sqrt(R * R - foot * foot) : .3 * R, out = max(.085, R + .004), round = 28, rings = 14, pos = [], nor = [], W = [], tri = [], who = [];
    const own = sqrt(R * R - deep * deep), masses = ['left', 'right'].map((side, k) => ({ name: side + 'Breast', bone: 'chest', centre: [(k ? -1 : 1) * out, 1.25, 0], radius: R, axis: [0, 0, 1] }));
    masses.forEach((m, k) => {
      const first = pos.length / 3, t0 = tri.length, last = acos(-deep / R);
      const put = (a, b) => { const q = [sin(a) * cos(b), sin(a) * sin(b), cos(a)], p = [q[0] * R, q[1] * R, a >= last ? 0 : q[2] * R + deep], off = hypot(max(0, hypot(p[0], p[1]) - own * .9), p[2]), row = [0, 0]; pos.push(p[0] + m.centre[0], p[1] + 1.25, p[2]); nor.push(...q); row[k] = a >= last ? 0 : smooth(part(off / (.35 * min(R, .15)))); W.push(...row); };
      put(0, 0);
      for (let j = 1; j <= rings; j++) for (let i = 0; i < round; i++) put(last * j / rings, i / round * 2 * PI);
      const at = (j, i) => (j ? first + 1 + (j - 1) * round + i % round : first);
      for (let j = 0; j < rings; j++) for (let i = 0; i < round; i++) { if (j) tri.push(at(j, i), at(j + 1, i), at(j + 1, i + 1)); tri.push(at(j, i), at(j + 1, j ? i + 1 : i), j ? at(j, i + 1) : at(1, i + 1)); }
      who.push([t0, tri.length, first * 3]);
    });
    /* What one holds: its foot is on the board, so that closes it. */
    const holds = (shift, [t0, t1]) => { let sum = 0; for (let t = t0; t < t1; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((e) => pos[tri[t + k] * 3 + e] + shift[tri[t + k] * 3 + e])); sum += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); } return sum; };
    const none = new Float32Array(pos.length), full = who.map((q) => holds(none, q));
    return {
      pos, who, R, parts: { masses, pos, nor, W, tri }, make: (more = {}, way = {}, body = null) => softFigure(masses.map((m) => ({ ...m, ...more })), { pos, nor, W, tri }, { height: 1.7, way, body }),
      lost: (shift) => max(...who.map((q, k) => abs(holds(shift, q) / full[k] - 1)))
    };
  }
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], nods = (a) => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a)], bone = (y = 0, T = I) => ({ chest: { R: T, r: [0, 1.1, 0], p: [0, 1.1 + y, 0] } });
  const walks = (t) => bone(.02 * part(t * 2) * sin(2 * PI * 1.9 * t)), runs = (t) => bone(.045 * part(t * 2) * sin(2 * PI * 2.7 * t)), tip = (S, s, k = 0) => [0, 1, 2].map((a) => s.shift[S.who[k][2] + a]);
  const run = (S, s, secs, move, rate = 60, see = () => {}) => { const l = []; for (let i = 0; i < secs * rate; i++) { s.step(1 / rate, move(i / rate)); l.push(tip(S, s)); see(i / rate); } return l; }, span = (l, a = 1) => max(...l.map((v) => v[a])) - min(...l.map((v) => v[a]));
  const rests = (s, most = 8, at = bone()) => { let i = 0; while (i < most * 60 && !(s.rests && i > 5)) { s.step(1 / 60, at); i++; } return i < most * 60; }, left = (s) => s.shift.reduce((m, v) => max(m, abs(v)), 0), goes = (S, s) => span(run(S, s, 2, walks).slice(60));
  const A = two(.08), B = two(.24), C = two(.4), sizes = [['80', A], ['240', B]];

  for (const [name, S] of [...sizes, ['400', C]]) {
    const s = S.make(); let most = 0; run(S, s, 2, runs, 60, (t) => { if (t * 60 % 4 < .5) most = max(most, S.lost(s.shift)); }); const ends = rests(s);
    check(`large: ${name} mm in a run holds what it was drawn with, and is as drawn after it`, [most < 1e-4, ends, left(s) < 1e-6], [true, true, true]); await tick();
  }
  for (const [name, S] of sizes) {
    const on = ['bare', 'tight', 'bra', 'sport'].map((material) => goes(S, S.make({ material }))); await tick();
    check(`large: at ${name} mm a suit, a bra and a sports bra each take off more than the one before`, [1, 2, 3].map((k) => on[k] < on[k - 1] * .95), [true, true, true]); if (env.say) env.say({ name, on });
  }
  /* After a hop it swings on by itself: two to four turning points after the first that can be seen, fewer worn, and fewer with goesOn 0. */
  { const hop = (t) => bone(t < .2 ? -.05 * sin(PI * t / .2) : t < .62 ? .68 * (t - .2) / .42 * (1 - (t - .2) / .42) : -.03 * sin(PI * min(1, (t - .62) / .2))), swings = (S, R, more) => {
      const s = S.make(more), y = run(S, s, 5.6, hop).slice(38).map((v) => v[1]), tops = []; for (let i = 1; i < y.length - 1; i++) if ((y[i] - y[i - 1]) * (y[i + 1] - y[i]) < 0) { const last = tops[tops.length - 1]; if (!(last * y[i] > 0)) tops.push(y[i]); else if (abs(y[i]) > abs(last)) tops[tops.length - 1] = y[i]; }
      const k = tops.reduce((b, v, i) => (abs(v) > abs(tops[b]) ? i : b), 0); const seen = tops.slice(k + 1).filter((v) => abs(v) > .02 * R); return [seen.length, seen.reduce((a, v) => a + abs(v), 0) / abs(tops[k]), tops.slice(k + 1).reduce((a, v) => a + (abs(v) > .01 * R ? 1 : 0), 0)]; };
    for (const [name, S, R] of [['80', A, .08], ['240', B, .24]]) { const bare = swings(S, R), sport = swings(S, R, { material: 'sport' }), dead = swings(S, R, { set: { goesOn: 0 } }); await tick();
      check(`large: at ${name} mm it swings on two to four times after a hop, and less often in a sports bra or with goesOn 0`, [bare[0] >= 2 && bare[0] <= 4, sport[2] < bare[2], dead[0] < bare[0]], [true, true, true]); } }
  {
    /* Measured on women who ran: 42 mm up and down at a cup A, 78 on average and 99 at a G; of that a bra left .65 and a sports bra .33 to .51 (docs/research/soft-parts.md). */
    const [small, middle, full] = [.046, .065, .08].map((R) => two(R)), far = (S, more) => span(run(S, S.make(more), 2, runs).slice(60)) * 1000, goes1 = [far(small), far(middle), far(full)]; await tick();
    const worn = ['bra', 'sport'].map((material) => far(middle, { material }) / goes1[1]);
    check('large: in a run an ordinary chest goes as far as measured on people, bare to a quarter, and in a bra', [[42, 78, 99].map((v, k) => abs(goes1[k] / v - 1) < .25), abs(worn[0] - .65) < .1, worn[1] > .3 && worn[1] < .56], [[true, true, true], true, true]); await tick(); if (env.say) env.say({ goes1, worn });
  }
  {
    const s = A.make(), slow = span(run(A, s, 2.4, walks, 30).slice(36)), quick = span(run(A, A.make(), 2.4, walks, 120).slice(144)), s2 = A.make(), mid = span(run(A, s2, 2.4, walks).slice(72));
    check('large: the same walk at 30, 60 and 120 pictures a second', [abs(slow / mid - 1) < .15, abs(quick / mid - 1) < .1], [true, true]); await tick();
  }
  /* Half a ball on a flat board of skin: thrown up in a run, its skin lay over in a fold at the upper edge once, at ordinary sizes most of
     all. The board beside it goes along a little, near it and in its own plane. */
  for (const R of [.05, .08, .16, .24]) {
    const pos = [0, 1.25, R], nor = [0, 0, 1], W = [1], tri = [], round = 28, rings = 14, flat = 5, wide = .06, put = (q, n, much) => { pos.push(q[0], q[1] + 1.25, q[2]); nor.push(...n); W.push(much); }, at = (j, i) => (j ? 1 + (j - 1) * round + i % round : 0);
    for (let j = 1; j <= rings + flat; j++) for (let i = 0; i < round; i++) { const a = min(1, j / rings) * PI / 2, b = i / round * 2 * PI, far = R * sin(a) + max(0, j - rings) / flat * wide, n = [sin(a) * cos(b), sin(a) * sin(b), cos(a)]; put([far * cos(b), far * sin(b), j < rings ? R * n[2] : 0], j > rings ? [0, 0, 1] : n, j < rings ? smooth(part((1 - j / rings) * 2)) : 0); }
    for (let j = 0; j < rings + flat; j++) for (let i = 0; i < round; i++) { if (j) tri.push(at(j, i), at(j + 1, i), at(j + 1, i + 1)); tri.push(at(j, i), at(j + 1, j ? i + 1 : i), j ? at(j, i + 1) : at(1, i + 1)); }
    const corner = (k, u) => [0, 1, 2].map((e) => pos[k * 3 + e] + (u ? u[k * 3 + e] : 0)), face = (f, u) => { const [o, b, c] = [0, 1, 2].map((k) => corner(tri[f + k], u)), x = b.map((v, e) => v - o[e]), y = c.map((v, e) => v - o[e]); return [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; };
    const drawn = []; for (let f = 0; f < tri.length; f += 3) drawn.push(face(f));
    const s = softFigure([{ name: 'leftBreast', bone: 'chest', centre: [0, 1.25, 0], radius: R, axis: [0, 0, 1], material: 'bare' }], { pos, nor, W, tri }, { height: 1.7 }); let folds = 0, near = 0, edge = 0, out = 0, far = 0;
    for (let i = 0; i < 150; i++) {
      const u = s.step(1 / 60, runs(i / 60)); if (i % 2) continue;
      folds = max(folds, drawn.filter((d, n) => { const q = face(n * 3, u); return q[0] * d[0] + q[1] * d[1] + q[2] * d[2] < 0; }).length); far = max(far, abs(u[1]));
      for (let k = at(rings + 1, 0); k < pos.length / 3; k++) { out = max(out, abs(u[k * 3 + 2])); if (k < at(rings + 2, 0)) near = max(near, abs(u[k * 3 + 1])); if (k >= at(rings + flat, 0)) edge = max(edge, abs(u[k * 3 + 1])); }
    }
    check(`large: at ${R * 1e3} mm no skin lies over in a fold in a run, and what is beside it goes along a little`, [folds, near > .02 * far, near < .15 * far, edge < .001, out < 1e-6], [0, true, true, true, true]); await tick(); if (env.say) env.say({ R, folds, near, edge, out, far });
  }
  /* A block with round edges, for what stood in front of it: once the way out of it jumped at its rim, and skin that lay there trembled for ever. */
  {
    const o = { at: [0, 0, 0], half: [.13, .27, .06], axes: I, round: .06, out: [2, 1] }; let most = 0;
    for (let a = 0; a <= .2; a += .0125) for (const way of [[1, 0, 0], [0, 0, 1], [.7, 0, .7]]) for (let k = -4000, was = null; k < 4000; k++) { const v = outOf(o, (way[0] ? 0 : a) + way[0] * k * 5e-5, .2, (way[2] ? 0 : .06 - a) + way[2] * k * 5e-5, 1)[0]; if (was !== null && v < 0 && was < 0) most = max(most, abs(v - was)); was = v; }
    check('large: the way out of a block changes by degrees over its rim', most < .002, true); if (env.say) env.say({ most });
  }
  /* For a small device: fewer sums, the same way of going. Once it stood still and nothing said so. */
  {
    const S = A, whole = goes(S, S.make()), s = S.make({}, { light: true }); let most = 0; const light = span(run(S, s, 2, walks, 60, () => { most = max(most, S.lost(s.shift)); }).slice(60)), live = S.make(); goes(S, live); live.set.light = true; const after = goes(S, live);
    check('large: with `light` it goes as far, holds what it has, and can be told so at any time', [abs(light / whole - 1) < .35, most < .01, abs(after / light - 1) < .05, rests(s), left(s) < 1e-6], [true, true, true, true, true]); await tick(); if (env.say) env.say({ whole, light, after });
  }
  /* What is drawn in a garment is held up by it. Without it, it hangs lower; it goes there softly and rests there. */
  for (const [name, S] of sizes) {
    const same = S.make({ material: 'bra', drawnIn: 'bra' }); run(S, same, .5, () => bone()); const s = S.make({ material: 'bare', drawnIn: 'bra' }); s.step(1 / 60, bone()); const first = left(s), ends = rests(s, 10), low = tip(S, s)[1];
    check(`large: at ${name} mm a garment it was drawn in changes nothing; taken off, it sinks without a jump and rests lower`, [left(same) < 1e-6, first < S.R * .03, ends, low < -.03 * S.R, S.lost(s.shift) < 1e-4], [true, true, true, true, true]); await tick();
  }
  /* A hand on each, for long: they meet, neither goes through the other, and all of it comes back. */
  for (const [name, S] of sizes) {
    const s = S.make(), hands = [0, 1].map((k) => { const i = S.who[k][2], x = k ? -1 : 1, c = [x * (abs(S.pos[i]) + .7 * S.R), 1.25, S.pos[i + 2] - .5 * S.R]; return s.touch('press', c, [-x, 0, 0], { hard: 1.2, size: .05 }); });
    let over = 0, most = 0; for (let i = 0; i < 180; i++) { s.step(1 / 60, bone()); if (i % 6) continue; most = max(most, S.lost(s.shift)); for (let e = 0; e < S.pos.length; e += 3) over = max(over, (S.pos[e] > 0 ? -1 : 1) * (S.pos[e] + s.shift[e])); }
    hands.forEach((h) => h.free()); const ends = rests(s);
    check(`large: at ${name} mm both pressed together for three seconds stay apart, keep their size and come back`, [hands.map((h) => h.on.length), over < .006, most < .003, ends, left(s) < 1e-6], [[1, 1], true, true, true, true]); await tick(); if (env.say) env.say({ name, over, most });
  }
  /* A dent stays for a moment, and not for good. */
  {
    const after = (set) => { const s = B.make({ set }), i = B.who[0][2], h = s.touch('press', [0, 1, 2].map((a) => B.pos[i + a]), [0, 0, -1], { hard: 2, size: .05 }); run(B, s, 1, () => bone()); const deep = -tip(B, s)[2]; h.free(); const l = run(B, s, .8, () => bone()); return { deep, then: -l[l.length - 1][2] / deep, ends: rests(s), left: left(s) }; }, kept = after({}), sprung = after({ dents: 0 });
    check('large: a dent fades slowly, sooner where `dents` is 0, and is gone in the end', [kept.deep > .02, kept.then > sprung.then + .01, kept.then < .3, kept.ends, kept.left < 1e-6], [true, true, true, true, true]); await tick(); if (env.say) env.say({ kept, sprung });
  }
  /* Something hard that an app names pushes it, and it is never in it. */
  {
    const S = B, i = S.who[0][2], body = [{ bone: 'arm', from: [-.5, 0, 0], to: [.5, 0, 0], round: .045 }], s = S.make({}, {}, body); let deep = 0, far = 0;
    for (let n = 0; n < 150; n++) { const z = S.pos[i + 2] + .06 - .1 * smooth(part(n / 30)) + .2 * smooth(part((n - 90) / 30)); s.step(1 / 60, { ...bone(), arm: { R: I, p: [0, 1.25, z], r: [0, 0, 0] } }); far = max(far, left(s)); for (let e = 0; e < S.pos.length; e += 3) deep = max(deep, .045 - hypot(S.pos[e + 1] + s.shift[e + 1] - 1.25, S.pos[e + 2] + s.shift[e + 2] - z)); }
    check('large: a bar laid on it presses it in, and nothing of it is inside the bar', [far > .03, deep < .002], [true, true]); await tick(); if (env.say) env.say({ far, deep });
  }
  {
    const body = [{ bone: 'leftUpperArm', from: [.2, 1.4, 0], to: [.2, 1.1, 0], round: .04 }], s = A.make({}, {}, body), up = [1, 0, 0, 0, -1, 0, 0, 0, -1]; for (let n = 0; n < 240; n++) s.step(1 / 60, { ...bone(), leftUpperArm: { R: up, p: [.2, 1.4, 0], r: [.2, 1.4, 0] } });
    check('large: an arm straight up lifts its own side and hardly the other', [tip(A, s)[1] > .005, abs(tip(A, s, 1)[1]) < .002], [true, true]); await tick();
  }
  {
    const shapes = figureShapes({ hips: [0, .95, 0], neck: [0, 1.45, 0], leftUpperArm: [.17, 1.4, 0], leftLowerArm: [.42, 1.4, 0], leftHand: [.65, 1.4, 0], leftUpperLeg: [.09, .9, 0], leftLowerLeg: [.09, .5, 0], leftFoot: [.09, .08, 0] });
    check('large: bars for the limbs and a block for the trunk, from the joints', [shapes.length, shapes.filter((q) => q.half).length, shapes.slice(1).map((q) => q.bone)], [6, 1, ['leftUpperArm', 'leftLowerArm', 'leftHand', 'leftUpperLeg', 'leftLowerLeg']]);
    const s = B.make(), r = s.reach([1, 1.5]); check('large: reach says how far it stands out to each side and to the front', [abs(r.left - .484) < .01, abs(r.right - .484) < .01, abs(r.front - (sqrt(.24 ** 2 - .08 ** 2) + .24)) < .01], [true, true, true]);
  }
  /* A trunk that is narrower than what hangs on it: what lies beside its rim, or in it, as drawn is left where it is drawn. */
  {
    const off = []; for (const S of [A, B]) for (const wide of [.06, .09, .12, .16]) for (const front of [0, .04, .07, .1]) {
      const s = S.make({}, {}, [{ bone: 'chest', at: [0, 1.2, front - .1], half: [wide, .3, .1], round: .035 }]); off.push(...s.masses.map((m) => { if (!m.deep) return 0; const u = new Float64Array(m.deep.X.length); m.deep.pushOut(u); return max(...u.map(abs)); }));
    }
    check('large: what is drawn in or beside the trunk is not pushed out of it', [max(...off) < 1e-9, off.length], [true, 64]); await tick(); if (env.say) env.say({ off });
  }
  /* Arms that leave it no room are let in a little: then they press it as far as it goes, and it never turns inside out. */
  {
    const S = two(.15), body = [{ at: [0, 1.05, -.1], half: [.17, .45, .1], round: .03 }, ...['left', 'right'].map((side, k) => ({ bone: side + 'LowerArm', from: [-.3, 1.25 + (k ? -.05 : .05), .4], to: [.3, 1.25 + (k ? .05 : -.05), .4], round: .035 }))], s = S.make({}, {}, body);
    let most = 0, sunk = 0, flat = 1; for (let n = 0; n < 150; n++) { const z = -.34 * smooth(part(n / 40)) + .34 * smooth(part((n - 90) / 40)), arm = { R: I, r: [0, 0, 0], p: [0, 0, z] }; s.step(1 / 60, { ...bone(), leftLowerArm: arm, rightLowerArm: arm }); sunk = max(sunk, s.sunk); if (n % 3) continue; most = max(most, S.lost(s.shift)); s.masses.forEach((m) => { flat = min(flat, ...m.flesh.blockSizes()); }); }
    const ends = rests(s, 10); check('large: arms with no room for them sink in a little; it keeps its size, no block turns inside out and it comes back', [sunk > 0, most < .003, flat > 0, ends, left(s) < 1e-5, s.sunk], [true, true, true, true, true, 0]); await tick(); if (env.say) env.say({ sunk, most, flat });
  }
  /* How lively it is told to be counts at every size, and never turns its way round. */
  for (const [name, S] of sizes) {
    const on = [0, .2, .5, 1].map((lively) => goes(S, S.make({ lively }))); await tick();
    check(`large: at ${name} mm lively 0 is still, and more of it goes further`, [on[0] < .02 * on[3], on[1] > on[0], on[2] > on[1] * 1.3, on[3] > on[2] * 1.3], [true, true, true, true]); if (env.say) env.say({ name, on });
  }
  /* Lying down, then a long pause or set down elsewhere: it lies as it did. */
  for (const [name, S] of sizes) {
    const lie = (p = 0) => bone(p, nods(-90 * D)), s = S.make(); rests(s, 4, lie()); const hangs = Float32Array.from(s.shift), off = () => s.shift.reduce((m, v, k) => max(m, abs(v - hangs[k])), 0);
    s.step(5, lie()); s.step(1 / 60, lie()); const paused = off(); s.step(1 / 60, lie(3)); s.step(1 / 60, lie(3)); check(`large: at ${name} mm it lies as it did after a pause and after a leap`, [left(s) > .2 * S.R, paused < .002, off() < .002], [true, true, true]); await tick(); if (env.say) env.say({ name, lies: left(s), paused, leapt: off() });
  }
  /* What is changed while it moves shows from then on, without a jump, and for one of them alone. */
  {
    const S = A, s = S.make(); let most = 0, was = null; const see = () => { if (was) most = max(most, s.shift.reduce((m, v, k) => max(m, abs(v - was[k])), 0)); was = Float32Array.from(s.shift); }, plain1 = S.make(); let usual = 0, old = null;
    run(S, plain1, 2, runs, 60, () => { if (old) usual = max(usual, plain1.shift.reduce((m, v, k) => max(m, abs(v - old[k])), 0)); old = Float32Array.from(plain1.shift); });
    run(S, s, .8, runs, 60, see); s.set.heavy = 1.5; run(S, s, .2, (t) => runs(t + .8), 60, see); s.masses[0].o.material = 'sport'; run(S, s, 1, (t) => runs(t + 1), 60, see); const on = [0, 1].map((k) => s.masses[k].cover); s.masses[0].o.material = 'bare';
    check('large: weight and clothes change while it runs, without a jump and each by itself', [most < usual * 1.6, on], [true, ['sport', 'bare']]); await tick(); if (env.say) env.say({ most, usual });
  }
  /* The same steps after `restart` are the same to the last bit, also with something hard in it; `show` is only what is seen. */
  {
    const S = B, i = S.who[0][2], body = [{ bone: 'arm', from: [-.5, 0, 0], to: [.5, 0, 0], round: .045 }], s = S.make({}, {}, body), more = S.make({}, { show: 2 }, body), go = (q) => { const l = []; for (let n = 0; n < 45; n++) { q.step(1 / 144, { ...runs(n / 144), arm: { R: I, p: [0, 1.25, S.pos[i + 2] + .06 - .1 * part(n / 30)], r: [0, 0, 0] } }); l.push(...q.shift, ...q.masses[0].flesh.u); } return l; }, one = go(s), sums = (q) => Array.from(q.masses[0].flesh.u), now = sums(s); go(more); const shown = sums(more).every((v, k) => v === now[k]) && left(more) > left(s); s.restart(); const two1 = go(s);
    check('large: the same steps after restart give the same numbers, and `show` changes none of them', [one.every((v, k) => v === two1[k]), shown], [true, true]); await tick();
  }
  /* What has been sat on comes back to as it was drawn, without a jump, and lets itself rest. */
  for (const kind of ['bust', 'buttocks', 'belly']) {
    const S = B, s = S.make({ kind }, {}, [{ bone: 'seat', at: [0, 1.25, .9], half: [1, 1, .2], round: .03 }]), at = (z) => ({ ...bone(), seat: { R: I, p: [0, 0, -z], r: [0, 0, 0] } }), high = max(...S.who.map((q) => S.pos[q[2] + 2])), to = .7 - high + .09;
    for (let i = 0; i < 120; i++) s.step(1 / 60, at(to * smooth(part(i / 60)))); const deep = left(s); let jump = 0, was = null;
    for (let i = 0; i < 720 && !(s.rests && i > 60); i++) { s.step(1 / 60, at(to * (1 - smooth(part(i / 40))))); const t = tip(S, s); if (was && i > 60) jump = max(jump, hypot(...t.map((v, k) => v - was[k]))); was = t; }
    check(`large: a ${kind} of 240 mm that lay against a board is as drawn again`, [deep > .05, s.rests, left(s) < 1e-5, jump < .012], [true, true, true, true]); await tick(); if (env.say) env.say({ kind, deep, left: left(s), jump });
  }
  /* On its grid of columns too: a bar that goes through where it is pushes it out of the way. */
  {
    const S = A, s = S.make({ kind: 'thigh' }, {}, [{ bone: 'arm', from: [-.5, 0, 0], to: [.5, 0, 0], round: .03 }]), i = S.who[0][2]; let deep = 0, far = 0;
    for (let n = 0; n < 120; n++) { const z = S.pos[i + 2] + .05 - .06 * smooth(part(n / 30)) + .2 * smooth(part((n - 70) / 30)); s.step(1 / 60, { ...bone(), arm: { R: I, p: [0, 1.25, z], r: [0, 0, 0] } }); far = max(far, left(s)); for (let e = 0; e < S.pos.length; e += 3) deep = max(deep, .03 - hypot(S.pos[e + 1] + s.shift[e + 1] - 1.25, S.pos[e + 2] + s.shift[e + 2] - z)); }
    check('large: a thigh in columns gives way to a bar and comes back', [s.masses[0].deep === null, far > .015, deep < .003, rests(s), left(s) < 1e-5], [true, true, true, true, true]); await tick(); if (env.say) env.say({ far, deep });
    const its = S.make({ kind: 'thigh', name: 'left thigh' }, {}, [{ bone: 'leftUpperLeg', from: [-.5, 0, 0], to: [.5, 0, 0], round: .03 }]); let swept = 0;
    for (let n = 0; n < 60; n++) { its.step(1 / 60, { ...bone(), leftUpperLeg: { R: I, p: [0, 1.25, S.pos[i + 2] + .05 - .06 * smooth(part(n / 30))], r: [0, 0, 0] } }); swept = max(swept, left(its)); }
    check('large: its own leg is nothing hard that sweeps through a thigh, where a file ties it to another bone', swept < 1e-5, true); await tick();
  }
  /* Built, tensed, styled. */
  {
    const S = two(.06), kinds = ['belly', 'thigh', 'bust'], go = (kind, way, more) => goes(S, S.make({ kind, ...more }, way)), of = (way) => kinds.map((kind) => go(kind, way)), plain1 = of({}), fit = of({ build: 'athletic' }), odd = of({ build: 'no such' }); await tick();
    check('large: a trained build makes belly and thighs go less far, and leaves the chest as it is', [fit[0] < plain1[0] * .7, fit[1] < plain1[1] * .8, abs(fit[2] - plain1[2]) < 1e-9, odd.every((v, k) => v === plain1[k])], [true, true, true, true]); if (env.say) env.say({ plain1, fit });
    const loose = go('buttocks', {}, { tense: 0 }), firm = go('buttocks', {}, { tense: 1 }), own1 = go('thigh', { build: 'athletic' }, { set: { lean: 0 }, tense: 0 }), bare1 = go('thigh', {}, { tense: 0 }); await tick();
    check('large: tensed, buttocks go less far; what a part says of itself counts before the build', [firm < loose * .85, abs(own1 - bare1) < 1e-9], [true, true]); if (env.say) env.say({ loose, firm });
    const sways = (way) => { const s = S.make({}, way); return span(run(S, s, 3, (t) => { const b = bone(.02 * sin(2 * PI * 1.9 * t)); b.chest.p = [.02 * sin(2 * PI * .95 * t), b.chest.p[1], 0]; return b; }).slice(60), 0); }, real = sways({}), drawn1 = sways({ styled: 1 });
    check('large: styled it sways more', drawn1 > real * 1.15, true); await tick(); if (env.say) env.say({ real, drawn1 });
  }
  /* A small part in a tight garment has little to come back with, and still comes back. */
  {
    const S = two(.035), out = ['bust', 'buttocks'].flatMap((kind) => ['bra', 'sport'].map((material) => { const s = S.make({ kind, material }); run(S, s, 2, runs); const ok = rests(s, 12); return ok && left(s) < 1e-5; })); await tick();
    check('large: small parts in a bra and in sports clothes end as drawn, asleep', out, [true, true, true, true]);
  }
  /* Above, the skin that carries it gives less than below. */
  {
    const S = A, s = S.make(), { centre: c, radius: r } = S.parts.masses[0], spots = [-1, 1].map((way) => { const far = (e) => hypot(S.pos[e] - c[0], S.pos[e + 1] - c[1] - way * .9 * r, S.pos[e + 2] - c[2] - .43 * r); let best = 0; for (let e = 3; e < S.who[1][2]; e += 3) if (far(e) < far(best)) best = e; return best + 1; });
    const ends = spots.map(() => [9, -9]);
    run(S, s, 2, runs); for (let n = 0; n < 90; n++) { s.step(1 / 60, runs(2 + n / 60)); spots.forEach((i, k) => { ends[k][0] = min(ends[k][0], s.shift[i]); ends[k][1] = max(ends[k][1], s.shift[i]); }); }
    const [low, high] = ends.map(([a, b]) => b - a); check('large: in a run the upper edge of a chest goes less far than the lower one', high < low * .9, true); await tick(); if (env.say) env.say({ low, high });
  }
  /* Warming it up leaves it as it is. */
  {
    const S = B, s = S.make(), q = S.make(); run(S, s, .5, runs); run(S, q, .5, runs); s.warm(); run(S, s, .3, (t) => runs(t + .5)); run(S, q, .3, (t) => runs(t + .5));
    check('large: warming up changes nothing', s.shift.every((v, k) => v === q.shift[k]), true); await tick();
  }
  /* Files of all sorts. */
  {
    const S = A, all = S.parts, bad = { 'no ways out': [{}, { nor: undefined }], 'an axis of nothing': [{ axis: [0, 0, 0] }, {}], 'no size': [{ radius: 0 }, {}], 'hardly any share': [{}, { W: all.W.map((v) => v / 4) }], 'no share': [{}, { W: all.W.map(() => 0) }], 'no weight': [{ weight: 0 }, {}], 'flat': [{}, { pos: all.pos.map((v, k) => (k % 3 === 2 ? 0 : v)) }] };
    const out = Object.keys(bad).filter((k) => { try { const s = softFigure(all.masses.map((m) => ({ ...m, ...bad[k][0] })), { ...all, ...bad[k][1] }, { height: 1.7 }); run(S, s, .5, runs); s.touch('slap', S.pos.slice(0, 3), [0, 0, -1], { hard: NaN }); s.step(1 / 60, runs(.5), null, null); return !s.shift.every(Number.isFinite) || !rests(s); } catch (e) { return true; } });
    check('large: what a file leaves out or gets wrong neither stops it nor makes it wild', out, []); await tick();
  }
  /* What no body does. */
  {
    const s = B.make(); run(B, s, .5, walks); s.step(1 / 60, { chest: { R: [NaN, 0, 0, 0, 1, 0, 0, 0, 1], r: [0, 1.1, 0], p: [0, NaN, 0] } }); s.step(0, bone()); s.step(NaN, bone()); s.step(1 / 60, {}); s.step(5, bone(30)); run(B, s, .5, (t) => bone(0, nods(75 * D * part(t * 4)))); const sound = s.shift.every(Number.isFinite); s.restart(); check('large: nonsense, a leap and a long pause leave it sound', [sound, left(s)], [true, 0]);
  }
  env.done();
};
