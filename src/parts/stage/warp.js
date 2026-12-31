  /* ---- Springs: from how far each place goes to where each place of the picture comes from ----
     Based on: isotonic regression by pooling neighbours (Ayer and others, 1955) for the limit, here on the places of a line; and
     Newton's method for the way back through a field that is linear between its places. Own code.
     A soft part knows how far each place of its grid goes. A picture is drawn the other way round: each of its places asks where it
     comes from. That has one answer only where the picture does not fold over itself. Being drawn out never folds it; being pressed
     together by more than all of it does. So only that is limited, and only where it happens. */
  const LINES = [[1, 0], [0, 1], [1, 1], [1, -1]];          // the ways it is looked at: along the rows, the columns and both diagonals
  /* What one way gives the next may take back a little: so often at most, before and after it is evened out. */
  const ROUNDS = 3, LAST_ROUNDS = 12;
  const FLATTEST = .08, SMOOTHINGS = 24;          // a square keeps at least this share of its area; how often it is made even at most
  /* A place counts more the less of the movement it shows. What is held fast does not give. */
  const GIVES = .5, FAST = .03, HELD = 1e4;

  /* unfoldOf(w, h, shows, tightest) → (field, out): copies the field and moves apart what is pressed together too tightly. Along a line the
     places keep their order and at least a share of their distance (tightest), each as near as can be to where it was (least squares): so the room
     comes from right beside it, the rest stays, and what is held (shows 0) does not give. */
  function unfoldOf(w, h, shows, tightest) {
    const count = w * h, longest = max(w, h);
    const mean = new Float64Array(longest), weight = new Float64Array(longest), size = new Int32Array(longest);
    const rooms = new Float64Array(longest);
    const change = new Float32Array(count * 2), near = new Uint8Array(count);
    /* One line: `many` places from `first`, `next` apart, looked at along (ex, ey). */
    function loosen(list, first, next, many, ex, ey) {
      const unit = ex * ex + ey * ey;
      const at = (k) => list[(first + k * next) * 2] * ex + list[(first + k * next) * 2 + 1] * ey;
      let tight = false;
      for (let k = 1, i = first * 2, was = list[i] * ex + list[i + 1] * ey; k < many && !tight; k++) {
        i += next * 2;
        const now = list[i] * ex + list[i + 1] * ey;
        tight = now - was < (tightest[i >> 1] - 1.02) * unit;
        was = now;
      }
      if (!tight) return false;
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
    return (field, out) => {
      out.set(field);
      if (!loosenLines(out, ROUNDS)) return out;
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

  /* sourceOf(w, h) → { begin(field), find(x, y, u, v) }: which place of the grid is seen at (x, y) now, looked for from a first guess,
     (u, v) before it. The answer lies in x, y of what comes back. */
  function sourceOf(w, h) {
    const NEAR = .004, STRIDE = 1.5, MOST_LOOKS = 12;          // in places of the grid: near enough, the longest stride; how often it looks
    const answer = { x: 0, y: 0 };
    /* The squares where something goes somewhere; everywhere else a place is seen where it is. */
    const goes = new Uint8Array(w * h);
    let field = null;
    /* From a first guess to the place, by the slope of the field. False when it does not get there. */
    function walk(x, y, fromX, fromY) {
      let sx = clamp(fromX, 0, w - 1.001), sy = clamp(fromY, 0, h - 1.001);
      for (let look = 0; look < MOST_LOOKS; look++) {
        const column = floor(sx), row = floor(sy), r = sx - column, t = sy - row;
        const a = (row * w + column) * 2, b = a + 2, c = a + w * 2, d = c + 2;
        const upperU = field[a] + (field[b] - field[a]) * r, lowerU = field[c] + (field[d] - field[c]) * r;
        const upperV = field[a + 1] + (field[b + 1] - field[a + 1]) * r, lowerV = field[c + 1] + (field[d + 1] - field[c + 1]) * r;
        const offX = x - sx - upperU - (lowerU - upperU) * t, offY = y - sy - upperV - (lowerV - upperV) * t;
        if (abs(offX) + abs(offY) < NEAR) {
          answer.x = sx;
          answer.y = sy;
          return true;
        }
        const xx = 1 + (field[b] - field[a]) * (1 - t) + (field[d] - field[c]) * t, xy = lowerU - upperU;
        const yx = (field[b + 1] - field[a + 1]) * (1 - t) + (field[d + 1] - field[c + 1]) * t;
        const yy = 1 + lowerV - upperV, det = xx * yy - xy * yx;
        if (det < .01) return false;
        let goX = (offX * yy - offY * xy) / det, goY = (offY * xx - offX * yx) / det;
        const far = Math.hypot(goX, goY);
        if (far > STRIDE) {
          goX *= STRIDE / far;
          goY *= STRIDE / far;
        }
        sx = clamp(sx + goX, 0, w - 1.001);
        sy = clamp(sy + goY, 0, h - 1.001);
      }
      return false;
    }
    /* The same without a guess, for the few places where a walk went astray: which square lies over it now, looked at as two triangles. */
    function search(x, y) {
      for (let i = 0; i < w * h - w; i++) {
        const column = i % w, row = floor(i / w);
        if (column === w - 1) continue;
        for (let half1 = 0; half1 < 2; half1++) {
          const a = (half1 ? i + w + 1 : i) * 2, b = (half1 ? i + w : i + 1) * 2, c = (half1 ? i + 1 : i + w) * 2, way = half1 ? -1 : 1;
          const acrossX = way + field[b] - field[a], acrossY = field[b + 1] - field[a + 1];
          const downX = field[c] - field[a], downY = way + field[c + 1] - field[a + 1], area = acrossX * downY - acrossY * downX;
          const offX = x - column - half1 - field[a], offY = y - row - half1 - field[a + 1];
          const r = (offX * downY - offY * downX) / area, t = (offY * acrossX - offX * acrossY) / area;
          if (!(r >= -1e-3 && t >= -1e-3 && r + t <= 1.002)) continue;
          const sx = column + half1 + way * r, sy = row + half1 + way * t;
          if (walk(x, y, sx, sy)) return true;
          answer.x = clamp(sx, 0, w - 1.001);
          answer.y = clamp(sy, 0, h - 1.001);
          return true;
        }
      }
      return false;
    }
    return {
      begin(now) {
        field = now;
        for (let i = 0; i < w * h - w - 1; i++) {
          const a = i * 2, c = a + w * 2;
          goes[i] = field[a] || field[a + 1] || field[a + 2] || field[a + 3] || field[c] || field[c + 1] || field[c + 2] || field[c + 3] ? 1 : 0;
        }
      },
      find(x, y, u, v) {
        if (!goes[floor(y) * w + floor(x)] && !u && !v) {
          answer.x = x;
          answer.y = y;
          return answer;
        }
        if (walk(x, y, x - u, y - v) || walk(x, y, x, y) || search(x, y)) return answer;
        answer.x = clamp(x - u, 0, w - 1.001);          // nowhere: what was seen there stays
        answer.y = clamp(y - v, 0, h - 1.001);
        return answer;
      }
    };
  }
