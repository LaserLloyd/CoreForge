  /* ---- Springs: kinds, materials, and how a file names them ----
     gain: how much of the movement it feels, sideways and up and down. far: the most it moves, as a share of its own length. hang: 1 stays upright in the
     world when the head tilts. breath: how far a breath lifts it, as a share of its length. heavy: see spring.js. Every kind settles within about a second:
     longer looks like jelly. All these numbers are chosen by eye.
     core: how much of a region goes along wholly. feels: what it takes less or more of than others. A chest is slower here than a real one, which swings about four times a second: in a drawing that reads as a tremble. */
  const SPRINGS = {
    hair: { hz: 1.6, damp: .38, gain: [.9, .4], far: .1, hang: .5, breath: 0, heavy: 0, on: 'head' },              // a wave or a lock, held along its upper side
    pigtail: { hz: 1.2, damp: .42, gain: [1.1, .4], far: .2, hang: .7, breath: 0, heavy: 0, on: 'head' },          // long and heavy at the end: slow, the tip last
    ear: { hz: 4.2, damp: .22, gain: [1, 1.3], far: .2, hang: 0, breath: 0, heavy: 0, on: 'head' },                  // stands by itself: stiff, a short tremble
    lock: { hz: 1.5, damp: .38, gain: [1, .5], far: .17, hang: .6, breath: 0, heavy: 0, on: 'head' },                // long loose hair, cut out as a piece: the end last
    tail: { hz: 1.3, damp: .4, gain: [1, .5], far: .22, hang: .3, breath: 0, heavy: 0, on: 'body' },
    scarf: { hz: 1.4, damp: .55, gain: [.9, .4], far: .14, hang: .6, breath: .003, heavy: 0, on: 'body' },         // cloth: the air stops it soon
    tie: { hz: 1.5, damp: .45, gain: [1, .3], far: .14, hang: .9, breath: .003, heavy: 0, on: 'body' },
    hood: { hz: 1.8, damp: .6, gain: [.5, .5], far: .05, hang: 0, breath: .004, heavy: .1, on: 'body' },
    hem: { hz: 1.3, damp: .5, gain: [1, .5], far: .12, hang: .6, breath: 0, heavy: .1, on: 'body' },
    earring: { hz: 2.2, damp: .22, gain: [1.4, .6], far: .3, hang: 1, breath: 0, heavy: 0, on: 'head' },           // a small pendulum: the longest swing
    chest: { hz: 2, damp: .36, gain: [.2, .42], far: .035, hang: 0, breath: .006, heavy: .3, on: 'body', core: .5, feels: { laugh: .4 } },   // one broad mass: little travel, the settling shows the weight
    soft: { hz: 1.9, damp: .4, gain: [.7, .9], far: .06, hang: 0, breath: .004, heavy: .2, on: 'body' }            // a belly, a cheek, a cushion
  };
  /* What is worn over it: quicker or slower, how soon the cloth stops it, how much is left of the movement, and how far around it the cloth goes along. */
  const MATERIALS = { free: [1, 1, 1, 0], shirt: [1.05, 1.35, .7, .3], jacket: [1.2, 2, .22, .2], loose: [.85, 1.2, .8, .45] };
  /* From a file: a kind by its name, or { kind, material, lively, weight, bounce, inputs, on }. All but the kind may be missing; 1 is as it comes. */
  function cleanSpring(raw) {
    const s = typeof raw === 'string' ? { kind: raw } : raw; if (!plain(s) || !own(SPRINGS, s.kind)) return null; const inputs = Object.assign({}, SPRINGS[s.kind].feels); if (plain(s.inputs)) Object.keys(s.inputs).slice(0, 12).forEach((k) => { inputs[k] = clamp(num(s.inputs[k], 1), -5, 5); });
    return { kind: s.kind, material: own(MATERIALS, s.material) ? s.material : 'free', lively: clamp(num(s.lively, 1), 0, 4), weight: clamp(num(s.weight, 1), .1, 10), bounce: clamp(num(s.bounce, 1), .1, 4), inputs, on: s.on === 'head' || s.on === 'body' ? s.on : '' };
  }
  /* The numbers a part swings with. long: its length in the units of the picture. */
  function tuned(s, long, beat = 0) { const K = SPRINGS[s.kind], [quick, stops, much, along] = MATERIALS[s.material], most = long * K.far * s.lively * much * (1 + .06 * beat); return { hz: K.hz * quick * (1 - .07 * beat) / sqrt(s.weight), damp: clamp(K.damp * stops / s.bounce, .05, 1.5), heavy: K.heavy, over: max(1, most), most, gain: K.gain.map((g) => g * much * (1 + .06 * beat)), hang: K.hang, breath: K.breath * long, along, on: s.on || K.on }; }
