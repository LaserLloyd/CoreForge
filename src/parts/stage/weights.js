  /* ---- Springs: how much each place takes part ----
     Based on: bounded biharmonic weights, Jacobson, Baran, Popović, Sorkine, SIGGRAPH 2011; here on a grid of squares, by descent with momentum.
     1 on the handle, 0 where nothing may move, between them as smooth as it can be, and round every shape that is held.
     free: 1 where a cell may move; grip: 1 where it goes along wholly; start: a first guess. All are w x h numbers. */
  function weightsOf(w, h, free, grip, start, rounds = 240) {
    const n = w * h, at = Float32Array.from(start), was = at.slice(), go = at.slice(), a = new Float32Array(n), b = new Float32Array(n);
    const bend = (from, to) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, v = from[i]; to[i] = (x ? from[i - 1] : v) + (x < w - 1 ? from[i + 1] : v) + (y ? from[i - w] : v) + (y < h - 1 ? from[i + w] : v) - 4 * v; } };
    for (let r = 0; r < rounds; r++) {
      bend(go, a); bend(a, b); const k = r / (r + 3);
      for (let i = 0; i < n; i++) { const v = grip[i] ? 1 : free[i] ? clamp(go[i] - b[i] / 64) : 0; go[i] = v + k * (v - was[i]); was[i] = at[i] = v; }
    }
    return at;
  }
