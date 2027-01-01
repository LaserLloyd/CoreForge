  /* ---- Springs: the soft parts of a figure in space ----
     Based on: the soft body of flesh.js, here with three directions that are real; what a bone does is felt in the bone's own frame
     (d'Alembert); contact as in contact.js; cloth as threads of a set length over it (position based dynamics, Müller and others, 2007).
     Own code. The same body, the same kinds and the same numbers as for a picture: only what goes in and what comes out is another
     thing. It knows no engine: every list is a plain one, and a typed one will do.

       const soft = softFigure(masses, places, { height: 1.7 });
       soft.step(1 / 60, bones, { left: true });          // once a picture
       soft.shift          // x, y, z for each place, in metres of the figure at rest: added before the bones move it

     Everything is said for the figure at rest: metres, y up. masses: { name, bone, centre, radius, axis, set, kind, material, lively,
     weight, bounce }: axis is the way it stands out of the body; `left…` and `right…` of one name are a pair. set: numbers of the
     kind by name (docs/parts/stage.figure.md).
     places: { pos, nor, W, inv, E, D }: x, y, z and the way out for each; W: how much each has of each mass, row by row; and for what
     is worn inv: how free it is, 0 for skin and for a border that is sewn on, E: pairs of places that a thread joins, D: how long it is.
     bones: { name: { R: nine numbers in rows, p: where it is now, r: where it is at rest } }.
     Each mass has a grid on the plane it is fixed to, y down along it and z out of the body, and its places hang on that grid by cubic
     B-splines. The same steps give the same numbers. */
  const FIGURE_KINDS = [
    [/breast|bust|chest/i, 'bust'], [/buttock|glute/i, 'buttocks'], [/belly|stomach/i, 'belly'], [/thigh/i, 'thigh'], [/cheek/i, 'cheek']
  ];
  const HEELS = { bust: .03, buttocks: .2, belly: .08, thigh: .22 };          // metres a second that a heel gives it as it lands
  const HEAD_OF = 1 / 7.5, CELLS = 4.5, REACH = 1.8;          // a head of a grown figure; cells in a radius; radii a grid reaches at most
  const LEAPS = 12;          // metres a second: faster than that it was set down somewhere else
  const EARTH = 9.81, THREADS = 3, CLOTH_FINE = 1 / 120;
  /* size and deep in metres on a figure of 1.7. */
  const FIGURE_TOUCHES = {
    slap: { size: .05, deep: .034 }, poke: { size: .024, deep: .03 }, pat: { size: .04, deep: .012 },
    press: { size: .036, deep: .042, held: true }
  };
  const REACHES = 1.7;          // flesh gives way to a hand only in part: so much further it has to go to be as deep as said. Measured
  const inner3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit3 = (a) => {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const turned3 = (R, a) => [0, 3, 6].map((k) => R[k] * a[0] + R[k + 1] * a[1] + R[k + 2] * a[2]);
  const back3 = (R, a) => [0, 1, 2].map((k) => R[k] * a[0] + R[k + 3] * a[1] + R[k + 6] * a[2]);
  /* How it has turned from one frame to the next, as an axis times an angle, seen from itself. */
  function turnBetween(A, B) {
    const at = (i, k) => A[i] * B[k] + A[i + 3] * B[k + 3] + A[i + 6] * B[k + 6];
    const v = [at(2, 1) - at(1, 2), at(0, 2) - at(2, 0), at(1, 0) - at(0, 1)].map((k) => k / 2);
    const s = Math.hypot(...v), c = (at(0, 0) + at(1, 1) + at(2, 2) - 1) / 2;
    return s < 1e-9 ? [0, 0, 0] : v.map((k) => k * Math.atan2(s, c) / s);
  }

  function softFigure(list, places, { height = 1.7, way = {} } = {}) {
    const { pos, nor, W } = places, count = floor(pos.length / 3), many = list.length, size1 = height / 1.7;
    const inv = places.inv || new Float32Array(count), E = places.E || [], D = places.D || [];
    const set = Object.assign({ amount: 1, heavy: 1, bounce: 1, cloth: null }, way), down0 = [0, -1, 0];
    const shift = new Float32Array(count * 3), under = new Float32Array(count * 3), before = new Float32Array(count * 3);
    const spot = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
    const worn = Int32Array.from({ length: count }, (_, i) => i).filter((i) => inv[i] > 0);
    /* A place never takes more than all of what carries it. */
    const less = Float32Array.from({ length: count }, (_, i) => {
      let sum = 0;
      for (let b = 0; b < many; b++) sum += W[i * many + b];
      return 1 / max(1, sum);
    });
    const kindOf = (o) => (own(SOFT_BODIES, o.kind) ? o.kind : (FIGURE_KINDS.find(([name]) => name.test(o.name)) || [0, 'flesh'])[1]);
    const sideOf = (o) => (/^left/i.test(o.name) ? 1 : /^right/i.test(o.name) ? -1 : 0);
    const restOf = (o) => o.name.slice(sideOf(o) > 0 ? 4 : 5);
    const palOf = (o) => sideOf(o) && list.find((q) => sideOf(q) === -sideOf(o) && restOf(q) === restOf(o));
    /* `cloth`: a material by its name, or a number, 0 loose to 1 tight. */
    const clothNow = () => {
      if (own(CLOTHS, set.cloth)) return CLOTHS[set.cloth];
      const much = clamp(num(set.cloth, .8)), { loose, tight } = CLOTHS, mixed = {};
      Object.keys(tight).forEach((k) => { mixed[k] = loose[k] + (tight[k] - loose[k]) * much; });
      return mixed;
    };
    const coverNow = () => (own(COVERS, set.cloth) ? set.cloth : num(set.cloth, .8) < .4 ? 'loose' : 'tight');

    const masses = list.map((o, n) => ({ o, n, pal: palOf(o), x: [0, 0, 0] }));
    let pairs = [], built = '', rests = true, still = true, clothRests = true, holds = [];
    masses.forEach(placeMass);
    /* The plane it is fixed to, what lies over it, and which places hang on it. */
    function placeMass(m) {
      const { o, n } = m, out = unit3(o.axis || [0, 0, 1]), falls = inner3(down0, out);
      const low = abs(falls) < .95 ? down0.map((v, k) => v - out[k] * falls) : [0, 0, 1].map((v, k) => v - out[k] * out[2]);
      const y = unit3(low), x = cross3(y, out);
      m.axes = [x, y, out];
      m.local = (a) => m.axes.map((axis) => inner3(axis, a));
      m.rest = (a) => [0, 1, 2].map((k) => x[k] * a[0] + y[k] * a[1] + out[k] * a[2]);
      m.kind = kindOf(o);
      m.has = [];
      let all = 0, covered = 0, wide = o.radius * .8;
      for (let i = 0; i < count; i++) {
        const much = W[i * many + n];
        if (!(much > .003)) continue;
        const at = m.local(spot(i).map((v, k) => v - o.centre[k]));
        m.has.push([i, much, at]);
        all += much;
        if (inv[i] > 0) covered += much;
        if (much > .03) wide = max(wide, abs(at[0]), abs(at[1]));
      }
      m.covered = covered > all * .3;
      m.wide = min(wide, o.radius * REACH);
    }
    function build() {
      const now = JSON.stringify([set.heavy, set.bounce, set.cloth]);
      if (now === built) return;
      built = now;
      masses.forEach(buildMass);
      const shoved = gathered();
      pairs = masses.flatMap((m, n) => masses.slice(n + 1).filter((q) => q.o === m.pal || beside3(m, q)).map((q) => (q.o === m.pal && sideOf(m.o) < 0 ? meet(q, m, shoved) : meet(m, q, shoved))));
      restart();
      holds.forEach((held) => held.again());          // the new ones know nothing of a hand that lies there
    }
    function buildMass(m) {
      const { o, has, wide } = m, R = o.radius, g = R / CELLS;
      const side = Math.ceil(wide * 2 / g) + 5, cells = side * side, middle = (side - 1) / 2;
      const T = m.T = tunedBody({
        kind: m.kind, hold: '', beat: sideOf(o) < 0 ? 1.2 : 0,
        lively: num(o.lively, 1), weight: num(o.weight, 1) * set.heavy, bounce: num(o.bounce, 1) * set.bounce,
        material: own(COVERS, o.material) ? o.material : m.covered ? coverNow() : 'bare',
        set: Object.assign({}, o.set)
      }, R / (height * HEAD_OF));
      const share = new Float32Array(cells), high = new Float32Array(cells), near = new Float32Array(cells);
      let base = 0, rim = 0, lowest = 1e9;
      has.forEach(([, much, at]) => {
        const x = at[0] / g + middle, y = at[1] / g + middle;
        lowest = min(lowest, at[2]);
        if (much > .03 && much < .3) {
          base += at[2];
          rim++;
        }
        for (let row = max(0, Math.ceil(y - 2)); row <= min(side - 1, y + 2); row++) {
          for (let column = max(0, Math.ceil(x - 2)); column <= min(side - 1, x + 2); column++) {
            const k = exp(-((column - x) ** 2 + (row - y) ** 2) / .8), i = row * side + column;
            near[i] += k;
            share[i] += k * much;
            high[i] += k * at[2];
          }
        }
      });
      base = rim ? base / rim : lowest;
      const tall = max(1, wide / g), loose = (i) => clamp(.5 + (floor(i / side) - middle) / tall / 2);
      for (let i = 0; i < cells; i++) {
        share[i] = near[i] > .02 ? share[i] / near[i] : 0;
        high[i] = near[i] > .02 ? clamp((high[i] / near[i] - base) / g, 0, 2 * R / g) + .5 : .5;
      }
      const d = m.local(down0), pal = m.pal && m.local(unit3(m.pal.centre.map((v, k) => v - o.centre[k])));
      Object.assign(m, { g, side, middle, share, drawn: d });
      m.flesh = fleshOf({
        w: side, h: side, thick: high, open: true, solid: true,
        free: share.map((v) => (v > .02 ? 1 : 0)), hold: share.map((_, i) => 1 - .3 * (loose(i) * 2 - 1)),
        late: share.map((_, i) => T.late * loose(i)), sink: T.sink, hz: T.hz, damp: T.damp, ripple: T.ripple, firm: T.firm,
        most: T.far * R / g, sag: T.sag, drawn: d, pivot: [middle, middle], meets: pal ? [pal[0], pal[1], MEETS] : null
      });
      /* What each place reads: the first of sixteen of the grid, how much of each, all of it times its share of the mass. */
      m.who = Int32Array.from(has, (q) => q[0]);
      m.first = new Int32Array(has.length);
      m.much = new Float32Array(has.length * 16);
      has.forEach(([i, much, at], e) => {
        const [x, y] = [0, 1].map((k) => clamp(at[k] / g + middle, 1, side - 2.001)), left = floor(x), top = floor(y);
        const a = spline(x - left), b = spline(y - top);
        m.first[e] = (top - 1) * side + left - 1;
        /* Beside what is free the grid stands still: it does not count, or a rim would lag behind its own share. */
        let live = 0;
        for (let k = 0; k < 16; k++) if (share[m.first[e] + (k >> 2) * side + (k & 3)] > .02) live += a[k & 3] * b[k >> 2];
        for (let k = 0; k < 16; k++) m.much[e * 16 + k] = a[k & 3] * b[k >> 2] * much * less[i] / max(.3, live);
      });
      m.top = has.reduce((best, q, e) => (q[1] > has[best][1] ? e : best), 0);
      m.at = m.R = m.v = null;
    }
    const forget = (m) => {
      m.at = m.R = m.v = null;
      m.go = [0, 0, 0];
      m.gone = [0, 0, 0, 0, 0, 0];
      m.jolt = [0, 0, 0];
      m.leans = [0, 0, 0];
      m.x = [0, 0, 0];
      m.flesh.reset();
    };

    /* What the bone did in this step, as the mass feels it: it speeds up or slows down, it turns, and weight pulls another way. */
    function carry(m, dt, bones, strikes, gravity) {
      const { o, T, g } = m, b = bones[o.bone] || bones.chest;
      if (!b) return;
      const p = turned3(b.R, o.centre.map((v, k) => v - b.r[k])).map((v, k) => v + b.p[k]);
      const v = m.at ? p.map((k, a) => (k - m.at[a]) / dt) : null;
      if (dt > .4 || (v && Math.hypot(...v) > LEAPS * size1)) forget(m);
      else if (v) {
        const amount = set.amount, spin = m.local(turnBetween(m.R, b.R)).map((k) => k * amount);
        let faster = m.v ? m.local(back3(b.R, v.map((k, a) => k - m.v[a]))) : [0, 0, 0];
        const foot = sideOf(o) > 0 ? strikes.left : sideOf(o) < 0 ? strikes.right : strikes.left || strikes.right;
        if (foot) faster = faster.map((k, a) => k - m.drawn[a] * num(HEELS[m.kind], .05) * size1);
        const top = T.far * o.radius * T.hz * 10, all = Math.hypot(...faster), k = all > 1e-6 ? top * Math.tanh(all / top) / all : 1;
        const felt = [faster[0] * k * T.gain * T.side * amount, faster[1] * k * T.gain * amount, faster[2] * k * T.gain * amount];
        m.jolt = m.rest(felt);
        m.go = m.go.map((s, a) => s + felt[a]);
        const [gx, gy, gz] = m.go.map((s) => s * dt / g);
        [gx, gy, spin[2], gz, spin[0], -spin[1]].forEach((s, a) => { m.gone[a] += s; });
        m.v = v;
      }
      m.at = p;
      m.R = Array.from(b.R);
      const pull = back3(b.R, gravity);
      m.leans = pull.map((k, a) => k - down0[a]);
      m.pull = m.local(pull).map((k, a) => m.drawn[a] + PULL_SEEN * (k - m.drawn[a]));
      m.flesh.step(dt, m.gone, m.pull);
    }
    function step(dt, bones, strikes = {}, gravity = down0) {
      if (!many || !(dt > 0)) return shift;
      build();
      pairs.forEach((c) => c.push(dt));
      masses.forEach((m) => carry(m, dt, bones, strikes, gravity));
      rests = masses.every((m) => m.flesh.rests && !m.flesh.at.some((v) => v)) && !holds.length;
      if (rests && still) return shift;
      before.set(under);
      read();
      pairs.forEach((c) => c.part());
      masses.forEach((m) => {
        const e = m.who[m.top] * 3;
        m.x = [under[e], under[e + 1], under[e + 2]];
      });
      if (worn.length) drape(dt);
      else shift.set(under);
      still = rests && clothRests;
      return shift;
    }
    /* How far every place goes with what lies under it. */
    function read() {
      under.fill(0);
      masses.forEach(({ flesh: { at }, who, first, much, side, g, axes: [x, y, z] }) => {
        for (let e = 0; e < who.length; e++) {
          let a = 0, b = 0, c = 0;
          for (let k = 0, n = e * 16; k < 16; k++, n++) {
            const j = (first[e] + (k >> 2) * side + (k & 3)) * 3;
            a += at[j] * much[n];
            b += at[j + 1] * much[n];
            c += at[j + 2] * much[n];
          }
          const i = who[e] * 3;
          for (let k = 0; k < 3; k++) under[i + k] += (a * x[k] + b * y[k] + c * z[k]) * g;
        }
      });
    }

    /* Two of different parts that can run into each other: near, and with no skin in common. What shares its skin is drawn together by it. */
    function beside3(m, q) {
      const far = Math.hypot(...m.o.centre.map((v, k) => v - q.o.centre[k])), [a, b] = [m.o.radius, q.o.radius];
      if (far < max(a, b) || far > a + b + NEAR * min(a, b)) return false;
      const own1 = new Set(m.has.filter(([, much]) => much > .05).map(([i]) => i));
      return !q.has.some(([i, much]) => much > .05 && own1.has(i));
    }
    /* Two that meet, as in contact.js: rows down the line between them, each with the place of either half that stands out furthest towards
       the other. push: before a step, on the bodies; part: after it, on what is seen. */
    function meet(one, other, shoved) {
      const both = [one, other], e = unit3(other.o.centre.map((v, k) => v - one.o.centre[k]));
      const t = unit3(down0.map((v, k) => v - e[k] * inner3(down0, e)));
      const mid = one.o.centre.map((v, k) => (v + other.o.centre[k]) / 2), R = (one.o.radius + other.o.radius) / 2, rows = [];
      const gone = (i, a) => under[i * 3] * a[0] + under[i * 3 + 1] * a[1] + under[i * 3 + 2] * a[2];
      const seen = both.map((m, n) => m.has.filter(([i, much]) => much > .3 && much > W[i * many + both[1 - n].n]).map(([i, , at]) => {
        const from = spot(i).map((v, k) => v - mid[k]);
        return { i, at, e: inner3(from, e), t: inner3(from, t) };
      }));
      for (let k = 0; k < ROWS; k++) {
        const off = R * .8 * (k / (ROWS - 1) * 2 - 1);
        const out = (n) => (best, q) => (!best || (n ? q.e < best.e : q.e > best.e) ? q : best);
        const rim = seen.map((l, n) => l.filter((q) => abs(q.t - off) < R * .2).reduce(out(n), null));
        if (rim[0] && rim[1]) rows.push({ rim, gap: max(0, rim[1].e - rim[0].e), was: null, now: null });
      }
      const spots = both.map((m, n) => rows.map((r) => {
        const x = r.rim[n].at[0] / m.g + m.middle, y = r.rim[n].at[1] / m.g + m.middle, wide = PUSHED * m.o.radius / m.g, out = [];
        for (let i = 0; i < m.share.length; i++) {
          const much = exp(-((i % m.side - x) ** 2 + (floor(i / m.side) - y) ** 2) / wide / wide);
          if (much > .02) out.push([i, much / ROWS * 2.5]);
        }
        return out;
      }));
      const wide = R * 1.6 / (ROWS - 1), deep = GIVES_WAY * R;
      const gives = both.map((m, n) => rows.map((r) => m.has.map(([i, much]) => {
        const from = spot(i).map((v, k) => v - mid[k]);
        const inwards = (r.rim[n].e - inner3(from, e)) * (n ? -1 : 1), beside = inner3(from, t) - r.rim[n].t;
        return much * exp(-beside * beside / wide / wide / 2) * (1 - smooth(clamp(inwards / deep)));
      })));
      const placeIn = both.map((m) => new Map(m.has.map(([i], k) => [i, k])));
      const come = rows.map((r) => rows.map((_, k) => gives[0][k][placeIn[0].get(r.rim[0].i)] + gives[1][k][placeIn[1].get(r.rim[1].i)]));
      const gapNow = (r) => r.gap + gone(r.rim[1].i, e) - gone(r.rim[0].i, e);
      return {
        gaps: () => rows.map(gapNow),
        push(dt) {
          if (!rows.length || both.every((m) => m.flesh.rests)) return;
          const pushes = [[], []];
          pushesOf(rows, dt, both.map((m) => (2 * PI * m.T.hz) ** 2)).forEach((push, n) => {
            if (!push) return;
            const [across, along] = push;
            both.forEach((m, a) => {
              const [x, y] = m.local(e.map((v, i) => (across * v + along * t[i]) * (a ? 1 : -1) / m.g));
              spots[a][n].forEach(([i, much]) => pushes[a].push([i, x * much, y * much]));
            });
          });
          both.forEach((m, a) => shoved(both, m, pushes[a]));
        },
        part() {
          rows.forEach((r) => { r.now = [gapNow(r), gone(r.rim[1].i, t) - gone(r.rim[0].i, t)]; });
          const need = rows.map((r) => max(0, -r.now[0]));
          if (!need.some((v) => v > 1e-5)) return;
          const much = balanced(need, come);
          both.forEach((m, a) => m.has.forEach(([i], k) => {
            const far = much.reduce((sum, v, n) => sum + v * gives[a][n][k], 0) * (a ? 1 : -1);
            for (let c = 0; c < 3; c++) under[i * 3 + c] += e[c] * far;
          }));
        },
        restart() {
          rows.forEach((r) => { r.was = r.now = null; });
          both.forEach((m) => shoved(both, m, []));
        }
      };
    }

    /* What is worn: dragged along by what is under it, with a weight of its own that this feels; its threads get hardly longer. It slips
       so far and no further, and is never in the flesh. */
    const speed = new Float32Array(count * 3), start = new Float32Array(count * 3);
    const joltAt = masses.map(({ has }) => has.filter(([i]) => inv[i] > 0).map(([i, much]) => [i * 3, much * less[i]]));
    const radius = masses.reduce((sum, m) => sum + m.o.radius, 0) / max(1, many);
    function drape(dt) {
      const K = clothNow(), w0 = 2 * PI * K.hz, stiff = w0 * w0, rub = 2 * K.damp * w0, slide = K.slide * radius;
      const steps = max(1, Math.ceil(min(dt, .4) / CLOTH_FINE - 1e-6)), h = min(dt, .4) / steps, slower = 1 / (1 + h * rub + h * h * stiff);
      const drags = K.weight && !rests ? new Float32Array(count * 3) : null;
      let quick = 0, far = 0;
      for (let i = 0; i < count; i++) if (!(inv[i] > 0)) for (let k = i * 3; k < i * 3 + 3; k++) shift[k] = under[k];
      for (let s = 0; s < steps; s++) {
        const part = (s + 1) / steps;
        start.set(shift);
        masses.forEach((m, n) => joltAt[n].forEach(([i, much]) => {
          for (let k = 0; k < 3; k++) speed[i + k] += much * (m.leans[k] * EARTH * h - m.jolt[k] / steps);
        }));
        worn.forEach((i) => {
          const free = inv[i];
          for (let k = i * 3; k < i * 3 + 3; k++) {
            const goal = before[k] + (under[k] - before[k]) * part, goes = (under[k] - before[k]) / steps / h;
            speed[k] = (speed[k] + h * (stiff * (goal - shift[k]) + rub * goes)) * slower;
            shift[k] += speed[k] * h;
            shift[k] += (goal - shift[k]) * (1 - free);
          }
        });
        for (let turn = 0; turn < THREADS; turn++) pullThreads(turn % 2);
        worn.forEach((i) => {
          const j = i * 3, n = [nor[j], nor[j + 1], nor[j + 2]];
          const off = [0, 1, 2].map((k) => shift[j + k] - before[j + k] - (under[j + k] - before[j + k]) * part);
          const up = inner3(off, n), along = off.map((v, k) => v - up * n[k]), l = Math.hypot(...along), keep = l > slide ? slide / l : 1;
          for (let k = 0; k < 3; k++) {
            if (up < 0 || keep < 1) shift[j + k] += along[k] * (keep - 1) - (up < 0 ? up * n[k] : 0);
            const v = (shift[j + k] - start[j + k]) / h;
            if (drags) drags[j + k] += (stiff * off[k] + rub * (v - (under[j + k] - before[j + k]) / steps / h)) * K.weight / steps;
            speed[j + k] = v;
            quick = max(quick, abs(v));
            far = max(far, abs(off[k]));
          }
        });
      }
      if (drags) masses.forEach((m) => haulOf(m, drags));
      clothRests = rests && quick < .002 * radius && far < .01 * radius;
      if (clothRests) {
        shift.fill(0);
        speed.fill(0);
        masses.forEach((m) => m.flesh.haul(new Float32Array(m.share.length * 2)));
      }
    }
    function pullThreads(back) {
      for (let q = 0; q < D.length; q++) {
        const n = back ? D.length - 1 - q : q, i = E[n * 2], j = E[n * 2 + 1], all = inv[i] + inv[j];
        if (!all) continue;
        const a = i * 3, b = j * 3, x = pos[a] + shift[a] - pos[b] - shift[b], y = pos[a + 1] + shift[a + 1] - pos[b + 1] - shift[b + 1];
        const z = pos[a + 2] + shift[a + 2] - pos[b + 2] - shift[b + 2], l = sqrt(x * x + y * y + z * z) || 1e-9;
        const longer = l - D[n] * (1 + STRETCHES), shorter = l - D[n] * (1 - GATHERS);
        const off = longer > 0 ? longer : shorter < 0 ? shorter * .5 : 0;
        if (!off) continue;
        const k = off / l / all, one = k * inv[i], two = k * inv[j];
        shift[a] -= x * one;
        shift[a + 1] -= y * one;
        shift[a + 2] -= z * one;
        shift[b] += x * two;
        shift[b + 1] += y * two;
        shift[b + 2] += z * two;
      }
    }
    /* The other way: what drags the cloth along feels as much, spread over its grid. */
    function haulOf(m, drags) {
      const { side, share, first, who, axes: [x, y], g } = m;
      const pulls = new Float32Array(side * side * 2), near = new Float32Array(side * side);
      for (let e = 0; e < who.length; e++) {
        if (!(inv[who[e]] > 0)) continue;
        const i = who[e] * 3, d = [drags[i], drags[i + 1], drags[i + 2]], a = inner3(d, x) / g, b = inner3(d, y) / g;
        for (let k = 0; k < 16; k++) {
          const j = first[e] + (k >> 2) * side + (k & 3), much = m.much[e * 16 + k];
          near[j] += much;
          pulls[j * 2] += a * much;
          pulls[j * 2 + 1] += b * much;
        }
      }
      for (let j = 0; j < near.length; j++) {
        const k = near[j] > .05 && share[j] > .02 ? 1 / near[j] : 0;
        pulls[j * 2] *= k;
        pulls[j * 2 + 1] *= k;
      }
      m.flesh.haul(pulls);
    }

    /* A hand: at, a place of the surface at rest, and to, the way it goes. Gives { on, deep(far), move(at), free() }. */
    function touch(kind, at, to, { hard = 1, size } = {}) {
      build();
      const K = own(FIGURE_TOUCHES, kind) ? FIGURE_TOUCHES[kind] : FIGURE_TOUCHES.poke, way1 = unit3(to || [0, 0, -1]), on = [];
      let deep = K.deep * hard * size1, hands = [];
      const wide = (num(size) || K.size * size1), landed = (p) => {
        const hits = [];
        masses.forEach((m) => {
          if (!m.T.reach) return;
          const q = m.local(p.map((v, k) => v - m.o.centre[k])), x = q[0] / m.g + m.middle, y = q[1] / m.g + m.middle;
          const i = round(y) * m.side + round(x), end = m.side - .5;
          if (x >= 0 && y >= 0 && x < end && y < end && abs(q[2]) < m.o.radius * 1.5 && m.share[i] > .15) hits.push([m, [x, y]]);
        });
        return hits;
      };
      const lay = (p) => { hands = landed(p).map(([m, q]) => ({ m, hand: m.flesh.press({ at: q, size: wide / m.g }) })); };
      const pressTo = () => hands.forEach(({ m, hand }) => hand.to(m.local(way1).map((v) => v * deep * REACHES / m.g)));
      landed(at).forEach(([m, q]) => {
        on.push(m.o.name);
        /* As deep as said on a part of middling firmness: how hard follows from how fast it swings back. */
        if (!K.held) m.flesh.hit({ at: q, to: m.local(way1), size: wide / m.g, hard: deep / (m.T.far * m.o.radius) * REACHES });
      });
      let place = at;
      const held = { deep: () => deep, again() { lay(place); pressTo(); } };
      if (K.held && on.length) {
        lay(at);
        pressTo();
        holds.push(held);
      }
      rests = still = false;
      return {
        on,
        deep(far) {
          deep = num(far);
          pressTo();
        },
        move(p) {
          if (!holds.includes(held)) return;
          hands.forEach(({ hand }) => hand.free());
          place = p;
          lay(p);
          pressTo();
        },
        free() {
          hands.forEach(({ hand }) => hand.free());
          hands = [];
          holds = holds.filter((v) => v !== held);
        }
      };
    }
    function restart() {
      masses.forEach(forget);
      pairs.forEach((c) => c.restart());
      [shift, under, before, speed].forEach((l) => l.fill(0));
      rests = still = clothRests = true;
    }
    build();
    return {
      step, touch, set, masses, shift, restart,
      get rests() { return rests && still; },
      get gaps() { return pairs.map((c) => c.gaps()); }
    };
  }
