  /* ---- Springs: from how far each place goes to where each place of the picture comes from ----
     Based on: isotonic regression by pooling neighbours (Ayer and others, 1955) for the limit, here on the places of a line; and
     the grid drawn forwards as triangles by their edges (Pineda, 1988) for the way back. Own code.
     A soft part knows how far each place of its grid goes. A picture is drawn the other way round: each of its places asks where it
     comes from. That has one answer only where the picture does not fold over itself. Being drawn out never folds it; being pressed
     together by more than all of it does. So only that is limited, and only where it happens. */
  const LINES = [[1, 0], [0, 1], [1, 1], [1, -1]];          // the ways it is looked at: along the rows, the columns and both diagonals
  /* A cubic B-spline: how much each of four neighbours on a grid counts, a share f past the second. */
  const spline = (f) => {
    const g = 1 - f;
    return [g * g * g / 6, (4 - 6 * f * f + 3 * f * f * f) / 6, (4 - 6 * g * g + 3 * g * g * g) / 6, f * f * f / 6];
  };
  /* What one way gives the next may take back a little: so often at most, before and after it is evened out. */
  const ROUNDS = 3, LAST_ROUNDS = 12;
  const FLATTEST = .08, SMOOTHINGS = 24;          // a square keeps at least this share of its area; how often it is made even at most
  /* A place counts more the less of the movement it shows. What is held fast does not give. */
  const GIVES = .5, FAST = .03, HELD = 1e4;

  /* unfoldOf(w, h, shows, tightest) → (field, out): copies the field and moves apart what is pressed together too tightly. Along a line
     the places keep their order and at least a share of their distance (tightest), each as near as can be to where it was (least
     squares): so the room comes from right beside it, the rest stays, and what is held (shows 0) does not give. */
  function unfoldOf(w, h, shows, tightest) {
    const count = w * h, longest = max(w, h);
    const mean = new Float64Array(longest), weight = new Float64Array(longest), size = new Int32Array(longest);
    const rooms = new Float64Array(longest);
    const change = new Float32Array(count * 2), near = new Uint8Array(count);
    /* One line: `many` places from `first`, `next` apart, looked at along (ex, ey). */
    function loosen(list, first, next, many, ex, ey) {
      const unit = ex * ex + ey * ey;
      const at = (k) => list[(first + k * next) * 2] * ex + list[(first + k * next) * 2 + 1] * ey;
      let k0 = 1, p = first + next;
      for (let was = list[first * 2] * ex + list[first * 2 + 1] * ey; k0 < many; k0++, p += next) {
        const now = list[p * 2] * ex + list[p * 2 + 1] * ey;
        if (now - was < (tightest[p] - 1.02) * unit) break;
        was = now;
      }
      if (k0 === many) return false;
      let blocks = 0;
      for (let k = 0; k < many; k++) {
        rooms[k] = k ? rooms[k - 1] + (1 - tightest[first + k * next]) * unit : 0;
        mean[blocks] = at(k) + rooms[k];
        weight[blocks] = shows[first + k * next] > FAST ? 1 / (GIVES + shows[first + k * next]) : HELD;
        size[blocks] = 1;
        while (blocks && mean[blocks - 1] > mean[blocks]) {
          const both = weight[blocks - 1] + weight[blocks];
          mean[blocks - 1] = (mean[blocks - 1] * weight[blocks - 1] + mean[blocks] * weight[blocks]) / both;
          weight[blocks - 1] = both;
          size[blocks - 1] += size[blocks];
          blocks--;
        }
        blocks++;
      }
      for (let b = 0, k = 0; b < blocks; b++) {
        for (let n = 0; n < size[b]; n++, k++) {
          const i = (first + k * next) * 2, further = (mean[b] - rooms[k] - at(k)) / unit;
          list[i] += further * ex;
          list[i + 1] += further * ey;
        }
      }
      return true;
    }
    /* All lines one way. Each begins at the rim it comes in by. */
    function loosenAll(list, [ex, ey]) {
      const next = ey * w + ex;
      let any = false;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const before = x - ex >= 0 && y - ey >= 0 && y - ey < h;
          if (before) continue;
          const alongX = ex ? w - x : longest, alongY = ey > 0 ? h - y : ey < 0 ? y + 1 : longest, many = min(alongX, alongY);
          if (many > 1 && loosen(list, y * w + x, next, many, ex, ey)) any = true;
        }
      }
      return any;
    }
    const loosenLines = (list, rounds) => {
      let round1 = 0;
      for (let any = true; any && round1 < rounds; round1++) {
        any = false;
        LINES.forEach((line) => { if (loosenAll(list, line)) any = true; });
      }
      return round1 > 1;
    };
    /* roughly: only so well that what comes next knows how much room there is. */
    return (field, out, roughly = false) => {
      out.set(field);
      if (!loosenLines(out, roughly ? 1 : ROUNDS) || roughly) return out;
      /* What was moved apart is evened out, so no line has a kink where the limit begins; and what that made too tight again is
         loosened once more. */
      for (let i = 0; i < change.length; i++) change[i] = out[i] - field[i];
      evenedPairs(change, w, h);
      for (let i = 0; i < change.length; i++) out[i] = field[i] + (shows[i >> 1] > FAST ? change[i] : 0);
      loosenLines(out, LAST_ROUNDS);
      for (let turn = 0; turn < SMOOTHINGS && smoothFolds(out); turn++);
      return out;
    };
    /* What is left: a square that is pushed out of shape until it lies on its other side. There it is made even with what is around it. */
    function smoothFolds(list) {
      near.fill(0);
      let any = false;
      for (let i = 0; i < count - w; i++) {
        if (i % w === w - 1) continue;
        const a = i * 2, b = a + 2, c = a + w * 2, d = c + 2;
        /* Its four sides; between two of them at each corner lies its area there. */
        const topX = 1 + list[b] - list[a], topY = list[b + 1] - list[a + 1];
        const bottomX = 1 + list[d] - list[c], bottomY = list[d + 1] - list[c + 1];
        const leftX = list[c] - list[a], leftY = 1 + list[c + 1] - list[a + 1];
        const rightX = list[d] - list[b], rightY = 1 + list[d + 1] - list[b + 1];
        const upper = min(topX * leftY - topY * leftX, topX * rightY - topY * rightX);
        const lower = min(bottomX * leftY - bottomY * leftX, bottomX * rightY - bottomY * rightX);
        if (min(upper, lower) > FLATTEST) continue;
        any = true;
        near[i] = near[i + 1] = near[i + w] = near[i + w + 1] = 1;
      }
      if (!any) return false;
      const was = list.slice();
      for (let i = w; i < count - w; i++) {
        if (!near[i] || !shows[i]) continue;
        for (let n = i * 2; n < i * 2 + 2; n++) list[n] = (was[n - 2] + was[n + 2] + was[n - w * 2] + was[n + w * 2]) / 4;
      }
      return true;
    }
  }
  /* Pairs of numbers on a grid made smoother, in place: each with its neighbours. */
  function evenedPairs(list, w, h) {
    [[2, w], [w * 2, h]].forEach(([next, end]) => {
      const was = list.slice();
      for (let i = 0; i < was.length; i++) {
        const at = next === 2 ? (i >> 1) % w : floor((i >> 1) / w);
        list[i] = (was[at ? i - next : i] + 2 * was[i] + was[at < end - 1 ? i + next : i]) / 4;
      }
    });
  }

  /* showerOf(grid, size) → write(map, field, light, depth): adds what a grid shows to the map of the whole picture. grid:
     { w, h, g, lies, toGrid } as in region.js.
     The grid is drawn where it is now, as small triangles, into a sheet of the size of the map: so each place of the map learns where it
     came from without looking for it. */
  let drawnTo = null;          // one for all: how far what is seen there has come, x and y, and its light; empty between two uses
  function showerOf({ w, h, g, lies, toGrid }, size) {
    const cellX = size[0] / MAP, cellY = size[1] / MAP, EDGE = 1e-4, count = w * h, STILL = .004 * g;          // so little is no movement
    drawnTo = drawnTo || new Float32Array(MAP * MAP * 3);
    /* Where each place of the grid lies on the map, at rest and now; and what it brings there. */
    const co = cos(lies), si = sin(lies), [zeroX, zeroY] = toGrid(0, 0);
    const home = new Float64Array(count * 2), now = new Float64Array(count * 2), brings = new Float64Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = i % w - zeroX, y = floor(i / w) - zeroY;
      home[i * 2] = (x * co - y * si) * g / cellX - .5;
      home[i * 2 + 1] = (x * si + y * co) * g / cellY - .5;
    }
    let left = MAP, right = -1, top = MAP, bottom = -1;          // what was drawn to

    /* One triangle, on the places from x0 to x1 and y0 to y1. */
    function triangle(a, b, c, light, x0, x1, y0, y1) {
      const ax = now[a * 2], ay = now[a * 2 + 1], onX = now[b * 2] - ax, onY = now[b * 2 + 1] - ay;
      const upX = now[c * 2] - ax, upY = now[c * 2 + 1] - ay, area = onX * upY - onY * upX;
      if (area < 1e-9 && area > -1e-9) return;
      const part = 1 / area;
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const r = ((x - ax) * upY - (y - ay) * upX) * part, t = ((y - ay) * onX - (x - ax) * onY) * part, q = 1 - r - t;
          if (r < -EDGE || t < -EDGE || q < -EDGE) continue;
          const o = (y * MAP + x) * 3;
          drawnTo[o] = brings[a * 2] * q + brings[b * 2] * r + brings[c * 2] * t;
          drawnTo[o + 1] = brings[a * 2 + 1] * q + brings[b * 2 + 1] * r + brings[c * 2 + 1] * t;
          drawnTo[o + 2] = light[a] * q + light[b] * r + light[c] * t;
        }
      }
    }
    function drawGrid(field, light) {
      for (let i = 0; i < count; i++) {
        const u = field[i * 2], v = field[i * 2 + 1];
        const x = brings[i * 2] = (u * co - v * si) * g, y = brings[i * 2 + 1] = (u * si + v * co) * g;
        now[i * 2] = home[i * 2] + x / cellX;
        now[i * 2 + 1] = home[i * 2 + 1] + y / cellY;
      }
      for (let i = 0; i < count - w; i++) {
        const b = i + 1, c = i + w, d = c + 1;
        if (b % w === 0) continue;
        /* Which places of the map its square lies over now: often none, and then there is nothing to do. */
        const ax = now[i * 2], bx = now[b * 2], cx = now[c * 2], dx = now[d * 2];
        let low = ax < bx ? ax : bx, high = ax < bx ? bx : ax;
        if (cx < low) low = cx;
        else if (cx > high) high = cx;
        if (dx < low) low = dx;
        else if (dx > high) high = dx;
        const x0 = low > 0 ? Math.ceil(low - EDGE) : 0, x1 = high < MAP - 1 ? floor(high + EDGE) : MAP - 1;
        if (x0 > x1) continue;
        const ay = now[i * 2 + 1], by = now[b * 2 + 1], cy = now[c * 2 + 1], dy = now[d * 2 + 1];
        low = ay < by ? ay : by;
        high = ay < by ? by : ay;
        if (cy < low) low = cy;
        else if (cy > high) high = cy;
        if (dy < low) low = dy;
        else if (dy > high) high = dy;
        const y0 = low > 0 ? Math.ceil(low - EDGE) : 0, y1 = high < MAP - 1 ? floor(high + EDGE) : MAP - 1;
        if (y0 > y1) continue;
        /* Where nothing goes anywhere a place is seen where it is. */
        if (!field[i * 2] && !field[i * 2 + 1] && !field[b * 2] && !field[b * 2 + 1]
          && !field[c * 2] && !field[c * 2 + 1] && !field[d * 2] && !field[d * 2 + 1]) continue;
        triangle(i, b, c, light, x0, x1, y0, y1);
        triangle(d, c, b, light, x0, x1, y0, y1);
        if (x0 < left) left = x0;
        if (x1 > right) right = x1;
        if (y0 < top) top = y0;
        if (y1 > bottom) bottom = y1;
      }
    }
    /* At the rim of the picture nothing is left to come in from beyond: there the way inwards runs out over a band that is several times
       as wide as the way itself, so what was drawn is drawn out a little, no row of it is seen twice, and nothing from beyond is ever
       shown. Along the rim and outwards it moves as it likes. room: how far it is from there to the rim; much: how much of this is
       needed: nothing while all that comes in comes from well inside. */
    const short = (v, room, way, much) => (
      much && room < way * RIM_BAND ? v * (1 - much * (1 - smooth(max(0, room) / way / RIM_BAND))) : v
    );
    /* used: which share of its way from the rim a place uses at most. From 1 on something would come from beyond. */
    const neededFor = (used) => smooth(clamp((used - RIM_NEAR) / (1 - RIM_NEAR)));

    /* Where another part has moved something already a place asks from there, one after the other: two parts that lie over each other then
       fold nothing between them. */
    return function write(map, field, light, depth) {
      const { data } = map, deep = map.deep.data;
      left = top = MAP;
      right = bottom = -1;
      drawGrid(field, light);
      if (right < 0) return;
      /* The furthest anything goes to each of the four sides. */
      let east = 0, west = 0, south = 0, north = 0, usedE = 0, usedW = 0, usedS = 0, usedN = 0;
      for (let y = top; y <= bottom; y++) {
        for (let o = (y * MAP + left) * 3, end = (y * MAP + right) * 3; o <= end; o += 3) {
          const u = drawnTo[o], v = drawnTo[o + 1];
          const x = (o / 3 % MAP + .5) * cellX, down = (y + .5) * cellY;
          if (u > 0) {
            if (u > east) east = u;
            if (u > x * usedE) usedE = u / x;
          } else if (u < 0) {
            if (-u > west) west = -u;
            if (-u > (size[0] - x) * usedW) usedW = -u / (size[0] - x);
          }
          if (v > 0) {
            if (v > south) south = v;
            if (v > down * usedS) usedS = v / down;
          } else if (v < 0) {
            if (-v > north) north = -v;
            if (-v > (size[1] - down) * usedN) usedN = -v / (size[1] - down);
          }
        }
      }
      const muchE = neededFor(usedE), muchW = neededFor(usedW), muchS = neededFor(usedS), muchN = neededFor(usedN);
      /* What moved it before may bring it from so much further. */
      const x0 = max(0, floor(left - map.far / cellX)), x1 = min(MAP - 1, Math.ceil(right + map.far / cellX));
      const y0 = max(0, floor(top - map.far / cellY)), y1 = min(MAP - 1, Math.ceil(bottom + map.far / cellY));
      for (let row = y0; row <= y1; row++) {
        for (let column = x0; column <= x1; column++) {
          const i = row * MAP + column, goneX = data[i * 2], goneY = data[i * 2 + 1];
          let u, v, z;
          if (!goneX && !goneY) {
            u = drawnTo[i * 3];
            v = drawnTo[i * 3 + 1];
            z = drawnTo[i * 3 + 2];
          } else {
            const fromX = clamp(column - goneX / cellX, 0, MAP - 1.001), fromY = clamp(row - goneY / cellY, 0, MAP - 1.001);
            const x = floor(fromX), y = floor(fromY);
            if (x + 1 < left || y + 1 < top || x > right || y > bottom) continue;
            const r = fromX - x, t = fromY - y, a = (y * MAP + x) * 3, c = a + MAP * 3;
            const one = (1 - r) * (1 - t), two = r * (1 - t), three = (1 - r) * t, four = r * t;
            u = drawnTo[a] * one + drawnTo[a + 3] * two + drawnTo[c] * three + drawnTo[c + 3] * four;
            v = drawnTo[a + 1] * one + drawnTo[a + 4] * two + drawnTo[c + 1] * three + drawnTo[c + 4] * four;
            z = drawnTo[a + 2] * one + drawnTo[a + 5] * two + drawnTo[c + 2] * three + drawnTo[c + 5] * four;
          }
          if (abs(u) + abs(v) < STILL) u = v = 0;
          if (!u && !v && !z) continue;
          const x = (column + .5) * cellX - goneX, y = (row + .5) * cellY - goneY;
          if (u) data[i * 2] += u > 0 ? short(u, x - cellX * .75, east, muchE) : short(u, size[0] - x - cellX * .75, west, muchW);
          if (v) data[i * 2 + 1] += v > 0 ? short(v, y - cellY * .75, south, muchS) : short(v, size[1] - y - cellY * .75, north, muchN);
          deep[i] += z * depth;
        }
      }
      map.far += max(east, west, south, north);
      for (let y = top; y <= bottom; y++) drawnTo.fill(0, (y * MAP + left) * 3, (y * MAP + right + 1) * 3);
    };
  }
