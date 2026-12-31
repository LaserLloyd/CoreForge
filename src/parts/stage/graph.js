  /* ---- Strips as a graph ----
     A strip is a sheet of frames (docs/BETWEEN.md): some are key shapes, the others lie on the ways between them. Every frame is a place, frames
     that follow each other on a way are neighbours, and so are frames of different ways that look alike. So from any shape to any other there
     is a shortest way of pictures that exist, and a vowel goes to a vowel without shutting. Sums only, no pictures. */

  /* What a sound needs: the shapes it can take, the best first, and how much of the way there it goes. */
  const STEPS = {
    PP: [['shut'], 0], sil: [['shut'], 0], closed: [['shut'], 0], smile: [['shut'], 0], frown: [['shut'], 0],
    aa: [['open', 'wide', 'ajar'], 1], E: [['wide', 'open', 'ajar'], .92], I: [['wide', 'open', 'teeth', 'ajar'], .8], O: [['round', 'soft', 'ajar'], .9], U: [['round', 'soft', 'ajar'], .95], RR: [['soft', 'round', 'ajar'], .8], CH: [['soft', 'round', 'teeth'], .9],
    FF: [['teeth', 'ajar', 'wide'], .6], SS: [['teeth', 'ajar', 'wide'], .8], TH: [['ajar', 'teeth', 'open'], .8], DD: [['ajar', 'open', 'wide'], .8], nn: [['ajar', 'open', 'wide'], .8], kk: [['ajar', 'open', 'wide'], .8]
  };
  Object.assign(STEPS, { small: [['ajar', 'open', 'wide'], 1], open: [['open', 'wide', 'ajar'], 1], wide: [['wide', 'open', 'ajar'], 1], round: [['round', 'soft', 'ajar'], 1], teeth: [['teeth', 'wide', 'ajar'], 1], ih: STEPS.I, ee: STEPS.I, oh: STEPS.O, ou: STEPS.U });

  /* graphOf(strip) → { way(a, b), place(sound, share), key(name), cut(a, b), reach }: way gives the frames from a to b, both included. */
  function graphOf({ count, keys, ways, links }) {
    const near = Array.from({ length: count }, () => new Set()), known = new Map(), join = (a, b) => { near[a].add(b); near[b].add(a); };
    ways.forEach(([, , frames]) => frames.forEach((f, i) => { if (i) join(frames[i - 1], f); })); links.forEach(([a, b]) => join(a, b));
    /* All the shortest ways that start at a, found once. */
    const from = (a) => { if (!known.has(a)) { const back = new Array(count).fill(-1), line = [a]; back[a] = a; for (const x of line) near[x].forEach((y) => { if (back[y] < 0) { back[y] = x; line.push(y); } }); known.set(a, back); } return known.get(a); };
    const way = (a, b) => { const back = from(a); if (back[b] < 0) return [a, b]; const out = [b]; while (out[0] !== a) out.unshift(back[out[0]]); return out; };
    const key = (name) => (own(keys, name) ? keys[name] : -1);
    /* With clear mouths behind the calm ones ordinary speech stays in the middle, and only what is stressed goes to the end. */
    const reach = key('openMid') >= 0 ? PACE.strip.clear : PACE.strip.reach;
    /* A strip whose drawings follow each other without pictures between: each step is as long as a whole way. */
    const long1 = ways.reduce((n, w) => n + w[2].length - 1, 0) / max(1, ways.length), pace = clamp(4 / max(1, long1), 1, 4);
    /* Two drawings that follow each other with no picture between: one or the other is shown, never a mixture. */
    const cuts = new Set(ways.filter((w) => w[2].length === 2).map((w) => w[2].slice().sort((a, b) => a - b).join())), cut = (a, b) => cuts.has((a < b ? [a, b] : [b, a]).join());
    return { way, key, reach, pace, cut, place(sound, share = 1) { const [shapes, most] = STEPS[sound] || STEPS.DD, to = shapes.map(key).find((k) => k >= 0); if (!most || to === undefined) return key('shut'); if (pace > 2 && most * share < .55) return key('shut'); const road = way(key('shut'), to); return road[round(clamp(most * share) * (road.length - 1))]; } };
  }
