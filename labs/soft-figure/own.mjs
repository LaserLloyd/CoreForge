/* Figures of your own: a folder with figure.json and .glb files, or a folder of such folders. Nothing in it is changed. README.md says what figure.json holds. */
import fs from 'node:fs'; import path from 'node:path'; import { readGlb, bonesOf } from '../soft-shapes/glb.js';
const POSED = { hips: 'hips', spine: 'spine', chest: 'spine', upperChest: 'chest', neck: 'neck', head: 'head' }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function listOwn(folder) { const has = (d) => fs.existsSync(path.join(d, 'figure.json')), dirs = has(folder) ? [folder] : fs.readdirSync(folder).map((d) => path.join(folder, d)).filter(has); return dirs.flatMap((d, k) => Object.entries(JSON.parse(fs.readFileSync(path.join(d, 'figure.json'), 'utf8'))).filter(([, v]) => v && v.file && v.breasts).map(([key]) => ({ dir: d, key, say: `own${k + 1}-${key}` }))); }
export function loadOwn({ dir, key, say }) {
  const all = JSON.parse(fs.readFileSync(path.join(dir, 'figure.json'), 'utf8')), F = all[key], g = readGlb(fs.readFileSync(path.join(dir, F.file))), n = g.pos.length / 3, place = Object.fromEntries(all.joints.map((j) => [j.name, j.place])), list = bonesOf(g), still = !g.joints || !list.length, joints = {};
  for (const [k, v] of Object.entries(place)) { const limb = /^(left|right)(Upper|Lower)(Arm|Leg)$|^(left|right)(Hand|Foot)$/.test(k); if (!still && limb) joints[k] = v; } Object.assign(joints, { hips: place.hips, spine: place.chest || place.spine, chest: place.upperChest || place.chest, neck: place.neck, head: place.head });
  /* each joint of the file goes with the nearest one above it that the moves know */
  const known = (i) => { while (i >= 0) { const name = list[i].name; if (/^(left|right)(Upper|Lower)(Arm|Leg)$|^(left|right)(Hand|Foot)$/.test(name)) return name; if (POSED[name]) return POSED[name]; i = list[i].parent; } return 'chest'; };
  const sides = ['left', 'right'], W = new Float32Array(n * 2); sides.forEach((s, k) => F['chest_' + s].forEach((v, i) => { W[i * 2 + k] = v; }));
  const masses = sides.map((s) => { const b = F.breasts[s], l = Math.hypot(...b.axis); return { name: s + 'Breast', kind: 'bust', bone: 'chest', centre: b.centre, radius: (1.5 * b.volume_ml * 1e-6 / Math.PI) ** (1 / 3), axis: b.axis.map((v) => v / l) }; });
  const foot = sides.map((s, k) => Math.min(...F.breasts[s].outline.map((q) => dot(q.map((v, a) => v - masses[k].centre[a]), masses[k].axis)))), names = still ? ['chest'] : list.map((_, i) => known(i));
  return { name: say, own: true, still, height: 1.65, pos: g.pos, nor: g.nor, tri: g.tri, W, masses, joints, names, on: still ? new Uint8Array(n * 4) : g.joints, much: still ? Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)) : g.weights, drawnIn: 'tight',
    /* No ribs in the file: a plane through the deepest point of the foot of each half. */
    inRibs: (p, m) => foot[m] - .015 - dot(p.map((v, a) => v - masses[m].centre[a]), masses[m].axis) };
}
