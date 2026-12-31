  /* ---- How a picture of someone moves in time ----
     Every number that decides the timing of a picture that is bent, in one place. Seconds, unless it says otherwise.
     Taken from measurements and from people who animate speech: lead, shut and the few shapes from JALI (Edwards and others, 2016) and from a study
     of live 2D lip sync (Aneja and Li, 2019); blinks from Kwon and others (2013) and Bentivoglio and others (1997); brows from a 2023 study of
     stress. The head, the shoulders and the drift are judged by eye. A drawn character
     keeps the snappier numbers in FEEL. The rule behind them: few movements, each with a beginning, a middle and an end, and rest between. */
  const PACE = {
    speech: {
      lead: .12,              // the mouth starts for a sound this long before it is heard
      apart: .16,            // two mouth movements are at least this far apart (six a second); weaker ones in between are left out
      lips: .11, jaw: .17,   // how long lips and jaw take for nine tenths of a movement: light lips, a heavy jaw
      small: .8, stress: .5,        // how far a mouth opens for a vowel that hardly counts, and how much more for one that does
      relax: .45, fall: .12, dip: .5,            // what is left of an opening when nothing new comes, how soon, and how far the mouth gives way between two sounds
      quiet: .6, loud: .5,   // the share of it a low voice gets, and what a full voice adds
      pause: .16, wait: .22, end: .24   // a silence that ends a phrase; how long the mouth then stays a little open, and takes to close
    },
    shut: { hold: [.06, .09], close: .115, open: .11, near: .2, press: .7 },     // p b m: lips really shut, the way there and back (two that are nearer than near take a little less, so that the mouth opens between them), how hard they press
    strip: { each: .0115, top: .0105, drift: 1.2, swell: .34, quick: .07, slow: .26, after: .015, least: .083, reach: 1, clear: 1, mix: [.4, .49], still: .066 },       // pictures between: the time from one to the next, and at the very fastest (a drawn mouth is four further: 0.042 s); how far a held sound breathes, and how long a breath is; the shortest and the longest walk (it takes the time there is), how late after its sound a mouth arrives, the least time for one, and how much of the way a size of 1 goes (clear: when the last pictures are of clear speech); mix: from which part of a step to the next picture both are seen, for the mouth and for a mood: less than the whole step, so that teeth are not long seen through a lip; still: the least time for a drawing where there are no pictures between
    talk: { in: .16, out: .45 },                                       // how soon a mood gives the mouth and the chin to the words, and takes them back after them
    takes: { change: .14, stay: .22, from: .4, until: .16, wide: [1.35, 1.9] },           // pictures of the mouth: a change-over, the least time for one, the share that brings it and the one that ends it, and how much wider than drawn it may be pulled before it goes
    accent: { apart: .95, down: .23, up: .42, nod: [.45, .9], brows: .7, before: .22, rise: .18, high: .14, fall: .22, lift: .95 },      // a stressed word: a dip of the head, and for some of them the brows, which begin before it
    phrase: { turn: .7, before: .28, settle: .16, blink: .65 },        // the head takes a new place before a phrase (how often), sinks a little at its end, and often blinks there
    head: { move: [.5, .85], after: .16, talk: { turn: .22, tilt: .5, nod: .6 }, back: .42 },       // a movement; the eyes go this long before it; how much of a pose is left while talking (a tilt of one or two degrees, hardly a turn); how much the eyes stay on you
    still: { more: 1.35 },                                             // how much more head and brows do for a face whose mouth stays shut
    looks: { alive: .55, breath: .46, go: .28, change: .16, linger: .7, whole: 1.1, laugh: .045, eyes: .13, words: .4, calm: .5, ease: 1.4, wake: [.7, .9] },                        // how much and how fast a delighted mouth laughs along while it is whole; a mood on its way, its picture fading in, and how long a face keeps it after the mood is over: two laughs are one; how long a glad face is whole before it calms down, how fast the mouth and the eyes follow a laugh, and how narrow the eyes are, as a share of the quiet laugh, while it speaks and when it has calmed down, and how slowly they open for that; between the two numbers of wake a blink grows less until there is none
    laugh: { low: .22, in: .3, bounces: 5, first: .22, slower: 1.12, fade: .84, out: .4, nod: .34, shake: 1.2, body: .008 },   // how far the jaw stays open between two breaths, the way in, how many breaths, the first one, how much longer and smaller each next one is, the way out, how much the head does and how much the chest heaves; body: how far shoulders, collar and scarf jump with each breath, in heights of the head
    clips: { laugh: 2.4, celebrate: 1.1 },                             // movements that a person makes larger than a drawing
    body: { late: .3, share: .5, side: .33, rise: .8 },                // the shoulders follow the head: how much later, how much of its turn leans, and goes sideways, and how much of a nod
    around: { go: .55, back: .26, now: .14, every: [2.4, 6], hold: [1.1, 2.6], far: [.45, 1], lead: .14, think: .6 },      // a head drawn from several sides: a turn, the way back before it speaks, and when the voice is already there, how often it looks to a side and for how long, how far, how much earlier the eyes go, and how far it looks away to think
    over: .35,                                                         // when something else begins to move the head it goes over to that in this time, never at once
    eyes: { every: [1, 3], away: .65, far: [.55, 1], high: .3 },     // glances: how long the eyes hold a place, how often the next one is beside you, how far that is (1 is a quarter of an eye) and how much of it up or down
    life: { size: .13, slow: 3.6, quick: 1.3, lull: 7, least: .65 },               // what moves in someone who holds still: no wave; it lulls, but never to a dead stop
    blink: { shut: .08, stay: .04, open: .16, every: { talking: [1.2, 3.4], other: [2, 5.6] }, least: 1.5 }           // about 26 a minute while talking, 17 at rest; one that ends a phrase only when the last is least ago
  };
  /* Slow at both ends. */
  const eased = (k) => { const v = clamp(k); return v * v * v * (v * (6 * v - 15) + 10); };
  /* A wandering number from -1 to 1 that never repeats: a new goal every `span` seconds, gone to smoothly. */
  const wander = (t, span, seed) => { const at = (n) => { const v = sin(n * 127.1 + seed * 311.7) * 43758.5453; return (v - floor(v)) * 2 - 1; }, k = t / span, n = floor(k); return at(n) + (at(n + 1) - at(n)) * eased(k - n); };
