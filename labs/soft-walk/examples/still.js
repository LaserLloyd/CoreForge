// The smallest engine that fits the door: nothing moves. It shows what has to be there; see SEAM.md. Copy it and fill in step().
import { cageOf } from '../engine/cage.js';
const SLOT = ['leftBreast', 'rightBreast', 'leftButtock', 'rightButtock', 'belly', 'leftThigh', 'rightThigh', 'extra'];
export function softBody(list, geoms, { height = 1.7, way = {} } = {}) {
  const set = Object.assign({ amount: 1, heavy: 1, bounce: 1, cloth: null }, way), K = list.length, masses = list.map((o) => ({ o, x: [0, 0, 0] }));
  const shares = geoms.map((g) => { const n = g.attributes.position.count, W = new Float32Array(n * K); list.forEach((o, b) => { const slot = Math.max(0, SLOT.includes(o.name) ? SLOT.indexOf(o.name) : 7), from = slot < 4 ? g.attributes._soft : g.attributes._softb; for (let i = 0; i < n; i++) W[i * K + b] = o.share ? o.share(g, i) : from ? from.array[i * 4 + slot % 4] : 0; }); return W; });
  const cage = K ? cageOf(geoms, shares, K, { space: .022 * height / 1.7 }) : null; if (cage) for (let i = 0; i < cage.m; i++) cage.out[i * 8 + 3] = cage.share[i];
  return { set, masses, cage, dents: [], get rests() { return true; }, restart() {},
    step(dt, bones, strikes = {}) { /* work out cage.out here, always through `cage.out`: the page swaps the array for a longer one */ if (cage) cage.changed = true; },
    touch(kind, at, to, { hard = 1, size } = {}) { return { on: [], deep() {}, move() {}, free() {} }; } };
}
