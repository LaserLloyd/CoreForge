/* The whole figure in a move: what the trunk does is given (tracks.mjs), arms and legs are added here. For a page and for Node.
   poser(body, track, soft) gives at(i): { bones: { name: { R, p, r } }, strikes, down } for picture i, and hard: what is hard besides the body itself.
   Arms hang, as far away as soft.reach() says (docs/parts/stage.large.md, "Poses are yours"); in `across` they are laid on the chest. */
const { sin, cos, PI, min, max, hypot, acos, atan2, sqrt, abs } = Math, cl = (v, a = 0, b = 1) => max(a, min(b, v)), sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); }, I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const RX = (a) => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a)], mul = (A, B) => A.map((_, i) => [0, 1, 2].reduce((s, k) => s + A[(i / 3 | 0) * 3 + k] * B[k * 3 + i % 3], 0)), on = (R, v) => [0, 3, 6].map((k) => R[k] * v[0] + R[k + 1] * v[1] + R[k + 2] * v[2]), back = (R, v) => [0, 1, 2].map((k) => R[k] * v[0] + R[k + 3] * v[1] + R[k + 6] * v[2]);
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = (a) => { const l = hypot(...a) || 1; return a.map((v) => v / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* the shortest turn from one way to another */
export function turn(a, b) { const v = X(a, b), c = dot(a, b); if (c < -.9999) return [-1, 0, 0, 0, 1, 0, 0, 0, -1]; const k = 1 / (1 + c), [x, y, z] = v; return [x * x * k + c, x * y * k - z, x * z * k + y, x * y * k + z, y * y * k + c, y * z * k - x, x * z * k - y, y * z * k + x, z * z * k + c]; }
const between = (a, b, t) => { const c = cl(dot(a, b), -1, 1), w = acos(c); return w < 1e-4 ? b : unit(a.map((v, i) => (sin((1 - t) * w) * v + sin(t * w) * b[i]) / sin(w))); };
/* A bar: how far a place is from it, less than 0 inside. */
export const fromBar = (p, a, b, r) => { const d = add(b, a, -1), q = add(p, a, -1), l = dot(d, d), t = l ? cl(dot(q, d) / l) : 0; return hypot(...add(q, d, -t)) - r; };
/* Elbow and hand: from the shoulder to a place, the elbow turned round that line by `swivel`. */
function bend(from, to, a, b, swivel, side) { const d = add(to, from, -1), l = hypot(...d); if (l > .995 * (a + b) || l < abs(a - b) + .02) return null; const n = d.map((v) => v / l), c = (a * a + l * l - b * b) / (2 * a * l), h = a * sqrt(1 - c * c), out = unit(add([side, 0, 0], n, -side * n[0])), up = X(n, out).map((v) => v * side), elbow = [0, 1, 2].map((k) => from[k] + n[k] * a * c + h * (out[k] * cos(swivel) + up[k] * sin(swivel))); return [unit(add(elbow, from, -1)), unit(add(to, elbow, -1)), elbow]; }
/* Where an arm lies on a chest: as near the middle as it reaches, and a fifth of a radius deep in the softest place, no more. Looked for on the figure as drawn. */
function acrossPose(body, side) {
  const J = body.joints, s = side === 'left' ? 1 : -1, from = J[side + 'UpperArm'], a = hypot(...add(J[side + 'LowerArm'], from, -1)), b = hypot(...add(J[side + 'Hand'], J[side + 'LowerArm'], -1)), K = body.masses.length, c = body.masses.findIndex((m) => m.name === side + 'Breast'), R = body.masses[c].radius, spots = [], n = body.pos.length / 3;
  for (let i = 0; i < n; i += 3) if (body.W[i * K + c] > .5 || body.W[i * K + (c ^ 1)] > .5) spots.push([body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2], body.nor[i * 3], body.nor[i * 3 + 1], body.nor[i * 3 + 2]]);
  const mid = body.masses[c].centre, front = max(...spots.map((q) => q[2])), want = .2 * R; let best = null;
  /* in the soft part: behind its skin, as deep as the nearest skin is away */
  const deepIn = (p, r) => { let d = 9, in1 = false; for (const q of spots) { const x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], l = x * x + y * y + z * z; if (l < d) { d = l; in1 = x * q[3] + y * q[4] + z * q[5] < 0; } } return (in1 ? sqrt(d) : -sqrt(d)) + r; };
  for (const x of [.02, .08, .15, .22, .3]) for (let y = mid[1] - .12; y <= from[1] + .12; y += .04) for (let z = mid[2] + .05; z <= front + .06; z += .03) for (let q = -2; q <= 2; q++) { const to = [s * x, y + (s < 0 ? -.03 : .03), z], g = bend(from, to, a, b, q * .6, s); if (!g || (abs(g[2][0]) < abs(from[0]) && g[2][2] < .1)) continue; let deep = -1; for (let k = 0; k <= 4; k++) { deep = max(deep, deepIn(add(from, g[0], a * k / 4), .04), deepIn(add(g[2], g[1], b * k / 4), .035)); } const cost = abs(deep - want) / R * 3 + x * 3 + abs(y - mid[1]); if (!best || cost < best.cost) best = { cost, deep, dirs: g.slice(0, 2), to }; }
  return best;
}
export function poser(body, track, soft = null) {
  const J = body.joints, name = track.name, arms = {}, limp = /^(lean)$/.test(name);
  for (const side of ['left', 'right']) if (J[side + 'UpperArm']) {
    const s = side === 'left' ? 1 : -1, up = J[side + 'UpperArm'], low = J[side + 'LowerArm'], hand = J[side + 'Hand'], rest = [unit(add(low, up, -1)), unit(add(hand, low, -1))], long = hypot(...add(low, up, -1)) + hypot(...add(hand, low, -1));
    const far = soft && soft.reach ? soft.reach([up[1] - long, up[1]])[side] : .2, apart = max(0, far + .05 - abs(up[0])), out = max(cl(atan2(apart, .33 * long), .12, .9), rest[0][1] < -.7 ? atan2(abs(rest[0][0]), -rest[0][1]) : 0);
    arms[side] = { s, up, low, hand, rest, out, across: name === 'across' ? acrossPose(body, side) : null };
  }
  /* A swing forward is less than 0 about x. */
  const hang = (A, swing, elbow) => { const a = A.out, d = [A.s * sin(a), -cos(a), 0], e = [A.s * sin(a) * .55, -cos(a * .55), 0]; return [unit(on(RX(swing), d)), unit(on(RX(swing + elbow), e))]; };
  return { hard: track.hard || [], arms, at(i) {
    const f = track.frames[min(i, track.frames.length - 1)], bones = {}, put = (n, R, p) => { bones[n] = { R, p, r: J[n] }; }, go = (b, n) => add(bones[b].p, on(bones[b].R, add(J[n], bones[b].r, -1)));
    put('hips', f.hips.R, add(J.hips, f.hips.d)); put('chest', f.chest.R, add(J.chest, f.chest.d));
    /* between the two: half of either */
    { const A = f.hips.R, B = f.chest.R, x = unit([0, 3, 6].map((k) => A[k] + B[k])), y0 = [1, 4, 7].map((k) => A[k] + B[k]), y = unit(add(y0, x, -dot(x, y0))), z = X(x, y), R = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], a = go('hips', 'spine'), b = add(bones.chest.p, on(B, add(J.spine, J.chest, -1))); put('spine', R, a.map((v, k) => (v + b[k]) / 2)); }
    for (const n of ['neck', 'head']) put(n, f.chest.R, go('chest', n));
    const w = f.phase == null ? 0 : sin(2 * PI * f.phase), run = name === 'run' || name === 'stop', k = f.much ?? 1;
    for (const side of Object.keys(arms)) {
      const A = arms[side]; let d = hang(A, (A.s > 0 ? 1 : -1) * w * k * (run ? .6 : .35), -(run ? 1.5 * k : .25));
      if (A.across) { const t = f.across || 0, mid = [unit([A.s * .75, .25, .7]), unit([A.s * .2, .15, 1])], [h, q] = t < .5 ? [d, mid] : [mid, A.across.dirs], e = sm(t < .5 ? t * 2 : t * 2 - 1); d = d.map((_, n) => between(h[n], q[n], e)); }
      /* bent over, arms hang down by themselves */
      const C = f.chest.R, free = limp ? d.map((v) => unit(back(C, [v[0], v[1], 0]))) : d, R1 = mul(C, turn(A.rest[0], free[0])), R2 = mul(C, turn(A.rest[1], free[1]));
      put(side + 'UpperArm', R1, go('chest', side + 'UpperArm')); put(side + 'LowerArm', R2, go(side + 'UpperArm', side + 'LowerArm')); put(side + 'Hand', R2, go(side + 'LowerArm', side + 'Hand'));
      if (J[side + 'UpperLeg']) { const s = A.s * w * k, H = f.hips.R, a = f.legs ?? 0, thigh = mul(a ? I : H, RX(-a + s * (run ? .6 : .4))), shin = f.legs ? RX(f.shins ?? 0) : mul(H, RX(run ? max(0, .5 * k + s * .9) : max(0, s * .5))); put(side + 'UpperLeg', f.stands ? I : thigh, go('hips', side + 'UpperLeg')); put(side + 'LowerLeg', f.stands ? I : f.lies ? thigh : shin, go(side + 'UpperLeg', side + 'LowerLeg')); if (f.lies) { bones[side + 'UpperLeg'].R = H; bones[side + 'LowerLeg'].R = H; bones[side + 'LowerLeg'].p = go(side + 'UpperLeg', side + 'LowerLeg'); } put(side + 'Foot', bones[side + 'LowerLeg'].R, go(side + 'LowerLeg', side + 'Foot')); }
    }
    for (const b of track.hard || []) bones[b.bone] = { R: I, p: [0, 0, 0], r: [0, 0, 0] };
    return { bones, strikes: f.strike ? { [f.strike]: true } : {}, frame: f };
  } };
}
/* The skin as the bones carry it. */
export function carry(body, rest, bones, out = new Float32Array(rest.length)) { const M = body.names.map((n) => { const b = bones[n] || bones.chest, t = add(b.p, on(b.R, b.r), -1); return [...b.R, ...t]; }), { on: who, much } = body; for (let i = 0; i < rest.length / 3; i++) { const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2]; let a = 0, b = 0, c = 0; for (let k = i * 4; k < i * 4 + 4; k++) { const w = much[k]; if (!w) continue; const m = M[who[k]]; a += w * (m[0] * x + m[1] * y + m[2] * z + m[9]); b += w * (m[3] * x + m[4] * y + m[5] * z + m[10]); c += w * (m[6] * x + m[7] * y + m[8] * z + m[11]); } out[i * 3] = a; out[i * 3 + 1] = b; out[i * 3 + 2] = c; } return out; }
