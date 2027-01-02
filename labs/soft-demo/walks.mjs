/* The chest bone of the two walks of labs/soft-walk, ten strides that run on into themselves, without the way forward. node walks.mjs <labs/soft-walk> */
import fs from 'node:fs';
export function walks(lab) {
  const out = {};
  for (const k of ['today', 'even']) { const w = JSON.parse(fs.readFileSync(`${lab}/data/walk-${k}.json`)), from = 140, n = 702, mixed = 24, at = (i) => w.frames[i].upperChest, rest = w.rest.upperChest;
    const drift = [0, 1, 2].map((a) => (at(from + n)[9 + a] - at(from)[9 + a]) / n), go = (i) => at(i).map((v, c) => (c < 9 ? v : v - rest[c - 9] - drift[c - 9] * (i - from)));
    const mid = [0, 1, 2].map((a) => { let s = 0; for (let i = 0; i < n; i++) s += go(from + i)[9 + a]; return s / n; });
    out[k] = Array.from({ length: n }, (_, i) => { const a = go(from + i), b = go(from + i - n < 0 ? from : from + i - n), t = Math.max(0, (i - (n - mixed)) / mixed), early = i >= n - mixed ? go(from + i - n) : a, s = t * t * (3 - 2 * t); return a.map((v, c) => +((v + (early[c] - v) * s) - (c < 9 ? 0 : mid[c - 9])).toFixed(5)); }); }
  return out;
}
