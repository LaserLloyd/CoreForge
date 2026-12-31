  /* ---- A head that is drawn from several sides ----
     The strip `turn`: the whole head as frames, from one side over the front to the other. It stands somewhere on that line and moves on it like a head:
     soon under way, slow to arrive. Lids, mouth, moods and the parts that move by themselves belong to the front, so they are seen there only.
     step(dt, side, quick) → the frame to show, or -1 at the front. side: -1 all the way to the left of the picture, 1 to the right. */
  function aroundOf(strip) {
    const graph = graphOf(strip), front = graph.key('front'), ends = Object.keys(strip.keys).filter((k) => k !== 'front'), reach = (s) => { const mine = ends.filter((k) => k.startsWith(s)); return mine.map((k) => graph.way(front, strip.keys[k])).sort((a, b) => b.length - a.length)[0] || [front]; }, left = reach('left'), right = reach('right'); let x = 0, v = 0;
    const at = (s) => (s < 0 ? s * (left.length - 1) : s * (right.length - 1));
    return {
      step(dt, side, quick) {
        const to = at(clamp(side, -1, 1)), w = 3.9 / (quick ? PACE.around.back : PACE.around.go); if (!(dt > 0)) { x = to; v = 0; }
        for (let t = dt; t > 1e-6; t -= 1 / 240) { const h = min(t, 1 / 240); v += (w * w * (to - x) - 2 * w * v) * h; x += v * h; } if (abs(to - x) < .02 && abs(v) < .2) { x = to; v = 0; }
        const n = round(x); return n === 0 ? -1 : n < 0 ? left[min(-n, left.length - 1)] : right[min(n, right.length - 1)];
      },
      get away() { return abs(x) / max(1, x < 0 ? left.length - 1 : right.length - 1); }, reset() { x = v = 0; }
    };
  }
