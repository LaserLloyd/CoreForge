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
  /* ---- Kinds that are a soft body of their own (bodies.js) ----
     hz, damp, ripple, firm, sag: see flesh.js. far: the most it moves, and thick: how thick it is, both as a share of half its width. gain: how much of the
     way it is carried it feels. depth: how much is seen of what comes forward or is pressed in. hold: where it is attached, when the file does not say. */
  const SOFT_BODIES = {
    bust: { hz: 1.75, damp: .24, ripple: .5, firm: .8, far: .16, thick: .9, sag: .45, gain: .95, depth: 1, on: 'body', hold: 'behind', feels: { laugh: .5 } },           // broad and heavy: slow, one clear swing back and a faint one
    buttocks: { hz: 2.2, damp: .19, ripple: .6, firm: 1, far: .14, thick: .8, sag: .35, gain: 1.2, depth: 1, on: 'body', hold: 'behind', feels: { laugh: .3 } },           // fuller and firmer, waves run across it
    belly: { hz: 1.9, damp: .24, ripple: .7, firm: 1, far: .13, thick: .6, sag: .4, gain: .95, depth: 1, on: 'body', hold: 'behind', feels: {} },                         // much of it hangs together: rolls
    thigh: { hz: 2.7, damp: .25, ripple: .7, firm: 1.2, far: .1, thick: .7, sag: .25, gain: 1, depth: .8, on: 'body', hold: 'behind', feels: { laugh: .2 } },             // muscle below: short and quick
    cheek: { hz: 3.2, damp: .34, ripple: .6, firm: 1, far: .1, thick: .6, sag: .2, gain: .65, depth: .8, on: 'head', hold: 'behind', feels: {} },                         // of a face
    flesh: { hz: 2.1, damp: .27, ripple: .6, firm: 1, far: .13, thick: .7, sag: .35, gain: .9, depth: 1, on: 'body', hold: 'behind', feels: {} }                          // anything else that is round and full
  };
  /* What lies over it: quicker, sooner still, how much is left of the movement, how much of its own ripple shows, and how wide a ring around it is taken along. */
  const COVERS = { bare: [1, 1, 1, 1, .18], tight: [1.1, 1.12, .85, .85, .3], loose: [.88, 1.45, .85, .55, .5], stiff: [1.7, 2, .18, .3, .25] };
  const COVERED = { free: 'bare', shirt: 'tight', jacket: 'stiff' }, LEVELS = { subtle: .5, natural: 1, lively: 1.7 }, BODY_NUMBERS = { hz: [.2, 12], damp: [.01, 3], ripple: [0, .98], firm: [0, 8], far: [.001, 2], thick: [.02, 4], sag: [0, 3], gain: [0, 10], depth: [0, 10], along: [0, 2] };
  /* From a file: { kind, material, lively: 'subtle' to 'lively' or a number, weight, bounce, inputs, on }, and every number of the kind by its own name,
     which then counts as it is. The bounds are where the sums stay sound. on: 'head', 'body', or a name the host carries by itself. */
  function cleanBody(s) {
    const K = SOFT_BODIES[s.kind], inputs = Object.assign({}, K.feels), set = {}; if (plain(s.inputs)) Object.keys(s.inputs).slice(0, 12).forEach((k) => { inputs[k] = clamp(num(s.inputs[k], 1), -5, 5); }); Object.keys(BODY_NUMBERS).forEach((k) => { if (num(s[k], NaN) === s[k]) set[k] = clamp(s[k], ...BODY_NUMBERS[k]); }); const cover = own(COVERED, s.material) ? COVERED[s.material] : s.material;
    return { kind: s.kind, body: true, material: own(COVERS, cover) ? cover : 'bare', lively: own(LEVELS, s.lively) ? LEVELS[s.lively] : clamp(num(s.lively, 1), 0, 4), weight: clamp(num(s.weight, 1), .1, 10), bounce: clamp(num(s.bounce, 1), .1, 4), inputs, on: typeof s.on === 'string' ? s.on.slice(0, 40) : '', set };
  }
  function tunedBody(s) {
    const K = SOFT_BODIES[s.kind], [quick, stops, much, runs, along] = COVERS[s.material], beat = 1 - .07 * num(s.beat), live = max(.001, s.lively);
    return Object.assign({}, K, { hz: clamp(K.hz * quick * beat / sqrt(s.weight), ...BODY_NUMBERS.hz), damp: clamp(K.damp * stops / s.bounce / Math.pow(live, .3), ...BODY_NUMBERS.damp), ripple: K.ripple * runs, far: K.far * much * live, gain: K.gain * much * live, along }, s.set);
  }
  /* The numbers a part swings with. long: its length in the units of the picture. */
  function tuned(s, long, beat = 0) { const K = SPRINGS[s.kind], [quick, stops, much, along] = MATERIALS[s.material], most = long * K.far * s.lively * much * (1 + .06 * beat); return { hz: K.hz * quick * (1 - .07 * beat) / sqrt(s.weight), damp: clamp(K.damp * stops / s.bounce, .05, 1.5), heavy: K.heavy, over: max(1, most), most, gain: K.gain.map((g) => g * much * (1 + .06 * beat)), hang: K.hang, breath: K.breath * long, along, on: s.on || K.on }; }
