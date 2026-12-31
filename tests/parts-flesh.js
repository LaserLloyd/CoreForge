/* Checks of the soft body of the stage (src/parts/stage/flesh.js): numbers in, numbers out, so none of them needs a drawing.
   tests/runtime.html runs them after tests/parts-spring.js, with the same env. */
window.partsFlesh = async function (env) {
  'use strict';
  const { check, load } = env, w = await load('<div id="host"></div>', { parts: ['stage'], css: ['stage'] }), { fleshOf } = w.UIComponents.stage.sums, down = [0, 1], still = [0, 0, 0];
  const cells = (N, f) => Float32Array.from({ length: N * N }, (_, i) => f(i % N, Math.floor(i / N))), ball = (N, r = N * .42) => { const m = (N - 1) / 2, d = (x, y) => Math.hypot(x - m, y - m) / r; return { w: N, h: N, free: cells(N, (x, y) => (d(x, y) < 1 ? 1 : 0)), thick: cells(N, (x, y) => (d(x, y) < 1 ? r * .7 * Math.sqrt(1 - d(x, y) ** 2) + .5 : .5)) }; };
  /* Two halves beside each other with a fold; what hangs is tied more above than below. */
  const pair = (hangs, N = 32) => { const m = (N - 1) / 2, r = N * .235, d = (x, y) => Math.hypot(x - (x < m ? m - r : m + r), (y - m) / 1.35) / r, t = (y) => Math.min(1, Math.max(0, (y - m) / (2.7 * r) + .5)); return { w: N, h: N, free: cells(N, (x, y) => (d(x, y) < 1 ? 1 : 0)), thick: cells(N, (x, y) => (d(x, y) < 1 ? r * 1.1 * Math.sqrt(1 - d(x, y) ** 2) + .5 : .5)), joined: cells(N, (x) => (Math.abs(x - m) < 1.2 ? .12 : 1)), hold: cells(N, (x, y) => (hangs ? 3.2 - 2.8 * t(y) : 1)) }; };
  const make = (shape, more) => fleshOf(Object.assign({ most: 4, drawn: down }, shape, more)), one = ball(28), two = pair(true), at = (b, x, y, a = 1) => b.at[(y * b.w + x) * 3 + a], top = (l) => l.reduce((m, v) => Math.max(m, Math.abs(v)), 0), near = (a, b, by) => Math.abs(a - b) <= by;
  const run = (b, secs, base = () => still, weight = () => down, rate = 60, see = () => 0) => { const o = []; for (let i = 1; i <= secs * rate; i++) { b.step(1 / rate, base(i / rate), weight(i / rate)); o.push(see(b)); } return o; }, whole = (b) => { let s = 0; for (let i = 1; i < b.at.length; i += 3) s += b.at[i]; return s; };
  const drop = (t) => { const k = Math.min(1, t * 6); return [0, 6 * k * k * (3 - 2 * k), 0]; }, sway = (t) => [Math.sin(t * 6) * 3, Math.sin(t * 9) * 2, Math.sin(t * 5) * .1];

  const swings = (o) => { const b = make(one, Object.assign({ damp: .02 }, o)); b.step(1 / 240, still); const l = run(b, 5, (t) => [0, Math.min(.08, t * 5), 0], () => (o.drawn || down), 240, whole), z = []; for (let i = 1; i < l.length; i++) if (l[i - 1] < 0 && l[i] >= 0) z.push(i); return 240 * (z.length - 1) / (z[z.length - 1] - z[0]); };
  check('flesh: it swings as often as asked, on any stiffness, drawn with weight or without', [{ hz: 2 }, { hz: 4 }, { hz: 1, ripple: 0 }, { hz: 2, ripple: .9 }, { hz: 2, drawn: [0, 0] }].filter((o) => !near(swings(o) / o.hz, 1, .06)), []);
  const rate = (f) => { const b = make(two); b.step(1 / f, still); b.hit({ at: [8, 16], to: [0, 1, -.5] }); const o = []; for (let i = 1; i <= f * 2; i++) { b.step(1 / f, sway(i / f)); if (i % (f / 15) === 0) o.push(at(b, 8, 23, 0), at(b, 8, 23), at(b, 8, 23, 2)); } return o; }, finest = rate(240);
  check('flesh: the same at 30, 60, 75 and 120 pictures a second', [[30, .04], [60, .015], [75, .02], [120, .005]].filter(([f, by]) => top(rate(f).map((v, i) => v - finest[i])) > top(finest) * by), []);
  check('flesh: the same calls give the same numbers, also after a reset', (() => { const go = (b) => { b.step(1 / 60, still); b.hit({ at: [8, 14] }); const p = b.press({ at: [22, 16] }); p.to([1, 0, -2]); run(b, .5, sway); p.free(); run(b, .3, sway); return Array.from(b.at).join(); }, a = make(two), first = go(a); a.reset(); return [go(make(two)) === first, go(a) === first]; })(), [true, true]);

  const slapped = make(one, { drawn: [0, 0] }), c = 14; slapped.step(1 / 60, still, [0, 0]); slapped.hit({ at: [c, c] }); const heat = run(slapped, 5, () => still, () => [0, 0], 60, (b) => b.stir).slice(3), dies = heat.every((e, i) => !i || e <= heat[i - 1] + heat[0] * 1e-3);
  check('flesh: a blow only dies away, it falls asleep, and then nothing is left', [dies, slapped.rests, slapped.at.every((v) => v === 0)], [true, true, true]);
  const lies = (g) => { const b = make(one, { drawn: [0, 0] }); run(b, 6, () => still, () => g); return [b.rests, at(b, c, c, 0), at(b, c, c)]; }, ways = [[0, 1], [1, 0], [0, -1], [-1, 0]].map((g) => [g, lies(g)]);
  check('flesh: it hangs by its sag the way the weight pulls, whichever way that is', ways.filter(([g, l]) => !(l[0] && near(l[1], g[0] * 2, .1) && near(l[2], g[1] * 2, .1))), []);
  const lying = make(one); run(lying, 1); check('flesh: under the weight it was drawn with it stands as drawn', [lying.rests, top(lying.at)], [true, 0]);
  const quarter = (t) => Math.min(1, t * 2) * Math.PI / 2, turned = make(one); run(turned, 5, (t) => [0, 0, quarter(t)], (t) => [Math.sin(quarter(t)), Math.cos(quarter(t))]);
  check('flesh: a quarter turn swings it over to the new lower side', [turned.rests, near(at(turned, c, c, 0), 2, .12), near(at(turned, c, c), -2, .12)], [true, true, true]);
  const side = make(one), straight = make(one); run(straight, .3, (t) => [0, t * t * 40, 0]); side.step(1 / 60, [0, 0, Math.PI / 2]); run(side, .3, (t) => [0, t * t * 40, Math.PI / 2], () => down);
  check('flesh: turned on its side, it still stays behind against the way it is carried', [at(straight, c, c) < -.5, at(side, c, c, 0) < -.5, Math.abs(at(side, c, c)) < .2], [true, true, true]);
  const idle = make(one); run(idle, .5); check('flesh: carried evenly it sleeps, a jerk wakes it', (() => { run(idle, 4, (t) => [t * 20, 0, 0]); const slept = idle.rests; idle.step(1 / 60, [80 - 3, 0, 0]); return [slept, idle.rests]; })(), [true, false]);

  const hung = make(two), up = [], low = [], other = []; hung.step(1 / 240, still); run(hung, 4, drop, () => down, 240, (b) => { up.push(at(b, 8, 9)); low.push(at(b, 8, 24)); other.push(at(b, 23, 24)); });
  const late = (a, b) => { let best = -1e9, by = 0; for (let s = -40; s <= 60; s++) { let sum = 0, m = 0; for (let i = 60; i < 260; i++) { sum += a[i] * b[i + s]; m += b[i + s] ** 2; } sum /= Math.sqrt(m); if (sum > best) { best = sum; by = s; } } return by / 240; }, last = (l, share = .05) => { let i = l.length - 1; while (i > 0 && Math.abs(l[i]) < top(l) * share) i--; return i / 240; };
  check('flesh: the whole of it goes, first behind and then too far, the far end last', [Math.min(...low) < -1.2, Math.max(...low) > -Math.min(...low) * .25, late(up, low) > .03, late(up, low) < .15], [true, true, true, true]);
  check('flesh: it is still in about a second', [last(low) > .5, last(low) < 1.4, hung.rests], [true, true, true]);
  check('flesh: two halves swing a little out of step', [top(low.map((v, i) => v - other[i])) > .05, top(low.map((v, i) => v - other[i])) < top(low) * .3, (() => { const b = make(two, { apart: 0 }); b.step(1 / 60, still); return top(run(b, 1, drop, () => down, 60, (q) => at(q, 8, 24) - at(q, 23, 24))) < .02; })()], [true, true, true]);
  const push = (x) => { const b = make(two, { drawn: [0, 0] }), p = b.press({ at: [10, 16] }); p.to([x, 0, 0]); run(b, 1.5, () => still, () => [0, 0]); return Math.abs(at(b, 19, 16, 0)); };
  check('flesh: one half knocks on the other, and parts from it easily', push(3) > push(-3) * 1.5, true);
  const thrown = make(two); thrown.step(1 / 240, still); run(thrown, 3, (t) => [0, -24 * t, 0], () => down, 240); const y = run(thrown, 2, () => [0, -72, 0], () => down, 240, (b) => at(b, 8, 24)), cross = y.flatMap((v, i) => (i && v * y[i - 1] < 0 ? [i] : []));
  check('flesh: slowly round the top, quickly round the bottom', [y[20] < 0, cross[0] > (cross[1] - cross[0]) * 1.1], [true, true]);

  const slap = make(two), z = [], ring = [[], [], []]; slap.step(1 / 240, still); slap.hit({ at: [8, 18], to: [.35, -.2, -1] }); run(slap, 3, () => still, () => down, 240, (b) => { z.push(at(b, 8, 18, 2)); [0, 3, 6].forEach((d, q) => ring[q].push(Math.hypot(at(b, 8, 18 - d, 0), at(b, 8, 18 - d), at(b, 8, 18 - d, 2)))); });
  const when = (l) => l.indexOf(top(l.slice(0, 72))), dent = -Math.min(...z), back = Math.max(...z) / dent; check('flesh: a slap is a dent, a ring that runs out, a rebound, and then it dies away', [dent > 2, when(ring[0]) < when(ring[1]) && when(ring[1]) < when(ring[2]), back > .15 && back < .6, last(z) < 1.2, slap.rests], [true, true, true, true, true]);
  const pressed = make(two), hand = pressed.press({ at: [8, 16] }); hand.to([0, 0, -3]); run(pressed, 2); let inward = 0, outward = 0, rim = 0; for (let i = 2; i < pressed.at.length; i += 3) { const v = pressed.at[i]; if (v < 0) inward -= v; else outward += v; rim = Math.max(rim, v); }
  check('flesh: pressed in at one place it comes out around it', [at(pressed, 8, 16, 2) < -2.4, rim > .15, outward > inward * .1, at(pressed, 8, 8) < -.1], [true, true, true, true]);
  hand.free(); const after = run(pressed, 4, () => still, () => down, 60, (b) => at(b, 8, 16, 2)); check('flesh: let go, it springs back too far and comes to rest as drawn', [Math.max(...after) > .3, pressed.rests, top(pressed.at)], [true, true, 0]);
  const flat = make(one, { free: cells(28, (x, y) => (x > 13 ? one.free[y * 28 + x] : 0)) }); run(flat, 1, sway); check('flesh: what is held fast does not move', flat.at.every((v, i) => v === 0 || Math.floor(i / 3) % 28 > 13), true);

  let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)], broken = [];
  for (let k = 0; k < 40; k++) {
    const N = pick([8, 12, 20]), neck = rnd() < .5, o = { w: N, h: N, hz: pick([.5, 2, 8]), damp: pick([.05, .2, 1]), ripple: pick([0, .5, .98]), firm: pick([0, 1, 4]), most: pick([1, 6]), drawn: pick([[0, 0], [0, 1]]), free: cells(N, (x, y) => (Math.hypot(x - N / 2 + .5, y - N / 2 + .5) < N * .45 && (!neck || Math.abs(y - N / 2) > 2 || Math.abs(x - N / 2) < 1.2) ? 1 : 0)), hold: cells(N, () => .2 + rnd() * 3), thick: cells(N, () => rnd() * 9), joined: cells(N, (x) => (Math.abs(x - N / 2) < 1 ? pick([0, .2, 1]) : 1)) }, b = fleshOf(o); let far = 0;
    for (let i = 0, p = null; i < 60; i++) { if (rnd() < .2) b.hit({ at: [rnd() * N, rnd() * N], to: [rnd() - .5, rnd() - .5, -1], hard: 2 }); if (i === 10) p = b.press({ at: [N / 2, N / 3] }); if (i > 10 && i < 40) p.to([rnd() * 80 - 40, rnd() * 80 - 40, -20]); if (i === 40) p.free(); b.step(pick([1 / 120, 1 / 60, 1 / 30, .1, .39, 2, 0, NaN]), [rnd() * 6, i % 7 ? rnd() * 6 : NaN, rnd() * .3], [rnd() - .5, rnd()]); far = Math.max(far, b.at.reduce((m, v) => (v === v ? Math.max(m, Math.abs(v)) : 1e9), 0)); }
    for (let i = 0; i < 300 + 40 / o.hz / o.damp && (i < 5 || !b.rests); i++) b.step(.1, still, o.drawn); if (!(far < 60 + 25 * o.most) || !b.rests || top(b.at)) broken.push([k, far, b.rests, top(b.at)]);
  }
  check('flesh: no choice, blow, hand or gap shakes it to pieces, and it always comes to rest', broken, []);
  env.done();
};
