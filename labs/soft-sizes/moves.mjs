// How what carries a soft part moves in these checks: made-up moves, and the two walks of ../soft-walk. Seconds in, a turn R and a place p out.
import fs from 'node:fs'; import { kitOf } from '../../tests/run/kit.mjs';
const { sin, cos, PI, min, max } = Math, cl = (v, a = 0, b = 1) => max(a, min(b, v)), cache = {};
export const sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
export const readWalk = (name) => cache[name] || (cache[name] = JSON.parse(fs.readFileSync(new URL(`../soft-walk/data/walk-${name}.json`, import.meta.url), 'utf8')));
/* the engine of this checkout or of another one, straight from its source: nothing to build */
export const engineOf = (root) => kitOf(root ? { root } : {}).S.softFigure;
const mul = (A, B) => A.map((_, i) => A[(i / 3 | 0) * 3] * B[i % 3] + A[(i / 3 | 0) * 3 + 1] * B[3 + i % 3] + A[(i / 3 | 0) * 3 + 2] * B[6 + i % 3]);
export const RX = (a) => [1, 0, 0, 0, cos(a), -sin(a), 0, sin(a), cos(a)],
  RY = (a) => [cos(a), 0, sin(a), 0, 1, 0, -sin(a), 0, cos(a)], RZ = (a) => [cos(a), -sin(a), 0, sin(a), cos(a), 0, 0, 0, 1], I = RY(0), D = PI / 180;
const ease = (t) => sm(t * 2), go = (t, a, b) => sm((t - a) / (b - a));
export const DRIVES = {
  still: { secs: 2, at: () => ({ R: I, p: [0, 0, 0] }) },
  walk: { secs: 3, stop: 3, at: (t) => { const k = ease(t), w = 2 * PI * 1.9 * t; return { R: mul(RY(5 * D * k * sin(w / 2)), RZ(1.5 * D * k * sin(w / 2 + .4))), p: [.014 * k * sin(w / 2), .02 * k * sin(w), 0] }; } },
  run: { secs: 3, stop: 3, at: (t) => { const k = ease(t), w = 2 * PI * 2.7 * t; return { R: mul(RY(7 * D * k * sin(w / 2)), RZ(1.5 * D * k * sin(w / 2 + .4))), p: [.01 * k * sin(w / 2), .04 * k * sin(w), 0] }; } },
  updown: { secs: 3, stop: 3, at: (t) => ({ R: I, p: [0, .04 * ease(t) * sin(2 * PI * 2.7 * t), 0] }) },
  hop: { secs: 1.2, stop: .62, at: (t) => { const a = cl((t - .2) / .42), y = t < .2 ? -.05 * sin(PI * t / .2) : .17 * 4 * a * (1 - a); return { R: I, p: [0, t > .62 ? -.03 * sin(PI * cl((t - .62) / .2)) : y, 0] }; } },
  turn: { secs: .8, stop: .55, at: (t) => ({ R: RY(80 * D * go(t, .1, .55)), p: [0, 0, 0] }) },
  laugh: { secs: 1.6, stop: 1.6, at: (t) => { const k = sm(t * 6) * (1 - sm((t - 1.1) / .5)); return { R: RX(-1.2 * D * k * (1 + .5 * sin(2 * PI * 4.6 * t))), p: [0, .005 * k * sin(2 * PI * 4.6 * t), 0] }; } },
  lean: { secs: 2.4, at: (t) => ({ R: RX(75 * D * go(t, .1, .9)), p: [0, 0, 0] }) },
  lie: { secs: 3, at: (t) => ({ R: RX(-88 * D * go(t, .1, 1.3)), p: [0, 0, 0] }) },
  side: { secs: 3, at: (t) => ({ R: RZ(85 * D * go(t, .1, 1.1)), p: [0, 0, 0] }) }
};
/* MOVES: what it does until `stop`, then it stands; `secs` in all */
export const MOVES = {
  even: { walk: 'even', stop: 5, secs: 8.5 }, filmed: { walk: 'today', stop: 5, secs: 8.5 },
  run: { drive: 'run', stop: 3, secs: 6.5 }, turn: { drive: 'turn', stop: .55, secs: 4 },
  lean: { drive: 'lean', stop: .9, secs: 4.4 }, lie: { drive: 'lie', stop: 1.3, secs: 4.8 },
  /* walks on at 1.4 m/s and stands within .15 s */
  halt: { stop: .65, secs: 4.2, at: (t) => { const a = min(t, .5), b = max(0, min(.15, t - .5)); return { R: I, p: [0, 0, 1.4 * (a < .3 ? a * a / .6 : a - .15) + 1.4 * (b - b * b / .3)] }; } }
};
const STRIDE = 70;          // pictures a stride takes in those walks, at 60 a second
/* The bone that carries shape S, as softFigure wants it, in picture i of a move; round: a walk goes on for ever. */
export function poseAt(S, name, i, fps = 60, round = false) {
  const M = MOVES[name], t = i / fps;
  if (M.walk) {
    const w = readWalk(M.walk), stride = STRIDE, stands = !round && i >= M.stop * fps, n = 120 + (round ? i % stride : min(i, M.stop * fps - 1)), q = w.frames[n], f = q[S.bone], b = { R: f.slice(0, 9), p: f.slice(9), r: w.rest[S.bone] };
    if (round) b.p[2] += Math.floor(i / stride) * (w.frames[120 + stride][S.bone][11] - w.frames[120][S.bone][11]);
    return { b, strikes: !stands && q.strike ? { [q.strike]: true } : {} };
  }
  const d = M.drive && DRIVES[M.drive], r = [0, S.high - .15, 0], q = (d ? d.at : M.at)(d && d.stop ? min(t, d.stop) : t); return { b: { R: q.R, r, p: r.map((k, a) => k + q.p[a]) }, strikes: {} };
}
