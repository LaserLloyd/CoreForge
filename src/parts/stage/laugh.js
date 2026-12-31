  /* ---- A laugh ----
     A laugh is a row of short breaths: quick at first, then slower and smaller, and the shoulders shake with each. laughAt(t) says, t seconds
     after it began, how far the face is open (0 the quiet laugh, 1 the whole one; between two breaths the jaw rises, but does not close) and how the body shakes (-1 to 1); null when it is over. */
  function laughAt(t) {
    const L = PACE.laugh; if (t < L.in) return { open: eased(t / L.in), shake: .6 * sin(PI * t / L.in), size: eased(t / L.in), first: true };
    let at = t - L.in, long = L.first, size = 1; for (let i = 0; i < L.bounces; i++) { if (at < long) return { open: 1 - (1 - L.low) * size * (.5 - .5 * cos(2 * PI * at / long)), shake: size * sin(2 * PI * at / long), size }; at -= long; long *= L.slower; size *= L.fade; }
    return at < L.out ? { open: 1 - eased(at / L.out), shake: 0, size: size * (1 - at / L.out) } : null;
  }

  /* A mood as a sheet of frames: rest, the quiet laugh, the whole one, and what lies between. Mouth and eyes each have their place on that line and move
     on it like things with weight. The first picture after the quiet laugh is passed over when there are more: in it the teeth come through a lip that is
     still shut. The mouth starts from rest and only when the words have let go of it, so a shut mouth is never seen through an open
     one; the eyes go with it as far as the quiet laugh and stay narrow there, and while it speaks they smile a little.
     A laugh takes the pictures from rest to the whole one evenly; one that begins in a laughing face goes on from there. step(dt, { much, laugh, words, free }) → [frame of the mouth, its neighbour, how far towards it, how far from rest, and the same four for the eyes]. */
  function moodOf(strip, name) {
    const graph = graphOf(strip), past = (way) => way.slice(way.length > 4 ? 2 : 1), last = own(strip.keys, name) ? name : Object.keys(strip.keys).find((k) => k !== 'rest' && k !== 'laugh'), some = graph.key('laugh'), line = some < 0 ? graph.way(graph.key('rest'), graph.key(last)) : graph.way(graph.key('rest'), some).concat(past(graph.way(some, graph.key(last)))), end = line.length - 1, half = some < 0 ? Math.ceil(end / 2) : line.indexOf(some), top = some < 0 ? end : half; let glad = 0; const mouth = { x: 0, v: 0 }, eyes = { x: 0, v: 0 };
    const go = (s, to, dt, w) => { if (!(dt > 0)) { s.x = to; s.v = 0; } for (let t = dt; t > 1e-6; t -= 1 / 240) { const h = min(t, 1 / 240); s.v += (w * w * (to - s.x) - 2 * w * s.v) * h; s.x = clamp(s.x + s.v * h, 0, end); } const i = min(floor(s.x), end - 1); const u = s.x - i; return [line[i], line[i + 1], graph.cut(line[i], line[i + 1]) ? round(u) : u, s.x]; };          // what follows in one step is never seen through what came before
    return {
      cuts: graph.pace > 2,
      get narrow() { return some < 0 ? 0 : eyes.x / half; },
      step(dt, { much, laugh, words, free, lids = 0 }) {
        const L = PACE.looks, w = 3.9 / (laugh ? L.laugh : L.go), on = clamp(much); glad = on > 0 && !words ? glad + max(0, dt) : 0; const whole = glad < L.whole || !(dt > 0);
        const m = go(mouth, words || !free ? 0 : laugh ? (laugh.first && some >= 0 ? max(end * laugh.size, min(mouth.x, half + (end - half) * PACE.laugh.low)) : half + (end - half) * laugh.open) : (!whole ? half : some < 0 ? end : half + (end - half) * (1 - L.alive * (.5 - .5 * cos(2 * PI * glad / L.breath)))) * on, dt, w);
        const to = graph.pace > 2 && !words && on && mouth.x > .5 ? top : words ? round(top * L.words * on) : max(min(mouth.x, laugh || whole ? top : round(top * L.calm)), round(top * L.words * on)); /* Under a shut lid the eyes are changed at once, so that a blink opens into the laugh and not to a wide eye. */
        const glad1 = on > 0 && !words && free; if (glad1 && lids > .6) { eyes.x = top; eyes.v = 0; } return m.concat(go(eyes, glad1 && lids > .6 ? top : to, dt, on && !laugh && to < eyes.x ? 3.9 / L.ease : 3.9 / (graph.pace > 2 ? L.laugh : max(L.eyes, laugh ? L.laugh : L.go))));
      },
      reset() { mouth.x = mouth.v = eyes.x = eyes.v = glad = 0; }
    };
  }
