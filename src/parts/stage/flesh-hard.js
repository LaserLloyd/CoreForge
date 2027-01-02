  /* ---- Springs: what is hard, and a soft part in columns ----
     A box with round edges { at, half, axes, round } or a bar { from, to, round }, in the frame of whatever asks: a seat, a leg, a hand, a floor.
       outOf(o, x, y, z, ahead) -> nearHard: [how far out of it, less than 0 inside; the way out]. Read it before it is asked again
       hardBeside(...): the same in the way of a part in columns (flesh.js): blocks (flesh-layers.js) have a skin that lies on things;
         columns have none, so what is seen goes out of the way, as far as it lies in there and never out on the far side. It has no weight
         of its own that way: a hand that hits is for hit() and press(). What it makes room with comes out beside it (flesh-size.js).
           look(bones): where all of it is now; true when something near it has moved. push(under, clear): on what is seen; how deep it is let in */
  const nearHard = new Float64Array(4);
  const outOf = (o, x, y, z, ahead = 0) => {
    if (o.half) {
      const a = x - o.at[0], b = y - o.at[1], c = z - o.at[2], T = o.axes, h = o.half, R = o.round;
      const p = a * T[0] + b * T[1] + c * T[2], q = a * T[3] + b * T[4] + c * T[5], r = a * T[6] + b * T[7] + c * T[8], qp = abs(p) - h[0] + R, qq = abs(q) - h[1] + R, qr = abs(r) - h[2] + R;
      /* What stood in front of it as drawn comes out in front again and not at its side, however deep it was pressed. */
      if (ahead) {
        const [k, sign] = o.out, v = [p, q, r][k] * sign, [a1, b1] = [[qq, qr], [qp, qr], [qp, qq]][k], side = max(0, a1) ** 2 + max(0, b1) ** 2;
        const deep = side < R * R ? v - h[k] + R - sqrt(R * R - side) : 0;
        if (deep < 0) {
          nearHard[0] = deep * smooth(clamp(RIM_EASES * (1 - side / (R * R))));          // over the rim by degrees: what is pushed there all or not at all never comes to rest
          for (let m = 0; m < 3; m++) nearHard[m + 1] = T[k * 3 + m] * sign;
          return nearHard;
        }
      }
      let n0 = max(0, qp), n1 = max(0, qq), n2 = max(0, qr), l = n0 + n1 + n2;
      if (l > 0) {
        l = sqrt(n0 * n0 + n1 * n1 + n2 * n2);
        nearHard[0] = l - R;
      } else {
        l = 1;
        nearHard[0] = max(qp, qq, qr) - R;
        if (qp > qq && qp > qr) n0 = 1;
        else if (qq > qr) n1 = 1;
        else n2 = 1;
      }
      n0 *= (p < 0 ? -1 : 1) / l;
      n1 *= (q < 0 ? -1 : 1) / l;
      n2 *= (r < 0 ? -1 : 1) / l;
      nearHard[1] = n0 * T[0] + n1 * T[3] + n2 * T[6];
      nearHard[2] = n0 * T[1] + n1 * T[4] + n2 * T[7];
      nearHard[3] = n0 * T[2] + n1 * T[5] + n2 * T[8];
    } else {
      const dx = o.to[0] - o.from[0], dy = o.to[1] - o.from[1], dz = o.to[2] - o.from[2], t = clamp(((x - o.from[0]) * dx + (y - o.from[1]) * dy + (z - o.from[2]) * dz) / max(1e-9, dx * dx + dy * dy + dz * dz));
      const a = x - o.from[0] - dx * t, b = y - o.from[1] - dy * t, c = z - o.from[2] - dz * t, l = sqrt(a * a + b * b + c * c) || 1e-9;
      nearHard[0] = l - o.round;
      nearHard[1] = a / l;
      nearHard[2] = b / l;
      nearHard[3] = c / l;
    }
    return nearHard;
  };
  const HARD_GIVES = .75, RIM_EASES = 2;          // HARD_GIVES: so far in, in radii, it goes out of the way; what is deeper is let in
  function hardBeside({ has, pos, nor, o, body }) {
    const all = body.filter((b) => b.bone && b.bone !== o.bone), soft = has.map(([i, much], e) => [i * 3, much, e]).filter((q) => q[1] > .02), most = HARD_GIVES * o.radius;
    const far = max(...soft.map(([i]) => Math.hypot(...o.centre.map((v, k) => pos[i + k] - v)))) + o.radius * .5;
    const at = (b, bones) => {
      const mine = bones && (bones[o.bone] || bones.chest), its = bones && bones[b.bone], ways = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
      const point = (p) => (mine && its ? back3(mine.R, turned3(its.R, p.map((v, k) => v - its.r[k])).map((v, k) => v + its.p[k] - mine.p[k])).map((v, k) => v + mine.r[k]) : p);
      return b.half ? { at: point(b.at), half: b.half, axes: ways.flatMap((a) => (mine && its ? back3(mine.R, turned3(its.R, a)) : a)), round: b.round } : { from: point(b.from), to: point(b.to), round: b.round };
    };
    const may = all.map((b) => Float32Array.from(soft, ([i]) => min(0, outOf(at(b, null), pos[i], pos[i + 1], pos[i + 2])[0])));
    let now = [], was = '', sunk = 0;
    return {
      look(bones) {
        now = all.map((b, n) => ({ n, b: at(b, bones) })).filter(({ b }) => outOf(b, ...o.centre)[0] < far);
        const is = now.map(({ n, b }) => [n, ...(b.at || b.from), ...(b.axes || b.to)].map((v) => Math.round(v * 2e4)).join()).join(';');
        const moved = is !== was;
        was = is;
        return moved;
      },
      push(under, clear) {
        sunk = 0;
        for (let q = 0; q < soft.length; q++) {
          const [i, much, e] = soft[q];
          let gone = 0, near1 = far;
          for (const { n, b } of now) for (let turn = 0; turn < 3; turn++) {
            const x = pos[i] + under[i], y = pos[i + 1] + under[i + 1], z = pos[i + 2] + under[i + 2];
            const off = outOf(b, x, y, z)[0] - may[n][q];
            near1 = min(near1, max(0, off));
            if (off > -1e-5) break;
            let [, a, c, d] = nearHard, go = -off;
            /* Gone through the middle of it: back in, and not out on its far side. */
            const out = a * nor[i] + c * nor[i + 1] + d * nor[i + 2];
            if (out > 0) {
              go = b.half ? go : out * (b.round - go) + sqrt(max(0, b.round ** 2 - (1 - out * out) * (b.round - go) ** 2));
              [a, c, d] = [-nor[i], -nor[i + 1], -nor[i + 2]];
            }
            const goes = min(go, max(0, most - gone));
            if (goes < go) sunk = max(sunk, go - goes);
            gone += goes;
            under[i] += a * goes;
            under[i + 1] += c * goes;
            under[i + 2] += d * goes;
          }
          clear[e] = near1;
        }
      },
      get sunk() { return sunk; }
    };
  }
