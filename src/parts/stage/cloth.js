  /* ---- Springs: what is worn over soft parts ----
     Based on: a sheet with weight, held together by its own pull and carried by rubbing on what is under it, summed implicitly (Baraff and
     Witkin, SIGGRAPH 1998), by successive over-relaxation (Young, 1954). Own code.
     Cloth is a thing of its own. It has its own small grid over all the bodies it lies on. Where it rests on one it is dragged along, and
     slips when that goes too fast for it. Beside them it lies on what does not move. Between two of them it touches nothing: there only its
     own pull carries it, so it spans the gap and does not follow either into it. It has its own weight, so it comes a little later and
     goes a little on, and what carries it feels that: whatever drags the cloth along drags as much at the part, the other way. Loose cloth
     hangs free below the parts, as far as its outline or mask goes. It is never behind what is under it. A seam, a zip or a
     neckline (`lines`) stays one curve.

       const c = clothOf(region, size, [{ s, body }, …]); c.load(cover);
       c.step(dt);      // after the bodies under it have taken theirs
       c.write(map);    // instead of them: where it covers them it is the cloth that is seen, elsewhere they are

     hz: how firmly it is dragged along, as swings in a second. damp: how soon it stops. bridge: how far its own pull carries, and slide:
     how far it slips at most, both as a share of half the width of what is under it. weight: how heavy it is, as a share of what is
     under it. Chosen by eye. */
  const CLOTHS = {
    tight: { hz: 12, damp: .9, bridge: .35, slide: .15, weight: .03 },
    loose: { hz: 5, damp: .6, bridge: .35, slide: .4, weight: .12 },
    bra: { hz: 14, damp: .9, bridge: .5, slide: .08, weight: .03 },
    sport: { hz: 18, damp: 1, bridge: .7, slide: .06, weight: .04 },
    stiff: { hz: 7, damp: 1, bridge: .9, slide: .3, weight: .2 }
  };
  const CLOTH_NUMBERS = { hz: [.5, 40], damp: [.05, 3], bridge: [0, 3], slide: [.001, 2], weight: [0, 1] };
  const LINES_MOST = 12, SWEEPS = 4, HASTE = 1.5, CLOTH_STEP = 1 / 60;
  const LAID = .2, HOLD = .15;          // how much of its own pull, and of a hold, counts where it lies on something
  const WRAPS = 1.08;          // it rests on a part a little beyond its outline, so that does not come out beside it
  const PUSHES = .06;          // how far a part is beside it, as a share of half its width, before it takes it all the way along
  const HANGS = .02;          // what hangs free is held by this much, so it comes to rest where it was drawn
  const STRETCHES = .03, GATHERS = .15;          // how much longer cloth gets along the way it hangs, and how much shorter, as shares
  const FALLS = 45;          // how fast weight makes it go in a second, in heights of the head; without a head, in halves of the width
  const SPANS = 2.4;          // one sheet over two halves that it ties together: how much of the bridge between them goes the way of both, for how much they are tied
  const CLOTH_TIGHTEST = .4;          // the share of its length it keeps when it is pushed together: the rest lies in folds
  /* From a file: { kind: 'cloth', over: names, material, outline or mask, lines: [[[x, y], …], …], and its numbers by name }. */
  function cleanCloth(s, point, images, note) {
    const cover = cleanShapes([plain(s.cover) ? s.cover : s], point, images)[0], set = numbersOf(s, CLOTH_NUMBERS), given = Array.isArray(s.lines) ? s.lines : [];
    const as = own(COVERED, s.material) ? COVERED[s.material] : s.material;
    const pathOf = (l) => (Array.isArray(l) ? l.slice(0, CORNERS).map(point).filter(Boolean) : []);
    if (given.length > LINES_MOST) note(`more than ${LINES_MOST} lines on a cloth: the rest bends with it`);
    return {
      kind: 'cloth', cloth: true, set,
      name: typeof s.name === 'string' ? s.name.slice(0, 40) : '',
      material: own(CLOTHS, as) ? as : 'tight',
      over: (Array.isArray(s.over) ? s.over : [s.over]).filter((v) => typeof v === 'string').map((v) => v.slice(0, 40)),
      cover: cover || null,
      lines: given.slice(0, LINES_MOST).map(pathOf).filter((l) => l.length > 1)
    };
  }
  const liesUnder = ({ over }, s) => !over.length || [s.name, s.group, s.kind].some((v) => over.includes(v));

  /* layered: it is drawn by itself, so all of it is cloth, and what is not covered is drawn by something else. */
  function clothOf(s, size, all, layered = false, headH = 0) {
    const K = Object.assign({}, CLOTHS[s.material], s.set);
    let under = [], w = 0, h = 0, g = 1, half = 1, left = 0, top = 0;
    let moved = false, settled = false, lies0 = '', turn = 0, middle = [0, 0, 0];
    /* now, speed: how far each place has come and how fast, in threes, in dots; wants, wanted: what lies under it, now and before. */
    let now, speed, wants, wanted, bare, start, drags;          // drags: how hard it is dragged along, x and y
    /* coverAt, ends: where it is, though all of it may be drawn, and where its sheet ends. heft: how much of its own weight counts, none
       where it lies on what does not move. air: what slows it where nothing rubs on it. hangs: where it hangs free; above: which place
       holds the one below it. */
    let coverAt, ends, heft, air, hangs, above = 0;
    let rims;          // drawn by itself: which way is out where a part ends beside it, x and y, and how much that counts
    let spans = null;          // how much of each place is bridge, where it ties two halves
    let grip, hold, gap, aside, below, pulls, shows, cover, lines = [], field, visible, high, light, unfold, show;
    const toGrid = (x, y) => [(x - left) / g - .5, (y - top) / g - .5];

    function load(mask) {
      under = all.filter((q) => q.body.there).map(({ body, s: { tied, at } }) => ({ body, shape: body.shape, tied: num(tied), mid: at && tied ? body.shape.toGrid(...at) : null }));
      if (!under.length) return;
      half = under.reduce((a, q) => a + q.shape.half, 0) / under.length;
      const reach = under.map(({ shape: { middle: [x, y], oval, half: r, T } }) => {
        const far = max(...oval) + r * T.along;
        return [x - far, y - far, x + far, y + far];
      });
      const spread = s.material === 'loose' ? spreadOf(mask) : null;
      if (spread) reach.push(spread);
      const side = (n, pick) => pick(...reach.map((r) => r[n])), wide = side(2, max) - side(0, min), tall = side(3, max) - side(1, min);
      g = max(max(wide, tall) / 48, half / 6);
      w = Math.ceil(wide / g) + 4;
      h = Math.ceil(tall / g) + 4;
      left = side(0, min) - 2 * g;
      top = side(1, min) - 2 * g;
      const count = w * h, many = (n = 1) => new Float32Array(count * n);
      [now, speed, wants, wanted, bare, start] = [3, 3, 3, 3, 3, 3].map(many);
      [grip, hold, gap, aside, below, pulls, shows, cover, high, light, heft, air, hangs] = Array.from({ length: 13 }, () => many());
      field = many(2);
      drags = many(2);
      rims = many(3);
      coverAt = many();
      ends = many();
      visible = many(2);
      under.forEach((q) => tieTo(q, count));
      for (let i = 0; i < count; i++) placeOf(i, mask);
      const tied = under.filter((q) => q.mid);
      spans = tied.length > 1 ? Float32Array.from(gap, (v) => v * min(1, tied[0].tied * SPANS)) : null;
      if (spans) spans.forEach((v, i) => { grip[i] = max(grip[i], v); });
      air.set(gap);
      if (spread) hangFree(count);
      if (!layered) evened(cover, w, 1);
      /* How much of its own pull counts from each place to the one beside it and the one below: all of it where it spans a gap. */
      const free = Float32Array.from(gap, (v) => LAID + (1 - LAID) * v);
      for (let i = 0; i < count; i++) {
        if (i % w < w - 1) aside[i] = (free[i] + free[i + 1]) / 2;
        if (i < count - w) below[i] = (free[i] + free[i + w]) / 2;
        /* It ends at its hem. */
        if (spread && layered) {
          aside[i] *= 1 - abs(ends[i] - ends[min(count - 1, i + 1)]);
          below[i] *= 1 - abs(ends[i] - ends[min(count - 1, i + w)]);
        }
        pulls[i] = aside[i] + below[i] + (i % w ? aside[i - 1] : 0) + (i >= w ? below[i - w] : 0);
      }
      lines = s.lines.map(lineOf);
      unfold = unfoldOf(w, h, shows, new Float32Array(count).fill(CLOTH_TIGHTEST));
      show = showerOf({ w, h, g, lies: 0, toGrid }, size);
      restart();
    }
    /* How far it goes on the picture: left, top, right, bottom. */
    function spreadOf(mask) {
      const { outline } = s.cover || {};
      if (!mask && !outline) return null;
      const spots = outline ? outline.slice() : [];
      if (mask) for (let i = 0; i < 64 * 64; i++) {
        const p = [(i % 64 + .5) / 64 * size[0], (floor(i / 64) + .5) / 64 * size[1]];
        if (mask(...p) > .5) spots.push(p);
      }
      if (!spots.length) return null;
      return [min, min, max, max].map((pick, n) => pick(...spots.map((p) => p[n % 2])) + (n < 2 ? -1 : 1) * half * .5);
    }
    /* Below the middle of what carries it only its own pull and its weight are left. In one picture what is around it goes along a little
       way, so nothing tears at the hem. */
    function hangFree(count) {
      const { down, lies } = under[0].shape, [downX, downY] = turnBy(down, lies), inside = coverAt.slice();
      const along = (x, y) => x * downX + y * downY, from = min(...under.map(({ shape: { middle: [x, y] } }) => along(x, y)));
      if (!downX && !downY) return;
      above = abs(downY) >= abs(downX) ? (downY > 0 ? -w : w) : downX > 0 ? -1 : 1;
      /* Two places further than its rim, for what is read right at the hem. */
      if (layered) {
        for (let k = 0; k < 2; k++) {
          const was = inside.slice();
          for (let i = w; i < count - w; i++) inside[i] = max(was[i], was[i - 1], was[i + 1], was[i - w], was[i + w]);
        }
        for (let i = 0; i < count; i++) ends[i] = inside[i] = inside[i] > .3 ? 1 : 0;
      } else for (let k = 0; k < 2; k++) evened(inside, w, 2);
      for (let i = 0; i < count; i++) {
        const low = smooth(clamp((along(left + (i % w + .5) * g, top + (floor(i / w) + .5) * g) - from) / half));
        const rim = min(i % w, w - 1 - i % w, floor(i / w), h - 1 - floor(i / w));
        const free1 = low * smooth(clamp(inside[i] * 1.6)) * (rim ? 1 : 0);
        hold[i] += (HANGS - hold[i]) * free1 * (hold[i] > HANGS ? 1 : 0);
        shows[i] = max(shows[i], free1);
        heft[i] = max(heft[i], free1);
        air[i] = max(air[i], free1);
        hangs[i] = free1 * (1 - grip[i]);
      }
    }
    /* Where on the grid of a body each place lies, and how much it rests on it. */
    function tieTo(q, count) {
      const { shape } = q;
      q.base = new Int32Array(count).fill(-1);
      q.part = new Float32Array(count * 4);
      q.rests = new Float32Array(count);
      q.far = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const [x, y] = shape.toGrid(left + (i % w + .5) * g, top + (floor(i / w) + .5) * g);
        const column = floor(x), row = floor(y), r = x - column, t = y - row;
        const off = shape.offOf([x, y]);
        q.far[i] = (off - 1) * shape.half;
        q.rests[i] = smooth(clamp(1.6 * sqrt(max(0, 1 - (off / WRAPS) ** 2))));
        if (column < 0 || row < 0 || column > shape.w - 2 || row > shape.h - 2) continue;
        q.base[i] = row * shape.w + column;
        q.part.set([(1 - r) * (1 - t), r * (1 - t), (1 - r) * t, r * t], i * 4);
      }
      /* And the other way: where on the cloth each place of the body lies, for what it feels of it. */
      const many = shape.w * shape.h;
      q.feels = new Float32Array(many * 2);
      q.over = new Int32Array(many).fill(-1);
      q.share = new Float32Array(many * 4);
      for (let i = 0; i < many; i++) {
        const [x, y] = toGrid(...shape.toPicture(i % shape.w, floor(i / shape.w)));
        const column = floor(x), row = floor(y), r = x - column, t = y - row;
        if (column < 0 || row < 0 || column > w - 2 || row > h - 2) continue;
        q.over[i] = row * w + column;
        q.share.set([(1 - r) * (1 - t), r * (1 - t), (1 - r) * t, r * t], i * 4);
      }
    }
    /* Each part feels what it takes to drag along the cloth that lies on it. */
    function passBack() {
      if (!K.weight) return;
      under.forEach(({ body, shape, feels, over, share }) => {
        const co = cos(shape.lies) * K.weight / shape.g, si = sin(shape.lies) * K.weight / shape.g;
        for (let i = 0; i < over.length; i++) {
          const j = over[i] * 2, k = i * 4, l = j + w * 2;
          if (j < 0) continue;
          const x = drags[j] * share[k] + drags[j + 2] * share[k + 1] + drags[l] * share[k + 2] + drags[l + 2] * share[k + 3];
          const y = drags[j + 1] * share[k] + drags[j + 3] * share[k + 1] + drags[l + 1] * share[k + 2] + drags[l + 3] * share[k + 3];
          feels[i * 2] = -x * co - y * si;
          feels[i * 2 + 1] = x * si - y * co;
        }
        body.flesh.haul(feels);
      });
    }
    function placeOf(i, mask) {
      const x = left + (i % w + .5) * g, y = top + (floor(i / w) + .5) * g;
      let most = 0, rests = 0, between = 0;
      under.forEach((q, n) => {
        const j = q.base[i];
        if (j >= 0) most = max(most, q.shape.shows[j]);
        rests = max(rests, q.rests[i]);
        /* As far from the one as from the other, and near to both: that is the gap. */
        under.slice(n + 1).forEach((o) => {
          const a = q.far[i] / half, b = o.far[i] / half;
          between = max(between, exp(-(((a - b) / .3) ** 2)) * smooth(clamp(1.6 - max(a, b) * 2.5)));
        });
      });
      gap[i] = between;
      grip[i] = rests * (1 - between);
      hold[i] = HOLD * (1 - max(most, between)) ** 2;
      shows[i] = smooth(clamp(4 * max(most, between)));
      if (layered) rims.set(rimAt(i, between), i * 3);
      const { outline } = s.cover || {};
      coverAt[i] = mask ? mask(x, y) : outline ? clamp(.5 - fromShape(x, y, outline) / g) : 1;
      cover[i] = layered ? 1 : coverAt[i];
      heft[i] = clamp(grip[i] + between);
    }
    /* Where a part ends to the side, seen along the pull: out from there. */
    function rimAt(i, between) {
      const { shape, far } = under.reduce((a, q) => (q.far[i] < a.far[i] ? q : a)), [x, y] = turnBy(shape.down, shape.lies - shape.turned);
      const [a, b] = shape.outward(shape.toGrid(left + (i % w + .5) * g, top + (floor(i / w) + .5) * g)), l = Math.hypot(x, y);
      const across = l ? (a * y - b * x) / l : 0;
      if (!l) return [0, 0, 0];
      const way = Math.sign(across) / l, near = smooth(clamp(far[i] / shape.half * 2 + 1));
      return [y * way, -x * way, near * smooth(clamp(abs(across) * 2 - .4)) * (1 - between)];
    }
    /* A line as places a cell apart, and which cells go with which of them. */
    function lineOf(points) {
      const spots = [toGrid(...points[0])], near = [];
      for (let k = 1; k < points.length; k++) {
        const a = toGrid(...points[k - 1]), b = toGrid(...points[k]), steps = max(1, round(Math.hypot(b[0] - a[0], b[1] - a[1])));
        for (let n = 1; n <= steps; n++) spots.push([a[0] + (b[0] - a[0]) * n / steps, a[1] + (b[1] - a[1]) * n / steps]);
      }
      for (let i = 0; i < w * h; i++) {
        let far = 9, which = 0;
        spots.forEach(([x, y], n) => {
          const d = Math.hypot(x - i % w, y - floor(i / w));
          if (d < far) {
            far = d;
            which = n;
          }
        });
        if (far < 3.5) near.push([i, which, exp(-far * far / 2.9)]);
      }
      const inside = ([x, y]) => x >= 0 && y >= 0 && x < w - 1 && y < h - 1;
      return { spots: spots.map((p) => (inside(p) ? p : null)), near, rounds: min(60, Math.ceil(2 * (.5 * half / g) ** 2)) };
    }
    function restart() {
      moved = settled = false;
      lies0 = '';
      middle = [0, 0, 0];
      if (!under.length) return;
      [now, speed, wants, wanted, bare, field, visible, high, light, drags].forEach((l) => l.fill(0));
      passBack();
    }

    /* How far what lies under each place has come. */
    function feel() {
      wanted.set(wants);
      wants.fill(0);
      bare.fill(0);
      const rested = high.fill(0);
      under.forEach(({ body, shape, base, part, rests }) => {
        if (!body.moved) return;
        const { field: goes, relief, g: cell, w: wide, lies } = body.grid, co = cos(lies) * cell, si = sin(lies) * cell;
        for (let i = 0; i < base.length; i++) {
          const j = base[i], k = i * 4;
          if (j < 0) continue;
          const a = part[k], b = part[k + 1], c = part[k + 2], d = part[k + 3], l = j + wide;
          const u = goes[j * 2] * a + goes[j * 2 + 2] * b + goes[l * 2] * c + goes[l * 2 + 2] * d;
          const v = goes[j * 2 + 1] * a + goes[j * 2 + 3] * b + goes[l * 2 + 1] * c + goes[l * 2 + 3] * d;
          const x = u * co - v * si, y = u * si + v * co, z = (relief[j] * a + relief[j + 1] * b + relief[l] * c + relief[l + 1] * d) * cell;
          bare[i * 3] += x;
          bare[i * 3 + 1] += y;
          bare[i * 3 + 2] += z;
          const much = rests[i];
          wants[i * 3] += x * much;
          wants[i * 3 + 1] += y * much;
          wants[i * 3 + 2] += z * much;
        }
      });
      under.forEach(({ rests }) => { for (let i = 0; i < rests.length; i++) rested[i] += rests[i]; });
      for (let i = 0; i < rested.length; i++) if (rested[i]) for (let n = i * 3; n < i * 3 + 3; n++) wants[n] /= rested[i];
      if (spans) {
        const both = under.filter((q) => q.mid), way = [0, 0];
        both.forEach(({ body, mid: [x, y] }) => {
          const { field: goes, g: cell, w: wide, lies } = body.grid, j = (round(y) * wide + round(x)) * 2, [u, v] = turnBy([goes[j] * cell, goes[j + 1] * cell], lies);
          way[0] += u / both.length;
          way[1] += v / both.length;
        });
        for (let i = 0; i < spans.length; i++) {
          const v = spans[i];
          if (v < .01) continue;
          wants[i * 3] += (way[0] - wants[i * 3]) * v;
          wants[i * 3 + 1] += (way[1] - wants[i * 3 + 1]) * v;
        }
      }
    }
    /* One step of the sheet: from the speed it had to the one that fits what drags at it, what it lies on and its own pull, all as they
       will be at the end of the step. from, to: which share of the way of what is under it. */
    function small(dt, share, before, push) {
      const w0 = 2 * PI * K.hz, stiff = w0 * w0, rub = 2 * K.damp * w0, slide = K.slide * half;
      const own1 = stiff * (K.bridge * half / g) ** 2;
      const tug = own1 * dt * (dt + 2 * K.damp / w0), far = dt * stiff, count = w * h;
      start.set(speed);
      /* What does not depend on the speed that is looked for. */
      for (let i = 0; i < count; i++) {
        const k = i * 3, x = i % w, a = x ? k - 3 : k, b = x < w - 1 ? k + 3 : k, c = i >= w ? k - w * 3 : k;
        const d = i < count - w ? k + w * 3 : k;
        const toA = x ? aside[i - 1] : 0, toC = i >= w ? below[i - w] : 0;
        for (let n = 0; n < 3; n++) {
          const j = k + n, goal = wanted[j] + (wants[j] - wanted[j]) * share, goes = (wants[j] - wanted[j]) * (share - before) / dt;
          start[j] += far * (grip[i] * (goal - now[j]) - hold[i] * now[j]) + dt * rub * grip[i] * goes
            + dt * own1 * (now[a + n] * toA + now[b + n] * aside[i] + now[c + n] * toC + now[d + n] * below[i] - pulls[i] * now[j])
            + push[n] * heft[i];
        }
      }
      for (let turn1 = 0; turn1 < SWEEPS * 2; turn1++) {
        const back = turn1 % 2;
        for (let m = 0; m < count; m++) {
          const i = back ? count - 1 - m : m, k = i * 3, x = i % w;
          const a = x ? k - 3 : k, b = x < w - 1 ? k + 3 : k, c = i >= w ? k - w * 3 : k, d = i < count - w ? k + w * 3 : k;
          const less = 1 / (1 + (grip[i] + hold[i]) * dt * (rub + far) + pulls[i] * tug + .3 * w0 * dt * air[i]);
          const toA = tug * (x ? aside[i - 1] : 0), toB = tug * aside[i], toC = tug * (i >= w ? below[i - w] : 0), toD = tug * below[i];
          for (let n = 0; n < 3; n++) {
            const to = (start[k + n] + toA * speed[a + n] + toB * speed[b + n] + toC * speed[c + n] + toD * speed[d + n]) * less;
            speed[k + n] += HASTE * (to - speed[k + n]);
          }
        }
      }
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        for (let n = 0; n < 3; n++) now[k + n] += speed[k + n] * dt;
        if (!grip[i]) continue;
        const goesX = (wants[k] - wanted[k]) * (share - before) / dt, goesY = (wants[k + 1] - wanted[k + 1]) * (share - before) / dt;
        /* It slips so far and no further: then it is taken along. */
        const x = wanted[k] + (wants[k] - wanted[k]) * share - now[k];
        const y = wanted[k + 1] + (wants[k + 1] - wanted[k + 1]) * share - now[k + 1];
        const off = sqrt(x * x + y * y), part = grip[i] * (share - before);
        drags[i * 2] += part * (stiff * x + rub * (goesX - speed[k]));
        drags[i * 2 + 1] += part * (stiff * y + rub * (goesY - speed[k + 1]));
        if (off > slide) {
          const much = grip[i] * (1 - slide / off);
          now[k] += x * much;
          now[k + 1] += y * much;
          /* What it goes further away with is lost to that. */
          const away = min(0, (speed[k] - goesX) * x / off + (speed[k + 1] - goesY) * y / off) * grip[i];
          speed[k] -= away * x / off;
          speed[k + 1] -= away * y / off;
          drags[i * 2] -= away * x / off / dt * (share - before);
          drags[i * 2 + 1] -= away * y / off / dt * (share - before);
        }
        /* It is never behind what it lies on. Between two bodies there is air under it. */
        const least = wanted[k + 2] + (wants[k + 2] - wanted[k + 2]) * share - gap[i] * half * .5;
        if (now[k + 2] < least) {
          now[k + 2] = least;
          speed[k + 2] = max(0, speed[k + 2]);
        }
      }
      if (above) keepLength();
    }
    /* Cloth that hangs gets hardly any longer: each place is taken along by the one that holds it, from the top down. */
    function keepLength() {
      const longest = g * STRETCHES, shortest = -g * GATHERS, n = abs(above) === w ? 1 : 0, way = above < 0 ? 1 : -1;
      for (let m = 0; m < now.length / 3; m++) {
        const i = way > 0 ? m : now.length / 3 - 1 - m;
        if (hangs[i] < .02) continue;
        const k = i * 3 + n, o = (i + above) * 3 + n, longer = (now[k] - now[o]) * way;
        const off = (longer > longest ? longest - longer : longer < shortest ? shortest - longer : 0) * way * hangs[i];
        if (!off) continue;
        now[k] += off;
        speed[k] += (speed[o] - speed[k]) * hangs[i];
      }
    }
    function step(dt) {
      if (!under.length || !(dt > 0)) return;
      if (dt > .4) restart();
      const stirs = under.some((q) => q.body.moved);
      if (!stirs && !moved) return;
      /* What it lies on is at rest, and so is it. */
      const lain = under.map((q) => q.body.now[1][1] + ':' + q.body.moved).join(), same = lain === lies0;
      if (same && settled) return;
      lies0 = lain;
      feel();
      const steps = Math.ceil(min(dt, .4) / CLOTH_STEP - 1e-6), { jolt, leans } = under[0].body;
      const falls = FALLS * (headH || half) * min(dt, .4) / steps;
      const push = [leans[0] * falls - jolt[0] / steps, leans[1] * falls - jolt[1] / steps, 0];
      drags.fill(0);
      for (let k = 0; k < steps; k++) small(min(dt, .4) / steps, (k + 1) / steps, k / steps, push);
      passBack();
      let far = 0;
      for (let i = 0; i < now.length; i++) far = max(far, abs(now[i]), abs(speed[i]) * .05);
      turn++;
      if (!stirs && far < .002 * half) {
        restart();
        return;
      }
      let quick = 0;
      for (let i = 0; i < speed.length; i++) quick = max(quick, abs(speed[i]));
      settled = same && quick < .002 * half;
      if (settled) speed.fill(0);
      /* It and the part under it may each hold the other back by a hair: with nothing else pulling at them it lets go. */
      if (settled && far < .01 * half && !leans[0] && !leans[1]) {
        restart();
        return;
      }
      moved = true;
      ready();
    }
    /* What is seen: the cloth, and beside it what it does not cover. */
    function ready() {
      let all1 = 0;
      middle = [0, 0, 0];
      for (let i = 0; i < w * h; i++) {
        const k = i * 3, c = cover[i], show = shows[i];
        let x = now[k] * show * c + bare[k] * (1 - c), y = now[k + 1] * show * c + bare[k + 1] * (1 - c);
        /* What is under it does not come out beside it: there it pushes the cloth along, and takes it with it while it does. */
        if (rims[k + 2]) {
          const beside = (bare[k] - x) * rims[k] + (bare[k + 1] - y) * rims[k + 1];
          if (beside > 0) {
            const much = rims[k + 2] * smooth(clamp(beside / half / PUSHES));
            x += (bare[k] - x) * much;
            y += (bare[k + 1] - y) * much;
          }
        }
        const z = now[k + 2] * show * c + bare[k + 2] * (1 - c);
        field[i * 2] = x / g;
        field[i * 2 + 1] = y / g;
        high[i] = z / g;
        all1 += grip[i];
        middle[0] += x * grip[i];
        middle[1] += y * grip[i];
        middle[2] += z * grip[i];
      }
      middle = middle.map((v) => v / max(1, all1));
      lines.forEach(keepLine);
      const R = half / g;
      for (let i = w; i < w * h - w; i++) light[i] = shows[i] ? .12 * high[i] / R + .4 * (high[i + w] - high[i - w]) / 2 : 0;
      unfold(field, visible);
    }
    /* A line of the cloth goes as one curve: how far its places go is made even along it, its two ends stay, and what lies beside it comes
       along. */
    function keepLine({ spots, near, rounds }) {
      const read = (p, n) => {
        if (!p) return 0;
        const column = floor(p[0]), row = floor(p[1]), r = p[0] - column, t = p[1] - row, j = (row * w + column) * 2 + n;
        return (field[j] * (1 - r) + field[j + 2] * r) * (1 - t) + (field[j + w * 2] * (1 - r) + field[j + w * 2 + 2] * r) * t;
      };
      const change = [0, 1].map((n) => {
        const was = spots.map((p) => read(p, n));
        let list = was;
        for (let k = 0; k < rounds; k++) list = list.map((v, i) => (i && i < list.length - 1 ? (list[i - 1] + 2 * v + list[i + 1]) / 4 : v));
        return list.map((v, i) => v - was[i]);
      });
      near.forEach(([i, which, much]) => {
        field[i * 2] += change[0][which] * much * shows[i];
        field[i * 2 + 1] += change[1][which] * much * shows[i];
      });
    }
    return {
      load, restart, step,
      write(map) { if (moved) show(map, visible, light, 1); },
      get there() { return under.length > 0; },
      get moved() { return moved; },
      get now() { return [[middle[0], middle[1]], [middle[2], turn]]; },
      get most() { return half; },
      get grid() { return { w, h, g, lies: 0, depth: 1, field: visible, relief: high, light, shows, spot: toGrid }; }
    };
  }
