  /* ---- Springs: what a body does that one picture does not show ----
     Somebody who talks, breathes, looks round and stands on two legs moves the trunk all the time. A figure that is one picture is drawn nearly still, so what hangs on
     that trunk would hang on nothing. This file says how the trunk would go: small ways, as shares of half the width of a part, up is below 0. They are felt by a soft
     part (deform.js) and not drawn. How a part answers is flesh.js alone: nothing here changes how soft or how heavy it is, or how far it may go.

       const life = lifeOf(); const now = life.step(dt, moment); now.talk → [x, y, turn, tilt]; turn in radians, its front towards the right;
       tilt: how much lower the shoulder on the right of the picture is, and higher the other, by the same share: what hangs in pairs hangs on two shoulders, so the two never go as one

     By eye, for a part that is worn tight: a phrase begins with a breath, words that count give a small bounce, now and then the weight goes to the other leg. */
  const LIFE = {
    beat: .36,                                       // seconds: one bounce, there and back; near the time a chest swings in, so little is enough
    talk: { first: .029, next: [.016, .026], every: [.75, 1.35], aside: .3, turn: .018, quiet: .28, tilt: [1.35, .16, .5] },          // how high: the first word after a pause, and one that counts; how long between two; how much of it goes aside and turns; what is a pause; the shoulder that follows: how much of the bounce, how long after, how long
    turn: { aside: .05, turn: .1, tilt: .04, soon: .07 },       // for a head that is turned wholly: the shoulders go along a little
    nod: { down: .07 },
    laugh: { shake: .02, heave: [.07, .06, .055], after: .38, every: .42, aside: .2 },          // a laugh: how far each of its short breaths lifts the shoulders; and the whole trunk that heaves under them, slower, about as a chest swings: how high, when the first comes, how soon the next
    idle: { every: [3.2, 6.5], aside: .05, sinks: .026, turn: .04, tilt: .06, goes: .5 },          // the weight on the other leg, and how the body sinks into it
    breath: .05,                                     // how much lighter a part hangs when the ribs are lifted wholly
    moods: { happy: [-.06, -.035], surprised: [-.065], angry: [.04, .025], sad: [.045], concerned: [.03], relaxed: [.035] },          // a mood that comes: bounces one after the other, or a sigh that sinks
    small: 34, most: 3.2                             // a part whose half width is fewer dots of the screen than `small` is moved by as much more, up to `most` times: so it is seen at the size of a chat
  };
  function lifeOf() {
    let t = 0, r = 0, beats = [], quiet = 9, due = 0, shift = 0, side = 0, from = 0, goneAt = -9, mood = '', head = [0, 0], sleeps = false, laughs = false, stirred = -9;
    const now = { talk: [0, 0, 0, 0], turn: [0, 0, 0, 0], nod: [0, 0, 0, 0], laugh: [0, 0, 0, 0], mood: [0, 0, 0, 0], idle: [0, 0, 0, 0], breath: 0 };
    const rnd = () => { r ^= r << 13; r >>>= 0; r ^= r >>> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; }, between = ([a, b]) => a + (b - a) * rnd();
    const beat = (is, way, wait = 0, long = LIFE.beat) => { beats.push({ is, way, at: t + wait, long }); stirred = max(stirred, t + wait + long); };
    function reset() { t = r = 0; beats = []; quiet = 9; due = shift = side = from = 0; goneAt = stirred = -9; mood = ''; head = [0, 0]; laughs = false; Object.keys(now).forEach((k) => { now[k] = k === 'breath' ? 0 : [0, 0, 0, 0]; }); }
    function step(dt, m) {
      const much = num(m.lives), c = m.ch || {}; if (!much) { if (t) reset(); return now; } if (!(dt > 0)) return now;
      if (!r) { r = (num(m.seed, 1) * 2654435761) >>> 0 || 1; shift = between(LIFE.idle.every) * .6; mood = m.look ? m.look.name : ''; } t += dt;
      const T = LIFE.talk, I = LIFE.idle, voice = num(c.voice); sleeps = !m.talks && num(c.lids) > .95 && (sleeps || quiet > 2);
      if (m.talks && voice > .2) {
        if (quiet > T.quiet || t >= due) { const high = quiet > T.quiet ? T.first : between(T.next), way = rnd() < .5 ? -1 : 1; beat('talk', [way * high * T.aside, -high, way * T.turn * high / T.first, 0]); beat('talk', [0, 0, 0, way * high * T.tilt[0]], T.tilt[1], T.tilt[2]); due = t + between(T.every); }
        quiet = 0; shift = max(shift, t + 1.5);
      } else quiet += dt;
      /* Somebody who sleeps only breathes. */
      if (t >= shift) { shift = t + between(I.every) * (mood === 'happy' ? .6 : 1); if (!sleeps) { from = side; side = side ? 0 : rnd() < .5 ? -1 : 1; goneAt = t; beat('idle', [0, I.sinks, 0], I.goes * .55); stirred = max(stirred, t + I.goes); } }
      const name = m.look ? m.look.name : ''; if (name !== mood) { mood = name; (own(LIFE.moods, name) ? LIFE.moods[name] : []).forEach((y, n) => beat('mood', [0, y * num(m.look.much, 1), 0], n * LIFE.beat * 1.1, y > 0 && n + 1 === LIFE.moods[name].length ? LIFE.beat * 2 : LIFE.beat)); }
      const go = 1 - exp(-dt / LIFE.turn.soon), turn = num(c['head.turn']) + num(c['head.around']), nod = num(c['head.nod']); head = [head[0] + (turn - head[0]) * go, head[1] + (nod - head[1]) * go];
      ['talk', 'laugh', 'mood', 'idle'].forEach((k) => { now[k] = [0, 0, 0, 0]; });
      beats = beats.filter((b) => { const u = (t - b.at) / b.long; if (u > 0 && u < 1) { const k = sin(PI * u) ** 2 * much; b.way.forEach((v, i) => { now[b.is][i] += v * k; }); } return u < 1; });
      const stands = (from + (side - from) * eased((t - goneAt) / I.goes)) * much; now.idle[0] += stands * I.aside; now.idle[2] += stands * I.turn; now.idle[3] += stands * I.tilt;
      now.turn = [head[0] * LIFE.turn.aside * much, 0, head[0] * LIFE.turn.turn * much, head[0] * LIFE.turn.tilt * much]; now.nod = [0, head[1] * LIFE.nod.down * much, 0, 0]; now.breath = num(c.breath) * LIFE.breath;
      if (m.laugh && !laughs) LIFE.laugh.heave.forEach((y, n) => beat('laugh', [(n % 2 ? -1 : 1) * y * LIFE.laugh.aside, -y, 0], LIFE.laugh.after + n * LIFE.laugh.every, LIFE.laugh.every));
      if (!m.laugh && laughs) beats = beats.filter((b) => b.is !== 'laugh' || b.at < t); laughs = !!m.laugh; if (laughs) now.laugh[1] -= num(m.laugh.shake) * LIFE.laugh.shake * much;
      return now;
    }
    return { step, reset, /* Something of it is on its way, or swings out after it. */ get busy() { return t > 0 && t < stirred + .7; } };
  }
  /* All of it for one part, by the shares of its `inputs` (1 as it comes): [x, y, turn, tilt]. */
  const feltOf = (now, shares) => ['talk', 'turn', 'nod', 'laugh', 'mood', 'idle'].reduce((sum, k) => sum.map((v, i) => v + now[k][i] * num(shares[k], 1)), [0, 0, 0, 0]);
  /* How much more a part is moved that is seen small: half its width, and the dots of the screen to one of the picture. */
  const shownMore = (half, dots) => (dots > 0 ? clamp(LIFE.small / (half * dots), 1, LIFE.most) : 1);
