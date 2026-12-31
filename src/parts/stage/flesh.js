  /* ---- Springs: a soft body, for whatever is round and full ----
     Based on: linear elasticity (the Navier-Cauchy equation) on a grid, with waves that run out from a blow as in Dynamic Kelvinlets (de Goes and James,
     SIGGRAPH 2018), a tie to what carries it (a Winkler foundation), and semi-implicit Euler in small fixed steps. Own code.
     One spring moves a part as one lump. Here every place of it has its own weight and hangs on its neighbours, so a blow starts where it lands and runs
     through the rest, what is pressed in comes out around it, and what is far from the bone comes last. It knows no pictures, no body and no up or down:

       const b = fleshOf({ w, h, free, hold, thick, hz: 2, damp: .2, ripple: .5, firm: 1, most: 6 });
       b.step(dt, [x, y, angle], [gx, gy]);      // where what carries it is now, and which way weight pulls it, seen from the part
       b.hit({ at, to: [1, 0, -.6], size, hard });      // a slap, a poke, a drop of water
       const p = b.press({ at, size }); p.to([x, y, z]); p.free();      // a hand that stays: pushes, pulls, lets go

     Lengths in cells of its grid. free: 0 where it is held fast, 1 where it may move. hold: how firmly each place is tied to what is behind it, 1 as usual:
     the same all over for what faces us, more towards one side for what hangs from there. thick: how thick it is there; thin places stay flat. weighs: how
     much of its own weight a place feels, 0 for a background that only goes along. joined: how well a place hands on to its neighbours, low in a fold
     between two halves, so that each half swings by itself and still knocks on the other.
     hz: how often it swings in a second, measured on this very shape and not guessed. ripple: how much of its stiffness lies between neighbours: 0 a lump
     of jelly on many springs, 1 a drum. firm: how hard it is to press together. most: beyond this it gets stiffer and stiffer.
     b.at: x, y, z of every place, z towards us. After hit or step the same calls give the same numbers, always. */
  function fleshOf({ w, h, free, hold, thick, weighs, joined, hz = 2, damp = .2, ripple = .5, firm = 1, most = 6, sag = .5, pivot = [w / 2, h / 2] }) {
    const n = w * h, all = (list, v) => list || new Float32Array(n).fill(v), may = all(free, 1), tie = all(hold, 1), deep = all(thick, max(w, h) * .3), feels = all(weighs, 1), joins = all(joined, 1);
    const at = new Float32Array(n * 3), v = new Float32Array(n * 3), f = new Float32Array(n * 3), live = [], links = [], cells = [];
    for (let i = 0; i < n; i++) if (may[i] > .5) live.push(i);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; [[x < w - 1, i + 1], [y < h - 1, i + w]].forEach(([in1, j]) => { if (in1 && (may[i] > .5 || may[j] > .5)) links.push([i, j, min(joins[i], joins[j])]); });
      if (x < w - 1 && y < h - 1) { const q = [i, i + 1, i + w, i + w + 1]; if (q.some((k) => may[k] > .5)) cells.push([...q, q.reduce((s, k) => min(s, joins[k]), 1), 1 / max(1, q.reduce((s, k) => s + deep[k], 0) / 4)]); }
    }
    let K = 1, C = 0, B = 0;           // the tie, between neighbours, against being pressed together
    /* What pulls every place back, for places `p`. The same sums forwards and backwards, so nothing is won or lost but by damping. */
    function pulls(p, out, tied) {
      out.fill(0);
      if (tied) live.forEach((i) => { const j = i * 3, k = K * tie[i]; out[j] -= k * p[j]; out[j + 1] -= k * p[j + 1]; out[j + 2] -= k * 1.6 * p[j + 2]; });
      for (let q = 0; q < links.length; q++) { const l = links[q], i = l[0] * 3, j = l[1] * 3, c = C * l[2]; for (let a = 0; a < 3; a++) { const d = (p[j + a] - p[i + a]) * c; out[i + a] += d; out[j + a] -= d; } }
      for (let q = 0; q < cells.length; q++) {
        const c = cells[q], a = c[0] * 3, b = c[1] * 3, d = c[2] * 3, e = c[3] * 3, t = c[5] / 4;
        const swell = (p[b] + p[e] - p[a] - p[d] + p[d + 1] + p[e + 1] - p[a + 1] - p[b + 1]) / 2 + (p[a + 2] + p[b + 2] + p[d + 2] + p[e + 2]) * t, s = B * c[4] * swell, m = s / 2, z = s * t;
        out[a] += m; out[a + 1] += m; out[b] -= m; out[b + 1] += m; out[d] += m; out[d + 1] -= m; out[e] -= m; out[e + 1] -= m; out[a + 2] -= z; out[b + 2] -= z; out[d + 2] -= z; out[e + 2] -= z;
      }
      for (let i = 0; i < n; i++) if (may[i] <= .5) out[i * 3] = out[i * 3 + 1] = out[i * 3 + 2] = 0;
    }
    /* How it lies under an even pull (conjugate gradients), and from that how fast it swings: then everything is scaled so that hz is true. */
    function settle(load) {
      const x = new Float32Array(n * 3), r = load.slice(), d = r.slice(), q = new Float32Array(n * 3), dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }; let rr = dot(r, r); const enough = rr * 1e-8;
      for (let k = 0; k < 400 && rr > enough; k++) { pulls(d, q, true); const g = -rr / dot(d, q); for (let i = 0; i < x.length; i++) { x[i] += g * d[i]; r[i] += g * q[i]; } const now = dot(r, r), b = now / rr; rr = now; for (let i = 0; i < d.length; i++) d[i] = r[i] + b * d[i]; }
      return x;
    }
    const wide = Math.sqrt(max(1, live.filter((i) => feels[i] > .5).length)), spread = clamp(ripple, 0, .98); C = spread / (1 - spread) * wide * wide / 40; B = C * 2 * max(0, firm);
    const load = new Float32Array(n * 3); live.forEach((i) => { load[i * 3 + 1] = feels[i]; }); const lies = settle(load);
    let top = 0, up = 0, down = 0; live.forEach((i) => { const y = lies[i * 3 + 1], x = lies[i * 3], z = lies[i * 3 + 2]; up += feels[i] * y; down += x * x + y * y + z * z; top = max(top, Math.hypot(x, y)); });
    const w0 = 2 * PI * hz, scale = live.length ? w0 * w0 / (up / max(1e-9, down)) : 1; K *= scale; C *= scale; B *= scale;
    const G = live.length ? sag * most / (top / scale) : 0;          // the pull that makes it hang by the share `sag` of its most
    const stiff = max(0, ...live.map((i) => tie[i])) * K * 3 + 8 * C + 8 * B, inner = max(2, Math.ceil(Math.sqrt(stiff) / 1.5 * STEP)), dt1 = STEP / inner, drag = 2 * damp * w0, thickAir = C ? drag * .35 / w0 / w0 * scale * wide * wide / 40 : 0;
    let was = null, moves = [0, 0, 0], left = 0, rests = true, hung = [0, 0], hands = [], blows = [];
    const reset = () => { at.fill(0); v.fill(0); was = null; moves = [0, 0, 0]; left = 0; rests = true; hung = [0, 0]; blows = []; };
    /* A soft round spot: 1 in its middle. */
    const spot = (p, size) => { const list = []; live.forEach((i) => { const x = i % w - p[0], y = floor(i / w) - p[1], g = exp(-(x * x + y * y) / (size * size)); if (g > .01) list.push([i, g]); }); return list; };
    function small(pull, going) {
      pulls(at, f, true);
      for (let q = 0; q < links.length; q++) { const l = links[q], i = l[0] * 3, j = l[1] * 3, c = thickAir * l[2]; for (let a = 0; a < 3; a++) { const d = (v[j + a] - v[i + a]) * c; f[i + a] += d; f[j + a] -= d; } }
      blows.forEach((b) => { const k = sin(PI * clamp((b.t + dt1 / 2) / b.long)) * PI / 2 / b.long; b.where.forEach(([i, g]) => { for (let a = 0; a < 3; a++) f[i * 3 + a] += b.to[a] * g * k; }); b.t += dt1; }); if (blows.length) blows = blows.filter((b) => b.t < b.long);
      hands.forEach((p) => p.where.forEach(([i, g]) => { const k = stiff * .12 * g; for (let a = 0; a < 3; a++) f[i * 3 + a] += k * (p.goal[a] * g - at[i * 3 + a]) - 2 * Math.sqrt(k) * .5 * v[i * 3 + a]; }));
      for (let q = 0; q < live.length; q++) {
        const i = live[q], j = i * 3, x = at[j], y = at[j + 1], z = at[j + 2], far = (x * x + y * y + z * z) / (most * most), more = K * far / (1 + far * .04);
        f[j] += pull[0] * feels[i] - more * x; f[j + 1] += pull[1] * feels[i] - more * y; f[j + 2] -= more * z;
        for (let a = 0; a < 3; a++) { v[j + a] = (v[j + a] + f[j + a] * dt1) / (1 + drag * dt1); at[j + a] += v[j + a] * dt1; }
      }
      return going;
    }
    return {
      w, h, at, get rests() { return rests; }, get inner() { return inner; }, reset,
      /* The energy in it, for checks: it only ever falls when nothing pushes. */
      get stir() { let e = 0; pulls(at, f, true); for (let i = 0; i < v.length; i++) e += v[i] * v[i] / 2 - f[i] * at[i] / 2; return e; },
      hit({ at: p, to = [0, 0, -1], size = wide * .22, hard = 1, long = .035 }) { const much = hard * most * w0 * 2.2; blows.push({ where: spot(p, max(1, size)), to: to.map((k) => num(k) * much), long: max(dt1, long), t: 0 }); rests = false; },
      press({ at: p, size = wide * .25 }) { const hand = { where: spot(p, max(1, size)), goal: [0, 0, 0] }; hands.push(hand); rests = false; return { to(g) { hand.goal = [0, 1, 2].map((a) => num(g[a])); rests = false; }, free() { hands = hands.filter((k) => k !== hand); rests = false; } }; },
      step(dt, base = [0, 0, 0], weight = [0, 0]) {
        const b = base.map((k) => num(k)); if (!was || !(dt > 0) || dt > .4) { was = b; moves = [0, 0, 0]; if (dt > .4) { at.fill(0); v.fill(0); blows = []; } if (!(dt > 0)) return at; }
        const go = b.map((k, a) => (k - was[a]) / dt), jump = go.map((k, a) => k - moves[a]), pull = [num(weight[0]) * G, num(weight[1]) * G];
        if (rests && !blows.length && !hands.length && jump.every((k) => abs(k) < 1e-4) && abs(pull[0] - hung[0]) + abs(pull[1] - hung[1]) < 1e-6 * G + 1e-9) { was = b; return at; }
        /* What carries it goes faster or slower: by its own weight it does not. Further from the turning point a turn carries it further. */
        if (jump.some((k) => k)) live.forEach((i) => { const x = i % w - pivot[0], y = floor(i / w) - pivot[1], j = i * 3; v[j] -= (jump[0] - jump[2] * y) * feels[i]; v[j + 1] -= (jump[1] + jump[2] * x) * feels[i]; });
        was = b; moves = go; hung = pull; left += dt; while (left >= dt1 - 1e-9) { small(pull); left -= dt1; }
        let fast = 0, off = 0; for (let i = 0; i < v.length; i++) { fast = max(fast, abs(v[i])); off = max(off, abs(at[i])); }
        rests = fast < most * .004 && !blows.length && !hands.length && go.every((k) => abs(k) < 1e-4); if (rests) { v.fill(0); if (off < most * .004 && !pull[0] && !pull[1]) at.fill(0); }
        return at;
      }
    };
  }
