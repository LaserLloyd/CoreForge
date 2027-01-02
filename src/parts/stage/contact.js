  /* ---- Springs: two soft parts that meet ----
     Based on: a penalty with a damper where two bodies would run into each other (Moore and Wilhelms, SIGGRAPH 1988). Own code.
     Left and right are two bodies, each with its own weight and its own tie. Nothing joins them. Along the line where they face each
     other a few rows look how far apart the two sides are now, as they are drawn. Where they would overlap both are pushed back, each by
     as much as the other; how they rub on each other takes a little of the speed they have against each other. What touched as it was
     drawn may touch, and what stood apart has that much way to go first.
     A push takes time, and by then they are in each other. So what is left of that is taken out of what is seen, half from each: as
     much along every row as it needs with all others counted, and never a pull (projected Gauss-Seidel, as in Erleben, 2007).

     The same holds for any two soft parts that lie beside each other, a chest over a belly or two thighs: but what is drawn within another
     part lies on it and is carried by it, so those do not meet.

       const [c] = contactsOf(bodies);          // all that meet, as one; none when nothing does
       c.step(dt);          // before the bodies take their step
       c.part();            // after it */
  /* What is worn over both is a tie as well: where one goes the other is drawn along, and the more the tighter it is. tied: the share of its way a half that is moved by itself
     brings the other one to, 0 to this. Where one half lies before the other (front: 1 or 2) they are two things: nothing pushes, and nothing is tied. */
  const TIED_MOST = .9, TIE_DAMPS = .5, EASY = .4;          // EASY: a body gives way in more than one manner, so less is needed than for a weight on a spring
  const ROWS = 7, PUSH = 4, SOFTEN = .5, RUB = .25;          // rows; how hard against the tie itself; how much is damped, across and along
  const TOUCHING = .012;          // so far two that were drawn touching may come closer before they push, as a share of half the width: else each holds the other a hair off its picture
  const PUSHED = .3;          // how far around a row the push reaches, as a share of half the width
  /* What is seen gives way from the rim as far as this into it, in halves of its width; so often the rows are balanced; and how much a
     place at the rim, which moves less than the rest, may be asked for at most. */
  const GIVES_WAY = 1.6, BALANCED = 12, LEAST_GIVEN = .15;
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
  /* How hard each row pushes now, across and along, from how far it is apart and how fast that changes: null when it does not. For two or three
     directions alike (flesh-figure.js). stiff: the stiffness of the two ties. */
  function pushesOf(rows, dt, stiff) {
    const k = min(...stiff) * PUSH, w = sqrt(min(...stiff));
    return rows.map((r) => {
      if (!r.now) return null;
      const [gap, slid] = r.now, [wasGap, wasSlid] = r.was || r.now;
      r.was = r.now;
      return gap >= 0 ? null : [max(0, -gap * k - (gap - wasGap) / dt * w * SOFTEN * 2), -(slid - wasSlid) / dt * w * RUB];
    });
  }
  /* How much each row has to give way so that none is in the other, when a bit of each comes to all: come[row][other]. */
  function balanced(need, come) {
    const much = need.map(() => 0);
    for (let k = 0; k < BALANCED; k++) {
      need.forEach((v, n) => { much[n] = max(0, much[n] + (v - come[n].reduce((sum, c, m) => sum + c * much[m], 0)) / max(LEAST_GIVEN, come[n][n])); });
    }
    return much;
  }
  /* What pushes on a body comes from all that it meets: kept for each of them, as the body takes one list. */
  const gathered = () => {
    const kept = new Map();
    return (by, body, list) => {
      const all = kept.get(body) || new Map();
      kept.set(body, all.set(by, list));
      body.flesh.shove([].concat(...all.values()));
    };
  };
  function contactOf(one, other, shoved, pair = true) {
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
      return { edge: near, at: toGrid(...place(max(0, near - .15 * half))), rim: toGrid(...place(max(0, near - .03 * half))) };
    };
    if (!(pair && one.s.front) && both.every((b) => b.there)) {
      for (let k = 0; k < ROWS; k++) {
        const off = tall * .8 * (k / (ROWS - 1) * 2 - 1), a = sideOf(one, off, 1), b = sideOf(other, off, -1);
        rows.push({ gap: max(0, apart - a.edge - b.edge) + TOUCHING * min(one.body.shape.half, other.body.shape.half), at: [a.at, b.at], rim: [a.rim, b.rim], was: null, now: null });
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
    const gaps = (where = 'at') => rows.map((r) => {
      const a = goneOf(both[0], r[where][0]), b = goneOf(both[1], r[where][1]), x = b[0] - a[0], y = b[1] - a[1];
      return [r.gap + x * ex + y * ey, y * ex - x * ey];
    });
    /* How much every place of a body gives way for each row, and how much of that comes to the rim at every row. */
    const gives = both.map((b, n) => rows.map((r) => {
      const { w, h, g, half, lies, shows } = b.shape, list = new Float32Array(w * h), [ax, ay] = turnBy([ex, ey], -lies);
      const wide = tall * 1.6 / (ROWS - 1) / g, deep = GIVES_WAY * half / g;
      for (let i = 0; i < w * h; i++) {
        const x = i % w - r.rim[n][0], y = floor(i / w) - r.rim[n][1], inwards = (x * ax + y * ay) * (n ? 1 : -1), beside = y * ax - x * ay;
        list[i] = shows[i] * exp(-beside * beside / wide / wide / 2) * (1 - smooth(clamp(inwards / deep)));
      }
      return list;
    }));
    const come = rows.map((r) => rows.map((_, k) => both.reduce((sum, b, n) => {
      const { w } = b.shape, [x, y] = r.rim[n], column = floor(x), row = floor(y), u = x - column, t = y - row, j = row * w + column;
      const list = gives[n][k];
      return sum + (list[j] * (1 - u) + list[j + 1] * u) * (1 - t) + (list[j + w] * (1 - u) + list[j + w + 1] * u) * t;
    }, 0)));
    const look = () => gaps().forEach((v, n) => { rows[n].now = v; });
    function part() {
      const need = gaps('rim').map(([gap]) => max(0, -gap));
      if (!need.some((v) => v > .01)) return;
      const much = balanced(need, come);
      both.forEach((b, n) => {
        const { g, lies } = b.shape, [x, y] = turnBy([ex / g, ey / g], -lies), way = n ? 1 : -1;
        b.aside(gives[n], much, x * way, y * way);
      });
    }
    /* Where the middle of each half is, and the places that are drawn along: all that is seen of it, most in the middle. */
    const tied = pair && !one.s.front && both.every((b) => b.there) ? num(one.s.tied) : 0, mids = tied ? [one, other].map(({ s, body }) => body.shape.toGrid(...s.at)) : [], drawn = tied ? both.map((b) => Array.from(b.shape.shows, (v, i) => [i, v]).filter((v) => v[1] > .05)) : [];
    let before = null;
    /* A spring between the two, so stiff that the one that is not touched comes as far as `tied` says: k / (k + its own) of the way. */
    function pull(dt, pushes) {
      const at = both.map((b, n) => goneOf(b, mids[n])), off = [0, 1].map((c) => at[0][c] - at[1][c]), fast = [0, 1].map((c) => (before ? (off[c] - before[c]) / dt : 0)); before = off;
      if (Math.hypot(...off) < .01 && Math.hypot(...fast) < .1) return;
      both.forEach((b, n) => {
        const { lies, g, T } = b.shape, w = 2 * PI * T.hz, k = w * w * EASY * tied / (1 - tied), c = w * TIE_DAMPS * sqrt(tied / (1 - tied)), way = n ? 1 : -1;
        const most = min(1, .5 / (2 * k * dt * dt + 2 * c * dt));          // it is worked out once a picture: so it never pulls further than it can know
        const [x, y] = turnBy([(off[0] * k + fast[0] * c) * way * most / g, (off[1] * k + fast[1] * c) * way * most / g], -lies);
        drawn[n].forEach(([i, much]) => pushes[n].push([i, x * much, y * much]));
      });
    }
    function step(dt) {
      if (!(rows.length || tied) || !(dt > 0) || both.every((b) => b.flesh.rests)) return;          // both asleep: they press on each other as before
      const pushes = [[], []]; if (tied) pull(dt, pushes);
      pushesOf(rows, dt, both.map((b) => (2 * PI * b.shape.T.hz) ** 2)).forEach((push, n) => {
        if (!push) return;
        const [across, along] = push;
        both.forEach((b, m) => {
          const facing = m ? 1 : -1, { lies, g } = b.shape;
          const [x, y] = turnBy([(across * ex - along * ey) * facing / g, (across * ey + along * ex) * facing / g], -lies);
          spots[m][n].forEach(([i, much]) => pushes[m].push([i, x * much, y * much]));
        });
      });
      both.forEach((b, m) => shoved(both, b, pushes[m]));
    }
    return {
      step, look, part, both, meets: rows.length > 0, gaps: () => gaps('rim').map((v) => v[0]),
      restart() {
        rows.forEach((r) => { r.was = r.now = null; });
        before = null;
        both.forEach((b) => { if (b.there) shoved(both, b, []); });
      }
    };
  }
  /* Two of different parts that lie beside each other: both on the body or both on the head, near enough to come together, neither with its middle in the other. How far each of them goes counts
     too: a lively one reaches a neighbour that a calm one never comes to. */
  const NEAR = .5;          // that far apart, in halves of the smaller one, and as far as both of them go
  const meetBeside = (p, q) => {
    if (!p.body.there || !q.body.there || p.body.shape.T.on !== q.body.shape.T.on) return false;
    const { way, apart } = meetingOf(p.s, q.s), one = reachAlong(p.s, way), two = reachAlong(q.s, way);
    return apart > max(one, two) && apart - one - two < NEAR * min(one, two) + [p, q].reduce((far, { body }) => far + max(body.most, body.reach), 0);
  };
  /* Every pair of a list of { s, body }, and what else lies beside each other. Two pairs may have one name, so the other half is known by its place as well. */
  function contactsOf(list) {
    const shoved = gathered(), pairs = [], all = [];
    list.filter((q) => q.s.half === 1).forEach((q) => {
      const { group, other: { at: [x, y] } } = q.s;
      const second = list.find(({ s }) => s.half === 2 && s.group === group && s.at[0] === x && s.at[1] === y);
      if (!second) return;
      pairs.push([q, second]);
      all.push(contactOf(q, second, shoved));
    });
    list.forEach((p, n) => list.slice(n + 1).forEach((q) => {
      if (!pairs.some((l) => l.includes(p) && l.includes(q)) && meetBeside(p, q)) all.push(contactOf(p, q, shoved, false));
    }));
    if (!all.length) return [];
    const meets = all.filter((c) => c.meets), bodies = [...new Set(meets.flatMap((c) => c.both))];
    const turns = () => bodies.map((b) => b.now[1][1] + ':' + b.moved).join();
    let parted = '';
    return [{
      step(dt) { all.forEach((c) => c.step(dt)); },
      /* One that gives way to its neighbour may come into the next one: so they are gone through twice when there are more. */
      part() {
        if (!meets.length || turns() === parted) return;
        bodies.forEach((b) => b.aside(null));
        meets.forEach((c) => c.look());
        for (let k = meets.length > 1 ? 2 : 1; k > 0; k--) meets.forEach((c) => c.part());
        parted = turns();
      },
      gaps: () => all.flatMap((c) => c.gaps()),
      restart() {
        parted = '';
        all.forEach((c) => c.restart());
      }
    }];
  }

  /* Which of them a hand or a blow can reach. Where one half lies before the other they are two things: a touch is on one of them, the front one as far as that goes, and beside it on the nearer one. */
  const reachedBy = (list, o) => list.filter(({ s: { at, size, turn, front, half, other } }) => {
    if (!front || !other || !Array.isArray(o.at)) return true;
    const offOf = (q) => { const [u, v] = turnBy([num(o.at[0]) - q.at[0], num(o.at[1]) - q.at[1]], -num(q.turn) * PI / 180); return Math.hypot(u / q.size[0], v / q.size[1]); };
    const mine = offOf({ at, size, turn }), its = offOf(other), first = front === half;
    return first ? mine <= 1 || mine <= its : its > 1 && its > mine;
  });
