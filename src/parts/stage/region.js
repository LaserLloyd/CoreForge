  /* ---- Springs: the shape of one soft part, laid out on a grid ----
     Based on: a height field over the picture for the shape (thickness as a dome over the distance to the edge). Own code.
     regionOf(s, …) takes a region as the file has it (deform.js cleans it) and works out once what bodies.js wants to know at every
     place of a small grid: how much of the movement shows there, how firmly it is tied, how thick it is, how late it is, and where its
     fold, its ground and the stiff things on it are. The grid is laid along the pull the picture was drawn with, so a part swings the
     same whichever way up it was drawn. */
  const HOLDS = .6;          // how much less shows where it is held
  const MEETS = 3;          // how much stiffer a half of a pair is towards the other one than away from it
  const FOLD = .75;          // how much less shows along the fold below, seen from the side
  /* The share of its length that a part, the skin around it, and what lies between two halves keeps when it is pressed together. */
  const FULL = .7, THIN = .25, BETWEEN = .55;
  const OWN_TIME = [.95, 1.07];          // one before the other: how quickly the front one swings and the one behind, so the two are not one thing
  const APART = .1;          // how much quicker one of two halves swings than the other: they are never twins, and in a run still nearly together
  const ASIDE = .6;          // how far a half of a pair gets broader away from the other one: 0 to both sides, 1 only outwards
  const SIDES = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  const turnBy = (p, angle) => [p[0] * cos(angle) - p[1] * sin(angle), p[0] * sin(angle) + p[1] * cos(angle)];
  /* How far a place is from a shape of points, below 0 inside. */
  const fromShape = (x, y, points) => {
    let far = 1e9, inside = false;
    points.forEach((b, i) => {
      const a = points[(i || points.length) - 1], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1));
      far = min(far, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t));
      if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) / dy * dx) inside = !inside;
    });
    return inside ? -far : far;
  };
  /* How far a place is from an oval, below 0 inside. Without a crease, so nothing that hangs on it has one. */
  const fromOval = (p, q, a, b) => {
    const k = Math.hypot(p / a, q / b), slope = Math.hypot(p / a / a, q / b / b);
    return slope > 1e-9 ? k * (k - 1) / slope : -min(a, b);
  };
  /* A grid of numbers made smoother, in place: each with its neighbours, along the rows and then along the columns. */
  const evened = (list, w, rounds) => {
    const h = list.length / w;
    for (let r = 0; r < rounds; r++) {
      [1, w].forEach((next) => {
        const was = list.slice(), end = (next === 1 ? w : h) - 1;
        for (let i = 0; i < was.length; i++) {
          const at = next === 1 ? i % w : floor(i / w);
          list[i] = (was[at ? i - next : i] + 2 * was[i] + was[at < end ? i + next : i]) / 4;
        }
      });
    }
    return list;
  };
  /* How far each place of a grid is from the nearest one that is not in it. */
  const depthsOf = (inside, w) => {
    const far = Float64Array.from(inside, (v) => (v ? 1e18 : 0));
    for (let x = 0; x < w; x++) spreadLine(far, x, w, far.length / w);
    for (let first = 0; first < far.length; first += w) spreadLine(far, first, 1, w);
    return Array.from(far, (v) => min(1e9, sqrt(v)));
  };
  /* An oval around all that is white in a mask. */
  function ovalOfMask(mask, size) {
    let left = 1e9, top = 1e9, right = -1e9, bottom = -1e9;
    mask.data.forEach((v, i) => {
      if (!(v > .5)) return;
      const x = i % mask.width, y = floor(i / mask.width);
      left = min(left, x);
      top = min(top, y);
      right = max(right, x + 1);
      bottom = max(bottom, y + 1);
    });
    if (right < left) return null;
    const cellX = size[0] / mask.width, cellY = size[1] / mask.height;
    return {
      at: [(left + right) / 2 * cellX, (top + bottom) / 2 * cellY],
      long: [(right - left) * .6 * cellX, (bottom - top) * .6 * cellY]
    };
  }

  /* s: the region; size: of the picture; drawn: the pull it was drawn with; headH: how high the head is, to know how big a part is;
     mask: { width, height, data }, one number for each place of the picture, 1 where something may move, or nothing; masks: those of
     what lies on it. Nothing comes back when nothing of it can move. */
  const regionOf = (...given) => atOnce(regionIn(...given));
  function* regionIn(s, size, weight, headH, mask, masks) {
    /* Hung from further round it is as if the whole of it was drawn turned by that: the grid, what holds it and the weight alike. */
    const turned = num(s.anchor) * PI / 180, drawn = turned ? turnBy(weight, turned) : weight;
    if (!COVERS[s.material][2]) return null;          // under a plate nothing gives
    const read = (m, x, y) => {
      const column = clamp(floor(x / size[0] * m.width), 0, m.width - 1);
      const row = clamp(floor(y / size[1] * m.height), 0, m.height - 1);
      return m.data[row * m.width + column];
    };
    const may = (x, y) => (mask ? read(mask, x, y) : 1);
    let at = s.at, long = s.size;
    if (!at || !long) {
      const found = ovalOfMask(mask, size);
      if (!found) return null;
      at = found.at;
      long = found.long;
    }
    const turn = num(s.turn) * PI / 180, c = cos(turn), sn = sin(turn), half = min(long[0], long[1]);
    const T = tunedBody(Object.assign({ own: IN_PICTURES[s.kind] }, s), headH ? sqrt(long[0] * long[1]) / headH : 0); if (s.front) T.hz *= s.front === s.half ? OWN_TIME[0] : OWN_TIME[1];
    builtOn(T, s);
    /* side: which way it is held, when it hangs from one side of itself; atPoint: when it hangs from a point. */
    const side = own(SIDES, s.hold) && turnBy(SIDES[s.hold], turn), atPoint = Array.isArray(s.hold), oneSided = side || atPoint;
    const along = drawn[0] || drawn[1] ? drawn : (side && side.map((v) => -v)) || [0, 1];
    /* lies: how the grid is turned on the picture; down: the pull it was drawn with, seen from the grid. */
    const lies = Math.atan2(-along[0], along[1]), down = turnBy(drawn, -lies), cosIn = cos(turn - lies), sinIn = sin(turn - lies);

    /* The grid: as fine as the part needs, with a ring around it that is taken along. */
    const wide = Math.hypot(long[0] * cosIn, long[1] * sinIn);
    const tall = Math.hypot(long[0] * sinIn, long[1] * cosIn), ring = half * T.along;
    const reachX = wide + ring, reachY = tall + ring + (own(SIDES, s.hold) ? .55 * half : 0), longest = max(reachX, reachY) * 2;
    const g = max(longest / 44, min(longest / 26, half / 4.5)), w = Math.ceil(reachX * 2 / g) + 4;
    const h = Math.ceil(reachY * 2 / g) + 4, count = w * h;
    const toPicture = (x, y) => {
      const q = turnBy([(x + .5 - w / 2) * g, (y + .5 - h / 2) * g], lies);
      return [at[0] + q[0], at[1] + q[1]];
    };
    const toGrid = (x, y) => {
      const q = turnBy([x - at[0], y - at[1]], -lies);
      return [q[0] / g + w / 2 - .5, q[1] / g + h / 2 - .5];
    };
    const toOval = (x, y) => {
      const dx = x - at[0], dy = y - at[1];
      return [dx * c + dy * sn, dy * c - dx * sn];
    };
    const each = (make) => Float32Array.from({ length: count }, (_, i) => make(...toPicture(i % w, floor(i / w)), i));

    /* Where it is held, and which way is up. */
    const reach = side ? Math.hypot((side[0] * c + side[1] * sn) * long[0], (side[1] * c - side[0] * sn) * long[1]) : 0;
    const held = side ? [at[0] + side[0] * reach, at[1] + side[1] * reach] : atPoint ? s.hold : at;
    const heavy = Math.hypot(drawn[0], drawn[1]), up = heavy ? [-drawn[0] / heavy, -drawn[1] / heavy] : [0, 0];
    const part = [];
    for (let i = 0; i < count; i++) {
      const [x, y] = toPicture(i % w, floor(i / w)), [p, q] = toOval(x, y);
      part.push(may(x, y) > .5 && Math.hypot(p / long[0], q / long[1]) < 1 ? 1 : 0);
    }
    let furthest = 1;
    if (atPoint) part.forEach((there, i) => {
      if (!there) return;
      const [x, y] = toPicture(i % w, floor(i / w));
      furthest = max(furthest, Math.hypot(x - held[0], y - held[1]));
    });
    /* How far each place is from where it hangs, 0 to 1: that end leads and the other comes last. */
    const loose = each((x, y) => {
      if (side) return ((held[0] - x) * side[0] + (held[1] - y) * side[1]) / (reach * 2);
      if (atPoint) return Math.hypot(x - held[0], y - held[1]) / furthest;
      return heavy ? .5 - ((x - at[0]) * up[0] + (y - at[1]) * up[1]) / tall / 2 : 0;
    });
    const ground = s.floor ? groundOf(s.floor) : null;
    /* How high over the ground. */
    function groundOf(line) {
      const dx = line[1][0] - line[0][0], dy = line[1][1] - line[0][1], l = Math.hypot(dx, dy) || 1;
      const facing = (at[0] - line[0][0]) * -dy + (at[1] - line[0][1]) * dx < 0 ? -1 : 1;
      const nx = -dy / l * facing, ny = dx / l * facing;
      const above = each((x, y) => ((x - line[0][0]) * nx + (y - line[0][1]) * ny) / half);
      return { above, way: turnBy([nx, ny], -lies), much: above.map((v) => smooth(clamp(v / .9))) };
    }

    /* On one picture two halves share what lies between them: each fades out towards the other, and what is between goes least of all. */
    const meets = s.other && !s.layered && !s.front ? meetingOf(s, s.other) : null;
    const mine = (x, y) => smooth(clamp(.4 + (meets.at - x * meets.way[0] - y * meets.way[1]) / (.5 * half)));
    yield;
    const shows = showsOf();
    yield;
    /* How much of the movement shows at each place. */
    function showsOf() {
      const level = side && heavy ? 1 - abs(side[0] * up[0] + side[1] * up[1]) : 0;
      const inMask = mask ? depthsOf(each((x, y) => (may(x, y) > .5 ? 1 : 0)), w).map((d) => (d > 1e8 ? 1e3 : max(0, d - 2))) : null;
      const inside = inMask ? evened(Float32Array.from(inMask), w, 1) : null;
      return each((x, y, i) => {
        const [p, q] = toOval(x, y), slopeX = p / long[0] / long[0], slopeY = q / long[1] / long[1];
        const slope = Math.hypot(slopeX, slopeY) || 1;
        const outX = (slopeX * c - slopeY * sn) / slope, outY = (slopeX * sn + slopeY * c) / slope;
        const off = Math.hypot(p / long[0], q / long[1]);
        const top = max(0, outX * up[0] + outY * up[1]);
        const tip = side ? max(0, -outX * side[0] - outY * side[1]) : 0;
        const wider = side ? top * top : 0;
        const holding = (side ? .35 : T.held) * top * top * (1 - tip) * smooth(clamp(off * 1.4)) - .12 * tip * tip;
        /* Held on one side it ends there. Else what holds it lets less of it show, but reaches no less far: what is thrown up against it
           finds room to pile up in, and takes its neckline along as one curve. */
        const far = fromOval(p, q, ...long) + (oneSided ? half * holding : 0), end = ring + wider * .55 * half;
        let much = smooth(clamp((end - far) / (end + (.18 + .55 * wider) * half)));
        if (!oneSided) much *= 1 - clamp(HOLDS * holding);
        if (oneSided) much *= smooth(clamp(loose[i] * 1.2));
        /* Seen from the side its lower edge is sewn on as well: the fold below stays where it is, and what is over it stretches and folds. */
        const under = smooth(clamp((-outX * up[0] - outY * up[1] - .2) / .6)) * smooth(clamp(off * 1.3 - .3));
        if (level) much *= 1 - level * FOLD * under;
        else {
          /* To both sides of the top it is held as well, so a neckline stays one curve up to its straps; and below, where a leg begins. */
          const over = ((x - at[0]) * up[0] + (y - at[1]) * up[1]) / tall;
          const aside = abs((x - at[0]) * up[1] - (y - at[1]) * up[0]) / wide;
          much *= 1 - T.straps * smooth(clamp(over * 1.6)) * smooth(clamp(aside * 2.6))
            - T.under * smooth(clamp(-over * 2.5)) * smooth(clamp(aside * 2 - .6));
        }
        if (meets) much *= mine(x, y);
        if (inside) much *= smooth(clamp(inside[i] * g / (.35 * half)));
        if (ground) much *= smooth(clamp(ground.above[i] / .12 + .5));
        return much;
      });
    }

    /* What gets broader does so about a line through its middle, along the pull, most on its outline and less and less in the ring. A half
       of a pair has the other one beside it, so it can only go the other way: there the line lies where they meet. */
    const about = toGrid(...at);
    if (s.other && !s.front) {
      const { way, at: line } = meetingOf(s, s.other), far = ASIDE * (line - at[0] * way[0] - at[1] * way[1]);
      about.splice(0, 2, ...toGrid(at[0] + way[0] * far, at[1] + way[1] * far));
    }
    const swells = each((x, y, i) => {
      const [p, q] = toOval(x, y), far = fromOval(p, q, ...long);
      return smooth(clamp((ring - far) / (ring + .3 * half))) * sqrt(max(0, shows[i] - .03));
    });
    yield;
    /* How tightly it may be pressed together: itself, being full, less than the thin skin around it. */
    const tightest = each((x, y) => {
      const [p, q] = toOval(x, y);
      const own1 = FULL + (THIN - FULL) * smooth(clamp(fromOval(p, q, ...long) / (.3 * half) + .5));
      /* What lies between two halves both press together, so each only by its half. */
      const off = meets ? abs(x * meets.way[0] + y * meets.way[1] - meets.at) / half : 1;
      return max(own1, BETWEEN * smooth(clamp(1.8 - off * 2)));
    });
    yield;
    const free = Array.from(shows, (k) => (k > 0 ? 1 : 0)), thick = new Float32Array(count), tie = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const [p, q] = toOval(...toPicture(i % w, floor(i / w)));
      thick[i] = T.thick * half / g * sqrt(max(0, 1 - ((p / long[0]) ** 2 + (q / long[1]) ** 2) * T.brim)) + .5;
      tie[i] = oneSided ? 1.9 - 1.55 * smooth(clamp(loose[i])) : 1 - T.looser * (clamp(loose[i]) * 2 - 1) * (heavy ? 1 : 0);
    }
    /* A line where two halves meet hands on little: each half swings by itself and knocks on the other. sideOf: which half a place is
       in, -1 to 1. */
    const joined = new Float32Array(count).fill(1);
    let seam = null, sideOf = null;
    if (s.fold) {
      const [from, to] = s.fold, dx = to[0] - from[0], dy = to[1] - from[1], long2 = max(1e-6, dx ** 2 + dy ** 2);
      seam = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const [x, y] = toPicture(i % w, floor(i / w)), t = clamp(((x - from[0]) * dx + (y - from[1]) * dy) / long2);
        const off = Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t) / g;
        joined[i] = 1 - .85 * exp(-off * off / 1.2);
        seam[i] = exp(-off * off / 9);
      }
      sideOf = each((x, y) => Math.tanh(((x - from[0]) * dy - (y - from[1]) * dx) / sqrt(long2) / g / 1.5));
    }
    /* What sinks gets broader, most at its lower end; on the ground broader still, for there it can go nowhere else. From where it
       hangs, or to both sides. */
    const across = each((x, y, i) => {
      const aside = oneSided ? i % w - toGrid(...held)[0] : i % w + .5 - w / 2;
      const lower = ground ? 1 + 1.6 * exp(-1.5 * max(0, ground.above[i])) : .35 + .65 * smooth(clamp(loose[i]));
      return clamp(aside, -1.3 * wide / g, 1.3 * wide / g) * T.wide * lower;
    });

    /* What lies on it, a hand or a pendant, goes along as one stiff piece: about its own middle, or about the place where it hangs on
       something that is fixed. */
    const rideAt = (s.rides || []).map(rideOf), rides = rideAt.filter(Boolean);
    function rideOf(o) {
      const m = o.mask && masks[o.mask];
      const inside = o.outline ? (x, y) => fromShape(x, y, o.outline) < 0 : m ? (x, y) => read(m, x, y) > .5 : null;
      if (!inside) return null;
      const much = each((x, y, i) => (inside(x, y) && x > 0 && y > 0 && x < size[0] && y < size[1] ? shows[i] : 0));
      let all = 0, cx = 0, cy = 0, turns = 0;
      for (let i = 0; i < count; i++) {
        all += much[i];
        cx += much[i] * (i % w);
        cy += much[i] * floor(i / w);
      }
      if (!all) return null;
      if (o.hold) [cx, cy] = toGrid(...o.hold);
      else {
        cx /= all;
        cy /= all;
      }
      for (let i = 0; i < count; i++) turns += much[i] * ((i % w - cx) ** 2 + (floor(i / w) - cy) ** 2);
      const middle = toPicture(cx, cy), rims = [];
      for (let k = 0; k <= 40; k++) {
        const x = size[0] * k / 40, y = size[1] * k / 40;
        const sides = [[x, 1, 0, 1], [x, size[1] - 1, 0, -1], [1, y, 1, 0], [size[0] - 1, y, -1, 0]];
        rims.push(...sides.filter((r) => inside(r[0], r[1])));
      }
      return { much, all, cx, cy, turns: turns || 1, hung: !!o.hold, mid: middle, rims, now: [middle[0], middle[1], 0, 0, 0] };
    }

    yield;
    const flesh = yield* fleshIn({
      w, h, free: Float32Array.from(free), hold: tie, thick, joined, open: true,
      late: Float32Array.from(loose, (v) => T.late * clamp(v, 0, 1.2)),
      sink: heavy ? T.sink : 0, apart: APART, hz: T.hz, damp: T.damp, goesOn: num(T.goesOn), ripple: T.ripple, firm: T.firm, most: T.far * half / g, sag: T.sag, drawn: down,
      pivot: toGrid(...held),
      quicker: [num(T.hzSide, 1), 1, num(T.hzFront, 1)], calmer: [num(T.dampSide, 1), 1, num(T.dampFront, 1)],
      meets: s.other && !s.front ? turnBy(meetingOf(s, s.other).way, -lies).concat(MEETS) : null
    });
    return {
      T, w, h, g, half, lies, turned, down, held, part, shows, swells, about, tightest, seam, sideOf, across, ground, rides, rideAt, flesh,
      toGrid, toPicture, middle: at, oval: long,
      /* Places of the grid against the oval: how far out, 1 on its edge, and which way outwards is. */
      offOf(p) {
        const [a, b] = toOval(...toPicture(p[0], p[1]));
        return Math.hypot(a / long[0], b / long[1]);
      },
      outward(p) {
        const [a, b] = toOval(...toPicture(p[0], p[1])), x = a / long[0] / long[0], y = b / long[1] / long[1], l = Math.hypot(x, y);
        return l > 1e-9 ? turnBy([(x * c - y * sn) / l, (x * sn + y * c) / l], -lies) : [0, -1];
      }
    };
  }
