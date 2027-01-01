  /* ---- Mending a picture: a hole filled so that nobody sees it ---- */

  const lightOf = (d, i) => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11, middle = (l) => l.sort((p, q) => p - q)[l.length >> 1] || 0;
  const around4 = (m, i, N) => m[i - 1] || m[i + 1] || m[i - N] || m[i + N];

  /* The hole (1) in f, three numbers a dot, is filled from its rim inwards, as a soap film would. */
  function* film3(f, hole, N) {
    const sum = [0, 0, 0], todo = []; let n = 0; for (let i = 0; i < N * N; i++) if (!hole[i]) { n++; for (let c = 0; c < 3; c++) sum[c] += f[i * 3 + c]; }
    for (let i = 0; i < N * N; i++) if (hole[i]) for (let c = 0; c < 3; c++) f[i * 3 + c] = sum[c] / max(1, n);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (hole[y * N + x]) todo.push((y * N + x) * 3);
    for (let go = 0; go < 90; yield go++) for (const i of todo) for (let c = i; c < i + 3; c++) f[c] += 1.9 * ((f[c - 3] + f[c + 3] + f[c - N * 3] + f[c + N * 3]) / 4 - f[c]);
  }

  /* Three numbers a dot, each the mean of the square around it: a row first, then a column. */
  function soft3(f, N, r) {
    let a = f; for (const step of [3, N * 3]) { const b = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { const at = step === 3 ? floor(i / 3) % N : floor(i / 3 / N); let sum = 0, n = 0; for (let v = max(-r, -at); v <= min(r, N - 1 - at); v++) { sum += a[i + v * step]; n++; } b[i] = sum / n; } a = b; } return a;
  }

  /* mend(big, B, bad, hole, N): the hole in the middle N by N dots of the larger square `big` is covered with a piece of the same picture from
     near by, so that hairs, pores and pen strokes go on: a soap film gives the colours, the piece only what is finer. Smooth skin needs only the film. bad marks what
     may be neither copied nor looked at: hair, eyes, brows, nothing. Gives the N by N dots, three numbers each. */
  function* mend(big, B, bad, hole, N, grainy) {
    const off = (B - N) / 2, plain = grainy < 1.85, at = (i) => (floor(i / N) + off) * B + i % N + off, spots = []; for (let i = 0; i < N * N; i += 3) if (hole[i]) spots.push(at(i));
    /* A nose or a brow is no skin to copy: a place with lines stronger than the grain costs more. */
    const lines = new Float32Array(B * B), edges = new Float32Array(B * B); for (let i = B * 4; i < B * B - B * 4; i++) { edges[i] = abs(lightOf(big, i * 4 - 16) - lightOf(big, i * 4 + 16)) + abs(lightOf(big, (i - B * 4) * 4) - lightOf(big, (i + B * 4) * 4)) ; lines[i] = 3 * bad[i] + clamp((edges[i] - 8 - 5 * grainy) / 40); }
    let best = [0, 0], least = Infinity; yield;
    for (let y = -off; y <= off; y += 6, yield) for (let x = -off; x <= off; x += 6) { let n = .1 * spots.length * Math.hypot(x, y) / off; for (const s of spots) { n += lines[s + y * B + x]; if (n > least) break; } if (n < least) { least = n; best = [x, y]; } }
    yield; const move = best[1] * B + best[0], copy = new Float32Array(N * N * 3), poor = new Uint8Array(N * N), out = new Float32Array(N * N * 3), skip = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) { const s = at(i), t = s + move; poor[i] = bad[t] || (grainy > 2.6 ? edges[t] > 18 + 6 * grainy : [0, -2, 2, -2 * B, 2 * B].some((v) => edges[t + v] > 16 + 5.5 * grainy)) ? 1 : 0; skip[i] = hole[i] || bad[s] ? 1 : 0; for (let c = 0; c < 3; c++) copy[i * 3 + c] = plain ? 0 : big[t * 4 + c]; }
    for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = big[at(i) * 4 + c]; yield; yield* film3(out, skip, N); if (plain) return out;
    yield* film3(copy, poor, N); yield; const broad = soft3(copy, N, 7); yield; for (let i = 0; i < N * N * 3; i++) out[i] = clamp(out[i] + copy[i] - broad[i], 0, 255); return out;
  }
