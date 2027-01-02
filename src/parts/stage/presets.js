  /* ---- Springs: kinds, materials, and how a file names them ----
     gain: how much of the movement it feels, sideways and up and down. far: the most it moves, as a share of its own length. hang: 1
     stays upright in the world when the head tilts. breath: how far a breath lifts it, as a share of its length. heavy: see spring.js.
     As it comes every kind settles within about a second: longer looks like jelly. All these numbers are chosen by eye.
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
     hold: where it is attached, when the file does not say.
     Calm, natural or lively, they are still within a second of a dead stop; as they come each swing is at most .3 of the last one to
     that side (stoppedDead in tests/parts-bodies.js says how that is measured). Numbers far from these take longer: a weight of 10 about three
     seconds, a bounce of 4 one and a half. That is what was asked for then, and nothing holds it back. */
  const SOFT_BODIES = {
    /* Broad and heavy: slow, one clear swing back and a faint one. */
    bust: {
      hz: 2.3, damp: 0.27, ripple: .4, firm: .8, far: .6, thick: .9, sag: .16, gain: 1.7, sink: 11, late: .095,
      wide: .5, dent: .22, wave: .7, held: .5, straps: .5, under: 0, depth: 1, like: .5,
      on: 'body', hold: 'behind', feels: { laugh: .5 }
    },
    /* Fuller and firmer, waves run across it. */
    buttocks: {
      hz: 2.5, damp: 0.34, ripple: .2, firm: .4, far: .13, thick: .8, sag: .58, gain: 1.5, sink: 1.5, late: .12,
      wide: .45, dent: .2, wave: .75, held: .45, straps: 0, under: .45, depth: 1, like: .5,
      on: 'body', hold: 'behind', feels: { laugh: .3 }
    },
    /* Much of it hangs together: rolls. */
    belly: {
      hz: 1.75, damp: 0.35, ripple: .45, firm: 1, far: .12, thick: .6, sag: .6, gain: 1.2, sink: 1.2, late: .1,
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
  /* In a picture (region.js) a chest is measured by how far it goes on people: about a tenth of the height of the head in a walk, and in a run three to four times that.
     For that it is quicker by itself than the walk, so no step builds on the last one, and has more room before it is caught. gainSide: how much less it feels of what
     goes sideways. goesOn: how much less it is slowed while it moves little, so a touch or a word goes on for a moment, and a run is as it was measured. worn: how much of what a cover makes it quicker counts, as it is quicker already. A touch goes as far as ever (`far` above). */
  /* brim: how thin it gets at its edge, 0 not at all and 1 to nothing: what is thin there holds on to the picture, and the middle swings alone. looser: how much
     less the far end is tied than the end it hangs from. */
  const IN_PICTURES = {
    bust: { hz: 3.3, damp: .34, goesOn: .5, far: 1.35, gain: 1.95, sink: 5.5, thick: .5, brim: .45, looser: 0, gainSide: .8, worn: .7 },
    buttocks: { damp: .19, brim: .42 }, belly: { damp: .22, brim: .42 }, thigh: { damp: .28, brim: .42 }, cheek: { damp: .3, brim: .42 }, flesh: { damp: .32, brim: .42 }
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
  /* What a part is made of that is larger than life, where nothing real would hold its shape or stop in time. size: how many times life.
     real: 0 as made here, 1 as nature would have it. slow: how much slower it swings for being larger (1 as nature has it); rub: how much
     more it slows down; strong: how much stronger a garment is; helps: how much of it holds straight to the body; layered: how much of FILLING it has. */
  const HELPS = .6;          // with all of it a very large part hardly goes at all in a walk, and looks fixed
  const helpsAt = (size) => smooth(clamp((size - .55) / 1.45));
  const madeOf = (size, real = 0) => {
    const made = 1 - real;
    return { layered: made, slow: .5 + .5 * real, rub: .25 * smooth(clamp(size - 1)) * made, strong: 1 + .5 * smooth(clamp((size - 1) / 2)) * made, helps: HELPS * helpsAt(size) * made };
  };
  /* What fills a part, from the skin inwards: a jelly that ripples, a light foam that springs back, and a core that flows, weighs next to
     nothing and cannot be pressed together (none of them can). deep: how thick the layer is, in metres on a figure of 1.7 m, so a small part
     is nearly all jelly, and a large one weighs hardly more than its outside. heavy, shape, thick: its weight, how much it keeps its shape
     and how much it slows what moves in it, each against ordinary tissue. */
  const FILLING = {
    jelly: { deep: .02, heavy: 1, shape: 1, thick: .3 },
    foam: { deep: .03, heavy: .3, shape: .5, thick: .6 },
    core: { heavy: .03, shape: .1, thick: 1.5 }
  };
  /* Like memory foam, but only where something presses: how much of a dent stays when that goes, and for how many seconds. */
  const KEEPS_DENT = { much: .35, fades: .6 };
  /* Of what is worn, what holds a part in space up is a layer of its own (flesh-worn.js says what the numbers are). neck: how far above its
     middle it reaches, in radii; strap: how much of its strength goes to the shoulders; from: how high above the middle the straps begin at
     most; holds: how much of what the body does it hands straight on, at full size; ties: how much one half draws the other along. */
  const GARMENTS = {
    tight: { carries: .08, stretch: .18, taut: 2, loss: .03, cling: .5, neck: 9, strap: 4, from: 0, holds: .25, ties: .3 },
    bra: { carries: .12, stretch: .12, taut: 4, loss: .008, cling: .15, neck: .35, strap: 3, from: .5, holds: .35, ties: .1 },
    sport: { carries: .38, stretch: .15, taut: 5, loss: .012, cling: .4, neck: .8, strap: 4, from: .3, holds: .55, ties: .4 }
  };
  /* What does not stretch moves with what it is fixed to, at any size. */
  const RIGID = { stiff: .6, plate: 1 };
  const COVERED = { free: 'bare', shirt: 'tight', jacket: 'stiff' }, LEVELS = { subtle: .5, calm: .5, natural: 1, lively: 1.7 };
  /* The names to offer, from little to much: what `lively` of a file takes. */
  const STRENGTHS = ['calm', 'natural', 'lively'];
  /* A body as it is built, kind by kind, because a firm body and a large soft part are two things and no one number fits both. lean: how thin
     the layer is that moves over the muscle (TRAINED in flesh-figure.js); held: how tense it is all the time; tenses: how much of it tenses by
     itself as a heel lands, 1 as it comes. What belongs to the size comes by itself. Estimates: nobody has measured these. */
  const BUILDS = {
    normal: { lean: { buttocks: .3, belly: .4, thigh: .2 }, held: {}, tenses: {} },
    athletic: { lean: { belly: .9, thigh: .8 }, held: { belly: .25, thigh: .25 }, tenses: { belly: 1.5, thigh: 1.2 } },
    anime: { lean: { belly: 1, thigh: .7 }, held: { belly: .2 }, tenses: {} }
  };
  const builtAs = (name, what, kind, or = 0) => (own(BUILDS, name) ? num(BUILDS[name][what][kind], or) : or);
  /* Trained: what moves is a thinner layer over firm muscle, so it swings quicker and goes less far. */
  const TRAINED = { bust: [.1, .1], buttocks: [.35, .45], belly: [1, .65], thigh: [.2, .45], cheek: [0, 0], flesh: [.35, .45] };          // a chest hardly changes
  /* As drawn by hand rather than as it is: slower, freer to its side, it stays up longer before it falls and swings on for longer. From 0, as it is, to 1. */
  const STYLED = { slower: .18, less: .12, side: .5, hovers: .3, more: .35, on: .2 };
  /* From where to where each number may be set: the bounds are where the sums stay sound. How long it then swings is another matter. */
  const BODY_NUMBERS = {
    hz: [.2, 12], damp: [.01, 3], ripple: [0, .98], firm: [0, 8], far: [.001, 2], thick: [.02, 4], sag: [0, 1], gain: [0, 10],
    lean: [0, 1], styled: [0, 1], depth: [0, 10], along: [0, 2], sink: [0, 12], late: [0, .3],
    hzSide: [.5, 4], hzFront: [.5, 4], dampSide: [.2, 8], dampFront: [.2, 8], gainSide: [0, 4], skin: [0, 4],
    wide: [0, 2], wave: [0, 2], dent: [0, 1], held: [0, 2], straps: [0, 1], under: [0, 1]
  };
  /* Its own numbers, clamped: as they were written by hand, or as a file has them that was read before (set). */
  function numbersOf(s, limits) {
    const from = Object.assign({}, plain(s.set) ? s.set : {}, s), out = {};
    Object.keys(limits).forEach((k) => { if (num(from[k], NaN) === from[k]) out[k] = clamp(from[k], ...limits[k]); });
    return out;
  }
  /* From a file: { kind, material, lively: 'calm' to 'lively' or a number, weight, bounce, inputs, on }, and every number of the kind
     by its own name, which then counts as it is. on: 'head', 'body', or a name the host carries by itself. */
  function cleanBody(s) {
    const inputs = Object.assign({}, SOFT_BODIES[s.kind].feels), set = numbersOf(s, BODY_NUMBERS);
    const cover = own(COVERED, s.material) ? COVERED[s.material] : s.material;
    if (plain(s.inputs)) Object.keys(s.inputs).slice(0, 12).forEach((k) => { inputs[k] = clamp(num(s.inputs[k], 1), -5, 5); });
    return {
      kind: s.kind, body: true, inputs, set,
      material: own(COVERS, cover) ? cover : 'bare',
      lively: own(LEVELS, s.lively) ? LEVELS[s.lively] : clamp(num(s.lively, 1), 0, 4),
      weight: clamp(num(s.weight, 1), .1, 10),
      bounce: clamp(num(s.bounce, 1), .1, 4),
      on: typeof s.on === 'string' ? s.on.slice(0, 40) : '',
      ...(own(BUILDS, s.build) ? { build: s.build } : null)
    };
  }
  /* The numbers a body moves with. big: how big it is, in heights of the head, when that is known. */
  function tunedBody(s, big = 0) {
    const K = Object.assign({ brim: 1, looser: .3 }, SOFT_BODIES[s.kind], s.own);
    const [quicker, stops, left, ripples, along, side] = COVERS[s.material];
    /* From life on, what is asked grows faster and faster: the further a part goes, the less any more of it shows. So the steps of
       lively look even. */
    const beyond = max(0, s.lively - 1), live = max(.001, min(1, s.lively) + .4 * beyond + .2 * beyond * beyond);
    const beat = 1 - .055 * num(s.beat);
    /* Held at one side only its far end is free, and that goes further. */
    const tip = own(SIDES, s.hold) || Array.isArray(s.hold) ? 1.45 : 1;
    const slower = big ? clamp((K.like / big) ** .55, .6, 1.5) : 1;
    const hz = clamp(K.hz * quicker ** num(K.worn, 1) * beat * slower / sqrt(s.weight), ...BODY_NUMBERS.hz);
    /* lively is how much it moves by itself, a touch is pushed from outside: that goes as far whatever lively is. Nothing touches what is
       still: lively 0, or what lies under a plate. */
    const reach = s.lively > 0 ? num(s.set.far, SOFT_BODIES[s.kind].far * left * tip) : 0;
    return Object.assign({}, K, {
      hz, side, reach, much: s.lively > 0 ? left * live * tip : 0,
      along: along * max(1, live) ** .55,
      late: K.late * K.hz / hz,          // the same share of a swing for every size
      damp: clamp(K.damp * stops / s.bounce / Math.pow(live, .15), ...BODY_NUMBERS.damp),
      ripple: K.ripple * ripples,
      dent: K.dent * left,
      far: K.far * left * live * tip,
      gain: K.gain * left * live * tip
    }, s.set, s.lively > 0 ? null : { far: 0, gain: 0, reach: 0 });          // still is still, whatever numbers it has of its own
  }
  /* In a picture: how it is built, and how much it moves as drawn by hand, changes its numbers. */
  function builtOn(T, s) {
    const lean = clamp(num(T.lean, builtAs(s.build, 'lean', s.kind))), styled = clamp(num(T.styled));
    T.hz *= (1 + TRAINED[s.kind][0] * lean) * (1 - STYLED.slower * styled);
    T.gain *= (1 - TRAINED[s.kind][1] * lean) * (1 - STYLED.less * styled);
    T.damp *= 1 - STYLED.on * styled;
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
