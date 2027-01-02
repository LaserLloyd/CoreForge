  /* ---- Springs: what is worn, as a layer of its own ----
     Based on: a membrane that only pulls (tension field theory, Wagner); forces about a shape that is already under load, with the pull
     as drawn taken off as a whole, way and all, so that what is taut is stiff across as well (geometric stiffness); a shape known and its
     tensions sought (form finding); least squares that stay above naught (Lawson and Hanson); compliant constraints (Macklin and others,
     2016). Own code.
     Flesh hangs in its skin, and skin and garment share the weight. A garment is a net over the skin of a latticeIn, fixed where that is
     fixed, with straps to whatever holds it up. It pulls and never pushes: flying up, flesh comes out of its support, and falling back it is
     caught again. How taut each thread of it is as drawn is not chosen but found: so taut that they carry their share of the weight in the
     very shape that is drawn. So nothing sags a second time, and a part twice as large has the stronger garment it would need.
       cover(x, y, z): how much of it is there, 0 to 1; its border carries more. weight: what weight
     speeds it up by. carries: its share of it. stretch: how far its
     tautest threads are stretched as drawn: little is a firm garment. taut: how much stiffer it gets as it is stretched. loss: seconds
     by which its pull is late. cling: how taut it is where it has nothing to carry, as a share of where it does. strong: 1 as strong as it
     has to be; less, and the skin has the rest to carry. straps: { high, wide, much, to(x) }: from where it ends above, but no
     higher than high, to what holds it up. */
  const WORN_TURNS = 300, WORN_TOE = .03, WORN_GIVES = .002, WORN_WHOLE = 1;          // sweeps to find its tension; how softly it is caught, in stretch; how freely threads take over from each other; how much it counts that all of it is held, against each place
  function wornOver({ net, skin, cell, falls, heart }, { cover, weight, carries, stretch, taut = 3, loss = .01, cling = .2, strong = 1, straps = null }) {
    const lines = [], put = (a, b, from, to, much) => { if (much > .03) lines.push({ a, b, from, to, much }); };
    net.forEach((q) => {
      const p = cover(...q.at[0]), r = cover(...q.at[1]), edge = (p > .5) !== (r > .5) ? 0 : 1;
      put(q.a, q.b, q.at[0], q.at[1], min(p, r) * edge + (1 - edge) * (p + r) / 4);
    });
    if (straps) {
      const high = (q) => -(q.x[0] * falls[0] + q.x[1] * falls[1] + q.x[2] * falls[2]), has = skin.filter((q) => cover(...q.x) > .5), top = min(straps.high, has.reduce((best, q) => max(best, high(q)), -1e9));
      const upper = has.filter((q) => high(q) > top - straps.wide);
      upper.forEach((q) => put(q.n, -1, q.x, straps.to(q.x), straps.much * 8 / upper.length));
    }
    const all = lines.length, A = Int32Array.from(lines, (q) => q.a * 3), B = Int32Array.from(lines, (q) => q.b * 3), D = new Float64Array(all * 3), long = new Float64Array(all);
    lines.forEach((q, n) => {
      for (let k = 0; k < 3; k++) D[n * 3 + k] = q.to[k] - q.from[k];
      long[n] = Math.hypot(D[n * 3], D[n * 3 + 1], D[n * 3 + 2]);
    });
    const pull0 = new Float64Array(all), stiff = new Float64Array(all), slack = new Float64Array(all);
    /* Its pull for a stretch, for a stiffness of 1, and how fast that grows. It starts softly, so it is caught without a knock. */
    const pullAt = (e) => {
      const q = e < 0 ? 0 : e < WORN_TOE ? e * e / 2 / WORN_TOE : e - WORN_TOE / 2;
      return (exp(taut * min(q, 1.5)) - 1) / taut;
    };
    const growsAt = (e) => (e < 0 ? 0 : exp(taut * min(1.5, e < WORN_TOE ? e * e / 2 / WORN_TOE : e - WORN_TOE / 2)) * (e < WORN_TOE ? e / WORN_TOE : 1));
    const stretchFor = (pull) => {
      const q = Math.log(1 + taut * pull) / taut;
      return q < WORN_TOE / 2 ? sqrt(2 * WORN_TOE * q) : q + WORN_TOE / 2;
    };
    /* mass: of each corner. */
    function fits(mass) {
      const size = mass.length, need = new Float64Array(size * 3), load = new Map(), l = Math.hypot(...falls) || 1, total = mass.reduce((a, b) => a + b, 0);
      let sum = 0;
      skin.forEach((q) => {
        const out = q.x.map((v, k) => v - heart[k]), low = out.reduce((s, v, k) => s + v * falls[k], 0) / l / (Math.hypot(...out) || 1);
        const much = cover(...q.x) * max(0, .2 + low);
        load.set(q.n, much);
        sum += much;
      });
      if (!(sum > 0)) return;
      /* need: the pull each corner still lacks, upwards. */
      load.forEach((much, n) => { for (let k = 0; k < 3; k++) need[n * 3 + k] = -falls[k] / l * total * weight * carries * much / sum; });
      const way = (n, k) => D[n * 3 + k] / long[n], mean = total * weight * carries / sqrt(skin.length);
      /* ups: how much of its pull holds all of it up; whole: what that still lacks. */
      const ups = lines.map((q, n) => ((A[n] >= 0) - (B[n] >= 0)) * -(way(n, 0) * falls[0] + way(n, 1) * falls[1] + way(n, 2) * falls[2]) / l);
      let whole = total * weight * carries;
      const base = lines.map((q) => q.much * mean * cling * .35);
      for (let n = 0; n < all; n++) give(n, base[n]);
      function give(n, more) {
        pull0[n] += more;
        whole -= ups[n] * more;
        for (let k = 0; k < 3; k++) {
          const f = way(n, k) * more;
          if (A[n] >= 0) need[A[n] + k] -= f;
          if (B[n] >= 0) need[B[n] + k] += f;
        }
      }
      /* What is round is pressed by what is taut over it, and bears that: only too little of it counts, never too much. */
      const outOf = new Float64Array(size * 3);
      skin.forEach((q) => { const d = q.x.map((v, k) => v - heart[k]), far = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) outOf[q.n * 3 + k] = d[k] / far; });
      function lackAt(i, n) {
        if (i < 0) return 0;
        const x = need[i], y = need[i + 1], z = need[i + 2], over = max(0, x * outOf[i] + y * outOf[i + 1] + z * outOf[i + 2]);
        return way(n, 0) * (x - over * outOf[i]) + way(n, 1) * (y - over * outOf[i + 1]) + way(n, 2) * (z - over * outOf[i + 2]);
      }
      for (let turn = 0; turn < WORN_TURNS; turn++) {
        for (let m = 0; m < all; m++) {
          const n = turn % 2 ? all - 1 - m : m, loose = WORN_GIVES / lines[n].much;
          const lacks = lackAt(A[n], n) - lackAt(B[n], n) + WORN_WHOLE * ups[n] * whole;
          give(n, max(-pull0[n], (lacks - loose * (pull0[n] - base[n])) / ((A[n] >= 0) + (B[n] >= 0) + WORN_WHOLE * ups[n] * ups[n] + loose)));
        }
      }
      const top = pull0.reduce((best, v, n) => max(best, v / lines[n].much), 0);
      for (let n = 0; n < all; n++) {
        stiff[n] = lines[n].much * top / pullAt(stretch);
        slack[n] = long[n] / (1 + (stiff[n] > 0 ? stretchFor(pull0[n] / stiff[n]) : 0));
        stiff[n] *= strong;
        pull0[n] = stiff[n] * pullAt(long[n] / slack[n] - 1);
      }
    }
    /* Each step there and back, half of it each way: one sweep alone favours what comes last, and what is this stiff then never comes to rest. */
    function pull(u, per, dt, was) {
      const h = dt * dt / 2, late = loss / dt;
      for (let m = 0; m < all * 2; m++) {
        const back = m >= all, n = back ? all * 2 - 1 - m : m, a = A[n], b = B[n], pa = a < 0 ? 0 : per[a / 3], pb = b < 0 ? 0 : per[b / 3], x0 = D[n * 3], y0 = D[n * 3 + 1], z0 = D[n * 3 + 2];
        let x = x0, y = y0, z = z0;
        if (a >= 0) { x -= u[a]; y -= u[a + 1]; z -= u[a + 2]; }
        if (b >= 0) { x += u[b]; y += u[b + 1]; z += u[b + 2]; }
        let xw = x0, yw = y0, zw = z0;
        if (a >= 0) { xw -= was[a]; yw -= was[a + 1]; zw -= was[a + 2]; }
        if (b >= 0) { xw += was[b]; yw += was[b + 1]; zw += was[b + 2]; }
        /* Along it, its stretch; across it, how taut it is: each worked out for where it ends up. */
        const l = sqrt(x * x + y * y + z * z) || 1e-9, e = l / slack[n] - 1, grows = stiff[n] * growsAt(e) / slack[n], tight = stiff[n] * pullAt(e), both = (pa + pb) * h;
        x /= l; y /= l; z /= l;
        const taut0 = pull0[n] / long[n], along = taut0 * (x * x0 + y * y0 + z * z0), across = h / (1 + tight / l * both);
        const go = (tight - along + grows * late * (l - sqrt(xw * xw + yw * yw + zw * zw))) * h / (1 + grows * (1 + late) * both) + along * across;
        x = x * go - x0 * taut0 * across;
        y = y * go - y0 * taut0 * across;
        z = z * go - z0 * taut0 * across;
        if (a >= 0) { u[a] += x * pa; u[a + 1] += y * pa; u[a + 2] += z * pa; }
        if (b >= 0) { u[b] -= x * pb; u[b + 1] -= y * pb; u[b + 2] -= z * pb; }
      }
    }
    return {
      fits, pull, lines, pull0, stiff, long, slack,
      /* What it holds up as drawn, as a share of what it was asked to, and the same for any other way u: for checks. */
      held(u, mass) {
        let up = 0;
        for (let n = 0; n < all; n++) {
          const d = [0, 1, 2].map((k) => D[n * 3 + k] - (A[n] >= 0 ? u[A[n] + k] : 0) + (B[n] >= 0 ? u[B[n] + k] : 0)), l = Math.hypot(...d) || 1, f = stiff[n] * pullAt(l / slack[n] - 1) / l;
          const along = -(d[0] * falls[0] + d[1] * falls[1] + d[2] * falls[2]) * f;
          up += ((A[n] >= 0) - (B[n] >= 0)) * along;
        }
        return up / (mass.reduce((a, b) => a + b, 0) * weight);
      }
    };
  }
