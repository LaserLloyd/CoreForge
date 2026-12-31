  /* ---- Springs: two soft parts that meet ----
     Based on: a penalty with a damper where two bodies would run into each other (Moore and Wilhelms, SIGGRAPH 1988). Own code.
     Left and right are two bodies, each with its own weight and its own tie. Nothing joins them. Along the line where they face each
     other a few rows look how far apart the two sides are now, as they are drawn. Where they would overlap both are pushed back, each by
     as much as the other; how they rub on each other takes a little of the speed they have against each other. What touched as it was
     drawn may touch, and what stood apart has that much way to go first.

       const c = contactOf(one, other); c.step(dt);      // before both take their step */
  const ROWS = 7, PUSH = 4, SOFTEN = .5, RUB = .25;          // rows; how hard against the tie itself; how much is damped, across and along
  const PUSHED = .3;          // how far around a row the push reaches, as a share of half the width
  /* How far an oval reaches along a way. */
  const reachAlong = ({ size: [a, b], turn }, [x, y]) => {
    const [p, q] = turnBy([x, y], -num(turn) * PI / 180);
    return Math.hypot(a * p, b * q);
  };
  /* The line between two ovals: the way from the first to the second, and the place where they meet, measured along it. */
  const meetingOf = (one, other) => {
    const dx = other.at[0] - one.at[0], dy = other.at[1] - one.at[1], l = Math.hypot(dx, dy) || 1, way = [dx / l, dy / l];
    const from = one.at[0] * way[0] + one.at[1] * way[1];
    return { way, from, apart: l, at: from + (l + reachAlong(one, way) - reachAlong(other, way)) / 2 };
  };
  function contactOf(one, other) {
    const { way: [ex, ey], apart } = meetingOf(one.s, other.s), rows = [], both = [one.body, other.body];
    const tall = min(...[one, other].map(({ s }) => reachAlong(s, [-ey, ex])));
    /* The side of an oval that faces the other one, so far beside its middle; just inside, where it is all its own. */
    const sideOf = ({ s, body }, off, facing) => {
      const { offOf, toGrid, half } = body.shape;
      const place = (t) => [s.at[0] + ex * t * facing - ey * off, s.at[1] + ey * t * facing + ex * off];
      let near = 0, far = reachAlong(s, [ex, ey]) * 1.5;
      for (let i = 0; i < 20; i++) {
        const t = (near + far) / 2;
        if (offOf(toGrid(...place(t))) < 1) near = t;
        else far = t;
      }
      return { edge: near, at: toGrid(...place(max(0, near - .15 * half))) };
    };
    if (both.every((b) => b.there)) {
      for (let k = 0; k < ROWS; k++) {
        const off = tall * .8 * (k / (ROWS - 1) * 2 - 1), a = sideOf(one, off, 1), b = sideOf(other, off, -1);
        rows.push({ gap: max(0, apart - a.edge - b.edge), at: [a.at, b.at], was: null });
      }
    }
    const spots = both.map((b, n) => rows.map((r) => {
      const { w, h, g, half } = b.shape, size = PUSHED * half / g, list = [];
      for (let i = 0; i < w * h; i++) {
        const much = exp(-((i % w - r.at[n][0]) ** 2 + (floor(i / w) - r.at[n][1]) ** 2) / size / size);
        if (much > .02) list.push([i, much / ROWS * 2.5]);
      }
      return list;
    }));
    /* How far a place of a body has come, in dots of the picture. */
    const goneOf = (b, [x, y]) => {
      const { w, g, lies, field } = b.grid, column = floor(x), row = floor(y), r = x - column, t = y - row, j = (row * w + column) * 2;
      const read = (n) => (field[j + n] * (1 - r) + field[j + n + 2] * r) * (1 - t)
        + (field[j + n + w * 2] * (1 - r) + field[j + n + w * 2 + 2] * r) * t;
      return turnBy([read(0) * g, read(1) * g], lies);
    };
    /* How far each row is still apart, below 0 where they overlap. */
    const gaps = () => rows.map((r) => {
      const a = goneOf(both[0], r.at[0]), b = goneOf(both[1], r.at[1]), x = b[0] - a[0], y = b[1] - a[1];
      return [r.gap + x * ex + y * ey, y * ex - x * ey];
    });
    function step(dt) {
      if (!rows.length || !(dt > 0) || both.every((b) => b.flesh.rests)) return;          // both asleep: they press on each other as before
      const pushes = [[], []], stiff = both.map((b) => (2 * PI * b.shape.T.hz) ** 2), k = min(...stiff) * PUSH, w = sqrt(min(...stiff));
      gaps().forEach(([gap, slid], n) => {
        const r = rows[n], [wasGap, wasSlid] = r.was || [gap, slid];
        r.was = [gap, slid];
        if (gap >= 0) return;
        const across = max(0, -gap * k - (gap - wasGap) / dt * w * SOFTEN * 2), along = -(slid - wasSlid) / dt * w * RUB;
        both.forEach((b, m) => {
          const facing = m ? 1 : -1, { lies, g } = b.shape;
          const [x, y] = turnBy([(across * ex - along * ey) * facing / g, (across * ey + along * ex) * facing / g], -lies);
          spots[m][n].forEach(([i, much]) => pushes[m].push([i, x * much, y * much]));
        });
      });
      both.forEach((b, m) => b.flesh.shove(pushes[m]));
    }
    return {
      step, gaps: () => gaps().map((v) => v[0]),
      restart() {
        rows.forEach((r) => { r.was = null; });
        both.forEach((b) => { if (b.there) b.flesh.shove([]); });
      }
    };
  }
  /* Every pair of a list of { s, body }. Two pairs may have one name, so the other half is known by its place as well. */
  const contactsOf = (list) => list.filter((q) => q.s.half === 1).map((q) => {
    const { group, other: { at: [x, y] } } = q.s;
    const second = list.find(({ s }) => s.half === 2 && s.group === group && s.at[0] === x && s.at[1] === y);
    return second ? contactOf(q, second) : null;
  }).filter(Boolean);
