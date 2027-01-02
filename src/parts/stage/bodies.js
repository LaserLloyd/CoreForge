  /* ---- Springs: one soft part of a picture as a body of its own ----
     Based on: a height field over the picture for the shape (thickness as a dome over the distance to the edge), the elastic grid of
     flesh.js for the movement, and inverse warping by a field of shifts (warp.js). What comes forward is magnified by the slope of
     its height, as a lens does (parallax to the first order). Own code. This file lays a small grid over the part, works out from its
     shape what flesh.js wants to know, and turns what comes back into shifts. It knows no up or down: which way weight pulls comes
     from outside, and the picture was drawn with that weight on it. So what is drawn is only how far it is from how it hangs there: a
     figure that stands still is its picture, dot for dot.

       const b = bodyOf(region, size, [0, 1]); b.load(mask);
       b.step(dt, [x, y, angle], [gx, gy]);      // how far what carries it has come since the picture, in dots, and the pull now
       b.write(map);                             // adds its shifts and its light to the map of the whole picture
       b.hit({ at, to, size, hard });  b.press({ at, size }) → { to, free }

     The grid itself is laid along the pull the picture was drawn with, so a part swings the same whichever way up it was drawn.
     The part is what `size` or the mask says, and its drawn outline lies on that edge: so the outline is carried most of the way, and
     the movement fades out in a ring around it. Only where it is attached it is held: above it (seen from its weight), and on the side
     that `hold` names. There it fades out within. */
  /* How many dots of nothing a stiff piece may bring in from the rim of the picture, where its last row goes on. */
  const RIM = 16;
  const STAYS = [0, 0, 0, 0, 0];          // a stiff piece that does not move
  const WHOLE = 1.3;          // one that lies before or behind another is a thing of its own: a hand takes the whole of it along, as wide as this share of half its width, and the dent stays where the finger is
  const SWING_KEPT = .4;          // seconds: how long the way it swings is remembered
  const FORWARD = .5;          // how much further towards us it comes when it gets broader, as a share of that
  const FILLS = 2;          // how often room is made and filled in one step
  const SWELL = .35;          // seconds until what stays low counts as sunk for good
  const RIDE_TURN = .3;          // the most a stiff piece turns, in radians
  const RIM_NEAR = .6;          // from which share of the way to the rim on that is done, little by little
  const RIM_BAND = 3.2;          // over how many times the way inwards that runs out at the rim of the picture
  const PULL_SEEN = 5.5;          // how much more than it is a change of the pull counts, to be seen in a small tilt
  /* What is said of a part whose links are stiffer than its steps can follow: '' when all of them are kept. */
  function easedNote(s, { there, flesh }) {
    const { eased = 1, firmed = 1 } = (there && flesh) || {}, share = (v) => `${round(v * 100)}%`;
    return min(eased, firmed) < .9 ? `"${s.group || s.name || s.kind}" is stiffer than can be reckoned with: ${share(firmed)} of firm and ${share(eased)} of ripple is left` : '';
  }
  function bodyOf(s, size, drawn = [0, 1], headH = 0) {
    let region = null, dents = null;
    /* Of the grid: how far each place goes (x, y), how high it comes, the same with the dents, how light it is. */
    let field, high, pressed, light, room;
    /* The same field as a picture or a mesh can show it, without folding over itself; and what turns it round (warp.js). */
    let visible, unfold, show;
    let before = null, movedBefore = false, pushed = false;          // the same before something beside it pushed it away (aside)
    /* What carries it: before, how fast, where the body feels it, where it is seen. */
    let was = null, speed = [0, 0, 0], place1 = [0, 0, 0, 0], seen = [0, 0, 0];
    let ways = null, moved = false, turn = 0, middle = [0, 0, 0], lowFor = 0, passed = 0;          // lowFor: how low it has been for a while
    let jolt = [0, 0], leans = [0, 0];

    const load = (...given) => atOnce(loading(...given));
    function* loading(mask, masks = {}) {
      region = null;
      const found = yield* regionIn(s, size, drawn, headH, mask, masks);
      if (!found) return;
      region = found;
      const { w, h } = region;
      field = new Float32Array(w * h * 2);
      visible = new Float32Array(w * h * 2);
      before = new Float32Array(w * h * 2);
      unfold = unfoldOf(w, h, region.shows, region.tightest);
      high = new Float32Array(w * h);
      light = new Float32Array(w * h);
      pressed = new Float32Array(w * h);
      room = new Float32Array(w * h);
      show = showerOf(region, size);
      dents = dentsOf(region);
      restart();
    }
    const ridesAtRest = () => region.rides.forEach((o) => { o.now = [o.mid[0], o.mid[1], 0, 0, 0]; });
    /* As the picture has it. */
    function restart() {
      was = null;
      speed = [0, 0, 0];
      place1 = [0, 0, 0, 0];
      jolt = [0, 0];
      leans = [0, 0];
      middle = [0, 0, 0];
      lowFor = 0;
      pushed = false;
      ways = { angle: 0, far: 0, along: 0, aslant: 0 };
      moved = false;
      if (!region) return;
      dents.clear(true);          // a hand that lies on it stays
      ridesAtRest();
      region.flesh.reset();
      field.fill(0);
      visible.fill(0);
      high.fill(0);
      light.fill(0);
    }

    /* What comes back from the grid, made ready to be looked up. */
    function ready() {
      pushed = false;
      if (!gather()) {
        if (moved) {
          field.fill(0);
          visible.fill(0);
          high.fill(0);
          light.fill(0);
          ridesAtRest();
        }
        moved = false;
        middle = [0, 0, 0];
        lowFor = 0;
        return;
      }
      moved = true;
      lookWhere();
      magnify();
      for (let turn1 = 0; turn1 < FILLS; turn1++) keepFull();
      lean();
      sag();
      if (region.ground) keepToGround();
      if (dents.any) {
        addDents();
        magnify();
      } else pressed.fill(0);
      for (let i = 0; i < pressed.length; i++) pressed[i] += high[i];
      unfold(field, visible);
      region.rides.forEach(carryRide);
    }
    /* What is seen gives way to something beside it: lists of how much each place does, how much of each list, and the way, on the grid.
       Without a list it is again as it was; with one after another it gives way to all of them. */
    function aside(lists, much, x, y) {
      const kept = pushed;
      if (pushed && !lists) {
        visible.set(before);
        moved = movedBefore;
        pushed = false;
        if (moved) region.rides.forEach(carryRide);
        else ridesAtRest();
      }
      if (!lists) return;
      if (!kept) {
        before.set(visible);
        movedBefore = moved;
      }
      field.set(visible);
      lists.forEach((list, n) => {
        if (much[n]) for (let i = 0; i < list.length; i++) {
          field[i * 2] += list[i] * much[n] * x;
          field[i * 2 + 1] += list[i] * much[n] * y;
        }
      });
      pushed = moved = true;
      unfold(field, visible);
      region.rides.forEach(carryRide);
    }
    /* How far every place goes. False when nothing does. */
    function gather() {
      const { w, h, g, shows, part, seam, flesh } = region, at = flesh.at, sum = [0, 0, 0];
      let far = 0, all = 0;
      for (let i = 0; i < w * h; i++) {
        const k = shows[i];
        if (!k) continue;
        const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2];
        field[i * 2] = x * k;
        field[i * 2 + 1] = y * k;
        pressed[i] = high[i] = z * k;
        far = max(far, abs(x), abs(y), abs(z));
        if (!part[i]) continue;
        all++;
        sum[0] += field[i * 2];
        sum[1] += field[i * 2 + 1];
        sum[2] += high[i];
      }
      if (!far && !dents.any) return false;
      middle = sum.map((v) => v / max(1, all) * g);
      if (seam) smoothSeam(seam, w);
      return true;
    }
    function addDents() {
      const { w, h, shows } = region;
      for (let i = 0; i < w * h; i++) {
        if (!shows[i]) continue;
        const shift = dents.shiftAt(i % w, floor(i / w), i);
        field[i * 2] += shift[0] * shows[i];
        field[i * 2 + 1] += shift[1] * shows[i];
        pressed[i] = shift[2] * shows[i];
      }
    }
    /* The two halves part in the body, but what is drawn over the fold, a neckline or a hem, has no kink there. */
    function smoothSeam(seam, w) {
      const x = evened(field.filter((_, i) => i % 2 === 0), w, 5), y = evened(field.filter((_, i) => i % 2 === 1), w, 5);
      for (let i = 0; i < seam.length; i++) {
        if (!(seam[i] > .02)) continue;
        field[i * 2] += seam[i] * (x[i] - field[i * 2]);
        field[i * 2 + 1] += seam[i] * (y[i] - field[i * 2 + 1]);
      }
    }
    /* Which way it has been swinging lately, as an angle, and how far, squared. A way and its opposite are the same, so twice the angle
       is what is summed; without any it is the way of the pull. */
    function lookWhere() {
      const { half, down } = region, [x, y] = middle, keep = exp(-passed / SWING_KEPT);
      ways.far = max(ways.far * keep, x * x + y * y);
      ways.along = ways.along * keep + (x * x - y * y) * (1 - keep);
      ways.aslant = ways.aslant * keep + 2 * x * y * (1 - keep);
      const pull = .0005 * half * half, [a, b] = down[0] || down[1] ? down : [0, 1];
      ways.angle = Math.atan2(ways.aslant + pull * 2 * a * b, ways.along + pull * (a * a - b * b)) / 2;
    }
    /* There is always as much of it. Thrown against what holds it, it is first given room there (unfold), and what it still loses in
       length it gains in width: how much, follows from its area, which grows evenly with the width it is given. The other way round it
       gets slimmer. It gets broader across the way it has gone. */
    function keepFull() {
      const { w, h, g, half, part, swells, about: [midX, midY] } = region;
      unfold(field, visible, true);
      field.set(visible);
      const acrossX = -sin(ways.angle), acrossY = cos(ways.angle);
      const swelling = room.fill(0);
      for (let y = 0, i = 0; y < h; y++) {
        for (let x = 0; x < w; x++, i++) if (swells[i]) swelling[i] = ((x - midX) * acrossX + (y - midY) * acrossY) * swells[i];
      }
      let area = 0, gains = 0, all = 0;
      for (let i = 0; i < part.length - w; i++) {
        const b = i + 1, c = i + w, d = c + 1, inside = part[i] + part[b] + part[c] + part[d];
        if (!inside) continue;
        /* The area of a square of the grid where it is now, by its two diagonals; and what it gains for each bit of width. */
        const x1 = 1 + field[d * 2] - field[i * 2], y1 = 1 + field[d * 2 + 1] - field[i * 2 + 1];
        const x2 = field[c * 2] - field[b * 2] - 1, y2 = 1 + field[c * 2 + 1] - field[b * 2 + 1];
        const one = swelling[d] - swelling[i], two = swelling[c] - swelling[b];
        area += inside * (x1 * y2 - y1 * x2) / 2;
        gains += inside * (one * (acrossX * y2 - acrossY * x2) + two * (acrossY * x1 - acrossX * y1)) / 2;
        all += inside;
      }
      const much = clamp((all - area) / max(gains, all * .05), -.5, 2) * smooth(clamp(sqrt(ways.far) / half / .04));
      for (let i = 0; i < swells.length; i++) {
        if (!swells[i]) continue;
        const k = much * swelling[i];
        field[i * 2] += k * acrossX;
        field[i * 2 + 1] += k * acrossY;
        high[i] += FORWARD * much * half / g * swells[i] * swells[i];          // and it comes forward by a share of that
      }
    }
    /* What stays low for a while sinks into itself and gets broader for good; on the ground at once. */
    function sag() {
      const { half, across, shows, ground, down } = region, low = middle[1] / half * 2;
      lowFor += (low - lowFor) * (1 - exp(-passed / SWELL));
      if (!down[0] && !down[1]) return;
      const much = Math.tanh(ground ? low : lowFor) / 2;
      if (much) for (let i = 0; i < across.length; i++) field[i * 2] += much * across[i] * shows[i];
    }
    function keepToGround() {
      const { way: [a, b], much } = region.ground;
      for (let i = 0; i < much.length; i++) {
        const k = (field[i * 2] * a + field[i * 2 + 1] * b) * (much[i] - 1);
        field[i * 2] += k * a;
        field[i * 2 + 1] += k * b;
      }
    }
    /* Light falls from where weight does: a side that leans up is lighter, one that leans down darker, and what is deep a very little
       darker. */
    function lean() {
      const { w, h, g, half, shows } = region, R = half / g;
      for (let i = w; i < w * h - w; i++) if (shows[i]) light[i] = .12 * high[i] / R + .4 * (high[i + w] - high[i - w]) / 2;
    }
    /* What is pressed in draws its surroundings in, what swells pushes them out: that is the dent, the light only helps it. A small dent
       gets a raised rim, broad movements stay as they are. Of a great `depth` it is the light that grows. */
    function magnify() {
      const { T, w, h, g, half, shows } = region, deep = T.depth > 2 ? 2 + Math.log(T.depth / 2) : T.depth, lens = deep * .32 * half / g;
      const near = evened(pressed.slice(), w, 1), wider = evened(near.slice(), w, 5);
      for (let i = 0; i < w * h; i++) near[i] = 1.9 * near[i] - .9 * wider[i];
      for (let i = w; i < w * h - w; i++) {
        if (!shows[i]) continue;
        field[i * 2] -= lens * ((near[i + 1] - near[i - 1]) / 2);
        field[i * 2 + 1] -= lens * ((near[i + w] - near[i - w]) / 2);
      }
    }
    /* What lies on it goes along as one stiff piece: how far it has come and turned, from what goes on under it. */
    function carryRide(o) {
      const { w, g, lies } = region, { much } = o;
      let u = 0, v = 0, angle = 0;
      if (!o.hung) {
        for (let i = 0; i < much.length; i++) if (much[i]) {
          u += much[i] * visible[i * 2];
          v += much[i] * visible[i * 2 + 1];
        }
        u /= o.all;
        v /= o.all;
      }
      for (let i = 0; i < much.length; i++) {
        if (much[i]) angle += much[i] * ((i % w - o.cx) * (visible[i * 2 + 1] - v) - (floor(i / w) - o.cy) * (visible[i * 2] - u));
      }
      angle = RIDE_TURN * Math.tanh(angle / o.turns / RIDE_TURN);
      let [x, y] = turnBy([u * g, v * g], lies), inwards = 0;
      /* Where the rim of the picture cuts it off nothing more of it can come in from there. */
      o.rims.forEach(([px, py, nx, ny]) => {
        const ax = px - o.mid[0], ay = py - o.mid[1];
        inwards = max(inwards, (x - angle * ay) * nx + (y + angle * ax) * ny);
      });
      if (inwards > 0) {
        const k = RIM * Math.tanh(inwards / RIM) / inwards;
        x *= k;
        y *= k;
        angle *= k;
      }
      o.now = [o.mid[0], o.mid[1], angle, x, y];
    }
    /* A place of the picture as it is seen now, on the grid; and whether anything moves there. */
    const spotOf = (p) => {
      const { held, toGrid } = region, q = turnBy([p[0] - held[0] - seen[0], p[1] - held[1] - seen[1]], -seen[2]);
      return toGrid(q[0] + held[0], q[1] + held[1]);
    };
    const on = (p) => {
      const { w, h, shows } = region, x = round(p[0]), y = round(p[1]);
      return x >= 0 && y >= 0 && x < w && y < h && shows[y * w + x] > .25;
    };
    /* place: how far what carries it has come and turned, and how far towards us; pull: which way weight pulls now. seenAt: the share of it that is drawn by
       the picture itself. */
    function step(dt, place = [0, 0, 0], pull = drawn, seenAt = place) {
      if (!region) return;
      const { T, g, half, lies, turned, down, flesh } = region, to = [num(place[0]) / g, num(place[1]) / g, num(place[2]), num(place[3]) / g];
      seen = seenAt;
      if (dt > .4) restart();
      if (!was || !(dt > 0)) {
        was = was || to;
        if (!(dt > 0)) return;
      }
      /* The grid lies turned on the picture, so the way is turned into it. A jump from here to there between two pictures is no blow
         without end: its speed is taken up in a few steps. */
      const go = turnBy([(to[0] - was[0]) / dt, (to[1] - was[1]) / dt], turned - lies);
      const fasterX = go[0] - speed[0], fasterY = go[1] - speed[1], fasterZ = (to[3] - was[3]) / dt - speed[2];
      const sideways = T.gain * T.side * num(T.gainSide, 1), top = T.far * half / g * T.hz * 10, faster = Math.hypot(fasterX, fasterY, fasterZ);
      const k = faster > 1e-3 ? top * Math.tanh(faster / top) / faster : 1;
      speed = [speed[0] + fasterX * k, speed[1] + fasterY * k, speed[2] + fasterZ * k];
      jolt = turnBy([fasterX * k * g * sideways, fasterY * k * g * T.gain], lies - turned);
      leans = [num(pull[0]) - drawn[0], num(pull[1]) - drawn[1]];
      was = to;
      place1 = [place1[0] + speed[0] * sideways * dt, place1[1] + speed[1] * T.gain * dt, to[2], place1[3] + speed[2] * T.gain * dt];
      /* What is drawn is how much further it hangs than it was drawn. */
      const slept = flesh.rests, hangs = turnBy([num(pull[0]), num(pull[1])], turned - to[2] - lies);
      flesh.step(dt, place1, hangs.map((v, i) => down[i] + PULL_SEEN * (v - down[i])));
      if (slept && flesh.rests && !dents.any) return;
      dents.step(dt);
      turn++;
      passed = dt;
      ready();
    }

    /* A blow. size in dots, or share: of half the width of the part. Gives whether it landed on it. */
    function hit({ at, to = [0, 0, -1], size: wide, share = .45, hard = 1 }) {
      if (!region) return false;
      const { T, g, half, lies, flesh } = region, p = spotOf(at);
      if (!T.reach || !on(p)) return false;
      const [x, y] = turnBy(to, -seen[2] - lies), z = num(to[2]), long = Math.hypot(x, y, z), l = max(1, long);
      const spot = (num(wide) || share * half) / g, force = num(hard, 1);
      const deep = T.dent * half / g * 1.25 * Math.tanh(force / 1.25) * min(1, long);
      /* The whole of it leans away broadly, on the grid; the dent and the ring are laid over that. */
      flesh.hit({ at: p, to: [x * .6, y * .6, z * .4], size: spot * 1.7, hard: force * .5 * T.reach / T.far });
      dents.add(p, [x / l, y / l], deep, spot, { much: 1, ring: deep * T.wave }, max(0, -z) / l);
      return true;
    }
    /* A hand. to: how far it has gone since it came, in dots, the third towards us; with `most` in shares of the most this part moves. takes: how much of
       the way the whole part goes along when it is moved aside. */
    function press({ at, size: wide, share = .45, beside = [0, 0], most = false, takes = .4 }) {
      if (!region) return null;
      const { T, g, half, lies, flesh } = region, from = spotOf(at);
      if (!T.reach || !on(from)) return null;
      const aside = turnBy(beside, -seen[2] - lies), p = [from[0] + aside[0] * half / g, from[1] + aside[1] * half / g];
      const spot = (num(wide) || share * half) / g, hand = flesh.press({ at: p, size: s.front ? max(spot, WHOLE * half / g) : spot });
      const k = most ? T.reach * half / g : 1 / g, R = T.dent * half / g;
      let dent = null;
      return {
        to(v) {
          const [x, y] = turnBy([num(v[0]), num(v[1])], -seen[2] - lies), z = num(v[2]) * k;
          const sideways = Math.hypot(x, y) * k, inwards = max(0, -z);
          const grip = sideways > inwards, deep = max(inwards, sideways * (grip ? .8 : .5)), broad = grip && !s.front ? takes : 1;
          hand.to([x * k * broad, y * k * broad, z]);          // what is gripped goes in where the hand is, not the whole of it
          if (deep < 1e-3 && !dent) return;
          if (!dent) {
            const way = sideways > deep * .3 ? [x * k / sideways, y * k / sideways] : [0, 0];
            dent = dents.add(p, way, R, spot, { stays: true, much: 0, grip });
          }
          dent.at = [p[0] + x * k * .7, p[1] + y * k * .7];
          dent.into = R * inwards / max(deep, 1e-9);
          dent.much = 1.6 * Math.tanh(deep / R / 1.6);
          dent.mark = inwards > sideways * .4 ? 1 : .35;
        },
        free() {
          hand.free();
          if (!dent || !dent.stays) return;
          dent.stays = false;
          dent.let = true;
          dent.t = 0;
          dent.ring = R * T.wave * .3 * dent.much;
        }
      };
    }
    /* The marks of the touches, for the light: [x, y, how wide, how deep now], and the oval they stay in: its middle, and its two ways. */
    function marksNow() {
      const { T, g, middle: [mx, my], oval: [lx, ly], toPicture } = region, a = num(s.turn) * PI / 180;
      return dents.all.filter((o) => o.now > 0).map((o) => {
        const [x, y] = toPicture(o.at[0], o.at[1]);
        const ways = [cos(a) / lx, sin(a) / lx, -sin(a) / ly, cos(a) / ly];
        return [[x, y, o.size * g, o.now * o.mark * min(1, T.depth)], [mx, my, 0, 0], ways];
      });
    }

    return {
      load, loading, restart, step, hit, press, aside,
      write(map) { show(map, visible, light, region.T.depth); },
      get there() { return !!region; },
      get held() { return region ? region.held : s.at; },
      get moved() { return moved; },
      /* A touch still runs through it, though its middle may be still. */
      get ripples() { return !!region && dents.all.some((o) => !o.stays); },
      get half() { return region ? region.half : 1; },
      get most() { return region ? region.T.far * region.half : 0; },
      /* How far a hand may take it. */
      get reach() { return region ? region.T.reach * region.half : 0; },
      /* One for each that was given, in that order: the picture knows them by their number. What lies where nothing moves stays. */
      get rides() { return (s.rides || []).map((_, i) => (region && region.rideAt[i] ? region.rideAt[i].now : STAYS)); },
      get marks() { return region ? marksNow() : []; },
      /* What carries it, for what is worn over it (cloth.js): how much faster it goes since the step before, in dots, and how much more
         weight pulls than as it was drawn. */
      get jolt() { return jolt; },
      get leans() { return leans; },
      /* What region.js worked out about it. */
      get shape() { return region; },
      get flesh() { return region && region.flesh; },
      get now() {
        const [x, y] = region ? turnBy(middle, region.lies) : [0, 0];
        return [[x, y], [middle[2], turn]];
      },
      /* How far it is from how it was drawn, where it has gone furthest: in dots of the picture. */
      get far() {
        if (!region) return [0, 0];
        let most = 0, at = 0;
        for (let i = 0; i < visible.length; i += 2) {
          const d = visible[i] * visible[i] + visible[i + 1] * visible[i + 1];
          if (d > most) [most, at] = [d, i];
        }
        return turnBy([visible[at] * region.g, visible[at + 1] * region.g], region.lies);
      },
      /* The grid as it is, for what reads it itself (flesh-mesh.js): what moves, how far, how high, how light. */
      get grid() {
        const { w, h, g, lies, T, shows, toGrid } = region;
        return { w, h, g, lies, depth: T.depth, field: visible, relief: pressed, light, shows, spot: toGrid };
      }
    };
  }
