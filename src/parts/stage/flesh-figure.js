  /* ---- Springs: the soft parts of a figure in space ----
     Based on: the soft body of flesh.js, here with three directions that are real; what a bone does is felt in the bone's own frame
     (d'Alembert); contact as in contact.js, and in layers by heights over the line between two; cloth as threads of a set length over
     it (position based dynamics, Müller and others, 2007). Own code. The same body, the same kinds and the same numbers as for a
     picture: only what goes in and what comes out is another thing. It knows no engine: every list is a plain one, and a typed one
     will do.

       const soft = softFigure(masses, places, { height: 1.7 });
       soft.step(1 / 60, bones, { left: true });          // once a picture
       soft.shift          // x, y, z for each place, in metres of the figure at rest: added before the bones move it

     Everything is said for the figure at rest: metres, y up. masses: { name, bone, centre, radius, axis, set, kind, material, lively,
     weight, bounce }: axis is the way it stands out of the body; `left…` and `right…` of one name are a pair. set: numbers of the
     kind by name (docs/parts/stage.figure.md).
     places: { pos, nor, W, tri, inv, E, D }: x, y, z and the way out for each; tri: three places for each face, so that what is drawn
     keeps its size to the last (flesh-size.js); W: how much each has of each mass, row by row; and for what
     is worn inv: how free it is, 0 for skin and for a border that is sewn on, E: pairs of places that a thread joins, D: how long it is.
     bones: { name: { R: nine numbers in rows, p: where it is now, r: where it is at rest } }.
     A mass is filled with blocks in a skin (flesh-layers.js), and its places read the corners of those round them. With `light`, or with too few
     places, it stands in columns on a grid on the plane it is fixed to, y down along it and z out of the body, and its places hang on that
     grid by cubic B-splines. What is hard (`body`) pushes it, and where it leaves no room is let in: `sunk`. What was changed in `set` or in a
     mass shows from the next step on. The same steps give the same numbers. */
  const FIGURE_KINDS = [
    [/breast|bust|chest/i, 'bust'], [/buttock|glute/i, 'buttocks'], [/belly|stomach/i, 'belly'], [/thigh/i, 'thigh'], [/cheek/i, 'cheek']
  ];
  const HEELS = { bust: .03, buttocks: .2, belly: .08, thigh: .22 };          // metres a second that a heel gives it as it lands
  const HEAD_OF = 1 / 7.5, CELLS = 4.5, REACH = 1.8;          // a head of a grown figure; cells in a radius; radii a grid reaches at most
  /* The ways of a body are not alike: how much quicker it swings, and how much more it loses, to its side and to its front than up and
     down. push: from where on what the bone does counts ever less, in pulls that would take it to its far end. */
  const EACH_WAY = { hzSide: 1, dampSide: 1, gainSide: 1, hzFront: 1, dampFront: 1, gainFront: 1, push: 4 };
  const EACH_WAY_OF = { bust: { hzSide: 1.1, dampSide: 3, hzFront: 1.6, dampFront: 2, push: .35 }, thigh: { push: 8 } };
  /* In layers a part rolls as a whole and not only leans: so it goes as far with less of a push, to its side above all. A chest goes as far
     as measured on people: bare in a run about 40 mm up and down at a cup A, 78 on average, 99 at a G (Wood and others, 2012). grows: a
     smaller one is firmer and goes less far for its size too, up to this many times the size of its kind. looser: how much of damp is left
     far beyond life. What is that large swings slower than a step, so it can go on for longer without a walk building it up. */
  const IN_LAYERS = {
    bust: { hz: 2.35, damp: .21, looser: .5, goesOn: .6, sink: 6, gain: .9, far: 1.7, sag: .057, grows: .7, rises: .4, catches: .12 }, buttocks: { damp: .2, goesOn: .8, gain: .9 }, belly: { goesOn: .6, gain: 1.08 }, thigh: { hz: 11, damp: .15, gain: 5.5 }, cheek: { goesOn: .6, gain: .55 }, flesh: { goesOn: .6, gain: 1 }
  };
  const IN_COLUMNS = { thigh: { hz: 11, damp: .15, gain: 7 } };
  /* Flat on firm muscle, of an ordinary size, columns do as well and cost a third. What is sat on and what hangs is in layers. */
  const FLAT_KINDS = ['thigh', 'belly', 'cheek'];
  const CALMS = 1.4, CALMER = .9;          // what is worn lets it come to rest sooner: so much less swinging on by itself, and so much more friction far beyond life, next to none at an ordinary size; in a sports bra little is left
  const WAY_IN_LAYERS = { bust: { gainSide: 1.34, dampSide: 4.8, hzFront: 1.5, gainFront: 1.8, push: 2, tiltSide: 2, tiltFront: 3, spreads: .4 }, buttocks: { gainSide: 1.8 }, thigh: { gainSide: .6, push: 8 } };
  /* From three times life on: how much a step throws it to its side and front. So a chest goes about .7 of up and down to its side in a filmed
     walk at every size, as an ordinary one does; buttocks swing in time with the hips by themselves, and lose more on that way. */
  const GROWN_WAY = { side: .6, front: .8, sides: { bust: 1.6, buttocks: 1.1 }, calms: { buttocks: 2 } };
  const DEAD_STOP = 30;       // metres a second in a second: no run does that, a film that stops in one picture does
  /* Muscle under each, in metres on a figure of 1.7: how thick it is, and how much of it tenses by itself as the heel on its side lands. */
  const MUSCLES = { bust: [.006, 0], buttocks: [.03, 1], belly: [.01, .3], thigh: [.04, .8], cheek: [0, 0], flesh: [0, 0] };
  const DENTS_TO = .6;          // from life on, by so much more of it, it learns to keep a dent for a while, as memory foam does
  const BRACES = .5;          // tensed, all that lies on the muscle gets firmer too: by so much of itself, and a quarter of that from twice life on
  const TENSES = .03, EASES = .1;          // seconds: how fast it tenses, and how much longer than it was held it takes to let go
  const LATE = .65;          // of the delay of its far end: in space a block hands a jerk on from what carries it to its skin by itself
  const LEAPS = 12;          // metres a second: faster than that it was set down somewhere else
  const EARTH = 9.81, THREADS = 3, CLOTH_FINE = 1 / 120;
  /* size and deep in metres on a figure of 1.7. */
  const BLOWN = .08;
  const FIGURE_TOUCHES = {
    slap: { size: .05, deep: .034, grows: 1.3 }, poke: { size: .024, deep: .03 }, pat: { size: .04, deep: .012, grows: 1.3 },
    press: { size: .036, deep: .042, held: true }
  };
  const FREE_FROM = .15, BELONGS = .25;          // of its share of a mass: from where a place is soft, and from where it goes along whole
  const LAYERS_NEED = 24, LAYERS_FROM = 1.25, DEEP_FAR = 1.4, GROWN = 3, LIFTS = .2, TIES_FROM = 9e-4, TIES_LEAST = .003;          // how many places it takes; from how many times life on with `light`; radii it may go; from how many times life on it swings freely; how many radii an arm straight up lifts it; below .03 of its hang, squared, or below so much on a figure of 1.7, one half no longer pulls at the other: so both come to rest
  const REACHES = 1.7;          // flesh gives way to a hand only in part: so much further it has to go to be as deep as said. Measured
  const HITS = 2;          // in layers what is hit for a moment hands most of it on to what lies round it: so it takes a harder blow. Measured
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

  /* What soft parts run into, from the joints of a figure at rest: { hips: [x, y, z], leftUpperLeg: … }, by the names VRM has. A bar for
     each limb, on the bone it goes with, and a block for the trunk. wide: how thick one is, by name, in metres. */
  const LIMBS = {
    UpperArm: ['LowerArm', .045], LowerArm: ['Hand', .035], Hand: [null, .045], UpperLeg: ['LowerLeg', .075], LowerLeg: ['Foot', .05]
  };
  function figureShapes(joints, { height = 1.7, wide = {} } = {}) {
    const size1 = height / 1.7, out = [], { hips } = joints, top = joints.neck || joints.upperChest || joints.chest;
    if (hips && top) {
      const arms = ['left', 'right'].map((side) => joints[side + 'UpperArm']).filter(Boolean), half = num(wide.trunk, arms.length ? .85 * abs(arms[0][0] - hips[0]) : .15 * size1);
      const low = hips[1] - .08 * size1, deep = .1 * size1;
      out.push({ at: [hips[0], (low + top[1]) / 2, (hips[2] + top[2]) / 2], half: [half, (top[1] - low) / 2, deep], round: .06 * size1 });
    }
    ['left', 'right'].forEach((side) => Object.keys(LIMBS).forEach((limb) => {
      const bone = side + limb, from = joints[bone], to = LIMBS[limb][0] ? joints[side + LIMBS[limb][0]] : from;
      if (from && to) out.push({ bone, from: [...from], to: [...to], round: num(wide[limb], LIMBS[limb][1] * size1) });
    }));
    return out;
  }

  /* The way out of each place, where none is said: as its faces look, or else away from the middle of what it belongs to. */
  function waysOut({ pos, tri, W }, list) {
    const out = new Float32Array(pos.length), count = floor(pos.length / 3), many = list.length;
    for (let f = 0; tri && f + 2 < tri.length; f += 3) {
      const [a, b, c] = [tri[f], tri[f + 1], tri[f + 2]], on = (i, j) => [0, 1, 2].map((k) => pos[j * 3 + k] - pos[i * 3 + k]), n = cross3(on(a, b), on(a, c));
      [a, b, c].forEach((i) => { for (let k = 0; k < 3; k++) out[i * 3 + k] += n[k]; });
    }
    for (let i = 0; i < count; i++) {
      let way = [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]], most = -1;
      if (!(Math.hypot(...way) > 1e-12)) list.forEach((o, n) => {
        if (!(W[i * many + n] > most)) return;
        most = W[i * many + n];
        way = o.centre.map((v, k) => pos[i * 3 + k] - v);
      });
      unit3(way).forEach((v, k) => { out[i * 3 + k] = v; });
    }
    return out;
  }

  /* One that says no size has that of its places. */
  const sizedBy = ({ pos, W }, list) => list.map((o, n) => {
    if (o.radius > 0) return o;
    let far = .01;
    for (let i = 0; i * 3 < pos.length; i++) if (W[i * list.length + n] > .5) far = max(far, Math.hypot(...o.centre.map((v, k) => pos[i * 3 + k] - v)));
    return Object.assign({}, o, { radius: far });
  });

  const WARM = 24;          // pictures
  function softFigure(list, places, { height = 1.7, way = {}, body = null } = {}) {
    const { pos, W } = places, count = floor(pos.length / 3), many = list.length, size1 = height / 1.7;
    list = sizedBy(places, list);
    const nor = places.nor && places.nor.length === pos.length ? places.nor : waysOut(places, list);
    const inv = places.inv || new Float32Array(count), E = places.E || [], D = places.D || [];
    const set = Object.assign({ amount: 1, heavy: 1, bounce: 1, show: 1, cloth: null, light: false }, way), down0 = [0, -1, 0];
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
    /* A thigh that a file ties to the hips goes with its leg all the same: that leg is no hard thing that sweeps through it. */
    const aboutIt = (o, kind) => body && (kind === 'thigh' ? body.filter((b) => b.bone === o.bone || !(sideOf(o) < 0 ? /^rightUpperLeg/ : sideOf(o) ? /^leftUpperLeg/ : /UpperLeg/).test(b.bone)) : body);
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

    const coverOf = ({ o, covered }) => (own(COVERS, o.material) ? o.material : covered ? coverNow() : 'bare');

    const masses = list.map((o, n) => ({ o, n, pal: palOf(o), x: [0, 0, 0] }));
    const skin = places.tri && places.tri.length ? skinRound({ pos, tri: places.tri, many, share: (i, n) => W[i * many + n], size: size1, radii: list.map((o) => o.radius), centres: list.map((o) => o.centre), above: list.map((o) => ['bust', 'buttocks'].includes(kindOf(o))) }) : null;
    const sizes = skin ? sizeKept({ pos, tri: places.tri, many, share: (i, n) => W[i * many + n], along: skin.along }) : null;
    let pairs = [], shown = 1, rests = true, still = true, settled = false, clothRests = true, holds = [];
    masses.forEach(placeMass);
    /* The plane it is fixed to, what lies over it, and which places hang on it. */
    function placeMass(m) {
      const { o, n } = m, out = unit3(o.axis && Math.hypot(...o.axis) > 1e-9 ? o.axis : [0, 0, 1]), falls = inner3(down0, out);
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
      const same = [set.heavy, set.bounce, set.light, set.layers, set.real, set.lean, set.along, set.build, set.styled], changed = masses.filter((m) => {
        const { o } = m, now = JSON.stringify([same, coverOf(m), o.lively, o.weight, o.bounce, o.set, o.worn, o.drawnIn, o.build]);
        return m.built !== now && ((m.built = now), true);
      });
      if (!changed.length) return;
      changed.forEach((m) => {
        const old = m.flesh, [at, R, v] = [m.at, m.R, m.v];
        buildMass(m);
        if (old && m.flesh.goOn(old)) Object.assign(m, { at, R, v });
        else forget(m, true);
      });
      const shoved = gathered();
      pairs = masses.flatMap((m, n) => masses.slice(n + 1).filter((q) => q.o === m.pal || beside3(m, q)).map((q) => (q.o === m.pal && sideOf(m.o) < 0 ? meet(q, m, shoved) : meet(m, q, shoved))));
      pairs.forEach((c) => c.restart());
      rests = still = settled = false;
      holds.forEach((held) => held.again());          // the new ones know nothing of a hand that lies there
    }
    function buildMass(m) {
      const { o, has, wide } = m, R = o.radius, g = R / CELLS;
      const side = Math.ceil(wide * 2 / g) + 5, cells = side * side, middle = (side - 1) / 2;
      const material = m.cover = coverOf(m), inLayers = layered(m), worn = m.worn = inLayers && own(GARMENTS, material) ? GARMENTS[material] : null;
      const T = m.T = tunedBody({
        kind: m.kind, own: inLayers ? IN_LAYERS[m.kind] : IN_COLUMNS[m.kind], hold: '', beat: sideOf(o) < 0 ? .8 : 0,
        lively: num(o.lively, 1), weight: clamp(num(o.weight, 1) * num(set.heavy, 1), .05, 50), bounce: clamp(num(o.bounce, 1) * num(set.bounce, 1), .05, 50),
        material: worn ? 'bare' : material,
        set: Object.assign({}, EACH_WAY, inLayers ? WAY_IN_LAYERS[m.kind] : EACH_WAY_OF[m.kind], o.set)
      }, R / (height * HEAD_OF));
      m.build = own(BUILDS, o.build) ? o.build : set.build;
      m.lean = clamp(num(T.lean, num(set.lean, builtAs(m.build, 'lean', m.kind))));
      const styled = m.styled = clamp(num(T.styled, num(set.styled)));
      const trained = TRAINED[m.kind];
      m.along = num(set.along, 1) * num(T.along, 1) * (DRAWN_ALONG + (ALONG_GROWN - DRAWN_ALONG) * smooth(clamp((R / (SOFT_BODIES[m.kind].like * height * HEAD_OF) - 1) / (GROWN - 1))));
      m.trims = 1 - trained[1] * m.lean;
      T.hz *= (1 + trained[0] * m.lean) * (1 - STYLED.slower * styled);
      T.gain *= 1 - STYLED.less * styled;
      T.damp *= 1 - STYLED.on * styled;
      T.dampSide *= 1 - STYLED.side * styled;
      if (styled) T.rises = clamp(num(T.rises) + STYLED.hovers * styled, 0, .9);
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
            const k = exp(-((column - x) ** 2 + (row - y) ** 2) / .5), i = row * side + column;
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
      /* Lying on its back a chest runs out to both sides, as the cage under it slopes away: more than it is drawn to stand. */
      const beyond1 = 1 / (SOFT_BODIES[m.kind].like * height * HEAD_OF / R), plain1 = 1 - smooth(clamp((beyond1 - 1) / (GROWN - 1)));
      m.tilts = [num(T.tiltSide, 1), 1, num(T.tiltFront, 1)].map((k) => 1 + (k - 1) * plain1);
      m.outward = m.local([sideOf(o), 0, 0]);
      m.spreads = sideOf(o) ? num(T.spreads, 0) * plain1 : 0;
      m.muscle = { muscle: num(T.muscle, MUSCLES[m.kind][0]) * size1 * (1 + .5 * m.lean) / g, braces: num(T.braces, BRACES) * (1 - .75 * smooth(clamp((beyond1 - 1) / 1.1))) };
      if (inLayers) return buildDeep(m);
      T.gain *= m.trims;
      Object.assign(m, { deep: null, free: 1, lacks: 0, ties: 0, arm: null });          // here what is worn is in the numbers of the kind (COVERS)
      const d = m.local(down0), pal = m.pal && m.local(unit3(m.pal.centre.map((v, k) => v - o.centre[k])));
      Object.assign(m, { g, side, middle, share, drawn: d });
      m.flesh = fleshOf({
        w: side, h: side, thick: high, open: true, solid: true,
        free: share.map((v) => (v > FREE_FROM ? 1 : 0)), hold: share.map((_, i) => 1 - .3 * (loose(i) * 2 - 1)),
        late: share.map((_, i) => T.late * LATE * loose(i)), sink: T.sink, hz: T.hz, damp: T.damp, goesOn: num(T.goesOn), ripple: T.ripple, firm: T.firm,
        most: T.far * R / g, sag: T.sag, drawn: d, ...m.muscle,
        quicker: [num(T.hzSide, 1), 1, num(T.hzFront, 1)], calmer: [num(T.dampSide, 1), 1, num(T.dampFront, 1)],
        pivot: [middle, middle], meets: pal ? [pal[0], pal[1], MEETS] : null
      });
      /* What each place reads: the first of sixteen of the grid, how much of each, all of it times its share of the mass. */
      m.who = Int32Array.from(has, (q) => q[0]);
      m.first = new Int32Array(has.length);
      m.much = new Float32Array(has.length * 16);
      m.goes = Float32Array.from(has, ([i, much]) => smooth(clamp(much / BELONGS)) * less[i]);
      const beside = aboutIt(m.o, m.kind);
      m.hard = beside && beside.some((b) => b.bone && b.bone !== m.o.bone) ? hardBeside({ has, pos, nor, o: m.o, body: beside }) : null;
      m.clear = m.hard ? new Float32Array(has.length) : null;
      m.back = new Float32Array(has.length);
      has.forEach(([i, much, at], e) => {
        const [x, y] = [0, 1].map((k) => clamp(at[k] / g + middle, 1, side - 2.001)), left = floor(x), top = floor(y);
        const a = spline(x - left), b = spline(y - top);
        m.first[e] = (top - 1) * side + left - 1;
        /* The body is fixed at its border, so what it hands out runs out to nothing by itself: a share only says who belongs to it. */
        const mine = smooth(clamp(much / BELONGS)) * less[i];
        for (let k = 0; k < 16; k++) m.much[e * 16 + k] = a[k & 3] * b[k >> 2] * mine;
      });
      m.top = has.reduce((best, q, e) => (q[1] > has[best][1] ? e : best), 0);
      m.at = m.R = m.v = null;
    }
    /* In layers (flesh-layers.js), or in columns on its foot (flesh.js)? A chest and buttocks in layers, as it comes. Of the other kinds, and
       with `light`, for a small device, of all, only what is larger than life and hangs out over its foot, because columns cannot hold that. */
    function layered(m) {
      const asked = own(m.o.set || {}, 'layers') ? m.o.set.layers : set.layers;
      if (asked === false || !fills(m)) return false;
      if (asked === true) return true;
      if (!set.light && !FLAT_KINDS.includes(m.kind)) return true;
      if (m.o.radius / (height * HEAD_OF) / SOFT_BODIES[m.kind].like < LAYERS_FROM) return false;
      const low = m.has.filter(([, much]) => much > .03 && much < .3), rim = low.length > 5 ? low : m.has.slice().sort((a, b) => a[1] - b[1]).slice(0, 12);
      const mid = [0, 1].map((k) => rim.reduce((sum, q) => sum + q[2][k], 0) / rim.length), foot = sqrt(rim.reduce((sum, q) => sum + (q[2][0] - mid[0]) ** 2 + (q[2][1] - mid[1]) ** 2, 0) / rim.length);
      return m.has.some(([, much, at]) => much > .9 && Math.hypot(at[0] - mid[0], at[1] - mid[1]) > foot * 1.3);
    }
    /* Blocks need some places that are soft and stand out on every side: a flat patch has nothing to fill. */
    function fills(m) {
      const soft = m.has.filter(([, much]) => much > .3), wide = [0, 1, 2].map((k) => max(...soft.map((q) => q[2][k])) - min(...soft.map((q) => q[2][k])));
      return m.has.length >= LAYERS_NEED && soft.length > 5 && wide.every((v) => v > .1 * m.o.radius);
    }
    function buildDeep(m) {
      const { o, has, T } = m, R = o.radius, g = m.g = R / CELLS, d = m.drawn = m.local(down0), life = SOFT_BODIES[m.kind].like * height * HEAD_OF / R;
      /* What weighs grows faster than what carries it: it swings slower, and hangs as far as its own rhythm says. Up to
         life it has the numbers of its kind; from three times that on it swings freely on its foot, and in between it is in between. */
      const made = madeOf(1 / life, clamp(num(T.real, num(set.real)))), own1 = Object.assign({ strong: made.strong, helps: made.helps, holds: 0 }, m.worn, plain(o.worn) ? o.worn : {}), grown = smooth(clamp((1 / life - 1) / (GROWN - 1))), mix = (a, b) => a + (b - a) * grown, far = mix(T.far * min(1, 1 / (life * num(T.grows, 0) || 1)) ** 1.5, DEEP_FAR * min(1, T.much)), most = far * R / g;
      const slow = num(T.slow, made.slow), hz = T.hz * max(slow > .5 ? .1 : .3, life ** slow) / clamp(life ** .55, .6, 1.5), rubs = 1 + num(T.rub, made.rub);
      const at = Float32Array.from(has.flatMap((q) => q[2].map((v) => v / g))), ways = Float32Array.from(has.flatMap(([i]) => m.local([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]])));
      const part = clamp(num(T.layered, made.layered)), own2 = plain(T.filling) ? T.filling : {}, rows = Object.keys(FILLING).map((k) => Object.assign({}, FILLING[k], own2[k]));
      const filling = part > 0 ? { edges: rows.slice(0, 2).map((r) => r.deep * size1 / g), rows: rows.map((r) => [r.heavy, r.shape, r.thick].map((v) => 1 + (v - 1) * part)) } : null;
      const L = m.deep = atOnce(latticeIn({ filling, at, nor: ways, share: has.map((q) => q[1]), falls: d, sheet: { steep: T.steep }, garment: m.worn && ((found) => garmentOf(m, found, own1)) }));
      const weighs = filling ? L.weighs : 1, hangs = mix(T.sag * T.far, weighs * EARTH / (2 * PI * hz) ** 2 / R) / far;
      const ways1 = (name, to) => (own(o.set || {}, name) ? num(T[name], 1) : mix(num(T[name], 1), to));
      m.T = Object.assign({}, T, { gainSide: ways1('gainSide', num(GROWN_WAY.sides[m.kind], min(num(T.gainSide, 1), GROWN_WAY.side))), gainFront: ways1('gainFront', min(num(T.gainFront, 1), GROWN_WAY.front)), hz, far, hangs: clamp(hangs, .05, .5), gain: T.much > 0 ? T.much * max(0, 1 + (T.gain / T.much - 1) * life) * m.trims * (1 + STYLED.more * m.styled * grown) : 0, push: num(T.push, 4) * mix(1, .6) });
      m.share = Float32Array.from(has, (q) => q[1]);
      const arm = m.kind === 'bust' && sideOf(o) && (body || []).find((b) => b.from && b.bone === (sideOf(o) > 0 ? 'left' : 'right') + 'UpperArm');
      m.arm = arm ? { bone: arm.bone, along: unit3(arm.to.map((v, k) => v - arm.from[k])) } : null;
      m.ties = num(own1.ties, 0);
      /* What it is drawn in held it up there. Worn no more, or something else in its place, it hangs as low as that leaves it. */
      const held = (q) => (q ? 1 - (1 - q.carries) * (1 - clamp(q.holds * made.helps, 0, .95)) : 0);
      m.lacks = own(COVERS, o.drawnIn) ? held(own(GARMENTS, o.drawnIn) ? GARMENTS[o.drawnIn] : null) - held(m.worn && own1) : 0;
      m.free = m.worn ? 1 - clamp(own1.holds * own1.helps, 0, .95) : own(RIGID, m.cover) ? 1 - RIGID[m.cover] * helpsAt(1 / life) : 1;
      const dents = num(T.dents, KEEPS_DENT.much * smooth(clamp((1 / life - 1) / DENTS_TO)));          // flesh of an ordinary size keeps no dent
      m.flesh = fleshOf({
        w: 1, h: 1, open: true, solid: true, layers: L, dents: dents > 0 ? { much: dents, fades: num(T.fades, KEEPS_DENT.fades) } : null, hz, damp: T.damp * rubs * mix(1, num(T.looser, 1)) * (1 + CALMER * grown * own1.holds), goesOn: num(T.goesOn) * max(0, 1 - CALMS * own1.holds), ripple: T.ripple, firm: T.firm, sink: mix(T.sink, 2), rises: num(T.rises, 0) * mix(1, .4), catches: num(T.catches, 0) * (1 - grown), ...m.muscle, most,
        sag: m.T.hangs, drawn: d, quicker: [mix(num(T.hzSide, 1), 1), 1, mix(num(T.hzFront, 1), 1)], calmer: [ways1('dampSide', num(GROWN_WAY.calms[m.kind], num(T.dampSide, 1))), 1, num(T.dampFront, 1)], pivot: [0, 0], skin: num(T.skin, 1)
      });
      m.who = Int32Array.from(has, (q) => q[0]);
      m.goes = m.much = Float32Array.from(has, ([i, much]) => smooth(clamp(much / BELONGS)) * less[i]);
      m.clear = new Float32Array(has.length);
      m.back = new Float32Array(has.length);
      m.top = has.reduce((best, q, e) => (q[1] > has[best][1] ? e : best), 0);
      m.solids = (aboutIt(o, m.kind) || [torso(m)]).map((b) => backed(m, { ...b, bone: b.bone || o.bone }));
      /* What most of it is drawn in cannot be in its way. */
      const inIt = solidsOf(m, null).map((b) => has.filter(([, much], e) => much > .5 && L.clearOf(b, e, at[e * 3], at[e * 3 + 1], at[e * 3 + 2])[0] < -.2 * R / g).length);
      m.solids = m.solids.filter((_, k) => inIt[k] < .3 * has.length);
      m.solids.forEach((b) => { b.within = false; });
      const inside = solidsOf(m, null).map((b) => !b.half && has.some(([, much], e) => much > .3 && L.clearOf(b, e, at[e * 3], at[e * 3 + 1], at[e * 3 + 2])[0] < -.2 * b.round));
      m.solids.forEach((b, k) => { b.within = inside[k]; });
      const drawnAt = solidsOf(m, null);
      L.meets(drawnAt);
      drawnAt.forEach((b, k) => { m.solids[k].front = b.front; });
      m.may = drawnAt.map((b) => Float32Array.from(has, (_, e) => min(0, L.clearOf(b, e, at[e * 3], at[e * 3 + 1], at[e * 3 + 2])[0])));
      m.at = m.R = m.v = null;
    }
    /* What is worn over it, in its own frame: where it is, and where its straps go. */
    function garmentOf(m, { heart, foot }, own1) {
      const { o, g, drawn } = m, up = (x, y, z) => -((x - heart[0]) * drawn[0] + (y - heart[1]) * drawn[1] + (z - heart[2]) * drawn[2]) / CELLS;
      const cover = (x, y, z) => 1 - smooth(clamp((up(x, y, z) - own1.neck) / .25 + .5));
      let straps = null;
      if (own1.strap > 0 && m.kind === 'bust') {
        const from = m.rest([foot.x * g, foot.y * g, foot.z * g]).map((v, k) => v + o.centre[k]), high = max(from[1] + 1.2 * foot.ry * g, .82 * height), behind = from[2] - .03 * size1;
        straps = { high: num(own1.from, .5) * CELLS - (heart[0] * drawn[0] + heart[1] * drawn[1] + heart[2] * drawn[2]), wide: .6 * foot.ry, much: own1.strap, to: (x) => m.local([m.rest(x)[0] * g * .7, high - o.centre[1], behind - o.centre[2]]).map((v) => v / g) };
      }
      return Object.assign({}, own1, { cover, straps, weight: EARTH / g });
    }
    /* What it hangs on when nothing else is said: a block as wide as the two of them are fixed, with round edges. */
    function torso(m) {
      const { o, deep: { foot }, g } = m, from = m.rest([foot.x * g, foot.y * g, foot.z * g]).map((v, k) => v + o.centre[k]), front = m.axes[2][2] < 0 ? -1 : 1, wide = max(foot.rx, foot.ry) * g;
      const half = [min(.13 * height, max(.1 * height, abs(from[0]) + 1.1 * wide)), .265 * height, .06 * height];
      return { at: [0, .615 * height, from[2] - front * half[2]], half, round: .035 * height };
    }
    /* The block it is fixed to goes on behind: what is pressed into it comes out in front again, and never at its back. */
    function backed(m, b) {
      if (!b.half || b.bone !== m.o.bone) return b;
      const { deep: { foot }, g } = m, out = m.axes[2], at = m.rest([foot.x * g, foot.y * g, foot.z * g]).map((v, k) => v + m.o.centre[k]), k = [0, 1, 2].reduce((best, a) => (abs(out[a]) > abs(out[best]) ? a : best), 0);
      if (at.some((v, a) => abs(v - b.at[a]) > b.half[a] + .5 * m.o.radius)) return b;
      const more = m.o.radius * 2, moved = [...b.at], half = [...b.half];
      moved[k] -= Math.sign(out[k]) * more;
      half[k] += more;
      return { ...b, held: { at: moved, half }, out: [k, Math.sign(out[k])] };
    }
    /* Where that is now, as the mass sees it. */
    function solidsOf(m, bones) {
      const mine = bones && (bones[m.o.bone] || bones.chest), seen = (b, p, free) => {
        const q = bones && b.bone !== m.o.bone && bones[b.bone];
        if (!q || !mine) return m.local(free ? p : p.map((v, k) => v - m.o.centre[k])).map((v) => (free ? v : v / m.g));
        const now = free ? turned3(q.R, p) : turned3(q.R, p.map((v, k) => v - q.r[k])).map((v, k) => v + q.p[k]);
        return free ? m.local(back3(m.R, now)) : m.local(back3(m.R, now.map((v, k) => v - m.at[k]))).map((v) => v / m.g);
      };
      return m.solids.map((b) => (b.half
        ? { at: seen(b, b.held ? b.held.at : b.at), half: (b.held || b).half.map((v) => v / m.g), axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].flatMap((a) => seen(b, a, true)), round: b.round / m.g, out: b.out, front: b.front }
        : { from: seen(b, b.from), to: seen(b, b.to), round: b.round / m.g, within: b.within }));
    }
    const forget = (m, all) => {
      m.at = m.R = m.v = null;
      m.go = [0, 0, 0];
      m.gone = [0, 0, 0, 0, 0, 0];
      m.jolt = [0, 0, 0];
      m.leans = [0, 0, 0];
      m.x = [0, 0, 0];
      m.solidsNow = null;
      if (all) m.flesh.reset();
      else m.flesh.hush();
    };

    /* One garment goes over both, so what one does draws the other along; and an arm that is raised above its shoulder takes the skin and
       the straps up with it. Both as a change of the weight, which it can rest under. */
    function tied(m, bones) {
      const pulls = m.drawn.map((k) => k * PULL_SEEN * m.lacks), other = m.worn && masses.find((q) => q.o === m.pal && q.deep), full = m.T.hangs * m.T.far * m.o.radius;
      if (other && m.ties > 0) {
        const [a, b] = [other, m].map((q) => q.rest([0, 1, 2].map((k) => q.flesh.at[q.top * 3 + k] * q.g)));
        const apart = m.local(a.map((v, k) => (v - b[k]) / full)), from = max(TIES_FROM, (TIES_LEAST * size1 / full) ** 2), much = max(0, inner3(apart, apart) - from);
        apart.forEach((v, k) => { pulls[k] += clamp(v, -4, 4) * m.ties * much / (much + from); });
      }
      const arm = m.arm && bones[m.arm.bone], chest = bones[m.o.bone] || bones.chest;
      if (arm && chest) {
        const up = clamp(back3(chest.R, turned3(arm.R, m.arm.along))[1] - max(0, m.arm.along[1]));
        for (let k = 0; k < 3; k++) pulls[k] -= m.drawn[k] * up * LIFTS * m.o.radius / full;
      }
      return pulls;
    }
    /* How tense the muscle under it is, 0 to 1. What the animation says (`tense` of the mass) counts; else it is firm for about the first third
       of the time the foot is down, and loose again before that leaves the ground. That time is told from the last step of the same foot. */
    function tension(m, dt, strikes) {
      const { o, kind } = m, much = MUSCLES[kind][1] * clamp(num(o.tenses, builtAs(m.build, 'tenses', kind, 1)), 0, 2), held = builtAs(m.build, 'held', kind);
      if (num(o.tense, NaN) === o.tense) return clamp(o.tense);
      if (!much) return held;
      m.since = num(m.since, 9) + dt;
      if (sideOf(o) > 0 ? strikes.left : sideOf(o) < 0 ? strikes.right : strikes.left || strikes.right) {
        m.stride = clamp((sideOf(o) ? 1 : 2) * m.since, .5, 1.3);
        m.since = 0;
      }
      const holds1 = clamp(.34 * (num(m.stride, 1) - .47), .08, .22), t = m.since;
      return clamp(max(held, much * (t < TENSES ? t / TENSES : 1 - smooth(clamp((t - holds1) / (holds1 + EASES))))));
    }
    /* What the bone did in this step, as the mass feels it: it speeds up or slows down, it turns, and weight pulls another way. */
    function carry(m, dt, bones, strikes, gravity) {
      const { o, T, g } = m, b = bones[o.bone] || bones.chest;
      if (!b) return;
      const p = turned3(b.R, o.centre.map((v, k) => v - b.r[k])).map((v, k) => v + b.p[k]);
      if (!p.every(Number.isFinite)) return;
      let stopped = false;
      const v = m.at ? p.map((k, a) => (k - m.at[a]) / dt) : null;
      if (dt > .4 || (v && Math.hypot(...v) > LEAPS * size1)) forget(m);
      else if (v) {
        const amount = set.amount, free = m.free, spin = m.local(turnBetween(m.R, b.R)).map((k) => k * amount * free);
        let faster = m.v ? m.local(back3(b.R, v.map((k, a) => k - m.v[a]))) : [0, 0, 0];
        const foot = sideOf(o) > 0 ? strikes.left : sideOf(o) < 0 ? strikes.right : strikes.left || strikes.right;
        if (foot) faster = faster.map((k, a) => k - m.drawn[a] * num(HEELS[m.kind], .05) * size1);
        const top = max(.01, num(T.push, 4)) * T.far * o.radius * (2 * PI * T.hz) ** 2 * dt, all = Math.hypot(...faster);
        stopped = all / dt > DEAD_STOP;
        const k = all > 1e-6 && top > 0 ? top * Math.asinh(all / top) / all : 1;
        const felt = [num(T.gainSide, 1) * T.side, 1, num(T.gainFront, 1)].map((way, a) => faster[a] * k * T.gain * way * amount * free);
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
      const seen1 = m.local(pull), less1 = seen1.map((k, a) => k - m.drawn[a]);
      m.pull = less1.map((k, a) => m.drawn[a] + PULL_SEEN * m.free * m.tilts[a] * k);
      if (m.spreads) m.outward.forEach((k, a) => { m.pull[a] -= k * m.spreads * PULL_SEEN * m.free * less1[2]; });
      m.flesh.tense(tension(m, dt, strikes));
      if (m.deep) tied(m, bones).forEach((k, a) => { m.pull[a] += k; });
      if (m.deep && m.solids.some((q) => q.bone !== o.bone) && m.deep.move(m.solidsNow = m.deep.sinks(solidsOf(m, bones)), m.flesh.u, dt > .4 ? 0 : dt)) m.flesh.wake();
      if (m.hard && m.hard.look(bones)) m.flesh.wake();
      if (m.flesh.jolt) m.flesh.jolt(stopped);
      m.flesh.step(dt, m.gone, m.pull, seen1);          // more of a lean shows than there is, but it falls the way it falls
    }
    function step(dt, bones, strikes, gravity) {
      if (!many || !(dt > 0)) return shift;
      strikes = strikes || {};
      gravity = gravity || down0;
      build();
      const shows = clamp(num(set.show, 1), 0, 4);
      if (shows !== shown) still = false;
      shown = shows;
      pairs.forEach((c) => c.push(dt));
      masses.forEach((m) => carry(m, dt, bones, strikes, gravity));
      /* At rest is also what hangs still in another place than drawn, as after a garment is taken off: once two pictures are the same. */
      const calm = masses.every((m) => m.flesh.rests) && !holds.length;
      rests = calm && (settled || masses.every((m) => !m.flesh.at.some((v) => v)));
      if (rests && still) return shift;
      before.set(under);
      read();
      pairs.forEach((c) => c.part());
      if (skin) masses.forEach((m) => skin.drag({ n: m.n, who: m.who, much: m.goes, axis: m.axes[2] }, under, m.along));
      if (sizes) masses.forEach((m, n) => sizes.keep(n, { who: m.who, much: m.goes, clear: m.clear, back: m.back, axis: m.axes[2], under, radius: m.o.radius }));
      masses.forEach((m) => { if (m.hard) m.hard.push(under, m.clear); });          // nor does what comes out go into it
      if (shows !== 1) exaggerate(shows);
      settled = calm && under.every((v, i) => abs(v - before[i]) < 1e-8);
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
      masses.forEach((m) => {
        if (m.deep) return readDeep(m);
        const { flesh: { at }, who, first, much, side, g, axes: [x, y, z] } = m;
        for (let e = 0; e < who.length; e++) {
          let a = 0, b = 0, c = 0;
          for (let k = 0, n = e * 16; k < 16; k++, n++) {
            const j = (first[e] + (k >> 2) * side + (k & 3)) * 3;
            a += at[j] * much[n];
            b += at[j + 1] * much[n];
            c += at[j + 2] * much[n];
          }
          const i = who[e] * 3, left = skin ? heldBack(sqrt(a * a + b * b + c * c) * g, skin.most[who[e]]) : 1, l = left * g;
          m.back[e] = 1 - left;
          for (let k = 0; k < 3; k++) under[i + k] += (a * x[k] + b * y[k] + c * z[k]) * l;
        }
        if (m.hard) m.hard.push(under, m.clear);
      });
    }
    /* More or less of it than there is: only for what is seen, so what it weighs and how it swings and meets stay as they are. */
    function exaggerate(show) {
      for (let k = 0; k < under.length; k++) under[k] *= show;
      pairs.forEach((c) => c.part(true));
      if (show > 1) masses.forEach((m) => m.deep && readDeep(m, true));
    }

    /* The same for one in layers. What is hard stays hard: what still is in it is taken out of what is seen. */
    function readDeep(m, seen) {
      const { flesh: { at }, who, much, g, deep: { spots, clearOf }, may, axes: [x, y, z] } = m, hard = m.solidsNow || (m.solidsNow = m.deep.sinks(solidsOf(m, null)));
      for (let e = 0; e < who.length; e++) {
        const j = e * 3, i = who[e] * 3, k = much[e];
        let [a, b, c] = seen ? m.local([under[i] / g, under[i + 1] / g, under[i + 2] / g]) : [at[j] * k, at[j + 1] * k, at[j + 2] * k], clear = 1e3;
        if (seen) under.fill(0, i, i + 3);
        const l = skin ? heldBack(sqrt(a * a + b * b + c * c) * g, skin.most[who[e]]) : 1;
        m.back[e] = 1 - l;
        a *= l;
        b *= l;
        c *= l;
        for (let n = 0; n < hard.length; n++) {
          const near = clearOf(hard[n], e, spots[j] + a, spots[j + 1] + b, spots[j + 2] + c), more = may[n][e] - near[0];
          clear = min(clear, max(0, -more));
          if (more <= 1e-9) continue;
          a += near[1] * more;
          b += near[2] * more;
          c += near[3] * more;
        }
        m.clear[e] = clear * g;
        for (let q = 0; q < 3; q++) under[i + q] += (a * x[q] + b * y[q] + c * z[q]) * g;
      }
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
      if (one.deep || other.deep) return meetDeep(one, other);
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
        part(seen) {
          if (!seen) rows.forEach((r) => { r.now = [gapNow(r), gone(r.rim[1].i, t) - gone(r.rim[0].i, t)]; });
          const need = rows.map((r) => max(0, -gapNow(r)));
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

    /* Two that meet, one of them or both in layers: these roll over each other, so where they touch is looked up anew in every picture. Seen
       along the line between them, each has a height over every small square across it; where the two heights cross, the corners behind
       them may go no further, and what is seen parts half way. */
    const LEANS = .5;          // so far over, in radii, one gives way alone
    function meetDeep(one, other) {
      const both = [one, other], size = max(one.o.radius, other.o.radius), cell = min(one.o.radius, other.o.radius) / 5, side = Math.ceil(size * 5 / cell), all = side * side;
      const e0 = unit3(other.o.centre.map((v, k) => v - one.o.centre[k])), s0 = unit3(down0.map((v, k) => v - e0[k] * inner3(down0, e0))), n0 = cross3(e0, s0);
      const ends = both.map(() => new Float32Array(all)), drawn = new Float32Array(all), soft = both.map((m, n) => m.has.map(([i, much], e) => [i, much, e]).filter(([i, much]) => much > .2 && much > W[i * many + both[1 - n].n]));
      const sq = (v, mid) => clamp(floor((v - mid) / cell + side / 2), 1, side - 2), limits = both.map((m) => m.deep && new Float64Array(m.deep.skin.length * 4));
      let ways = null, mid = null, gaps = [];
      /* A way through space as a mass has it in its own frame at rest: three numbers, and where its centre is along it. */
      const alongIn = (m, a, free) => [...(free ? a : back3(m.R, a)), inner3(free ? m.o.centre : m.at, a)];
      const far = (m, i, a, free) => {
        const j = i * 3, c = m.o.centre, k = free ? 0 : 1;
        return a[0] * (pos[j] - c[0] + under[j] * k) + a[1] * (pos[j + 1] - c[1] + under[j + 1] * k) + a[2] * (pos[j + 2] - c[2] + under[j + 2] * k) + a[3];
      };
      const look = (free) => {
        const R = free ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : one.R, centres = both.map((m) => (free ? m.o.centre : m.at));
        ways = [e0, s0, n0].map((a) => turned3(R, a));
        mid = centres[0].map((v, k) => (v + centres[1][k]) / 2);
        const [e, s, t] = ways, [ms, mt] = [inner3(mid, s), inner3(mid, t)];
        ends[0].fill(-1e9);
        ends[1].fill(1e9);
        both.forEach((m, n) => {
          const [e1, s1, t1] = [e, s, t].map((a) => alongIn(m, a, free));
          for (let c = 0; c < soft[n].length; c++) {
          const q = soft[n][c], h = far(m, q[0], e1, free);
          q[3] = sq(far(m, q[0], s1, free), ms) * side + sq(far(m, q[0], t1, free), mt);
          for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
            const j = q[3] + y * side + x, h1 = h + (n ? 1 : -1) * (x || y ? .35 * cell : 0);
            ends[n][j] = n ? min(ends[n][j], h1) : max(ends[n][j], h1);
          }
          }
        });
      };
      const overAt = (j) => max(0, ends[0][j] - ends[1][j]), over = (j) => (ends[0][j] > -1e8 && ends[1][j] < 1e8 ? max(0, overAt(j) - drawn[j]) : 0);
      look(true);
      let most = 0;
      for (let j = 0; j < all; j++) if (ends[0][j] > -1e8 && ends[1][j] < 1e8) most = max(most, overAt(j));
      drawn.fill(most);
      const shares = one.deep && other.deep ? [.5, .5] : one.deep ? [1, 0] : [0, 1];
      return {
        gaps: () => gaps,
        push() { },          // it lies in the limits of the last picture
        part(seen) {
          if (!one.R || !other.R) return;
          look(false);
          const [e, s, t] = ways, [ms, mt, middle] = [inner3(mid, s), inner3(mid, t), inner3(mid, e)];
          let some = 0;
          for (let j = 0; j < all; j++) some = max(some, over(j));
          if (!seen) gaps = [-some];
          both.forEach((m, n) => {
            if (!m.deep || seen) return;
            if (!(some > 0)) {
              m.deep.limit(null);
              return;
            }
            /* Each corner by itself: no further than it is now, less half of what is too much there. */
            const { X, skin } = m.deep, u = m.flesh.u, sign = n ? -1 : 1, way1 = m.local(back3(m.R, e.map((v) => v * sign))), list = limits[n];
            for (let q = 0; q < skin.length; q++) {
              const c = skin[q] * 3, here = [X[c] + u[c], X[c + 1] + u[c + 1], X[c + 2] + u[c + 2]], p = turned3(m.R, m.rest(here.map((v) => v * m.g))).map((v, k) => v + m.at[k]);
              const j = sq(inner3(p, s), ms) * side + sq(inner3(p, t), mt), o = over(j), h = inner3(p, e), behind = (n ? h - ends[1][j] : ends[0][j] - h) / (.5 * m.o.radius);
              /* Whoever has come over to the other's side gives way more, so that the place where they meet does not wander off. */
              const over1 = o > 0 && shares[n] === .5 ? clamp(((ends[0][j] + ends[1][j]) / 2 - middle) / LEANS / m.o.radius, -1, 1) * (n ? -1 : 1) : 0, go = o > 0 ? o * shares[n] * (1 + over1) * (1 - smooth(clamp(behind))) / m.g : -1e3;
              list[q * 4] = way1[0];
              list[q * 4 + 1] = way1[1];
              list[q * 4 + 2] = way1[2];
              list[q * 4 + 3] = inner3(here, way1) - go;
            }
            m.deep.limit(list);
          });
          both.forEach((m, n) => {
            const back = alongIn(m, e);
            soft[n].forEach(([i, much, q, j]) => {
              if (!(ends[0][j] > -1e8 && ends[1][j] < 1e8)) return;
              const o = over(j), h = far(m, i, back), sheet = (ends[0][j] + ends[1][j]) / 2 + (n ? -1 : 1) * drawn[j] / 2, off = n ? sheet - h : h - sheet;
              if (m.clear) m.clear[q] = min(m.clear[q], max(0, -off));          // what comes out to keep its size does not come out into the other
              if (o > 0 && off > 0) for (let k = 0; k < 3; k++) under[i * 3 + k] += back[k] * off * (n ? 1 : -1);
            });
          });
        },
        restart() { both.forEach((m) => m.deep && m.deep.limit(null)); }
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
      if (m.deep) {
        const pulls = new Float32Array(who.length * 2);
        for (let e = 0; e < who.length; e++) {
          const i = who[e] * 3, d = [drags[i], drags[i + 1], drags[i + 2]];
          pulls[e * 2] = inner3(d, x) / g * m.much[e];
          pulls[e * 2 + 1] = inner3(d, y) / g * m.much[e];
        }
        return m.flesh.haul(pulls);
      }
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
      let deep = K.deep * num(hard, 1) * size1, hands = [];
      const wide = (num(size) || K.size * size1), landed = (p) => {
        const hits = [];
        masses.forEach((m) => {
          if (!m.T.reach) return;
          const q = m.local(p.map((v, k) => v - m.o.centre[k]));
          if (m.deep) {
            const at3 = q.map((v) => v / m.g), { spots } = m.deep;
            let near = 1e9;
            for (let e = 0; e < m.who.length; e++) if (m.share[e] > .15) near = min(near, Math.hypot(spots[e * 3] - at3[0], spots[e * 3 + 1] - at3[1], spots[e * 3 + 2] - at3[2]));
            if (near * m.g < .3 * m.o.radius) hits.push([m, at3]);
            return;
          }
          const x = q[0] / m.g + m.middle, y = q[1] / m.g + m.middle;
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
        if (!K.held) {
          const more = m.deep && K.grows ? max(1, m.o.radius / size1 / BLOWN) ** K.grows : 1;
          m.flesh.hit({ at: q, to: m.local(way1), size: wide * sqrt(more) / m.g, hard: deep * more / (m.T.far * m.o.radius) * REACHES * (m.deep ? HITS : 1) });
        }
      });
      let place = at;
      const held = { deep: () => deep, again() { lay(place); pressTo(); } };
      if (K.held && on.length) {
        lay(at);
        pressTo();
        holds.push(held);
      }
      rests = still = settled = false;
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
    /* How far the soft parts reach now, in metres of the figure at rest: to its left and right, down, to the front and the back. between: only
       from one height to another, as far as an arm is long. So an app knows how far to hold the arms away, for they are not moved here. */
    function reach(between = [-1e9, 1e9]) {
      const far = { left: 0, right: 0, low: 1e9, front: -1e9, back: 1e9 };
      for (let i = 0; i < count; i++) {
        let soft = 0;
        for (let b = 0; b < many; b++) soft = max(soft, W[i * many + b]);
        const [x, y, z] = [0, 1, 2].map((k) => pos[i * 3 + k] + shift[i * 3 + k]);
        if (soft < BELONGS || y < between[0] || y > between[1]) continue;
        far.left = max(far.left, x);
        far.right = max(far.right, -x);
        far.low = min(far.low, y);
        far.front = max(far.front, z);
        far.back = min(far.back, z);
      }
      return far;
    }
    function restart() {
      masses.forEach((m) => forget(m, true));
      pairs.forEach((c) => c.restart());
      [shift, under, before, speed].forEach((l) => l.fill(0));
      rests = still = clothRests = true;
      settled = false;
    }
    /* For while a page loads: the first touch of all is slow, because nothing of this has run yet. A second one of these is thrown about and
       pressed for a moment and dropped, so this one is not touched. */
    function warm() {
      masses.filter((m, n) => m.deep && masses.findIndex((q) => q.deep) === n).forEach((m) => {
        const { o } = m, ahead = (far) => o.centre.map((v, k) => v + m.axes[2][k] * o.radius * far), still1 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
        const other = softFigure(list, places, { height, way, body: [{ bone: 'warm', from: ahead(2.3), to: ahead(2.3), round: .5 * o.radius }] });
        for (let i = 0; i < WARM; i++) {
          const go = smooth(clamp(i / WARM * 2)) * o.radius, base = { R: still1, p: [0, .03 * sin(i), 0], r: [0, 0, 0] }, bones = { chest: base, warm: { R: still1, p: m.axes[2].map((v) => -v * go), r: [0, 0, 0] } };
          list.forEach((q) => { bones[q.bone] = base; });
          other.step(1 / 60, bones);
        }
      });
    }
    build();
    restart();
    return {
      step, touch, set, masses, shift, restart, reach, warm,
      get rests() { return rests && still; },
      /* How far something hard is let into one of them now, in metres, because it leaves that one less room than it can be pressed into. */
      get sunk() { return max(0, ...masses.map((m) => (m.deep ? m.deep.sunk * m.g : m.hard ? m.hard.sunk : 0))); },
      get gaps() { return pairs.map((c) => c.gaps()); }
    };
  }
