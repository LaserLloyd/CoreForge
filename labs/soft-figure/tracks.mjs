/* What hips and chest do in each move, 60 pictures a second, out of the benches beside this one: the recorded walk, the run as measured on runners, the hop.
   track(name, body) gives { name, frames: [{ hips: { R, d }, chest: { R, d }, strike, phase }], from: the picture from which the trunk stands still, hard } */
import { DRIVES, readWalk, sm, RX } from '../soft-sizes/moves.mjs';
import { MOVES } from '../soft-moves/moves.mjs';
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], FPS = 60, { min, max, PI, round, floor } = Math, on = (R, v) => [0, 3, 6].map((k) => R[k] * v[0] + R[k + 1] * v[1] + R[k + 2] * v[2]);
export const NAMES = ['walk', 'run', 'stop', 'hop', 'slap', 'lean', 'sit', 'lie', 'across'];
const fill = (secs, f) => Array.from({ length: round(secs * FPS) }, (_, i) => f((i + 1) / FPS));
/* turned about the hips' joint as one piece */
const about = (body, R, d = [0, 0, 0]) => { const h = body.joints.hips, c = body.joints.chest.map((v, k) => v - h[k]), t = on(R, c); return { hips: { R, d }, chest: { R, d: t.map((v, k) => v - c[k] + d[k]) } }; };
function walked(file) {
  /* five seconds of it, and how it comes to a stop by itself */
  const w = readWalk(file), from = w.stopAsked - 5 * FPS, hit = w.frames.map((f, i) => (f.strike ? [i, f.strike] : null)).filter(Boolean), one = (f, b) => ({ R: f[b].slice(0, 9), d: f[b].slice(9).map((v, k) => v - w.rest[b][k]) });
  const frames = w.frames.slice(from).map((f, n) => { const i = n + from, a = hit.filter((h) => h[0] <= i).pop() || hit[0], b = hit.find((h) => h[0] > i), t = b ? (i - a[0]) / (b[0] - a[0]) : 1; return { hips: one(f, 'hips'), chest: one(f, 'upperChest'), strike: f.strike, phase: (a[1] === 'left' ? 0 : .5) + t / 2 + .25, much: 1 - sm((i - w.stopAsked) / (w.stands - w.stopAsked)) }; });
  return { frames, from: w.stands - from, steady: [60, 5 * FPS] };
}
export function track(name, body) {
  const M = MOVES.run, two = 2 * M.T, runs = (i, end) => { const t = min(i / FPS, end), n = floor(t / M.T), q = M.pose(t), hit = i / FPS <= end && n > floor((i - 1) / FPS / M.T); return { hips: { R: q.R, d: q.p }, chest: { R: q.R, d: q.p }, strike: hit ? (n % 2 ? 'left' : 'right') : undefined, phase: t / two, much: sm(t / .8) }; };
  const made = {
    walk: () => walked('even'), filmed: () => walked('today'),
    run: () => ({ frames: Array.from({ length: 290 }, (_, i) => runs(i + 1, 9)), from: null, steady: [150, 290] }),
    stop: () => { const end = round(3.2 / two) * two; return { frames: Array.from({ length: round((end + 5) * FPS) }, (_, i) => runs(i + 1, end)), from: round(end * FPS) }; },          // as in labs/soft-moves/after.mjs
    hop: () => ({ frames: fill(5.5, (t) => { const q = DRIVES.hop.at(t); return { hips: { R: I, d: q.p }, chest: { R: I, d: q.p }, stands: true }; }), from: round(.62 * FPS) }),
    slap: () => ({ frames: fill(5.2, () => ({ ...about(body, I), stands: true })), from: round(.2 * FPS), slap: round(.2 * FPS) }),
    lean: () => ({ frames: fill(6, (t) => { const a = sm((t - .1) / .8) - sm((t - 2.6) / .8), f = about(body, RX(.45 * a)), c = about(body, RX(1.15 * a)); return { hips: f.hips, chest: c.chest, stands: true }; }), from: round(3.4 * FPS), hold: [round(.9 * FPS), round(2.6 * FPS)] }),
    sit: () => { const J = body.joints, drop = J.leftUpperLeg[1] - J.leftLowerLeg[1], top = J.leftLowerLeg[1], hard = [{ bone: 'seat', at: [0, top - .09 - .1, -.4], half: [.45, .1, .36], round: .03 }]; return { hard, frames: fill(5.5, (t) => { const a = sm((t - .1) / .9), f = about(body, RX(.35 * Math.sin(PI * a)), [0, -drop * a, -.36 * a]); return { ...f, legs: 1e-6 + PI / 2 * a, shins: 0 }; }), from: round(1 * FPS) }; },
    lie: () => { const K = body.masses.length, at = body.masses.findIndex((m) => m.name === 'leftButtock'); let low = -.1; for (let i = 0; i < body.pos.length / 3; i++) if (at >= 0 && body.W[i * K + at] > .5) low = min(low, body.pos[i * 3 + 2]); const high = .105 + .72 * max(0, -low - .105) - body.joints.hips[1], hard = [{ bone: 'floor', at: [0, -1, 0], half: [3, 1, 3], round: .05 }]; return { hard, frames: fill(6, (t) => ({ ...about(body, RX(-PI / 2 * sm((t - .1) / 1.2)), [0, high * sm((t - .1) / 1.2), 0]), lies: true })), from: round(1.3 * FPS) }; },
    across: () => ({ frames: fill(6.5, (t) => ({ ...about(body, I), across: sm((t - .1) / 1) - sm((t - 2.6) / 1), stands: true })), from: round(3.6 * FPS), hold: [round(1.1 * FPS), round(2.6 * FPS)] })
  }[name]();
  return { name, ...made };
}
