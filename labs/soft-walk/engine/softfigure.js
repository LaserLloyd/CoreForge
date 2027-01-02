// Taken from CoreForge (branch soft-pair, sources 24ba2a64f4db) by pull-physics.mjs: do not edit here. MIT-0, Copyright 2026 Laser Lloyd
const { PI, abs, min, max, sin, cos, round, floor, exp, sqrt } = Math, clamp = (v, lo = 0, hi = 1) => (v > lo ? (v < hi ? v : hi) : lo), num = (v, or = 0) => (typeof v === 'number' && v - v === 0 ? v : or), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o), smooth = (k) => k * k * (3 - 2 * k);
  const PULL_SEEN = 5.5;          // how much more than it is a change of the pull counts, to be seen in a small tilt
  const MEETS = 3;          // how much stiffer a half of a pair is towards the other one than away from it
  const CORNERS = 60;
  const STEP = 1 / 240;
  const SIDES = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  const turnBy = (p, angle) => [p[0] * cos(angle) - p[1] * sin(angle), p[0] * sin(angle) + p[1] * cos(angle)];
  /* How far a place is from a shape of points, below 0 inside. */
  const fromShape = (x, y, points) => {
    let far = 1e9, inside = false;
    points.forEach((b, i) => {
      const a = points[(i || points.length) - 1], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1));
      far = min(far, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
      if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / dy * dx) inside = !inside;
    });
    return inside ? -far : far;
  };
  /* ---- Springs: kinds, materials, and how a file names them ----
     gain: how much of the movement it feels, sideways and up and down. far: the most it moves, as a share of its own length. hang: 1
     stays upright in the world when the head tilts. breath: how far a breath lifts it, as a share of its length. heavy: see spring.js.
     Every kind settles within about a second: longer looks like jelly. All these numbers are chosen by eye.
     core: how much of a region goes along wholly. feels: what it takes less or more of than others. A chest is slower here than a real
     one, which swings about four times a second: in a drawing that reads as a tremble. */
  const SPRINGS = {
    /* A wave or a lock, held along its upper side. */
    hair: { hz: 1.6, damp: .38, gain: [.9, .4], far: .1, hang: .5, breath: 0, heavy: 0, on: 'head' },
    /* Long and heavy at the end: slow, the tip last. */
    pigtail: { hz: 1.2, damp: .42, gain: [1.1, .4], far: .2, hang: .7, breath: 0, heavy: 0, on: 'head' },
    /* Stands by itself: stiff, a short tremble. */
    ear: { hz: 4.2, damp: .22, gain: [1, 1.3], far: .2, hang: 0, breath: 0, heavy: 0, on: 'head' },
    /* Long loose hair, cut out as a piece: the end last. */
    lock: { hz: 1.5, damp: .38, gain: [1, .5], far: .17, hang: .6, breath: 0, heavy: 0, on: 'head' },
    tail: { hz: 1.3, damp: .4, gain: [1, .5], far: .22, hang: .3, breath: 0, heavy: 0, on: 'body' },
    /* Cloth: the air stops it soon. */
    scarf: { hz: 1.4, damp: .55, gain: [.9, .4], far: .14, hang: .6, breath: .003, heavy: 0, on: 'body' },
    tie: { hz: 1.5, damp: .45, gain: [1, .3], far: .14, hang: .9, breath: .003, heavy: 0, on: 'body' },
    hood: { hz: 1.8, damp: .6, gain: [.5, .5], far: .05, hang: 0, breath: .004, heavy: .1, on: 'body' },
    hem: { hz: 1.3, damp: .5, gain: [1, .5], far: .12, hang: .6, breath: 0, heavy: .1, on: 'body' },
    /* A small pendulum: the longest swing. */
    earring: { hz: 2.2, damp: .22, gain: [1.4, .6], far: .3, hang: 1, breath: 0, heavy: 0, on: 'head' },
    /* One broad mass: little travel, the settling shows the weight. */
    chest: { hz: 2, damp: .36, gain: [.2, .42], far: .035, hang: 0, breath: .006, heavy: .3, on: 'body', core: .5, feels: { laugh: .4 } },
    /* A belly, a cheek, a cushion. */
    soft: { hz: 1.9, damp: .4, gain: [.7, .9], far: .06, hang: 0, breath: .004, heavy: .2, on: 'body' }
  };
  /* What is worn over it: quicker or slower, how soon the cloth stops it, how much is left of the movement, and how far around it the
     cloth goes along. */
  const MATERIALS = { free: [1, 1, 1, 0], shirt: [1.05, 1.35, .7, .3], jacket: [1.2, 2, .22, .2], loose: [.85, 1.2, .8, .45] };
  /* From a file: a kind by its name, or { kind, material, lively, weight, bounce, gain, inputs, on }. All but the kind may be missing; 1
     is as it comes. lively: how far it may go; gain: how much of the way it feels.
     limit: degrees it may turn, one number or [against the clock, with it]; stops: up to 6 of [x, y, r] or [x, y, x, y, r] it does not
     swing into (deform.js). */
  function cleanSpring(raw) {
    const s = typeof raw === 'string' ? { kind: raw } : raw;
    if (!plain(s) || !own(SPRINGS, s.kind)) return null;
    const inputs = Object.assign({}, SPRINGS[s.kind].feels), numbers = (list) => list.every((v) => num(v, NaN) === v);
    if (plain(s.inputs)) Object.keys(s.inputs).slice(0, 12).forEach((k) => { inputs[k] = clamp(num(s.inputs[k], 1), -5, 5); });
    const limit = num(s.limit, NaN) === s.limit ? [s.limit, s.limit] : Array.isArray(s.limit) && s.limit.length === 2 ? s.limit : null;
    const isStop = (q) => Array.isArray(q) && (q.length === 3 || q.length === 5) && numbers(q) && q[q.length - 1] >= 0;
    const stops = (Array.isArray(s.stops) ? s.stops : []).filter(isStop).slice(0, 6).map((q) => q.slice());
    const spring = {
      kind: s.kind, inputs,
      material: own(MATERIALS, s.material) ? s.material : 'free',
      lively: clamp(num(s.lively, 1), 0, 4),
      weight: clamp(num(s.weight, 1), .1, 10),
      bounce: clamp(num(s.bounce, 1), .1, 4),
      gain: clamp(num(s.gain, 1), 0, 10),
      on: s.on === 'head' || s.on === 'body' ? s.on : ''
    };
    if (limit) spring.limit = limit.map((v) => clamp(num(v, 180), 0, 180));
    if (stops.length) spring.stops = stops;
    return spring;
  }
  /* ---- Kinds that are a soft body of their own (bodies.js) ----
     hz, damp, ripple, firm, sag: see flesh.js.
     far: the most it moves, and thick: how thick it is, both as a share of half its width.
     gain: how much of the way it is carried it feels. depth: how much is seen of what comes forward or is pressed in.
     sink: how much stiffer it is below its rest than above.
     late: how many seconds after the end that hangs the far end follows.
     wide: how much broader it gets as it sinks for good. In a quick swing its width follows from its area (keepFull in bodies.js).
     dent: how deep a blow goes in, as a share of half its width; wave: how high the ring is that it sends out, as a share of that.
     held: how much less of the movement shows at its upper side, where it is held. straps, under: how much of it is held to both sides
     of its top, and of its lower end, 0 to 1.
     like: how big such a part usually is, in heights of the head: a bigger one is slower.
     hold: where it is attached, when the file does not say. */
  const SOFT_BODIES = {
    /* Broad and heavy: slow, one clear swing back and a faint one. */
    bust: {
      hz: 2.3, damp: 0.27, ripple: .4, firm: .8, far: .6, thick: .9, sag: .16, gain: 1.7, sink: 11, late: .095,
      wide: .5, dent: .22, wave: .7, held: .5, straps: .5, under: 0, depth: 1, like: .5,
      on: 'body', hold: 'behind', feels: { laugh: .5 }
    },
    /* Fuller and firmer, waves run across it. */
    buttocks: {
      hz: 2.5, damp: 0.31, ripple: .2, firm: .4, far: .13, thick: .8, sag: .58, gain: 1.5, sink: 1.5, late: .12,
      wide: .45, dent: .2, wave: .75, held: .45, straps: 0, under: .45, depth: 1, like: .5,
      on: 'body', hold: 'behind', feels: { laugh: .3 }
    },
    /* Much of it hangs together: rolls. */
    belly: {
      hz: 1.75, damp: 0.32, ripple: .45, firm: 1, far: .12, thick: .6, sag: .6, gain: 1.2, sink: 1.2, late: .1,
      wide: .55, dent: .17, wave: .75, held: .45, straps: 0, under: 0, depth: 1, like: .6,
      on: 'body', hold: 'behind', feels: {}
    },
    /* Muscle below: short and quick. */
    thigh: {
      hz: 3, damp: 0.36, ripple: .5, firm: 1.2, far: .07, thick: .7, sag: .43, gain: .9, sink: 1, late: .07,
      wide: .4, dent: .18, wave: .7, held: 0, straps: 0, under: 0, depth: .8, like: .5,
      on: 'body', hold: 'behind', feels: { laugh: .2 }
    },
    /* Of a face. */
    cheek: {
      hz: 3.2, damp: .34, ripple: .5, firm: 1, far: .1, thick: .6, sag: .2, gain: .65, sink: 1, late: .03,
      wide: .3, dent: .12, wave: .5, held: 0, straps: 0, under: 0, depth: .8, like: .2,
      on: 'head', hold: 'behind', feels: {}
    },
    /* Anything else that is round and full. */
    flesh: {
      hz: 2.2, damp: 0.27, ripple: .45, firm: 1, far: .17, thick: .7, sag: .35, gain: 1.2, sink: 1.5, late: .085,
      wide: .45, dent: .18, wave: .7, held: .3, straps: 0, under: 0, depth: 1, like: .5,
      on: 'body', hold: 'behind', feels: {}
    }
  };
  /* What lies over it: how much quicker, how much sooner it stops, how much is left of the movement, how much of its own ripple shows,
     how wide a ring around it is taken along, and how much more of what goes sideways is left than of what goes up and down (support
     takes most from up and down: Milligan and others). A plate takes all of it. */
  const COVERS = {
    bare: [1, 1, 1, 1, .65, 1],
    tight: [1.05, 1.1, .9, .9, .6, 1.05],
    loose: [.88, 1.45, .85, .55, 1, 1],
    bra: [1.3, 1.4, .82, .7, .5, 1.75],
    sport: [1.8, 2, 1.03, .5, .5, 2.2],
    stiff: [1.7, 2, .18, .3, .4, 1],
    plate: [1, 1, 0, 0, .4, 1]
  };
  const COVERED = { free: 'bare', shirt: 'tight', jacket: 'stiff' }, LEVELS = { subtle: .5, natural: 1, lively: 1.7 };
  /* From where to where each number may be set: the bounds are where the sums stay sound. */
  const BODY_NUMBERS = {
    hz: [.2, 12], damp: [.01, 3], ripple: [0, .98], firm: [0, 8], far: [.001, 2], thick: [.02, 4], sag: [0, 1], gain: [0, 10],
    depth: [0, 10], along: [0, 2], sink: [0, 12], late: [0, .3],
    wide: [0, 2], wave: [0, 2], dent: [0, 1], held: [0, 2], straps: [0, 1], under: [0, 1]
  };
  /* From a file: { kind, material, lively: 'subtle' to 'lively' or a number, weight, bounce, inputs, on }, and every number of the kind
     by its own name, which then counts as it is. on: 'head', 'body', or a name the host carries by itself. */
  function cleanBody(s) {
    const inputs = Object.assign({}, SOFT_BODIES[s.kind].feels), set = {};
    const cover = own(COVERED, s.material) ? COVERED[s.material] : s.material;
    if (plain(s.inputs)) Object.keys(s.inputs).slice(0, 12).forEach((k) => { inputs[k] = clamp(num(s.inputs[k], 1), -5, 5); });
    Object.keys(BODY_NUMBERS).forEach((k) => { if (num(s[k], NaN) === s[k]) set[k] = clamp(s[k], ...BODY_NUMBERS[k]); });
    return {
      kind: s.kind, body: true, inputs, set,
      material: own(COVERS, cover) ? cover : 'bare',
      lively: own(LEVELS, s.lively) ? LEVELS[s.lively] : clamp(num(s.lively, 1), 0, 4),
      weight: clamp(num(s.weight, 1), .1, 10),
      bounce: clamp(num(s.bounce, 1), .1, 4),
      on: typeof s.on === 'string' ? s.on.slice(0, 40) : ''
    };
  }
  /* The numbers a body moves with. big: how big it is, in heights of the head, when that is known. */
  function tunedBody(s, big = 0) {
    const K = SOFT_BODIES[s.kind];
    const [quicker, stops, left, ripples, along, side] = COVERS[s.material];
    /* From life on, what is asked grows faster and faster: the further a part goes, the less any more of it shows. So the steps of
       lively look even. */
    const beyond = max(0, s.lively - 1), live = max(.001, min(1, s.lively) + .4 * beyond + .2 * beyond * beyond);
    const beat = 1 - .07 * num(s.beat);
    /* Held at one side only its far end is free, and that goes further. */
    const tip = own(SIDES, s.hold) || Array.isArray(s.hold) ? 1.45 : 1;
    const slower = big ? clamp((K.like / big) ** .55, .6, 1.5) : 1;
    const hz = clamp(K.hz * quicker * beat * slower / sqrt(s.weight), ...BODY_NUMBERS.hz);
    return Object.assign({}, K, {
      hz, side,
      along: along * max(1, live) ** .55,
      late: K.late * K.hz / hz,          // the same share of a swing for every size
      damp: clamp(K.damp * stops / s.bounce / Math.pow(live, .15), ...BODY_NUMBERS.damp),
      ripple: K.ripple * ripples,
      dent: K.dent * left,
      far: K.far * left * live * tip,
      gain: K.gain * left * live * tip
    }, s.set);
  }
  /* The numbers a part swings with. long: its length in the units of the picture. */
  function tuned(s, long, beat = 0) {
    const K = SPRINGS[s.kind], [quicker, stops, left, along] = MATERIALS[s.material];
    const most = long * K.far * s.lively * left * (1 + .06 * beat);
    return {
      hz: K.hz * quicker * (1 - .07 * beat) / sqrt(s.weight),
      damp: clamp(K.damp * stops / s.bounce, .05, 1.5),
      heavy: K.heavy, over: max(1, most), most,
      gain: K.gain.map((g) => g * left * num(s.gain, 1) * (1 + .06 * beat)),
      hang: K.hang, breath: K.breath * long, along, on: s.on || K.on
    };
  }

  /* ---- Springs: a soft body, for whatever is round and full ----
     Based on: linear elasticity (the Navier-Cauchy equation) on a grid, with waves that run out from a blow as in Dynamic Kelvinlets (de
     Goes and James, SIGGRAPH 2018), a tie to what carries it (a Winkler foundation), soft tissue that gets stiffer the more it is
     stretched and is already stretched by its own weight (Y. C. Fung, Biomechanics), inner friction that grows with the change of shape
     (Kelvin and Voigt), frames that turn and speed up (d'Alembert), and semi-implicit Euler in small fixed steps, with implicit sums for
     what could grow without end (Baraff and Witkin, SIGGRAPH 1998). Own code. One spring moves a part as one lump. Here every place of
     it has its own weight and hangs on its neighbours, so a blow starts where it lands and runs through the rest, what is pressed in
     comes out around it, and what is far from the bone comes last. It knows no pictures, no body and no up or down:

       const b = fleshOf({ w, h, free, hold, thick, hz: 2, damp: .2, ripple: .45, firm: 1, most: 6, drawn: [0, 1] });
       b.step(dt, [x, y, angle, z], [gx, gy]);      // where what carries it is now, and which way weight pulls it, seen from the part
       b.hit({ at, to: [1, 0, -.6], size, hard });      // a slap, a poke, a drop of water
       const p = b.press({ at, size }); p.to([x, y, z]); p.free();      // a hand that stays: pushes, pulls, lets go

     Lengths in cells of its grid. free: 0 where it is held fast, 1 where it may move. hold: how firmly each place is tied to what is
     behind it, 1 as usual: the same all over for what faces us, more towards one side for what hangs from there. thick: how thick it is
     there; thin places stay flat. weighs: how much of its own weight a place feels, 0 for a background that only goes along. joined: how
     well a place hands on to its neighbours, low in a fold between two halves, so that each half swings by itself and still knocks on
     the other; apart: how unlike the two halves are, 0 for twins in step.
     x, y of what carries it: where the pivot is, in the picture; angle in radians, from x towards y. The grid turns with it.
     hz: how often it would swing in a second, down and up again, if nothing slowed it; measured on this very shape and not guessed.
     What slows it (damp), and how softly it is caught at the start of its way down (sink), make what is seen up to a third slower, most of
     all when it swings only a little. ripple: how much of its stiffness lies between
     neighbours: 0 a lump of jelly on many springs, 1 a drum. firm: how hard it is to press together. most: beyond this it gets stiffer
     and stiffer. sag: the share of its most that a weight of 1 makes it hang. drawn: the weight it was drawn under. Under that same
     weight it stands as drawn, at nothing but noughts, and as it hangs already it turns slowly at the top and quickly at the bottom.
     Left out, it was drawn without weight, and any weight makes it sag.
     late: how many seconds after the rest each place feels what its carrier does: a jerk runs through it from where it hangs. sink: how
     much stiffer it is against going down than up, seen from its weight: 3 four times as much. Soft tissue is measured so (Cai and
     others, 2018): it flies up softly, turns there slowly, and is caught sharply below. meets: a way, and how much stiffer it is that
     way than the other: a half of a pair goes outwards easily and is stopped sooner towards the other one. open: its border is free and not held.
     solid: it is a part of a body in space and not of a picture (flesh-figure.js). Then `drawn` and the weight have a third number, and
     what carries it is told as it feels it itself, already seen from the part: [x, y, turn, z, fore, side], where the last two are its
     other two turns: fore takes y into z, side takes x into z.
     b.at: x, y, z of every place, z towards us. After hit or step the same calls give the same numbers, always. */
  const DEEP = .5;          // of a body in space: how far from where it is held the weight of a place lies, as a share of its thickness
  const STEPS_MOST = 8;          // inner steps in one step, at most
  function fleshOf({
    w, h, free, hold, thick, weighs, joined, late,
    hz = 2, damp = .2, ripple = .45, firm = 1, most = 6, sag = .5, sink = 0, apart = .16, meets = null,
    drawn = [0, 0], open = false, pivot = [w / 2, h / 2], solid = false
  }) {
    const count = w * h;
    const listOr = (list, value) => list || new Float32Array(count).fill(value);
    const mayMove = listOr(free, 1), thickness = listOr(thick, max(w, h) * .3);
    const feels = listOr(weighs, 1), joins = listOr(joined, 1);
    const tie = Float32Array.from(listOr(hold, 1));
    const live = Int32Array.from({ length: count }, (_, i) => i).filter((i) => mayMove[i] > .5), liveCount = live.length;
    /* Places in threes: x, y, z. at: as drawn; p, v, force: place, speed and push; lies: how it hangs as drawn; lieForce: what holds
       that up. */
    const at = new Float32Array(count * 3), p = new Float32Array(count * 3);
    const v = new Float32Array(count * 3), force = new Float32Array(count * 3);
    const lies = new Float32Array(count * 3), lieForce = new Float32Array(count * 3);

    /* The halves: what hangs together without a fold and has weight of its own. They are never twins: every other one, by size, is a
       little firmer. */
    const lobes = lobesOf();
    const halfOf = new Int8Array(count);
    lobes.sort((a, b) => b.length - a.length || a[0] - b[0]).forEach((lobe, n) => lobe.forEach((i) => { halfOf[i] = n % 2 ? -1 : 1; }));
    const firmer = (i) => (lobes.length > 1 ? 1 + halfOf[i] * apart / 2 : 1);
    live.forEach((i) => { tie[i] = max(.01, tie[i]) * firmer(i); });

    function lobesOf() {
      const seen = new Uint8Array(count), found = [];
      const whole = (i) => mayMove[i] > .5 && joins[i] >= .5 && feels[i] > .5;
      live.forEach((start) => {
        if (seen[start] || !whole(start)) return;
        const todo = [start], lobe = [];
        seen[start] = 1;
        found.push(lobe);
        while (todo.length) {
          const i = todo.pop(), x = i % w;
          lobe.push(i);
          [x && i - 1, x < w - 1 && i + 1, i >= w && i - w, i < count - w && i + w].forEach((j) => {
            if (j !== false && !seen[j] && whole(j)) {
              seen[j] = 1;
              todo.push(j);
            }
          });
        }
      });
      return found;
    }

    /* Neighbours: the two places and how well they are joined; those of a fold last, with the way they face. Then squares of four, for
       what is pressed together. */
    const near = [], fold = [], squares = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        [[x < w - 1, i + 1], [y < h - 1, i + w]].forEach(([inside, j], axis) => {
          if (!inside || !(open ? mayMove[i] > .5 && mayMove[j] > .5 : mayMove[i] > .5 || mayMove[j] > .5)) return;
          const joint = min(joins[i], joins[j]), parted = joint < .5;
          (parted ? fold : near).push([i * 3, j * 3, parted ? joint * joint : joint * firmer(mayMove[i] > .5 ? i : j), axis]);
        });
        if (x >= w - 1 || y >= h - 1) continue;
        const corners = [i, i + 1, i + w, i + w + 1];
        if (!(open ? corners.every((k) => mayMove[k] > .5) : corners.some((k) => mayMove[k] > .5))) continue;
        squares.push([i * 3, min(...corners.map((k) => joins[k])), .25 / max(1, corners.reduce((sum, k) => sum + thickness[k], 0) / 4)]);
      }
    }
    const links = near.concat(fold), plainLinks = near.length;
    const linkFrom = Int32Array.from(links, (l) => l[0]), linkTo = Int32Array.from(links, (l) => l[1]);
    const linkJoint = Float32Array.from(links, (l) => l[2]), linkAxis = Int8Array.from(links, (l) => l[3]);
    const squareAt = Int32Array.from(squares, (q) => q[0]), squareJoint = Float32Array.from(squares, (q) => q[1]);
    const squareLift = Float32Array.from(squares, (q) => q[2]);

    /* What is in a half stays in it: which way each place of its surface must go to make room, and how much room that is. */
    const rooms = lobes.map((lobe) => {
      const way = new Float32Array(lobe.length * 3);
      let all = 0;
      lobe.forEach((i, n) => {
        const x = i % w;
        way[n * 3] = x && x < w - 1 ? (thickness[i - 1] - thickness[i + 1]) / 2 : 0;
        way[n * 3 + 1] = i >= w && i < count - w ? (thickness[i - w] - thickness[i + w]) / 2 : 0;
        way[n * 3 + 2] = 1;
        for (let a = 0; a < 3; a++) all += way[n * 3 + a] ** 2;
      });
      return { at: Int32Array.from(lobe, (i) => i * 3), way, all };
    });

    /* Stiffness: of the tie, between neighbours, against being pressed together, and against losing what is in it. */
    let tieK = 1, linkK = 0, squareK = 0, roomK = 0;

    /* What pulls every place back, for places `p`, and the friction `rub` between neighbours at speeds `u`. What one place gives the
       next one gets, so nothing is won or lost but by friction. In a fold two halves part easily and meet hard; `shut` is false where
       only the parting counts. */
    function tugs(p, u, out, rub, shut) {
      out.fill(0);
      for (let n = 0; n < liveCount; n++) {
        const j = live[n] * 3, k = tieK * tie[live[n]];
        out[j] = -k * p[j];
        out[j + 1] = -k * p[j + 1];
        out[j + 2] = -k * 1.6 * p[j + 2];
      }
      for (let n = 0; n < linkFrom.length; n++) {
        const i = linkFrom[n], j = linkTo[n], k = linkK * linkJoint[n], r = rub * linkJoint[n];
        let x = (p[j] - p[i]) * k + (u[j] - u[i]) * r;
        let y = (p[j + 1] - p[i + 1]) * k + (u[j + 1] - u[i + 1]) * r;
        const z = (p[j + 2] - p[i + 2]) * k + (u[j + 2] - u[i + 2]) * r;
        if (n >= plainLinks && shut) {
          const axis = linkAxis[n], gap = p[j + axis] - p[i + axis];
          if (gap < 0) {
            const push = gap * linkK + min(0, u[j + axis] - u[i + axis]) * rub;
            if (axis) y = push; else x = push;
          }
        }
        out[i] += x;
        out[i + 1] += y;
        out[i + 2] += z;
        out[j] -= x;
        out[j + 1] -= y;
        out[j + 2] -= z;
      }
      if (squareK) tugSquares(p, out);
      if (roomK) tugRooms(p, out);
    }
    /* a b over d e: what makes the square larger, or thicker, is pressed out of the places around it. */
    function tugSquares(p, out) {
      const row = w * 3;
      for (let n = 0; n < squareAt.length; n++) {
        const a = squareAt[n], b = a + 3, d = a + row, e = d + 3, lift = squareLift[n];
        const swell = (p[b] + p[e] - p[a] - p[d] + p[d + 1] + p[e + 1] - p[a + 1] - p[b + 1]) / 2
          + (p[a + 2] + p[b + 2] + p[d + 2] + p[e + 2]) * lift;
        const push = squareK * squareJoint[n] * swell / 2, up = push * 2 * lift;
        out[a] += push;
        out[a + 1] += push;
        out[b] -= push;
        out[b + 1] += push;
        out[d] += push;
        out[d + 1] -= push;
        out[e] -= push;
        out[e + 1] -= push;
        out[a + 2] -= up;
        out[b + 2] -= up;
        out[d + 2] -= up;
        out[e + 2] -= up;
      }
    }
    function tugRooms(p, out) {
      for (let k = 0; k < rooms.length; k++) {
        const { at: places, way, all } = rooms[k];
        let gain = 0;
        for (let n = 0, r = 0; n < places.length; n++, r += 3) {
          const j = places[n];
          gain += p[j] * way[r] + p[j + 1] * way[r + 1] + p[j + 2] * way[r + 2];
        }
        gain *= roomK / all;
        for (let n = 0, r = 0; n < places.length; n++, r += 3) {
          const j = places[n];
          out[j] -= gain * way[r];
          out[j + 1] -= gain * way[r + 1];
          out[j + 2] -= gain * way[r + 2];
        }
      }
    }

    /* How it lies under a pull (conjugate gradients), with `more` stiffness of its own at each place; it starts from what x holds. */
    const numbers = new Int32Array(liveCount * 3);
    live.forEach((i, n) => { for (let a = 0; a < 3; a++) numbers[n * 3 + a] = i * 3 + a; });
    const dot = (a, b) => {
      let sum = 0;
      for (let n = 0; n < numbers.length; n++) sum += a[numbers[n]] * b[numbers[n]];
      return sum;
    };
    function settle(load, more, x) {
      const left = new Float32Array(count * 3), way = new Float32Array(count * 3);
      const tug = new Float32Array(count * 3), size = numbers.length;
      const pull = (a) => {
        tugs(a, a, tug, 0, false);
        for (let n = 0; n < size; n++) {
          const k = numbers[n];
          tug[k] -= more[k] * a[k];
        }
      };
      pull(x);
      numbers.forEach((k) => { way[k] = left[k] = load[k] + tug[k]; });
      let far = dot(left, left);
      const enough = dot(load, load) * 1e-6;
      for (let round1 = 0; round1 < 400 && far > enough; round1++) {
        pull(way);
        const stride = -far / dot(way, tug);
        for (let n = 0; n < size; n++) {
          const k = numbers[n];
          x[k] += stride * way[k];
          left[k] += stride * tug[k];
        }
        const now = dot(left, left), keep = now / far;
        far = now;
        for (let n = 0; n < size; n++) {
          const k = numbers[n];
          way[k] = left[k] + keep * way[k];
        }
      }
      return x;
    }

    /* Everything is scaled so that hz is true for small swings about the way it was drawn, and so that a weight of 1 makes it hang by
       its sag. */
    const weighty = sqrt(max(1, live.filter((i) => feels[i] > .5).length));
    const lobeWide = lobes.length ? sqrt(lobes[0].length) : weighty;
    const spread = clamp(ripple, 0, .98);
    linkK = spread / (1 - spread) * weighty * weighty / 40;
    squareK = linkK * 3 * max(0, firm);
    roomK = (1 + 18 * linkK / weighty / weighty) * 100 * max(0, firm);
    const w0 = PI * hz * (1 + 1 / sqrt(1 + sink)), w2 = w0 * w0;
    const deep = solid ? num(drawn[2]) : 0, heavy = solid ? Math.hypot(drawn[0], drawn[1], deep) : Math.hypot(drawn[0], drawn[1]);
    const way = heavy ? [drawn[0] / heavy, drawn[1] / heavy, deep / heavy] : [0, 1, 0];
    const hangFar = sag * most * (heavy || 1);
    /* Beyond its most: the stiffness that comes on top, by how far it is, squared. */
    const perMost2 = 1 / (most * most), endK = .6 * w2, stiffer = (far) => endK * far * (1 + far);
    const far2 = (list, j) => (list[j] ** 2 + list[j + 1] ** 2 + list[j + 2] ** 2) * perMost2;
    const [meetX, meetY, stops] = meets || [0, 0, 0], stopK = stops * w2;
    let scale = 1, hangScale = 0;
    findScale();
    const { eased, firmed } = easeLinks();
    tieK *= scale;
    linkK *= scale;
    squareK *= scale;
    roomK *= scale;
    const pullK = hangScale * scale / (heavy || 1), hangs = heavy && hangFar;
    if (!hangs) lies.fill(0);
    live.forEach((i) => {
      const j = i * 3, k = stiffer(far2(lies, j));
      for (let a = 0; a < 3; a++) lieForce[j + a] = k * lies[j + a];
    });

    /* The step has to be as short as the stiffest swing asks for. What holds a place to its neighbours can be made much stiffer than
       what holds the whole: the whole then swings no other way, but the step would get too short to reckon with. So that is as stiff as
       STEPS_MOST inner steps carry, and no stiffer: firm gives way first, ripple only when that is not enough, and hz stays what it is.
       Gives what is left of ripple (eased) and of firm (firmed), 1 when all is. */
    function stiffestOf(k) {
      const ties = live.reduce((most1, i) => max(most1, tie[i]), 0) * tieK * k * 1.6 + (sink + stops) * w2;
      return [ties, (max(8 * linkK, 4 * (linkK + squareK)) * (1 + apart / 2) + roomK) * k];
    }
    function easeLinks() {
      const most1 = 1.3 * (STEPS_MOST / STEP) ** 2;
      let left1 = 1, firm1 = 1;
      for (let turn = 0; turn < 8; turn++) {
        const [ties, links] = stiffestOf(scale), rippling = 8 * linkK * (1 + apart / 2) * scale;
        if (ties + links <= most1) break;
        const share = (most1 * .98 - ties - rippling) / (links - rippling);
        const k = share > 0 && links > rippling ? clamp(share, .01, 1) : .01;
        const less = share > 0 ? 1 : clamp((most1 * .95 - ties) / rippling, .01, 1);
        firm1 *= k;
        left1 *= less;
        linkK *= less;
        squareK *= k;
        roomK *= k;
        findScale();
      }
      return { eased: left1, firmed: firm1 };
    }
    function findScale() {
      const load = new Float32Array(count * 3), more = new Float32Array(count * 3);
      const even = new Float32Array(count * 3), slowest = new Float32Array(count * 3);
      const some = live.some((i) => feels[i] > 0);
      live.forEach((i) => {
        const k = some ? feels[i] : 1;
        load[i * 3] = way[0] * k;
        load[i * 3 + 1] = way[1] * k;
        load[i * 3 + 2] = way[2] * k;
      });
      /* The slowest swing (inverse iteration, Rayleigh's quotient). */
      const fit = () => {
        settle(load, more, even);
        const swing = settle(even, more, slowest);
        scale = w2 * dot(swing, swing) / dot(even, swing);
      };
      if (!liveCount) return;
      for (let turn = 0; turn < (hangFar ? 4 : 1); turn++) {
        if (!turn) fit();
        else if (heavy) {
          live.forEach((i) => {
            const j = i * 3, far = far2(lies, j);
            for (let a = 0; a < 3; a++) more[j + a] = (stiffer(far) + endK * (1 + 2 * far) * 2 * lies[j + a] ** 2 * perMost2) / scale;
          });
          fit();
        }
        if (!hangFar) break;
        live.forEach((i) => {
          const j = i * 3;
          more[j] = more[j + 1] = more[j + 2] = stiffer(far2(lies, j)) / scale;
        });
        if (turn) live.forEach((i) => { for (let a = 0; a < 3; a++) lies[i * 3 + a] *= 1 / hangScale; });
        settle(load, more, lies);
        let top = 0;
        live.forEach((i) => { top = max(top, solid ? Math.hypot(...lies.subarray(i * 3, i * 3 + 3)) : Math.hypot(lies[i * 3], lies[i * 3 + 1])); });
        hangScale = hangFar / top;
        numbers.forEach((k) => { lies[k] *= hangScale; });
      }
    }

    /* The step follows from the stiffest swing this grid can make: beside each other 4 (link + square), crosswise 8 link. Friction is
       never more than an eighth a step, and what grows with the way (stiffer, hands) is summed with how it will grow in the step: so no
       option, blow or hand can shake it to pieces. */
    const [stiffestTie, stiffestLink] = stiffestOf(1), stiffest = stiffestTie + stiffestLink;
    const inner = max(1, Math.ceil(STEP * sqrt(stiffest / 1.3))), step1 = STEP / inner;
    const drag = 2 * damp * w0, thickAir = drag * .8 / w2 * linkK * step1, rub = thickAir / (1 + 8 * thickAir) / step1;
    /* What is softly tied is mostly fat, and loses more of its swing: that is why the far end comes last. But not so much that it
       creeps. */
    const meanTie = live.reduce((sum, i) => sum + tie[i], 0) / max(1, liveCount);
    const loss = Float32Array.from(live, (i) => min(max(drag, 1.4 * w0), drag * min(3, meanTie / tie[i]) ** .75));
    const still = .003 * most, reach = max(w, h) / 2;
    const armX = Float32Array.from(live, (i) => (i % w - pivot[0]) * feels[i]);
    const armY = Float32Array.from(live, (i) => (floor(i / w) - pivot[1]) * feels[i]);
    const grip = new Float32Array(count), none = [0, 0, 0, 0, 0, 0];
    const armZ = Float32Array.from(live, (i) => thickness[i] * DEEP * feels[i]);
    /* What the carrier did in the last steps, for the places that hear of it later. */
    const wait = Float32Array.from(live, (i) => (late ? max(0, late[i]) / step1 : 0)), waitSteps = Int32Array.from(wait, floor);
    const memory = Math.ceil(wait.reduce((a, b) => max(a, b), 0)) + 2, heard = new Float64Array(memory * 6);
    const sinkK = sink * w2, sinkEase = .04 * most, turnMost = 10 * hz * most / reach;
    let tick = 0, quiet = memory, downX = 0, downY = 0, downZ = 0;
    let was = null, moves = none, felt = null, left = 0, rests = true, hung = drawn, hands = [], blows = [], shoves = [];
    let hauls = null, hauled = false;          // what lies on it pulls at each place, two numbers each (haul)

    const rest = () => {
      v.fill(0);
      heard.fill(0);
      quiet = memory;
      left = 0;
      rests = true;
    };
    const reset = () => {
      at.fill(0);
      p.fill(0);
      rest();
      was = felt = null;
      moves = none;
      hung = drawn;
      blows = [];
      shoves = [];
      hauled = false;
    };
    /* A soft round spot: 1 in its middle. */
    const spot = (middle, size) => {
      const list = [];
      live.forEach((i) => {
        const x = i % w - middle[0], y = floor(i / w) - middle[1], much = exp(-(x * x + y * y) / (size * size));
        if (much > .01) list.push([i, much]);
      });
      return list;
    };

    function pushBlows() {
      blows.forEach((b) => {
        const k = sin(PI * clamp((b.t + step1 / 2) / b.long)) * PI / 2 / b.long;
        b.where.forEach(([i, much]) => { for (let a = 0; a < 3; a++) force[i * 3 + a] += b.to[a] * much * k; });
        b.t += step1;
      });
      if (blows.some((b) => b.t >= b.long)) blows = blows.filter((b) => b.t < b.long);
    }
    function pushHands() {
      grip.fill(0);
      hands.forEach((hand) => {
        for (let a = 0; a < 3; a++) hand.now[a] += hand.go[a] * step1;
        hand.where.forEach(([i, much]) => {
          const k = hand.k * (much - .35), c = 2 * sqrt(hand.k) * (much - .35);
          grip[i] += (k * step1 + c) * step1;
          for (let a = 0; a < 3; a++) force[i * 3 + a] += k * (hand.now[a] * much - p[i * 3 + a]);
        });
      });
    }
    /* One small step. pullX, pullY: how much more weight pulls than when it was drawn. Gives how much it still stirs, when it is the
       last of a picture. */
    function small(pullX, pullY, spin, last, pullZ = 0, fore = 0, side = 0) {
      tugs(p, v, force, rub, true);
      if (blows.length) pushBlows();
      for (let n = 0; n < shoves.length; n++) {
        force[shoves[n][0] * 3] += shoves[n][1];
        force[shoves[n][0] * 3 + 1] += shoves[n][2];
      }
      if (hauled) {
        for (let n = 0; n < liveCount; n++) {
          const i = live[n];
          force[i * 3] += hauls[i * 2];
          force[i * 3 + 1] += hauls[i * 2 + 1];
        }
      }
      const held = hands.length > 0;
      if (held) pushHands();
      let stirs = 0;
      const out = spin * spin, told = quiet < memory, head = tick % memory, dt2 = step1 * step1;
      for (let n = 0; n < liveCount; n++) {
        const i = live[n], j = i * 3;
        if (told) {
          const steps = waitSteps[n], part = wait[n] - steps, much = feels[i];
          const m = ((head - steps + memory) % memory) * 6, l = ((head - steps - 1 + memory * 2) % memory) * 6;
          const turned = heard[m + 2] * (1 - part) + heard[l + 2] * part;
          v[j] -= (heard[m] * (1 - part) + heard[l] * part) * much - turned * armY[n];
          v[j + 1] -= (heard[m + 1] * (1 - part) + heard[l + 1] * part) * much + turned * armX[n];
          v[j + 2] -= (heard[m + 3] * (1 - part) + heard[l + 3] * part) * much;
          if (solid) {
            const nods = heard[m + 4] * (1 - part) + heard[l + 4] * part, turns = heard[m + 5] * (1 - part) + heard[l + 5] * part;
            v[j] += turns * armZ[n];
            v[j + 1] += nods * armZ[n];
            v[j + 2] -= nods * armY[n] + turns * armX[n];
          }
        }
        const below = sinkK ? max(0, p[j] * downX + p[j + 1] * downY + p[j + 2] * downZ) : 0, up = below * below / (below + sinkEase) * sinkK;
        const aside = stopK ? max(0, p[j] * meetX + p[j + 1] * meetY) : 0, back = aside * aside / (aside + sinkEase) * stopK;
        const x = p[j] + lies[j], y = p[j + 1] + lies[j + 1], z = p[j + 2] + lies[j + 2];
        const far = (x * x + y * y + z * z) * perMost2, end = endK * far * (1 + far);
        const slower = 1 / (1 + loss[n] * step1 + ((below ? sinkK : 0) + (aside ? stopK : 0)) * step1 * step1 + endK * far * (3 + 5 * far) * step1 * step1
          + (held ? grip[i] : 0));
        const wasX = v[j], wasY = v[j + 1], wasZ = v[j + 2];
        /* What turns throws it outwards, away from the line it turns about. */
        const outZ = solid ? (fore * fore + side * side) * armZ[n] + spin * (side * armY[n] - fore * armX[n]) : 0;
        if (solid) {
          const across = side * armX[n] + fore * armY[n];
          force[j] += side * across - spin * fore * armZ[n];
          force[j + 1] += fore * across + spin * side * armZ[n];
        }
        const pushX = force[j] - end * x + lieForce[j] + pullX * feels[i] + out * armX[n] - up * downX - back * meetX;
        const pushY = force[j + 1] - end * y + lieForce[j + 1] + pullY * feels[i] + out * armY[n] - up * downY - back * meetY;
        const vx = v[j] = (wasX + pushX * step1) * slower;
        const vy = v[j + 1] = (wasY + pushY * step1) * slower;
        const vz = v[j + 2] = (wasZ + (force[j + 2] - end * z + lieForce[j + 2] + pullZ * feels[i] + outZ - up * downZ) * step1) * slower;
        p[j] += vx * step1;
        p[j + 1] += vy * step1;
        p[j + 2] += vz * step1;
        if (last) {
          const faster = (vx - wasX) ** 2 + (vy - wasY) ** 2 + (vz - wasZ) ** 2;
          stirs = max(stirs, (vx * vx + vy * vy + vz * vz) / w2 + faster / (dt2 * w2 * w2));
        }
      }
      tick++;
      quiet++;
      heard.fill(0, (tick % memory) * 6, (tick % memory) * 6 + 6);
      return stirs;
    }

    /* The energy in it, for checks: it only ever falls when nothing pushes. A speed belongs half a step before its place, so half a
       step is added. */
    function energy() {
      const tug = new Float32Array(count * 3), endEnergy = (r) => endK * r * r * perMost2 * (1 / 4 + r * perMost2 / 6);
      const pullX = felt ? (felt[0] - drawn[0]) * pullK : 0, pullY = felt ? (felt[1] - drawn[1]) * pullK : 0;
      const pullZ = felt && solid ? (num(felt[2]) - deep) * pullK : 0;
      let sum = 0;
      tugs(p, p, tug, 0, true);
      live.forEach((i) => {
        const j = i * 3;
        let r = 0, r0 = 0;
        for (let a = 0; a < 3; a++) r += (p[j + a] + lies[j + a]) ** 2;
        const end = stiffer(r * perMost2);
        for (let a = 0; a < 3; a++) {
          const pull = a > 1 ? pullZ : a ? pullY : pullX;
          sum += (v[j + a] + (tug[j + a] - end * (p[j + a] + lies[j + a]) + lieForce[j + a] + pull * feels[i]) * step1 / 2) ** 2 / 2
            - tug[j + a] * p[j + a] / 2 - lieForce[j + a] * p[j + a];
          r0 += lies[j + a] ** 2;
        }
        const below = sinkK ? max(0, p[j] * downX + p[j + 1] * downY + p[j + 2] * downZ) : 0;
        const aside = stopK ? max(0, p[j] * meetX + p[j + 1] * meetY) : 0;
        const kept = (far) => far * far / 2 - sinkEase * far + sinkEase * sinkEase * Math.log(1 + far / sinkEase);
        sum += sinkK * kept(below) + stopK * kept(aside)
          + endEnergy(r) - endEnergy(r0) - (pullX * p[j] + pullY * p[j + 1] + pullZ * p[j + 2]) * feels[i];
      });
      return sum;
    }

    /* Steps of one length. Between two pictures what carries it, its weight and the hands go evenly, and what is left of a step is
       carried on: so it is the same at 30 and at 120 pictures a second. */
    const swirl = (go) => go[2] * go[2] + go[4] * go[4] + go[5] * go[5];
    function step(dt, base = none, weight = drawn) {
      const place = [0, 1, 2, 3, 4, 5].map((a) => (base[a] - base[a] === 0 ? base[a] : was ? was[a] : 0));          // what is not said stays
      const pull = [num(weight[0]), num(weight[1]), solid ? num(weight[2]) : 0];
      const asDrawn = () => abs(pull[0] - drawn[0]) + abs(pull[1] - drawn[1]) + abs(pull[2] - deep) < 1e-3;
      if (was && !(dt > 0)) return at;
      if (!was || dt > .4) {
        const long = dt > .4;
        was = place;
        moves = none;
        felt = pull;
        if (long) {
          rest();
          blows = [];
          if (asDrawn() && !hands.length) {
            p.fill(0);
            at.fill(0);
          } else rests = false;
        }
        if (!(dt > 0) || long) return at;
      }
      const time = left + dt, go = place.map((k, a) => (k - was[a]) / time);
      const jump = go.map((k, a) => k - moves[a]), slow = still * w0;
      const nothingNew = Math.hypot(jump[0], jump[1], jump[3]) + (abs(jump[2]) + abs(jump[4]) + abs(jump[5])) * reach < slow && swirl(go) * reach < still * w2
        && (abs(pull[0] - hung[0]) + abs(pull[1] - hung[1]) + abs(pull[2] - num(hung[2]))) * sag * most < still;
      if (rests && !blows.length && nothingNew) {
        was = place;
        felt = pull;
        return at;
      }
      rests = false;
      const steps = floor(time / step1 + 1e-6);
      if (steps) run(steps, time, place, pull, go, jump, asDrawn);
      else left = time;
      for (let n = 0; n < numbers.length; n++) {
        const k = numbers[n];
        at[k] = p[k] + v[k] * left;
      }
      return at;
    }
    function run(steps, time, place, pull, go, jump, asDrawn) {
      /* What carries it goes faster or slower: by its own weight it does not. Further from the turning point a turn carries it further.
         A turn that jumps from one picture to the next is no blow without end: beyond `turnMost` it counts ever less. */
      const part = step1 / time, turn = solid ? 0 : was[2] + go[2] * step1 / 2, c = cos(turn), s = sin(turn);
      const jumpX = c * jump[0] + s * jump[1], jumpY = c * jump[1] - s * jump[0];
      if (jumpX || jumpY || jump.some((k, a) => a > 1 && k)) {
        const o = (tick % memory) * 6;
        jump[2] = turnMost * Math.tanh(jump[2] / turnMost);
        heard[o] = jumpX;
        heard[o + 1] = jumpY;
        heard[o + 2] = jump[2];
        heard[o + 3] = jump[3];
        for (let a = 4; a < 6; a++) heard[o + a] = turnMost * Math.tanh(jump[a] / turnMost);
        quiet = 0;
      }
      const pullLong = max(1e-6, Math.hypot(...pull)), share = min(1, pullLong / (heavy || 1)) / pullLong;
      downX = pull[0] * share;
      downY = pull[1] * share;
      downZ = pull[2] * share;
      hands.forEach((hand) => { hand.go = hand.goal.map((k, a) => (k - hand.now[a]) / time); });
      const spin = turnMost * Math.tanh(go[2] / turnMost), pullGoX = (pull[0] - felt[0]) * part;
      const pullGoY = (pull[1] - felt[1]) * part, pullGoZ = (pull[2] - num(felt[2])) * part;
      const [fore, side] = solid ? [go[4], go[5]].map((k) => turnMost * Math.tanh(k / turnMost)) : [0, 0];
      let stirs = 0;
      for (let k = 0; k < steps; k++) {
        const pullX = (felt[0] + pullGoX * (k + .5) - drawn[0]) * pullK, pullY = (felt[1] + pullGoY * (k + .5) - drawn[1]) * pullK;
        const pullZ = solid ? (num(felt[2]) + pullGoZ * (k + .5) - deep) * pullK : 0;
        stirs = small(pullX, pullY, spin, k === steps - 1, pullZ, fore, side);
      }
      left = max(0, time - steps * step1);
      moves = go;
      was = was.map((k, a) => k + go[a] * steps * step1);
      felt = [felt[0] + pullGoX * steps, felt[1] + pullGoY * steps, num(felt[2]) + pullGoZ * steps];
      if (left < 1e-6) {
        left = 0;
        was = place;
        felt = pull;
      }
      const handsThere = () => hands.every((hand) => hand.goal.every((k, a) => abs(k - hand.now[a]) < still));
      const pullThere = abs(felt[0] - pull[0]) + abs(felt[1] - pull[1]) + abs(num(felt[2]) - pull[2]) < 1e-3;
      if (stirs < still * still && quiet >= memory && !blows.length && pullThere && handsThere()) {
        was = place;
        felt = hung = pull;
        rest();
        const lightly = shoves.every(([, x, y]) => Math.hypot(x, y) < still * w2)
          && (!hauled || hauls.every((k) => abs(k) < still * w2));
        if (asDrawn() && !hands.length && lightly && swirl(go) * reach < still * w2) {
          p.fill(0);
          shoves = [];
          hauled = false;
        }
      }
    }

    function hit({ at: middle, to = [0, 0, -1], size = lobeWide * .24, hard = 1, long = .035 }) {
      const speed = hard * most * w0 * 2.2;
      blows.push({ where: spot(middle, max(1, size)), to: to.map((k) => num(k) * speed), long: max(step1, long), t: -left });
      rests = false;
    }
    function press({ at: middle, size = lobeWide * .28 }) {
      const where = spot(middle, max(1, size)).filter((o) => o[1] > .35);
      const hand = { where, k: 12 * w2 + linkK + squareK, now: [0, 0, 0], goal: [0, 0, 0], go: none };
      hands.push(hand);
      rests = false;
      return {
        to(goal) {
          const to = [0, 1, 2].map((a) => num(goal[a]));
          if (to.some((k, a) => k !== hand.goal[a])) {
            hand.goal = to;
            rests = false;
          }
        },
        free() {
          if (hands.includes(hand)) {
            hands = hands.filter((k) => k !== hand);
            rests = false;
          }
        }
      };
    }
    /* What is worn pulls at it until the next call, everywhere: list holds two numbers for each place, as a speed gained in a second. */
    function haul(list) {
      hauls = hauls || new Float32Array(w * h * 2);
      const light = (l) => l.every((k) => abs(k) < still * w2);
      /* When next to nothing is left of it, it is let go once more, so it ends as it was drawn. */
      if (rests && list.every((k, i) => abs(k - (hauled ? hauls[i] : 0)) < still * w2) && (!hauled || light(hauls) || !light(list))) return;
      hauls.set(list);
      hauled = true;
      rests = false;
    }
    /* Something else presses on it until the next call: [place, x, y] for each place, as a speed gained in a second (contact.js). What
       presses as it did before does not wake it. */
    function shove(list) {
      const change = new Map();
      const add = (from, way) => from.forEach(([i, x, y]) => {
        const [a, b] = change.get(i) || [0, 0];
        change.set(i, [a + x * way, b + y * way]);
      });
      const next = list.filter(([i]) => mayMove[i] > .5);
      add(next, 1);
      add(shoves, -1);
      if (rests && [...change.values()].every(([x, y]) => Math.hypot(x, y) < still * w2)) return;
      shoves = next;
      rests = false;
    }
    return {
      w, h, at, inner, eased, firmed, reset, step, hit, press, haul, shove,
      get rests() { return rests; },
      get stir() { return energy(); }
    };
  }

  /* ---- Springs: two soft parts that meet ----
     Based on: a penalty with a damper where two bodies would run into each other (Moore and Wilhelms, SIGGRAPH 1988). Own code.
     Left and right are two bodies, each with its own weight and its own tie. Nothing joins them. Along the line where they face each
     other a few rows look how far apart the two sides are now, as they are drawn. Where they would overlap both are pushed back, each by
     as much as the other; how they rub on each other takes a little of the speed they have against each other. What touched as it was
     drawn may touch, and what stood apart has that much way to go first.
     A push takes time, and by then they are in each other. So what is left of that is taken out of what is seen, half from each: as
     much along every row as it needs with all others counted, and never a pull (projected Gauss-Seidel, as in Erleben, 2007).

       const c = contactOf(one, other);
       c.step(dt);          // before both take their step
       c.part();            // after it */
  const ROWS = 7, PUSH = 4, SOFTEN = .5, RUB = .25;          // rows; how hard against the tie itself; how much is damped, across and along
  const PUSHED = .3;          // how far around a row the push reaches, as a share of half the width
  /* What is seen gives way from the rim as far as this into it, in halves of its width; so often the rows are balanced; and how much a
     place at the rim, which moves less than the rest, may be asked for at most. */
  const GIVES_WAY = 1.6, BALANCED = 12, LEAST_GIVEN = .15;
  /* How far an oval reaches along a way. */
  const reachAlong = ({ size: [a, b], turn }, [x, y]) => {
    const [p, q] = turnBy([x, y], -num(turn) * PI / 180);
    return Math.hypot(a * p, b * q);
  };
  /* The line between two ovals: the way from the first to the second, and the place where they meet, measured along it. */
  const meetingOf = (one, other) => {
    const dx = other.at[0] - one.at[0], dy = other.at[1] - one.at[1], l = Math.hypot(dx, dy) || 1, way = [dx / l, dy / l];
    const from = one.at[0] * way[0] + one.at[1] * way[1];
    return { way, from, apart: l, at: from + (l + reachAlong(one, way) - reachAlong(other, way)) / 2 };
  };
  function contactOf(one, other) {
    const { way: [ex, ey], apart } = meetingOf(one.s, other.s), rows = [], both = [one.body, other.body];
    const tall = min(...[one, other].map(({ s }) => reachAlong(s, [-ey, ex])));
    /* The side of an oval that faces the other one, so far beside its middle; just inside, where it is all its own. */
    const sideOf = ({ s, body }, off, facing) => {
      const { offOf, toGrid, half } = body.shape;
      const place = (t) => [s.at[0] + ex * t * facing - ey * off, s.at[1] + ey * t * facing + ex * off];
      let near = 0, far = reachAlong(s, [ex, ey]) * 1.5;
      for (let i = 0; i < 20; i++) {
        const t = (near + far) / 2;
        if (offOf(toGrid(...place(t))) < 1) near = t;
        else far = t;
      }
      return { edge: near, at: toGrid(...place(max(0, near - .15 * half))), rim: toGrid(...place(max(0, near - .03 * half))) };
    };
    if (both.every((b) => b.there)) {
      for (let k = 0; k < ROWS; k++) {
        const off = tall * .8 * (k / (ROWS - 1) * 2 - 1), a = sideOf(one, off, 1), b = sideOf(other, off, -1);
        rows.push({ gap: max(0, apart - a.edge - b.edge), at: [a.at, b.at], rim: [a.rim, b.rim], was: null, now: null });
      }
    }
    const spots = both.map((b, n) => rows.map((r) => {
      const { w, h, g, half } = b.shape, size = PUSHED * half / g, list = [];
      for (let i = 0; i < w * h; i++) {
        const much = exp(-((i % w - r.at[n][0]) ** 2 + (floor(i / w) - r.at[n][1]) ** 2) / size / size);
        if (much > .02) list.push([i, much / ROWS * 2.5]);
      }
      return list;
    }));
    /* How far a place of a body has come, in dots of the picture. */
    const goneOf = (b, [x, y]) => {
      const { w, g, lies, field } = b.grid, column = floor(x), row = floor(y), r = x - column, t = y - row, j = (row * w + column) * 2;
      const read = (n) => (field[j + n] * (1 - r) + field[j + n + 2] * r) * (1 - t)
        + (field[j + n + w * 2] * (1 - r) + field[j + n + w * 2 + 2] * r) * t;
      return turnBy([read(0) * g, read(1) * g], lies);
    };
    /* How far each row is still apart, below 0 where they overlap. */
    const gaps = (where = 'at') => rows.map((r) => {
      const a = goneOf(both[0], r[where][0]), b = goneOf(both[1], r[where][1]), x = b[0] - a[0], y = b[1] - a[1];
      return [r.gap + x * ex + y * ey, y * ex - x * ey];
    });
    /* How much every place of a body gives way for each row, and how much of that comes to the rim at every row. */
    const gives = both.map((b, n) => rows.map((r) => {
      const { w, h, g, half, lies, shows } = b.shape, list = new Float32Array(w * h), [ax, ay] = turnBy([ex, ey], -lies);
      const wide = tall * 1.6 / (ROWS - 1) / g, deep = GIVES_WAY * half / g;
      for (let i = 0; i < w * h; i++) {
        const x = i % w - r.rim[n][0], y = floor(i / w) - r.rim[n][1], inwards = (x * ax + y * ay) * (n ? 1 : -1), beside = y * ax - x * ay;
        list[i] = shows[i] * exp(-beside * beside / wide / wide / 2) * (1 - smooth(clamp(inwards / deep)));
      }
      return list;
    }));
    const come = rows.map((r) => rows.map((_, k) => both.reduce((sum, b, n) => {
      const { w } = b.shape, [x, y] = r.rim[n], column = floor(x), row = floor(y), u = x - column, t = y - row, j = row * w + column;
      const list = gives[n][k];
      return sum + (list[j] * (1 - u) + list[j + 1] * u) * (1 - t) + (list[j + w] * (1 - u) + list[j + w + 1] * u) * t;
    }, 0)));
    const turnsOf = () => both.map((b) => b.now[1][1] + ':' + b.moved).join();
    let parted = '';
    function part() {
      if (!rows.length || turnsOf() === parted) return;
      both.forEach((b) => b.aside(null));
      gaps().forEach((v, n) => { rows[n].now = v; });
      const need = gaps('rim').map(([gap]) => max(0, -gap)), much = need.map(() => 0);
      if (need.some((v) => v > .01)) {
        for (let k = 0; k < BALANCED; k++) {
          for (let n = 0; n < ROWS; n++) {
            const left = need[n] - come[n].reduce((sum, v, m) => sum + v * much[m], 0);
            much[n] = max(0, much[n] + left / max(LEAST_GIVEN, come[n][n]));
          }
        }
        both.forEach((b, n) => {
          const { g, lies } = b.shape, [x, y] = turnBy([ex / g, ey / g], -lies), way = n ? 1 : -1;
          b.aside(gives[n], much, x * way, y * way);
        });
      }
      parted = turnsOf();
    }
    function step(dt) {
      if (!rows.length || !(dt > 0) || both.every((b) => b.flesh.rests)) return;          // both asleep: they press on each other as before
      const pushes = [[], []], stiff = both.map((b) => (2 * PI * b.shape.T.hz) ** 2), k = min(...stiff) * PUSH, w = sqrt(min(...stiff));
      rows.forEach((r, n) => {
        if (!r.now) return;
        const [gap, slid] = r.now, [wasGap, wasSlid] = r.was || [gap, slid];
        r.was = [gap, slid];
        if (gap >= 0) return;
        const across = max(0, -gap * k - (gap - wasGap) / dt * w * SOFTEN * 2), along = -(slid - wasSlid) / dt * w * RUB;
        both.forEach((b, m) => {
          const facing = m ? 1 : -1, { lies, g } = b.shape;
          const [x, y] = turnBy([(across * ex - along * ey) * facing / g, (across * ey + along * ex) * facing / g], -lies);
          spots[m][n].forEach(([i, much]) => pushes[m].push([i, x * much, y * much]));
        });
      });
      both.forEach((b, m) => b.flesh.shove(pushes[m]));
    }
    return {
      step, part, gaps: () => gaps('rim').map((v) => v[0]),
      restart() {
        rows.forEach((r) => { r.was = r.now = null; });
        parted = '';
        both.forEach((b) => { if (b.there) b.flesh.shove([]); });
      }
    };
  }
  /* Every pair of a list of { s, body }. Two pairs may have one name, so the other half is known by its place as well. */
  const contactsOf = (list) => list.filter((q) => q.s.half === 1).map((q) => {
    const { group, other: { at: [x, y] } } = q.s;
    const second = list.find(({ s }) => s.half === 2 && s.group === group && s.at[0] === x && s.at[1] === y);
    return second ? contactOf(q, second) : null;
  }).filter(Boolean);

  /* ---- Springs: what is worn over soft parts ----
     Based on: a sheet with weight, held together by its own pull and carried by rubbing on what is under it, summed implicitly (Baraff and
     Witkin, SIGGRAPH 1998), by successive over-relaxation (Young, 1954). Own code.
     Cloth is a thing of its own. It has its own small grid over all the bodies it lies on. Where it rests on one it is dragged along, and
     slips when that goes too fast for it. Beside them it lies on what does not move. Between two of them it touches nothing: there only its
     own pull carries it, so it spans the gap and does not follow either into it. It has its own weight, so it comes a little later and
     goes a little on, and what carries it feels that: whatever drags the cloth along drags as much at the part, the other way. Loose cloth
     hangs free below the parts, as far as its outline or mask goes. It is never behind what is under it. A seam, a zip or a
     neckline (`lines`) stays one curve.

       const c = clothOf(region, size, [{ s, body }, …]); c.load(cover);
       c.step(dt);      // after the bodies under it have taken theirs
       c.write(map);    // instead of them: where it covers them it is the cloth that is seen, elsewhere they are

     hz: how firmly it is dragged along, as swings in a second. damp: how soon it stops. bridge: how far its own pull carries, and slide:
     how far it slips at most, both as a share of half the width of what is under it. weight: how heavy it is, as a share of what is
     under it. Chosen by eye. */
  const CLOTHS = {
    tight: { hz: 12, damp: .9, bridge: .35, slide: .15, weight: .03 },
    loose: { hz: 5, damp: .6, bridge: .35, slide: .4, weight: .12 },
    bra: { hz: 14, damp: .9, bridge: .5, slide: .08, weight: .03 },
    sport: { hz: 18, damp: 1, bridge: .7, slide: .06, weight: .04 },
    stiff: { hz: 7, damp: 1, bridge: .9, slide: .3, weight: .2 }
  };
  const CLOTH_NUMBERS = { hz: [.5, 40], damp: [.05, 3], bridge: [0, 3], slide: [.001, 2], weight: [0, 1] };
  const LINES_MOST = 12, SWEEPS = 4, HASTE = 1.5, CLOTH_STEP = 1 / 60;
  const LAID = .2, HOLD = .15;          // how much of its own pull, and of a hold, counts where it lies on something
  const WRAPS = 1.08;          // it rests on a part a little beyond its outline, so that does not come out beside it
  const PUSHES = .06;          // how far a part is beside it, as a share of half its width, before it takes it all the way along
  const HANGS = .02;          // what hangs free is held by this much, so it comes to rest where it was drawn
  const STRETCHES = .03, GATHERS = .15;          // how much longer cloth gets along the way it hangs, and how much shorter, as shares
  const FALLS = 45;          // how fast weight makes it go in a second, in heights of the head; without a head, in halves of the width
  const CLOTH_TIGHTEST = .4;          // the share of its length it keeps when it is pushed together: the rest lies in folds
  /* From a file: { kind: 'cloth', over: names, material, outline or mask, lines: [[[x, y], …], …], and its numbers by name }. */
  function cleanCloth(s, point, images, note) {
    const cover = cleanShapes([s], point, images)[0], set = {}, given = Array.isArray(s.lines) ? s.lines : [];
    const as = own(COVERED, s.material) ? COVERED[s.material] : s.material;
    const pathOf = (l) => (Array.isArray(l) ? l.slice(0, CORNERS).map(point).filter(Boolean) : []);
    if (given.length > LINES_MOST) note(`more than ${LINES_MOST} lines on a cloth: the rest bends with it`);
    Object.keys(CLOTH_NUMBERS).forEach((k) => { if (num(s[k], NaN) === s[k]) set[k] = clamp(s[k], ...CLOTH_NUMBERS[k]); });
    return {
      kind: 'cloth', cloth: true, set,
      name: typeof s.name === 'string' ? s.name.slice(0, 40) : '',
      material: own(CLOTHS, as) ? as : 'tight',
      over: (Array.isArray(s.over) ? s.over : [s.over]).filter((v) => typeof v === 'string').map((v) => v.slice(0, 40)),
      cover: cover || null,
      lines: given.slice(0, LINES_MOST).map(pathOf).filter((l) => l.length > 1)
    };
  }
  const liesUnder = ({ over }, s) => !over.length || [s.name, s.group, s.kind].some((v) => over.includes(v));

  /* layered: it is drawn by itself, so all of it is cloth, and what is not covered is drawn by something else. */
  function clothOf(s, size, all, layered = false, headH = 0) {
    const K = Object.assign({}, CLOTHS[s.material], s.set);
    let under = [], w = 0, h = 0, g = 1, half = 1, left = 0, top = 0;
    let moved = false, settled = false, lies0 = '', turn = 0, middle = [0, 0, 0];
    /* now, speed: how far each place has come and how fast, in threes, in dots; wants, wanted: what lies under it, now and before. */
    let now, speed, wants, wanted, bare, start, drags;          // drags: how hard it is dragged along, x and y
    /* coverAt, ends: where it is, though all of it may be drawn, and where its sheet ends. heft: how much of its own weight counts, none
       where it lies on what does not move. air: what slows it where nothing rubs on it. hangs: where it hangs free; above: which place
       holds the one below it. */
    let coverAt, ends, heft, air, hangs, above = 0;
    let rims;          // drawn by itself: which way is out where a part ends beside it, x and y, and how much that counts
    let grip, hold, gap, aside, below, pulls, shows, cover, lines = [], field, visible, high, light, unfold, show;
    const toGrid = (x, y) => [(x - left) / g - .5, (y - top) / g - .5];

    function load(mask) {
      under = all.filter((q) => q.body.there).map(({ body }) => ({ body, shape: body.shape }));
      if (!under.length) return;
      half = under.reduce((a, q) => a + q.shape.half, 0) / under.length;
      const reach = under.map(({ shape: { middle: [x, y], oval, half: r, T } }) => {
        const far = max(...oval) + r * T.along;
        return [x - far, y - far, x + far, y + far];
      });
      const spread = s.material === 'loose' ? spreadOf(mask) : null;
      if (spread) reach.push(spread);
      const side = (n, pick) => pick(...reach.map((r) => r[n])), wide = side(2, max) - side(0, min), tall = side(3, max) - side(1, min);
      g = max(max(wide, tall) / 48, half / 6);
      w = Math.ceil(wide / g) + 4;
      h = Math.ceil(tall / g) + 4;
      left = side(0, min) - 2 * g;
      top = side(1, min) - 2 * g;
      const count = w * h, many = (n = 1) => new Float32Array(count * n);
      [now, speed, wants, wanted, bare, start] = [3, 3, 3, 3, 3, 3].map(many);
      [grip, hold, gap, aside, below, pulls, shows, cover, high, light, heft, air, hangs] = Array.from({ length: 13 }, () => many());
      field = many(2);
      drags = many(2);
      rims = many(3);
      coverAt = many();
      ends = many();
      visible = many(2);
      under.forEach((q) => tieTo(q, count));
      for (let i = 0; i < count; i++) placeOf(i, mask);
      air.set(gap);
      if (spread) hangFree(count);
      if (!layered) evened(cover, w, 1);
      /* How much of its own pull counts from each place to the one beside it and the one below: all of it where it spans a gap. */
      const free = Float32Array.from(gap, (v) => LAID + (1 - LAID) * v);
      for (let i = 0; i < count; i++) {
        if (i % w < w - 1) aside[i] = (free[i] + free[i + 1]) / 2;
        if (i < count - w) below[i] = (free[i] + free[i + w]) / 2;
        /* It ends at its hem. */
        if (spread && layered) {
          aside[i] *= 1 - abs(ends[i] - ends[min(count - 1, i + 1)]);
          below[i] *= 1 - abs(ends[i] - ends[min(count - 1, i + w)]);
        }
        pulls[i] = aside[i] + below[i] + (i % w ? aside[i - 1] : 0) + (i >= w ? below[i - w] : 0);
      }
      lines = s.lines.map(lineOf);
      unfold = unfoldOf(w, h, shows, new Float32Array(count).fill(CLOTH_TIGHTEST));
      show = showerOf({ w, h, g, lies: 0, toGrid }, size);
      restart();
    }
    /* How far it goes on the picture: left, top, right, bottom. */
    function spreadOf(mask) {
      const { outline } = s.cover || {};
      if (!mask && !outline) return null;
      const spots = outline ? outline.slice() : [];
      if (mask) for (let i = 0; i < 64 * 64; i++) {
        const p = [(i % 64 + .5) / 64 * size[0], (floor(i / 64) + .5) / 64 * size[1]];
        if (mask(...p) > .5) spots.push(p);
      }
      if (!spots.length) return null;
      return [min, min, max, max].map((pick, n) => pick(...spots.map((p) => p[n % 2])) + (n < 2 ? -1 : 1) * half * .5);
    }
    /* Below the middle of what carries it only its own pull and its weight are left. In one picture what is around it goes along a little
       way, so nothing tears at the hem. */
    function hangFree(count) {
      const { down, lies } = under[0].shape, [downX, downY] = turnBy(down, lies), inside = coverAt.slice();
      const along = (x, y) => x * downX + y * downY, from = min(...under.map(({ shape: { middle: [x, y] } }) => along(x, y)));
      if (!downX && !downY) return;
      above = abs(downY) >= abs(downX) ? (downY > 0 ? -w : w) : downX > 0 ? -1 : 1;
      /* Two places further than its rim, for what is read right at the hem. */
      if (layered) {
        for (let k = 0; k < 2; k++) {
          const was = inside.slice();
          for (let i = w; i < count - w; i++) inside[i] = max(was[i], was[i - 1], was[i + 1], was[i - w], was[i + w]);
        }
        for (let i = 0; i < count; i++) ends[i] = inside[i] = inside[i] > .3 ? 1 : 0;
      } else for (let k = 0; k < 2; k++) evened(inside, w, 2);
      for (let i = 0; i < count; i++) {
        const low = smooth(clamp((along(left + (i % w + .5) * g, top + (floor(i / w) + .5) * g) - from) / half));
        const rim = min(i % w, w - 1 - i % w, floor(i / w), h - 1 - floor(i / w));
        const free1 = low * smooth(clamp(inside[i] * 1.6)) * (rim ? 1 : 0);
        hold[i] += (HANGS - hold[i]) * free1 * (hold[i] > HANGS ? 1 : 0);
        shows[i] = max(shows[i], free1);
        heft[i] = max(heft[i], free1);
        air[i] = max(air[i], free1);
        hangs[i] = free1 * (1 - grip[i]);
      }
    }
    /* Where on the grid of a body each place lies, and how much it rests on it. */
    function tieTo(q, count) {
      const { shape } = q;
      q.base = new Int32Array(count).fill(-1);
      q.part = new Float32Array(count * 4);
      q.rests = new Float32Array(count);
      q.far = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const [x, y] = shape.toGrid(left + (i % w + .5) * g, top + (floor(i / w) + .5) * g);
        const column = floor(x), row = floor(y), r = x - column, t = y - row;
        const off = shape.offOf([x, y]);
        q.far[i] = (off - 1) * shape.half;
        q.rests[i] = smooth(clamp(1.6 * sqrt(max(0, 1 - (off / WRAPS) ** 2))));
        if (column < 0 || row < 0 || column > shape.w - 2 || row > shape.h - 2) continue;
        q.base[i] = row * shape.w + column;
        q.part.set([(1 - r) * (1 - t), r * (1 - t), (1 - r) * t, r * t], i * 4);
      }
      /* And the other way: where on the cloth each place of the body lies, for what it feels of it. */
      const many = shape.w * shape.h;
      q.feels = new Float32Array(many * 2);
      q.over = new Int32Array(many).fill(-1);
      q.share = new Float32Array(many * 4);
      for (let i = 0; i < many; i++) {
        const [x, y] = toGrid(...shape.toPicture(i % shape.w, floor(i / shape.w)));
        const column = floor(x), row = floor(y), r = x - column, t = y - row;
        if (column < 0 || row < 0 || column > w - 2 || row > h - 2) continue;
        q.over[i] = row * w + column;
        q.share.set([(1 - r) * (1 - t), r * (1 - t), (1 - r) * t, r * t], i * 4);
      }
    }
    /* Each part feels what it takes to drag along the cloth that lies on it. */
    function passBack() {
      if (!K.weight) return;
      under.forEach(({ body, shape, feels, over, share }) => {
        const co = cos(shape.lies) * K.weight / shape.g, si = sin(shape.lies) * K.weight / shape.g;
        for (let i = 0; i < over.length; i++) {
          const j = over[i] * 2, k = i * 4, l = j + w * 2;
          if (j < 0) continue;
          const x = drags[j] * share[k] + drags[j + 2] * share[k + 1] + drags[l] * share[k + 2] + drags[l + 2] * share[k + 3];
          const y = drags[j + 1] * share[k] + drags[j + 3] * share[k + 1] + drags[l + 1] * share[k + 2] + drags[l + 3] * share[k + 3];
          feels[i * 2] = -x * co - y * si;
          feels[i * 2 + 1] = x * si - y * co;
        }
        body.flesh.haul(feels);
      });
    }
    function placeOf(i, mask) {
      const x = left + (i % w + .5) * g, y = top + (floor(i / w) + .5) * g;
      let most = 0, rests = 0, between = 0;
      under.forEach((q, n) => {
        const j = q.base[i];
        if (j >= 0) most = max(most, q.shape.shows[j]);
        rests = max(rests, q.rests[i]);
        /* As far from the one as from the other, and near to both: that is the gap. */
        under.slice(n + 1).forEach((o) => {
          const a = q.far[i] / half, b = o.far[i] / half;
          between = max(between, exp(-(((a - b) / .3) ** 2)) * smooth(clamp(1.6 - max(a, b) * 2.5)));
        });
      });
      gap[i] = between;
      grip[i] = rests * (1 - between);
      hold[i] = HOLD * (1 - max(most, between)) ** 2;
      shows[i] = smooth(clamp(4 * max(most, between)));
      if (layered) rims.set(rimAt(i, between), i * 3);
      const { outline } = s.cover || {};
      coverAt[i] = mask ? mask(x, y) : outline ? clamp(.5 - fromShape(x, y, outline) / g) : 1;
      cover[i] = layered ? 1 : coverAt[i];
      heft[i] = clamp(grip[i] + between);
    }
    /* Where a part ends to the side, seen along the pull: out from there. */
    function rimAt(i, between) {
      const { shape, far } = under.reduce((a, q) => (q.far[i] < a.far[i] ? q : a)), [x, y] = turnBy(shape.down, shape.lies);
      const [a, b] = shape.outward(shape.toGrid(left + (i % w + .5) * g, top + (floor(i / w) + .5) * g)), l = Math.hypot(x, y);
      const across = l ? (a * y - b * x) / l : 0;
      if (!l) return [0, 0, 0];
      const way = Math.sign(across) / l, near = smooth(clamp(far[i] / shape.half * 2 + 1));
      return [y * way, -x * way, near * smooth(clamp(abs(across) * 2 - .4)) * (1 - between)];
    }
    /* A line as places a cell apart, and which cells go with which of them. */
    function lineOf(points) {
      const spots = [toGrid(...points[0])], near = [];
      for (let k = 1; k < points.length; k++) {
        const a = toGrid(...points[k - 1]), b = toGrid(...points[k]), steps = max(1, round(Math.hypot(b[0] - a[0], b[1] - a[1])));
        for (let n = 1; n <= steps; n++) spots.push([a[0] + (b[0] - a[0]) * n / steps, a[1] + (b[1] - a[1]) * n / steps]);
      }
      for (let i = 0; i < w * h; i++) {
        let far = 9, which = 0;
        spots.forEach(([x, y], n) => {
          const d = Math.hypot(x - i % w, y - floor(i / w));
          if (d < far) {
            far = d;
            which = n;
          }
        });
        if (far < 3.5) near.push([i, which, exp(-far * far / 2.9)]);
      }
      const inside = ([x, y]) => x >= 0 && y >= 0 && x < w - 1 && y < h - 1;
      return { spots: spots.map((p) => (inside(p) ? p : null)), near, rounds: min(60, Math.ceil(2 * (.5 * half / g) ** 2)) };
    }
    function restart() {
      moved = settled = false;
      lies0 = '';
      middle = [0, 0, 0];
      if (!under.length) return;
      [now, speed, wants, wanted, bare, field, visible, high, light, drags].forEach((l) => l.fill(0));
      passBack();
    }

    /* How far what lies under each place has come. */
    function feel() {
      wanted.set(wants);
      wants.fill(0);
      bare.fill(0);
      const rested = high.fill(0);
      under.forEach(({ body, shape, base, part, rests }) => {
        if (!body.moved) return;
        const { field: goes, relief, g: cell, w: wide, lies } = body.grid, co = cos(lies) * cell, si = sin(lies) * cell;
        for (let i = 0; i < base.length; i++) {
          const j = base[i], k = i * 4;
          if (j < 0) continue;
          const a = part[k], b = part[k + 1], c = part[k + 2], d = part[k + 3], l = j + wide;
          const u = goes[j * 2] * a + goes[j * 2 + 2] * b + goes[l * 2] * c + goes[l * 2 + 2] * d;
          const v = goes[j * 2 + 1] * a + goes[j * 2 + 3] * b + goes[l * 2 + 1] * c + goes[l * 2 + 3] * d;
          const x = u * co - v * si, y = u * si + v * co, z = (relief[j] * a + relief[j + 1] * b + relief[l] * c + relief[l + 1] * d) * cell;
          bare[i * 3] += x;
          bare[i * 3 + 1] += y;
          bare[i * 3 + 2] += z;
          const much = rests[i];
          wants[i * 3] += x * much;
          wants[i * 3 + 1] += y * much;
          wants[i * 3 + 2] += z * much;
        }
      });
      under.forEach(({ rests }) => { for (let i = 0; i < rests.length; i++) rested[i] += rests[i]; });
      for (let i = 0; i < rested.length; i++) if (rested[i]) for (let n = i * 3; n < i * 3 + 3; n++) wants[n] /= rested[i];
    }
    /* One step of the sheet: from the speed it had to the one that fits what drags at it, what it lies on and its own pull, all as they
       will be at the end of the step. from, to: which share of the way of what is under it. */
    function small(dt, share, before, push) {
      const w0 = 2 * PI * K.hz, stiff = w0 * w0, rub = 2 * K.damp * w0, slide = K.slide * half;
      const own1 = stiff * (K.bridge * half / g) ** 2;
      const tug = own1 * dt * (dt + 2 * K.damp / w0), far = dt * stiff, count = w * h;
      start.set(speed);
      /* What does not depend on the speed that is looked for. */
      for (let i = 0; i < count; i++) {
        const k = i * 3, x = i % w, a = x ? k - 3 : k, b = x < w - 1 ? k + 3 : k, c = i >= w ? k - w * 3 : k;
        const d = i < count - w ? k + w * 3 : k;
        const toA = x ? aside[i - 1] : 0, toC = i >= w ? below[i - w] : 0;
        for (let n = 0; n < 3; n++) {
          const j = k + n, goal = wanted[j] + (wants[j] - wanted[j]) * share, goes = (wants[j] - wanted[j]) * (share - before) / dt;
          start[j] += far * (grip[i] * (goal - now[j]) - hold[i] * now[j]) + dt * rub * grip[i] * goes
            + dt * own1 * (now[a + n] * toA + now[b + n] * aside[i] + now[c + n] * toC + now[d + n] * below[i] - pulls[i] * now[j])
            + push[n] * heft[i];
        }
      }
      for (let turn1 = 0; turn1 < SWEEPS * 2; turn1++) {
        const back = turn1 % 2;
        for (let m = 0; m < count; m++) {
          const i = back ? count - 1 - m : m, k = i * 3, x = i % w;
          const a = x ? k - 3 : k, b = x < w - 1 ? k + 3 : k, c = i >= w ? k - w * 3 : k, d = i < count - w ? k + w * 3 : k;
          const less = 1 / (1 + (grip[i] + hold[i]) * dt * (rub + far) + pulls[i] * tug + .3 * w0 * dt * air[i]);
          const toA = tug * (x ? aside[i - 1] : 0), toB = tug * aside[i], toC = tug * (i >= w ? below[i - w] : 0), toD = tug * below[i];
          for (let n = 0; n < 3; n++) {
            const to = (start[k + n] + toA * speed[a + n] + toB * speed[b + n] + toC * speed[c + n] + toD * speed[d + n]) * less;
            speed[k + n] += HASTE * (to - speed[k + n]);
          }
        }
      }
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        for (let n = 0; n < 3; n++) now[k + n] += speed[k + n] * dt;
        if (!grip[i]) continue;
        const goesX = (wants[k] - wanted[k]) * (share - before) / dt, goesY = (wants[k + 1] - wanted[k + 1]) * (share - before) / dt;
        /* It slips so far and no further: then it is taken along. */
        const x = wanted[k] + (wants[k] - wanted[k]) * share - now[k];
        const y = wanted[k + 1] + (wants[k + 1] - wanted[k + 1]) * share - now[k + 1];
        const off = sqrt(x * x + y * y), part = grip[i] * (share - before);
        drags[i * 2] += part * (stiff * x + rub * (goesX - speed[k]));
        drags[i * 2 + 1] += part * (stiff * y + rub * (goesY - speed[k + 1]));
        if (off > slide) {
          const much = grip[i] * (1 - slide / off);
          now[k] += x * much;
          now[k + 1] += y * much;
          /* What it goes further away with is lost to that. */
          const away = min(0, (speed[k] - goesX) * x / off + (speed[k + 1] - goesY) * y / off) * grip[i];
          speed[k] -= away * x / off;
          speed[k + 1] -= away * y / off;
          drags[i * 2] -= away * x / off / dt * (share - before);
          drags[i * 2 + 1] -= away * y / off / dt * (share - before);
        }
        /* It is never behind what it lies on. Between two bodies there is air under it. */
        const least = wanted[k + 2] + (wants[k + 2] - wanted[k + 2]) * share - gap[i] * half * .5;
        if (now[k + 2] < least) {
          now[k + 2] = least;
          speed[k + 2] = max(0, speed[k + 2]);
        }
      }
      if (above) keepLength();
    }
    /* Cloth that hangs gets hardly any longer: each place is taken along by the one that holds it, from the top down. */
    function keepLength() {
      const longest = g * STRETCHES, shortest = -g * GATHERS, n = abs(above) === w ? 1 : 0, way = above < 0 ? 1 : -1;
      for (let m = 0; m < now.length / 3; m++) {
        const i = way > 0 ? m : now.length / 3 - 1 - m;
        if (hangs[i] < .02) continue;
        const k = i * 3 + n, o = (i + above) * 3 + n, longer = (now[k] - now[o]) * way;
        const off = (longer > longest ? longest - longer : longer < shortest ? shortest - longer : 0) * way * hangs[i];
        if (!off) continue;
        now[k] += off;
        speed[k] += (speed[o] - speed[k]) * hangs[i];
      }
    }
    function step(dt) {
      if (!under.length || !(dt > 0)) return;
      if (dt > .4) restart();
      const stirs = under.some((q) => q.body.moved);
      if (!stirs && !moved) return;
      /* What it lies on is at rest, and so is it. */
      const lain = under.map((q) => q.body.now[1][1] + ':' + q.body.moved).join(), same = lain === lies0;
      if (same && settled) return;
      lies0 = lain;
      feel();
      const steps = Math.ceil(min(dt, .4) / CLOTH_STEP - 1e-6), { jolt, leans } = under[0].body;
      const falls = FALLS * (headH || half) * min(dt, .4) / steps;
      const push = [leans[0] * falls - jolt[0] / steps, leans[1] * falls - jolt[1] / steps, 0];
      drags.fill(0);
      for (let k = 0; k < steps; k++) small(min(dt, .4) / steps, (k + 1) / steps, k / steps, push);
      passBack();
      let far = 0;
      for (let i = 0; i < now.length; i++) far = max(far, abs(now[i]), abs(speed[i]) * .05);
      turn++;
      if (!stirs && far < .002 * half) {
        restart();
        return;
      }
      let quick = 0;
      for (let i = 0; i < speed.length; i++) quick = max(quick, abs(speed[i]));
      settled = same && quick < .002 * half;
      if (settled) speed.fill(0);
      /* It and the part under it may each hold the other back by a hair: with nothing else pulling at them it lets go. */
      if (settled && far < .01 * half && !leans[0] && !leans[1]) {
        restart();
        return;
      }
      moved = true;
      ready();
    }
    /* What is seen: the cloth, and beside it what it does not cover. */
    function ready() {
      let all1 = 0;
      middle = [0, 0, 0];
      for (let i = 0; i < w * h; i++) {
        const k = i * 3, c = cover[i], show = shows[i];
        let x = now[k] * show * c + bare[k] * (1 - c), y = now[k + 1] * show * c + bare[k + 1] * (1 - c);
        /* What is under it does not come out beside it: there it pushes the cloth along, and takes it with it while it does. */
        if (rims[k + 2]) {
          const beside = (bare[k] - x) * rims[k] + (bare[k + 1] - y) * rims[k + 1];
          if (beside > 0) {
            const much = rims[k + 2] * smooth(clamp(beside / half / PUSHES));
            x += (bare[k] - x) * much;
            y += (bare[k + 1] - y) * much;
          }
        }
        const z = now[k + 2] * show * c + bare[k + 2] * (1 - c);
        field[i * 2] = x / g;
        field[i * 2 + 1] = y / g;
        high[i] = z / g;
        all1 += grip[i];
        middle[0] += x * grip[i];
        middle[1] += y * grip[i];
        middle[2] += z * grip[i];
      }
      middle = middle.map((v) => v / max(1, all1));
      lines.forEach(keepLine);
      const R = half / g;
      for (let i = w; i < w * h - w; i++) light[i] = shows[i] ? .12 * high[i] / R + .4 * (high[i + w] - high[i - w]) / 2 : 0;
      unfold(field, visible);
    }
    /* A line of the cloth goes as one curve: how far its places go is made even along it, its two ends stay, and what lies beside it comes
       along. */
    function keepLine({ spots, near, rounds }) {
      const read = (p, n) => {
        if (!p) return 0;
        const column = floor(p[0]), row = floor(p[1]), r = p[0] - column, t = p[1] - row, j = (row * w + column) * 2 + n;
        return (field[j] * (1 - r) + field[j + 2] * r) * (1 - t) + (field[j + w * 2] * (1 - r) + field[j + w * 2 + 2] * r) * t;
      };
      const change = [0, 1].map((n) => {
        const was = spots.map((p) => read(p, n));
        let list = was;
        for (let k = 0; k < rounds; k++) list = list.map((v, i) => (i && i < list.length - 1 ? (list[i - 1] + 2 * v + list[i + 1]) / 4 : v));
        return list.map((v, i) => v - was[i]);
      });
      near.forEach(([i, which, much]) => {
        field[i * 2] += change[0][which] * much * shows[i];
        field[i * 2 + 1] += change[1][which] * much * shows[i];
      });
    }
    return {
      load, restart, step,
      write(map) { if (moved) show(map, visible, light, 1); },
      get there() { return under.length > 0; },
      get moved() { return moved; },
      get now() { return [[middle[0], middle[1]], [middle[2], turn]]; },
      get most() { return half; },
      get grid() { return { w, h, g, lies: 0, depth: 1, field: visible, relief: high, light, shows, spot: toGrid }; }
    };
  }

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
  const HEAD_OF = 1 / 7.5, CELLS = 3.6, REACH = 1.8;          // a head of a grown figure; cells in a radius; radii a grid reaches at most
  const LEAPS = 12;          // metres a second: faster than that it was set down somewhere else
  const EARTH = 9.81, THREADS = 3, CLOTH_FINE = 1 / 60;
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
      pairs = masses.filter((m) => m.pal && sideOf(m.o) > 0).map((m) => meet(m, masses.find((q) => q.o === m.pal)));
      restart();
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
      const spline = (f) => [(1 - f) ** 3 / 6, (4 - 6 * f * f + 3 * f ** 3) / 6, (4 - 6 * (1 - f) ** 2 + 3 * (1 - f) ** 3) / 6, f ** 3 / 6];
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

    /* Two that meet, as in contact.js: rows down the line between them, each with the place of either half that stands out furthest towards
       the other. push: before a step, on the bodies; part: after it, on what is seen. */
    function meet(one, other) {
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
          const pushes = [[], []], stiff = both.map((m) => (2 * PI * m.T.hz) ** 2), k = min(...stiff) * PUSH, w = sqrt(min(...stiff));
          rows.forEach((r, n) => {
            if (!r.now) return;
            const [gap, slid] = r.now, [wasGap, wasSlid] = r.was || r.now;
            r.was = r.now;
            if (gap >= 0) return;
            const across = max(0, -gap * k - (gap - wasGap) / dt * w * SOFTEN * 2), along = -(slid - wasSlid) / dt * w * RUB;
            both.forEach((m, a) => {
              const [x, y] = m.local(e.map((v, i) => (across * v + along * t[i]) * (a ? 1 : -1) / m.g));
              spots[a][n].forEach(([i, much]) => pushes[a].push([i, x * much, y * much]));
            });
          });
          both.forEach((m, a) => m.flesh.shove(pushes[a]));
        },
        part() {
          rows.forEach((r) => { r.now = [gapNow(r), gone(r.rim[1].i, t) - gone(r.rim[0].i, t)]; });
          const need = rows.map((r) => max(0, -r.now[0])), much = need.map(() => 0);
          if (!need.some((v) => v > 1e-5)) return;
          for (let k = 0; k < BALANCED; k++) {
            rows.forEach((_, n) => {
              const left = need[n] - come[n].reduce((sum, v, m) => sum + v * much[m], 0);
              much[n] = max(0, much[n] + left / max(LEAST_GIVEN, come[n][n]));
            });
          }
          both.forEach((m, a) => m.has.forEach(([i], k) => {
            const far = much.reduce((sum, v, n) => sum + v * gives[a][n][k], 0) * (a ? 1 : -1);
            for (let c = 0; c < 3; c++) under[i * 3 + c] += e[c] * far;
          }));
        },
        restart() {
          rows.forEach((r) => { r.was = r.now = null; });
          both.forEach((m) => m.flesh.shove([]));
        }
      };
    }

    /* What is worn: dragged along by what is under it, with a weight of its own that this feels; its threads get hardly longer. It slips
       so far and no further, and is never in the flesh. */
    const speed = new Float32Array(count * 3), start = new Float32Array(count * 3);
    const joltAt = masses.map(({ has }) => has.filter(([i]) => inv[i] > 0).map(([i, much]) => [i * 3, much * less[i]]));
    const radius = masses.reduce((sum, m) => sum + m.o.radius, 0) / max(1, many);
    const dragged = {};
    function drape(dt) {
      const K = clothNow(), w0 = 2 * PI * K.hz, stiff = w0 * w0, rub = 2 * K.damp * w0, slide = K.slide * radius;
      const steps = max(1, Math.ceil(min(dt, .4) / CLOTH_FINE - 1e-6)), h = min(dt, .4) / steps, slower = 1 / (1 + h * rub + h * h * stiff);
      const drags = K.weight && !rests ? (dragged.d || (dragged.d = new Float32Array(count * 3))).fill(0) : null;
      let quick = 0, far = 0; const off = [0, 0, 0];
      for (let i = 0; i < count; i++) if (!(inv[i] > 0)) for (let k = i * 3; k < i * 3 + 3; k++) shift[k] = under[k];
      for (let s = 0; s < steps; s++) {
        const part = (s + 1) / steps;
        start.set(shift);
        masses.forEach((m, n) => joltAt[n].forEach(([i, much]) => {
          for (let k = 0; k < 3; k++) speed[i + k] += much * (m.leans[k] * EARTH * h - m.jolt[k] / steps);
        }));
        worn.forEach((i) => {
          const free = inv[i];
          for (let k = i * 3, end = k + 3; k < end; k++) {
            const was = before[k], goal = was + (under[k] - was) * part, now = shift[k], fast = (speed[k] + h * (stiff * (goal - now) + rub * (under[k] - was) / steps / h)) * slower, next = now + fast * h;
            speed[k] = fast;
            shift[k] = next + (goal - next) * (1 - free);
          }
        });
        for (let turn = 0; turn < THREADS; turn++) pullThreads(turn % 2);
        worn.forEach((i) => {
          const j = i * 3; let up = 0, l = 0;
          for (let k = 0; k < 3; k++) { off[k] = shift[j + k] - before[j + k] - (under[j + k] - before[j + k]) * part; up += off[k] * nor[j + k]; }
          for (let k = 0; k < 3; k++) l += (off[k] - up * nor[j + k]) ** 2;
          l = sqrt(l); const keep = l > slide ? slide / l : 1;
          for (let k = 0; k < 3; k++) {
            if (up < 0 || keep < 1) shift[j + k] += (off[k] - up * nor[j + k]) * (keep - 1) - (up < 0 ? up * nor[j + k] : 0);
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
      const pulls = (m.pulls && m.pulls.length === side * side * 2 ? m.pulls : (m.pulls = new Float32Array(side * side * 2))).fill(0), near = (m.nears && m.nears.length === side * side ? m.nears : (m.nears = new Float32Array(side * side))).fill(0);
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
      const held = { deep: () => deep };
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

export { softFigure, SOFT_BODIES, CLOTHS, COVERS };
