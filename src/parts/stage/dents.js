  /* ---- Springs: what a touch does to the shape of a soft part ----
     `dent`: it goes in, comes back a third of the way beyond its rest, and settles; on an outline the picture itself goes in, with a
     bulge on either side, and away from one what is drawn there is drawn together, with one soft shade over it (marks, drawn by
     paint.js). What a hand squeezes from the side goes out above and below it, and what is pressed straight in comes out all around: as
     much as was pushed in. `ring`: what was pushed aside runs outward from there, as movement only. Own code.
     dentsOf(region): add one, let time pass, and ask what all of them do to a place. Everything in the grid. */
  const DENTS = 10;          // so many at once
  const DENT_BEAT = 14, DENT_STOPS = .386;          // how quickly a dent swings, and how soon it stops: it comes back by a third
  const HAND_STOPS = .6;          // where a hand lets go the body under it springs back too, so the dent itself does so less
  const DENT_LAST = 1.3, RING_RUN = .13;          // seconds: a dent is gone; the ring has gone half the width of the part
  const DENT_PEAK = 1 / (exp(-DENT_STOPS * Math.atan(1 / DENT_STOPS)) * sin(Math.atan(1 / DENT_STOPS)));
  function dentsOf(region) {
    const { T, w, h, g, half, sideOf, offOf, outward } = region, R = half / g;
    let dents = [];
    const swing = (o) => {
      const b = DENT_BEAT * o.t;
      if (o.stays) return 1;
      return o.let ? exp(-HAND_STOPS * b) * (cos(b) + HAND_STOPS * sin(b)) : exp(-DENT_STOPS * b) * sin(b) * DENT_PEAK;
    };
    /* An outline that is pushed in, by how far from the push, squared: as much comes out beside it. And one that is gripped: it comes
       out above and below. */
    const hollow = (r2) => (1 - .85 * r2) * exp(-r2);
    const gripped = (inwards, along) => exp(-inwards * inwards) * (exp(-along * along) - 2.2 * exp(-(((along - 1.2) / .5) ** 2)));

    /* A touch at a place of the grid. to: its way over the picture; deep: how far it goes in; into: how much of that is straight in.
       Where it lands on an outline, or comes in over a near one, that goes in too: along the way of the hand, or straight inwards. */
    function add(p, to, deep, size, more, into = 0) {
      const sideways = Math.hypot(to[0], to[1]), out = outward(p), slanted = sideways > .2;
      const way = slanted ? [to[0] / sideways, to[1] / sideways] : [-out[0], -out[1]], edges = [], off = offOf(p);
      let far = 0;
      while (far < 1.1 * R && offOf([p[0] - way[0] * far, p[1] - way[1] * far]) < 1) far += R / 24;
      /* Straight in, an outline goes in only where it is touched itself. */
      const facing = outward([p[0] - way[0] * far, p[1] - way[1] * far]), across = clamp(1.5 * abs(way[0] * facing[0] + way[1] * facing[1]));          // along an outline nothing goes in
      const much = smooth(clamp(1.15 - far / R / 1.05)) * (slanted ? across : smooth(clamp((off - .7) / .25)));
      if (much > .02 && off < 1.6) {
        edges.push({
          x: p[0] - way[0] * far, y: p[1] - way[1] * far, wayX: way[0], wayY: way[1], much: much * 1.05, wide: max(size, .42 * R)
        });
      }
      const dent = Object.assign({
        at: p, t: 0, now: 0, deep, size: max(1.6, size), mark: clamp(deep / (T.dent * R), 0, 1.25), edges, into: deep * into, ring: 0,
        side: sideOf ? sideOf[clamp(round(p[1]), 0, h - 1) * w + clamp(round(p[0]), 0, w - 1)] : 0
      }, more);
      dents.push(dent);
      /* Too many: the oldest that is not held by a hand makes room. What hands hold all stays. */
      const oldest = dents.length > DENTS ? dents.findIndex((q) => !q.stays && q !== dent) : -1;
      if (oldest >= 0) dents.splice(oldest, 1);
      return dent;
    }
    function step(dt) {
      dents = dents.filter((o) => {
        o.t += dt;
        if (o.stays) {
          o.now = o.much;
          return true;
        }
        o.now = swing(o) * o.much * smooth(clamp((DENT_LAST - o.t) / .3));
        return o.t < DENT_LAST;
      });
    }
    /* How far a place goes with all of them: [x, y, towards us]. */
    function shiftAt(x, y, i) {
      let u = 0, v = 0, z = 0;
      for (const o of dents) {
        const dx = x - o.at[0], dy = y - o.at[1], far = Math.hypot(dx, dy), q = far / o.size, e = exp(-q * q);
        const beside = sideOf ? .65 + .35 * sideOf[i] * o.side : 1;
        z -= o.now * o.deep * e * beside;
        /* Pressed in here it comes out all around: as much as from a sheet of its thickness (a source in a plane). */
        if (o.into && far > 1e-6) {
          const k = .7 * o.now * o.into * o.size * o.size * (1 - e) / 2 / far / (.67 * T.thick * R);
          u += k * dx / far;
          v += k * dy / far;
        }
        o.edges.forEach((edge) => {
          const p1 = (x - edge.x) / edge.wide, q1 = (y - edge.y) / edge.wide;
          const shape = o.grip ? gripped(p1 * edge.wayX + q1 * edge.wayY, abs(q1 * edge.wayX - p1 * edge.wayY)) : hollow(p1 * p1 + q1 * q1);
          const k = o.now * o.deep * edge.much * shape;
          u += k * edge.wayX;
          v += k * edge.wayY;
        });
        if (o.ring && !o.stays && far > 1e-6) {
          const wide = .3 * R, r = (far - o.size * .6 - o.t / RING_RUN * R) / wide, crest = exp(-r * r);
          if (!(crest > 1e-4)) continue;
          const height = o.ring * smooth(clamp(o.t / .06)) * smooth(clamp((DENT_LAST * .6 - o.t) / .25)) * exp(-far / (2.6 * R)) * beside;
          const k = height * (1 - 1.2 * r * r) * crest;
          u += k * dx / far;
          v += k * dy / far;
        }
      }
      return [u, v, z];
    }
    return { add, step, shiftAt, get all() { return dents; }, get any() { return dents.length > 0; }, clear(hands) { dents = hands ? dents.filter((o) => o.stays) : []; } };
  }
