  /* ---- Springs: a soft body, for whatever is round and full ----
     Based on: soft matter as a block that keeps what it holds (stable Neo-Hookean: Smith and others, 2018; as a constraint: Macklin and
     Mueller, 2021), solved block by block once in every small step (extended position based dynamics: Macklin and others, 2016; Small
     Steps, 2019), a tie to what carries it (a Winkler foundation), soft tissue that gets stiffer the more it is stretched and is already
     stretched by its own weight (Y. C. Fung, Biomechanics), inner friction that grows with the change of shape (Kelvin and Voigt), and
     frames that turn and speed up (d'Alembert). Own code.
     Every half is a few blocks across and three deep. The lowest lie fast on what carries it, and so does its rim; the skin is furthest
     from that and moves most. So it hangs, rolls and bulges as one piece instead of sliding about as a flat sheet, and what is pressed in
     comes out around it. What bends and stretches is one fixed list of sums; only what a block holds is set right corner by corner. A big
     swing loses more than a small one, so no rhythm of a step can build it up without end. It knows no pictures, no body and no up or down:

       const b = fleshOf({ w, h, free, hold, thick, hz: 2, damp: .2, ripple: .45, firm: 1, most: 6, drawn: [0, 1] });
       b.step(dt, [x, y, angle, z], [gx, gy]);      // where what carries it is now, and which way weight pulls it, seen from the part
       b.hit({ at, to: [1, 0, -.6], size, hard });      // a slap, a poke, a drop of water
       const p = b.press({ at, size }); p.to([x, y, z]); p.free();      // a hand that stays: pushes, pulls, lets go

     Lengths in cells of the grid it is told on and read from. free: 0 where it is held fast, 1 where it may move. hold: how firmly each place is tied to what is
     behind it, 1 as usual: the same all over for what faces us, more towards one side for what hangs from there. thick: how thick it is
     there; thin places stay flat. weighs: how much of its own weight a place feels, 0 for a background that only goes along. joined: how
     well a place hands on to its neighbours, low in a fold between two halves, so that each half swings by itself and still knocks on
     the other; apart: how unlike the two halves are, 0 for twins in step.
     x, y of what carries it: where the pivot is, in the picture; angle in radians, from x towards y. The grid turns with it.
     hz: how often it would swing in a second, down and up again, if nothing slowed it; measured on this very shape and not guessed.
     What slows it (damp), and how softly it is caught at the start of its way down (sink), make what is seen up to a third slower, most of
     all when it swings only a little. ripple: how much of its stiffness lies between
     neighbours: 0 a lump of jelly on many springs, 1 a drum. firm: how hard it is to press together. most: beyond this it gets stiffer
     and stiffer. sag: the share of its most that a weight of 1 makes it hang. drawn: the weight it was drawn under. Under that same
     weight it stands as drawn, at nothing but noughts, and as it hangs already it turns slowly at the top and quickly at the bottom.
     Left out, it was drawn without weight, and any weight makes it sag.
     late: how many seconds after the rest each place feels what its carrier does: a jerk runs through it from where it hangs. sink: how
     much stiffer it is against going down than up, seen from its weight: 3 four times as much. Soft tissue is measured so (Cai and
     others, 2018): it flies up softly, turns there slowly, and is caught sharply below. meets: a way, and how much stiffer it is that
     way than the other: a half of a pair goes outwards easily and is stopped sooner towards the other one. open: its border is free and not held.
     solid: it is a part of a body in space and not of a picture (flesh-figure.js). Then `drawn` and the weight have a third number, and
     what carries it is told as it feels it itself, already seen from the part: [x, y, turn, z, fore, side], where the last two are its
     other two turns: fore takes y into z, side takes x into z.
     goesOn: what moves little is slowed that much less, and what moves fast more, 0 to .88. Real tissue swings on after a landing (a drop test gives a
     damping of about .2). With friction that is the same at every speed, either a run goes wild or a landing ends dead.
     b.at: x, y, z of every place, z towards us. After hit or step the same calls give the same numbers, always. */
  const STEPS_MOST = 8;          // inner steps in one step, at most
  const LED_AFTER = 3, LED = 1.5, LED_TO = .2;          // what a tight garment keeps from its place is led back to it: from so many swings after the last move, so fast (in shares of hz), until it is so near (in shares of `still`) that it sleeps
  const SLIDES = .2, SLID_BACK = .1;          // how fast it slips past a bulge it hangs behind, in shares of its size a second, and in how many seconds that is over when something moves
  const SQUASHED = .1, JOLTED = 3;  // what a dead stop squashes by more than this share is put right at once, so many times more at most
  const PRESSED_MORE = 3;          // so many times more is room made where something hard presses in
  const WHOLE_MOST = .5, QUICKEST = 1.5, CRUSHED = .08, KNOT_WAITS = .05, KNOT_TAKES = .12, SPARE_FROM = .25;          // in blocks: how far a corner goes at once to keep the whole size, and in one small step at all; seconds a block may stay inside out, and how fast it is led back then; how thin a block may be pressed, of as drawn
  const DENTS_IN = .25;          // seconds for a dent to settle in: what only brushes past leaves none
  const LETS_GO = .9, LETS_LONG = .8;          // a hand that lets go: how much it still slows at first, and for how much of a swing
  const ACROSS = 6.2, ACROSS_FLAT = 8, DEEP_IN = 3;          // blocks across a half of middling shape, in space and in a picture, and from what carries it to its skin
  const ROOT = .1, ROOT_FLAT = .3;          // how deep a half is fixed below its own rim, as a share of its height; a picture shows no rim, and its border goes along
  const FULL_UP = 60;          // how much harder it is to press together than to bend, at firm 1
  const FIRMEST = 2;          // above this nothing is seen to get firmer, and one sweep a step no longer carries it
  const READ_SOFT = 1.6;          // how wide a place in space reads its corners, in blocks, squared
  const LIMP = .12;          // what a very large one has of the spring that stops a small one at its far end: its skin and its threads stop it
  const MUSCLE = 14;          // swings a second of what hangs on a tensed muscle alone: next to what it carries it stands still
  const GOES_MOST = .88, GOES_SLOW = 8;          // goesOn: at most so much; in space it also counts for what slows it to its side and on its way up, in full from an eighth of hz times most (swings, in radians) on
  const HARDEST = 4;          // hangs: falling further than that it is caught no harder any more
  const FOLD_K = 12;          // how hard one half knocks on the other, in stiffnesses of the whole
  const fleshOf = (options) => atOnce(fleshIn(options));
  /* The same in pieces (pieces.js): finding its scale is most of the work. */
  function* fleshIn({
    w, h, free, hold, thick, weighs, joined, late,
    hz = 2, damp = .2, ripple = .45, firm = 1, most = 6, sag = .5, sink = 0, apart = .16, meets = null,
    drawn = [0, 0], open = false, pivot = [w / 2, h / 2], solid = false,
    quicker = [1, 1, 1], calmer = [1, 1, 1], layers = null, skin = 1, dents = null, rises = 0, catches = 0, muscle = 0, braces = 0, goesOn = 0
  }) {
    most = max(.01, most);          // a plate that gives no way stands still, and is no number divided by nothing
    const DEEP = layers ? 1 : DEEP_IN, count = layers ? layers.spots.length / 3 : w * h, at = new Float32Array(count * 3);
    const listOr = (list, value) => list || new Float32Array(count).fill(value);
    const mayMove = listOr(free, 1), thickness = listOr(thick, max(w, h) * .3), ties = listOr(hold, 1);
    const feels = listOr(weighs, 1), joins = listOr(joined, 1), lags = listOr(late, 0);
    const live = Int32Array.from({ length: count }, (_, i) => i).filter((i) => mayMove[i] > .5);

    /* The halves: what hangs together without a fold. They are never twins: every other one, by size, is a little firmer. */
    const inHalf = new Int16Array(count).fill(-1), halves = [];
    const gather = (may) => live.forEach((start) => {
      if (inHalf[start] >= 0 || !may(start)) return;
      const todo = [start], half = [], n = halves.length;
      inHalf[start] = n;
      halves.push(half);
      while (todo.length) {
        const i = todo.pop(), x = i % w;
        half.push(i);
        [x && i - 1, x < w - 1 && i + 1, i >= w && i - w, i < count - w && i + w].forEach((j) => {
          if (j !== false && inHalf[j] < 0 && mayMove[j] > .5 && may(j)) {
            inHalf[j] = n;
            todo.push(j);
          }
        });
      }
    });
    if (layers) {
      halves.push(live);
      inHalf.fill(0);
    } else gather((i) => joins[i] >= .5);
    if (!halves.length) gather(() => true);

    /* Blocks: every half is filled with them, DEEP_IN deep, between what carries it and its skin. X: where each corner is as drawn; those
       at the bottom, and at a border that is held, do not move and have no number. */
    const { X, node, blocks } = layers || { X: [], node: { half: [], level: [], tie: [], feel: [], late: [] }, blocks: [] }, tops = layers ? [] : halves.map(blocksOf);
    function blocksOf(cells, n) {
      let [x0, x1, y0, y1] = [w, 0, h, 0], tall = 0;
      cells.forEach((i) => {
        const x = i % w, y = floor(i / w);
        x0 = min(x0, x);
        x1 = max(x1, x);
        y0 = min(y0, y);
        y1 = max(y1, y);
        tall = max(tall, thickness[i]);
      });
      const side = max(1, sqrt(cells.length) / (solid ? ACROSS : ACROSS_FLAT)), nx = max(1, round((x1 - x0 + 1) / side)), ny = max(1, round((y1 - y0 + 1) / side));
      const sx = (x1 - x0 + 1) / nx, sy = (y1 - y0 + 1) / ny, fill = new Float32Array(nx * ny), corner = [];
      const column = (i) => floor((i % w - x0 + .5) / sx), row = (i) => floor((floor(i / w) - y0 + .5) / sy);
      cells.forEach((i) => { fill[row(i) * nx + column(i)] += 1 / sx / sy; });
      const some = (a, b) => a >= 0 && b >= 0 && a < nx && b < ny && fill[b * nx + a] > .12;
      /* What a corner is made of: the cells around it. */
      const sums = Array.from({ length: (nx + 1) * (ny + 1) }, () => [0, 0, 0, 0, 0]);
      cells.forEach((i) => {
        const a = (i % w - x0 + .5) / sx, b = (floor(i / w) - y0 + .5) / sy;
        for (let q = floor(b); q <= floor(b) + 1; q++) {
          for (let p = floor(a); p <= floor(a) + 1; p++) {
            if (p > nx || q > ny) continue;
            const much = (1 - abs(a - p)) * (1 - abs(b - q)), sum = sums[q * (nx + 1) + p];
            [1, thickness[i], ties[i], feels[i], lags[i]].forEach((k, e) => { sum[e] += k * much; });
          }
        }
      });
      const deep = max(.5, tall) * (solid ? ROOT : ROOT_FLAT), highs = sums.map((sum) => sum[1] / max(1e-6, sum[0]));
      /* A mean over its cells is too flat: what it misses is given back to it, twice. */
      for (let turn = 0; turn < 2; turn++) {
        const miss = highs.map(() => 0);
        const around4 = (i, give) => {
          const a = (i % w - x0 + .5) / sx, b = (floor(i / w) - y0 + .5) / sy, p = min(nx - 1, floor(a)), q = min(ny - 1, floor(b));
          for (let e = 0; e < 4; e++) give((q + (e >> 1)) * (nx + 1) + p + (e & 1), (e & 1 ? a - p : 1 - a + p) * (e >> 1 ? b - q : 1 - b + q));
        };
        cells.forEach((i) => {
          let off = thickness[i];
          around4(i, (c, much) => { off -= highs[c] * much; });
          around4(i, (c, much) => { miss[c] += off * much; });
        });
        miss.forEach((v, c) => { highs[c] = clamp(highs[c] + v / max(1e-6, sums[c][0]), 0, tall * 1.3); });
      }
      for (let b = 0; b <= ny; b++) {
        for (let a = 0; a <= nx; a++) {
          const around = [some(a - 1, b - 1), some(a, b - 1), some(a - 1, b), some(a, b)], sum = sums[b * (nx + 1) + a], all = max(1e-6, sum[0]);
          const held = !around.some(Boolean) || ((!open || solid) && !around.every(Boolean)), high = deep + highs[b * (nx + 1) + a];
          const x = x0 - .5 + a * sx, y = y0 - .5 + b * sy, list = [];
          for (let k = 0; k <= DEEP_IN; k++) {
            const fast = held || !k;
            list.push({ n: fast ? -1 : X.length / 3, x: [x, y, high * k / DEEP_IN] });
            if (fast) continue;
            X.push(x, y, high * k / DEEP_IN);
            node.half.push(n);
            node.level.push(k / DEEP_IN);
            node.tie.push(max(.01, sum[2] / all));
            node.feel.push(sum[3] / all);
            node.late.push(max(0, sum[4] / all));
          }
          corner.push(list);
        }
      }
      for (let b = 0; b < ny; b++) {
        for (let a = 0; a < nx; a++) {
          if (!some(a, b)) continue;
          for (let k = 0; k < DEEP_IN; k++) {
            const c = Array.from({ length: 8 }, (_, e) => corner[(b + (e >> 1 & 1)) * (nx + 1) + a + (e & 1)][k + (e >> 2)]);
            if (c.some((q) => q.n >= 0)) blocks.push({ c, half: n, much: min(1, max(.3, fill[b * nx + a])) });
          }
        }
      }
      return { x0, y0, sx, sy, nx, ny, corner };
    }
    const nodes = X.length / 3, size = nodes * 3, rest = Float64Array.from(X);
    const firmer = (n) => (halves.length > 1 ? 1 + (bySize[n] % 2 ? -1 : 1) * apart / 2 : 1);
    const bySize = [];
    halves.map((c, n) => [c.length, c[0], n]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach((q, k) => { bySize[q[2]] = k; });
    const tie = Float64Array.from(node.tie, (k, n) => k * firmer(node.half[n])), feel = Float64Array.from(node.feel), mass = new Float64Array(nodes);

    /* The blocks go by colours: two that touch never have the same one. So they are gone through in an order that runs to no side, and every
       step in the same: there and back by turns what is hard to press together never comes to rest. */
    const colourOf = new Map(), used = Array.from({ length: nodes }, () => 0);
    blocks.forEach((b) => {
      const taken = b.c.reduce((all, q) => (q.n < 0 ? all : all | used[q.n]), 0);
      let colour = 0;
      while (taken >> colour & 1) colour++;
      b.c.forEach((q) => { if (q.n >= 0) used[q.n] |= 1 << colour; });
      colourOf.set(b, colour);
    });
    blocks.sort((a, b) => colourOf.get(a) - colourOf.get(b));

    /* Of each block: its corners, its three middle lines as drawn, what it holds, and how stiff it is against its neighbours. */
    const many = blocks.length, corners = new Int32Array(many * 8), lines = new Float64Array(many * 9), holds = new Float64Array(many);
    const stuff = new Float64Array(many), plump = new Float64Array(many), room = new Float64Array(many), flows = new Float64Array(many).fill(1), share = new Float64Array(many), grown0 = new Float64Array(many * 9);
    const SIGN = [0, 1, 2].map((a) => Float64Array.from({ length: 8 }, (_, e) => (e >> a & 1 ? .25 : -.25)));
    const bends = [];          // how each corner hangs on each other one: what bends and stretches, for a stiffness of 1
    /* heavy, shape, thick: FILLING in presets.js. filled: how much of the block is inside the skin. */
    blocks.forEach(({ c, much, firm: firm1, heavy: dense = 1, shape = 1, thick: oily = 1, filled = 1 }, n) => {
      room[n] = filled;
      let held = 0, tied = 0;
      c.forEach((q, e) => {
        corners[n * 8 + e] = q.n;
        for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) lines[n * 9 + a * 3 + k] += SIGN[a][e] * q.x[k];
        if (q.n < 0) return;
        held++;
        tied += tie[q.n];
      });
      crossed(lines, n * 9, grown0, n * 9);
      holds[n] = max(1e-6, lines[n * 9] * grown0[n * 9] + lines[n * 9 + 1] * grown0[n * 9 + 1] + lines[n * 9 + 2] * grown0[n * 9 + 2]);
      share[n] = much;
      plump[n] = firm1 ? much * firm1 : much * (tied / held) ** (solid ? 1.2 : 1.65);
      stuff[n] = plump[n] * shape;
      flows[n] = oily;
      c.forEach((q) => { if (q.n >= 0) mass[q.n] += holds[n] * much * dense / 8; });
      bends.push(bendOf(c.map((q) => q.x)));
    });
    /* The lines crossed: how what a block holds grows when a corner goes. */
    function crossed(l, i, out, o) {
      const ax = l[i], ay = l[i + 1], az = l[i + 2], bx = l[i + 3], by = l[i + 4], bz = l[i + 5], cx = l[i + 6], cy = l[i + 7], cz = l[i + 8];
      out[o] = by * cz - bz * cy;
      out[o + 1] = bz * cx - bx * cz;
      out[o + 2] = bx * cy - by * cx;
      out[o + 3] = cy * az - cz * ay;
      out[o + 4] = cz * ax - cx * az;
      out[o + 5] = cx * ay - cy * ax;
      out[o + 6] = ay * bz - az * by;
      out[o + 7] = az * bx - ax * bz;
      out[o + 8] = ax * by - ay * bx;
    }
    /* Eight points of Gauss in a block of straight edges. */
    function bendOf(x) {
      const out = new Float64Array(64), l = new Float64Array(9), g = new Float64Array(9), d = new Float64Array(24), q = .5 / sqrt(3);
      for (let p = 0; p < 8; p++) {
        const s = [0, 1, 2].map((a) => .5 + (p >> a & 1 ? q : -q)), dN = [];
        l.fill(0);
        for (let e = 0; e < 8; e++) {
          const n = [0, 1, 2].map((a) => (e >> a & 1 ? s[a] : 1 - s[a])), t = [0, 1, 2].map((a) => (e >> a & 1 ? 1 : -1));
          dN.push([t[0] * n[1] * n[2], n[0] * t[1] * n[2], n[0] * n[1] * t[2]]);
          for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) l[a * 3 + k] += dN[e][a] * x[e][k];
        }
        crossed(l, 0, g, 0);
        const v = max(1e-9, l[0] * g[0] + l[1] * g[1] + l[2] * g[2]);
        for (let e = 0; e < 8; e++) for (let k = 0; k < 3; k++) d[e * 3 + k] = (dN[e][0] * g[k] + dN[e][1] * g[3 + k] + dN[e][2] * g[6 + k]) / v;
        for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) out[a * 8 + b] += (d[a * 3] * d[b * 3] + d[a * 3 + 1] * d[b * 3 + 1] + d[a * 3 + 2] * d[b * 3 + 2]) * v / 8;
      }
      return out;
    }
    if (layers && layers.worn) layers.worn.fits(mass);
    /* All of it in one list: for each corner the others it hangs on, and how. */
    const hangsOn = Array.from({ length: nodes }, () => new Map());
    blocks.forEach((_, n) => {
      for (let a = 0; a < 8; a++) {
        const i = corners[n * 8 + a];
        if (i < 0) continue;
        for (let b = 0; b < 8; b++) {
          const j = corners[n * 8 + b];
          if (j < 0) continue;
          const k = hangsOn[i].get(j) || [0, 0], more = bends[n][a * 8 + b] * stuff[n];
          hangsOn[i].set(j, [k[0] + more, k[1] + more * flows[n]]);
        }
      }
    });
    const from = new Int32Array(nodes + 1), other = [], pulls = [], slows = [];
    hangsOn.forEach((map, i) => {
      map.forEach((k, j) => {
        other.push(j * 3);
        pulls.push(k[0] / mass[i]);
        slows.push(k[1] / mass[i]);
      });
      from[i + 1] = other.length;
    });
    const to = Int32Array.from(other), by = Float64Array.from(pulls), slowBy = Float64Array.from(slows);

    /* What is seen of it: every free cell reads the skin above it by quadratic B-splines, in space by a
       wider bell, because light falls on it there and shows every crease between two blocks; what lies in a fold reads what is beside it. */
    const reads = layers ? Int32Array.from(layers.reads) : new Int32Array(live.length + 1), { readAt, readBy } = layers || { readAt: [], readBy: [] };
    if (!layers) live.forEach((i, e) => {
      const sum = new Map(), take = (i2, much) => {
        const t = tops[inHalf[i2]], a = (i2 % w - t.x0 + .5) / t.sx, b = (floor(i2 / w) - t.y0 + .5) / t.sy, found = [];
        let all = 0;
        const ends = solid ? 2 : 1;
        for (let q = round(b) - ends; q <= round(b) + ends; q++) {
          for (let p = round(a) - ends; p <= round(a) + ends; p++) {
            const k = solid ? exp(-((a - p) ** 2 + (b - q) ** 2) / READ_SOFT) : bump2(a - p) * bump2(b - q), c = p >= 0 && q >= 0 && p <= t.nx && q <= t.ny && t.corner[q * (t.nx + 1) + p][DEEP_IN];
            if (!c || k < 1e-6 || (open && !solid && c.n < 0)) continue;
            all += k;
            if (c.n >= 0) found.push([c.n * 3, k]);
          }
        }
        found.forEach(([c, k]) => sum.set(c, (sum.get(c) || 0) + k / max(all, .05) * much));
      };
      if (inHalf[i] >= 0) take(i, 1);
      else {
        const x = i % w, y = floor(i / w), beside = [];
        for (let far = 2; far < 9 && !beside.length; far += 2) {
          for (let q = max(0, y - far); q <= min(h - 1, y + far); q++) {
            for (let p = max(0, x - far); p <= min(w - 1, x + far); p++) if (inHalf[q * w + p] >= 0) beside.push([q * w + p, exp(-((p - x) ** 2 + (q - y) ** 2) * 1.2)]);
          }
        }
        const all = beside.reduce((n, q) => n + q[1], 0);
        beside.forEach(([j, much]) => { if (much > all * 1e-3) take(j, much / all); });
      }
      sum.forEach((k, c) => {
        readAt.push(c);
        readBy.push(k);
      });
      reads[e + 1] = readAt.length;
    });
    function bump2(x) {
      const a = abs(x);
      return a < .5 ? .75 - a * a : a < 1.5 ? (1.5 - a) ** 2 / 2 : 0;
    }
    const readFrom = Int32Array.from(readAt), readMuch = Float64Array.from(readBy), slot = new Int32Array(count).fill(-1);
    live.forEach((i, e) => { slot[i] = e; });
    const see = (u, e, a) => {
      let sum = 0;
      for (let k = reads[e]; k < reads[e + 1]; k++) sum += u[readFrom[k] + a] * readMuch[k];
      return sum;
    };
    /* The other way: what is done to the cells of the skin, a list of [cell, much], as it lands on the corners below. */
    const skinMass = new Float64Array(nodes);
    for (let k = 0; k < readFrom.length; k++) skinMass[readFrom[k] / 3] += readMuch[k];
    /* Everything is scaled so that hz is true for small swings about the way it was drawn, and so that a weight of 1 makes it hang by its
       sag. Each half by itself, and the firmer one swings that much quicker. */
    const w0 = PI * hz * (1 + 1 / sqrt(1 + sink)), w2 = w0 * w0;
    const deep = solid ? num(drawn[2]) : 0, heavy = Math.hypot(drawn[0], drawn[1], deep);
    const way = heavy ? [drawn[0] / heavy, drawn[1] / heavy, deep / heavy] : [0, 1, 0];
    const hangFar = sag * most * (heavy || 1), perMost2 = 1 / (most * most), endK = (layers ? LIMP : .6) * w2, stiffer = (far) => endK * far * (1 + far);
    const far2 = (list, j) => (list[j] ** 2 + list[j + 1] ** 2 + list[j + 2] ** 2) * perMost2;
    const [meetX, meetY, stops] = meets || [0, 0, 0], stopK = stops * w2;
    /* What each way has more than the way down it is measured on: of stiffness, and of friction. */
    const wayK = quicker.map((k) => w2 * (max(.5, k) ** 2 - 1)), wayC = quicker.map((k, a) => 2 * damp * w0 * (max(.5, k) * calmer[a] - 1));
    const full = 1 + FULL_UP * clamp(firm, 0, FIRMEST), tissue = layers ? .97 : .5 + .5 * clamp(ripple);
    const leans = [0, 1, 2].map(() => new Float64Array(size));          // where it would come to hang, for a pull of 1 each way
    const lies = new Float64Array(size), lieForce = new Float64Array(size);
    const bendK = new Float64Array(halves.length), tieK = new Float64Array(halves.length), pullK = new Float64Array(halves.length);
    let eased = 1;
    for (let n = 0; n < halves.length; n++) yield* tune(n);
    if (!(heavy && hangFar)) lies.fill(0);
    for (let j = 0; j < size; j += 3) for (let a = 0, k = stiffer(far2(lies, j)); a < 3; a++) lieForce[j + a] = k * lies[j + a];

    function* tune(half) {
      const first = node.half.indexOf(half), last = node.half.lastIndexOf(half) + 1, n = (last - first) * 3;
      if (first < 0) return;
      let wide = 0;
      for (let i = first; i < last; i++) for (let k = from[i]; k < from[i + 1]; k++) wide = max(wide, i * 3 - to[k]);
      wide += 3;
      /* What bends and what is pressed together, as one matrix; symmetrical, so its lower half, as a band. */
      const band = new Float64Array(n * wide), M = Float64Array.from({ length: n }, (_, k) => mass[first + floor(k / 3)]);
      blocks.forEach((q, b) => {
        if (q.half !== half) return;
        const g = new Float64Array(24), l = lines.subarray(b * 9, b * 9 + 9), g0 = grown0.subarray(b * 9, b * 9 + 9), s = stuff[b], k1 = plump[b] * full / holds[b];
        for (let e = 0; e < 8; e++) for (let a = 0; a < 3; a++) g[e * 3 + a] = SIGN[0][e] * g0[a] + SIGN[1][e] * g0[3 + a] + SIGN[2][e] * g0[6 + a];
        for (let e = 0; e < 8; e++) {
          const i = corners[b * 8 + e];
          if (i < 0) continue;
          for (let f = 0; f < 8; f++) {
            const j = corners[b * 8 + f];
            if (j < 0 || j > i) continue;
            /* How one corner turns the way the other makes room. */
            const t = [0, 1, 2].map((v) => [0, 1, 2].reduce((sum, r) => sum + l[r * 3 + v] * (SIGN[(r + 1) % 3][e] * SIGN[(r + 2) % 3][f] - SIGN[(r + 2) % 3][e] * SIGN[(r + 1) % 3][f]), 0));
            for (let a = 0; a < 3; a++) {
              for (let c = 0; c < 3; c++) {
                const row = (i - first) * 3 + a, column = (j - first) * 3 + c;
                if (column > row) continue;
                const turn1 = a === c ? 0 : (c - a + 3) % 3 === 1 ? t[3 - a - c] : -t[3 - a - c];
                band[row * wide + column - row + wide - 1] += (a === c ? bends[b][e * 8 + f] * s : 0) - s * turn1 + k1 * g[e * 3 + a] * g[f * 3 + c];
              }
            }
          }
        }
      });
      if (layers) layers.sides.forEach(({ a, b, d, k }) => [[a, a, 1], [b, b, 1], [max(a, b), min(a, b), -1]].forEach(([i, j, sign]) => {
        if (i < 0 || j < 0) return;
        for (let p = 0; p < 3; p++) for (let q = 0; q < 3; q++) if (i !== j || q <= p) band[(i * 3 + p) * wide + (j - i) * 3 + q - p + wide - 1] += sign * skin * k * d[p] * d[q];
      }));
      yield;
      /* Where each row of it begins: all before that is naught, and stays so. */
      const starts = Int32Array.from({ length: n }, (_, i) => { let j = max(0, i - wide + 1); while (j < i - i % 3 && !band[i * wide + j - i + wide - 1]) j++; return j; });
      const tied = Float64Array.from({ length: n }, (_, k) => tie[first + floor(k / 3)] / firmer(half));
      /* `more`: what holds each place by itself; `along`: what it has on top along the way it already hangs, because it gets stiffer. */
      const solver = (bend, more, along = null) => {
        const L = new Float64Array(n * wide), one = wide - 1;
        for (let i = 0; i < n; i++) {
          const mine = i * one + one, stiffer1 = along ? along[i] * M[i] : 0;
          for (let j = starts[i]; j <= i; j++) {
            const its = j * one + one, k0 = max(starts[i], starts[j]);
            let sum = band[mine + j] * bend + (i === j ? more[i] * M[i] : 0);
            if (along && i - j <= i % 3) sum += stiffer1 * along[j];
            for (let k = k0; k < j; k++) sum -= L[mine + k] * L[its + k];
            L[mine + j] = i === j ? sqrt(max(1e-12, sum)) : sum / L[its + j];
          }
        }
        return (load) => {
          const x = Float64Array.from(load, (v, k) => v * M[k]);
          for (let i = 0; i < n; i++) {
            const mine = i * one + one;
            let sum = x[i];
            for (let k = starts[i]; k < i; k++) sum -= L[mine + k] * x[k];
            x[i] = sum / L[mine + i];
          }
          for (let i = n - 1; i >= 0; i--) {
            const mine = i * one + one, now = x[i] / L[mine + i];
            x[i] = now;
            for (let k = starts[i]; k < i; k++) x[k] -= L[mine + k] * now;
          }
          return x;
        };
      };
      const load = Float64Array.from({ length: n }, (_, k) => way[k % 3] * (feel[first + floor(k / 3)] || 1e-3));
      const dot = (a, b) => a.reduce((sum, v, k) => sum + v * b[k] * M[k], 0);
      /* The slowest swing that the weight can wake (inverse iteration, Rayleigh's quotient): how stiff all of it is there, and how much of
         that is `more`. */
      const slowest = (solve, more, along) => {
        let x = solve(load), was = load, k = 0;
        for (let turn = 0; turn < 2; turn++) {
          const scale = 1 / sqrt(dot(x, x));
          was = x.map((v) => v * scale);
          x = solve(was);
          k = dot(x, was) / dot(x, x);
        }
        let extra = dot(x.map((v, i) => v * more[i]), x);
        for (let i = 0; i < n; i += 3) extra += (along[i] * x[i] + along[i + 1] * x[i + 1] + along[i + 2] * x[i + 2]) ** 2 * M[i];
        return [k, extra / dot(x, x)];
      };
      const none1 = new Float64Array(n), holds1 = none1.map((_, k) => wayK[k % 3]), [alone] = slowest(solver(1, none1), none1, none1);
      yield;
      const goal = w2 * firmer(half), middle = dot(tied, tied.map(() => 1)) / dot(tied.map(() => 1), tied.map(() => 1));
      let bend = tissue * goal / alone, hang1 = (1 - tissue) * goal / middle, lie = new Float64Array(n), pull = 0;
      for (let turn = 0; turn < (hangFar ? (layers ? 2 : 4) : 1); turn++) {
        const secant = new Float64Array(n), along = new Float64Array(n);
        for (let k = 0; k < n; k++) {
          const j = k - k % 3, far = far2(lie, j);
          secant[k] = stiffer(far);
          if (heavy) along[k] = sqrt(endK * (1 + 2 * far) * 2 * perMost2) * lie[k];
        }
        const [k, extra] = slowest(solver(bend, tied.map((v, i) => v * hang1 + holds1[i] + (heavy ? secant[i] : 0)), along), heavy ? secant.map((v, i) => v + holds1[i]) : holds1, along), fit = max(.05, goal - extra) / max(1e-9, k - extra);
        bend *= fit;
        hang1 *= fit;
        yield;
        if (!hangFar) break;
        lie = solver(bend, tied.map((v, i) => v * hang1 + holds1[i] + secant[i]))(load);
        let top = 1e-9;
        const all = new Float64Array(size);
        all.set(lie, first * 3);
        live.forEach((i, e) => { if (inHalf[i] === half) top = max(top, Math.hypot(see(all, e, 0), see(all, e, 1), solid ? see(all, e, 2) : 0)); });
        pull = hangFar / top / (heavy || 1);
        lie = lie.map((v) => v * hangFar / top);
        yield;
      }
      bendK[half] = bend;
      tieK[half] = hang1;
      pullK[half] = pull;
      lies.set(lie, first * 3);
      if (!sink || !hangFar) return;
      const secant = lie.map((_, k) => stiffer(far2(lie, k - k % 3))), at1 = solver(bend, tied.map((v, i) => v * hang1 + holds1[i] + secant[i]));
      for (let a = 0; a < 3; a++) leans[a].set(at1(load.map((_, k) => (k % 3 === a ? (feel[first + floor(k / 3)] || 0) * pull : 0))), first * 3);
    }

    /* The step has to be as short as the stiffest swing asks for; what would need more than STEPS_MOST inner steps is made softer. Gives
       what is left of ripple (eased), 1 when all is. */
    const halfOf = Int32Array.from(node.half), stiffOf = (i) => {
      let sum = 0;
      for (let k = from[i]; k < from[i + 1]; k++) sum += abs(by[k]);
      return sum * bendK[halfOf[i]];
    };
    let stiffest = 0, tiedMost = (sink + stops + (halves.length > 1 ? FOLD_K : 0)) * w2 + max(0, ...wayK);
    for (let i = 0; i < nodes; i++) {
      stiffest = max(stiffest, stiffOf(i));
      tiedMost = max(tiedMost, tieK[halfOf[i]] * tie[i] + (sink + stops) * w2 + max(0, ...wayK));
    }
    /* Muscle under it, next to what carries it: `muscle` deep. Tensed (tense below) it is firm, and only what lies over it still swings. And all of it rides on that: `braces`, in parts of what carries it, is how much
       firmer the whole gets with it. */
    const firmK = muscle > 0 ? (2 * PI * MUSCLE) ** 2 : 0, bracesK = muscle > 0 ? braces * w2 : 0;
    const firmAt = Float64Array.from({ length: nodes }, (_, i) => bracesK + (firmK ? firmK * (1 - smooth(clamp((layers ? node.deep[i] : rest[i * 3 + 2]) / muscle - .5))) : 0));
    tiedMost += firmK + bracesK + HARDEST * HARDEST * catches * sink * w2;
    const carries = 1.3 * (STEPS_MOST / STEP) ** 2;
    if (stiffest + tiedMost > carries) {
      eased = max(.01, (carries - tiedMost) / stiffest);
      stiffest *= eased;
      bendK.forEach((k, n) => { bendK[n] = k * eased; });
    }
    const inner = clamp(Math.ceil(STEP * sqrt((stiffest + tiedMost) / 1.3)), 1, STEPS_MOST), step1 = STEP / inner, dt2 = step1 * step1;

    /* Friction. Most of it lies in what bends (Kelvin and Voigt), never more than a step can carry; the rest slows every place by itself,
       more when it goes fast: a big swing dies soon, and what is left of it rings on. What is softly tied is mostly fat, and loses more. */
    const inBend = .3, rubs = new Float64Array(by.length), bendBy = new Float64Array(by.length), thickness1 = inBend * 2 * damp / w0;
    const diag = Float64Array.from({ length: nodes }, (_, i) => {
      let sum = 0;
      for (let k = from[i]; k < from[i + 1]; k++) sum += abs(slowBy[k]);
      return sum * bendK[halfOf[i]] / 2;
    }), much = (i) => diag[i];
    for (let i = 0; i < nodes; i++) {
      const own1 = bendK[halfOf[i]];
      let all = 0, self = -1, sum = 0;
      for (let k = from[i]; k < from[i + 1]; k++) {
        bendBy[k] = by[k] * own1;
        all += slowBy[k] * own1;
        if (to[k] === i * 3) self = k;
      }
      for (let k = from[i]; k < from[i + 1]; k++) {
        if (k === self) continue;
        rubs[k] = slowBy[k] * own1 * thickness1 / (1 + 1.5 * thickness1 * step1 * max(much(i), much(to[k] / 3)));
        sum += rubs[k];
      }
      rubs[self] = all * thickness1 / (1 + 1.5 * thickness1 * step1 * much(i)) - sum;
    }
    const meanTie = tie.reduce((sum, k) => sum + k, 0) / max(1, nodes), drag = 2 * damp * w0 * (1 - inBend);
    const loss = Float64Array.from(tie, (k) => min(max(drag, 1.4 * w0), drag * min(solid ? 1 : 2, max(.5, meanTie / k)) ** .5));
    const on = clamp(goesOn, 0, GOES_MOST), faster1 = (1 + (solid ? .6 : 2) * on) / ((solid ? .25 : .45) * w0 * most);          // goesOn: what moves little is slowed that much less, and what moves fast more
    const eased1 = solid && on ? GOES_SLOW / (w0 * most) : 0, letsOn = solid ? on / GOES_MOST : 0;

    const u = new Float64Array(size), v = new Float64Array(size), force = new Float64Array(size), before = new Float64Array(size);
    const weightOf = Float64Array.from(feel, (k, i) => k * pullK[halfOf[i]]), per = Float64Array.from(mass, (m) => 1 / m);
    const squeeze = Float64Array.from(stuff, (s, n) => s * bendK[blocks[n].half]), gives = Float64Array.from(holds, (v0, n) => v0 / (plump[n] * bendK[blocks[n].half] * full * dt2));
    const reach = layers ? layers.size : max(w, h) / 2, still = .003 * most;
    const armX = Float64Array.from(feel, (k, i) => (rest[i * 3] - pivot[0]) * k), armY = Float64Array.from(feel, (k, i) => (rest[i * 3 + 1] - pivot[1]) * k);
    const armZ = Float64Array.from(feel, (k, i) => rest[i * 3 + 2] * k), level = Float64Array.from(node.level);
    const grip = new Float64Array(nodes), none = [0, 0, 0, 0, 0, 0];
    /* What the carrier did in the last steps, for the places that hear of it later. */
    const wait = Float64Array.from(node.late, (k) => k / step1), waitSteps = Int32Array.from(wait, floor);
    const memory = Math.ceil(wait.reduce((a, b) => max(a, b), 0)) + 2, heard = new Float64Array(memory * 6);
    const sinkK = sink * w2, sinkEase = .04 * most, turnMost = 10 * hz * most / reach;
    const hardest2 = HARDEST * HARDEST * hangFar * hangFar, perHang2 = hangFar ? catches / hangFar / hangFar : 0, risesK = rises * 2 * w0, firmSlows = firmK ? .5 / sqrt(firmK) : 0;
    let tick = 0, calmFor = 0, led = 0, quiet = memory, downX = 0, downY = 0, downZ = 0, tensed = 0, tenseTo = 0;
    let jumped = false, was = null, moves = none, felt = null, left = 0, rests = true, hung = drawn, hands = [], leaving = [], blows = [], shoves = [];
    let pressed = null, hauls = null, hauled = null;          // what lies on it or knocks on it pulls at each corner

    /* Where two halves face each other over a fold: a place of either, and the way from one to the other. */
    const facing = [];
    if (halves.length > 1) {
      const scan = (along, across, stepA, stepB, axis) => {
        for (let b = 0; b < across; b++) {
          let last = -1, gap = 0;
          for (let a = 0; a < along; a++) {
            const i = a * stepA + b * stepB, n = inHalf[i];
            if (n < 0) {
              gap++;
              continue;
            }
            if (last >= 0 && inHalf[last] !== n && gap < 7) facing.push([slot[last], slot[i], axis]);
            last = i;
            gap = 0;
          }
        }
      };
      scan(w, h, 1, w, 0);
      scan(h, w, w, 1, 1);
      const every = Math.ceil(facing.length / 16);
      if (every > 1) facing.splice(0, facing.length, ...facing.filter((_, n) => n % every === 0));
    }
    const faced = new Float64Array(nodes);
    facing.forEach(([a, b]) => [a, b].forEach((e) => { for (let k = reads[e]; k < reads[e + 1]; k++) faced[readFrom[k] / 3] += readMuch[k]; }));
    /* One push on the skin is felt by all that lies under it. */
    const under = (j, axis, push) => { for (let k = 0; k < DEEP; k++) force[j - k * 3 + axis] += push; };
    function knock() {
      for (let n = 0; n < facing.length; n++) {
        const [a, b, axis] = facing[n], gap = see(u, b, axis) - see(u, a, axis);
        if (gap >= 0) continue;
        const push = gap * FOLD_K * w2 / 2;
        for (let k = reads[a]; k < reads[a + 1]; k++) under(readFrom[k], axis, push * readMuch[k] / faced[readFrom[k] / 3]);
        for (let k = reads[b]; k < reads[b + 1]; k++) under(readFrom[k], axis, -push * readMuch[k] / faced[readFrom[k] / 3]);
      }
    }
    /* A list of pushes on cells, as the corners under them feel it. */
    function onCorners(list) {
      const out = new Float64Array(size);
      list.forEach(([i, x, y]) => {
        const e = slot[i];
        if (e < 0) return;
        for (let k = reads[e]; k < reads[e + 1]; k++) {
          const j = readFrom[k], much = readMuch[k] / max(skinMass[j / 3], 1e-6);
          for (let l = 0; l < DEEP; l++) {
            out[j - l * 3] += x * much;
            out[j - l * 3 + 1] += y * much;
          }
        }
      });
      return out;
    }

    const calm = () => {
      calmFor = 0;
      v.fill(0);
      heard.fill(0);
      quiet = memory;
      left = led = 0;
      rests = true;
    };
    const reset = () => {
      at.fill(0);
      u.fill(0);
      calm();
      was = felt = null;
      moves = none;
      hung = drawn;
      blows = [];
      leaving = [];
      shoves = [];
      pressed = hauled = null;
      touched.fill(0);
      dent.fill(0);
      dented = jumped = false;
      tensed = tenseTo = 0;
      tick = 0;
      if (layers) layers.restart();
    };
    /* A soft round spot, 1 in its middle, as the corners under the skin have it. */
    const seen = layers ? layers.spots : null, slotAt = (m) => {
      if (!layers) return slot[clamp(round(m[1]), 0, h - 1) * w + clamp(round(m[0]), 0, w - 1)];
      let best = 0, far = 1e9;
      for (let e = 0; e < count; e++) {
        const d = (seen[e * 3] - m[0]) ** 2 + (seen[e * 3 + 1] - m[1]) ** 2 + (seen[e * 3 + 2] - num(m[2])) ** 2;
        if (d < far) [best, far] = [e, d];
      }
      return best;
    };
    const spot = (middle, wide) => {
      const much = new Float64Array(nodes);
      live.forEach((i, e) => {
        const x = seen ? seen[i * 3] - middle[0] : i % w - middle[0], y = seen ? seen[i * 3 + 1] - middle[1] : floor(i / w) - middle[1], z = seen ? seen[i * 3 + 2] - num(middle[2]) : 0, k = exp(-(x * x + y * y + z * z) / (wide * wide));
        if (k > .01) for (let q = reads[e]; q < reads[e + 1]; q++) much[readFrom[q] / 3] += k * readMuch[q] / max(skinMass[readFrom[q] / 3], .2);
      });
      /* Smaller than a block it would be lost between its corners: so deep as meant it goes all the same. */
      let top = 0;
      const e = slotAt(middle);
      if (e >= 0) for (let q = reads[e]; q < reads[e + 1]; q++) top += much[readFrom[q] / 3] * readMuch[q];
      const list = [], more = top > .05 ? min(2.5, 1 / top) : 1;
      much.forEach((k, j) => {
        const k2 = k * more, far = Math.hypot(rest[j * 3] - middle[0], rest[j * 3 + 1] - middle[1], seen ? rest[j * 3 + 2] - num(middle[2]) : 0);
        if (k2 > .01) list.push([j, k2 * sqrt(min(1, k2)), far]);
      });
      return list;
    };

    function pushBlows() {
      blows.forEach((b) => {
        /* It runs out from where it lands: blocks alone would hand it on at once. */
        b.where.forEach(([i, much, far]) => {
          const k = sin(PI * clamp((b.t + step1 / 2 - far * runs) / b.long)) * PI / 2 / b.long;
          for (let l = 0; l < DEEP; l++) for (let a = 0; a < 3; a++) force[(i - l) * 3 + a] += b.to[a] * much * k * (.3 + .7 * level[i - l] ** 2);
        });
        b.t += step1;
      });
      if (blows.some((b) => b.t >= b.ends)) blows = blows.filter((b) => b.t < b.ends);
    }
    function pushHands() {
      grip.fill(0);
      /* One that lets go does not do so at once: for a moment it still slows what slides out from under it, so that does not shoot past its rest. */
      leaving.forEach((hand) => {
        const slows = 2 * LETS_GO * w0 * (1 - smooth(clamp(hand.t / hand.long))) * step1;
        hand.where.forEach(([i, much]) => { grip[i] += slows * min(1, much); });
        hand.t += step1;
      });
      if (leaving.some((hand) => hand.t >= hand.long)) leaving = leaving.filter((hand) => hand.t < hand.long);
      hands.forEach((hand) => {
        for (let a = 0; a < 3; a++) hand.now[a] += hand.go[a] * step1;
        hand.where.forEach(([i, much]) => {
          const k = hand.k * much, c = 2 * sqrt(hand.k) * much;
          grip[i] += (k * step1 + c) * step1;
          for (let a = 0; a < 3; a++) {
            const push = k * (hand.now[a] * much - u[i * 3 + a]);
            force[i * 3 + a] += push;
            if (dents) touched[i * 3 + a] += push;
          }
        });
      });
    }
    /* Where a hand, an arm or a lap has pressed, the dent stays for a while: part of the pressing is taken up slowly and given back
       slowly. Only what touches it makes one; how it moves by itself has no part in it. */
    const hardest = 4 * w2 * most, touched = new Float64Array(size), dent = new Float64Array(size);
    let dented = false;
    function keepDents() {
      if (layers && layers.pressed) {
        /* What it only lies against, as it is drawn, makes no dent: two places that push each other onto it would keep theirs for ever. */
        if (layers.leant) for (let j = 0; j < size; j++) touched[j] += clamp(layers.touched[j] / dt2, -hardest, hardest);
        layers.touched.fill(0);
        layers.pressed = false;
        dented = true;
      }
      if (!dented && !hands.length) return;
      const into = 1 - exp(-step1 / DENTS_IN), out = 1 - exp(-step1 / dents.fades), least = still * w2 * .5;
      dented = false;
      for (let i = 0; i < size; i += 3) {
        const now = Math.hypot(touched[i], touched[i + 1], touched[i + 2]), had = Math.hypot(dent[i], dent[i + 1], dent[i + 2]);
        if (now + had < least) {
          dent[i] = dent[i + 1] = dent[i + 2] = 0;
          continue;
        }
        const rate = now > had ? into : out, left1 = dents.much * max(0, had - now) / (had || 1);
        dented = true;
        for (let a = i; a < i + 3; a++) {
          force[a] += dent[a] * left1;
          dent[a] += (touched[a] - dent[a]) * rate;
          touched[a] = 0;
        }
      }
    }
    const gone = new Float64Array(9), grown = new Float64Array(9);
    /* What a block holds stays in it: pressed here, it goes there. Once a step, block by block (extended position
       based dynamics). worst: the smallest of them, below 0 if one is inside out. */
    let worst = 1, thinnest = 1, knotted = 0;
    /* How thin each block still is, 1 as drawn, for the corner that has the thinnest: what presses on it gives way in time (layers.spare). */
    const thinner = (n, size1) => {
      let most1 = 1e-12;
      for (let k = 0; k < 9; k += 3) {
        const q = n * 9 + k, now = grown[k] * grown[k] + grown[k + 1] * grown[k + 1] + grown[k + 2] * grown[k + 2];
        most1 = max(most1, now / (grown0[q] * grown0[q] + grown0[q + 1] * grown0[q + 1] + grown0[q + 2] * grown0[q + 2]));
      }
      const k = smooth(clamp((size1 / sqrt(most1) - SPARE_FROM) / SPARE_FROM)), { spare } = layers;
      thinnest = min(thinnest, k);
      if (k < 1) for (let e = 0; e < 8; e++) { const i = corners[n * 8 + e]; if (i >= 0) spare[i] = min(spare[i], k); }
    };
    let jolted = false;
    function fill() {
      worst = thinnest = 1;
      if (layers) layers.spare.fill(1);
      for (let n = 0; n < many; n++) {
        const o = n * 8, i9 = n * 9;
        for (let k = 0; k < 9; k++) gone[k] = lines[i9 + k];
        for (let e = 0; e < 8; e++) {
          const j = corners[o + e] * 3;
          if (j < 0) continue;
          const x = u[j] * .25, y = u[j + 1] * .25, z = u[j + 2] * .25;
          if (e & 1) { gone[0] += x; gone[1] += y; gone[2] += z; } else { gone[0] -= x; gone[1] -= y; gone[2] -= z; }
          if (e & 2) { gone[3] += x; gone[4] += y; gone[5] += z; } else { gone[3] -= x; gone[4] -= y; gone[5] -= z; }
          if (e & 4) { gone[6] += x; gone[7] += y; gone[8] += z; } else { gone[6] -= x; gone[7] -= y; gone[8] -= z; }
        }
        crossed(gone, 0, grown, 0);
        const more = gone[0] * grown[0] + gone[1] * grown[1] + gone[2] * grown[2] - holds[n];
        worst = min(worst, 1 + more / holds[n]);
        if (layers) thinner(n, 1 + more / holds[n]);
        let soft = gives[n];
        for (let e = 0; e < 8; e++) {
          const i = corners[o + e];
          if (i < 0) continue;
          const a = e & 1 ? .25 : -.25, b = e & 2 ? .25 : -.25, c = e & 4 ? .25 : -.25;
          const x = a * grown[0] + b * grown[3] + c * grown[6], y = a * grown[1] + b * grown[4] + c * grown[7], z = a * grown[2] + b * grown[5] + c * grown[8];
          soft += (x * x + y * y + z * z) * per[i];
        }
        const push = squeeze[n] * dt2, all = push - more / soft;
        for (let k = 0; k < 9; k++) grown[k] = (grown[k] * all - grown0[i9 + k] * push) * .25;
        for (let e = 0; e < 8; e++) {
          const i = corners[o + e], j = i * 3;
          if (i < 0) continue;
          const a = e & 1 ? per[i] : -per[i], b = e & 2 ? per[i] : -per[i], c = e & 4 ? per[i] : -per[i];
          u[j] += a * grown[0] + b * grown[3] + c * grown[6];
          u[j + 1] += a * grown[1] + b * grown[4] + c * grown[7];
          u[j + 2] += a * grown[2] + b * grown[5] + c * grown[8];
        }
      }
    }
    /* All of it keeps its size too, and not only each block nearly: what is still missing or too much is shared out over the whole skin.
       A block counts for as much as is in it (room). */
    const whole1 = new Float64Array(size);
    function keepWhole() {
      let off = 0, soft = 0;
      whole1.fill(0);
      for (let n = 0; n < many; n++) {
        const o = n * 8, i9 = n * 9, much = room[n] * .25;
        if (!much) continue;
        for (let k = 0; k < 9; k++) gone[k] = lines[i9 + k];
        for (let e = 0; e < 8; e++) {
          const j = corners[o + e] * 3;
          if (j < 0) continue;
          const x = u[j] * .25, y = u[j + 1] * .25, z = u[j + 2] * .25, a = e & 1 ? 1 : -1, b = e & 2 ? 1 : -1, c = e & 4 ? 1 : -1;
          gone[0] += a * x; gone[1] += a * y; gone[2] += a * z;
          gone[3] += b * x; gone[4] += b * y; gone[5] += b * z;
          gone[6] += c * x; gone[7] += c * y; gone[8] += c * z;
        }
        crossed(gone, 0, grown, 0);
        off += (gone[0] * grown[0] + gone[1] * grown[1] + gone[2] * grown[2] - holds[n]) * room[n];
        for (let e = 0; e < 8; e++) {
          const j = corners[o + e] * 3;
          if (j < 0) continue;
          const a = e & 1 ? much : -much, b = e & 2 ? much : -much, c = e & 4 ? much : -much;
          whole1[j] += a * grown[0] + b * grown[3] + c * grown[6];
          whole1[j + 1] += a * grown[1] + b * grown[4] + c * grown[7];
          whole1[j + 2] += a * grown[2] + b * grown[5] + c * grown[8];
        }
      }
      for (let j = 0; j < size; j++) soft += whole1[j] * whole1[j] * per[floor(j / 3)];
      if (!(soft > 0)) return;
      let push = off / soft, top = 0;
      for (let j = 0; j < size; j++) top = max(top, abs(whole1[j]) * per[floor(j / 3)]);
      push = clamp(push, -WHOLE_MOST * layers.cell / top, WHOLE_MOST * layers.cell / top);
      for (let j = 0; j < size; j++) u[j] -= whole1[j] * push * per[floor(j / 3)];
    }
    /* Crushed between two things that leave it no room, blocks can turn inside out, and some would stay so. Then all of it is led back
       towards how it was drawn, where none is, and does nothing else until the last of them is right again. */
    function unknot() {
      if (knotted < KNOT_WAITS) {
        knotted = worst < 0 ? knotted + step1 : 0;
        return;
      }
      for (let j = 0; j < size; j++) u[j] = force[j] * (1 - step1 / KNOT_TAKES);
      if (blockSizes().every((k) => k > .3)) knotted = 0;
    }
    /* One small step. pullX, pullY, pullZ: how much more weight pulls than when it was drawn. */
    function small(pullX, pullY, pullZ, spin, fore, side) {
      const [leanX, leanY, leanZ] = leans;
      for (let i = 0; i < nodes; i++) {
        let x = 0, y = 0, z = 0;
        for (let k = from[i], end = from[i + 1]; k < end; k++) {
          const j = to[k], a = bendBy[k], b = rubs[k];
          x -= a * u[j] + b * v[j];
          y -= a * u[j + 1] + b * v[j + 1];
          z -= a * u[j + 2] + b * v[j + 2];
        }
        force[i * 3] = x;
        force[i * 3 + 1] = y;
        force[i * 3 + 2] = z;
      }
      if (facing.length) knock();
      if (blows.length) pushBlows();
      if (pressed) for (let j = 0; j < size; j++) force[j] += pressed[j];
      if (hauled) for (let j = 0; j < size; j++) force[j] += hauled[j];
      const held = hands.length + leaving.length > 0;
      if (held) pushHands();
      if (dents) keepDents();
      const told = quiet < memory, head = tick % memory;
      for (let i = 0; i < nodes; i++) {
        const j = i * 3, much = feel[i], ax = armX[i], ay = armY[i], az = armZ[i], firm1 = tensed * firmAt[i], own1 = tieK[halfOf[i]] * tie[i] + firm1;
        if (told) {
          const steps = waitSteps[i], part = wait[i] - steps;
          const m = ((head - steps + memory) % memory) * 6, l = ((head - steps - 1 + memory * 2) % memory) * 6, k = 1 - part;
          const turned = heard[m + 2] * k + heard[l + 2] * part, nods = heard[m + 4] * k + heard[l + 4] * part, turns = heard[m + 5] * k + heard[l + 5] * part;
          v[j] += turned * ay + turns * az - (heard[m] * k + heard[l] * part) * much;
          v[j + 1] += nods * az - turned * ax - (heard[m + 1] * k + heard[l + 1] * part) * much;
          v[j + 2] -= (heard[m + 3] * k + heard[l + 3] * part) * much + nods * ay + turns * ax;
        }
        const ux = u[j], uy = u[j + 1], uz = u[j + 2], vx = v[j], vy = v[j + 1], vz = v[j + 2];
        const hangs = (pullX * leanX[j] + pullY * leanY[j] + pullZ * leanZ[j]) * downX + (pullX * leanX[j + 1] + pullY * leanY[j + 1] + pullZ * leanZ[j + 1]) * downY
          + (pullX * leanX[j + 2] + pullY * leanY[j + 2] + pullZ * leanZ[j + 2]) * downZ;
        const fast = sqrt(vx * vx + vy * vy + vz * vz), lets = letsOn ? 1 - letsOn * (1 - min(1, fast * eased1)) : 1;          // moving little it goes on by itself, whichever way
        const below = sinkK ? max(0, ux * downX + uy * downY + uz * downZ - max(0, hangs)) : 0, falls = vx * downX + vy * downY + vz * downZ;
        /* What holds it from above is caught harder the further it falls, and on its way up it is drawn tight only slowly: so it falls faster than it rises. */
        const catch1 = below * below / (below + sinkEase) * sinkK * (1 + perHang2 * min(below * below, hardest2)), up = falls < 0 ? catch1 + risesK * lets * falls : catch1;
        const aside = stopK ? max(0, ux * meetX + uy * meetY) : 0, back = aside * aside / (aside + sinkEase) * stopK;
        const x = ux + lies[j], y = uy + lies[j + 1], z = uz + lies[j + 2], far = (x * x + y * y + z * z) * perMost2, end = endK * far * (1 + far);
        const slow = loss[i] * (.9 - on + fast * faster1);
        const slower = 1 + slow * step1 + ((below ? sinkK : 0) + (aside ? stopK : 0) + endK * far * (3 + 5 * far)) * dt2 + (held ? grip[i] : 0) + (firm1 > 0 ? firmSlows * (firm1 - tensed * bracesK) * step1 : 0);
        const ease = (a) => 1 / max(1, slower + wayC[a] * lets * step1);
        /* What turns throws it outwards, away from the line it turns about, and what moves in it goes aside (Coriolis). */
        const across = side * ax + fore * ay, outX = spin * spin * ax + side * across - spin * fore * az, outY = spin * spin * ay + fore * across + spin * side * az;
        const outZ = (fore * fore + side * side) * az + spin * (side * ay - fore * ax), grav = weightOf[i];
        v[j] = (vx + (force[j] - (own1 + wayK[0]) * ux - end * x + lieForce[j] + pullX * grav + outX + 2 * (spin * vy + side * vz) - up * downX - back * meetX) * step1) * ease(0);
        v[j + 1] = (vy + (force[j + 1] - (own1 + wayK[1]) * uy - end * y + lieForce[j + 1] + pullY * grav + outY + 2 * (fore * vz - spin * vx) - up * downY - back * meetY) * step1) * ease(1);
        v[j + 2] = (vz + (force[j + 2] - (own1 + wayK[2]) * uz - end * z + lieForce[j + 2] + pullZ * grav + outZ - 2 * (side * vx + fore * vy) - up * downZ) * step1) * ease(2);
      }
      for (let j = 0; j < size; j++) {
        force[j] = u[j];
        u[j] += v[j] * step1;
      }
      fill();
      for (let k = JOLTED; jolted && layers && k > 0 && worst < 1 - SQUASHED; k--) fill();
      if (layers) {
        keepWhole();
        /* What is pressed in here comes out elsewhere, in the same step. */
        for (let k = layers.hold(u, per, skin * bendK[0], dt2, force) ? PRESSED_MORE : 0; k > 0; k--) {
          keepWhole();
          layers.pushOut(u);
          layers.leash(u);
        }
        unknot();
      }
      if (layers) {
        const most = (CRUSHED + (QUICKEST - CRUSHED) * thinnest) * layers.cell;
        for (let j = 0; j < size; j++) u[j] = clamp(u[j], force[j] - most, force[j] + most);
      }
      for (let j = 0; j < size; j++) v[j] = (u[j] - force[j]) / step1;
      /* How fast it goes is seen over two steps, so that what only trembles is no movement. */
      let stirs = 0;
      for (let j = 0; j < size; j++) stirs = max(stirs, abs(u[j] - before[j]));
      before.set(force);
      tick++;
      quiet++;
      heard.fill(0, (tick % memory) * 6, (tick % memory) * 6 + 6);
      calmFor = stirs < still * w0 * step1 * 2 ? calmFor + 1 : 0;
    }

    /* For checks: how large each block is, 1 as drawn. */
    function blockSizes() {
      return Float32Array.from({ length: many }, (_, n) => {
        gone.set(lines.subarray(n * 9, n * 9 + 9));
        for (let e = 0; e < 8; e++) {
          const j = corners[n * 8 + e] * 3;
          if (j >= 0) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) gone[a * 3 + k] += SIGN[a][e] * u[j + k];
        }
        crossed(gone, 0, grown, 0);
        return (gone[0] * grown[0] + gone[1] * grown[1] + gone[2] * grown[2]) / holds[n];
      });
    }
    /* The energy in it, for checks: it only ever falls when nothing pushes. */
    function energy() {
      const [pullX, pullY, pullZ] = felt ? [felt[0] - drawn[0], felt[1] - drawn[1], num(felt[2]) - deep] : [0, 0, 0];
      const endEnergy = (r) => endK * r * r * perMost2 * (1 / 4 + r * perMost2 / 6), kept = (far) => far * far / 2 - sinkEase * far + sinkEase * sinkEase * Math.log(1 + far / sinkEase);
      const steeper = (far) => far ** 4 / 4 - sinkEase * far ** 3 / 3 + (sinkEase * far) ** 2 / 2 - sinkEase ** 3 * far + sinkEase ** 4 * Math.log(1 + far / sinkEase);
      let sum = 0;
      for (let i = 0; i < nodes; i++) {
        const j = i * 3;
        let own1 = 0, r = 0, r0 = 0;
        for (let a = 0; a < 3; a++) {
          let bent = 0;
          for (let k = from[i]; k < from[i + 1]; k++) bent += bendBy[k] * u[to[k] + a];
          own1 += v[j + a] ** 2 / 2 + bent * u[j + a] / 2 + (tieK[halfOf[i]] * tie[i] + tensed * firmAt[i] + wayK[a]) * u[j + a] ** 2 / 2 - lieForce[j + a] * u[j + a];
          r += (u[j + a] + lies[j + a]) ** 2;
          r0 += lies[j + a] ** 2;
        }
        const below = sinkK ? max(0, u[j] * downX + u[j + 1] * downY + u[j + 2] * downZ) : 0, aside = stopK ? max(0, u[j] * meetX + u[j + 1] * meetY) : 0;
        own1 += sinkK * (kept(below) + perHang2 * steeper(below)) + stopK * kept(aside) + endEnergy(r) - endEnergy(r0) - (pullX * u[j] + pullY * u[j + 1] + pullZ * u[j + 2]) * weightOf[i];
        sum += own1 * mass[i];
      }
      for (let n = 0; n < many; n++) {
        gone.set(lines.subarray(n * 9, n * 9 + 9));
        let straight = 0;
        for (let e = 0; e < 8; e++) {
          const j = corners[n * 8 + e] * 3;
          if (j >= 0) for (let a = 0; a < 3; a++) for (let k = 0; k < 3; k++) { gone[a * 3 + k] += SIGN[a][e] * u[j + k]; straight += SIGN[a][e] * u[j + k] * grown0[n * 9 + a * 3 + k]; }
        }
        crossed(gone, 0, grown, 0);
        const more = gone[0] * grown[0] + gone[1] * grown[1] + gone[2] * grown[2] - holds[n];
        sum += squeeze[n] * (straight - more) + plump[n] * bendK[blocks[n].half] * full * more * more / holds[n] / 2;
      }
      return sum;
    }

    /* Steps of one length. Between two pictures what carries it, its weight and the hands go evenly, and what is left of a step is
       carried on: so it is the same at 30 and at 120 pictures a second. */
    const swirl = (go) => go[2] * go[2] + go[4] * go[4] + go[5] * go[5], full3 = (l) => [num(l[0]), num(l[1]), solid ? num(l[2]) : 0];
    const light = (l) => !l || l.every((k) => abs(k) < still * w2);
    function step(dt, base = none, weight = drawn, falls = weight) {
      const place = [0, 1, 2, 3, 4, 5].map((a) => (base[a] - base[a] === 0 ? base[a] : was ? was[a] : 0));          // what is not said stays
      const pull = full3(weight), asDrawn = () => abs(pull[0] - drawn[0]) + abs(pull[1] - drawn[1]) + abs(pull[2] - deep) < 1e-3 && !(layers && layers.leant);
      if (was && !(dt > 0)) return at;
      if (!was || dt > .4 || jumped) {
        const long = dt > .4 || jumped;
        jumped = false;
        was = place;
        moves = none;
        felt = pull;
        if (long) {
          calm();
          blows = [];
          if (asDrawn() && !hands.length) {
            u.fill(0);
            at.fill(0);
          } else rests = false;
        }
        if (!(dt > 0) || long) return at;
      }
      const time = left + dt, go = place.map((k, a) => (k - was[a]) / time), jump = go.map((k, a) => k - moves[a]), slow = still * w0;
      const nothingNew = Math.hypot(jump[0], jump[1], jump[3]) + (abs(jump[2]) + abs(jump[4]) + abs(jump[5])) * reach < slow && swirl(go) * reach < still * w2
        && (abs(pull[0] - hung[0]) + abs(pull[1] - hung[1]) + abs(pull[2] - num(hung[2]))) * sag * most < still
        && !(asDrawn() && abs(hung[0] - drawn[0]) + abs(hung[1] - drawn[1]) + abs(num(hung[2]) - deep) >= (pull[0] === drawn[0] && pull[1] === drawn[1] && pull[2] === deep ? 1e-9 : 1e-3));          // its weight is back as drawn: so is it, however little is missing
      if (!nodes || (rests && !blows.length && nothingNew)) {
        was = place;
        felt = pull;
        rests = rests || !nodes;
        return at;
      }
      rests = false;
      const steps = floor(time / step1 + 1e-6);
      if (steps) run(steps, time, place, pull, go, jump, asDrawn, full3(falls));
      else left = time;
      for (let e = 0; e < live.length; e++) {
        const j = live[e] * 3;
        let x = 0, y = 0, z = 0;
        for (let k = reads[e], end = reads[e + 1]; k < end; k++) {
          const n = readFrom[k], much = readMuch[k];
          x += (u[n] + v[n] * left) * much;
          y += (u[n + 1] + v[n + 1] * left) * much;
          z += (u[n + 2] + v[n + 2] * left) * much;
        }
        at[j] = x;
        at[j + 1] = y;
        at[j + 2] = z;
      }
      return at;
    }
    const far1 = () => { let most1 = 0; for (let j = 0; j < size; j++) most1 = max(most1, abs(u[j])); return most1; };
    function run(steps, time, place, pull, go, jump, asDrawn, falls) {
      /* What carries it goes faster or slower: by its own weight it does not. Further from the turning point a turn carries it further.
         A turn that jumps from one picture to the next is no blow without end: beyond `turnMost` it counts ever less. */
      const part = step1 / time, turn = solid ? 0 : was[2] + go[2] * step1 / 2, c = cos(turn), s = sin(turn), tamed = (k) => turnMost * Math.tanh(k / turnMost);
      if (jump.some((k) => k)) {
        heard.set([c * jump[0] + s * jump[1], c * jump[1] - s * jump[0], tamed(jump[2]), jump[3], tamed(jump[4]), tamed(jump[5])], (tick % memory) * 6);
        quiet = 0;
      }
      const pullLong = max(1e-6, Math.hypot(...falls)), share1 = min(1, pullLong / (heavy || 1)) / pullLong;
      [downX, downY, downZ] = falls.map((k) => k * share1);
      hands.forEach((hand) => { hand.go = hand.goal.map((k, a) => (k - hand.now[a]) / time); });
      const spins = [go[2], go[4], go[5]].map(tamed), pullGo = pull.map((k, a) => (k - num(felt[a])) * part), own1 = [drawn[0], drawn[1], deep];
      const tenser = (tenseTo - tensed) / steps;
      for (let k = 0; k < steps; k++) { tensed += tenser; small(...pullGo.map((p, a) => num(felt[a]) + p * (k + .5) - own1[a]), ...spins); }
      tensed = tenseTo;
      left = max(0, time - steps * step1);
      moves = go;
      was = was.map((k, a) => k + go[a] * steps * step1);
      felt = pullGo.map((p, a) => num(felt[a]) + p * steps);
      if (left < 1e-6) {
        left = 0;
        was = place;
        felt = pull;
      }
      const handsThere = () => hands.every((hand) => hand.goal.every((k, a) => abs(k - hand.now[a]) < still));
      const pullThere = abs(felt[0] - pull[0]) + abs(felt[1] - pull[1]) + abs(num(felt[2]) - pull[2]) < 1e-3;
      /* Everything is as it was drawn and it is still, but not as it was drawn: it hangs behind a bulge of what is hard. It slips past that, and does not jump when it falls asleep. */
      if (layers) {
        const free1 = quiet >= memory && !layers.leant && !blows.length && !hands.length && pullThere && asDrawn() && light(pressed) && light(hauled);
        if (!free1) layers.slips = layers.slips > 1e-3 ? layers.slips * exp(-time / SLID_BACK) : 0;
        else if (far1() > still * 2) { if (layers.slips || calmFor * step1 > .2 / w0) layers.slips += layers.size * SLIDES * time; if (layers.slips) calmFor = 0; }
      }
      /* Nor does a tight garment on a small part keep it where a fold of it has caught: long after the last move it is led back to how it was drawn, ever more firmly. */
      if (layers && !dented && quiet * step1 > LED_AFTER / hz && !layers.leant && !blows.length && !hands.length && !leaving.length && pullThere && asDrawn() && light(pressed) && light(hauled) && far1() > still * LED_TO) {
        led = min(led || far1(), far1()) * exp(-hz * LED * time);          // no further from it than this
        const k = led / far1();
        for (let j = 0; j < size; j++) { u[j] *= k; v[j] *= k; before[j] *= k; }
        if (far1() <= still * LED_TO) calmFor = PI / w0 / step1;
      } else led = 0;
      if (calmFor * step1 > PI / 2 / w0 && !dented && quiet >= memory && !blows.length && pullThere && handsThere()) {
        was = place;
        felt = hung = pull;
        calm();
        if (layers) layers.slips = 0;
        if (asDrawn() && !hands.length && light(pressed) && light(hauled) && swirl(go) * reach < still * w2) {
          u.fill(0);
          shoves = [];
          pressed = hauled = null;
        }
      }
    }

    const halfWide = layers ? 2 * layers.size : sqrt(max(1, ...halves.map((c) => c.length))), runs = .12 / hz / halfWide;          // seconds for a cell
    function hit({ at: middle, to: aim = [0, 0, -1], size: wide = halfWide * .24, hard = 1, long = .035 }) {
      const speed = hard * most * w0 * 2.2;
      const where = spot(middle, max(1, wide)), lasts = max(step1, long);
      blows.push({ where, to: aim.map((k) => num(k) * speed), long: lasts, ends: lasts + runs * where.reduce((top, q) => max(top, q[2]), 0), t: -left });
      rests = false;
    }
    function press({ at: middle, size: wide = halfWide * .28 }) {
      const where = spot(middle, max(1, wide * (solid ? 1 : .8))).filter((o) => o[1] > .2), e = slotAt(middle);
      /* As deep as said right under it, whatever the corners round it make of it. */
      let top = 0;
      if (e >= 0) where.forEach(([j, much]) => { for (let q = reads[e]; q < reads[e + 1]; q++) if (readFrom[q] === j * 3) top += much * readMuch[q]; });
      where.forEach((o) => { o[1] *= clamp(1 / max(.1, top), 1, 2); });
      const hand = { where, k: (solid ? 40 : 120) * w2, now: [0, 0, 0], goal: [0, 0, 0], go: none };
      hands.push(hand);
      rests = false;
      return {
        to(goal) {
          const next = [0, 1, 2].map((a) => num(goal[a]));
          if (next.some((k, a) => k !== hand.goal[a])) {
            hand.goal = next;
            rests = false;
          }
        },
        free() {
          if (hands.includes(hand)) {
            hands = hands.filter((k) => k !== hand);
            leaving.push({ where, t: 0, long: LETS_LONG / hz });
            rests = false;
          }
        }
      };
    }
    /* What is worn pulls at it until the next call, everywhere: list holds two numbers for each place, as a speed gained in a second. */
    function haul(list) {
      hauls = hauls || new Float32Array(count * 2);
      /* When next to nothing is left of it, it is let go once more, so it ends as it was drawn. */
      if (rests && list.every((k, i) => abs(k - (hauled ? hauls[i] : 0)) < still * w2) && (!hauled || light(hauls) || !light(list))) return;
      hauls.set(list);
      hauled = onCorners(Array.from(live, (i) => [i, hauls[i * 2], hauls[i * 2 + 1]]));
      rests = false;
    }
    /* Something else presses on it until the next call: [place, x, y] for each place, as a speed gained in a second (contact.js). What
       presses as it did before does not wake it. */
    function shove(list) {
      const change = new Map(), add = (l, sign) => l.forEach(([i, x, y]) => {
        const [a, b] = change.get(i) || [0, 0];
        change.set(i, [a + x * sign, b + y * sign]);
      });
      const next = list.filter(([i]) => mayMove[i] > .5);
      add(next, 1);
      add(shoves, -1);
      if (rests && [...change.values()].every(([x, y]) => Math.hypot(x, y) < still * w2)) return;
      shoves = next;
      pressed = next.length ? onCorners(next) : null;
      rests = false;
    }
    return {
      w, h, at, inner, u, lies, mass, eased, firmed: 1, reset, step, hit, press, haul, shove, blockSizes,
      wake() { rests = false; },
      /* What carries it stops dead in this picture, or not. */
      jolt(on) { jolted = on; },
      /* How firm the muscle under it is from the next step on, 0 to 1. */
      tense(much) {
        if (!firmK || abs(much - tenseTo) < 1e-4) return;
        tenseTo = much;
        rests = false;
      },
      /* It was set down somewhere else: it hangs as it did, and what it did on the way counts for nothing. */
      hush() { jumped = true; },
      /* Goes on as another one of the same build was: what was changed about it shows from now on, and not in a jump. */
      goOn(old) {
        const from = old.state();
        if (from.u.length !== u.length) return false;
        u.set(from.u);
        v.set(from.v);
        dent.set(from.dent);
        at.set(from.at);
        [dented, was, moves, felt, left] = [from.dented, from.was, from.moves, from.felt, min(from.left, step1 * .99)];
        tensed = tenseTo = firmK ? from.tensed : 0;
        rests = false;
        return true;
      },
      state: () => ({ u, v, dent, at, dented, was, moves, felt, left, tensed }),
      get rests() { return rests; },
      get stir() { return energy(); }
    };
  }
