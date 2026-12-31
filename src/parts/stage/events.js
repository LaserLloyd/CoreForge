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
  function eventsOf(set = EVENTS) {
    let running = [];
    const along = (path, ms) => { let i = 1; while (i < path.length - 1 && path[i][0] < ms) i++; const a = path[i - 1], b = path[i], u = clamp((ms - a[0]) / (b[0] - a[0])), k = b[3] === 'up' ? 1 - (1 - u) * (1 - u) : b[3] === 'down' ? u * u : smooth(u); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
    return {
      get busy() { return running.length > 0; }, reset() { running = []; },
      start(name, much = 1) { const path = typeof name === 'string' ? own(set, name) && set[name] : name; if (path) running.push({ path, much, ms: 0 }); return !!path; },
      step(dt) { let x = 0, y = 0; running.forEach((r) => { r.ms += max(0, num(dt)) * 1000; const [a, b] = along(r.path, r.ms); x += a * r.much; y += b * r.much; }); running = running.filter((r) => r.ms < r.path[r.path.length - 1][0]); return [x, y]; }
    };
  }
