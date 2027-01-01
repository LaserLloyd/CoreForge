  /* ---- Springs: a soft body, for whatever is round and full ----
     Based on: linear elasticity (the Navier-Cauchy equation) on a grid, with waves that run out from a blow as in Dynamic Kelvinlets (de
     Goes and James, SIGGRAPH 2018), a tie to what carries it (a Winkler foundation), soft tissue that gets stiffer the more it is
     stretched and is already stretched by its own weight (Y. C. Fung, Biomechanics), inner friction that grows with the change of shape
     (Kelvin and Voigt), frames that turn and speed up (d'Alembert), and semi-implicit Euler in small fixed steps, with implicit sums for
     what could grow without end (Baraff and Witkin, SIGGRAPH 1998). Own code. One spring moves a part as one lump. Here every place of
     it has its own weight and hangs on its neighbours, so a blow starts where it lands and runs through the rest, what is pressed in
     comes out around it, and what is far from the bone comes last. It knows no pictures, no body and no up or down:

       const b = fleshOf({ w, h, free, hold, thick, hz: 2, damp: .2, ripple: .45, firm: 1, most: 6, drawn: [0, 1] });
       b.step(dt, [x, y, angle, z], [gx, gy]);      // where what carries it is now, and which way weight pulls it, seen from the part
       b.hit({ at, to: [1, 0, -.6], size, hard });      // a slap, a poke, a drop of water
       const p = b.press({ at, size }); p.to([x, y, z]); p.free();      // a hand that stays: pushes, pulls, lets go

     Lengths in cells of its grid. free: 0 where it is held fast, 1 where it may move. hold: how firmly each place is tied to what is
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
     b.at: x, y, z of every place, z towards us. After hit or step the same calls give the same numbers, always. */
  const DEEP = .5;          // of a body in space: how far from where it is held the weight of a place lies, as a share of its thickness
  const STEPS_MOST = 8;          // inner steps in one step, at most
  const fleshOf = (options) => atOnce(fleshIn(options));
  /* The same in pieces (pieces.js): finding its scale is most of the work. */
  function* fleshIn({
    w, h, free, hold, thick, weighs, joined, late,
    hz = 2, damp = .2, ripple = .45, firm = 1, most = 6, sag = .5, sink = 0, apart = .16, meets = null,
    drawn = [0, 0], open = false, pivot = [w / 2, h / 2], solid = false
  }) {
    const count = w * h;
    const listOr = (list, value) => list || new Float32Array(count).fill(value);
    const mayMove = listOr(free, 1), thickness = listOr(thick, max(w, h) * .3);
    const feels = listOr(weighs, 1), joins = listOr(joined, 1);
    const tie = Float32Array.from(listOr(hold, 1));
    const live = Int32Array.from({ length: count }, (_, i) => i).filter((i) => mayMove[i] > .5), liveCount = live.length;
    /* Places in threes: x, y, z. at: as drawn; p, v, force: place, speed and push; lies: how it hangs as drawn; lieForce: what holds
       that up. */
    const at = new Float32Array(count * 3), p = new Float32Array(count * 3);
    const v = new Float32Array(count * 3), force = new Float32Array(count * 3);
    const lies = new Float32Array(count * 3), lieForce = new Float32Array(count * 3);

    /* The halves: what hangs together without a fold and has weight of its own. They are never twins: every other one, by size, is a
       little firmer. */
    const lobes = lobesOf();
    const halfOf = new Int8Array(count);
    lobes.sort((a, b) => b.length - a.length || a[0] - b[0]).forEach((lobe, n) => lobe.forEach((i) => { halfOf[i] = n % 2 ? -1 : 1; }));
    const firmer = (i) => (lobes.length > 1 ? 1 + halfOf[i] * apart / 2 : 1);
    live.forEach((i) => { tie[i] = max(.01, tie[i]) * firmer(i); });

    function lobesOf() {
      const seen = new Uint8Array(count), found = [];
      const whole = (i) => mayMove[i] > .5 && joins[i] >= .5 && feels[i] > .5;
      live.forEach((start) => {
        if (seen[start] || !whole(start)) return;
        const todo = [start], lobe = [];
        seen[start] = 1;
        found.push(lobe);
        while (todo.length) {
          const i = todo.pop(), x = i % w;
          lobe.push(i);
          [x && i - 1, x < w - 1 && i + 1, i >= w && i - w, i < count - w && i + w].forEach((j) => {
            if (j !== false && !seen[j] && whole(j)) {
              seen[j] = 1;
              todo.push(j);
            }
          });
        }
      });
      return found;
    }

    /* Neighbours: the two places and how well they are joined; those of a fold last, with the way they face. Then squares of four, for
       what is pressed together. */
    const near = [], fold = [], squares = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        [[x < w - 1, i + 1], [y < h - 1, i + w]].forEach(([inside, j], axis) => {
          if (!inside || !(open ? mayMove[i] > .5 && mayMove[j] > .5 : mayMove[i] > .5 || mayMove[j] > .5)) return;
          const joint = min(joins[i], joins[j]), parted = joint < .5;
          (parted ? fold : near).push([i * 3, j * 3, parted ? joint * joint : joint * firmer(mayMove[i] > .5 ? i : j), axis]);
        });
        if (x >= w - 1 || y >= h - 1) continue;
        const corners = [i, i + 1, i + w, i + w + 1];
        if (!(open ? corners.every((k) => mayMove[k] > .5) : corners.some((k) => mayMove[k] > .5))) continue;
        squares.push([i * 3, min(...corners.map((k) => joins[k])), .25 / max(1, corners.reduce((sum, k) => sum + thickness[k], 0) / 4)]);
      }
    }
    const links = near.concat(fold), plainLinks = near.length;
    const linkFrom = Int32Array.from(links, (l) => l[0]), linkTo = Int32Array.from(links, (l) => l[1]);
    const linkJoint = Float32Array.from(links, (l) => l[2]), linkAxis = Int8Array.from(links, (l) => l[3]);
    const squareAt = Int32Array.from(squares, (q) => q[0]), squareJoint = Float32Array.from(squares, (q) => q[1]);
    const squareLift = Float32Array.from(squares, (q) => q[2]);

    /* What is in a half stays in it: which way each place of its surface must go to make room, and how much room that is. */
    const rooms = lobes.map((lobe) => {
      const way = new Float32Array(lobe.length * 3);
      let all = 0;
      lobe.forEach((i, n) => {
        const x = i % w;
        way[n * 3] = x && x < w - 1 ? (thickness[i - 1] - thickness[i + 1]) / 2 : 0;
        way[n * 3 + 1] = i >= w && i < count - w ? (thickness[i - w] - thickness[i + w]) / 2 : 0;
        way[n * 3 + 2] = 1;
        for (let a = 0; a < 3; a++) all += way[n * 3 + a] ** 2;
      });
      return { at: Int32Array.from(lobe, (i) => i * 3), way, all };
    });

    /* Stiffness: of the tie, between neighbours, against being pressed together, and against losing what is in it. */
    let tieK = 1, linkK = 0, squareK = 0, roomK = 0;

    /* What pulls every place back, for places `p`, and the friction `rub` between neighbours at speeds `u`. What one place gives the
       next one gets, so nothing is won or lost but by friction. In a fold two halves part easily and meet hard; `shut` is false where
       only the parting counts. */
    function tugs(p, u, out, rub, shut) {
      out.fill(0);
      for (let n = 0; n < liveCount; n++) {
        const j = live[n] * 3, k = tieK * tie[live[n]];
        out[j] = -k * p[j];
        out[j + 1] = -k * p[j + 1];
        out[j + 2] = -k * 1.6 * p[j + 2];
      }
      for (let n = 0; n < linkFrom.length; n++) {
        const i = linkFrom[n], j = linkTo[n], k = linkK * linkJoint[n], r = rub * linkJoint[n];
        let x = (p[j] - p[i]) * k + (u[j] - u[i]) * r;
        let y = (p[j + 1] - p[i + 1]) * k + (u[j + 1] - u[i + 1]) * r;
        const z = (p[j + 2] - p[i + 2]) * k + (u[j + 2] - u[i + 2]) * r;
        if (n >= plainLinks && shut) {
          const axis = linkAxis[n], gap = p[j + axis] - p[i + axis];
          if (gap < 0) {
            const push = gap * linkK + min(0, u[j + axis] - u[i + axis]) * rub;
            if (axis) y = push; else x = push;
          }
        }
        out[i] += x;
        out[i + 1] += y;
        out[i + 2] += z;
        out[j] -= x;
        out[j + 1] -= y;
        out[j + 2] -= z;
      }
      if (squareK) tugSquares(p, out);
      if (roomK) tugRooms(p, out);
    }
    /* a b over d e: what makes the square larger, or thicker, is pressed out of the places around it. */
    function tugSquares(p, out) {
      const row = w * 3;
      for (let n = 0; n < squareAt.length; n++) {
        const a = squareAt[n], b = a + 3, d = a + row, e = d + 3, lift = squareLift[n];
        const swell = (p[b] + p[e] - p[a] - p[d] + p[d + 1] + p[e + 1] - p[a + 1] - p[b + 1]) / 2
          + (p[a + 2] + p[b + 2] + p[d + 2] + p[e + 2]) * lift;
        const push = squareK * squareJoint[n] * swell / 2, up = push * 2 * lift;
        out[a] += push;
        out[a + 1] += push;
        out[b] -= push;
        out[b + 1] += push;
        out[d] += push;
        out[d + 1] -= push;
        out[e] -= push;
        out[e + 1] -= push;
        out[a + 2] -= up;
        out[b + 2] -= up;
        out[d + 2] -= up;
        out[e + 2] -= up;
      }
    }
    function tugRooms(p, out) {
      for (let k = 0; k < rooms.length; k++) {
        const { at: places, way, all } = rooms[k];
        let gain = 0;
        for (let n = 0, r = 0; n < places.length; n++, r += 3) {
          const j = places[n];
          gain += p[j] * way[r] + p[j + 1] * way[r + 1] + p[j + 2] * way[r + 2];
        }
        gain *= roomK / all;
        for (let n = 0, r = 0; n < places.length; n++, r += 3) {
          const j = places[n];
          out[j] -= gain * way[r];
          out[j + 1] -= gain * way[r + 1];
          out[j + 2] -= gain * way[r + 2];
        }
      }
    }

    /* How it lies under a pull (conjugate gradients), with `more` stiffness of its own at each place; it starts from what x holds. */
    const numbers = new Int32Array(liveCount * 3);
    live.forEach((i, n) => { for (let a = 0; a < 3; a++) numbers[n * 3 + a] = i * 3 + a; });
    const dot = (a, b) => {
      let sum = 0;
      for (let n = 0; n < numbers.length; n++) sum += a[numbers[n]] * b[numbers[n]];
      return sum;
    };
    function settle(load, more, x) {
      const left = new Float32Array(count * 3), way = new Float32Array(count * 3);
      const tug = new Float32Array(count * 3), size = numbers.length;
      const pull = (a) => {
        tugs(a, a, tug, 0, false);
        for (let n = 0; n < size; n++) {
          const k = numbers[n];
          tug[k] -= more[k] * a[k];
        }
      };
      pull(x);
      numbers.forEach((k) => { way[k] = left[k] = load[k] + tug[k]; });
      let far = dot(left, left);
      const enough = dot(load, load) * 1e-6;
      for (let round1 = 0; round1 < 400 && far > enough; round1++) {
        pull(way);
        const stride = -far / dot(way, tug);
        for (let n = 0; n < size; n++) {
          const k = numbers[n];
          x[k] += stride * way[k];
          left[k] += stride * tug[k];
        }
        const now = dot(left, left), keep = now / far;
        far = now;
        for (let n = 0; n < size; n++) {
          const k = numbers[n];
          way[k] = left[k] + keep * way[k];
        }
      }
      return x;
    }

    /* Everything is scaled so that hz is true for small swings about the way it was drawn, and so that a weight of 1 makes it hang by
       its sag. */
    const weighty = sqrt(max(1, live.filter((i) => feels[i] > .5).length));
    const lobeWide = lobes.length ? sqrt(lobes[0].length) : weighty;
    const spread = clamp(ripple, 0, .98);
    linkK = spread / (1 - spread) * weighty * weighty / 40;
    squareK = linkK * 3 * max(0, firm);
    roomK = (1 + 18 * linkK / weighty / weighty) * 100 * max(0, firm);
    const w0 = PI * hz * (1 + 1 / sqrt(1 + sink)), w2 = w0 * w0;
    const deep = solid ? num(drawn[2]) : 0, heavy = solid ? Math.hypot(drawn[0], drawn[1], deep) : Math.hypot(drawn[0], drawn[1]);
    const way = heavy ? [drawn[0] / heavy, drawn[1] / heavy, deep / heavy] : [0, 1, 0];
    const hangFar = sag * most * (heavy || 1);
    /* Beyond its most: the stiffness that comes on top, by how far it is, squared. */
    const perMost2 = 1 / (most * most), endK = .6 * w2, stiffer = (far) => endK * far * (1 + far);
    const far2 = (list, j) => (list[j] ** 2 + list[j + 1] ** 2 + list[j + 2] ** 2) * perMost2;
    const [meetX, meetY, stops] = meets || [0, 0, 0], stopK = stops * w2;
    let scale = 1, hangScale = 0;
    yield* findScale();
    const { eased, firmed } = yield* easeLinks();
    tieK *= scale;
    linkK *= scale;
    squareK *= scale;
    roomK *= scale;
    const pullK = hangScale * scale / (heavy || 1), hangs = heavy && hangFar;
    if (!hangs) lies.fill(0);
    live.forEach((i) => {
      const j = i * 3, k = stiffer(far2(lies, j));
      for (let a = 0; a < 3; a++) lieForce[j + a] = k * lies[j + a];
    });

    /* The step has to be as short as the stiffest swing asks for. What holds a place to its neighbours can be made much stiffer than
       what holds the whole: the whole then swings no other way, but the step would get too short to reckon with. So that is as stiff as
       STEPS_MOST inner steps carry, and no stiffer: firm gives way first, ripple only when that is not enough, and hz stays what it is.
       Gives what is left of ripple (eased) and of firm (firmed), 1 when all is. */
    function stiffestOf(k) {
      const ties = live.reduce((most1, i) => max(most1, tie[i]), 0) * tieK * k * 1.6 + (sink + stops) * w2;
      return [ties, (max(8 * linkK, 4 * (linkK + squareK)) * (1 + apart / 2) + roomK) * k];
    }
    function* easeLinks() {
      const most1 = 1.3 * (STEPS_MOST / STEP) ** 2;
      let left1 = 1, firm1 = 1;
      for (let turn = 0; turn < 8; turn++) {
        const [ties, links] = stiffestOf(scale), rippling = 8 * linkK * (1 + apart / 2) * scale;
        if (ties + links <= most1) break;
        const share = (most1 * .98 - ties - rippling) / (links - rippling);
        const k = share > 0 && links > rippling ? clamp(share, .01, 1) : .01;
        const less = share > 0 ? 1 : clamp((most1 * .95 - ties) / rippling, .01, 1);
        firm1 *= k;
        left1 *= less;
        linkK *= less;
        squareK *= k;
        roomK *= k;
        yield* findScale();
      }
      return { eased: left1, firmed: firm1 };
    }
    function* findScale() {
      const load = new Float32Array(count * 3), more = new Float32Array(count * 3);
      const even = new Float32Array(count * 3), slowest = new Float32Array(count * 3);
      const some = live.some((i) => feels[i] > 0);
      live.forEach((i) => {
        const k = some ? feels[i] : 1;
        load[i * 3] = way[0] * k;
        load[i * 3 + 1] = way[1] * k;
        load[i * 3 + 2] = way[2] * k;
      });
      /* The slowest swing (inverse iteration, Rayleigh's quotient). */
      const fit = function* () {
        yield settle(load, more, even);
        const swing = settle(even, more, slowest);
        scale = w2 * dot(swing, swing) / dot(even, swing);
        yield;
      };
      if (!liveCount) return;
      for (let turn = 0; turn < (hangFar ? 4 : 1); turn++) {
        if (!turn) yield* fit();
        else if (heavy) {
          live.forEach((i) => {
            const j = i * 3, far = far2(lies, j);
            for (let a = 0; a < 3; a++) more[j + a] = (stiffer(far) + endK * (1 + 2 * far) * 2 * lies[j + a] ** 2 * perMost2) / scale;
          });
          yield* fit();
        }
        if (!hangFar) break;
        live.forEach((i) => {
          const j = i * 3;
          more[j] = more[j + 1] = more[j + 2] = stiffer(far2(lies, j)) / scale;
        });
        if (turn) live.forEach((i) => { for (let a = 0; a < 3; a++) lies[i * 3 + a] *= 1 / hangScale; });
        yield settle(load, more, lies);
        let top = 0;
        live.forEach((i) => { top = max(top, solid ? Math.hypot(...lies.subarray(i * 3, i * 3 + 3)) : Math.hypot(lies[i * 3], lies[i * 3 + 1])); });
        hangScale = hangFar / top;
        numbers.forEach((k) => { lies[k] *= hangScale; });
      }
    }

    /* The step follows from the stiffest swing this grid can make: beside each other 4 (link + square), crosswise 8 link. Friction is
       never more than an eighth a step, and what grows with the way (stiffer, hands) is summed with how it will grow in the step: so no
       option, blow or hand can shake it to pieces. */
    const [stiffestTie, stiffestLink] = stiffestOf(1), stiffest = stiffestTie + stiffestLink;
    const inner = max(1, Math.ceil(STEP * sqrt(stiffest / 1.3))), step1 = STEP / inner;
    const drag = 2 * damp * w0, thickAir = drag * .8 / w2 * linkK * step1, rub = thickAir / (1 + 8 * thickAir) / step1;
    /* What is softly tied is mostly fat, and loses more of its swing: that is why the far end comes last. But not so much that it
       creeps. */
    const meanTie = live.reduce((sum, i) => sum + tie[i], 0) / max(1, liveCount);
    const loss = Float32Array.from(live, (i) => min(max(drag, 1.4 * w0), drag * min(3, meanTie / tie[i]) ** .75));
    const still = .003 * most, reach = max(w, h) / 2;
    const armX = Float32Array.from(live, (i) => (i % w - pivot[0]) * feels[i]);
    const armY = Float32Array.from(live, (i) => (floor(i / w) - pivot[1]) * feels[i]);
    const grip = new Float32Array(count), none = [0, 0, 0, 0, 0, 0];
    const armZ = Float32Array.from(live, (i) => thickness[i] * DEEP * feels[i]);
    /* What the carrier did in the last steps, for the places that hear of it later. */
    const wait = Float32Array.from(live, (i) => (late ? max(0, late[i]) / step1 : 0)), waitSteps = Int32Array.from(wait, floor);
    const memory = Math.ceil(wait.reduce((a, b) => max(a, b), 0)) + 2, heard = new Float64Array(memory * 6);
    const sinkK = sink * w2, sinkEase = .04 * most, turnMost = 10 * hz * most / reach;
    let tick = 0, quiet = memory, downX = 0, downY = 0, downZ = 0;
    let was = null, moves = none, felt = null, left = 0, rests = true, hung = drawn, hands = [], blows = [], shoves = [];
    let hauls = null, hauled = false;          // what lies on it pulls at each place, two numbers each (haul)

    const rest = () => {
      v.fill(0);
      heard.fill(0);
      quiet = memory;
      left = 0;
      rests = true;
    };
    const reset = () => {
      at.fill(0);
      p.fill(0);
      rest();
      was = felt = null;
      moves = none;
      hung = drawn;
      blows = [];
      shoves = [];
      hauled = false;
    };
    /* A soft round spot: 1 in its middle. */
    const spot = (middle, size) => {
      const list = [];
      live.forEach((i) => {
        const x = i % w - middle[0], y = floor(i / w) - middle[1], much = exp(-(x * x + y * y) / (size * size));
        if (much > .01) list.push([i, much]);
      });
      return list;
    };

    function pushBlows() {
      blows.forEach((b) => {
        const k = sin(PI * clamp((b.t + step1 / 2) / b.long)) * PI / 2 / b.long;
        b.where.forEach(([i, much]) => { for (let a = 0; a < 3; a++) force[i * 3 + a] += b.to[a] * much * k; });
        b.t += step1;
      });
      if (blows.some((b) => b.t >= b.long)) blows = blows.filter((b) => b.t < b.long);
    }
    function pushHands() {
      grip.fill(0);
      hands.forEach((hand) => {
        for (let a = 0; a < 3; a++) hand.now[a] += hand.go[a] * step1;
        hand.where.forEach(([i, much]) => {
          const k = hand.k * (much - .35), c = 2 * sqrt(hand.k) * (much - .35);
          grip[i] += (k * step1 + c) * step1;
          for (let a = 0; a < 3; a++) force[i * 3 + a] += k * (hand.now[a] * much - p[i * 3 + a]);
        });
      });
    }
    /* One small step. pullX, pullY: how much more weight pulls than when it was drawn. Gives how much it still stirs, when it is the
       last of a picture. */
    function small(pullX, pullY, spin, last, pullZ = 0, fore = 0, side = 0) {
      tugs(p, v, force, rub, true);
      if (blows.length) pushBlows();
      for (let n = 0; n < shoves.length; n++) {
        force[shoves[n][0] * 3] += shoves[n][1];
        force[shoves[n][0] * 3 + 1] += shoves[n][2];
      }
      if (hauled) {
        for (let n = 0; n < liveCount; n++) {
          const i = live[n];
          force[i * 3] += hauls[i * 2];
          force[i * 3 + 1] += hauls[i * 2 + 1];
        }
      }
      const held = hands.length > 0;
      if (held) pushHands();
      let stirs = 0;
      const out = spin * spin, told = quiet < memory, head = tick % memory, dt2 = step1 * step1;
      for (let n = 0; n < liveCount; n++) {
        const i = live[n], j = i * 3;
        if (told) {
          const steps = waitSteps[n], part = wait[n] - steps, much = feels[i];
          const m = ((head - steps + memory) % memory) * 6, l = ((head - steps - 1 + memory * 2) % memory) * 6;
          const turned = heard[m + 2] * (1 - part) + heard[l + 2] * part;
          v[j] -= (heard[m] * (1 - part) + heard[l] * part) * much - turned * armY[n];
          v[j + 1] -= (heard[m + 1] * (1 - part) + heard[l + 1] * part) * much + turned * armX[n];
          v[j + 2] -= (heard[m + 3] * (1 - part) + heard[l + 3] * part) * much;
          if (solid) {
            const nods = heard[m + 4] * (1 - part) + heard[l + 4] * part, turns = heard[m + 5] * (1 - part) + heard[l + 5] * part;
            v[j] += turns * armZ[n];
            v[j + 1] += nods * armZ[n];
            v[j + 2] -= nods * armY[n] + turns * armX[n];
          }
        }
        const below = sinkK ? max(0, p[j] * downX + p[j + 1] * downY + p[j + 2] * downZ) : 0, up = below * below / (below + sinkEase) * sinkK;
        const aside = stopK ? max(0, p[j] * meetX + p[j + 1] * meetY) : 0, back = aside * aside / (aside + sinkEase) * stopK;
        const x = p[j] + lies[j], y = p[j + 1] + lies[j + 1], z = p[j + 2] + lies[j + 2];
        const far = (x * x + y * y + z * z) * perMost2, end = endK * far * (1 + far);
        const slower = 1 / (1 + loss[n] * step1 + ((below ? sinkK : 0) + (aside ? stopK : 0)) * step1 * step1 + endK * far * (3 + 5 * far) * step1 * step1
          + (held ? grip[i] : 0));
        const wasX = v[j], wasY = v[j + 1], wasZ = v[j + 2];
        /* What turns throws it outwards, away from the line it turns about. */
        const outZ = solid ? (fore * fore + side * side) * armZ[n] + spin * (side * armY[n] - fore * armX[n]) : 0;
        if (solid) {
          const across = side * armX[n] + fore * armY[n];
          force[j] += side * across - spin * fore * armZ[n];
          force[j + 1] += fore * across + spin * side * armZ[n];
        }
        const pushX = force[j] - end * x + lieForce[j] + pullX * feels[i] + out * armX[n] - up * downX - back * meetX;
        const pushY = force[j + 1] - end * y + lieForce[j + 1] + pullY * feels[i] + out * armY[n] - up * downY - back * meetY;
        const vx = v[j] = (wasX + pushX * step1) * slower;
        const vy = v[j + 1] = (wasY + pushY * step1) * slower;
        const vz = v[j + 2] = (wasZ + (force[j + 2] - end * z + lieForce[j + 2] + pullZ * feels[i] + outZ - up * downZ) * step1) * slower;
        p[j] += vx * step1;
        p[j + 1] += vy * step1;
        p[j + 2] += vz * step1;
        if (last) {
          const faster = (vx - wasX) ** 2 + (vy - wasY) ** 2 + (vz - wasZ) ** 2;
          stirs = max(stirs, (vx * vx + vy * vy + vz * vz) / w2 + faster / (dt2 * w2 * w2));
        }
      }
      tick++;
      quiet++;
      heard.fill(0, (tick % memory) * 6, (tick % memory) * 6 + 6);
      return stirs;
    }

    /* The energy in it, for checks: it only ever falls when nothing pushes. A speed belongs half a step before its place, so half a
       step is added. */
    function energy() {
      const tug = new Float32Array(count * 3), endEnergy = (r) => endK * r * r * perMost2 * (1 / 4 + r * perMost2 / 6);
      const pullX = felt ? (felt[0] - drawn[0]) * pullK : 0, pullY = felt ? (felt[1] - drawn[1]) * pullK : 0;
      const pullZ = felt && solid ? (num(felt[2]) - deep) * pullK : 0;
      let sum = 0;
      tugs(p, p, tug, 0, true);
      live.forEach((i) => {
        const j = i * 3;
        let r = 0, r0 = 0;
        for (let a = 0; a < 3; a++) r += (p[j + a] + lies[j + a]) ** 2;
        const end = stiffer(r * perMost2);
        for (let a = 0; a < 3; a++) {
          const pull = a > 1 ? pullZ : a ? pullY : pullX;
          sum += (v[j + a] + (tug[j + a] - end * (p[j + a] + lies[j + a]) + lieForce[j + a] + pull * feels[i]) * step1 / 2) ** 2 / 2
            - tug[j + a] * p[j + a] / 2 - lieForce[j + a] * p[j + a];
          r0 += lies[j + a] ** 2;
        }
        const below = sinkK ? max(0, p[j] * downX + p[j + 1] * downY + p[j + 2] * downZ) : 0;
        const aside = stopK ? max(0, p[j] * meetX + p[j + 1] * meetY) : 0;
        const kept = (far) => far * far / 2 - sinkEase * far + sinkEase * sinkEase * Math.log(1 + far / sinkEase);
        sum += sinkK * kept(below) + stopK * kept(aside)
          + endEnergy(r) - endEnergy(r0) - (pullX * p[j] + pullY * p[j + 1] + pullZ * p[j + 2]) * feels[i];
      });
      return sum;
    }

    /* Steps of one length. Between two pictures what carries it, its weight and the hands go evenly, and what is left of a step is
       carried on: so it is the same at 30 and at 120 pictures a second. */
    const swirl = (go) => go[2] * go[2] + go[4] * go[4] + go[5] * go[5];
    function step(dt, base = none, weight = drawn) {
      const place = [0, 1, 2, 3, 4, 5].map((a) => (base[a] - base[a] === 0 ? base[a] : was ? was[a] : 0));          // what is not said stays
      const pull = [num(weight[0]), num(weight[1]), solid ? num(weight[2]) : 0];
      const asDrawn = () => abs(pull[0] - drawn[0]) + abs(pull[1] - drawn[1]) + abs(pull[2] - deep) < 1e-3;
      if (was && !(dt > 0)) return at;
      if (!was || dt > .4) {
        const long = dt > .4;
        was = place;
        moves = none;
        felt = pull;
        if (long) {
          rest();
          blows = [];
          if (asDrawn() && !hands.length) {
            p.fill(0);
            at.fill(0);
          } else rests = false;
        }
        if (!(dt > 0) || long) return at;
      }
      const time = left + dt, go = place.map((k, a) => (k - was[a]) / time);
      const jump = go.map((k, a) => k - moves[a]), slow = still * w0;
      const nothingNew = Math.hypot(jump[0], jump[1], jump[3]) + (abs(jump[2]) + abs(jump[4]) + abs(jump[5])) * reach < slow && swirl(go) * reach < still * w2
        && (abs(pull[0] - hung[0]) + abs(pull[1] - hung[1]) + abs(pull[2] - num(hung[2]))) * sag * most < still;
      if (rests && !blows.length && nothingNew) {
        was = place;
        felt = pull;
        return at;
      }
      rests = false;
      const steps = floor(time / step1 + 1e-6);
      if (steps) run(steps, time, place, pull, go, jump, asDrawn);
      else left = time;
      for (let n = 0; n < numbers.length; n++) {
        const k = numbers[n];
        at[k] = p[k] + v[k] * left;
      }
      return at;
    }
    function run(steps, time, place, pull, go, jump, asDrawn) {
      /* What carries it goes faster or slower: by its own weight it does not. Further from the turning point a turn carries it further.
         A turn that jumps from one picture to the next is no blow without end: beyond `turnMost` it counts ever less. */
      const part = step1 / time, turn = solid ? 0 : was[2] + go[2] * step1 / 2, c = cos(turn), s = sin(turn);
      const jumpX = c * jump[0] + s * jump[1], jumpY = c * jump[1] - s * jump[0];
      if (jumpX || jumpY || jump.some((k, a) => a > 1 && k)) {
        const o = (tick % memory) * 6;
        jump[2] = turnMost * Math.tanh(jump[2] / turnMost);
        heard[o] = jumpX;
        heard[o + 1] = jumpY;
        heard[o + 2] = jump[2];
        heard[o + 3] = jump[3];
        for (let a = 4; a < 6; a++) heard[o + a] = turnMost * Math.tanh(jump[a] / turnMost);
        quiet = 0;
      }
      const pullLong = max(1e-6, Math.hypot(...pull)), share = min(1, pullLong / (heavy || 1)) / pullLong;
      downX = pull[0] * share;
      downY = pull[1] * share;
      downZ = pull[2] * share;
      hands.forEach((hand) => { hand.go = hand.goal.map((k, a) => (k - hand.now[a]) / time); });
      const spin = turnMost * Math.tanh(go[2] / turnMost), pullGoX = (pull[0] - felt[0]) * part;
      const pullGoY = (pull[1] - felt[1]) * part, pullGoZ = (pull[2] - num(felt[2])) * part;
      const [fore, side] = solid ? [go[4], go[5]].map((k) => turnMost * Math.tanh(k / turnMost)) : [0, 0];
      let stirs = 0;
      for (let k = 0; k < steps; k++) {
        const pullX = (felt[0] + pullGoX * (k + .5) - drawn[0]) * pullK, pullY = (felt[1] + pullGoY * (k + .5) - drawn[1]) * pullK;
        const pullZ = solid ? (num(felt[2]) + pullGoZ * (k + .5) - deep) * pullK : 0;
        stirs = small(pullX, pullY, spin, k === steps - 1, pullZ, fore, side);
      }
      left = max(0, time - steps * step1);
      moves = go;
      was = was.map((k, a) => k + go[a] * steps * step1);
      felt = [felt[0] + pullGoX * steps, felt[1] + pullGoY * steps, num(felt[2]) + pullGoZ * steps];
      if (left < 1e-6) {
        left = 0;
        was = place;
        felt = pull;
      }
      const handsThere = () => hands.every((hand) => hand.goal.every((k, a) => abs(k - hand.now[a]) < still));
      const pullThere = abs(felt[0] - pull[0]) + abs(felt[1] - pull[1]) + abs(num(felt[2]) - pull[2]) < 1e-3;
      if (stirs < still * still && quiet >= memory && !blows.length && pullThere && handsThere()) {
        was = place;
        felt = hung = pull;
        rest();
        const lightly = shoves.every(([, x, y]) => Math.hypot(x, y) < still * w2)
          && (!hauled || hauls.every((k) => abs(k) < still * w2));
        if (asDrawn() && !hands.length && lightly && swirl(go) * reach < still * w2) {
          p.fill(0);
          shoves = [];
          hauled = false;
        }
      }
    }

    function hit({ at: middle, to = [0, 0, -1], size = lobeWide * .24, hard = 1, long = .035 }) {
      const speed = hard * most * w0 * 2.2;
      blows.push({ where: spot(middle, max(1, size)), to: to.map((k) => num(k) * speed), long: max(step1, long), t: -left });
      rests = false;
    }
    function press({ at: middle, size = lobeWide * .28 }) {
      const where = spot(middle, max(1, size)).filter((o) => o[1] > .35);
      const hand = { where, k: 12 * w2 + linkK + squareK, now: [0, 0, 0], goal: [0, 0, 0], go: none };
      hands.push(hand);
      rests = false;
      return {
        to(goal) {
          const to = [0, 1, 2].map((a) => num(goal[a]));
          if (to.some((k, a) => k !== hand.goal[a])) {
            hand.goal = to;
            rests = false;
          }
        },
        free() {
          if (hands.includes(hand)) {
            hands = hands.filter((k) => k !== hand);
            rests = false;
          }
        }
      };
    }
    /* What is worn pulls at it until the next call, everywhere: list holds two numbers for each place, as a speed gained in a second. */
    function haul(list) {
      hauls = hauls || new Float32Array(w * h * 2);
      const light = (l) => l.every((k) => abs(k) < still * w2);
      /* When next to nothing is left of it, it is let go once more, so it ends as it was drawn. */
      if (rests && list.every((k, i) => abs(k - (hauled ? hauls[i] : 0)) < still * w2) && (!hauled || light(hauls) || !light(list))) return;
      hauls.set(list);
      hauled = true;
      rests = false;
    }
    /* Something else presses on it until the next call: [place, x, y] for each place, as a speed gained in a second (contact.js). What
       presses as it did before does not wake it. */
    function shove(list) {
      const change = new Map();
      const add = (from, way) => from.forEach(([i, x, y]) => {
        const [a, b] = change.get(i) || [0, 0];
        change.set(i, [a + x * way, b + y * way]);
      });
      const next = list.filter(([i]) => mayMove[i] > .5);
      add(next, 1);
      add(shoves, -1);
      if (rests && [...change.values()].every(([x, y]) => Math.hypot(x, y) < still * w2)) return;
      shoves = next;
      rests = false;
    }
    return {
      w, h, at, inner, eased, firmed, reset, step, hit, press, haul, shove,
      get rests() { return rests; },
      get stir() { return energy(); }
    };
  }
