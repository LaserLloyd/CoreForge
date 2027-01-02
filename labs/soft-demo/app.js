(function () {
  'use strict';
  const $ = (id) => document.getElementById(id), { RX, RY, RZ, mul, I } = Rig.turns, block = (() => { const q = Rig(), f = Rig({ full: 1e-9 }), its = new Map(q.who.map((v, i) => [v, i])); q.places.tri = []; for (let t = 0; t < q.tri.length; t += 3) { const l = [0, 1, 2].map((k) => its.get(q.tri[t + k])); if (l.every((v) => v !== undefined)) q.places.tri.push(...l); } const flat = Rig.volume(f.pos, f.tri); return Object.assign(q, { kept: (P) => (Rig.volume(P, q.tri) - flat) / (Rig.volume(q.pos, q.tri) - flat) - 1, high: .74, up: .14, out: 0, pairs: 2 }); })();
  /* Plain balls that hang from a board by a neck, one or two, in front or behind, as big as the dial says. */
  function ballOf(mm, kind) {
    const R = mm / 1000, S = BALLS.shape(kind, R), B = BALLS.BOARD, n = S.pos.length / 3, half = B.half, z = S.way > 0 ? [-.1, -.002] : [.002, .1], low = .75, top = 1.4, pos = [...S.pos], tri = [...S.tri];
    const quad = (...p) => { const s = pos.length / 3; p.forEach((v) => pos.push(...v)); tri.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    for (const s of [1, -1]) { const d = (l) => (s > 0 ? l : l.reverse()); quad(...d([[-half, low, z[s > 0 ? 1 : 0]], [half, low, z[s > 0 ? 1 : 0]], [half, top, z[s > 0 ? 1 : 0]], [-half, top, z[s > 0 ? 1 : 0]]])); quad(...d([[s * half, low, z[1]], [s * half, low, z[0]], [s * half, top, z[0]], [s * half, top, z[1]]].map((v) => [abs(v[0]) * s, v[1], v[2]]))); const y = s > 0 ? top : low; quad(...d([[-half, y, z[1]], [half, y, z[1]], [half, y, z[0]], [-half, y, z[0]]])); }
    const P = Float64Array.from(pos), T = Uint32Array.from(tri), whole = BALLS.volume(S.pos, S.tri, S.who[0]);
    return { pos: P, tri: T, who: Array.from({ length: n }, (_, i) => i), tips: S.tips, centres: S.masses.map((m) => m.centre), masses: S.masses, places: S.places, kept: (Q) => BALLS.volume(Q, S.tri, S.who[0]) / whole - 1, high: max(.8, (S.masses.length > 1 ? 5 : 4.4) * R), up: S.masses[0].centre[1] - 1.13 - R * .3, out: S.way * R * .8, pairs: 1 };
  }
  const { abs, max } = Math; let rig = block;
  /* Each engine is CoreForge's own built file, run with nothing of this page in its hands. */
  function engineOf(text) {
    const any = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'length' ? 0 : any()), apply: () => any(), set: () => true });
    const doc = { hidden: false, addEventListener() {}, createElement: () => ({ getContext: () => null, style: {} }), documentElement: { style: {} } };
    const w = { console, performance, setTimeout: () => 0, clearTimeout() {}, URL, Promise, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, removeEventListener() {}, document: doc, navigator: {}, localStorage: { getItem: () => null, setItem() {} }, customElements: { define() {}, get() {} }, HTMLElement: class {} };
    w.window = w; w.UIComponents = { node: () => ({}), t: (k) => k, part() {}, back: {}, setStrings() {}, icon: () => '' };
    const names = Object.keys(w).filter((k) => k !== 'console' && k !== 'Promise' && k !== 'URL');
    new Function(...names, text)(...names.map((k) => w[k]));
    return w.UIComponents.stage.sums.softFigure;
  }
  const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, D = Math.PI / 180, TAU = 2 * Math.PI;
  const dial = { pace: 1.9, drop: 0, hz: 2.8, damp: .27, firm: .8, lively: 1, show: 1 }, moved = new Set(), FOUR = { hz: 3.4, damp: .4, sink: 2, gain: 2.5 };
  /* The ways the block is carried. Each goes on without end; what happens once comes again. */
  let phase = 0;
  const bob = (dt) => { phase += dt * dial.pace; const s = phase, part = s % 1, k = Math.min(1, clock), a = k * (.02 + .02 * Math.max(0, Math.min(1, (dial.pace - 1.9) / .8))) / 2, d = .075 * dial.pace;
    const y = dial.drop ? k * .03 * (part > 1 - d ? 1 - sm((part - 1 + d) / d) : sm(part / (1 - d))) - k * .015 : a * 2 * Math.sin(TAU * s);
    return { R: mul(RY(5 * D * k * Math.sin(Math.PI * s)), RZ(1.5 * D * k * Math.sin(Math.PI * s + .4))), p: [.014 * k * Math.sin(Math.PI * s), y, 0] }; };
  const loop = (name, every) => (dt, t) => Rig.DRIVES[name].at(Math.min(t % every, Rig.DRIVES[name].stop || every)), there = (turn, far) => (dt, t) => { const q = t % 5; return { R: turn(far * D * (sm(q / .9) - sm((q - 2.8) / .9))), p: [0, 0, 0] }; };
  const filmed = (k) => (dt, t) => { const f = (t * 60) % WALKS[k].length, i = Math.floor(f), a = WALKS[k][i], b = WALKS[k][(i + 1) % WALKS[k].length], m = a.map((v, c) => v + (b[c] - v) * (f - i)); return { R: m.slice(0, 9), p: m.slice(9) }; };
  /* Two seconds of a run, then it stands from one picture to the next: what still moves after that is the soft part itself. */
  const dash = (dt, t) => { const q = Math.min(t % 5, 2), k = Math.min(1, q * 3), s = 2.7 * q; return { R: RY(6 * D * k * Math.sin(Math.PI * s)), p: [.012 * k * Math.sin(Math.PI * s), .04 * k * Math.sin(TAU * s), 0] }; };
  const DRIVES = { Recorded: filmed('today'), 'Evened out': filmed('even'), Sway: (dt, t) => ({ R: I, p: [.005 * Math.min(1, t) * Math.sin(TAU * dial.pace * t), 0, 0] }), Still: () => ({ R: I, p: [0, 0, 0] }), Gait: bob, Hop: loop('hop', 3.6), 'Run and stop': dash, Turn: (dt, t) => { const q = t % 3; return { R: RY(80 * D * (sm(q / .45) - sm((q - 1.5) / .45))), p: [0, 0, 0] }; }, Laugh: loop('laugh', 2.8), Lean: there(RX, 75), 'Lie down': there(RX, -88), 'On its side': there(RZ, 85) };
  const VIEWS = { Front: 0, 'Three quarters': -.75, Side: -Math.PI / 2 };
  let kind = 'bust', view = 'Three quarters', worn = 'bare', build = 'athletic', drive = 'Hop', turn = VIEWS['Three quarters'], size = 360, clock = 0, hand = null;
  const engines = [['a', 'src-old', 0], ['c', 'src-old', 2], ['b', 'src-new', 1]].map(([id, src, n]) => ({ id, n, own: n === 1, canvas: $(id), make: engineOf($(src).textContent), body: null, P: Float64Array.from(rig.pos), pic: null, log: [], cost: 0, held: null }));
  /* On a phone the middle one is not shown, and what is not shown takes no time. */
  const shown = () => engines.filter((e) => e.canvas.offsetParent !== null);
  function rebuild() { engines.forEach((e) => { e.body = e.make(rig.masses.map((m) => ({ ...m, lively: dial.lively, set: e.n === 2 ? FOUR : Object.fromEntries(['hz', 'damp', 'firm'].filter((k) => moved.has(k)).map((k) => [k, dial[k]])), material: worn })), rig.places, { height: 1.7, way: e.own ? { show: dial.show, build } : {} }); e.held = null; e.log = []; }); }
  function step(dt) {
    clock += dt; const go = DRIVES[drive](dt, clock), r = Rig.ABOUT, b = { R: go.R, r, p: r.map((v, k) => v + go.p[k]) }, bones = { chest: b, upperChest: b, hips: b };
    shown().forEach((e) => {
      const was = performance.now(); e.body.step(dt, bones, {}, [0, -1, 0]); e.cost += (performance.now() - was - e.cost) * .05;
      const S = e.body.shift, far = e.own ? 1 : dial.show; e.P.set(rig.pos);
      rig.who.forEach((v, i) => { for (let k = 0; k < 3; k++) e.P[v * 3 + k] += S[i * 3 + k] * far; });
      const i = rig.tips[0] * 3; e.log.push([S[i] * far * 1000, S[i + 1] * far * 1000, S[i + 2] * far * 1000, rig.kept(e.P)]); if (e.log.length > 180) e.log.shift();
    });
    return go;
  }
  /* Where the block is seen: it goes along with what carries it. */
  function placed(e, go) { const out = new Float64Array(e.P.length), R = go.R, [rx, ry, rz] = Rig.ABOUT; for (let i = 0; i < out.length; i += 3) { const x = e.P[i] - rx, y = e.P[i + 1] - ry, z = e.P[i + 2] - rz; out[i] = R[0] * x + R[1] * y + R[2] * z + rx + go.p[0]; out[i + 1] = R[3] * x + R[4] * y + R[5] * z + ry + go.p[1]; out[i + 2] = R[6] * x + R[7] * y + R[8] * z + rz + go.p[2]; } return out; }
  const COLOURS = [[196, 158, 70], [92, 146, 142], [104, 122, 168]], HIGH = () => rig.high;
  /* The camera keeps the middle of the block in the middle as it leans or lies down, but does not go along with its steps. */
  const middleOf = (go) => Rig.ABOUT.map((v, k) => v + go.R[k * 3 + 1] * rig.up + go.R[k * 3 + 2] * rig.out * .6);
  let fine = 1, slow = 0;
  function draw(go) {
    const middle = middleOf(go), began = performance.now();
    shown().forEach((e) => {
      const P = placed(e, go), N = Rig.normals(P, rig.tri), c = e.canvas.getContext('2d'); if (!e.pic || e.pic.width !== size) e.pic = c.createImageData(size, size);
      paintBody(e.pic.data, size, P, rig.tri, N, { turn, colour: COLOURS[e.n], high: HIGH(), middle, fine }); c.putImageData(e.pic, 0, 0); e.seen = P; e.middle = middle; e.R = go.R;
      const range = (k) => { const l = e.log.map((q) => q[k]); return Math.max(...l) - Math.min(...l); }, v = e.log.map((q) => q[3] * 100), px = size / (HIGH() * 1000);
      $('d' + e.id).innerHTML = [['Up and down', range(1)], ['Across', range(0)], ['In and out', range(2)]].map(([n, x]) => `<dt>${n}</dt><dd>${x.toFixed(0)} mm, ${(x * px).toFixed(1)} px</dd>`).join('') + `<dt>Size changes by</dt><dd>${Math.min(...v).toFixed(1)} to ${Math.max(...v).toFixed(1)} %</dd><dt>One step takes</dt><dd>${e.cost.toFixed(2)} ms</dd>`;
    });
    slow += (performance.now() - began - slow) * .1; if (fine === 1 && clock > 1 && slow < 4) fine = 2; else if (fine === 2 && slow > 14) { fine = 1; slow = 14; }          // smooth edges only where there is time for them
    const t = $('trace'), c = t.getContext('2d'), style = getComputedStyle(document.documentElement); c.clearRect(0, 0, t.width, t.height);
    const top = Math.max(20, ...shown().flatMap((e) => e.log.map((q) => Math.abs(q[1]))));
    shown().forEach((e) => { c.strokeStyle = style.getPropertyValue(['--old', '--new', '--four'][e.n]); c.lineWidth = 2; c.beginPath(); e.log.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](i / 180 * t.width, t.height / 2 - q[1] / top * (t.height / 2 - 6))); c.stroke(); });
  }
  const buttons = (row, names, now, pick) => { const all = names.map((n) => { const b = document.createElement('button'); b.textContent = n; b.type = 'button'; if (now !== null) b.setAttribute('aria-pressed', String(n === now)); b.onclick = () => { if (now !== null) all.forEach((q) => q.setAttribute('aria-pressed', String(q === b))); pick(n); }; $(row).append(b); return b; }); };
  buttons('drives', Object.keys(DRIVES), drive, (n) => { drive = n; clock = 0; phase = 0; engines.forEach((e) => { e.log = []; }); });
  buttons('views', Object.keys(VIEWS), 'Three quarters', (n) => { view = n; turn = VIEWS[n] + (kind === 'buttocks' ? Math.PI : 0); });
  buttons('sizes', ['168 px', '360 px'], '360 px', (n) => { size = parseInt(n, 10); engines.forEach((e) => { e.canvas.width = e.canvas.height = size; }); });
  /* Where a slap upwards lands: on the surface, below and in front. */
  const below = (k, out) => { const c = rig.centres[k]; let best = null, most = -1e9; for (const v of rig.who) { const q = [0, 1, 2].map((a) => rig.pos[v * 3 + a]), far = -.5 * (q[1] - c[1]) + .85 * out * (q[2] - c[2]) - Math.abs(q[0] - c[0]); if (far > most) { most = far; best = q; } } return best; };
  const front = (k, up = 0) => { const c = rig.centres[k], i = rig.who[rig.tips[k]] * 3; return [rig.pos[i], rig.pos[i + 1] + up, rig.pos[i + 2]]; };
  buttons('acts', ['Poke', 'Slap', 'Start again'], null, (n) => { if (n === 'Start again') { rebuild(); return; } const out = kind === 'buttocks' ? -1 : 1, slap = n === 'Slap'; engines.forEach((e) => e.body.touch(n.toLowerCase(), slap ? below(0, out) : front(0), slap ? [0, .8, -.6 * out] : [0, 0, -out])); });
  [['pace', 'Gait and sway, steps a second', 1, 5, .1], ['drop', 'Sharp drop before each heel', 0, 1, 1], ['show', 'Shown movement (looks only)', 0, 2, .1], ['lively', 'Liveliness', 0, 2, .1], ['hz', 'Own rhythm, swings a second', 1.5, 5, .1], ['damp', 'Damping', .1, .6, .01], ['firm', 'Firmness', .2, 3, .1]].forEach(([key, name, a, b, by]) => {
    const l = document.createElement('label'), o = document.createElement('span'), i = document.createElement('input'), n = document.createElement('span'); n.textContent = name; i.type = 'range'; Object.assign(i, { min: a, max: b, step: by, value: dial[key] }); const say = () => { o.textContent = key === 'drop' ? (dial.drop ? 'on' : 'off') : ['hz', 'damp', 'firm'].includes(key) && !moved.has(key) ? 'its own' : dial[key].toFixed(by < .1 ? 2 : 1); }; say(); l.append(n, o, i); $('dials').append(l);
    i.oninput = () => { dial[key] = +i.value; moved.add(key); say(); if (!['pace', 'drop'].includes(key)) rebuild(); else engines.forEach((e) => { e.log = []; }); };
  });
  /* Two domes on a block; or two half balls in front, two behind, or one ball in the middle, from ordinary to far beyond life. */
  const KINDS = { 'Two domes': '', 'Pair in front': 'bust', 'Pair behind': 'buttocks', 'One ball': 'belly' }, SIZES = { Normal: { bust: 55, buttocks: 60, belly: 110 }, Athletic: { bust: 130, buttocks: 120, belly: 200 }, Anime: { bust: 240, buttocks: 170, belly: 300 } };
    const sized = () => { const mm = +$('ball').value; $('mm').textContent = mm + ' mm'; $('ball').disabled = !kind; rig = kind ? ballOf(mm, kind) : block; hand = null; engines.forEach((e) => { e.P = Float64Array.from(rig.pos); }); clock = 0; rebuild(); };
  const asBuilt = () => { if (kind) $('ball').value = SIZES[{ normal: 'Normal', athletic: 'Athletic', anime: 'Anime' }[build]][kind]; sized(); };
  buttons('shapes', Object.keys(KINDS), 'Pair in front', (n) => { kind = KINDS[n]; turn = VIEWS[view] + (kind === 'buttocks' ? Math.PI : 0); asBuilt(); });
  buttons('builds', Object.keys(SIZES), 'Athletic', (n) => { build = n.toLowerCase(); asBuilt(); });
  buttons('worn', ['Bare', 'Tight suit', 'Bra', 'Sports bra'], 'Bare', (n) => { worn = { Bare: 'bare', 'Tight suit': 'tight', Bra: 'bra', 'Sports bra': 'sport' }[n]; rebuild(); });
  $('ball').oninput = () => { $('mm').textContent = $('ball').value + ' mm'; }; $('ball').onchange = sized;
  /* A hand on either picture is a hand on both: the place under it, pressed in, and dragged along. */
  function under(e, ev) { const b = e.canvas.getBoundingClientRect(), k = HIGH() / b.width, x = (ev.clientX - b.left - b.width / 2) * k, y = -(ev.clientY - b.top - b.width / 2) * k, c = Math.cos(turn), s = Math.sin(turn); let best = null, reach = .04 * rig.high, near = reach; rig.who.forEach((v) => { const i = v * 3, X = e.seen[i] - e.middle[0], Z = e.seen[i + 2] - e.middle[2], a = X * c + Z * s, d = Math.hypot(a - x, e.seen[i + 1] - e.middle[1] - y), q = d - (-X * s + Z * c) * .15; if (d < reach && q < near) { near = q; best = v; } }); return { best, x, y }; }
  engines.forEach((e) => {
    e.canvas.onpointerdown = (ev) => { const u = under(e, ev); if (u.best === null) return; e.canvas.setPointerCapture(ev.pointerId); const i = u.best * 3, at = [rig.pos[i], rig.pos[i + 1], rig.pos[i + 2]]; hand = { u, at, from: [u.x, u.y] }; engines.forEach((q) => { q.held = q.body.touch('press', at, [0, 0, kind === 'buttocks' ? 1 : -1]); q.held.deep(.02); }); };
    e.canvas.onpointermove = (ev) => { if (!hand) return; const u = under(e, ev), dx = u.x - hand.from[0], dy = u.y - hand.from[1], c = Math.cos(turn), s = Math.sin(turn), R = e.R, out = [dx * c, dy, dx * s], way = [0, 1, 2].map((q) => R[q] * out[0] + R[3 + q] * out[1] + R[6 + q] * out[2] - (q === 2 ? (kind === 'buttocks' ? -.02 : .02) : 0)), l = Math.hypot(...way) || 1; engines.forEach((q) => { if (q.held) q.held.free(); q.held = q.body.touch('press', hand.at, way.map((v) => v / l)); q.held.deep(Math.min(.09, l)); }); };
    e.canvas.onpointerup = e.canvas.onpointercancel = () => { if (!hand) return; hand = null; engines.forEach((q) => { if (q.held) q.held.free(); q.held = null; }); };
  });
  asBuilt();
  let was = 0, left = 0, go = step(1 / 60);
  const tick = (now) => { left = Math.min(.1, left + (was ? (now - was) / 1000 : 0)); was = now; while (left >= 1 / 60) { go = step(1 / 60); left -= 1 / 60; } draw(go); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
})();
