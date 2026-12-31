  /* ---- A laugh ----
     A laugh is a row of short breaths: quick at first, then slower and smaller, and the shoulders shake with each. laughAt(t) says, t seconds
     after it began, how far the face is open (0 the quiet laugh, 1 the whole one) and how the body shakes (-1 to 1); null when it is over. */
  function laughAt(t) {
    const L = PACE.laugh; if (t < L.in) return { open: eased(t / L.in), shake: .6 * sin(PI * t / L.in), size: 1 };
    let at = t - L.in, long = L.first, size = 1; for (let i = 0; i < L.bounces; i++) { if (at < long) return { open: 1 - size * (.5 - .5 * cos(2 * PI * at / long)), shake: size * sin(2 * PI * at / long), size }; at -= long; long *= L.slower; size *= L.fade; }
    return at < L.out ? { open: 1 - eased(at / L.out), shake: 0, size: size * (1 - at / L.out) } : null;
  }

  /* A mood as a sheet of frames: rest, the quiet laugh, the whole one, and what lies between. The face is somewhere on that line and moves on it like a
     thing with weight. step(dt, much, laugh, words) → [frame, its neighbour, how far towards it, how far from rest, the frame the eyes keep].
     Eyes that laugh stay narrow: past the quiet laugh only the mouth goes on. */
  function moodOf(strip) {
    const graph = graphOf(strip), last = Object.keys(strip.keys).find((k) => k !== 'rest' && k !== 'laugh'), some = graph.key('laugh'), line = some < 0 ? graph.way(graph.key('rest'), graph.key(last)) : graph.way(graph.key('rest'), some).concat(graph.way(some, graph.key(last)).slice(1)), end = line.length - 1, half = some < 0 ? Math.ceil(end / 2) : line.indexOf(some); let x = 0, v = 0, glad = 0;
    return {
      step(dt, much, laugh, words) {
        const L = PACE.looks; glad = much > 0 && !words ? glad + max(0, dt) : 0; const to = laugh ? half + (end - half) * laugh.open : much > 0 ? (!words && (glad < L.whole || !(dt > 0)) ? end : half * (words ? L.words : 1)) * clamp(much) : 0;          // while it speaks the eyes smile, no more
        if (!(dt > 0)) { x = to; v = 0; } for (let t = dt; t > 1e-6; t -= 1 / 240) { const h = min(t, 1 / 240), w = 3.9 / (laugh ? L.laugh : L.go); v += (w * w * (to - x) - 2 * w * v) * h; x = clamp(x + v * h, 0, end); }
        const i = min(floor(x), end - 1); return [line[i], line[i + 1], x - i, x, x > half ? line[half] : -1];
      },
      reset() { x = v = glad = 0; }
    };
  }
