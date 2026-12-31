  /* ---- Springs: soft regions of a picture ----
     Based on: inverse image warping by local translations (A. Gustafsson, Interactive Image Warping, 1993); two handles for each region, blended by the
     weights of weights.js; swaying and jiggling as in Willett and others, Secondary Motion for Performed 2D Animation, UIST 2017.
     A region is held on one side and free on the other. Its springs say where the held half and the free half are now; this file turns that into one small
     map of shifts for the whole picture, which the program in paint.js reads once for each dot. So any number of regions costs the same to draw.
       near the edge      nothing moves, and nothing outside it: but cloth takes its surroundings along by a share (material)
       at the picture's rim   nothing moves either: what is beyond it was never drawn
       held side → free   the first spring moves all of it, the second adds to the free side: the top leads and the bottom follows
       longer → narrower  what gets longer gets narrower by as much, so it keeps its volume
     { kind …, at: [x, y] its middle, size: [rx, ry], turn, hold: [x, y] where it is held (its upper edge, when it does not say), beat: 1 for the second of a
     pair, mask: a picture that is white where something may move }. */
  const SOFTS = 16, MAP = 128;
  function softsOf(list, f, size) {
    const cell = [size[0] / MAP, size[1] / MAP], map = { width: MAP, height: MAP, two: true, data: new Float32Array(MAP * MAP * 2), turn: 0 }; let ready = false, moved = false;
    const items = list.map((s) => { const hold = s.hold || [s.at[0], s.at[1] - s.size[1] * .9], long = 2 * Math.hypot(s.at[0] - hold[0], s.at[1] - hold[1]), T = tuned(s, long, s.beat); return { s, T, hold, chain: chainOf(T), now: [[0, 0], [0, 0]], most: T.most, cells: null }; });
    /* For every cell a region reaches: how much of the first spring, of the second, and of the change in width it takes. */
    function reachOf(q, pictures) {
      const { s, T, hold } = q, c = cos(s.turn * PI / 180), w = sin(s.turn * PI / 180), hx = s.at[0] - hold[0], hy = s.at[1] - hold[1], l = hx * hx + hy * hy || 1, wide = 1 + .7 * T.along * 2, R = max(s.size[0], s.size[1]) * wide, cells = []; let mask = null, steep = 1e-6;
      if (s.mask && pictures[s.mask]) { const g = canvasOf(MAP, MAP).getContext('2d'); g.drawImage(pictures[s.mask], 0, 0, MAP, MAP); mask = g.getImageData(0, 0, MAP, MAP).data; }
      /* The core of the region, solved once: held outside its edge and wherever the mask says so. */
      const x0 = max(0, floor((s.at[0] - R) / cell[0])), y0 = max(0, floor((s.at[1] - R) / cell[1])), nx = min(MAP - 1, floor((s.at[0] + R) / cell[0])) - x0 + 1, ny = min(MAP - 1, floor((s.at[1] + R) / cell[1])) - y0 + 1, free = [], grip = [], start = [];
      for (let y = y0; y < y0 + ny; y++) for (let x = x0; x < x0 + nx; x++) { const dx = (x + .5) * cell[0] - s.at[0], dy = (y + .5) * cell[1] - s.at[1], r = Math.hypot((dx * c + dy * w) / s.size[0], (dy * c - dx * w) / s.size[1]), i = y * MAP + x, may = mask ? mask[i * 4] / 255 * mask[i * 4 + 3] / 255 : 1; free.push(r < 1 && may > .5 ? 1 : 0); grip.push(r < (SPRINGS[s.kind].core || .3) && may > .9 ? 1 : 0); start.push(r < 1 && may > .5 ? smooth(1 - r) : 0); }
      const solved = weightsOf(nx, ny, free, grip, start);
      const row = new Map(); for (let y = max(0, floor((s.at[1] - R) / cell[1])); y <= min(MAP - 1, (s.at[1] + R) / cell[1]); y++) for (let x = max(0, floor((s.at[0] - R) / cell[0])); x <= min(MAP - 1, (s.at[0] + R) / cell[0]); x++) {
        const px = (x + .5) * cell[0], py = (y + .5) * cell[1], dx = px - s.at[0], dy = py - s.at[1], r = Math.hypot((dx * c + dy * w) / s.size[0], (dy * c - dx * w) / s.size[1]), i = y * MAP + x, may = mask ? mask[i * 4] / 255 * mask[i * 4 + 3] / 255 : 1, core = solved[(y - y0) * nx + x - x0] || 0, rim = smooth(clamp(min(px, py, size[0] - px, size[1] - py) / (2.5 * T.most))), k = (core * (1 - T.along * .5) + T.along * .5 * (r < wide ? smooth(1 - r / wide) : 0) * may) * rim; if (k < .002) continue;
        const u = clamp(((px - hold[0]) * hx + (py - hold[1]) * hy) / l, 0, 2), one = k * smooth(clamp(u * 1.25)), two = k * smooth(clamp((u - .15) / 1.35)), out = (dx * hy - dy * hx) / l; row.set(i, one + two * .5); cells.push([i, one, two, -out * k * smooth(clamp(u)) * hy / sqrt(l), out * k * smooth(clamp(u)) * hx / sqrt(l)]);
      }
      row.forEach((v, i) => { steep = max(steep, i % MAP < MAP - 1 ? abs(v - (row.get(i + 1) || 0)) / cell[0] : 0, i < MAP * (MAP - 1) ? abs(v - (row.get(i + MAP) || 0)) / cell[1] : 0); });
      q.most = min(q.T.most, .6 / steep); q.long = sqrt(l); return cells;          // where that falls quickly the picture would fold over itself: such a region moves less
    }
    return {
      items, map, get ready() { return ready; }, reset() { items.forEach((q) => { q.chain.reset(); q.now = [[0, 0], [0, 0]]; }); },
      /* Once the pictures are there. */
      load(pictures) { if (!ready && items.every((q) => !q.s.mask || pictures[q.s.mask])) { items.forEach((q) => { q.cells = reachOf(q, pictures); }); ready = true; } return ready; },
      step(dt, pose, body, breath, calm, push) {
        items.forEach((q) => {
          if (calm) { q.chain.reset(); q.now = [[0, 0], [0, 0]]; return; }
          const { s, T, hold } = q, [x, y, a] = carried(T.on, hold, f, size, pose, body, s.inputs, push), [one, two] = q.chain.step(dt, [x * T.gain[0], y * T.gain[1]], [a * (s.at[1] - hold[1]) * T.hang, -a * (s.at[0] - hold[0]) * T.hang - breath * T.breath * num(s.inputs.breath, 1)]);
          q.now = [one.map((n) => nearing(n, q.most * .7)), two.map((n) => nearing(n, q.most * .5))];
        });
        return items.map((q) => q.now);
      },
      /* The map of this moment: for every place of the picture, how far what is seen there has come. */
      draw() {
        const d = map.data; if (moved) d.fill(0); moved = false; if (!ready) return map;
        items.forEach((q) => {
          const [[ax, ay], [bx, by]] = q.now; if (abs(ax) + abs(ay) + abs(bx) + abs(by) < .01) return; moved = true; const hx = q.s.at[0] - q.hold[0], hy = q.s.at[1] - q.hold[1], longer = clamp(((ax * .4 + bx) * hx + (ay * .4 + by) * hy) / (q.long * q.long), -.3, .3) * q.long, thin = longer / (1 + max(0, longer / q.long));
          q.cells.forEach(([i, one, two, sx, sy]) => { d[i * 2] += ax * one + bx * two + thin * sx; d[i * 2 + 1] += ay * one + by * two + thin * sy; });
        });
        /* What is seen at a place came from where the shift was a little different: looked up once more, lines keep their distance. */
        if (moved) { const from = d.slice(); items.forEach((q) => q.cells.forEach(([i]) => { const x = clamp(i % MAP - from[i * 2] / cell[0], 0, MAP - 1.001), y = clamp(floor(i / MAP) - from[i * 2 + 1] / cell[1], 0, MAP - 1.001), x0 = floor(x), y0 = floor(y), u = x - x0, v = y - y0, j = (y0 * MAP + x0) * 2; for (let n = 0; n < 2; n++) d[i * 2 + n] = (from[j + n] * (1 - u) + from[j + 2 + n] * u) * (1 - v) + (from[j + MAP * 2 + n] * (1 - u) + from[j + MAP * 2 + 2 + n] * u) * v; })); }
        map.turn++; return map;
      }
    };
  }

  /* The same for a piece that is cut out (bones.js): its turn about `at`, how much longer it gets, and how much further the tip has turned. */
  function swingOf(b, f, size) {
    const len = Math.hypot(b.tip[0] - b.at[0], b.tip[1] - b.at[1]), dir = [(b.tip[0] - b.at[0]) / len, (b.tip[1] - b.at[1]) / len], T = tuned(b.spring, len), chain = chainOf(T), long = len > f.head.h * .5, most = T.most / len;
    return {
      reset() { chain.reset(); },
      step(dt, pose, body, push) {
        const [x, y, a] = carried(T.on, b.at, f, size, pose, body, b.spring.inputs, push), [o, e] = chain.step(dt, [x * T.gain[0], y * T.gain[1]], [a * len * dir[1] * T.hang, -a * len * dir[0] * T.hang]), across = (p) => (p[1] * dir[0] - p[0] * dir[1]) / len;
        return [nearing(across(o), most), nearing((o[0] * dir[0] + o[1] * dir[1]) / len, most * (long ? .15 : .3)), long ? nearing(across(e), most * .7) : 0];
      }
    };
  }
  /* Regions from a file. */
  function cleanSofts(raw, point, images, note) {
    return (Array.isArray(raw) ? raw : []).filter(plain).map((s) => { const spring = cleanSpring(s), at = point(s.at), size = Array.isArray(s.size) && num(s.size[0]) > 1 && num(s.size[1]) > 1 ? [s.size[0], s.size[1]] : null; if (!spring || !at || !size) { note('a soft region left out: it needs a kind, at and size'); return null; } return Object.assign(spring, { at, size, turn: num(s.turn), hold: point(s.hold), beat: clamp(num(s.beat), 0, 3), mask: typeof s.mask === 'string' && own(images, s.mask) ? s.mask : '' }); }).filter(Boolean).slice(0, SOFTS);
  }
