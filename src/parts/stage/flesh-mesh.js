  /* ---- Springs: a soft body that moves the points of a mesh ----
     Based on: the body of bodies.js, whose grid is read here for each point by cubic B-splines (Sigg and Hadwiger, 2005), so a mesh
     finer than the grid has no
     creases. Forwards: a point asks how far it goes, so nothing has to be turned round as for a picture that is bent. Own code.
     For a character of separate parts. It moves the points it is given and nothing else: an arm, a strap or a waistband that is another
     part stands still because it is not in the list. It draws nothing and keeps nothing of the mesh but where its points lie.

       // regions: as `soft` in a file (docs/parts/stage.soft.md)
       const soft = softMesh({ regions, size: [1024, 1536], gravity: [0, 1], head: 210, masks: {} });
       // points: [[x, y, depth], …] or one row of numbers in threes; .9: how much of it that part takes
       const chest = soft.on(points), shirt = soft.on(others, .9);
       // A character of layers (`layered`): each part names what carries it. The chest, which nothing carries, is not given.
       const one = soft.on(points1, 1, 'chest-1'), top = soft.on(points2, 1, 'shirt');
       soft.step(dt, place, pull);                                       // once a picture, then read:
       chest.shift                                                       // dx, dy, dz for each point, in dots of the picture; dz towards
       us
       chest.light                                                       // one number for each point: above 0 lighter, below 0 darker

     The points lie as in the picture, at rest, and so do the shifts: add them before the bone moves the point, or turn them with the
     bone and add them after. The depth of a point is not needed here: dz comes on top of it.
     place: where what carries it is now. [x, y, angle, turned]: how far the place where it hangs has come, in dots, and its turn; and,
     when it is said, how far the trunk has turned about itself, its front towards the right, so of a pair one comes towards us and
     the other goes away. A pair hangs on the place between the two, and each feels the turn where it is itself. Or six
     numbers, the bone's way from its rest to now as a canvas has it ([a, b, c, d, e, f]). Or { name: place } when regions hang on
     different bones, by the name of the region, else by `on`.
     pull: which way weight pulls now, as `gravity`. A bone that stands still moves nothing: only its speeding up and slowing down does,
     and its tilt. soft.touch(name, { at, to, hard, size }), soft.hit(…), soft.press(…): as in the page above; `at` is where the finger
     is now, on the moved figure.
     soft.marks: the touches of this moment for the light, as paint.js takes them (`shade`), at places of the picture at rest: a part
     that draws itself hands them to the same few lines. soft.rests: nothing moves, so nothing has to be drawn again. soft.restart():
     after a cut. The same steps give the same numbers. */
  function softMesh({
    regions, size, gravity = [0, 1], head = 0, masks = {}, layered = false, note = () => {}
  }) {
    const point = (v) => (Array.isArray(v) && num(v[0], NaN) === v[0] && num(v[1], NaN) === v[1] ? [v[0], v[1]] : null);
    const softs = cleanSofts(regions, point, masks, note);
    const bodies = softs.filter((s) => s.body).map((s) => ({ s, body: bodyOf(Object.assign(s, { layered }), size, gravity, head) }));
    const parts = [], nameOf = (s) => s.group || s.name || s.kind;
    bodies.forEach(({ s, body }) => body.load(s.mask ? masks[s.mask] : null, {}));
    bodies.forEach(({ s, body }) => {
      const { eased = 1, firmed = 1 } = (body.there && body.flesh) || {}, share = (v) => `${round(v * 100)}%`;
      const left = `${share(firmed)} of firm and ${share(eased)} of ripple is left`;
      if (min(eased, firmed) < .9) note(`"${nameOf(s)}" is stiffer than can be reckoned with: ${left}`);
    });
    const contacts = contactsOf(bodies), once = (names) => names.filter((v, i) => names.indexOf(v) === i);
    const cloths = softs.filter((s) => s.cloth).map((s) => {
      const under = bodies.filter((q) => liesUnder(s, q.s)), cloth = clothOf(s, size, under, layered, head);
      const m = s.cover && masks[s.cover.mask];
      const at = (v, long, many) => clamp(floor(v / long * many), 0, many - 1);
      cloth.load(m ? (x, y) => m.data[at(y, size[1], m.height) * m.width + at(x, size[0], m.width)] : null);
      under.forEach((q) => { q.worn = true; });
      return { s, body: cloth };
    });
    /* All that can carry a point. What a point takes when nothing is said: what is seen from outside. */
    const all = bodies.concat(cloths);
    /* Under two cloths a point that names none of them goes with the first. */
    const carries = (q, of) => (of === undefined ? !q.worn : [].concat(of).some((n) => n === q.s.name || n === q.s.group || n === q.s.kind));
    /* A place, or a bone's way as six numbers, as the way of the place where the body is held. */
    const placeOf = (p, body, s) => {
      if (!Array.isArray(p)) return [0, 0, 0];
      if (p.length < 6) return s.other ? besides(s, turnedTo(gravity), [num(p[0]), num(p[1]), num(p[2])], num(p[2]), num(p[3])) : p;
      const [x, y] = body.held;
      return [p[0] * x + p[2] * y + p[4] - x, p[1] * x + p[3] * y + p[5] - y, Math.atan2(p[1], p[0])];
    };
    const hit = (o) => once(reachedBy(bodies, o).filter((q) => q.body.hit(o)).map(({ s }) => nameOf(s)));
    const press = (o) => {
      const got = reachedBy(bodies, o).map(({ s, body }) => ({ s, hand: body.press(o) })).filter((q) => q.hand);
      return {
        on: once(got.map(({ s }) => nameOf(s))),
        to(v) { got.forEach((q) => q.hand.to(v)); },
        free() { got.forEach((q) => q.hand.free()); }
      };
    };
    const hands = touchesOf({ hit, press });

    /* A cubic B-spline: how much each of four neighbours counts, a share f past the second. */
    const spline = (f) => {
      const g = 1 - f;
      return [g * g * g / 6, (4 - 6 * f * f + 3 * f * f * f) / 6, (4 - 6 * g * g + 3 * g * g * g) / 6, f * f * f / 6];
    };
    /* Which sixteen places of a grid a point hangs on, and how much on each. Points that no region reaches are left out. */
    function tied(xyz, body, taken) {
      const { w, h, spot, shows } = body.grid, who = [], base = [], much = [];
      for (let i = 0; i < xyz.length / 3; i++) {
        const [x, y] = spot(xyz[i * 3], xyz[i * 3 + 1]), left = floor(x), top = floor(y);
        if (left < 1 || top < 1 || left > w - 3 || top > h - 3) continue;
        const first = (top - 1) * w + left - 1;
        let any = 0;
        for (let k = 0; k < 16; k++) any += shows[first + (k >> 2) * w + (k & 3)];
        if (!any || (taken && taken[i])) continue;
        if (taken) taken[i] = 1;
        const acrossX = spline(x - left), acrossY = spline(y - top);
        who.push(i);
        base.push(first);
        for (let k = 0; k < 16; k++) much.push(acrossX[k & 3] * acrossY[k >> 2]);
      }
      const step = Int32Array.from({ length: 16 }, (_, k) => (k >> 2) * w + (k & 3));
      return { who: Int32Array.from(who), base: Int32Array.from(base), much: Float32Array.from(much), step };
    }
    /* Where several bodies reach a point it is carried by a blend of them, never by their sum: how much of each shows there, together never
       more than all of it. */
    function blended(xyz, ties) {
      const sum = new Float32Array(floor(xyz.length / 3));
      ties.forEach((tie, n) => {
        if (!tie) return;
        const { shows } = all[n].body.grid, { who, base, much, step } = tie;
        for (let i = 0; i < who.length; i++) for (let k = 0, m = i * 16; k < 16; k++, m++) sum[who[i]] += shows[base[i] + step[k]] * much[m];
      });
      return sum.map((v) => 1 / max(1, v));
    }
    function read(o) {
      o.shift.fill(0);
      o.light.fill(0);
      all.forEach(({ body }, n) => {
        if (!o.ties[n] || !body.moved || !o.share) return;
        const { field, relief, light, g, lies, depth } = body.grid, { who, base, much, step } = o.ties[n];
        const c = cos(lies) * g * o.share, s = sin(lies) * g * o.share, up = g * depth * o.share, lit = depth * o.share;
        for (let i = 0; i < who.length; i++) {
          let u = 0, v = 0, z = 0, bright = 0;
          for (let k = 0, m = i * 16; k < 16; k++, m++) {
            const j = base[i] + step[k], a = much[m];
            u += field[j * 2] * a;
            v += field[j * 2 + 1] * a;
            z += relief[j] * a;
            bright += light[j] * a;
          }
          const e = who[i] * 3, part = o.blend[who[i]];
          o.shift[e] += (u * c - v * s) * part;
          o.shift[e + 1] += (u * s + v * c) * part;
          o.shift[e + 2] += z * up * part;
          o.light[who[i]] += bright * lit * part;
        }
      });
    }

    function on(points, share = 1, of = undefined) {
      const xyz = typeof points[0] === 'number' ? points : points.flatMap((p) => [p[0], p[1], num(p[2])]);
      const many = floor(xyz.length / 3);
      const taken = of === undefined ? new Uint8Array(many) : null;
      const ties = all.map((q) => (q.body.there && carries(q, of) ? tied(xyz, q.body, q.s.cloth ? taken : null) : null));
      const o = { share: num(share, 1), shift: new Float32Array(many * 3), light: new Float32Array(many), ties, blend: blended(xyz, ties) };
      let there = true;
      read(o);
      parts.push(o);
      return {
        get shift() { return o.shift; },
        get light() { return o.light; },
        off() {
          if (there) parts.splice(parts.indexOf(o), 1);
          there = false;
        }
      };
    }
    function step(dt, place, pull = gravity) {
      hands.step(dt);
      contacts.forEach((c) => c.step(dt));
      bodies.forEach(({ s, body }) => {
        const names = [s.name, s.group, s.on || SOFT_BODIES[s.kind].on];
        const p = placeOf(plain(place) ? place[names.find((n) => n && place[n])] : place, body, s);
        body.step(dt, p, pull, p);
      });
      contacts.forEach((c) => c.part());
      cloths.forEach(({ body }) => body.step(dt));
      parts.forEach(read);
    }
    function restart() {
      hands.reset();
      contacts.forEach((c) => c.restart());
      all.forEach(({ body }) => body.restart());
      parts.forEach(read);
    }
    return {
      on, step, hit, press, restart,
      touch: (name, o) => hands.start(name, o),
      get marks() { return bodies.flatMap(({ body }) => (body.there ? body.marks : [])); },
      get rests() { return !hands.busy && all.every(({ body }) => !body.moved); }
    };
  }
