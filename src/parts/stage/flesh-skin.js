  /* ---- Springs: the skin round a soft part ----
     Two things that the blocks inside cannot know, because they end where the part ends. The skin beside it is the same skin, so it is
     drawn along a little: more the nearer and the larger the part, along what it is fixed to and never into it. And thrown up in a run, the
     skin between it and the body would lie over in a fold: so nothing goes further than a share of its way from the edge, as far as skin
     gives there, and what is further in piles up behind it as a bulge. Above, where the skin carries what hangs in it, it gives far less.
     Own code, and the numbers are a judgement: nobody has measured how far skin beside a part goes with it.
       drag(m, under, much1): every place round the part m goes along with what its middle does
       most[i]: how far place i may go; heldBack(l, most): the share of a way so long that is left
     Places that lie on each other, as along the seams of a texture, move as one. */
  const DRAWN_ALONG = .1, ALONG_GROWN = .15, ALONG_REACH = .045, ALONG_WIDE = .25;          // how far it goes along, of how far the middle goes, at life size and from three times that on; how wide, in metres on a figure of 1.7 or in radii, the more of both
  const EASE_MOST = .55, EASE_FROM = .02;          // how far a place goes at most, of its way from the edge; less of a part than this is outside it
  const TAUT_ABOVE = .7, TAUT_GROWN = .9, TAUT_TO = 1.3;          // above, a place gives so much less at the edge, the second from 200 mm on; and as much as anywhere from so many radii in
  const heldBack = (l, most) => (l < .3 * most ? 1 : 1 / (1 + (l / most) ** 6) ** (1 / 6));
  function skinRound({ pos, tri, many, share, size, radii, centres, above = [] }) {
    const count = pos.length / 3, faces = floor(tri.length / 3), first = new Int32Array(count), known = new Map(), copies = new Map();
    for (let i = 0; i < count; i++) {
      const at = [0, 1, 2].map((k) => Math.round(pos[i * 3 + k] / size * 2e5)).join(), one = known.get(at);
      first[i] = one === undefined ? i : one;
      if (one === undefined) known.set(at, i);
      else if (copies.has(one)) copies.get(one).push(i);
      else copies.set(one, [i]);
    }
    const all = (i) => { let most = 0; for (let n = 0; n < many; n++) most = max(most, share(i, n)); return most; };
    const near = new Map();
    for (let f = 0; f < faces; f++) {
      const q = [0, 1, 2].map((k) => first[tri[f * 3 + k]]);
      for (let k = 0; k < 3; k++) { if (!near.has(q[k])) near.set(q[k], new Set()); near.get(q[k]).add(q[(k + 1) % 3]).add(q[(k + 2) % 3]); }
    }
    const far = (i, j) => Math.hypot(pos[i * 3] - pos[j * 3], pos[i * 3 + 1] - pos[j * 3 + 1], pos[i * 3 + 2] - pos[j * 3 + 2]);
    /* How far every place is over the skin from those it starts at, as far as `reach`. */
    const walk = (starts, reach) => {
      const way = new Map(starts.map((i) => [i, 0]));
      for (let rim = starts; rim.length;) {
        const next = new Set();
        rim.forEach((i) => near.get(i).forEach((j) => { const l = way.get(i) + far(i, j); if (l < reach && !(way.get(j) <= l)) { way.set(j, l); next.add(j); } }));
        rim = [...next];
      }
      return way;
    };
    const spots1 = [...near.keys()], same = (i) => [i, ...(copies.get(i) || [])];
    /* Who goes along with part n: how near over the skin to where it ends, and less the more of the part it is itself. */
    const along = Array.from({ length: many }, (_, n) => {
      const reach = max(ALONG_REACH * size, ALONG_WIDE * radii[n]), out = [];
      walk(spots1.filter((i) => share(i, n) > .004 || [...near.get(i)].some((j) => share(j, n) > .004)), reach).forEach((l, i) => {
        const k = (1 - smooth(clamp(l / reach))) * (1 - smooth(clamp(share(i, n) * 2)));
        if (k > .004) same(i).forEach((j) => out.push([j, k]));
      });
      return { who: Int32Array.from(out, (q) => q[0]), much: Float32Array.from(out, (q) => q[1]) };
    });
    /* Above, the skin carries what hangs in it and is taut: near the edge there it gives only part of what it gives elsewhere. */
    const tautAt = (i, l) => {
      let n = 0;
      for (let k = 1; k < many; k++) if (share(i, k) > share(i, n)) n = k;
      const high = above[n] ? (pos[i * 3 + 1] - centres[n][1]) / radii[n] : 0;
      return 1 - (TAUT_ABOVE + (TAUT_GROWN - TAUT_ABOVE) * smooth(clamp(radii[n] / size / .1 - 1))) * smooth(clamp((high - .1) / .5)) * (1 - smooth(clamp(l / radii[n] / TAUT_TO)));
    };
    /* How far every place of a part may go, by its way from where the parts end. */
    const most = new Float32Array(count).fill(1e3);
    walk(spots1.filter((i) => all(i) < EASE_FROM), Infinity).forEach((l, i) => { if (l > 0) same(i).forEach((j) => { most[j] = EASE_MOST * l * tautAt(i, l); }); });
    return {
      most, along,
      drag({ n, who, much, axis }, under, much1) {
        const mean = [0, 0, 0], { who: to, much: part } = along[n];
        let sum = 0;
        for (let e = 0; e < who.length; e++) { const w = much[e] ** 3; sum += w; for (let k = 0; k < 3; k++) mean[k] += w * under[who[e] * 3 + k]; }
        if (!(sum > 0) || !mean.some((v) => v)) return;
        const out = inner3(mean, axis);
        for (let e = 0; e < to.length; e++) {
          const i = to[e] * 3;
          for (let k = 0; k < 3; k++) under[i + k] += much1 * part[e] * (mean[k] - out * axis[k]) / sum;
        }
      }
    };
  }
