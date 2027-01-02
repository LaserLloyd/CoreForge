  /* ---- Springs: soft regions of a picture ----
     Based on: inverse image warping by local translations (A. Gustafsson, Interactive Image Warping, 1993); two handles for each region,
     blended by the weights of weights.js; swaying and jiggling as in Willett and others, Secondary Motion for Performed 2D Animation,
     UIST 2017. A region is held on one side and free on the other. Its springs say where the held half and the free half are now; this
     file turns that into one small map of shifts for the whole picture, which the program in paint.js reads once for each dot. So any
     number of regions costs the same to draw.
       near the edge      nothing moves, and nothing outside it: but cloth takes its surroundings along by a share (material)
       at the picture's rim   nothing moves either: what is beyond it was never drawn
       held side → free   the first spring moves all of it, the second adds to the free side: the top leads and the bottom follows
       longer → narrower  what gets longer gets narrower by as much, so it keeps its volume
     { kind …, at: [x, y] its middle, size: [rx, ry], turn, hold: [x, y] where it is held (its upper edge, when it does not say), beat: 1
     for the second of a
     pair, mask: a picture that is white where something may move }.
     The kinds of SOFT_BODIES (presets.js) are not two handles but a soft body on a grid of its own (bodies.js). They write into the same
     map, and into a second one beside it (deep) how much lighter or darker each place is, now that it has come forward or leans another
     way. */
  const SOFTS = 16, MAP = 128, SHEET = 512, RIDES = 6, MARKED = 8;
  const FAR = 1e9;
  /* The rows and columns of a sheet, each number the least of all others plus how far they are, squared (lower envelopes of parabolas). */
  function spreadLine(list, first, step, count) {
    const was = Float64Array.from({ length: count }, (_, q) => list[first + q * step]);
    const lowest = new Int32Array(count), from = new Float64Array(count + 1);
    let top = 0;
    from[0] = -FAR;
    from[1] = FAR;
    for (let q = 1; q < count; q++) {
      let meet;
      do {
        const r = lowest[top];
        meet = (was[q] - was[r] + q * q - r * r) / (q - r) / 2;
      } while (meet <= from[top] && --top > -1);
      top++;
      lowest[top] = q;
      from[top] = top ? meet : -FAR;
      from[top + 1] = FAR;
    }
    for (let q = 0, m = 0; q < count; q++) {
      while (from[m + 1] < q) m++;
      list[first + q * step] = (q - lowest[m]) ** 2 + was[lowest[m]];
    }
  }
  /* What does not bend with the soft parts: for every place of a sheet how far it is from the edge of each of three layers, in dots,
     below 0 inside (exact
     distances: Felzenszwalb and Huttenlocher, Distance Transforms of Sampled Functions, 2012), and which stiff piece is there.
     lists: what lies before them, what behind, and the stiff pieces; each { outline } or { mask }. So a soft part slides behind an arm,
     over a waistband, and under a hand, and none of them is drawn out. */
  function* layersOf(lists, size, pictures) {
    const k = SHEET / max(size[0], size[1]), w = max(1, round(size[0] * k)), h = max(1, round(size[1] * k)), count = w * h;
    const data = new Float32Array(count * 4), cellX = size[0] / w, cellY = size[1] / h;
    const each = (make) => Float32Array.from({ length: count }, (_, i) => make(i % w, floor(i / w), i));
    /* How much of each place a shape covers, 0 to 1. */
    const coverOf = (o) => {
      const picture = o.mask && pictures[o.mask];
      if (picture && picture.data) {
        const { data: numbers, width, height } = picture;
        return each((x, y) => numbers[floor(y / h * height) * width + floor(x / w * width)]);
      }
      if (picture) {
        const g = canvasOf(w, h).getContext('2d', { willReadFrequently: true });
        g.drawImage(picture, 0, 0, w, h);
        const dots = g.getImageData(0, 0, w, h).data;
        return each((x, y, i) => dots[i * 4] / 255 * dots[i * 4 + 3] / 255);
      }
      const xs = o.outline.map((q) => q[0]), ys = o.outline.map((q) => q[1]);
      const left = min(...xs) - cellX, right = max(...xs) + cellX, top = min(...ys) - cellY, bottom = max(...ys) + cellY;
      return each((column, row) => {
        const x = (column + .5) * cellX, y = (row + .5) * cellY;
        return x < left || x > right || y < top || y > bottom ? 0 : clamp(.5 - fromShape(x, y, o.outline) / cellX);
      });
    };
    const spread = function* (list) {
      for (let x = 0; x < w; x++) {
        spreadLine(list, x, w, h);
        if (x % 32 === 31) yield;
      }
      for (let y = 0; y < h; y++) {
        spreadLine(list, y * w, 1, w);
        if (y % 32 === 31) yield;
      }
      return list;
    };
    /* The number of a stiff piece, with two dots around it, where no other is yet. */
    const mark = (i, number) => {
      const x = i % w;
      for (let b = -2; b <= 2; b++) {
        for (let a = -2; a <= 2; a++) {
          const j = i + b * w + a;
          if (x + a >= 0 && x + a < w && j >= 0 && j < count && (!data[j * 4 + 3] || (!a && !b))) data[j * 4 + 3] = number;
        }
      }
    };
    for (const [layer, list] of lists.entries()) {
      if (!list.length) {
        for (let i = 0; i < count; i++) data[i * 4 + layer] = 64;
        continue;
      }
      const all = new Float32Array(count);
      for (const [m, o] of list.entries()) {
        yield;
        coverOf(o).forEach((v, i) => {
          if (!(v > all[i])) return;
          all[i] = v;
          if (layer === 2) mark(i, m + 1);
        });
      }
      yield;
      const out = yield* spread(Float64Array.from(all, (a) => (a >= 1 ? 0 : a <= 0 ? FAR : max(0, .5 - a) ** 2)));
      yield;
      const inside = yield* spread(Float64Array.from(all, (a) => (a <= 0 ? 0 : a >= 1 ? FAR : max(0, a - .5) ** 2)));
      for (let i = 0; i < count; i++) data[i * 4 + layer] = clamp((sqrt(out[i]) - sqrt(inside[i])) * cellX, -64, 64);
    }
    return { width: w, height: h, data };
  }

  const middleOf = (points) => [0, 1].map((n) => points.reduce((a, p) => a + p[n], 0) / points.length);
  const middleOfMask = ({ width, height, data }, size) => {
    let all = 0, x = 0, y = 0;
    data.forEach((v, i) => {
      all += v;
      x += v * (i % width + .5);
      y += v * (floor(i / width) + .5);
    });
    return all ? [x / all / width * size[0], y / all / height * size[1]] : [0, 0];
  };

  /* leans, tips: how far a trunk leans, in radians, for a shift of its top, and of the whole figure, by the height of the head. follows:
     how far it turns for a shift of the shoulders by the width of the head, and turns: of the whole figure by its height. shakes: for
     how far a laugh shakes it, by the same. soon: seconds until an even way counts as none. most: the furthest shift that
     counts. hangs: how much of what goes back goes down. By eye. */
  const TRUNK = { leans: 1.6, tips: .6, follows: 12, turns: 3.2, shakes: 1, soon: .17, most: .3, hangs: .6 };
  const turnedTo = ([x, y]) => {
    const l = Math.hypot(num(x), num(y));
    return l ? [num(x) / l, num(y) / l] : [0, 1];
  };
  /* The two of a pair hang beside each other on that trunk, so each feels it at its own place: the one goes up while the other goes down,
     and the one towards us while the other goes away. What is pressed back is pressed down as well, for it hangs from above. */
  function besides({ at, other }, [downX, downY], place, leans, turns) {
    const x = (at[0] - other.at[0]) / 2, y = (at[1] - other.at[1]) / 2;
    const c = cos(leans) - 1, sn = sin(leans), z = -sin(turns) * (x * downY - y * downX);
    return [
      place[0] + x * c - y * sn - downX * z * TRUNK.hangs, place[1] + x * sn + y * c - downY * z * TRUNK.hangs, place[2], z
    ];
  }
  /* apart: the names of those that are drawn by themselves, each on a picture of its own. Each has a map of its own then (mapFor), and the
     picture below them stands still there. */
  function softsOf(list, f, size, apart = new Set(), note = () => {}) {
    const cell = [size[0] / MAP, size[1] / MAP], drawnPull = f.gravity || [0, 1];
    const newMap = () => ({ width: MAP, height: MAP, two: true, data: new Float32Array(MAP * MAP * 2), deep: null, turn: 0, far: 0 });
    const newDeep = () => ({ width: MAP, height: MAP, data: new Float32Array(MAP * MAP) }), own1 = new Map(), map = newMap();
    const isApart = (s) => !!s.name && apart.has(s.name);
    let ready = false, moved = false, layers = null, shown = '';
    const trunk = { slow: null, leans: 0, turns: 0, shakes: 0 }, trunkDown = turnedTo(drawnPull);
    const items = list.map((s) => {
      if (s.cloth) return { s, get now() { return this.cloth.now; }, get most() { return this.cloth.most; } };
      if (s.body) {
        if (isApart(s)) s.layered = true;
        const body = bodyOf(s, size, drawnPull, f.head.h);
        return { s, body, get now() { return body.now; }, get most() { return body.most; } };
      }
      const hold = s.hold || [s.at[0], s.at[1] - s.size[1] * .9];
      const T = tuned(s, 2 * Math.hypot(s.at[0] - hold[0], s.at[1] - hold[1]), s.beat);
      return { s, T, hold, chain: chainOf(T), now: [[0, 0], [0, 0]], most: T.most, cells: null };
    });
    const bodies = items.filter((q) => q.body), hands = items.filter((q) => q.chain), cloths = items.filter((q) => q.s.cloth);
    /* What lies under a cloth is drawn by the cloth. */
    cloths.forEach((q) => {
      q.under = bodies.filter((b) => !b.worn && liesUnder(q.s, b.s));
      q.under.forEach((b) => { b.worn = q; });
      q.cloth = clothOf(q.s, size, q.under, isApart(q.s), f.head.h);
    });
    bodies.concat(cloths).filter((q) => isApart(q.s)).forEach((q) => own1.set(q.s.name, Object.assign(newMap(), { deep: newDeep() })));
    let contacts = [];
    const pressing = new Set();          // hands that lie on a part now
    if (bodies.length) map.deep = newDeep();
    const front = f.front || [], back = f.back || [];
    const pinned = front.length || back.length || bodies.some((q) => q.s.rides.concat(q.s.ofBoth).length);
    const lists = [front, back, bodies.flatMap((q) => q.s.rides.concat(q.s.ofBoth)).slice(0, RIDES)];

    /* The dots of a picture at the size of the map. */
    const dotsOf = (picture) => {
      const g = canvasOf(MAP, MAP).getContext('2d', { willReadFrequently: true });
      g.drawImage(picture, 0, 0, MAP, MAP);
      return g.getImageData(0, 0, MAP, MAP).data;
    };
    const whiteAt = (dots, i) => dots[i * 4] / 255 * dots[i * 4 + 3] / 255;
    /* A mask as one number for each place. What is sheet already (numbers) is taken as it is. */
    const sheetOf = (picture) => {
      if (picture.data) return picture;
      const dots = dotsOf(picture);
      return { width: MAP, height: MAP, data: Float32Array.from({ length: MAP * MAP }, (_, i) => whiteAt(dots, i)) };
    };
    /* Where a body is in the world: carried by the figure as it is drawn, then by the part the picture hangs on, then by the host. What
       the stage does by itself is in heights of the head, which on a whole figure is small: a body feels it in its own size, so the
       same bob moves a belly by the same share of itself on a bust and on a whole figure. What the host carries counts as it is. */
    /* How the trunk leans and turns, as angles: what is drawn of it only shifts, but whoever does this has shoulders, and one of them comes
       forward while the other one goes back. It leans with `body.lean`, turns with the shoulders, and does both a little when the whole
       figure goes to one side; not by going on evenly, however far. */
    function trunkNow(dt, pose, body, push, world) {
      const { w, h } = f.head, [x, , , twist] = world.figure || [0, 0, 0, 0], to = num(x) + push[0];
      trunk.slow = trunk.slow === null || dt > .4 ? to : trunk.slow + (to - trunk.slow) * (1 - exp(-max(0, dt) / TRUNK.soon));
      if (abs(to - trunk.slow) < 1e-4 * h) trunk.slow = to;          // or it would never be quite still
      const aside = Math.tanh((to - trunk.slow) / h / TRUNK.most) * TRUNK.most;
      trunk.leans = body[0] / h * TRUNK.leans + aside * TRUNK.tips;
      trunk.turns = num(twist) + body[3] / w * TRUNK.follows + aside * TRUNK.turns;
      trunk.shakes = pose[3] / h * TRUNK.shakes;
    }
    function carry(q, pose, body, push, world) {
      const { s } = q, on = s.on || SOFT_BODIES[s.kind].on, at = q.body.held, anchor = world.anchors && world.anchors[on];
      const way = anchor
        ? [0, 1, 2].map((k) => num(anchor[k]))
        : carried(on === 'head' ? on : 'body', at, f, size, pose, body, s.inputs, push);
      const own1 = s.inputs, still1 = anchor || on === 'head' || !world.life, more = anchor ? 1 : shownMore(q.body.half, world.dots), felt = still1 ? [0, 0, 0, 0] : feltOf(world.life, own1).map((v, i) => v * (i !== 2 ? q.body.half * more : 1));
      /* The two hang on two shoulders: when the one sinks the other rises. Skin that ties them holds that back, so they get more of it. */
      if (s.other) { const t = min(num(s.tied), .5); felt[1] += felt[3] * clamp((s.at[0] - s.other.at[0]) / q.body.half, -1, 1) * (1 + t) / (1 - t); }
      const k = anchor ? 1 : q.body.half / (f.head.h * .42) * more, M = world.placed || [1, 0, 0, 1, 0, 0];
      const [ox, oy] = world.offset || [0, 0];
      const figure = world.figure || [0, 0, 0], a = num(figure[2]), x = at[0] + way[0] * k + felt[0] + ox, y = at[1] + way[1] * k + felt[1] + oy;
      const placedX = M[0] * x + M[2] * y + M[4], placedY = M[1] * x + M[3] * y + M[5];
      const [cx, cy] = world.about || [size[0] / 2 + ox, size[1] / 2 + oy], dx = placedX - cx, dy = placedY - cy;
      const place = [
        cx + dx * cos(a) - dy * sin(a) + num(figure[0]) - at[0] - ox,
        cy + dx * sin(a) + dy * cos(a) + num(figure[1]) - at[1] - oy,
        way[2] + Math.atan2(M[1], M[0]) + a
      ];
      if (!s.other) return [place, anchor ? [0, 0, 0] : way];
      const [leans, turns] = anchor ? [way[2], num(anchor[3])] : on === 'head' ? [0, 0] : [trunk.leans, trunk.turns + trunk.shakes * num(own1.laugh, 1) + felt[2]];
      const to = besides(s, trunkDown, place, leans * num(own1.lean, 1), turns * num(own1.twist, 1));
      if (!anchor) to[2] += leans * num(own1.lean, 1);
      return [to, anchor ? [0, 0, 0] : way];
    }
    /* Both halves are carried by one body, so they answer it together, each with its own weight. Only in a laugh, which shakes five times a second, does what the figure does by
       itself come to the one that lies behind a moment later: one body that laughs, with two masses on it. In seconds; GONE: how soon they are together again after it. */
    const LATER = .042, GONE = .15;
    function laughedFor(q, dt, pose, body) {
      if (!q.s.front || q.s.front === q.s.half) return [pose, body];
      const list = q.came || (q.came = []), on = q.laughs = max(smooth(clamp(abs(num(pose[3])) / f.head.h / .002)), num(q.laughs) * exp(-max(0, dt) / GONE)), late = on < .01 ? 0 : LATER * on;
      list.forEach((o) => { o.t += max(0, dt); }); list.push({ t: 0, now: [pose, body] }); while (list.length > 2 && list[1].t >= LATER) list.shift();
      const n = list.findIndex((o) => o.t <= late), b = list[n], a = list[n - 1]; if (!late || !a) return b.now;
      const k = (late - b.t) / (a.t - b.t || 1); return b.now.map((l, i) => l.map((v, j) => num(v) + (num(a.now[i][j]) - num(v)) * k));
    }
    /* For every cell a region with two handles reaches: how much of the first spring, of the second, and of the change in width it
       takes. */
    function reachOf(q, pictures) {
      const { s, T, hold } = q, c = cos(s.turn * PI / 180), sn = sin(s.turn * PI / 180);
      const hx = s.at[0] - hold[0], hy = s.at[1] - hold[1], long2 = hx * hx + hy * hy || 1;
      const wide = 1 + .7 * T.along * 2, R = max(s.size[0], s.size[1]) * wide;
      const dots = s.mask && pictures[s.mask] ? dotsOf(pictures[s.mask]) : null, core = SPRINGS[s.kind].core || .3;
      const x0 = max(0, floor((s.at[0] - R) / cell[0])), x1 = min(MAP - 1, floor((s.at[0] + R) / cell[0])), nx = x1 - x0 + 1;
      const y0 = max(0, floor((s.at[1] - R) / cell[1])), y1 = min(MAP - 1, floor((s.at[1] + R) / cell[1])), ny = y1 - y0 + 1;
      const placeOf = (x, y) => {
        const px = (x + .5) * cell[0], py = (y + .5) * cell[1], dx = px - s.at[0], dy = py - s.at[1], i = y * MAP + x;
        const r = Math.hypot((dx * c + dy * sn) / s.size[0], (dy * c - dx * sn) / s.size[1]);
        return { px, py, dx, dy, i, r, may: dots ? whiteAt(dots, i) : 1 };
      };
      /* The core of the region, solved once: held outside its edge and wherever the mask says so. */
      const free = [], grip = [], start = [];
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const { r, may } = placeOf(x, y), there = r < 1 && may > .5;
          free.push(there ? 1 : 0);
          grip.push(r < core && may > .9 ? 1 : 0);
          start.push(there ? smooth(1 - r) : 0);
        }
      }
      const solved = weightsOf(nx, ny, free, grip, start), cells = [], shares = new Map(), long = sqrt(long2);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const { px, py, dx, dy, i, r, may } = placeOf(x, y);
          const rim = smooth(clamp(min(px, py, size[0] - px, size[1] - py) / (2.5 * T.most)));
          const cloth = T.along * .5 * (r < wide ? smooth(1 - r / wide) : 0) * may;
          const k = ((solved[(y - y0) * nx + x - x0] || 0) * (1 - T.along * .5) + cloth) * rim;
          if (k < .002) continue;
          const u = clamp(((px - hold[0]) * hx + (py - hold[1]) * hy) / long2, 0, 2), out = (dx * hy - dy * hx) / long2;
          const one = k * smooth(clamp(u * 1.25)), two = k * smooth(clamp((u - .15) / 1.35));
          shares.set(i, one + two * .5);
          cells.push([i, one, two, -out * k * smooth(clamp(u)) * hy / long, out * k * smooth(clamp(u)) * hx / long]);
        }
      }
      let steep = 1e-6;
      shares.forEach((v, i) => {
        const right = i % MAP < MAP - 1 ? abs(v - (shares.get(i + 1) || 0)) / cell[0] : 0;
        const below = i < MAP * (MAP - 1) ? abs(v - (shares.get(i + MAP) || 0)) / cell[1] : 0;
        steep = max(steep, right, below);
      });
      q.most = min(q.T.most, .6 / steep);          // where that falls quickly the picture would fold over itself: such a region moves less
      q.long = long;
      return cells;
    }

    /* What lies on a pair goes with the half that is nearer to its middle. */
    function shareOut(q, pictures) {
      if (q.s.half !== 1 || !q.s.ofBoth.length) return;
      const [x, y] = q.s.other.at;
      const second = bodies.find(({ s }) => s.half === 2 && s.group === q.s.group && s.at[0] === x && s.at[1] === y);
      q.s.ofBoth.forEach((o) => {
        const at = o.outline ? middleOf(o.outline) : middleOfMask(sheetOf(pictures[o.mask]), size);
        const far = [q, second].map(({ s }) => Math.hypot(at[0] - s.at[0], at[1] - s.at[1]));
        (far[1] < far[0] ? second : q).s.rides.push(o);
      });
      q.s.ofBoth = [];
    }
    /* Once the pictures are there. */
    const load = (pictures) => ready || atOnce(loading(pictures));
    /* In pieces (pieces.js). Who needs it before they are all done does it at once, and the rest of the pieces have nothing to do. */
    function* loading(pictures) {
      const there = (o) => !o.mask || pictures[o.mask];
      const has = ({ s }) => there(s) && there(s.cover || {}) && (s.rides || []).every(there);
      if (ready || !items.every(has) || !lists.flat().every(there)) return ready;
      hands.forEach((q) => { q.cells = reachOf(q, pictures); });
      bodies.forEach((q) => shareOut(q, pictures));
      lists[2] = bodies.flatMap((q) => q.s.rides).slice(0, RIDES);          // in the order of their numbers
      for (const q of bodies) {
        const masks = Object.fromEntries(q.s.rides.filter((o) => o.mask).map((o) => [o.mask, sheetOf(pictures[o.mask])]));
        yield;
        if (ready) return true;
        const work = q.body.loading(q.s.mask ? sheetOf(pictures[q.s.mask]) : null, masks);
        while (!work.next().done) {
          yield;
          if (ready) return true;
        }
      }
      yield;
      if (ready) return true;
      contacts = contactsOf(bodies);
      yield;
      if (ready) return true;
      cloths.forEach((q) => {
        const { mask } = q.s.cover || {}, m = mask && pictures[mask] ? sheetOf(pictures[mask]) : null;
        const at = (v, long, many) => clamp(floor(v / long * many), 0, many - 1);
        q.cloth.load(m && ((x, y) => m.data[at(y, size[1], m.height) * m.width + at(x, size[0], m.width)]));
      });
      const sheet = pinned ? yield* layersOf(lists, size, pictures) : null;
      if (ready) return true;
      layers = sheet || layers;
      ready = true;
      bodies.map((q) => easedNote(q.s, q.body)).filter(Boolean).forEach(note);
      return ready;
    }
    const stopHand = (q) => {
      q.chain.reset();
      q.now = [[0, 0], [0, 0]];
    };
    /* world, all of it optional: gravity [x, y], which way weight pulls on the picture's surroundings now; figure [x, y, angle], how
       the host has moved and turned the whole picture (about `about`), and, fourth, how far the figure has turned about itself, its
       front towards the right; anchors { name: [x, y, angle, turned] }, the same for a part that the
       host carries; placed, offset: the puppet's; life: what the body does that is not drawn (life.js), dots: how large it is
       seen. */
    function step(dt, pose, body, breath, calm, push = [0, 0], world = {}) {
      if (calm) trunk.slow = null;
      else trunkNow(dt, pose, body, push, world);
      if (calm) contacts.forEach((c) => c.restart());
      else contacts.forEach((c) => c.step(dt));
      bodies.forEach((q) => {
        if (calm) {
          q.body.restart();
          q.came = null; q.laughs = 0;
          return;
        }
        const [to, seen] = carry(q, ...laughedFor(q, dt, pose, body), push, world), passed = passOn(q, dt);
        to[0] += passed[0];
        to[1] += passed[1];
        const lifted = world.life ? 1 - world.life.breath * shownMore(q.body.half, world.dots) * num(q.s.inputs.breath, 1) : 1;
        q.body.step(dt, to, (world.gravity || drawnPull).map((v) => v * lifted), seen);
      });
      if (!calm) contacts.forEach((c) => c.part());
      cloths.forEach(({ cloth }) => (calm ? cloth.restart() : cloth.step(dt)));
      hands.forEach((q) => {
        if (calm) {
          stopHand(q);
          return;
        }
        const { s, T, hold } = q;
        const [x, y, a] = carried(T.on, hold, f, size, pose, body, s.inputs, push);
        const dx = s.at[0] - hold[0], dy = s.at[1] - hold[1];
        const hangs = [a * dy * T.hang, -a * dx * T.hang - breath * T.breath * num(s.inputs.breath, 1)];
        const [one, two] = q.chain.step(dt, [x * T.gain[0], y * T.gain[1]], hangs);
        q.now = [one.map((n) => nearing(n, q.most * .7)), two.map((n) => nearing(n, q.most * .5))];
      });
      return items.map((q) => q.now);
    }
    /* The two springs of a region, written into the map: what gets longer gets narrower by as much. */
    function drawHand(q, d) {
      const [[ax, ay], [bx, by]] = q.now;
      if (abs(ax) + abs(ay) + abs(bx) + abs(by) < .01) return;
      moved = true;
      const hx = q.s.at[0] - q.hold[0], hy = q.s.at[1] - q.hold[1];
      const longer = clamp(((ax * .4 + bx) * hx + (ay * .4 + by) * hy) / (q.long * q.long), -.3, .3) * q.long;
      const thin = longer / (1 + max(0, longer / q.long));
      q.cells.forEach(([i, one, two, sx, sy]) => {
        d[i * 2] += ax * one + bx * two + thin * sx;
        d[i * 2 + 1] += ay * one + by * two + thin * sy;
      });
    }
    /* What is seen at a place came from where the shift was a little different: looked up once more, lines keep their distance. */
    function lookAgain(q, d, from) {
      q.cells.forEach(([i]) => {
        const x = clamp(i % MAP - from[i * 2] / cell[0], 0, MAP - 1.001);
        const y = clamp(floor(i / MAP) - from[i * 2 + 1] / cell[1], 0, MAP - 1.001);
        const x1 = floor(x), y1 = floor(y), u = x - x1, v = y - y1, j = (y1 * MAP + x1) * 2, below = j + MAP * 2;
        for (let n = 0; n < 2; n++) {
          const upper = from[j + n] * (1 - u) + from[j + 2 + n] * u, lower = from[below + n] * (1 - u) + from[below + 2 + n] * u;
          d[i * 2 + n] = upper * (1 - v) + lower * v;
        }
      });
    }
    /* The map of this moment: for every place of the picture, how far what is seen there has come. */
    function draw() {
      const d = map.data;
      /* While everything is at rest, wherever that is, the map stays as it is. */
      const state = hands.length ? '' : items.map((q) => q.body || q.cloth).map((o) => o.moved + ':' + o.now[1][1]).join();
      if (ready && state && state === shown) return map;
      shown = ready ? state : '';
      if (moved) {
        d.fill(0);
        map.far = 0;
        if (map.deep) map.deep.data.fill(0);
        own1.forEach((m) => {
          m.data.fill(0);
          m.deep.data.fill(0);
          m.far = 0;
        });
      }
      moved = false;
      if (!ready) return map;
      hands.forEach((q) => drawHand(q, d));
      if (moved) {
        const from = d.slice();
        hands.forEach((q) => lookAgain(q, d, from));
      }
      bodies.filter((q) => !q.worn || own1.has(q.s.name)).concat(cloths).forEach((q) => {
        const o = q.body || q.cloth;
        if (!o.moved) return;
        moved = true;
        o.write(own1.get(q.s.name) || map);
      });
      map.turn++;
      if (map.deep) map.deep.turn = map.turn;
      own1.forEach((m) => { m.turn = m.deep.turn = map.turn; });
      return map;
    }
    /* What a hand does to one half of a pair goes through the ribs to the other, a little: as a jolt of what carries it. */
    const PASSES = .16, PASSED = .035;          // how much of the way, and in how many seconds
    function passOn(q, dt) {
      const to = [0, 0], was = q.passed || to;
      pressing.forEach((h) => {
        if (!q.s.half || q.s.front || h.on.has(q) || ![...h.on].some((o) => o.s.group === q.s.group)) return;
        const long = Math.hypot(...h.way) || 1, much = min(long, .45 * q.body.reach) / long * PASSES;          // a hand that goes further takes nothing more along
        to[0] -= h.way[0] * much;
        to[1] -= h.way[1] * much;
      });
      const k = 1 - exp(-dt / PASSED);
      q.passed = was.map((v, n) => (abs(to[n] - v) < .01 ? to[n] : v + (to[n] - v) * k));
      return q.passed;
    }
    const nameOf = ({ s }) => s.group || s.name || s.kind, once = (names) => names.filter((v, i) => names.indexOf(v) === i);
    /* A hand at a place of the picture: on every body that lies there. */
    function press(o) {
      const got = reachedBy(bodies, o).map((q) => ({ q, hand: q.body.press(o) })).filter((x) => x.hand), first = got[0] && got[0].q, one = { on: new Set(got.map(({ q }) => q)), way: [0, 0] };
      return {
        /* Where on the part it is, from its middle, as shares of its half size. */
        from: first && first.s.at && first.s.size ? [0, 1].map((n) => (o.at[n] - first.s.at[n]) / first.s.size[n]) : [0, 0],
        on: once(got.map(({ q }) => nameOf(q))), most: max(0, ...got.map(({ q }) => q.body.reach)),
        to(v) {
          got.forEach(({ hand, q }) => {
            hand.to(v);
            if (o.most) one.way = [num(v[0]) * q.body.reach, num(v[1]) * q.body.reach];
            else one.way = [num(v[0]), num(v[1])];
          });
          if (got.length) pressing.add(one);
        },
        free() {
          got.forEach(({ hand }) => hand.free());
          pressing.delete(one);
        }
      };
    }
    return {
      items, map, load, loading, step, draw, press, mapFor: (name) => own1.get(name) || null,
      get ready() { return ready; },
      /* How far the halves of every pair are apart now, in dots, below 0 where one is in the other. */
      get gaps() { return contacts.flatMap((c) => c.gaps()); },
      /* How far each body is from how it was drawn, in dots of the picture. */
      get swings() { return bodies.map((q) => ({ on: nameOf(q), name: q.s.name || '', way: q.body.far })); },
      get ripples() { return bodies.some((q) => q.body.ripples); },
      reset() {
        trunk.slow = null;
        hands.forEach(stopHand);
        contacts.forEach((c) => c.restart());
        bodies.forEach((q) => { q.body.restart(); q.came = null; q.laughs = 0; });
        cloths.forEach((q) => q.cloth.restart());
      },
      /* What lies before and behind the soft parts, as one sheet (layersOf), and where the stiff pieces are now: middle, turn, way. */
      get layers() { return layers; },
      get rides() { return bodies.flatMap((q) => q.body.rides).slice(0, RIDES); },
      get marks() { return bodies.flatMap((q) => q.body.marks).slice(-MARKED); },
      /* A blow at a place of the picture: on every body that lies there. Gives their names. */
      hit(o) { return once(reachedBy(bodies, o).filter((q) => q.body.hit(o)).map(nameOf)); }
    };
  }

  /* How far it may turn, against the clock and with it: what the file says, and where it would touch a stop, a circle [x, y, r] or a
     thick line [x, y, x, y, r]. In a flat picture a thing that turns about a point meets a stop at one angle, so that is looked for
     once. What lies on a stop as it is drawn may go no deeper. */
  function limitsOf(b, len, dir, most) {
    const { limit, stops = [] } = b.spring, wide = num(b.wide) / 2, wideTip = num(b.wide2) / 2 || wide;
    /* Along it, from where it hangs; and how finely the angle is looked for. */
    const places = [.25, .4, .55, .7, .85, 1], nearer = .004;
    /* How far a place along it is from a stop when it has turned by an angle, below 0 inside. */
    const roomAt = (stop, along, angle) => {
      const c = cos(angle), s = sin(angle), x = b.at[0] + (dir[0] * c - dir[1] * s) * len * along;
      const y = b.at[1] + (dir[0] * s + dir[1] * c) * len * along;
      const [x0, y0] = stop, line = stop.length > 3, dx = line ? stop[2] - x0 : 0, dy = line ? stop[3] - y0 : 0;
      const t = clamp(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1));
      return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) - stop[stop.length - 1] - wide - (wideTip - wide) * along;
    };
    return [-1, 1].map((way, n) => {
      let far = min(most, limit ? limit[n] * PI / 180 : most);
      stops.forEach((stop) => places.forEach((along) => {
        const atRest = min(0, roomAt(stop, along, 0)) - 1e-6;
        for (let angle = 0; angle < far; angle += nearer) {
          if (roomAt(stop, along, way * (angle + nearer)) < atRest) {
            far = angle;
            break;
          }
        }
      }));
      return far;
    });
  }
  /* The same for a piece that is cut out (bones.js): its turn about `at`, how much longer it gets, and how much further the tip has
     turned. */
  function swingOf(b, f, size) {
    const len = Math.hypot(b.tip[0] - b.at[0], b.tip[1] - b.at[1]), dir = [(b.tip[0] - b.at[0]) / len, (b.tip[1] - b.at[1]) / len];
    const T = tuned(b.spring, len), chain = chainOf(T), long = len > f.head.h * .5;
    const most = T.most / len, mostLonger = most * (long ? .15 : .3);
    const ends = b.spring.limit || b.spring.stops ? limitsOf(b, len, dir, most) : null, endOf = (a) => ends[a < 0 ? 0 : 1];
    const across = (p) => (p[1] * dir[0] - p[0] * dir[1]) / len;
    return {
      reset() { chain.reset(); },
      step(dt, pose, body, push) {
        const [x, y, a] = carried(T.on, b.at, f, size, pose, body, b.spring.inputs, push);
        const hangs = [a * len * dir[1] * T.hang, -a * len * dir[0] * T.hang];
        const [one, tip] = chain.step(dt, [x * T.gain[0], y * T.gain[1]], hangs);
        const turn = nearing(across(one), most), longer = nearing((one[0] * dir[0] + one[1] * dir[1]) / len, mostLonger);
        const further = nearing(across(tip), most * .7);
        if (!ends) return [turn, longer, long ? further : 0];
        /* The tip, too, keeps to its end. */
        const held = nearing(across(one), endOf(across(one))), all = turn + further;
        return [held, longer, long ? (endOf(all) < most ? nearing(all, endOf(all)) - held : further) : 0];
      }
    };
  }

  const plainsOf = (v) => (Array.isArray(v) ? v : []).filter(plain);
  /* Shapes from a file: outlines of points, or masks. What is more than there is room for is left out, and said. */
  const CORNERS = 60;
  function cleanShapes(raw, point, images, note = () => {}) {
    const given = plainsOf(raw);
    if (given.length > RIDES) note(`more than ${RIDES} pieces lie on or beside a soft region: the rest is left out`);
    return given.slice(0, RIDES).map((o) => {
      if (Array.isArray(o.outline) && o.outline.length > CORNERS) note(`an outline has more than ${CORNERS} points: the rest is left out`);
      const outline = Array.isArray(o.outline) ? o.outline.slice(0, CORNERS).map(point).filter(Boolean) : [];
      return {
        outline: outline.length > 2 ? outline : null,
        mask: typeof o.mask === 'string' && own(images, o.mask) ? o.mask : '',
        hold: point(o.hold)
      };
    }).filter((o) => o.outline || o.mask);
  }
  /* Regions from a file. A body may leave its place and size to its mask; hold is a side of it, 'behind' or a point; fold and floor two
     points. rides: what lies on it as a stiff piece, an outline of points or a mask, and where that hangs. */
  function cleanSofts(raw, point, images, note) {
    /* A pair is two regions: what is said of both, then what is said of each. Never twins: the second is a little slower. Where one lies before the other it is the front
       one that is slower (OWN_TIME in region.js), whichever of them that is: both at once would make the two alike one way round and strangers the other. */
    const sized = (o) => plain(o) && point(o.at) && Array.isArray(o.size) && num(o.size[0]) > 1 && num(o.size[1]) > 1;
    /* A character that was read before and written down again has its halves apart already: they stay the pair they are. */
    const isHalf = (s) => own(SOFT_BODIES, s.kind) && (s.half === 1 || s.half === 2) && typeof s.group === 'string' && s.group && sized(s) && sized(s.other);
    const inPair = (s) => isHalf(s) && plainsOf(raw).some((q) => isHalf(q) && q.group === s.group && q.half === 3 - s.half);
    const halvesOf = (s) => {
      if (inPair(s)) {
        const { at, size, turn } = s.other;
        return [Object.assign({}, s, { group: s.group.slice(0, 40), other: { at: point(at), size: [size[0], size[1]], turn: num(turn) } })];
      }
      if (!Array.isArray(s.pair) || !own(SOFT_BODIES, s.kind)) return [Object.assign({}, s, { half: 0 })];
      const two = plainsOf(s.pair).slice(0, 2).filter(sized);
      if (two.length < 2) {
        note('a pair left out: each of the two needs at and size');
        return [];
      }
      const group = typeof s.name === 'string' && s.name ? s.name.slice(0, 40) : s.kind;
      const places = two.map((o) => ({ at: point(o.at), size: [o.size[0], o.size[1]], turn: num(o.turn, num(s.turn)) }));
      /* Where it hangs from is said of each half, or once for both. */
      return two.map((o, n) => Object.assign({}, s, { beat: num(s.beat) + (s.front === 1 || s.front === 2 ? 0 : n * 1.2), name: `${group}-${n + 1}` }, o, places[n], {
        group, half: n + 1, other: places[1 - n], fold: null, rides: o.rides, ofBoth: n ? null : s.rides
      }));
    };
    const lineOf = (v) => (Array.isArray(v) && point(v[0]) && point(v[1]) ? [point(v[0]), point(v[1])] : null);
    const holdOf = (s) => point(s.hold) || (own(SIDES, s.hold) || s.hold === 'behind' ? s.hold : SOFT_BODIES[s.kind].hold);
    const softs = plainsOf(raw).flatMap(halvesOf).map((s) => {
      if (s.kind === 'cloth') return cleanCloth(s, point, images, note);
      const size = Array.isArray(s.size) && num(s.size[0]) > 1 && num(s.size[1]) > 1 ? [s.size[0], s.size[1]] : null;
      const place = {
        at: point(s.at), size, turn: num(s.turn), beat: clamp(num(s.beat), 0, 3),
        mask: typeof s.mask === 'string' && own(images, s.mask) ? s.mask : ''
      };
      const placed = place.at && size;
      if (own(SOFT_BODIES, s.kind)) {
        if (!placed && !place.mask) {
          note('a soft region left out: it needs at and size, or a mask');
          return null;
        }
        return Object.assign(cleanBody(s), place, {
          name: typeof s.name === 'string' ? s.name.slice(0, 40) : '', group: s.half ? s.group : '', half: s.half || 0,
          other: s.half ? s.other : null, dressed: typeof s.dressed === 'boolean' ? s.dressed : s.material !== undefined,
          hold: holdOf(s), fold: lineOf(s.fold), floor: lineOf(s.floor), rides: cleanShapes(s.rides, point, images, note),
          ofBoth: s.half ? cleanShapes(s.ofBoth, point, images, note) : []
        }, s.half && (s.front === 1 || s.front === 2) ? { front: s.front } : {}, num(s.anchor) ? { anchor: clamp(num(s.anchor), -180, 180) } : {}, s.half && num(s.tied) > 0 ? { tied: min(num(s.tied), TIED_MOST) } : {});
      }
      const spring = cleanSpring(s);
      if (!spring || !placed) {
        note('a soft region left out: it needs a kind, at and size');
        return null;
      }
      return Object.assign(spring, place, { hold: point(s.hold) });
    }).filter(Boolean);
    /* What is worn over a part holds it too, when the part itself says nothing of that. */
    softs.filter((s) => s.cloth).forEach((c) => softs.forEach((s) => {
      if (!s.body || s.dressed || !liesUnder(c, s)) return;
      s.material = c.material;
      s.dressed = true;          // of two cloths the first
    }));
    /* A pair is one region, and is left out whole. Cloths are counted by themselves. */
    let regions = 0, cloths = 0;
    const kept = softs.filter((s) => {
      if (s.cloth) return ++cloths <= SOFTS;
      if (s.half !== 2) regions++;
      return regions <= SOFTS;
    });
    if (regions > SOFTS) note(`more than ${SOFTS} soft regions: the rest is left out`);
    if (cloths > SOFTS) note(`more than ${SOFTS} cloths: the rest is left out`);
    if (kept.flatMap((s) => (s.rides || []).concat(s.ofBoth || [])).length > RIDES) {
      note(`more than ${RIDES} stiff pieces on all soft regions: the rest bends with them`);
    }
    const isThere = (over) => kept.some((s) => s.body && liesUnder({ over }, s));
    kept.filter((s) => s.cloth).forEach((c) => {
      c.over.filter((name) => !isThere([name])).forEach((name) => note(`a cloth lies over "${name}", but no soft part is called that`));
      if (!c.over.length && !isThere([])) note('a cloth lies over nothing: there is no soft part');
    });
    return kept;
  }
