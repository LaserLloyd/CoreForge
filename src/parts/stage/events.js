  /* ---- Springs: events that move the whole figure ----
     A jump, a step, a landing: a path for the figure, in heights of its head, x to the right and y down. The figure is drawn there and its springs hang on
     the same numbers, so nothing swings without a cause that is seen. It knows neither pictures nor springs:

       const go = eventsOf(); go.start('jump', 1); const [x, y] = go.step(dt);

     Points: [ms, x, y]. Between two points it goes as a thrown thing does when `free` is there (even pull downwards), else it starts and stops softly. */
  const EVENTS = {
    jump: [[0, 0, 0], [170, 0, .035], [430, 0, -.13, 'up'], [660, 0, .03, 'down'], [860, 0, 0]],                  // down to gather, up, back, and the knees give
    hop: [[0, 0, 0], [110, 0, .015], [260, 0, -.05, 'up'], [400, 0, .012, 'down'], [540, 0, 0]],
    bob: [[0, 0, 0], [190, 0, .085], [400, 0, 0, 'up'], [610, 0, .05, 'down'], [860, 0, 0]],                      // a hop of somebody whose feet are out of the picture: only down and back, so nothing that was never drawn comes into view
    land: [[0, 0, -.13], [230, 0, .045, 'down'], [520, 0, 0]],
    startle: [[0, 0, 0], [90, .012, -.045], [420, .01, -.03], [900, 0, 0]],
    step: [[0, 0, 0], [180, .03, -.022], [380, .06, .012], [560, .06, 0], [1100, 0, 0]],
    sway: [[0, 0, 0], [450, -.06, .008], [1150, .06, .008], [1700, 0, 0]],
    lean: [[0, 0, 0], [420, 0, .04], [1300, 0, .04], [1800, 0, 0]],
    hit: [[0, 0, 0], [60, .07, .01], [420, 0, 0]]
  };
  /* What a hand does to a soft part (bodies.js), in milliseconds: `hits` are blows, `holds` a hand that comes, stays and lets go. size: a share of half the
     part's width. deep: how much of it goes into the picture, beside the direction the app gives. nudge: how much of a `hit` the whole figure gets. */
  const TOUCHES = {
    slap: { hits: [[0, 1]], size: .55, deep: .5, hard: 1, nudge: .3 },
    pat: { hits: [[0, 1], [240, .8]], size: .5, deep: .8, hard: .35, nudge: .06 },
    poke: { holds: [[0, 0], [70, 1], [150, 1]], size: .24, deep: 1, far: .8, along: .3, nudge: .05 },
    squeeze: { holds: [[0, 0], [220, 1], [640, 1]], size: .42, deep: .25, far: .8, along: 1, pinch: .5, nudge: 0 }          // from two sides towards the middle, along the direction given
  };
  /* touchesOf({ hit, press, nudge }): plays them. start(name, { at, to, hard, size }) gives the parts it landed on. It goes by the steps it is given, never by a clock. */
  function touchesOf({ hit, press, nudge }) {
    let running = [];
    const level = (path, ms) => { let i = 1; while (i < path.length - 1 && path[i][0] < ms) i++; const a = path[i - 1], b = path[i]; return a[1] + (b[1] - a[1]) * smooth(clamp((ms - a[0]) / (b[0] - a[0]))); };
    return {
      get busy() { return running.length > 0; }, reset() { running.forEach((r) => r.hands.forEach((k) => k[0].free())); running = []; },
      start(name, o = {}) {
        const T = own(TOUCHES, name) && TOUCHES[name], at = Array.isArray(o.at) && o.at; if (!T || !at) return []; const way = Array.isArray(o.to) ? o.to.map((n) => num(n)) : [0, 0], long = Math.hypot(way[0], way[1]) || 1, x = way[0] / long, y = num(way[1]) / long, hard = num(o.hard, 1), size = num(o.size) || undefined;
        const r = { ms: 0, hands: [], left: [], end: 0 }; let on = [];
        if (T.hits) { const blow = (much) => hit({ at, to: [x, y, num(way[2], -T.deep)], size, share: T.size, hard: T.hard * hard * much }); on = blow(T.hits[0][1]); r.left = T.hits.slice(1).map(([ms, much]) => [ms, () => blow(much)]); r.end = T.hits[T.hits.length - 1][0]; }
        if (T.holds) { const [ax, ay] = x || y ? [x, y] : T.pinch ? [1, 0] : [0, 0]; (T.pinch ? [-1, 1] : [1]).forEach((side) => { const hand = press({ at, size, share: T.size, most: true, beside: T.pinch ? [ax * side * T.pinch, ay * side * T.pinch] : [0, 0] }), k = T.far * hard * (T.pinch ? -side : 1); on = hand.on; r.hands.push([hand, [ax * k * T.along, ay * k * T.along, num(way[2], -T.deep) * T.far * hard]]); }); r.path = T.holds; r.end = T.holds[T.holds.length - 1][0]; }
        if (!on.length) { r.hands.forEach((k) => k[0].free()); return on; } if (T.nudge && nudge && (x || y)) nudge([x, y], num(o.nudge, T.nudge) * hard); running.push(r); return on;
      },
      step(dt) { running = running.filter((r) => { r.ms += max(0, num(dt)) * 1000; r.left = r.left.filter(([ms, go]) => { if (ms > r.ms) return true; go(); return false; }); if (r.ms >= r.end && !r.left.length) { r.hands.forEach((k) => k[0].free()); return false; } r.hands.forEach(([hand, to]) => { const k = level(r.path, r.ms); hand.to(to.map((n) => n * k)); }); return true; }); }
    };
  }
  /* The way the whole figure gives when it is struck: the event `hit`, in the direction of the blow; up and down only a little. */
  const nudgeOf = ([x, y], much) => [[0, 0, 0], [60, .07 * x * much, .025 * y * much], [420, 0, 0]];
  function eventsOf(set = EVENTS) {
    let running = [];
    const along = (path, ms) => { let i = 1; while (i < path.length - 1 && path[i][0] < ms) i++; const a = path[i - 1], b = path[i], u = clamp((ms - a[0]) / (b[0] - a[0])), k = b[3] === 'up' ? 1 - (1 - u) * (1 - u) : b[3] === 'down' ? u * u : smooth(u); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
    return {
      get busy() { return running.length > 0; }, reset() { running = []; },
      start(name, much = 1) { const path = typeof name === 'string' ? own(set, name) && set[name] : name; if (path) running.push({ path, much, ms: 0 }); return !!path; },
      step(dt) { let x = 0, y = 0; running.forEach((r) => { r.ms += max(0, num(dt)) * 1000; const [a, b] = along(r.path, r.ms); x += a * r.much; y += b * r.much; }); running = running.filter((r) => r.ms < r.path[r.path.length - 1][0]); return [x, y]; }
    };
  }
