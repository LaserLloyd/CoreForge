/* How a soft part of `softFigure` moves on a trunk that moves as measured walkers and runners do. Plain half balls on a board: no figure, no
   picture, no browser, nothing to install. README.md beside this file says what each test and number means.

     node moves.mjs [--test range,free,sag,size,rate,parts,acts,press] [--kinds bust,buttocks] [--ml 200,350,500] [--covers bare,bra]
                    [--set '{"gainSide":1}'] [--way '{"real":1}'] [--root <another checkout>] [--json out.json] */
import { pathToFileURL } from 'node:url'; import path from 'node:path'; import fs from 'node:fs'; import { ROOT } from '../../tests/run/kit.mjs'; import { performance } from 'node:perf_hooks';
const args = {}; for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const { sin, cos, PI, max, min, hypot, sqrt, abs, log } = Math, D = PI / 180;
const root = path.resolve(args.root || ROOT);
const { kitOf } = await import(pathToFileURL(path.join(root, 'tests/run/kit.mjs')).href);
export const softFigure = kitOf({ root }).S.softFigure;
const SET = args.set ? JSON.parse(args.set) : null, WAY = args.way ? JSON.parse(args.way) : {};          // numbers of every mass, and of the whole figure
const mul = (A, B) => A.map((_, i) => [0, 1, 2].reduce((s, k) => s + A[(i / 3 | 0) * 3 + k] * B[k * 3 + i % 3], 0));
export const RX = (a) => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a)], RY = (a) => [cos(a), 0, sin(a), 0, 1, 0, -sin(a), 0, cos(a)], RZ = (a) => [cos(a), -sin(a), 0, sin(a), cos(a), 0, 0, 0, 1];
export const radiusOf = (ml) => (1.5 * ml * 1e-6 / PI) ** (1 / 3);          // half a ball that holds as much

/* ---- Plain shapes: half a ball each, flat side on the body, its share fading to nothing over the outer part. ---- */
const KINDS = {
  bust: { names: ['leftBreast', 'rightBreast'], bone: 'chest', at: [.085, 1.25, 0], way: 1 },
  buttocks: { names: ['leftButtock', 'rightButtock'], bone: 'hips', at: [.085, .95, 0], way: -1 },
  belly: { names: ['belly'], bone: 'hips', at: [0, 1.05, 0], way: 1 },
  thigh: { names: ['leftThigh', 'rightThigh'], bone: 'hips', at: [.085, .75, 0], way: 1 }
};
export function shapes(list, rings = 14, round = 28) {
  const pos = [], nor = [], tri = [], own = [], masses = [], tips = [], span = [];
  list.forEach(({ kind, R, material, set, more, flat = 1 }) => {
    const K = KINDS[kind], two = K.names.length > 1;
    K.names.forEach((name, k) => {
      const s = two ? (k ? -1 : 1) : 0, cx = s * max(K.at[0], R + .002), c = [cx, K.at[1], K.at[2]], n = masses.length, first = pos.length / 3;
      for (let j = 0; j <= rings; j++) {
        const t = PI / 2 * j / rings;
        for (let i = 0; i < (j ? round : 1); i++) {
          const a = i / round * 2 * PI, u = [sin(t) * cos(a), sin(t) * sin(a), cos(t) * flat];
          pos.push(c[0] + R * u[0], c[1] + R * u[1], c[2] + K.way * R * u[2]); nor.push(u[0], u[1], K.way * u[2]);
          const e = min(1, (1 - j / rings) * 2); own.push([n, j === rings ? 0 : e * e * (3 - 2 * e)]);
        }
      }
      const id = (j, i) => (j ? first + 1 + (j - 1) * round + i % round : first), add = (...q) => tri.push(...(K.way > 0 ? q : [q[0], q[2], q[1]]));
      for (let j = 0; j < rings; j++) for (let i = 0; i < round; i++) { if (j) add(id(j, i), id(j + 1, i), id(j + 1, i + 1)), add(id(j, i), id(j + 1, i + 1), id(j, i + 1)); else add(id(0, 0), id(1, i), id(1, i + 1)); }
      tips.push(first); span.push([first, pos.length / 3, rings, round]);
      masses.push({ name, kind, bone: K.bone, centre: c, radius: R, axis: [s * .1, 0, K.way], material, ...(set || SET ? { set: { ...SET, ...set } } : {}), ...(more || {}) });
    });
  });
  const W = []; own.forEach(([n, w]) => { for (let q = 0; q < masses.length; q++) W.push(q === n ? w : 0); });
  return { masses, tips, span, places: { pos: Float32Array.from(pos), nor: Float32Array.from(nor), W: Float32Array.from(W), tri: Uint32Array.from(tri) } };
}

/* ---- How a trunk moves, from measurements (README.md). Time in, { R, p } out; strike(t0, t1): which heel landed. ---- */
const RUN = (() => {          // thrown up and caught: weight while in the air, half a sine of push on the ground; the contact time gives the height
  const T = 60 / 164, g = 9.81, N = 2000, of = (tc) => {
    const h = T / N, a = Array.from({ length: N }, (_, i) => { const t = i * h; return (t < tc ? PI / 2 * T / tc * g * sin(PI * t / tc) : 0) - g; });
    let v = 0, y = 0; const V = [], Y = []; a.forEach((q) => { v += q * h; V.push(v); }); const mv = V.reduce((s, q) => s + q, 0) / N; V.forEach((q) => { y += (q - mv) * h; Y.push(y); });
    return { tc, Y, wide: max(...Y) - min(...Y) };
  };
  let lo = .1, hi = T; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (of(m).wide > .073) lo = m; else hi = m; }
  return { ...of(lo), T, at(t) { const u = ((t / T) % 1 + 1) % 1 * N, i = u | 0; return this.Y[i] + (this.Y[(i + 1) % N] - this.Y[i]) * (u - i); } };
})();
const ease = (t) => { const k = min(1, max(0, t / .8)); return k * k * (3 - 2 * k); };
export const MOVES = {
  /* 1.4 m/s, 115 steps a minute: 32 mm up and down, lowest just after the heel, 40 mm from side to side; turns 8, leans 5 to the side and 3 to the front */
  walk: { T: 60 / 115, pose(t) { const w = 2 * PI / this.T, k = ease(t); return { R: mul(RY(4 * D * k * sin(w * t / 2)), mul(RZ(2.5 * D * k * sin(w * t / 2 + .5)), RX(1.5 * D * k * sin(w * t)))), p: [.02 * k * sin(w * t / 2), .016 * k * (-cos(w * (t - .06)) + .12 * sin(2 * w * t)), .01 * k * sin(w * t)] }; } },
  /* 2.8 m/s, 164 steps a minute: 73 mm, thrown and caught; turns 27, leans 6 to the side and 7.5 to the front */
  run: { T: RUN.T, pose(t) { const w = 2 * PI / this.T, k = ease(t); return { R: mul(RY(13.5 * D * k * sin(w * t / 2)), mul(RZ(3 * D * k * sin(w * t / 2 + .5)), RX(3.75 * D * k * sin(w * t)))), p: [.01 * k * sin(w * t / 2), RUN.at(t) * k, .008 * k * sin(w * t)] }; } }
};
const strikeOf = (M, a, b) => { const n = Math.floor(b / M.T); return n > Math.floor(a / M.T) ? { [n % 2 ? 'left' : 'right']: true } : {}; };
const bonesOf = (q) => { const o = {}; for (const [name, r] of [['chest', [0, 1.15, -.05]], ['hips', [0, .95, -.05]]]) o[name] = { R: q.R, r, p: r.map((v, k) => v + q.p[k]) }; return o; };
export const figure = (S, way, body = null) => softFigure(S.masses, { ...S.places }, { height: 1.7, way: { ...WAY, ...way }, body });
const wide = (l) => max(...l) - min(...l);

/* Walks or runs until it is the same every stride, then watches four strides. Millimetres, against the trunk. */
export function range(S, name, { fps = 120, way, strikes = true, secs, jitter = 0 } = {}) {
  const M = MOVES[name], s = figure(S, way), stride = 2 * M.T, warm = Math.ceil(3.2 / stride) * stride, end = secs || warm + 4 * stride, logs = S.tips.map(() => []), trunk = [], ticks = []; let t = 0, seed = 7;
  const above = S.span.map(([a, , rings, round]) => a + 1 + (Math.round(rings * .72) - 1) * round + round / 4);
  const under = S.span.map(([a, , rings, round]) => a + 1 + (Math.round(rings * .72) - 1) * round + round * 3 / 4), E = [], F = [];
  while (t < end) {
    seed = (seed * 16807) % 2147483647; const dt = 1 / fps * (1 + jitter * (seed / 2147483647 * 2 - 1)), a = t; t += dt;
    const q = M.pose(t), t0 = performance.now(); const u = s.step(dt, bonesOf(q), strikes ? strikeOf(M, a, t) : {}); ticks.push(performance.now() - t0);
    if (t < warm) continue;
    trunk.push([t, ...q.p]); S.tips.forEach((e, k) => logs[k].push([t, u[e * 3] * 1e3, u[e * 3 + 1] * 1e3, u[e * 3 + 2] * 1e3])); E.push(u[above[0] * 3 + 1] * 1e3); F.push(u[under[0] * 3 + 1] * 1e3);
  }
  const of = (L) => {
    const r = { ml: wide(L.map((q) => q[1])), v: wide(L.map((q) => q[2])), ap: wide(L.map((q) => q[3])) };
    const V = [], A = []; for (let i = 1; i < L.length; i++) V.push((L[i][2] - L[i - 1][2]) / (L[i][0] - L[i - 1][0]) / 1e3);
    for (let i = 1; i < V.length; i++) A.push((V[i] - V[i - 1]) * fps);
    r.up = max(...V); r.down = -min(...V); r.catch = max(...A); r.throw = -min(...A);
    /* when in a step it is lowest against the trunk, and how much later than the trunk is: as a share of a step */
    const best = (f, X) => { let b = 0, a = 1e9; for (let i = 0; i < X.length; i++) { const v = f(X[i]); if (v < a) [a, b] = [v, X[i][0]]; } return b; };
    const bin = (X, k) => { let re = 0, im = 0; X.forEach((q) => { const w = 2 * PI * q[0] / M.T; re += q[k] * cos(w); im += q[k] * sin(w); }); return Math.atan2(im, re); };
    r.lag = (((bin(L, 2) - bin(trunk, 2)) / 2 / PI) % 1 + 1) % 1;          // 0 in step with the trunk, .5 against it
    const one = (k, n) => { let re = 0, im = 0; L.forEach((q) => { const w = PI * n * q[0] / M.T; re += q[k] * cos(w); im += q[k] * sin(w); }); return 2 * hypot(re, im) / L.length; };
    r.eight = one(1, 1) / max(1e-6, one(1, 1) + one(1, 2));          // share of its sideways movement that comes once a stride: near 1 draws an eight or a bow
    return r;
  };
  const all = logs.map(of); ticks.sort((a, b) => a - b);
  return { ...all[0], other: all[1], upper: wide(E), lower: wide(F), ms: ticks[ticks.length >> 1], worst: ticks[Math.floor(ticks.length * .98)], logs, trunk };
}
/* The trunk is jerked `kick` m/s upwards and stands: how it swings out. */
export function free(S, { kick = .5, way, fps = 240, dir = [0, 1, 0], move = 1 } = {}) {
  const s = figure(S, way), go = 1 / 30, L = []; let t = 0;
  const at = (t) => { const k = t <= 0 ? 0 : t >= 2 * go ? 1 : t / 2 / go; return kick * go * (k - sin(2 * PI * k) / 2 / PI) * 2; };
  for (let i = 0; i < 20; i++) s.step(1 / fps, bonesOf({ R: RX(0), p: [0, 0, 0] }));
  for (let i = 1; i <= 4 * fps; i++) { t = i / fps; const u = s.step(1 / fps, bonesOf({ R: RX(0), p: dir.map((v) => v * at(t)) })), e = S.tips[0] * 3; L.push([t, dir.reduce((q, v, k) => q + v * u[e + k], 0) * 1e3]); }
  const end = L[L.length - 1][1], y = L.map((q) => q[1] - end), peaks = [], zero = [];
  for (let i = 1; i < y.length - 1; i++) { if ((y[i] - y[i - 1]) * (y[i + 1] - y[i]) < 0 && abs(y[i]) > .15) peaks.push([L[i][0], y[i]]); if (y[i] * y[i - 1] < 0) zero.push(L[i][0]); }
  const r = peaks.length > 2 ? abs(peaks[2][1] / peaks[0][1]) : 0, hz = peaks.length > 2 ? 1 / (peaks[2][0] - peaks[0][0]) : peaks.length > 1 ? .5 / (peaks[1][0] - peaks[0][0]) : 0;
  const half = peaks.length > 1 ? abs(peaks[1][1] / peaks[0][1]) : 0, d = r ? -log(r) / 2 / PI : half ? -log(half) / PI : 1;
  let still = 0; y.forEach((v, i) => { if (abs(v) > 1) still = L[i][0]; });
  return { first: peaks[0] ? abs(peaks[0][1]) : 0, hz, damp: d / sqrt(1 + d * d), next: r, half, still, peaks: peaks.slice(0, 7).map((q) => q.map((v) => +v.toFixed(3))), L };
}
/* Where it settles when weight pulls another way; told against standing. */
export function lies(S, R, { way, gravity = [0, -1, 0], secs = 4, arms } = {}) {
  const s = figure(S, way, arms && arms.body); let u;
  for (let i = 0; i < secs * 60; i++) { const k = min(1, i / 60), q = { R: R(k), p: [0, 0, 0] }, b = bonesOf(q); if (arms) Object.assign(b, arms.at(k)); u = s.step(1 / 60, b, {}, gravity); }
  return S.tips.map((e) => [0, 1, 2].map((k) => u[e * 3 + k] * 1e3));
}
export const fmt = (v, d = 0, l = 4) => (Number.isFinite(v) ? v.toFixed(d) : '-').padStart(l);
const out = {}, list = (k, d) => (args[k] ? args[k].split(',') : d), want = list('test', ['range', 'free', 'sag', 'size']), mls = list('ml', ['200', '350', '500', '800']).map(Number), covers = list('covers', ['bare', 'tight', 'bra', 'sport']);
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const kinds = list('kinds', ['bust', 'buttocks', 'thigh', 'belly']);
  if (want.includes('range')) { console.log('RANGE, mm against the trunk, up-down / side / front | fastest up, down m/s | catch, throw m/s² | lag (share of a step) | side once a stride | upper, lower edge');
    for (const kind of kinds) for (const ml of kind === 'bust' ? mls : [500]) for (const move of ['walk', 'run']) for (const material of kind === 'bust' ? covers : ['bare', 'tight']) {
      const r = range(shapes([{ kind, R: radiusOf(ml), material }]), move); out[[kind, ml, move, material].join()] = { ...r, logs: 0, trunk: 0 };
      console.log(`${kind.padEnd(8)} ${fmt(ml)} ml ${move.padEnd(4)} ${material.padEnd(5)} | ${fmt(r.v, 1)} ${fmt(r.ml, 1)} ${fmt(r.ap, 1)} | ${fmt(r.up, 2)} ${fmt(r.down, 2)} | ${fmt(r.catch, 1, 5)} ${fmt(r.throw, 1, 5)} | ${fmt(r.lag, 2)} | ${fmt(r.eight, 2)} | ${fmt(r.upper, 1)} ${fmt(r.lower, 1)}`); } }
  if (want.includes('free')) { console.log('\nFREE, a jerk of the trunk, then still: first swing mm | swings a second | damping ratio | next swing the same way, share of the first | still (1 mm) after s');
    for (const kind of kinds) for (const ml of kind === 'bust' ? mls : [500]) for (const kick of [.2, .6, 1.2]) { const r = free(shapes([{ kind, R: radiusOf(ml), material: 'bare' }]), { kick }); out[['free', kind, ml, kick].join()] = { ...r, L: 0 }; console.log(`${kind.padEnd(8)} ${fmt(ml)} ml ${kick} m/s | ${fmt(r.first, 1)} | ${fmt(r.hz, 2)} | ${fmt(r.damp, 2)} | ${fmt(r.next, 2)} ${fmt(r.half, 2)} | ${fmt(r.still, 2)}`); } }
  if (want.includes('sag')) { console.log('\nSAG, mm at the tip told against standing (side is outwards, up, front):');
    for (const kind of kinds) for (const ml of kind === 'bust' ? mls : [500]) { const S = shapes([{ kind, R: radiusOf(ml), material: 'bare' }]); const a = { 'no weight': lies(S, () => RX(0), { gravity: [0, 0, 0] }), 'face down': lies(S, (k) => RX(90 * D * k)), 'on the back': lies(S, (k) => RX(-90 * D * k)), 'bent 45': lies(S, (k) => RX(45 * D * k)), 'upside down': lies(S, (k) => RX(180 * D * k)) }; out[['sag', kind, ml].join()] = a; console.log(`${kind.padEnd(8)} ${fmt(ml)} ml | ${Object.entries(a).map(([n, q]) => `${n}: ${q[0].map((v) => fmt(v, 1)).join(' ')}`).join(' | ')}`); } }
  if (want.includes('size')) { console.log('\nSIZE, very large, mm: run and walk up-down / side / front, as a share of the radius; free swing');
    for (const R of [60, 80, 120, 160, 240, 320, 450]) { const row = []; for (const real of [0, 1]) { const S = shapes([{ kind: 'bust', R: R / 1e3, material: 'bare' }]), way = { real }, w = range(S, 'walk', { way, fps: 60 }), r = range(S, 'run', { way, fps: 60 }), f = free(S, { way, kick: .6 }); out[['size', R, real].join()] = { w: { ...w, logs: 0, trunk: 0 }, r: { ...r, logs: 0, trunk: 0 }, f: { ...f, L: 0 } }; row.push(`real ${real}: walk ${fmt(w.v)} ${fmt(w.ml)} ${fmt(w.ap)} run ${fmt(r.v)} ${fmt(r.ml)} ${fmt(r.ap)} swing ${fmt(f.hz, 2)}/s damp ${fmt(f.damp, 2)} still ${fmt(f.still, 2)} s, ${fmt(w.ms, 2)} ms`); } console.log(`${fmt(R)} mm | ${row.join(' | ')}`); } }
  const one = (kind, ml, material = 'bare') => shapes([{ kind, R: radiusOf(ml), material }]), still1 = { R: RX(0), p: [0, 0, 0] };
  if (want.includes('rate')) { console.log('\nRATE, a run, bare chest of 350 ml: pictures a second, how uneven | up-down / side / front | ms a picture, slowest 2 %');
    for (const [fps, jitter] of [[15, 0], [24, 0], [30, 0], [60, 0], [60, .5], [120, 0]]) { const r = range(one('bust', 350), 'run', { fps, jitter }); console.log(`${fmt(fps)} ${jitter} | ${fmt(r.v, 1)} ${fmt(r.ml, 1)} ${fmt(r.ap, 1)} | ${fmt(r.ms, 2)} ${fmt(r.worst, 2)}`); } }
  if (want.includes('parts')) { console.log('\nPARTS, a dressed figure: chest, buttocks, thighs, belly at once, ms a picture, slowest 2 %');
    for (const [name, a, b] of [['all in layers', {}, {}], ['chest in layers, rest in columns', {}, { layers: false }], ['all in columns', { layers: false }, { layers: false }]]) { const r = range(shapes([['bust', 350, 'bra', a], ['buttocks', 450, 'tight', b], ['thigh', 300, 'tight', b], ['belly', 150, 'tight', b]].map(([kind, ml, material, set]) => ({ kind, R: radiusOf(ml), material, set }))), 'run', { fps: 60 }); console.log(`${name.padEnd(34)} ${fmt(r.ms, 2)} ${fmt(r.worst, 2)}`); } }
  if (want.includes('acts')) { console.log('\nACTS, bare, mm at the tip: side / up-down / front, and how long after the trunk stops it moves over 1 mm');
    const sm = (k) => { k = min(1, max(0, k)); return k * k * (3 - 2 * k); };
    const jump = (h) => { const v = sqrt(2 * 9.81 * h), up = .2, air = 2 * v / 9.81, land = .22, all = .3 + up + air + land + .5; return [(t) => { t -= .3; let y; if (t <= 0) y = -v * up / 2 * sm((t + .3) / .3); else if (t < up) y = v * t * t / 2 / up - v * up / 2; else if (t < up + air) { const a = t - up; y = v * a - 4.905 * a * a; } else if (t < up + air + land) { const a = t - up - air; y = -v * a + v * a * a / 2 / land; } else y = -v * land / 2 * (1 - sm((t - up - air - land) / .5)); return { R: RX(0), p: [0, y, 0] }; }, all]; };
    const sway = (a, hz) => [(t) => { const k = sm(t) * (1 - sm((t - 4) / .4)), q = k * sin(2 * PI * hz * t); return { R: RZ(6 * D * q), p: [a * q, 0, 0] }; }, 4.4];
    const acts = { 'hop .1 m': jump(.1), 'jump .3 m': jump(.3), 'sway 60 mm, 1 a second': sway(.03, 1), 'slow sway 60 mm, .5 a second': sway(.03, .5), 'twist 60 in .5 s': [(t) => ({ R: RY(60 * D * sm((t - .3) / .5)), p: [0, 0, 0] }), .8], 'drop 40 mm in .15 s': [(t) => ({ R: RX(0), p: [0, -.04 * sm((t - .3) / .15), 0] }), .45] };
    for (const kind of kinds.filter((k) => k === 'bust' || k === 'buttocks')) { const S = one(kind, 400); for (const [name, [pose, stop]] of Object.entries(acts)) { const s = figure(S), L = []; for (let i = 1; i <= (stop + 2) * 120; i++) { const u = s.step(1 / 120, bonesOf(pose(i / 120))), e = S.tips[0] * 3; L.push([0, 1, 2].map((k) => u[e + k] * 1e3)); }
      const end = L[L.length - 1]; let last = 0; L.forEach((q, i) => { if (hypot(...q.map((v, k) => v - end[k])) > 1) last = i / 120; }); console.log(`${kind.padEnd(8)} ${name.padEnd(30)} ${[0, 1, 2].map((k) => fmt(wide(L.map((q) => q[k])), 1)).join(' ')} | ${fmt(max(0, last - stop), 2)} s`); } } }
  if (want.includes('press')) { console.log('\nPRESS, a touch straight in at the tip: how deep, what comes out elsewhere, when it is back within 1 mm of rest');
    for (const kind of kinds.filter((k) => k === 'bust' || k === 'buttocks')) for (const how of ['press', 'poke', 'slap']) { const S = one(kind, 400), s = figure(S), e = S.tips[0] * 3, N = S.places.nor, way = -S.masses[0].axis[2]; for (let i = 0; i < 20; i++) s.step(1 / 60, bonesOf(still1));
      const h = s.touch(how, [0, 1, 2].map((k) => S.places.pos[e + k]), [0, 0, way]); let deep = 0, bulge = 0, back = 0; const look = (i) => { const u = s.step(1 / 60, bonesOf(still1)); deep = max(deep, way * u[e + 2] * 1e3); for (let j = S.span[0][0] * 3; j < S.span[0][1] * 3; j += 3) bulge = max(bulge, (u[j] * N[j] + u[j + 1] * N[j + 1] + u[j + 2] * N[j + 2]) * 1e3); if (i >= 0 && abs(u[e + 2]) > 1e-3) back = (i + 1) / 60; };
      if (h && h.free && how === 'press') { for (let i = 0; i < 90; i++) look(-1); h.free(); } for (let i = 0; i < 240; i++) look(i); console.log(`${kind.padEnd(8)} ${how.padEnd(6)} deep ${fmt(deep, 1)} of ${fmt(radiusOf(400) * 1e3)} | out ${fmt(bulge, 1)} | back after ${fmt(back, 2)} s`); } }
  if (args.json) fs.writeFileSync(args.json, JSON.stringify(out));
}
