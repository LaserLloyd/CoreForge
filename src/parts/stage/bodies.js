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
  const SWELL = .35;          // seconds until what stays low counts as sunk for good
  const RIDE_TURN = .3;          // the most a stiff piece turns, in radians
  const RIM_BAND = 3.2;          // over how many times the way inwards that runs out at the rim of the picture
  const PULL_SEEN = 5.5;          // how much more than it is a change of the pull counts, to be seen in a small tilt
  function bodyOf(s, size, drawn = [0, 1], headH = 0, others = false) {
    let region = null, dents = null;
    /* Of the grid: how far each place goes (x, y), how high it comes, the same with the dents, how light it is. */
    let field, high, pressed, light;
    /* The same field as a picture or a mesh can show it, without folding over itself; and what turns it round (warp.js). */
    let visible, unfold, source;
    /* Of the map: the places the grid reaches, or may with what other parts move, what they show, and where they came from in the
       last picture. */
    let places = [], shown, found;
    /* What carries it: before, how fast, where the body feels it, where it is seen. */
    let was = null, speed = [0, 0], place1 = [0, 0, 0], seen = [0, 0, 0];
    let moved = false, turn = 0, middle = [0, 0, 0], lowFor = 0, passed = 0;          // lowFor: how low it has been for a while

    function load(mask, masks = {}) {
      region = regionOf(s, size, drawn, headH, mask, masks);
      if (!region) return;
      const { w, h, toGrid } = region, cellX = size[0] / MAP, cellY = size[1] / MAP;
      field = new Float32Array(w * h * 2);
      visible = new Float32Array(w * h * 2);
      unfold = unfoldOf(w, h, region.shows);
      source = sourceOf(w, h);
      high = new Float32Array(w * h);
      light = new Float32Array(w * h);
      pressed = new Float32Array(w * h);
      const beyond = others ? w / 2 : 0;          // from so far around it another part may bring something
      places = [];
      for (let i = 0; i < MAP * MAP; i++) {
        const [x, y] = toGrid((i % MAP + .5) * cellX, (floor(i / MAP) + .5) * cellY);
        if (x > -beyond && y > -beyond && x < w - 1 + beyond && y < h - 1 + beyond) places.push([i, x, y]);
      }
      shown = new Float32Array(places.length * 3);
      found = new Float32Array(places.length * 2);
      dents = dentsOf(region);
      restart();
    }
    const ridesAtRest = () => region.rides.forEach((o) => { o.now = [o.mid[0], o.mid[1], 0, 0, 0]; });
    /* As the picture has it. */
    function restart() {
      was = null;
      speed = [0, 0];
      place1 = [0, 0, 0];
      middle = [0, 0, 0];
      lowFor = 0;
      moved = false;
      if (!region) return;
      dents.clear();
      ridesAtRest();
      region.flesh.reset();
      field.fill(0);
      visible.fill(0);
      high.fill(0);
      light.fill(0);
      found.fill(0);
    }

    /* What comes back from the grid, made ready to be looked up. */
    function ready() {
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
      broaden();
      if (region.ground) keepToGround();
      lean();
      unfold(field, visible);
      region.rides.forEach(carryRide);
    }
    /* How far every place goes, dents and all. False when nothing does. */
    function gather() {
      const { w, h, g, shows, part, seam, flesh } = region, at = flesh.at, sum = [0, 0, 0];
      let far = 0, all = 0;
      for (let i = 0; i < w * h; i++) {
        const k = shows[i];
        if (!k) continue;
        let x = at[i * 3], y = at[i * 3 + 1];
        const z = at[i * 3 + 2];
        let zDent = z;
        if (dents.any) {
          const shift = dents.shiftAt(i % w, floor(i / w), i);
          x += shift[0];
          y += shift[1];
          zDent += shift[2];
        }
        pressed[i] = zDent * k;
        field[i * 2] = x * k;
        field[i * 2 + 1] = y * k;
        high[i] = z * k;
        far = max(far, abs(x), abs(y), abs(zDent));
        if (!part[i]) continue;
        all++;
        sum[0] += field[i * 2];
        sum[1] += field[i * 2 + 1];
        sum[2] += high[i];
      }
      if (!far) return false;
      middle = sum.map((v) => v / max(1, all) * g);
      if (seam) smoothSeam(seam, w);
      return true;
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
    /* For good it sinks and gets broader. In a quick swing there is as much of it as before: shorter it is broader, longer it is
       slimmer. On the ground it is broader either way. */
    function broaden() {
      const { half, across, shows, ground, down } = region, low = middle[1] / half * 2;
      lowFor += (low - lowFor) * (1 - exp(-passed / SWELL));
      if (!down[0] && !down[1]) return;
      const much = (ground ? Math.tanh(low) : Math.tanh(lowFor) - .7 * Math.tanh(low - lowFor)) / 2;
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
       darker. What is pressed in draws its surroundings in, what swells pushes them out: that is the dent, the light only helps it. A
       small dent gets a raised rim, broad movements stay as they are. */
    function lean() {
      const { T, w, h, g, half, shows } = region, R = half / g, lens = T.depth * .32 * R;
      const near = evened(pressed.slice(), w, 1), wider = evened(near.slice(), w, 5);
      for (let i = 0; i < w * h; i++) near[i] = 1.9 * near[i] - .9 * wider[i];
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = y * w + x;
          if (!shows[i]) continue;
          light[i] = .12 * high[i] / R + .4 * (high[i + w] - high[i - w]) / 2;
          field[i * 2] -= lens * ((near[i + 1] - near[i - 1]) / 2);
          field[i * 2 + 1] -= lens * ((near[i + w] - near[i - w]) / 2);
        }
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
    /* place: how far what carries it has come and turned; pull: which way weight pulls now. seenAt: the share of it that is drawn by
       the picture itself. */
    function step(dt, place = [0, 0, 0], pull = drawn, seenAt = place) {
      if (!region) return;
      const { T, g, half, lies, down, flesh } = region, to = [num(place[0]) / g, num(place[1]) / g, num(place[2])];
      seen = seenAt;
      if (dt > .4) restart();
      if (!was || !(dt > 0)) {
        was = was || to;
        if (!(dt > 0)) return;
      }
      /* The grid lies turned on the picture, so the way is turned into it. A jump from here to there between two pictures is no blow
         without end: its speed is taken up in a few steps. */
      const go = turnBy([(to[0] - was[0]) / dt, (to[1] - was[1]) / dt], -lies);
      const fasterX = go[0] - speed[0], fasterY = go[1] - speed[1];
      const top = T.far * half / g * T.hz * 10, faster = Math.hypot(fasterX, fasterY);
      const k = faster > 1e-3 ? top * Math.tanh(faster / top) / faster : 1;
      speed = [speed[0] + fasterX * k, speed[1] + fasterY * k];
      was = to;
      place1 = [place1[0] + speed[0] * T.gain * T.side * dt, place1[1] + speed[1] * T.gain * dt, to[2]];
      /* What is drawn is how much further it hangs than it was drawn. */
      const slept = flesh.rests, hangs = turnBy([num(pull[0]), num(pull[1])], -to[2] - lies);
      flesh.step(dt, place1, hangs.map((v, i) => down[i] + PULL_SEEN * (v - down[i])));
      if (slept && flesh.rests && !dents.any) return;
      dents.step(dt);
      turn++;
      passed = dt;
      ready();
    }

    /* Every place of the map asks where on the picture it comes from. Where another part has moved something already it asks from there, one
       after the other: two parts that lie over each other then fold nothing between them. Gives the furthest anything goes to each of the
       four sides. */
    function lookUp(before) {
      const { w, h, g, lies } = region, co = cos(lies), si = sin(lies), most = [0, 0, 0, 0];
      source.begin(visible);
      for (let c = 0; c < places.length; c++) {
        const [i, homeX, homeY] = places[c], goneX = before[i * 2], goneY = before[i * 2 + 1];
        const x = homeX - (goneX * co + goneY * si) / g, y = homeY - (goneY * co - goneX * si) / g;
        if (!(x > 0 && y > 0 && x < w - 1 && y < h - 1)) {
          shown[c * 3] = shown[c * 3 + 1] = shown[c * 3 + 2] = found[c * 2] = found[c * 2 + 1] = 0;
          continue;
        }
        const from = source.find(x, y, found[c * 2], found[c * 2 + 1]);          // it begins where it was in the last picture
        const u = found[c * 2] = x - from.x, v = found[c * 2 + 1] = y - from.y;
        const column = floor(from.x), row = floor(from.y), r = from.x - column, t = from.y - row, j = row * w + column;
        const a = shown[c * 3] = (u * co - v * si) * g, b = shown[c * 3 + 1] = (u * si + v * co) * g;
        shown[c * 3 + 2] = (light[j] * (1 - r) + light[j + 1] * r) * (1 - t) + (light[j + w] * (1 - r) + light[j + w + 1] * r) * t;
        most[0] = max(most[0], a);
        most[1] = max(most[1], -a);
        most[2] = max(most[2], b);
        most[3] = max(most[3], -b);
      }
      return most;
    }
    /* At the rim of the picture nothing is left to come in from beyond: there the way inwards runs out over a band that is several times
       as wide as the way itself, so what was drawn is drawn out a little, no row of it is seen twice, and nothing from beyond is ever
       shown. Along the rim and outwards it moves as it likes. */
    function write(map) {
      const cellX = size[0] / MAP, cellY = size[1] / MAP, most = lookUp(map.data);
      const short = (v, x, long, cell, a) => {
        const way = most[v > 0 ? a : a + 1], room = max(0, (v > 0 ? x : long - x) - cell * .75);
        return room < way * RIM_BAND ? v * smooth(room / way / RIM_BAND) : v;
      };
      for (let c = 0; c < places.length; c++) {
        const i = places[c][0], u = shown[c * 3], v = shown[c * 3 + 1], z = shown[c * 3 + 2];
        if (!u && !v && !z) continue;
        const x = (i % MAP + .5) * cellX - map.data[i * 2], y = (floor(i / MAP) + .5) * cellY - map.data[i * 2 + 1];
        map.data[i * 2] += short(u, x, size[0], cellX, 0);
        map.data[i * 2 + 1] += short(v, y, size[1], cellY, 2);
        map.deep.data[i] += z * region.T.depth;
      }
    }

    /* A blow. size in dots, or share: of half the width of the part. Gives whether it landed on it. */
    function hit({ at, to = [0, 0, -1], size: wide, share = .45, hard = 1 }) {
      if (!region) return false;
      const { T, g, half, lies, flesh } = region, p = spotOf(at);
      if (!on(p)) return false;
      const [x, y] = turnBy(to, -seen[2] - lies), z = num(to[2]), long = Math.hypot(x, y, z), l = max(1, long);
      const spot = (num(wide) || share * half) / g, force = num(hard, 1);
      const deep = T.dent * half / g * 1.25 * Math.tanh(force / 1.25) * min(1, long);
      /* The whole of it leans away broadly, on the grid; the dent and the ring are laid over that. */
      flesh.hit({ at: p, to: [x * .6, y * .6, z * .4], size: spot * 1.7, hard: force * .5 });
      dents.add(p, [x / l, y / l], deep, spot, { much: 1, ring: deep * T.wave }, max(0, -z) / l);
      return true;
    }
    /* A hand. to: how far it has gone since it came, in dots, the third towards us; with `most` in shares of the most this part moves. */
    function press({ at, size: wide, share = .45, beside = [0, 0], most = false }) {
      if (!region) return null;
      const { T, g, half, lies, flesh } = region, from = spotOf(at);
      if (!on(from)) return null;
      const aside = turnBy(beside, -seen[2] - lies), p = [from[0] + aside[0] * half / g, from[1] + aside[1] * half / g];
      const spot = (num(wide) || share * half) / g, hand = flesh.press({ at: p, size: spot });
      const k = most ? T.far * half / g : 1 / g, R = T.dent * half / g;
      let dent = null;
      return {
        to(v) {
          const [x, y] = turnBy([num(v[0]), num(v[1])], -seen[2] - lies), z = num(v[2]) * k;
          const sideways = Math.hypot(x, y) * k, inwards = max(0, -z);
          const grip = sideways > inwards, deep = max(inwards, sideways * (grip ? .8 : .5)), broad = grip ? .4 : 1;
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
      load, restart, step, write, hit, press,
      get there() { return !!region; },
      get held() { return region ? region.held : s.at; },
      get moved() { return moved; },
      /* A touch still runs through it, though its middle may be still. */
      get ripples() { return !!region && dents.all.some((o) => !o.stays); },
      get half() { return region ? region.half : 1; },
      get most() { return region ? region.T.far * region.half : 0; },
      /* One for each that was given, in that order: the picture knows them by their number. What lies where nothing moves stays. */
      get rides() { return (s.rides || []).map((_, i) => (region && region.rideAt[i] ? region.rideAt[i].now : STAYS)); },
      get marks() { return region ? marksNow() : []; },
      get flesh() { return region && region.flesh; },
      get now() {
        const [x, y] = region ? turnBy(middle, region.lies) : [0, 0];
        return [[x, y], [middle[2], turn]];
      },
      /* The grid as it is, for what reads it itself (flesh-mesh.js): what moves, how far, how high, how light. */
      get grid() {
        const { w, h, g, lies, T, shows, toGrid } = region;
        return { w, h, g, lies, depth: T.depth, field: visible, relief: pressed, light, shows, spot: toGrid };
      }
    };
  }
