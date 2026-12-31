  /* ---- Springs: a soft body that moves the points of a mesh ----
     Based on: the body of bodies.js, whose grid is read here for each point by cubic B-splines (Sigg and Hadwiger, 2005), so a mesh finer than the grid has no
     creases. Forwards: a point asks how far it goes, so nothing has to be turned round as for a picture that is bent. Own code.
     For a character of separate parts. It moves the points it is given and nothing else: an arm, a strap or a waistband that is another part stands still
     because it is not in the list. It draws nothing and keeps nothing of the mesh but where its points lie.

       const soft = softMesh({ regions, size: [1024, 1536], gravity: [0, 1], head: 210, masks: {} });      // regions: as `soft` in a file (docs/parts/stage.soft.md)
       const chest = soft.on(points), shirt = soft.on(others, .9);        // [[x, y, depth], …] or one row of numbers in threes; .9: how much of it that part takes
       soft.step(dt, place, pull);                                       // once a picture, then read:
       chest.shift                                                       // dx, dy, dz for each point, in dots of the picture; dz towards us
       chest.light                                                       // one number for each point: above 0 lighter, below 0 darker

     The points lie as in the picture, at rest, and so do the shifts: add them before the bone moves the point, or turn them with the bone and add them after.
     The depth of a point is not needed here: dz comes on top of it.
     place: where what carries it is now. [x, y, angle]: how far the place where it hangs has come, in dots, and its turn. Or six numbers, the bone's way from
     its rest to now as a canvas has it ([a, b, c, d, e, f]). Or { name: place } when regions hang on different bones, by the name of the region, else by `on`.
     pull: which way weight pulls now, as `gravity`. A bone that stands still moves nothing: only its speeding up and slowing down does, and its tilt.
     soft.touch(name, { at, to, hard, size }), soft.hit(…), soft.press(…): as in the page above; `at` is where the finger is now, on the moved figure.
     soft.marks: the touches of this moment for the light, as paint.js takes them (`dented`), at places of the picture at rest: a part that draws itself
     hands them to the same few lines. soft.rests: nothing moves, so nothing has to be drawn again. soft.restart(): after a cut.
     The same steps give the same numbers. */
  function softMesh({ regions, size, gravity = [0, 1], head = 0, masks = {}, note = () => {} }) {
    const pair = (v) => (Array.isArray(v) && num(v[0], NaN) === v[0] && num(v[1], NaN) === v[1] ? [v[0], v[1]] : null), bodies = cleanSofts(regions, pair, masks, note).filter((s) => s.body).map((s) => ({ s, body: bodyOf(s, size, gravity, head) })), parts = [];
    bodies.forEach(({ s, body }) => body.load(s.mask ? masks[s.mask] : null, {}));
    const placeOf = (p, body) => { if (!Array.isArray(p)) return [0, 0, 0]; if (p.length < 6) return p; const [x, y] = body.held; return [p[0] * x + p[2] * y + p[4] - x, p[1] * x + p[3] * y + p[5] - y, Math.atan2(p[1], p[0])]; };
    const hit = (o) => bodies.filter((q) => q.body.hit(o)).map(({ s }) => s.name || s.kind);
    const press = (o) => { const got = bodies.map((q) => [q.s, q.body.press(o)]).filter((x) => x[1]); return { on: got.map(([s]) => s.name || s.kind), to(v) { got.forEach((x) => x[1].to(v)); }, free() { got.forEach((x) => x[1].free()); } }; }, hands = touchesOf({ hit, press });
    /* Which sixteen places of a grid a point hangs on, and how much on each. Points that no region reaches are left out. */
    function tied(xyz, body) {
      const { w, h, spot, window1 } = body.grid, who = [], base = [], much = [], b = (f) => { const g = 1 - f; return [g * g * g / 6, (4 - 6 * f * f + 3 * f * f * f) / 6, (4 - 6 * g * g + 3 * g * g * g) / 6, f * f * f / 6]; };
      for (let i = 0; i < xyz.length / 3; i++) { const [x, y] = spot(xyz[i * 3], xyz[i * 3 + 1]), l = floor(x), t = floor(y); if (l < 1 || t < 1 || l > w - 3 || t > h - 3) continue; const u = b(x - l), v = b(y - t); let any = 0; for (let k = 0; k < 16; k++) any += window1[(t - 1 + (k >> 2)) * w + l - 1 + (k & 3)]; if (!any) continue; who.push(i); base.push((t - 1) * w + l - 1); for (let k = 0; k < 16; k++) much.push(u[k & 3] * v[k >> 2]); }
      return { who: Int32Array.from(who), base: Int32Array.from(base), much: Float32Array.from(much), step: Int32Array.from({ length: 16 }, (_, k) => (k >> 2) * w + (k & 3)) };
    }
    function read(o) {
      o.shift.fill(0); o.light.fill(0);
      bodies.forEach(({ body }, q) => {
        if (!body.there || !body.moved || !o.share) return; const { field, relief, light, g, lies, depth } = body.grid, c = cos(lies) * g * o.share, s = sin(lies) * g * o.share, up = g * depth * o.share, lit = depth * o.share, { who, base, much, step } = o.ties[q];
        for (let i = 0; i < who.length; i++) { let u = 0, v = 0, z = 0, l = 0; for (let k = 0, m = i * 16; k < 16; k++, m++) { const j = base[i] + step[k], a = much[m]; u += field[j * 2] * a; v += field[j * 2 + 1] * a; z += relief[j] * a; l += light[j] * a; } const e = who[i] * 3; o.shift[e] += u * c - v * s; o.shift[e + 1] += u * s + v * c; o.shift[e + 2] += z * up; o.light[who[i]] += l * lit; }
      });
    }
    return {
      on(points, share = 1) {
        const xyz = typeof points[0] === 'number' ? points : points.flatMap((p) => [p[0], p[1], num(p[2])]), many = floor(xyz.length / 3), o = { share: num(share, 1), shift: new Float32Array(many * 3), light: new Float32Array(many), ties: bodies.map(({ body }) => (body.there ? tied(xyz, body) : null)) }; read(o); parts.push(o); let there = true;
        return { get shift() { return o.shift; }, get light() { return o.light; }, off() { if (there) parts.splice(parts.indexOf(o), 1); there = false; } };
      },
      step(dt, place, pull = gravity) {
        hands.step(dt); bodies.forEach(({ s, body }) => { const p = placeOf(plain(place) ? place[s.name] || place[s.on || SOFT_BODIES[s.kind].on] : place, body); body.step(dt, p, pull, p); }); parts.forEach(read);
      },
      touch: (name, o) => hands.start(name, o), hit, press, get marks() { return bodies.flatMap(({ body }) => (body.there ? body.marks : [])); }, get rests() { return !hands.busy && bodies.every(({ body }) => !body.moved); }, restart() { hands.reset(); bodies.forEach(({ body }) => body.restart()); parts.forEach(read); }
    };
  }
