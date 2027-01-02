/* A small picture maker: triangles with depth and soft light into plain bytes, so a page and Node draw the very same dots. */
(function (g) {
  const { max, min, floor, ceil, hypot, round } = Math;
  /* turn: how the camera has gone round, in radians. Gives Uint8ClampedArray RGBA. */
  g.paintBody = function (out, n, P, T, N, { turn = 0, pitch = 0, middle = [0, 1.25, 0], high = .62, colour = [92, 128, 150], lines = null, ground = [246, 244, 240], wire = null, fine = 2 } = {}) {
    const S = fine, m = n * S, Z = paintBody.Z && paintBody.Z.length === m * m ? paintBody.Z : (paintBody.Z = new Float32Array(m * m)), C = paintBody.C && paintBody.C.length === m * m * 3 ? paintBody.C : (paintBody.C = new Float32Array(m * m * 3));
    Z.fill(-1e9); const c = Math.cos(turn), s = Math.sin(turn), cp = Math.cos(pitch), sp = Math.sin(pitch), k = m / high, V = new Float32Array(P.length), Q = new Float32Array(P.length);
    for (let i = 0; i < P.length; i += 3) { const x = P[i] - middle[0], y = P[i + 1] - middle[1], z = P[i + 2] - middle[2], a = x * c + z * s, b = -x * s + z * c; V[i] = m / 2 + a * k; V[i + 1] = m / 2 - (y * cp - b * sp) * k; V[i + 2] = y * sp + b * cp; const nx = N[i] * c + N[i + 2] * s, nb = -N[i] * s + N[i + 2] * c; Q[i] = nx; Q[i + 1] = N[i + 1] * cp - nb * sp; Q[i + 2] = N[i + 1] * sp + nb * cp; }
    const L = [-.45, .62, .64];
    for (let i = 0; i < m * m * 3; i += 3) { C[i] = ground[0]; C[i + 1] = ground[1]; C[i + 2] = ground[2]; }
    for (let t = 0; t < T.length; t += 3) {
      const a = T[t] * 3, b = T[t + 1] * 3, d = T[t + 2] * 3, x0 = V[a], y0 = V[a + 1], x1 = V[b], y1 = V[b + 1], x2 = V[d], y2 = V[d + 1], area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
      if (area >= 0) continue;
      const l = max(0, ceil(min(x0, x1, x2) - .5)), r = min(m - 1, floor(max(x0, x1, x2) - .5)), u = max(0, ceil(min(y0, y1, y2) - .5)), w = min(m - 1, floor(max(y0, y1, y2) - .5));
      for (let y = u; y <= w; y++) for (let x = l; x <= r; x++) {
        const px = x + .5, py = y + .5, e1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) / area, e2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) / area, e0 = 1 - e1 - e2;
        if (e0 < -1e-4 || e1 < -1e-4 || e2 < -1e-4) continue;
        const z = e0 * V[a + 2] + e1 * V[b + 2] + e2 * V[d + 2], i = y * m + x; if (z <= Z[i]) continue; Z[i] = z;
        let nx = e0 * Q[a] + e1 * Q[b] + e2 * Q[d], ny = e0 * Q[a + 1] + e1 * Q[b + 1] + e2 * Q[d + 1], nz = e0 * Q[a + 2] + e1 * Q[b + 2] + e2 * Q[d + 2]; const q = hypot(nx, ny, nz) || 1; nx /= q; ny /= q; nz /= q;
        const lit = max(0, nx * L[0] + ny * L[1] + nz * L[2]), back = max(0, nx * .7 - ny * .1 + nz * .3) * .22, rim = (1 - max(0, nz)) ** 3 * .12; let f = .34 + .7 * lit + back + rim;
        if (wire) { const wv = e0 * wire[T[t] * 2] + e1 * wire[T[t + 1] * 2] + e2 * wire[T[t + 2] * 2], wu = e0 * wire[T[t] * 2 + 1] + e1 * wire[T[t + 1] * 2 + 1] + e2 * wire[T[t + 2] * 2 + 1], g1 = Math.abs(wv - round(wv)), g2 = Math.abs(wu - round(wu)); if (g1 < .07 || g2 < .07) f *= .72; }
        for (let h = 0; h < 3; h++) C[i * 3 + h] = min(255, colour[h] * f + 255 * max(0, lit - .86) * .5);
      }
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; for (let h = 0; h < 3; h++) { let v = 0; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) v += C[((y * S + j) * m + x * S + i) * 3 + h]; out[o + h] = v / S / S; } out[o + 3] = 255; }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
