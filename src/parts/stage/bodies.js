  /* ---- Springs: one soft part of a picture as a body of its own ----
     Based on: a height field over the picture for the shape (thickness as a dome over the distance to the edge), the elastic grid of flesh.js for the
     movement, and inverse warping by a field of shifts, the inverse found by fixed-point iteration (Chen and others, A simple fixed-point approach to
     invert a deformation field, 2008). What comes forward is magnified by the slope of its height, as a lens does (parallax to the first order). Own code.
     This file lays a small grid over the part, works out from its shape what flesh.js wants to know, and turns what comes back into shifts. It knows no
     up or down: which way weight pulls comes from outside, and the picture was drawn with that weight on it. So the body is let hang first, and what is
     drawn is only how far it is from there: a figure that stands still is its picture, dot for dot.

       const b = bodyOf(region, size, [0, 1]); b.load(mask);
       b.step(dt, [x, y, angle], [gx, gy]);      // how far what carries it has come since the picture, in dots, and the pull now, both in the world
       b.write(map);                             // adds its shifts and its height to the map of the whole picture
       b.hit({ at, to, size, hard });  b.press({ at, size }) → { to, free }

     The grid itself is laid along the pull the picture was drawn with, so a part swings the same whichever way up it was drawn.
     The part is what `size` or the mask says; around it lies a ring that weighs nothing and only goes along: skin, cloth, the room behind an outline. */
  const SIDES = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  function bodyOf(s, size, drawn = [0, 1]) {
    let B = null, base, T, w, h, g, mid, part, window1, field, high, cells = [], held = null, half = 1;
    let was = null, speed = [0, 0, 0], own1 = [0, 0, 0], place1 = [0, 0, 0], moved = false, sleeps = true, turn = 0, middle = [0, 0, 0], seen = [0, 0, 0];
    const turnBy = (p, a) => [p[0] * cos(a) - p[1] * sin(a), p[0] * sin(a) + p[1] * cos(a)];
    let lies = 0, down = [0, 0]; const inGrid = (x, y) => { const q = turnBy([x - mid[0], y - mid[1]], -lies); return [q[0] / g + w / 2 - .5, q[1] / g + h / 2 - .5]; };          // lies: how the grid is turned on the picture; down: the pull it was drawn with, seen from the grid
    /* How far each place of a grid is from the nearest one that is not in it. */
    const depthOf = (inside) => { const out = [], edge = []; for (let i = 0; i < inside.length; i++) { const x = i % w; if (!inside[i] && ((x && inside[i - 1]) || (x < w - 1 && inside[i + 1]) || inside[i - w] || inside[i + w])) edge.push([x, floor(i / w)]); } for (let i = 0; i < inside.length; i++) { let d = inside[i] ? 1e9 : 0; if (d) edge.forEach(([x, y]) => { d = min(d, Math.hypot(x - i % w, y - floor(i / w))); }); out.push(d); } return out; };

    /* mask: { width, height, data }, one number for each place of the picture, 1 where something may move; or nothing. */
    function load(mask) {
      let at = s.at, long = s.size; const may = (x, y) => (mask ? mask.data[clamp(floor(y / size[1] * mask.height), 0, mask.height - 1) * mask.width + clamp(floor(x / size[0] * mask.width), 0, mask.width - 1)] : 1);
      if (!at || !long) { const b = [1e9, 1e9, -1e9, -1e9]; mask.data.forEach((v, i) => { if (v > .5) { const x = i % mask.width, y = floor(i / mask.width); b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = max(b[2], x + 1); b[3] = max(b[3], y + 1); } }); if (b[2] < b[0]) return; const u = size[0] / mask.width, v = size[1] / mask.height; at = [(b[0] + b[2]) / 2 * u, (b[1] + b[3]) / 2 * v]; long = [(b[2] - b[0]) * .72 * u, (b[3] - b[1]) * .72 * v]; }          // an oval around all that is white
      const a = num(s.turn) * PI / 180, c = cos(a), n1 = sin(a); half = min(long[0], long[1]); T = tunedBody(s); const from = own(SIDES, s.hold) && turnBy(SIDES[s.hold], a).map((v) => -v), along1 = drawn[0] || drawn[1] ? drawn : from || [0, 1]; lies = Math.atan2(-along1[0], along1[1]); down = turnBy(drawn, -lies); const c2 = cos(a - lies), n2 = sin(a - lies), ring = half * T.along, ex = Math.hypot(long[0] * c2, long[1] * n2) + ring, ey = Math.hypot(long[0] * n2, long[1] * c2) + ring, most1 = max(ex, ey) * 2;
      g = max(most1 / 44, min(most1 / 26, half / 4.5)); w = Math.ceil(ex * 2 / g) + 4; h = Math.ceil(ey * 2 / g) + 4; mid = at; const n = w * h, spot = (i) => { const q = turnBy([(i % w + .5 - w / 2) * g, (floor(i / w) + .5 - h / 2) * g], lies); return [at[0] + q[0], at[1] + q[1]]; };
      part = []; const free = []; for (let i = 0; i < n; i++) { const [x, y] = spot(i), dx = x - at[0], dy = y - at[1], p = dx * c + dy * n1, q = dy * c - dx * n1, ok = may(x, y) > .5; part.push(ok && Math.hypot(p / long[0], q / long[1]) < 1 ? 1 : 0); free.push(ok && Math.hypot(p / (long[0] + ring), q / (long[1] + ring)) < 1 ? 1 : 0); }
      const deep = depthOf(part), room = depthOf(free), deepest = max(1, ...deep), thick = new Float32Array(n), weighs = new Float32Array(n), tie = new Float32Array(n), joined = new Float32Array(n).fill(1); window1 = new Float32Array(n);
      /* Where it is attached: firm there and loose at the far end, or the same all over when that is behind it. */
      const side = own(SIDES, s.hold) && turnBy(SIDES[s.hold], a), reach = side ? Math.hypot((side[0] * c + side[1] * n1) * long[0], (side[1] * c - side[0] * n1) * long[1]) : 0; held = side ? [at[0] + side[0] * reach, at[1] + side[1] * reach] : Array.isArray(s.hold) ? s.hold : at; let furthest = 1; if (Array.isArray(s.hold)) for (let i = 0; i < n; i++) if (part[i]) { const [x, y] = spot(i); furthest = max(furthest, Math.hypot(x - held[0], y - held[1])); }
      const F = s.fold, fl = F ? max(1e-6, (F[1][0] - F[0][0]) ** 2 + (F[1][1] - F[0][1]) ** 2) : 1;
      for (let i = 0; i < n; i++) {
        const [x, y] = spot(i), e = deep[i] / deepest, far = side ? ((held[0] - x) * side[0] + (held[1] - y) * side[1]) / (reach * 2) : Array.isArray(s.hold) ? Math.hypot(x - held[0], y - held[1]) / furthest : -1;
        thick[i] = T.thick * half / g * sqrt(max(0, 1 - (1 - e) * (1 - e))) + .5; weighs[i] = smooth(clamp(e * 3)); tie[i] = far < 0 && !side && !Array.isArray(s.hold) ? 1 : 2.2 - 1.85 * smooth(clamp(far)); window1[i] = smooth(clamp((room[i] - 1) / max(3, ring / g + 1)));
        /* A line where two halves meet hands on little: each half swings by itself and knocks on the other. */
        if (F) { const dx = F[1][0] - F[0][0], dy = F[1][1] - F[0][1], t = clamp(((x - F[0][0]) * dx + (y - F[0][1]) * dy) / fl), off = Math.hypot(x - F[0][0] - dx * t, y - F[0][1] - dy * t) / g; joined[i] = 1 - .88 * exp(-off * off / 1.6); }
      }
      B = fleshOf({ w, h, free: Float32Array.from(free), hold: tie, thick, weighs, joined, hz: T.hz, damp: T.damp, ripple: T.ripple, firm: T.firm, most: T.far * half / g, sag: T.sag, drawn: down, pivot: inGrid(...held) });
      /* How it lies under the pull it was drawn with. A solver that knows `drawn` is there at once. */
      base = new Float32Array(n * 3); if (drawn[0] || drawn[1]) { for (let i = 0; i < 480 && (i < 2 || !B.rests); i++) B.step(1 / 60, [0, 0, 0], down); base.set(B.at); }
      field = new Float32Array(n * 2); high = new Float32Array(n); B.free = free;
      const cw = size[0] / MAP, ch = size[1] / MAP; for (let i = 0; i < MAP * MAP; i++) { const [x, y] = inGrid((i % MAP + .5) * cw, (floor(i / MAP) + .5) * ch); if (x > 0 && y > 0 && x < w - 1 && y < h - 1) cells.push([i, x, y]); }
      restart();
    }
    /* As the picture has it. */
    function restart() { was = null; speed = [0, 0, 0]; own1 = [0, 0, 0]; place1 = [0, 0, 0]; middle = [0, 0, 0]; if (B) { B.reset(); B.step(0, place1, down); B.at.set(base); field.fill(0); high.fill(0); } moved = false; sleeps = true; }
    /* What comes back from the grid, made ready to be looked up: only how far it is from its rest, softly nothing at the edge. */
    function ready(still) {
      let far = 0, all = 0; const sum = [0, 0, 0], at = B.at; for (let i = 0; i < w * h; i++) { const k = window1[i]; if (!k) continue; field[i * 2] = (at[i * 3] - base[i * 3]) * k; field[i * 2 + 1] = (at[i * 3 + 1] - base[i * 3 + 1]) * k; high[i] = (at[i * 3 + 2] - base[i * 3 + 2]) * k; far = max(far, abs(field[i * 2]), abs(field[i * 2 + 1]), abs(high[i])); if (part[i]) { all++; sum[0] += field[i * 2]; sum[1] += field[i * 2 + 1]; sum[2] += high[i]; } }
      if (still && far < .02) { field.fill(0); high.fill(0); moved = false; middle = [0, 0, 0]; return; } moved = true; middle = sum.map((v) => v / max(1, all) * g);
      const R = half / g, lens = T.depth * .1 * R; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!window1[i]) continue; field[i * 2] -= lens * (high[i + 1] - high[i - 1]) / 2; field[i * 2 + 1] -= lens * (high[i + w] - high[i - w]) / 2; }
      /* Where it falls too quickly from place to place the picture would fold over itself: near that it goes on ever more slowly. */
      let steep = 0; for (let i = 0; i < w * h - w; i++) { if (i % w === w - 1) continue; const u = field[i * 2], v = field[i * 2 + 1]; const a = field[i * 2 + 2] - u, b = field[i * 2 + 3] - v, c = field[(i + w) * 2] - u, d = field[(i + w) * 2 + 1] - v; steep = max(steep, a * a + b * b, c * c + d * d); } steep = sqrt(steep);
      if (steep > .5) { const k = (.5 + .2 * Math.tanh((steep - .5) / .2)) / steep; for (let i = 0; i < field.length; i++) field[i] *= k; }
    }
    /* A place of the picture as it is seen now, on the grid. */
    const spotOf = (p) => { const q = turnBy([p[0] - held[0] - seen[0], p[1] - held[1] - seen[1]], -seen[2]); return inGrid(q[0] + held[0], q[1] + held[1]); }, on = (p) => { const x = round(p[0]), y = round(p[1]); return x >= 0 && y >= 0 && x < w && y < h && !!B.free[y * w + x]; };

    return {
      load, restart, get there() { return !!B; }, get held() { return held || s.at; }, get moved() { return moved; }, get half() { return half; }, get most() { return T ? T.far * half : 0; }, get flesh() { return B; }, get now() { const [x, y] = turnBy(middle, lies); return [[x, y], [middle[2], turn]]; },
      /* place: how far what carries it has come and turned; pull: which way weight pulls now. seenAt: the share of it that is drawn by the picture itself. */
      step(dt, place = [0, 0, 0], pull = drawn, seenAt = place) {
        if (!B) return; seen = seenAt; const to = [num(place[0]) / g, num(place[1]) / g, num(place[2])]; if (dt > .4) restart(); if (!was || !(dt > 0)) { was = was || to; if (!(dt > 0)) return; }
        /* What it feels of the way it is carried is a change of speed, seen from itself: so a figure on its side is thrown sideways by a jump. Turning
           while it goes would leave a little of the speed behind, which is let out slowly. */
        const go = [0, 1, 2].map((k) => (to[k] - was[k]) / dt), change = go.map((v, k) => v - speed[k]), wide = half / g, [cx, cy] = turnBy(change, -to[2] - lies), top = T.far * wide * T.hz * 10, much = Math.hypot(cx, cy, change[2] * wide), k1 = much > 1e-9 ? top * Math.tanh(much / top) / much : 1, true1 = turnBy(go, -to[2] - lies).concat(go[2]), leak = 1 - exp(-3 * dt);
        own1 = [cx, cy, change[2]].map((v, k) => { const n = own1[k] + v * k1, off = true1[k] - n; return abs(off) < 1e-3 ? true1[k] : n + off * leak; }); speed = go; was = to; place1 = place1.map((v, k) => v + own1[k] * T.gain * dt); const weight = turnBy([num(pull[0]), num(pull[1])], -to[2] - lies);
        const same = abs(weight[0] - down[0]) + abs(weight[1] - down[1]) < 1e-6; if (sleeps && same && own1.every((v) => !v)) return;
        const slept = B.rests; B.step(dt, place1, weight); if (slept && B.rests) return; sleeps = B.rests && same; turn++; ready(sleeps);
      },
      /* Every place of the map asks where on the picture it comes from: looked up until it stays the same, so lines keep their distance. Towards the rim of
         the picture the way out gets shorter and shorter, and nothing from beyond it is ever shown; along the rim it moves as it likes. */
      write(map) {
        const cw = size[0] / MAP, ch = size[1] / MAP, co = cos(lies), si = sin(lies), short = (v, x, long, cell) => { const free1 = (v > 0 ? x : long - x) - cell / 2; return free1 > 1e-6 ? free1 * Math.tanh(v / free1) : 0; };
        for (let c = 0; c < cells.length; c++) {
          const [i, x, y] = cells[c], px = (i % MAP + .5) * cw, py = (floor(i / MAP) + .5) * ch; let u = 0, v = 0, z = 0;
          for (let k = 0; k < 6; k++) {
            const qx = clamp(x - u, 0, w - 1.001), qy = clamp(y - v, 0, h - 1.001), a = floor(qx), b = floor(qy), r = qx - a, s1 = qy - b, j = b * w + a, l = j + w, k0 = (1 - r) * (1 - s1), k1 = r * (1 - s1), k2 = (1 - r) * s1, k3 = r * s1;
            const u1 = field[j * 2] * k0 + field[j * 2 + 2] * k1 + field[l * 2] * k2 + field[l * 2 + 2] * k3, v1 = field[j * 2 + 1] * k0 + field[j * 2 + 3] * k1 + field[l * 2 + 1] * k2 + field[l * 2 + 3] * k3, off = abs(u1 - u) + abs(v1 - v); u = u1; v = v1; z = high[j] * k0 + high[j + 1] * k1 + high[l] * k2 + high[l + 1] * k3; if (off < .004) break;
          }
          if (!u && !v && !z) continue; map.data[i * 2] += short((u * co - v * si) * g, px, size[0], cw); map.data[i * 2 + 1] += short((u * si + v * co) * g, py, size[1], ch); map.deep.data[i] += z * g / half * T.depth;
        }
      },
      /* size in dots, or share: of half the width of the part. Gives whether it landed on it. */
      hit({ at, to = [0, 0, -1], size: wide, share = .45, hard = 1 }) { if (!B) return false; const p = spotOf(at); if (!on(p)) return false; const [x, y] = turnBy(to, -seen[2] - lies); sleeps = false; B.hit({ at: p, to: [x, y, num(to[2])], size: (num(wide) || share * half) / g, hard: num(hard, 1) }); return true; },
      /* A hand. to: how far it has gone since it came, in dots, the third towards us; with `most` in shares of the most this part moves. */
      press({ at, size: wide, share = .45, beside = [0, 0], most = false }) {
        if (!B) return null; const from = spotOf(at); if (!on(from)) return null; const beside1 = turnBy(beside, -seen[2] - lies), p = [from[0] + beside1[0] * half / g, from[1] + beside1[1] * half / g], i = clamp(round(p[1]), 0, h - 1) * w + clamp(round(p[0]), 0, w - 1), hangs = [0, 1, 2].map((k) => base[i * 3 + k]), hand = B.press({ at: p, size: (num(wide) || share * half) / g }), k1 = most ? T.far * half / g : 1 / g; hand.to(hangs); sleeps = false;
        return { to(v) { const [x, y] = turnBy([num(v[0]), num(v[1])], -seen[2] - lies); sleeps = false; hand.to([hangs[0] + x * k1, hangs[1] + y * k1, hangs[2] + num(v[2]) * k1]); }, free() { sleeps = false; hand.free(); } };
      }
    };
  }
