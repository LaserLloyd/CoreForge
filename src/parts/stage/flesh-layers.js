  /* ---- Springs: a soft part of a figure in space, built in layers ----
     Based on: what weighs grows with the cube of its size and what carries it only with the square (Galilei), so nothing stays right by being
     made bigger; a light filling, its rhythm told apart from its weight; skin that gives easily at first and hardly any more later (Ní Annaidh
     and others, 2012), already stretched above while it hangs and slack below (Sanchez, Mills and others: about a third, standing); a limit on
     how far a place may get from where it is fixed (long range attachments: Kim, Chentanez and Müller, 2012); inside and outside by the
     winding number of places with a way out (Barill and others, 2018); a fit that keeps straight lines straight (moving least squares,
     Lancaster and Salkauskas, 1981). Own code.
     Columns on the foot, as flesh.js has them for a picture, are good as long as a part is no deeper than it is wide there. One that hangs out over
     its foot they would glue to what lies behind it. So here it is filled with blocks wherever it is, at any size, and only those at its foot
     are held. Layers, from the inside: a filling (FILLING in presets.js); a firmer foot; a skin round it, as a net that only pulls;
     and for every place of that skin a thread to the foot, that is slack until it has gone far enough.
       latticeIn({ at, nor, share, falls })          // x, y, z and the way out of each place, how much of it is soft, which way it hangs
     gives what fleshOf takes as `layers`. */
  const BLOCKS = 80, FOOT_FIRM = 2.5, SKIN_ABOVE = .3, SKIN_MOST = .5, THREAD_MOST = .3, READS_WIDE = .8, SKIN_TAUT = 8, LEAVES = .7, LEAVES_FLAT = .4;
  function* latticeIn({ at, nor, share, falls = [0, 1, 0], blocks: wanted = BLOCKS, firm = FOOT_FIRM, above = SKIN_ABOVE, garment = null, sheet = {}, filling = null }) {
    const count = share.length, soft = [], rim = [], P = (i) => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
    for (let i = 0; i < count; i++) (share[i] > .3 ? soft : rim).push(i);
    const ring = rim.length > 5 ? rim : soft.slice().sort((a, b) => at[a * 3 + 2] - at[b * 3 + 2]).slice(0, Math.ceil(soft.length / 6));
    const mean = (k) => ring.reduce((sum, i) => sum + at[i * 3 + k], 0) / ring.length;
    /* The foot: an oval on the plane it is fixed to. */
    const fx = mean(0), fy = mean(1), fz = mean(2), spread = (k, m) => max(.5, sqrt(2 * ring.reduce((sum, i) => sum + (at[i * 3 + k] - m) ** 2, 0) / ring.length));
    const rx = spread(0, fx), ry = spread(1, fy), foot = sqrt(rx * ry);
    const lo = [1e9, 1e9, fz], hi = [fx + rx, fy + ry, fz];
    [lo[0], lo[1]] = [fx - rx, fy - ry];
    soft.forEach((i) => { for (let k = 0; k < 3; k++) { lo[k] = min(lo[k], at[i * 3 + k]); hi[k] = max(hi[k], at[i * 3 + k]); } });

    /* How much of the sky each place is, seen from within: 1 inside, 0 outside. The foot is closed by a plate. */
    const points = [], ways = [], sizes = [];
    for (let i = 0; i < count; i++) {
      const near = [1e9, 1e9, 1e9, 1e9, 1e9, 1e9], [x, y, z] = P(i);
      for (let j = 0; j < count; j++) {
        const d = (at[j * 3] - x) ** 2 + (at[j * 3 + 1] - y) ** 2 + (at[j * 3 + 2] - z) ** 2;
        if (d >= near[5] || j === i) continue;
        let k = 5;
        while (k && near[k - 1] > d) { near[k] = near[k - 1]; k--; }
        near[k] = d;
      }
      points.push(x, y, z);
      ways.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
      sizes.push((near[2] + near[3] + near[4] + near[5]) / 4 * .6);
    }
    yield;
    for (let k = 0; k < 60; k++) {
      const r = sqrt((k + .5) / 60), a = k * 2.39996;
      points.push(fx + rx * r * cos(a), fy + ry * r * sin(a), fz);
      ways.push(0, 0, -1);
      sizes.push(PI * rx * ry / 60);
    }
    const sky = (x, y, z, n0 = 0, n1 = sizes.length) => {
      let sum = 0;
      for (let i = n0; i < n1; i++) {
        const a = points[i * 3] - x, b = points[i * 3 + 1] - y, c = points[i * 3 + 2] - z, d = a * a + b * b + c * c + sizes[i] * .1;
        sum += sizes[i] * (ways[i * 3] * a + ways[i * 3 + 1] * b + ways[i * 3 + 2] * c) / (d * sqrt(d));
      }
      return sum / 4 / PI;
    };
    /* Places are not spread evenly, so how big each is is only known but for a factor: in its heart the whole sky is full. */
    const heart = [0, 1, 2].map((k) => soft.reduce((sum, i) => sum + at[i * 3 + k], 0) / soft.length);
    const plate = sky(...heart, count), skin1 = sky(...heart, 0, count), fits = skin1 > .05 ? clamp((1 - plate) / skin1, .3, 4) : 1;
    for (let i = 0; i < count; i++) sizes[i] *= fits;

    /* Lines for the blocks: one falls on each side of the foot, so that what is held is as wide as it is. */
    const cell = ((hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]) * .52 / wanted) ** (1 / 3);
    const linesOf = (from, to, a, b) => {
      const inner = max(1, round((b - a) / cell)), left = a - from > .3 * cell ? max(1, round((a - from) / cell)) : 0, right = to - b > .3 * cell ? max(1, round((to - b) / cell)) : 0, out = [];
      for (let k = 0; k < left; k++) out.push(from + (a - from) * k / left);
      for (let k = 0; k <= inner; k++) out.push(a + (b - a) * k / inner);
      for (let k = 1; k <= right; k++) out.push(b + (to - b) * k / right);
      return out;
    };
    const deepZ = max(2, round((hi[2] - fz) / cell)), behind = fz - lo[2] > .3 * cell ? max(1, round((fz - lo[2]) / cell)) : 0;
    const L = [linesOf(lo[0], hi[0], fx - rx, fx + rx), linesOf(lo[1], hi[1], fy - ry, fy + ry), []];
    for (let k = 0; k < behind; k++) L[2].push(lo[2] + (fz - lo[2]) * k / behind);
    for (let k = 0; k <= deepZ; k++) L[2].push(fz + (hi[2] - fz) * k / deepZ);
    const N = L.map((l) => l.length - 1), idOf = (a, b, c) => (c * N[1] + b) * N[0] + a, fill = new Float32Array(N[0] * N[1] * N[2]);
    for (let c = 0; c < N[2]; c++) {
      for (let b = 0; b < N[1]; b++) {
        for (let a = 0; a < N[0]; a++) {
          let sum = 0;
          for (let q = 0; q < 8; q++) {
            const spotIn = [a, b, c].map((v, k) => L[k][v] + (L[k][v + 1] - L[k][v]) * (q >> k & 1 ? .77 : .23));
            sum += sky(...spotIn) > .5 ? 1 : 0;
          }
          fill[idOf(a, b, c)] = sum / 8;
        }
      }
      yield;
    }
    /* Only what hangs together with the foot. */
    const has = (a, b, c) => a >= 0 && b >= 0 && c >= 0 && a < N[0] && b < N[1] && c < N[2] && kept[idOf(a, b, c)] > 0, kept = new Uint8Array(fill.length), todo = [];
    const inFoot = (x, y, wide = 1.02) => ((x - fx) / rx) ** 2 + ((y - fy) / ry) ** 2 <= wide * wide, middleOf = (k, a) => (L[k][a] + L[k][a + 1]) / 2;
    const start = (a, b, c) => { if (a >= 0 && b >= 0 && c >= 0 && a < N[0] && b < N[1] && c < N[2] && !kept[idOf(a, b, c)] && fill[idOf(a, b, c)] > .2) { kept[idOf(a, b, c)] = 1; todo.push([a, b, c]); } };
    for (let b = 0; b < N[1]; b++) for (let a = 0; a < N[0]; a++) if (inFoot(middleOf(0, a), middleOf(1, b))) { fill[idOf(a, b, behind)] = max(.3, fill[idOf(a, b, behind)]); start(a, b, behind); }
    while (todo.length) {
      const [a, b, c] = todo.pop();
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(([x, y, z]) => { start(a + x, b + y, c + z); start(a - x, b - y, c - z); });
    }

    /* Corners: numbered slice by slice along its longest side, which keeps the band of its sums narrow. */
    const order = [0, 1, 2].sort((p, q) => N[q] - N[p]), M = N.map((n) => n + 1), keyOf = (v) => (v[2] * M[1] + v[1]) * M[0] + v[0], corner = new Map(), X = [], held = [], free = [], blocks = [];
    const node = { half: [], level: [], tie: [], feel: [], late: [], deep: [] }, footFar = (x, y, z) => {
      const far = Math.hypot((x - fx) / rx, (y - fy) / ry), k = far > 1 ? 1 / far : 1;
      return [x - (fx + (x - fx) * k), y - (fy + (y - fy) * k), z - fz];
    };
    const v = [0, 0, 0];
    for (v[order[0]] = 0; v[order[0]] < M[order[0]]; v[order[0]]++) {
      for (v[order[1]] = 0; v[order[1]] < M[order[1]]; v[order[1]]++) {
        for (v[order[2]] = 0; v[order[2]] < M[order[2]]; v[order[2]]++) {
          let some = false;
          for (let e = 0; e < 8; e++) some = some || has(v[0] - (e & 1), v[1] - (e >> 1 & 1), v[2] - (e >> 2));
          if (!some) continue;
          const x = [0, 1, 2].map((k) => L[k][v[k]]), fast = v[2] === behind && inFoot(x[0], x[1], 1.45), q = { n: fast ? -1 : X.length / 3, x };
          corner.set(keyOf(v), q);
          if (fast) {
            held.push(q);
            continue;
          }
          free.push(q);
          X.push(...x);
          node.half.push(0);
          node.level.push(1);
          node.deep.push(Math.hypot(...footFar(...x)));
          node.tie.push(.04 + exp(-node.deep[node.deep.length - 1] / foot / .6));
          node.feel.push(1);
          node.late.push(0);
        }
      }
    }
    /* What fills it, by how far in from the skin; each layer goes over into the next. */
    const madeAt = (x, y, z) => {
      let far = 1e9;
      soft.forEach((i) => { far = min(far, (at[i * 3] - x) ** 2 + (at[i * 3 + 1] - y) ** 2 + (at[i * 3 + 2] - z) ** 2); });
      const { edges: [first, next], rows } = filling, past = (edge, wide) => smooth(clamp((sqrt(far) - edge) / (wide || 1e-6) + .5)), a = past(first, .5 * first), b = past(first + next, .5 * next);
      return rows[0].map((v, k) => v + (rows[1][k] - v) * a + (rows[2][k] - rows[1][k]) * b);
    };
    let weight1 = 0, room1 = 0;
    const faces = [];
    for (let c = 0; c < N[2]; c++) {
      for (let b = 0; b < N[1]; b++) {
        for (let a = 0; a < N[0]; a++) {
          if (!has(a, b, c)) continue;
          const c8 = Array.from({ length: 8 }, (_, e) => corner.get(keyOf([a + (e & 1), b + (e >> 1 & 1), c + (e >> 2)])));
          const far = Math.hypot(...footFar(middleOf(0, a), middleOf(1, b), middleOf(2, c)));
          const block = { c: c8, half: 0, filled: fill[idOf(a, b, c)], much: max(.35, fill[idOf(a, b, c)]), firm: 1 + (firm - 1) * exp(-far / foot) };
          if (filling) {
            const made = [0, 0, 0];
            for (let q = 0; q < 8; q++) madeAt(...[a, b, c].map((n, k) => L[k][n] + (L[k][n + 1] - L[k][n]) * (q >> k & 1 ? .79 : .21))).forEach((v, k) => { made[k] += v / 8; });
            const room = block.much * [a, b, c].reduce((all, n, k) => all * (L[k][n + 1] - L[k][n]), 1);
            [block.heavy, block.shape, block.thick] = made;
            weight1 += room * made[0];
            room1 += room;
          }
          if (c8.some((q) => q.n >= 0)) blocks.push(block);
          for (let k = 0; k < 3; k++) {
            for (let s = 0; s < 2; s++) {
              const next = [a, b, c];
              next[k] += s ? 1 : -1;
              if (!has(...next)) faces.push([0, 1, 2, 3, 4, 5, 6, 7].filter((e) => (e >> k & 1) === s).map((e) => c8[e]));
            }
          }
        }
      }
    }
    /* The skin: every side and both diagonals of what faces out. Above, along the way it hangs, it is stretched already and has little way
       left; below it is slack and gives way first. */
    const net = [], seen = new Set(), number = new Map([...free, ...held].map((q, k) => [q, k]));
    const line = (p, q) => {
      if (p === q || (p.n < 0 && q.n < 0)) return;
      const [a, b] = [number.get(p), number.get(q)], key = min(a, b) * 1e5 + max(a, b);
      if (seen.has(key)) return;
      seen.add(key);
      const d = [0, 1, 2].map((k) => q.x[k] - p.x[k]), long = Math.hypot(...d), mid = [0, 1, 2].map((k) => (q.x[k] + p.x[k]) / 2 - heart[k]), l = Math.hypot(...mid) || 1;
      const high = -(mid[0] * falls[0] + mid[1] * falls[1] + mid[2] * falls[2]) / l;
      /* How much it runs away from the foot and not around it. */
      const out = [0, 1, 2].map((k) => (q.x[k] + p.x[k]) / 2 - [fx, fy, fz][k]), ol = Math.hypot(...out) || 1, along = abs(out[0] * d[0] + out[1] * d[1] + out[2] * d[2]) / ol / long;
      const pre = above * clamp(.35 + high) * (.35 + .65 * along);
      net.push({ a: p.n, b: q.n, at: [p.x, q.x], long, pre, most: long * (1 + SKIN_MOST) / (1 + pre) });
    };
    faces.forEach((f) => { for (let a = 0; a < 4; a++) for (let b = 0; b < a; b++) line(f[a], f[b]); });
    const onSkin = new Set(faces.flat().filter((q) => q.n >= 0));
    const threads = [...onSkin].map((q) => {
      const d = footFar(...q.x), long = Math.hypot(...d);
      return { n: q.n, from: q.x.map((k, a) => k - d[a]), most: long * (1 + THREAD_MOST) + .15 * foot };
    });
    yield;
    /* What each place reads: the corners near it, so weighed that whatever turns or stretches evenly is read exactly. */
    const ends = [...free, ...held], reads = [0], readAt = [], readBy = [], wide2 = (READS_WIDE * cell) ** 2;
    for (let i = 0; i < count; i++) {
      const p = P(i);
      let near = [];
      for (let far = 2.2; near.length < 10 && far < 9; far *= 1.4) near = ends.filter((q) => abs(q.x[0] - p[0]) < far * cell && abs(q.x[1] - p[1]) < far * cell && abs(q.x[2] - p[2]) < far * cell);
      const A = [[1e-9, 0, 0, 0], [0, 1e-3 * wide2, 0, 0], [0, 0, 1e-3 * wide2, 0], [0, 0, 0, 1e-3 * wide2]], rows = near.map((q) => {
        const d = [1, q.x[0] - p[0], q.x[1] - p[1], q.x[2] - p[2]], much = exp(-(d[1] * d[1] + d[2] * d[2] + d[3] * d[3]) / wide2);
        for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) A[a][b] += much * d[a] * d[b];
        return [q, d, much];
      });
      /* One solved row of four. */
      const w = [1, 0, 0, 0];
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const k = A[b][a] / A[a][a]; for (let c = a; c < 4; c++) A[b][c] -= k * A[a][c]; w[b] -= k * w[a]; }
      for (let a = 3; a >= 0; a--) { for (let b = a + 1; b < 4; b++) w[a] -= A[a][b] * w[b]; w[a] /= A[a][a]; }
      const takes = rows.map(([q, d, much]) => [q.n, much * (w[0] + w[1] * d[1] + w[2] * d[2] + w[3] * d[3])]).filter(([, k]) => abs(k) > .012), all1 = takes.reduce((sum, [, k]) => sum + k, 0);
      takes.forEach(([n, k]) => {
        if (n < 0) return;
        readAt.push(n * 3);
        readBy.push(k / all1);
      });
      reads.push(readAt.length);
    }
    /* What lies in its way: how far each place of the skin is from it as drawn, and the way out. Places here, and what moves, in the same frame. */
    const skin = Int32Array.from(onSkin, (q) => q.n).sort(), near = nearHard;
    let solids = [], limits = null;
    /* The same for a place that is seen. A bar is thinner than a block is wide, so it may not slip in between two corners: it stays outside,
       and a place whose skin it has gone through is pushed back in and not out on its other side. within: it is in there as drawn, like the
       top of a thigh: then the skin goes round it. */
    const clearOf = (o, i, x, y, z) => {
      outOf(o, x, y, z, o.front ? o.front.seen[i] : 0);
      if (o.half || o.within) return near;
      const j = i * 3, l = near[0] + o.round, a = near[1] * l, b = near[2] * l, c = near[3] * l, n = a * nor[j] + b * nor[j + 1] + c * nor[j + 2], side = a * a + b * b + c * c - n * n;
      if (n <= 0 || l > 3 * o.round || side > o.round * o.round) return near;
      near[0] = -(n + sqrt(o.round * o.round - side)) * smooth(clamp(3 - l / o.round));          // one that has gone far through lets go again by degrees
      for (let k = 0; k < 3; k++) near[k + 1] = -nor[j + k];
      return near;
    };
    /* A corner of a block lies a little in or out of the skin that is seen: so much earlier or later it meets something. */
    const stands = Float64Array.from(skin, (n) => {
      let far = 1e9, out = 0;
      for (let i = 0; i < count; i++) {
        const a = X[n * 3] - at[i * 3], b = X[n * 3 + 1] - at[i * 3 + 1], c = X[n * 3 + 2] - at[i * 3 + 2], d = a * a + b * b + c * c;
        if (d < far) [far, out] = [d, a * nor[i * 3] + b * nor[i * 3 + 1] + c * nor[i * 3 + 2]];
      }
      return clamp(out, -cell, cell);
    });
    /* After the blocks, in every small step: the skin pulls back where it is stretched more than as drawn and lets go where it is less, no
       thread gets longer than it is, and nothing goes into what is hard. much: how stiff the skin is, in the stiffness of the filling. */
    const steep = num(sheet.steep, SKIN_TAUT);
    const tension = (e) => (e > 0 ? (exp(steep * e) - 1) / steep : 0), gets = (e) => (e > 0 ? exp(steep * e) : 0);
    const A = Int32Array.from(net, (q) => q.a * 3), B = Int32Array.from(net, (q) => q.b * 3), D = Float64Array.from(net.flatMap((q) => [0, 1, 2].map((k) => q.at[1][k] - q.at[0][k])));
    /* What is worn carries its share, and the skin is so much less taut. */
    const wears = garment && garment({ heart, foot: { x: fx, y: fy, z: fz, rx, ry } }), worn = wears ? wornOver({ net, skin: [...onSkin], cell, falls, heart }, wears) : null;
    const eased = worn ? max(0, 1 - wears.carries * num(wears.strong, 1)) : 1, pres = Float64Array.from(net, (q) => (worn ? Math.log(1 + steep * eased * tension(q.pre)) / steep : q.pre)), longs = Float64Array.from(net, (q) => q.long), mosts = Float64Array.from(net, (q) => q.most), pulls0 = pres.map(tension);
    let turn = 0;
    /* was: where everything was before this step. */
    function hold(u, per, much, dt2, was) {
      const all = A.length, back = turn++ % 2;
      for (let m = 0; m < all; m++) {
        const n = back ? all - 1 - m : m, a = A[n], b = B[n], pa = a < 0 ? 0 : per[a / 3], pb = b < 0 ? 0 : per[b / 3];
        let x = D[n * 3], y = D[n * 3 + 1], z = D[n * 3 + 2];
        if (a >= 0) { x -= u[a]; y -= u[a + 1]; z -= u[a + 2]; }
        if (b >= 0) { x += u[b]; y += u[b + 1]; z += u[b + 2]; }
        const l = sqrt(x * x + y * y + z * z) || 1e-9, k0 = (1 + pres[n]) / longs[n], e = l * k0 - 1, stiff = much * dt2 * cell * cell, w = pa + pb;
        const pull = tension(min(e, 1)) - pulls0[n], grows = gets(min(e, 1)) * k0;
        let go = pull * stiff / (1 + grows * stiff * w);
        if (l - go * w > mosts[n]) go = (l - mosts[n]) / w;
        go /= l;
        if (a >= 0) { u[a] += x * go * pa; u[a + 1] += y * go * pa; u[a + 2] += z * go * pa; }
        if (b >= 0) { u[b] -= x * go * pb; u[b + 1] -= y * go * pb; u[b + 2] -= z * go * pb; }
      }
      if (worn) worn.pull(u, per, sqrt(dt2), was);
      leash(u);
      solids.forEach((o) => { if (o.left > 0) glide(o, sqrt(dt2)); });
      const met = pushOut(u);
      if (met) leash(u);
      return met;
    }
    /* No thread gets longer than it is. */
    function leash(u) {
      for (let m = 0; m < threads.length; m++) {
        const q = threads[m], j = q.n * 3, x = X[j] + u[j] - q.from[0], y = X[j + 1] + u[j + 1] - q.from[1], z = X[j + 2] + u[j + 2] - q.from[2], l = sqrt(x * x + y * y + z * z);
        if (l <= q.most) continue;
        const k = q.most / l - 1;
        u[j] += x * k;
        u[j + 1] += y * k;
        u[j + 2] += z * k;
      }
    }
    /* Nothing goes into what is hard. Gives whether anything had to be pushed out of it. */
    function pushOut(u) {
      let met = false;
      solids.forEach((o) => {
        if (!o.half) {
          met = bars(o, u) || met;
          return;
        }
        for (let m = 0; m < skin.length; m++) {
          const j = skin[m] * 3, k = o.may[m] - outOf(o, X[j] + u[j], X[j + 1] + u[j + 1], X[j + 2] + u[j + 2], o.front ? o.front.skin[m] : 0)[0] - made.slips;
          if (k <= 0) continue;
          met = true;
          u[j] += near[1] * k;
          u[j + 1] += near[2] * k;
          u[j + 2] += near[3] * k;
        }
      });
      if (limits) for (let m = 0; m < skin.length; m++) {
        const o = m * 4, j = skin[m] * 3, off = (X[j] + u[j]) * limits[o] + (X[j + 1] + u[j + 1]) * limits[o + 1] + (X[j + 2] + u[j + 2]) * limits[o + 2] - limits[o + 3];
        if (!(off > 0)) continue;
        met = true;
        for (let a = 0; a < 3; a++) u[j + a] -= limits[o + a] * off;
      }
      return met;
    }
    /* What is filled can only be pressed so far. An arm that goes deeper than that sinks into what is seen, and only the part of its way that
       leaves LEAVES of the shape between it and the foot counts: in every direction from the foot, in shares of how far the skin is there. A seat
       or a floor is wide and may press it flatter. */
    const rays = soft.filter((_, n) => n % Math.ceil(soft.length / 400) === 0).map((i) => {
      const a = at[i * 3] - fx, b = at[i * 3 + 1] - fy, c = at[i * 3 + 2] - fz, l = sqrt(a * a + b * b + c * c) || 1e-9;
      return [a / l, b / l, c / l, l];
    });
    const skinOver = (a, b, c) => {
      let sum = 0, all1 = 1e-3;
      for (let n = 0; n < rays.length; n++) {
        const q = rays[n], k = a * q[0] + b * q[1] + c * q[2];
        if (k < .8) continue;
        const much = exp((k - 1) * 25);
        sum += much * q[3];
        all1 += much;
      }
      return sum / all1;
    };
    /* What lies under the foot has no way out of it: of an arm that points into it, the part up to there. */
    const front1 = rays.reduce((sum, q) => sum.map((v, k) => v + q[k] * q[3]), [0, 0, 0]), long1 = Math.hypot(...front1) || 1, ahead1 = front1.map((v) => v / long1);
    function upTo(ends1) {
      const d = ends1.map((p) => (p[0] - fx) * ahead1[0] + (p[1] - fy) * ahead1[1] + (p[2] - fz) * ahead1[2]);
      if (d[0] * d[1] >= 0) return;
      const t = d[0] / (d[0] - d[1]), P1 = [0, 1, 2].map((k) => ends1[0][k] * (1 - t) + ends1[1][k] * t), aside = Math.hypot(P1[0] - fx, P1[1] - fy, P1[2] - fz) / max(rx, ry);
      const k = smooth(clamp((1.5 - aside) * 2)), e = d[0] < 0 ? 0 : 1;
      ends1[e] = ends1[e].map((v, a) => v + (P1[a] - v) * k);
    }
    function lifted(o) {
      if (o.half) {
        const at1 = [...o.at], box = { ...o, at: at1 };
        for (let round1 = 0; round1 < 2; round1++) {
          let most1 = 0, way = null;
          rays.forEach((q) => {
            const need = -outOf(box, fx + q[0] * q[3] * LEAVES_FLAT, fy + q[1] * q[3] * LEAVES_FLAT, fz + q[2] * q[3] * LEAVES_FLAT)[0];
            if (need > most1) [most1, way] = [need, [near[1], near[2], near[3]]];
          });
          if (!way) break;
          for (let k = 0; k < 3; k++) at1[k] -= way[k] * most1;
        }
        return [at1.map((v, k) => v - o.at[k])];
      }
      const ends1 = [[...o.from], [...o.to]];
      upTo(ends1);
      for (let round1 = 0; round1 < 2; round1++) {
        let most1 = 0, where = 0, way = null;
        for (let n = 0; n <= 8; n++) {
          const t = n / 8, P1 = [0, 1, 2].map((k) => ends1[0][k] * (1 - t) + ends1[1][k] * t - [fx, fy, fz][k]), l = Math.hypot(...P1);
          if (l < 1e-6) continue;
          const need = LEAVES * skinOver(P1[0] / l, P1[1] / l, P1[2] / l) + o.round - l;
          if (need > most1) [most1, where, way] = [need, t, P1.map((v) => v / l)];
        }
        if (!way) break;
        const all1 = (1 - where) ** 2 + where ** 2;
        for (let k = 0; k < 3; k++) {
          ends1[0][k] += way[k] * most1 * (1 - where) / all1;
          ends1[1][k] += way[k] * most1 * where / all1;
        }
      }
      return ends1.map((p, n) => p.map((v, k) => v - (n ? o.to : o.from)[k]));
    }
    let lies = [];          // how far each is lifted as drawn: that deep it may be
    const sinks = (list) => (made.sunk = 0, list.map((o, n) => {
      if (o.out) return o;
      const by = lifted(o), old = lies[n];
      if (old) by.forEach((p, e) => { const l = Math.hypot(...p), k = l > 0 ? max(0, 1 - Math.hypot(...old[e]) / l) : 0; p.forEach((v, a) => { p[a] = v * k; }); made.sunk = max(made.sunk, l * k); });
      return o.half ? { ...o, at: o.at.map((v, k) => v + by[0][k]) } : { ...o, from: o.from.map((v, k) => v + by[0][k]), to: o.to.map((v, k) => v + by[1][k]) };
    }));
    const touched = new Float64Array(X.length), spare = new Float64Array(X.length / 3).fill(1);
    const copied = (o) => (o.half ? { at: [...o.at], axes: [...o.axes] } : { from: [...o.from], to: [...o.to] });
    const told = (o) => (o.half ? [...o.at, ...o.axes] : [...o.from, ...o.to]);
    const reached = soft.filter((i) => reads[i + 1] > reads[i]);
    let leant = false;
    /* Where the corners have carried a place that is seen. */
    function carried3(i, u) {
      let x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2];
      for (let k = reads[i]; k < reads[i + 1]; k++) {
        x += u[readAt[k]] * readBy[k];
        y += u[readAt[k] + 1] * readBy[k];
        z += u[readAt[k] + 2] * readBy[k];
      }
      return [x, y, z];
    }
    /* What moves from one picture to the next goes there in the small steps in between, so that nothing quick is suddenly on the other side. */
    function glide(o, h) {
      const k = h < o.left ? h / o.left : 1;
      o.left -= h;
      (o.half ? ['at', 'axes'] : ['from', 'to']).forEach((a) => { for (let i = 0; i < o[a].length; i++) o[a][i] += (o.goal[a][i] - o[a][i]) * k; });
    }
    /* An arm, or whatever else is long and thin, against the places that are seen, as the corners carry them. Where a block is nearly flat
       already, no more is pushed: the rest is taken out of what is seen. */
    function bars(o, u) {
      let met = false;
      o.close.forEach((i) => {
        let x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], all2 = 0, top = 0;
        for (let k = reads[i]; k < reads[i + 1]; k++) {
          const j = readAt[k], much = readBy[k];
          x += u[j] * much;
          y += u[j + 1] * much;
          z += u[j + 2] * much;
          all2 += much * much * spare[j / 3];
          top = max(top, abs(much));
        }
        const go = min((o.seen[i] - made.slips - clearOf(o, i, x, y, z)[0]) / max(all2, .05), .5 * cell / max(top, 1e-6));
        if (!(go > 0)) return;
        for (let k = reads[i]; k < reads[i + 1]; k++) for (let a = 0; a < 3; a++) {
          const push = near[a + 1] * go * readBy[k] * spare[readAt[k] / 3];
          u[readAt[k] + a] += push;
          touched[readAt[k] + a] += push;
        }
        made.pressed = met = true;
      });
      return met;
    }
    /* How the skin stands against small moves, for the tuning: of each side its two ends, the way it runs and how stiff it is there. */
    const sides = net.map((q) => ({ a: q.a, b: q.b, d: [0, 1, 2].map((k) => (q.at[1][k] - q.at[0][k]) / q.long), k: gets(q.pre) * (1 + q.pre) / q.long * cell * cell }));
    const made = { X, node, blocks, net, threads, skin, sides, hold, pushOut, leash, spare, clearOf, worn, weighs: room1 ? weight1 / room1 : 1, touched, pressed: false,
      /* list: [{ at, half, axes, round }] boxes with round edges, [{ from, to, round }] bars. What was in it as drawn may stay as deep. */
      sinks, sunk: 0,
      /* How much deeper than that it may be just now: what has come to lie on the wrong side of a bulge, with everything back where it was drawn, slips past it (flesh.js). */
      slips: 0,
      meets(list, asDrawn = list) {
        lies = asDrawn.map((o) => (o.out ? null : lifted(o)));
        const before1 = (o, P) => {
          const d = [0, 1, 2].map((k) => inner3(o.axes.slice(k * 3, k * 3 + 3), P.map((v, a) => v - o.at[a]))), [k, sign] = o.out;
          return d[k] * sign > 0 && d.every((v, a) => a === k || abs(v) < o.half[a]) ? 1 : 0;
        };
        list.forEach((o) => { if (o.out) o.front = { skin: Uint8Array.from(skin, (n) => before1(o, [X[n * 3], X[n * 3 + 1], X[n * 3 + 2]])), seen: Uint8Array.from({ length: count }, (_, i) => before1(o, P(i))) }; });
        /* Asked as it will be asked later: or what lies in front of a cage and beside its rim would be pushed out as it stands. */
        const ahead = (n, what, i) => (list[n].front ? list[n].front[what][i] : 0), may = asDrawn.map((o, e) => Float64Array.from(skin, (n, m) => min(-stands[m], outOf(o, X[n * 3], X[n * 3 + 1], X[n * 3 + 2], ahead(e, 'skin', m))[0])));
        solids = list.map((o, n) => ({ ...o, may: may[n], first: told(asDrawn[n]), close: [], seen: Float64Array.from({ length: count }, (_, i) => min(0, outOf(asDrawn[n], at[i * 3], at[i * 3 + 1], at[i * 3 + 2], ahead(n, 'seen', i))[0])) })); },
      /* Where they are now. Gives whether one of them that has left its place reaches it, or has just let go of it: then it must not sleep. */
      move(list, u, dt = 0) {
        const had = leant;
        let go = false;
        leant = false;
        solids.forEach((o, n) => {
          const now = told(list[n]), was = told(o.goal || o);
          go = go || was.some((v, k) => abs(v - now[k]) > 1e-3);
          Object.assign(o, copied(o.goal || o));          // where it was to be by now
          const way = o.half ? 0 : max(...was.map((v, k) => abs(v - now[k]))), looks = way > o.round ? min(9, 1 + Math.ceil(way / o.round)) : 1;
          o.goal = list[n];
          o.left = dt;
          let least = 1e9;
          if (!o.half) o.close = reached.filter((i) => {
            const [x, y, z] = carried3(i, u);
            let close = false;
            for (let k = 1; k <= looks; k++) {
              const part = k / looks, on = (a) => [0, 1, 2].map((q) => o[a][q] + (o.goal[a][q] - o[a][q]) * part);
              const off = clearOf(looks > 1 ? { from: on('from'), to: on('to'), round: o.round, within: o.within } : o.goal, i, x, y, z)[0] - o.seen[i];
              least = min(least, off);
              close = close || off < .5;
              if (off < .01) break;
            }
            return close;
          });
          if (!(dt > 0)) Object.assign(o, copied(o.goal));
          if (leant || !now.some((v, k) => abs(v - o.first[k]) > 1e-3)) return;
          if (o.half) {
            leant = skin.some((c, m) => o.may[m] - outOf(o.goal, X[c * 3] + u[c * 3], X[c * 3 + 1] + u[c * 3 + 1], X[c * 3 + 2] + u[c * 3 + 2], o.front ? o.front.skin[m] : 0)[0] > -.01)
              || reached.some((i) => o.seen[i] - outOf(o.goal, ...carried3(i, u), o.front ? o.front.seen[i] : 0)[0] > -.01);
          }
          else leant = least < .01;
        });
        return go && (had || leant);
      },
      /* As on the first day, so that the same steps give the same numbers. */
      restart() {
        solids.forEach((o) => {
          if (o.half) Object.assign(o, { at: o.first.slice(0, 3), axes: o.first.slice(3) });
          else Object.assign(o, { from: o.first.slice(0, 3), to: o.first.slice(3) });
          Object.assign(o, { goal: null, left: 0, close: [] });
        });
        [turn, leant, limits, made.sunk, made.pressed, made.slips] = [0, false, null, 0, false, 0];
        spare.fill(1);
        touched.fill(0);
      },
      get leant() { return leant; },
      limit(list) { limits = list; },
      reads, readAt, readBy, spots: at, cell, foot: { x: fx, y: fy, z: fz, rx, ry }, heart, size: Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 };
    return made;
  }
