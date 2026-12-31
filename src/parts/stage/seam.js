  /* ---- Where the lips really meet ----
     The three points of a mouth give a smooth bow. The dark line on the picture runs its own way: a smirk, a muzzle, a beak. seamOf looks
     for it: in a strip around the bow, the darkest path from corner to corner that does not jump. It gives how far the path is from the
     bow at SEAMS places from the left corner to the right one, all 0 when there is no line to be seen or the mouth is open, and at the end
     how far the line can be seen to the left and to the right: a mouth opens no further than its line. */

  const SEAMS = 16;
  function seamOf(image, size, at, rest) {
    const none = new Array(SEAMS).fill(0).concat(1, 1), C = 64, R = 48, high = .34, [cx, cy, ax, ay] = at, w = ax * ax + ay * ay, k = C / 2, l = R / 2 / high; if (rest[5] + rest[6] > .06) return none;
    /* The strip, straightened: each column is moved so that the bow lies in its middle. */
    const c = canvasOf(C, R * 3), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.setTransform(k * ax / w, -l * ay / w, k * ay / w, l * ax / w, C / 2 - k * (cx * ax + cy * ay) / w, R * 1.5 - l * (cy * ax - cx * ay) / w); g.drawImage(image, 0, 0, ...size);
    const d = g.getImageData(0, 0, C, R * 3).data, bow = (x) => { const t = (x + .5 - k) / k; return rest[4] * (1 - t * t) - rest[1] * min(1, abs(t)); }, lit = (x, y) => { const i = (clamp(round(R + y + bow(x) * l), 0, R * 3 - 1) * C + x) * 4; return d[i + 3] < 128 ? 255 : lightOf(d, i); };
    const cost = [], from = []; let mean = 0;
    for (let x = 0; x < C; x++) { let own = 0; const col = []; for (let y = 0; y < R; y++) { const v = lit(x, y); col.push(v); own += v / R; } mean += own / C; cost.push(col.map((v, y) => (v - own) + 26 * ((y - R / 2) / (R / 2)) ** 2 * (1 + 3 * abs(x / k - 1) ** 4))); }
    for (let x = 1; x < C; x++) { from.push([]); for (let y = 0; y < R; y++) { let best = y, least = Infinity; for (let j = max(0, y - 2); j <= min(R - 1, y + 2); j++) { const v = cost[x - 1][j] + 5 * abs(j - y); if (v < least) { least = v; best = j; } } cost[x][y] += least; from[x - 1][y] = best; } }
    let y = cost[C - 1].indexOf(min(...cost[C - 1])), dark = 0; const path = []; for (let x = C - 1; x >= 0; x--) { path[x] = (y + .5 - R / 2) / l; dark += lit(x, y) / C; if (x) y = from[x - 1][y]; }
    if (dark > mean - 14) return none;
    /* How much darker the line is than its surroundings, and where that ends. */
    const clear = path.map((v, x) => { let own = 0; for (let j = 0; j < R; j++) own += lit(x, j) / R; return own - lit(x, v * l + R / 2 - .5); }), enough = clear.slice().sort((a, b) => a - b)[C >> 1] * .6; let a = 0, b = C - 1; while (a < C * .2 && clear[a] < enough) a++; while (b > C * .8 && clear[b] < enough) b--;
    return none.slice(0, SEAMS).map((_, i) => { const x = i / (SEAMS - 1) * (C - 1); let sum = 0, n = 0; for (let j = max(0, round(x) - 2); j <= min(C - 1, round(x) + 2); j++) { sum += path[j]; n++; } return sum / n; }).concat(1 - a / k, (b + 1) / k - 1);
  }
