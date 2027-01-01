  /* ---- What belongs to the person, and what stands still ----
     A room does not move when somebody turns their head. figureOf finds the background of a picture that is not cut out: what hangs together
     with its upper edge and is of one kind. It gives a small sheet, white where the figure is and a little around it, black where nothing
     may move; null where the background is too busy to tell. */
  function* figureOf(image, size, h) {
    const N = 128, c = canvasOf(N, N), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, N, N); const m = g.getImageData(0, 0, N, N), d = m.data, back = new Uint8Array(N * N), list = [], apart = (i, j) => abs(d[i * 4] - d[j * 4]) + abs(d[i * 4 + 1] - d[j * 4 + 1]) + abs(d[i * 4 + 2] - d[j * 4 + 2]);
    yield; const from = (i, j) => { if (!back[i]) { back[i] = 1; list.push([i, j]); } }; for (let i = 0; i < N; i++) { from(i, i); if (i < h.y / size[1] * N) { from(i * N, i * N); from(i * N + N - 1, i * N + N - 1); } }
    while (list.length) { const [i, seed] = list.pop(), x = i % N; for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && !back[j] && apart(i, j) < 20 && apart(j, seed) < 90) { back[j] = 1; list.push([j, seed]); } }
    yield; let inside = 0, wrong = 0, all = 0; for (let i = 0; i < N * N; i++) { all += back[i]; const x = ((i % N + .5) / N * size[0] - h.x) / (h.w * .42), y = ((floor(i / N) + .5) / N * size[1] - h.y) / (h.h * .42); if (x * x + y * y < 1) { inside++; wrong += back[i]; } } if (all < N * N * .08 || wrong > inside * .03) return null;
    let f = Float32Array.from(back, (v) => 1 - v); const wide = function* (r, how) { for (const step of [1, N]) { yield; f = f.map((_, i) => { const at = step === 1 ? i % N : floor(i / N); let v = how === 'most' ? 0 : 0, n = 0; for (let k = max(-r, -at); k <= min(r, N - 1 - at); k++) { v = how === 'most' ? max(v, f[i + k * step]) : v + f[i + k * step]; n++; } return how === 'most' ? v : v / n; }); } };
    yield; yield* wide(8, 'most'); yield* wide(3, 'mean'); yield* wide(3, 'mean'); f.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v * 255; d[i * 4 + 3] = 255; }); g.putImageData(m, 0, 0); return c;
  }
