  /* ---- Pieces of a picture that move by themselves ---- */

  /* A bone: a piece of the picture that turns about the place where it is attached, softer towards there: an ear, a tail, a lock of
     hair, a hand. Each way of moving gives its turn in radians and how much longer it gets, from what is going on:
     c the channels, t the time, up which way is up, s a small memory of its own, dt. */
  const WAYS = {
    sways(c, t, up, s, dt) { const pull = c('head.turn') * .22 + c('head.tilt') * .25 + c('body.lean') * .2; s.v = num(s.v) + ((pull - num(s.x)) * 90 - num(s.v) * 5) * dt; s.x = num(s.x) + s.v * dt; return [(s.x - pull) * 1.5 + .045 * sin(t * 1.4 + s.n * 2), 0]; },
    twitches(c, t, up, s) { if (!(s.due >= 0)) s.due = t + 1 + s.n * 1.3; const k = (t - s.due) / .4; if (k > 1) s.due = t + 2.5 + 5 * abs(sin(t * 7.3 + s.n * 3)); return [k > 0 && k < 1 ? .2 * sin(PI * 2 * k) * (1 - k * .4) : 0, 0]; },
    bounces: (c, t, up, s) => [up * .16 * c('voice') + .02 * sin(t * 1.1 + s.n), .07 * c('voice')],
    wags(c, t, up, s, dt) { const glad = clamp(c('brows.lift') * 1.6 + c('voice')); s.x = num(s.x) + (glad - num(s.x)) * min(1, dt * 3); s.p = num(s.p) + dt * (3 + 11 * s.x); return [(.06 + .2 * s.x) * sin(s.p), 0]; },
    feels: (c, t, up) => { const mood = clamp(c('brows.lift') * .9 + min(0, c('brows.tilt')) * 1.5, -1, 1); return [up * .32 * mood, .1 * mood]; },
    waves: (c) => [.27 * c('wave'), 0],
    /* A long thing that hangs from the head, a pigtail or a scarf's end: the top goes along, the middle comes later and the tip last, each swings out, and
       a tilt leaves it hanging down. The third number is how much further the tip has turned than the middle. */
    hangs(c, t, up, s, dt, b) { const pull = (c('head.turn') * .3 + c('head.tilt') * .55 + c('body.lean') * .15) * b.reach; [['x', 'v', pull, 62, 5.2], ['y', 'w', num(s.x), 34, 3.6]].forEach(([x, v, to, k, damp]) => { s[v] = num(s[v]) + ((to - num(s[x])) * k - num(s[v]) * damp) * dt; s[x] = num(s[x]) + s[v] * dt; }); return [(s.x - pull) + .008 * sin(t * .9 + s.n * 2), 0, (s.y - s.x) * 1.4 + .014 * sin(t * .9 - 1.1 + s.n * 2)]; },
    /* An animal's ear: up with a glad face, back with a sad or an angry one, and now and then a quick twitch of one of them. */
    perks(c, t, up, s, dt) {
      const mood = clamp(c('brows.lift') * .9 + min(0, c('brows.tilt')) * 1.5 + c('voice') * .12, -1, 1); s.x = num(s.x) + (mood - num(s.x)) * min(1, dt * 9); if (!(s.due >= 0)) s.due = t + 1.2 + s.n * 1.7; const k = (t - s.due) / .34; if (k > 1) s.due = t + 2.2 + 5 * abs(sin(t * 7.3 + s.n * 3));
      return [up * .22 * s.x - (k > 0 && k < 1 ? up * .17 * sin(PI * 2.5 * k) * (1 - k) ** 1.2 * 1.6 : 0), .07 * s.x];
    },
    stays: () => [0, 0]
  };
  const BONES = 12;
