  /* ---- Springs: a soft body, for whatever is round and full ----
     Based on: linear elasticity (the Navier-Cauchy equation) on a grid, with waves that run out from a blow as in Dynamic Kelvinlets (de Goes and James,
     SIGGRAPH 2018), a tie to what carries it (a Winkler foundation), soft tissue that gets stiffer the more it is stretched and is already stretched by its
     own weight (Y. C. Fung, Biomechanics), inner friction that grows with the change of shape (Kelvin and Voigt), frames that turn and speed up (d'Alembert),
     and semi-implicit Euler in small fixed steps, with implicit sums for what could grow without end (Baraff and Witkin, SIGGRAPH 1998). Own code.
     One spring moves a part as one lump. Here every place of it has its own weight and hangs on its neighbours, so a blow starts where it lands and runs
     through the rest, what is pressed in comes out around it, and what is far from the bone comes last. It knows no pictures, no body and no up or down:

       const b = fleshOf({ w, h, free, hold, thick, hz: 2, damp: .2, ripple: .45, firm: 1, most: 6, drawn: [0, 1] });
       b.step(dt, [x, y, angle], [gx, gy]);      // where what carries it is now, and which way weight pulls it, seen from the part
       b.hit({ at, to: [1, 0, -.6], size, hard });      // a slap, a poke, a drop of water
       const p = b.press({ at, size }); p.to([x, y, z]); p.free();      // a hand that stays: pushes, pulls, lets go

     Lengths in cells of its grid. free: 0 where it is held fast, 1 where it may move. hold: how firmly each place is tied to what is behind it, 1 as usual:
     the same all over for what faces us, more towards one side for what hangs from there. thick: how thick it is there; thin places stay flat. weighs: how
     much of its own weight a place feels, 0 for a background that only goes along. joined: how well a place hands on to its neighbours, low in a fold
     between two halves, so that each half swings by itself and still knocks on the other; apart: how unlike the two halves are, 0 for twins in step.
     x, y of what carries it: where the pivot is, in the picture; angle in radians, from x towards y. The grid turns with it.
     hz: how often it swings in a second, measured on this very shape and not guessed. ripple: how much of its stiffness lies between neighbours: 0 a lump
     of jelly on many springs, 1 a drum. firm: how hard it is to press together. most: beyond this it gets stiffer and stiffer. sag: the share of its most
     that a weight of 1 makes it hang. drawn: the weight it was drawn under. Under that same weight it stands as drawn, at nothing but noughts, and as it
     hangs already it turns slowly at the top and quickly at the bottom. Left out, it was drawn without weight, and any weight makes it sag.
     late: how many seconds after the rest each place feels what its carrier does: a jerk runs through it from where it hangs. sink: how much stiffer it is
     against going down than up, seen from its weight: 3 four times as much. Soft tissue is measured so (Cai and others, 2018): it flies up softly, turns there
     slowly, and is caught sharply below. open: its border is free and not held.
     b.at: x, y, z of every place, z towards us. After hit or step the same calls give the same numbers, always. */
  function fleshOf({ w, h, free, hold, thick, weighs, joined, hz = 2, damp = .2, ripple = .45, firm = 1, most = 6, sag = .5, drawn = [0, 0], apart = .16, late, sink = 0, open = false, pivot = [w / 2, h / 2] }) {
    const n = w * h, all = (list, v) => list || new Float32Array(n).fill(v), may = all(free, 1), deep = all(thick, max(w, h) * .3), feels = all(weighs, 1), joins = all(joined, 1), tie = Float32Array.from(all(hold, 1));
    const live = Int32Array.from({ length: n }, (_, i) => i).filter((i) => may[i] > .5), many = live.length, at = new Float32Array(n * 3), p = new Float32Array(n * 3), v = new Float32Array(n * 3), f = new Float32Array(n * 3), lies = new Float32Array(n * 3), base0 = new Float32Array(n * 3);
    /* The halves: what hangs together without a fold and has weight of its own. They are never twins: every other one, by size, is a little firmer. */
    const seen = new Uint8Array(n), half = new Int8Array(n), lobes = [], whole = (i) => may[i] > .5 && joins[i] >= .5 && feels[i] > .5;
    live.forEach((s) => { if (seen[s] || !whole(s)) return; const todo = [s], lobe = []; seen[s] = 1; lobes.push(lobe); while (todo.length) { const i = todo.pop(), x = i % w; lobe.push(i); [x && i - 1, x < w - 1 && i + 1, i >= w && i - w, i < n - w && i + w].forEach((j) => { if (j !== false && !seen[j] && whole(j)) { seen[j] = 1; todo.push(j); } }); } });
    lobes.sort((a, b) => b.length - a.length || a[0] - b[0]).forEach((lobe, q) => lobe.forEach((i) => { half[i] = q % 2 ? -1 : 1; }));
    const own1 = (i) => (lobes.length > 1 ? 1 + half[i] * apart / 2 : 1); live.forEach((i) => { tie[i] = max(.01, tie[i]) * own1(i); });
    /* Neighbours: the two places and how well they are joined; those of a fold last, with the way they face. Then squares of four, for what is pressed together. */
    const near = [], fold = [], square = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; [[x < w - 1, i + 1], [y < h - 1, i + w]].forEach(([in1, j], a) => { if (in1 && (open ? may[i] > .5 && may[j] > .5 : may[i] > .5 || may[j] > .5)) { const c = min(joins[i], joins[j]); (c < .5 ? fold : near).push([i * 3, j * 3, c < .5 ? c * c : c * own1(may[i] > .5 ? i : j), a]); } });
      if (x < w - 1 && y < h - 1) { const q = [i, i + 1, i + w, i + w + 1]; if (open ? q.every((k) => may[k] > .5) : q.some((k) => may[k] > .5)) square.push([i * 3, min(...q.map((k) => joins[k])), .25 / max(1, q.reduce((s, k) => s + deep[k], 0) / 4)]); }
    }
    const links = near.concat(fold), plain = near.length, LI = Int32Array.from(links, (l) => l[0]), LJ = Int32Array.from(links, (l) => l[1]), LC = Float32Array.from(links, (l) => l[2]), LA = Int8Array.from(links, (l) => l[3]), QI = Int32Array.from(square, (q) => q[0]), QC = Float32Array.from(square, (q) => q[1]), QT = Float32Array.from(square, (q) => q[2]);
    /* What is in a half stays in it: which way each place of its surface must go to make room, and how much room that is. */
    const rooms = lobes.map((lobe) => { const way = new Float32Array(lobe.length * 3); let all = 0; lobe.forEach((i, q) => { const x = i % w; way[q * 3] = x && x < w - 1 ? (deep[i - 1] - deep[i + 1]) / 2 : 0; way[q * 3 + 1] = i >= w && i < n - w ? (deep[i - w] - deep[i + w]) / 2 : 0; way[q * 3 + 2] = 1; for (let a = 0; a < 3; a++) all += way[q * 3 + a] ** 2; }); return { at: Int32Array.from(lobe, (i) => i * 3), way, all }; });
    let K = 1, C = 0, B = 0, P = 0;           // the tie, between neighbours, against being pressed together, against losing what is in it
    /* What pulls every place back, for places `p`, and the friction `rub` between neighbours at speeds `u`. What one place gives the next one gets, so
       nothing is won or lost but by friction. In a fold two halves part easily and meet hard; `shut` is false where only the parting counts. */
    function tugs(p, u, out, rub, shut) {
      out.fill(0);
      for (let q = 0; q < many; q++) { const j = live[q] * 3, k = K * tie[live[q]]; out[j] = -k * p[j]; out[j + 1] = -k * p[j + 1]; out[j + 2] = -k * 1.6 * p[j + 2]; }
      for (let q = 0; q < LI.length; q++) {
        const i = LI[q], j = LJ[q], c = C * LC[q], r = rub * LC[q]; let x = (p[j] - p[i]) * c + (u[j] - u[i]) * r, y = (p[j + 1] - p[i + 1]) * c + (u[j + 1] - u[i + 1]) * r; const z = (p[j + 2] - p[i + 2]) * c + (u[j + 2] - u[i + 2]) * r;
        if (q >= plain && shut) { const a = LA[q], d = p[j + a] - p[i + a]; if (d < 0) { const s = d * C + min(0, u[j + a] - u[i + a]) * rub; if (a) y = s; else x = s; } }
        out[i] += x; out[i + 1] += y; out[i + 2] += z; out[j] -= x; out[j + 1] -= y; out[j + 2] -= z;
      }
      const row = w * 3;
      if (B) for (let q = 0; q < QI.length; q++) {
        const a = QI[q], b = a + 3, d = a + row, e = d + 3, t = QT[q], swell = (p[b] + p[e] - p[a] - p[d] + p[d + 1] + p[e + 1] - p[a + 1] - p[b + 1]) / 2 + (p[a + 2] + p[b + 2] + p[d + 2] + p[e + 2]) * t, m = B * QC[q] * swell / 2, z = m * 2 * t;
        out[a] += m; out[a + 1] += m; out[b] -= m; out[b + 1] += m; out[d] += m; out[d + 1] -= m; out[e] -= m; out[e + 1] -= m; out[a + 2] -= z; out[b + 2] -= z; out[d + 2] -= z; out[e + 2] -= z;
      }
      if (P) for (let k = 0; k < rooms.length; k++) {
        const o = rooms[k], g = o.way, l = o.at; let s = 0; for (let q = 0, r = 0; q < l.length; q++, r += 3) { const j = l[q]; s += p[j] * g[r] + p[j + 1] * g[r + 1] + p[j + 2] * g[r + 2]; }
        s *= P / o.all; for (let q = 0, r = 0; q < l.length; q++, r += 3) { const j = l[q]; out[j] -= s * g[r]; out[j + 1] -= s * g[r + 1]; out[j + 2] -= s * g[r + 2]; }
      }
    }
    /* How it lies under a pull (conjugate gradients), with `more` stiffness of its own at each place; it starts from what x holds. */
    const own = new Int32Array(many * 3); live.forEach((i, q) => { for (let a = 0; a < 3; a++) own[q * 3 + a] = i * 3 + a; });
    const dot = (a, b) => { let s = 0; for (let q = 0; q < own.length; q++) s += a[own[q]] * b[own[q]]; return s; };
    function settle(load, more, x) {
      const r = new Float32Array(n * 3), d = new Float32Array(n * 3), g = new Float32Array(n * 3), m = own.length, tug = (a) => { tugs(a, a, g, 0, false); for (let q = 0; q < m; q++) { const k = own[q]; g[k] -= more[k] * a[k]; } };
      tug(x); own.forEach((k) => { d[k] = r[k] = load[k] + g[k]; }); let rr = dot(r, r); const enough = dot(load, load) * 1e-6;
      for (let k = 0; k < 400 && rr > enough; k++) { tug(d); const s = -rr / dot(d, g); for (let q = 0; q < m; q++) { const k = own[q]; x[k] += s * d[k]; r[k] += s * g[k]; } const now = dot(r, r), b = now / rr; rr = now; for (let q = 0; q < m; q++) { const k = own[q]; d[k] = r[k] + b * d[k]; } }
      return x;
    }
    /* Everything is scaled so that hz is true for small swings about the way it was drawn, and so that a weight of 1 makes it hang by its sag. */
    const wide = sqrt(max(1, live.filter((i) => feels[i] > .5).length)), one = lobes.length ? sqrt(lobes[0].length) : wide, spread = clamp(ripple, 0, .98); C = spread / (1 - spread) * wide * wide / 40; B = C * 3 * max(0, firm); P = (1 + 18 * C / wide / wide) * 100 * max(0, firm);
    const w0 = PI * hz * (1 + 1 / sqrt(1 + sink)), w2 = w0 * w0, heavy = Math.hypot(drawn[0], drawn[1]), way = heavy ? [drawn[0] / heavy, drawn[1] / heavy] : [0, 1], load = new Float32Array(n * 3), more = new Float32Array(n * 3), even = new Float32Array(n * 3), slow1 = new Float32Array(n * 3), far1 = sag * most * (heavy || 1); let scale = 1, G = 0;
    const most2 = 1 / (most * most), much = .6 * w2, stiffer = (far) => much * far * (1 + far);          // beyond its most: the stiffness that comes on top, by how far it is, squared
    const some = live.some((i) => feels[i] > 0); live.forEach((i) => { const k = some ? feels[i] : 1; load[i * 3] = way[0] * k; load[i * 3 + 1] = way[1] * k; });
    if (many) for (let turn = 0; turn < (far1 ? 4 : 1); turn++) {
      const fit = () => { settle(load, more, even); const s = settle(even, more, slow1); scale = w2 * dot(s, s) / dot(even, s); };          // the slowest swing (inverse iteration, Rayleigh's quotient)
      if (!turn) fit(); else if (heavy) { live.forEach((i) => { const j = i * 3, far = (lies[j] ** 2 + lies[j + 1] ** 2 + lies[j + 2] ** 2) * most2; for (let a = 0; a < 3; a++) more[j + a] = (stiffer(far) + much * (1 + 2 * far) * 2 * lies[j + a] ** 2 * most2) / scale; }); fit(); }
      if (!far1) break;
      live.forEach((i) => { const j = i * 3; more[j] = more[j + 1] = more[j + 2] = stiffer((lies[j] ** 2 + lies[j + 1] ** 2 + lies[j + 2] ** 2) * most2) / scale; });
      if (turn) live.forEach((i) => { for (let a = 0; a < 3; a++) lies[i * 3 + a] *= 1 / G; }); settle(load, more, lies); let top = 0; live.forEach((i) => { top = max(top, Math.hypot(lies[i * 3], lies[i * 3 + 1])); }); G = far1 / top; own.forEach((k) => { lies[k] *= G; });
    }
    K *= scale; C *= scale; B *= scale; P *= scale; const pull1 = G * scale / (heavy || 1), hangs = heavy && far1; if (!hangs) lies.fill(0);
    live.forEach((i) => { const j = i * 3, s = stiffer((lies[j] ** 2 + lies[j + 1] ** 2 + lies[j + 2] ** 2) * most2); for (let a = 0; a < 3; a++) base0[j + a] = s * lies[j + a]; });
    /* The step follows from the stiffest swing this grid can make: beside each other 4 (C + B), crosswise 8 C. Friction is never more than an eighth a step,
       and what grows with the way (stiffer, hands) is summed with how it will grow in the step: so no option, blow or hand can shake it to pieces. */
    const stiff = live.reduce((s, i) => max(s, tie[i]), 0) * K * 1.6 + sink * w2 + max(8 * C, 4 * (C + B)) * (1 + apart / 2) + P, inner = max(1, Math.ceil(STEP * sqrt(stiff / 1.3))), dt1 = STEP / inner, drag = 2 * damp * w0, thickAir = drag * .8 / w2 * C * dt1, rub = thickAir / (1 + 8 * thickAir) / dt1;
    /* What is softly tied is mostly fat, and loses more of its swing: that is why the far end comes last. But not so much that it creeps. */
    const meant = live.reduce((s, i) => s + tie[i], 0) / max(1, many), loss = Float32Array.from(live, (i) => min(max(drag, 1.4 * w0), drag * min(3, meant / tie[i]) ** .75));
    const still = .003 * most, reach = max(w, h) / 2, RX = Float32Array.from(live, (i) => (i % w - pivot[0]) * feels[i]), RY = Float32Array.from(live, (i) => (floor(i / w) - pivot[1]) * feels[i]), grip = new Float32Array(n), none = [0, 0, 0];
    /* What the carrier did in the last steps, for the places that hear of it later. */
    const wait = Float32Array.from(live, (i) => (late ? max(0, late[i]) / dt1 : 0)), LW = Int32Array.from(wait, floor), old = Math.ceil(wait.reduce((a, b) => max(a, b), 0)) + 2, heard = new Float64Array(old * 3), soft1 = sink * w2, eased = .04 * most, turns = 10 * hz * most / reach; let tick = 0, quiet = old, dx = 0, dy = 0;
    let was = null, moves = none, felt = null, left = 0, rests = true, hung = drawn, hands = [], blows = [];
    const rest = () => { v.fill(0); heard.fill(0); quiet = old; left = 0; rests = true; }, reset = () => { at.fill(0); p.fill(0); rest(); was = felt = null; moves = none; hung = drawn; blows = []; };
    /* A soft round spot: 1 in its middle. */
    const spot = (c, size) => { const list = []; live.forEach((i) => { const x = i % w - c[0], y = floor(i / w) - c[1], g = exp(-(x * x + y * y) / (size * size)); if (g > .01) list.push([i, g]); }); return list; };
    function small(px, py, spin, last) {
      tugs(p, v, f, rub, true);
      if (blows.length) { blows.forEach((b) => { const k = sin(PI * clamp((b.t + dt1 / 2) / b.long)) * PI / 2 / b.long; b.where.forEach(([i, g]) => { for (let a = 0; a < 3; a++) f[i * 3 + a] += b.to[a] * g * k; }); b.t += dt1; }); if (blows.some((b) => b.t >= b.long)) blows = blows.filter((b) => b.t < b.long); }
      const held = hands.length > 0; if (held) { grip.fill(0); hands.forEach((o) => { for (let a = 0; a < 3; a++) o.now[a] += o.go[a] * dt1; o.where.forEach(([i, g]) => { const k = o.k * (g - .35), c = 2 * sqrt(o.k) * (g - .35); grip[i] += (k * dt1 + c) * dt1; for (let a = 0; a < 3; a++) f[i * 3 + a] += k * (o.now[a] * g - p[i * 3 + a]); }); }); }
      let stirs = 0; const out = spin * spin, told = quiet < old, h0 = tick % old;
      for (let q = 0; q < many; q++) {
        const i = live[q], j = i * 3; if (told) { const o = LW[q], r = wait[q] - o, m = ((h0 - o + old) % old) * 3, l = ((h0 - o - 1 + old * 2) % old) * 3, k = feels[i], jr = heard[m + 2] * (1 - r) + heard[l + 2] * r; v[j] -= (heard[m] * (1 - r) + heard[l] * r) * k - jr * RY[q]; v[j + 1] -= (heard[m + 1] * (1 - r) + heard[l + 1] * r) * k + jr * RX[q]; }
        const below = soft1 ? max(0, p[j] * dx + p[j + 1] * dy) : 0, up = below * below / (below + eased) * soft1, x = p[j] + lies[j], y = p[j + 1] + lies[j + 1], z = p[j + 2] + lies[j + 2], far = (x * x + y * y + z * z) * most2, s = much * far * (1 + far), d = 1 / (1 + loss[q] * dt1 + (below ? soft1 * dt1 * dt1 : 0) + much * far * (3 + 5 * far) * dt1 * dt1 + (held ? grip[i] : 0)), a = v[j], b = v[j + 1], c = v[j + 2];
        const vx = v[j] = (a + (f[j] - s * x + base0[j] + px * feels[i] + out * RX[q] - up * dx) * dt1) * d, vy = v[j + 1] = (b + (f[j + 1] - s * y + base0[j + 1] + py * feels[i] + out * RY[q] - up * dy) * dt1) * d, vz = v[j + 2] = (c + (f[j + 2] - s * z + base0[j + 2]) * dt1) * d;
        p[j] += vx * dt1; p[j + 1] += vy * dt1; p[j + 2] += vz * dt1;
        if (last) stirs = max(stirs, (vx * vx + vy * vy + vz * vz) / w2 + ((vx - a) ** 2 + (vy - b) ** 2 + (vz - c) ** 2) / (dt1 * dt1 * w2 * w2));
      }
      tick++; quiet++; const n1 = (tick % old) * 3; heard[n1] = heard[n1 + 1] = heard[n1 + 2] = 0; return stirs;
    }
    return {
      w, h, at, get rests() { return rests; }, get inner() { return inner; }, reset,
      /* The energy in it, for checks: it only ever falls when nothing pushes. A speed belongs half a step before its place, so half a step is added. */
      get stir() {
        let e = 0; const g = new Float32Array(n * 3), held = (r) => much * r * r * most2 * (1 / 4 + r * most2 / 6), gx = felt ? (felt[0] - drawn[0]) * pull1 : 0, gy = felt ? (felt[1] - drawn[1]) * pull1 : 0; tugs(p, p, g, 0, true);
        live.forEach((i) => { const j = i * 3; let r = 0, r0 = 0; for (let a = 0; a < 3; a++) r += (p[j + a] + lies[j + a]) ** 2; const s = stiffer(r * most2); for (let a = 0; a < 3; a++) { e += (v[j + a] + (g[j + a] - s * (p[j + a] + lies[j + a]) + base0[j + a] + (a > 1 ? 0 : a ? gy : gx) * feels[i]) * dt1 / 2) ** 2 / 2 - g[j + a] * p[j + a] / 2 - base0[j + a] * p[j + a]; r0 += lies[j + a] ** 2; } const b = soft1 ? max(0, p[j] * dx + p[j + 1] * dy) : 0; e += soft1 * (b * b / 2 - eased * b + eased * eased * Math.log(1 + b / eased)) + held(r) - held(r0) - (gx * p[j] + gy * p[j + 1]) * feels[i]; });
        return e;
      },
      hit({ at: c, to = [0, 0, -1], size = one * .24, hard = 1, long = .035 }) { const speed = hard * most * w0 * 2.2; blows.push({ where: spot(c, max(1, size)), to: to.map((k) => num(k) * speed), long: max(dt1, long), t: -left }); rests = false; },
      press({ at: c, size = one * .28 }) {
        const hand = { where: spot(c, max(1, size)).filter((o) => o[1] > .35), k: 12 * w2 + C + B, now: [0, 0, 0], goal: [0, 0, 0], go: none }; hands.push(hand); rests = false;
        return { to(g) { const to = [0, 1, 2].map((a) => num(g[a])); if (to.some((k, a) => k !== hand.goal[a])) { hand.goal = to; rests = false; } }, free() { if (hands.includes(hand)) { hands = hands.filter((k) => k !== hand); rests = false; } } };
      },
      /* Steps of one length. Between two pictures what carries it, its weight and the hands go evenly, and what is left of a step is carried on: so it is
         the same at 30 and at 120 pictures a second. */
      step(dt, base = none, weight = drawn) {
        const b = [0, 1, 2].map((a) => (base[a] - base[a] === 0 ? base[a] : was ? was[a] : 0)), g = [num(weight[0]), num(weight[1])], plainly = () => abs(g[0] - drawn[0]) + abs(g[1] - drawn[1]) < 1e-3;
        if (was && !(dt > 0)) return at;
        if (!was || dt > .4) { const long = dt > .4; was = b; moves = none; felt = g; if (long) { rest(); blows = []; if (plainly() && !hands.length) { p.fill(0); at.fill(0); } else rests = false; } if (!(dt > 0) || long) return at; }
        const time = left + dt, go = b.map((k, a) => (k - was[a]) / time), jump = go.map((k, a) => k - moves[a]), slow = still * w0;
        if (rests && !blows.length && Math.hypot(jump[0], jump[1]) + abs(jump[2]) * reach < slow && go[2] * go[2] * reach < still * w2 && (abs(g[0] - hung[0]) + abs(g[1] - hung[1])) * sag * most < still) { was = b; felt = g; return at; }
        rests = false; const steps = floor(time / dt1 + 1e-6), part = dt1 / time;
        if (steps) {
          /* A turn that jumps from one picture to the next is no blow without end: beyond `turns` it counts ever less. What carries it goes faster or slower: by its own weight it does not. Further from the turning point a turn carries it further. */
          const turn = was[2] + go[2] * dt1 / 2, c = cos(turn), s = sin(turn), jx = c * jump[0] + s * jump[1], jy = c * jump[1] - s * jump[0];
          if (jx || jy || jump[2]) { const o = (tick % old) * 3; jump[2] = turns * Math.tanh(jump[2] / turns); heard[o] = jx; heard[o + 1] = jy; heard[o + 2] = jump[2]; quiet = 0; }
          const g1 = max(1e-6, Math.hypot(g[0], g[1])), g2 = min(1, g1 / (heavy || 1)) / g1; dx = g[0] * g2; dy = g[1] * g2;
          hands.forEach((o) => { o.go = o.goal.map((k, a) => (k - o.now[a]) / time); });
          let stirs = 0; const spin1 = turns * Math.tanh(go[2] / turns), gx = (g[0] - felt[0]) * part, gy = (g[1] - felt[1]) * part;
          for (let k = 0; k < steps; k++) stirs = small((felt[0] + gx * (k + .5) - drawn[0]) * pull1, (felt[1] + gy * (k + .5) - drawn[1]) * pull1, spin1, k === steps - 1);
          left = max(0, time - steps * dt1); moves = go; was = was.map((k, a) => k + go[a] * steps * dt1); felt = [felt[0] + gx * steps, felt[1] + gy * steps]; if (left < 1e-6) { left = 0; was = b; felt = g; }
          if (stirs < still * still && quiet >= old && !blows.length && abs(felt[0] - g[0]) + abs(felt[1] - g[1]) < 1e-3 && hands.every((o) => o.goal.every((k, a) => abs(k - o.now[a]) < still))) { was = b; felt = hung = g; rest(); if (plainly() && !hands.length && go[2] * go[2] * reach < still * w2) p.fill(0); }
        } else left = time;
        for (let q = 0; q < own.length; q++) { const k = own[q]; at[k] = p[k] + v[k] * left; }
        return at;
      }
    };
  }
