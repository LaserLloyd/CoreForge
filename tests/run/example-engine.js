/* The smallest engine that fits: one damped spring for each half, with none of what makes flesh. It shows the seam and no more; it is not
   meant to be good. What each call gets and gives back is in docs/research/soft-parts.md.

     node tests/run/measure.mjs --engine tests/run/example-engine.js */
function softsNew(list, f, size, apart) {
  const HZ = 2.3, DAMP = .27, STEP = 1 / 240, h = f.head.h;
  const mapNew = () => ({
    width: MAP, height: MAP, two: true, data: new Float32Array(MAP * MAP * 2), turn: 0, far: 0,
    deep: { width: MAP, height: MAP, data: new Float32Array(MAP * MAP), turn: 0 }
  });
  const whole = mapNew(), own1 = new Map(list.filter((s) => s.name && apart.has(s.name)).map((s) => [s.name, mapNew()]));
  const items = list.filter((s) => s.body).map((s) => ({
    s, body: {}, now: [[0, 0], [0, 0]], most: s.size[1], off: [0, 0], speed: [0, 0], was: null, went: null, hand: null,
    /* Its own sheet, that of the cloth over it, or the whole picture. */
    maps: [s].concat(list.filter((c) => c.cloth && liesUnder(c, s))).map((c) => own1.get(c.name)).filter(Boolean)
  }));
  items.forEach((q) => { if (!q.maps.length) q.maps.push(whole); });
  const nameOf = ({ s }) => s.group || s.name || s.kind, out = ({ s }, x, y) => Math.hypot((x - s.at[0]) / s.size[0], (y - s.at[1]) / s.size[1]);
  const under = (at) => items.filter((q) => out(q, ...at) < 1).sort((a, b) => (b.s.front === b.s.half) - (a.s.front === a.s.half)).slice(0, 1);
  const rest = (q) => Object.assign(q, { off: [0, 0], speed: [0, 0], was: null, went: null, now: [[0, 0], [0, 0]] });
  let ready = false;
  return {
    items, map: whole, mapFor: (name) => own1.get(name) || null, gaps: [], layers: null, rides: [], marks: [],
    load: () => (ready = true), *loading() { ready = true; return true; }, get ready() { return ready; },
    step(dt, pose, body, breath, calm, push = [0, 0], world = {}) {
      items.forEach((q) => {
        if (calm) { rest(q); return; }
        if (!(dt > 0)) return;
        /* Where what it hangs on is now: as drawn, as felt (life.js), as the host has carried it. */
        const drawn = carried('body', q.s.at, f, size, pose, body, q.s.inputs, push), felt = world.life ? feltOf(world.life, q.s.inputs || {}) : [0, 0];
        const at = [0, 1].map((n) => drawn[n] + felt[n] * q.s.size[0] + num((world.figure || [])[n]));
        const went = q.was ? at.map((v, n) => (v - q.was[n]) / dt) : [0, 0], jolt = q.went ? went.map((v, n) => v - q.went[n]) : [0, 0];
        q.was = at; q.went = went;
        const w = 2 * PI * HZ, many = max(1, Math.ceil(dt / STEP)), d = dt / many;
        for (let n = 0; n < 2; n++) {
          q.speed[n] -= jolt[n];
          for (let i = 0; i < many; i++) {
            const to = q.hand ? q.hand[n] : 0, stiff = q.hand ? 6 * w : w;
            q.speed[n] = (q.speed[n] - stiff * stiff * (q.off[n] - to) * d) / (1 + 2 * (q.hand ? 1 : DAMP) * stiff * d);
            q.off[n] += q.speed[n] * d;
          }
        }
        if (Math.hypot(...q.off) < 1e-3 * h && Math.hypot(...q.speed) < .01 * h) { q.off = [0, 0]; q.speed = [0, 0]; }
        q.now = [q.off.slice(), [0, 0]];
      });
      return items.map((q) => q.now);
    },
    /* Where a place has come from what is `off` away from it: none at the rim of a half, all of it in the middle. */
    draw() {
      const all = [whole, ...own1.values()];
      all.forEach((m) => { m.data.fill(0); m.far = 0; m.turn++; m.deep.turn = m.turn; });
      items.forEach((q) => q.maps.forEach((m) => {
        for (let j = 0, i = 0; j < MAP; j++) for (let k = 0; k < MAP; k++, i++) {
          const much = smooth(clamp(1.3 - out(q, (k + .5) / MAP * size[0], (j + .5) / MAP * size[1])));
          if (!much) continue;
          m.data[i * 2] += q.off[0] * much; m.data[i * 2 + 1] += q.off[1] * much;
        }
        m.far = max(m.far, Math.hypot(...q.off));
      }));
      return whole;
    },
    hit({ at, to = [0, 0], hard = 1 }) { const got = under(at); got.forEach((q) => { q.speed[0] += num(to[0]) * hard * 10; q.speed[1] += num(to[1]) * hard * 10; }); return got.map(nameOf); },
    press({ at, most = false }) {
      const got = under(at);
      return {
        on: got.map(nameOf), most: got.length ? got[0].s.size[1] : 0, from: got.length ? [0, 1].map((n) => (at[n] - got[0].s.at[n]) / got[0].s.size[n]) : [0, 0],
        to(v) { got.forEach((q) => { const k = most ? q.s.size[1] : 1; q.hand = [num(v[0]) * k, num(v[1]) * k]; }); }, free() { got.forEach((q) => { q.hand = null; }); }
      };
    },
    get swings() { return items.map((q) => ({ on: nameOf(q), name: q.s.name || '', way: q.off })); },
    get ripples() { return items.some((q) => q.off[0] || q.off[1] || q.speed[0] || q.speed[1] || q.hand); },
    reset() { items.forEach(rest); }
  };
}
