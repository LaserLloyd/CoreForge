  /* ---- Where the face is: from the finder, or from a few taps ----
     One shape for both: { head, neck, eyes: [{ from, to, up, down, iris, brow }], mouth: { from, to, top, bottom, chin, nose, … } },
     points in dots of the picture, as in RIGS.md, "A face on a picture". */

  const between = (a, b, k = .5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const span = (a, b) => hypot(b[0] - a[0], b[1] - a[1]);
  const average = (list) => [0, 1].map((k) => list.reduce((s, p) => s + p[k], 0) / list.length);
  const angleOf = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  /* From a middle, a turn and a way across and down, the point there. */
  const from = (at, turn, x, y) => [at[0] + x * Math.cos(turn) - y * Math.sin(turn), at[1] + x * Math.sin(turn) + y * Math.cos(turn)];

  /* What the part finder found, put into that shape. It knows human eyes; a drawn one is often rounder and larger than it says. */
  function faceOf(found, p) {
    const turn = angleOf(found.eyeL.from, found.eyeR.to), wide = span(found.left, found.right), high = span(found.top, found.chin), m = found.mouth, half = span(m.from, m.to) / 2 || 1, at = between(found.top, found.chin, .42);
    /* In a photo what it says is right, and a lid's fold must not be taken for the edge. Eyes this open are drawn. */
    const open = [found.eyeL, found.eyeR].map((e) => span(e.up, e.down) / span(e.from, e.to)), drawn = min(...open) > .345 && open[0] + open[1] > .73;
    /* A finder that is not sure of a face in flat colours, or sees eyes this wide open in one, has found an anime face, whose eyes it puts too far in. */
    const reach = span(found.eyeL.iris, found.eyeR.iris) * .22, wideOpen = drawn && min(...open) > .365, unsure = (found.score < .9 || wideOpen) && [found.eyeL, found.eyeR][found.score < .9 ? 'some' : 'every']((e) => flatSkin(p, between(e.iris, m.top, .6), reach * .5));
    const pair = [[found.eyeL, found.browL], [found.eyeR, found.browR]].map(([was, brow]) => {
      let e = was; if (unsure) { const iris = irisOf(p, was.iris, reach, between(was.iris, m.top, .5)), d = [iris[0] - was.iris[0], iris[1] - was.iris[1]]; e = Object.assign({}, was, { iris }); ['from', 'to', 'up', 'down'].forEach((k) => { e[k] = [was[k][0] + d[0], was[k][1] + d[1]]; }); }
      const a = span(e.from, e.to) / 2, high = span(e.up, e.down) / 2, rim = (drawn || unsure) && (flatEye(p, e.iris, a, between(e.iris, m.top, .5)) || rimOf(p, between(between(e.from, e.to), e.iris), unsure ? max(a * 1.5, reach) : a * 1.5));
      return { e, a, high, brow: average(brow), rim: rim && rim.w > a * .6 && rim.h > high * 1.3 && rim.worth > 34 ? rim : null };
    });
    /* Both eyes are one size: what was seen at one of them counts for the other. */
    const seen = pair.filter((o) => o.rim), w = max(...pair.map((o) => max(o.a, o.rim ? o.rim.w * 1.06 : 0))), h = max(...pair.map((o) => max(o.high, o.rim ? o.rim.h * 1.1 : 0)));
    const eye = ({ e, rim, brow }) => { if (!seen.length) return { from: e.from, to: e.to, up: e.up, down: e.down, iris: e.iris, brow }; const at = rim ? [e.iris[0] + clamp(rim.x - e.iris[0], -w * .12, w * .12), e.iris[1] + clamp(rim.y - e.iris[1], -h * .12, h * .12)] : e.iris; return Object.assign(oval({ x: at[0], y: at[1], w, h }, turn), { iris: e.iris, brow }); };
    return {
      head: { x: at[0], y: at[1], w: max(wide, high * .72) * 1.22, h: high * 1.32, turn: turn * 180 / Math.PI }, neck: from(found.chin, turn, 0, high * .12), eyes: pair.map(eye),
      mouth: { from: m.from, to: m.to, top: m.top, bottom: m.bottom, chin: found.chin, nose: span(m.top, found.nose) / half * .85, open: 1, teeth: TEETH }
    };
  }
  const TEETH = '#f3eee6';                                                                    /* theme-lint: allow */

  /* The corners and lids of an oval eye. */
  const oval = ({ x, y, w, h }, turn) => { const at = [x, y]; return { from: from(at, turn, -w, 0), to: from(at, turn, w, 0), up: from(at, turn, 0, -h), down: from(at, turn, 0, h), iris: at.slice(), brow: from(at, turn, 0, -h - w * .9) }; };

  /* The colour of the skin around a point when it is one flat colour, as in a drawing; else null. */
  function flatSkin(p, [cx, cy], a) {
    const dots = []; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) dots.push((clamp(round(cy + y * a * .06), 0, p.h - 1) * p.w + clamp(round(cx + x * a * .06), 0, p.w - 1)) * 4);
    const skin = [0, 1, 2].map((c) => middle(dots.map((i) => p.d[i + c]))); return dots.some((i) => far(p.d, i, skin) > 10) ? null : skin;
  }
  /* irisOf(p, at, a, cheek): the middle of a drawn iris: what is neither skin nor white around a point, found again from where it was found, until it stays. */
  function irisOf(p, at, a, cheek) {
    const dots = []; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) dots.push((clamp(round(cheek[1] + y * a * .06), 0, p.h - 1) * p.w + clamp(round(cheek[0] + x * a * .06), 0, p.w - 1)) * 4);
    const skin = [0, 1, 2].map((c) => middle(dots.map((i) => p.d[i + c]))), r = a * .8, step = max(1, r / 24); let [x, y] = at;
    for (let n = 0; n < 8; n++) { let s = 0, sx = 0, sy = 0; for (let v = -r; v <= r; v += step) for (let u = -r; u <= r; u += step) { if (hypot(u, v) > r) continue; const X = round(x + u), Y = round(y + v); if (X < 0 || Y < 0 || X >= p.w || Y >= p.h) continue; const i = (Y * p.w + X) * 4; if (far(p.d, i, skin) < 60 || min(p.d[i], p.d[i + 1], p.d[i + 2]) > 205) continue; s++; sx += u; sy += v; } if (!s) return at; x += sx / s; y += sy / s; }
    return hypot(x - at[0], y - at[1]) < a * .9 ? [x, y] : at;
  }
  /* flatEye(p, at, a, cheek): an eye on a flat drawing is what lies between its middle and the first skin on each side. */
  function flatEye(p, at, a, cheek) {
    const skin = flatSkin(p, cheek, a); if (!skin) return null;
    const reach = (c, s) => { let run = 0; for (let r = a * .2; r < a * 2.2; r++) { const x = round(at[0] + c * r), y = round(at[1] + s * r); if (x < 0 || y < 0 || x >= p.w || y >= p.h) return null; if (far(p.d, (y * p.w + x) * 4, skin) < 16) { if (++run > a * .1) return r - run; } else run = 0; } return null; };
    const side = (turns) => { const l = turns.map((t) => { const r = reach(Math.cos(t), Math.sin(t)); return r === null ? null : r * max(abs(Math.cos(t)), abs(Math.sin(t))); }).filter((r) => r !== null); return l.length ? middle(l) : null; }, Q = Math.PI / 2;
    const [r, d, l, u] = [0, Q, 2 * Q, 3 * Q].map((t) => side([t - .3, t - .15, t, t + .15, t + .3])); if (d === null || (r === null && l === null)) return null;
    const R = r === null ? l : r, L = l === null ? r : l, U = u === null ? d : u; const h = (U + d) / 2, w = max((R + L) / 2, h * 1.05); return w < a * 1.45 && h > a * .4 && h < a * 1.35 ? { x: at[0] + clamp((R - L) / 2, -h * .15, h * .15), y: at[1] + (d - U) / 2, w, h, worth: 99 } : null;
  }
  /* rimOf(p, at, most): the edge of an eye around a tap: the oval whose rim is the sharpest change of colour all the way round. */
  function rimOf(p, at, most) {
    const soft = max(1, most / 24), read = (x, y) => { const i = (clamp(round(y), 0, p.h - 1) * p.w + clamp(round(x), 0, p.w - 1)) * 4; return [p.d[i], p.d[i + 1], p.d[i + 2]]; }; let best = null;
    const steps = [-.28, -.14, 0, .14, .28].map((v) => v * most);
    for (const flat of [1, .8, .62, .46]) for (let r = most * .2; r <= most; r += most * .06) for (const dy of steps) for (const dx of steps) {
      if (hypot(dx, dy) > r * .7) continue; const jumps = [];
      for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), x = at[0] + dx, y = at[1] + dy, u = read(x + c * (r - soft), y + s * (r - soft) * flat), v = read(x + c * (r + soft), y + s * (r + soft) * flat); jumps.push(hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2])); }
      jumps.sort((a, b) => a - b); const sharp = jumps[5] * .7 + jumps[10] * .3, worth = sharp * (.4 + .6 * r / most) * (1 - .25 * hypot(dx, dy) / most); if (!best || worth > best.worth) best = { x: at[0] + dx, y: at[1] + dy, w: r, h: r * flat, worth };
    }
    return best && best.worth > 9 ? best : null;
  }
  /* lineOf(p, at, most, turn): the line of a closed mouth, followed from a tap to both sides for as long as it is darker than what is above and below. */
  function lineOf(p, at, most, turn, reach = .18) {
    const light = (x, y) => { const [u, v] = from(at, turn, x, y); let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += grey(p.d, (clamp(round(v + j), 0, p.h - 1) * p.w + clamp(round(u + i), 0, p.w - 1)) * 4); return s / 9; };
    const gap = max(3, most * .09), dark = (x, y) => min(light(x, y - gap), light(x, y + gap)) - light(x, y); let y0 = 0, start = -1; for (let y = -most * reach; y <= most * reach; y += 1) { const v = dark(0, y) + dark(-gap, y) * .5 + dark(gap, y) * .5 - abs(y) / most * 60; if (v > start) { start = v; y0 = y; } }
    if (start < 14) return null; const floorOf = max(5, start * .1), step = max(1, most / 60), ends = [-1, 1].map((way) => { let x = 0, y = y0, lost = 0; const path = [[0, y0]]; while (abs(x) < most && lost < 5) { x += way * step; let top = -1, to = y; for (let d = -step; d <= step; d += step * .5) { const v = dark(x, y + d); if (v > top) { top = v; to = y + d; } } if (top < (abs(x) > most * .4 ? max(floorOf, start * .33) : floorOf)) lost++; else { lost = 0; y = to; path.push([x, y]); } } return path; });
    /* Whiskers and folds lead it astray on one side only: a mouth is about as long on both. */
    const last = (path) => path[path.length - 1], [left, right] = ends.map((path) => abs(last(path)[0])), cap = min(left, right) * 1.4 + most * .06, end = (path) => last(path.filter((q) => abs(q[0]) <= cap));
    const a = end(ends[0]), b = end(ends[1]); return b[0] - a[0] > most * .3 ? { from: a, to: b, mid: [0, y0], dark: start } : null;
  }

  /* A face from taps: one or two eyes and a mouth, each may be missing. What is not said is guessed from the rest. */
  function faceFrom(p, { eyes = [], mouth = null, nose = null, corners = null, chin = null, line: closed = true, exact = false }) {
    let lips = mouth || null;
    const big = max(p.w, p.h), two = eyes.length > 1, pair = two && eyes[0][0] > eyes[1][0] ? [eyes[1], eyes[0]] : eyes, apart = two ? span(...pair) : pair.length && mouth ? span(pair[0], mouth) * .9 : mouth ? big * .2 : big * .15, turn = two ? angleOf(...pair) : 0;
    const middle = two ? between(...pair) : pair[0] || (mouth ? from(mouth, turn, 0, -apart) : [p.w / 2, p.h * .4]), drop = lips ? span(middle, lips) : apart, chinAt = lips && chin && span(chin, lips) > apart * .1 && span(chin, lips) < apart * 1.5 ? chin.slice() : from(lips || middle, turn, 0, lips ? max(drop * .42, apart * .3) : drop * 1.4);
    const got = pair.map((tap) => (lips && flatEye(p, tap, apart * .2, between(tap, lips))) || rimOf(p, tap, apart * .42) || { x: tap[0], y: tap[1], w: apart * .2, h: apart * .13 }).map((o, i) => (exact ? Object.assign({}, o, { x: pair[i][0], y: pair[i][1] }) : o)), size = [max(...got.map((o) => o.w)), max(...got.map((o) => o.h))];
    const eye = (o) => oval({ x: o.x, y: o.y, w: size[0], h: size[1] }, turn);
    /* An animal's mouth is a guess from its nose: a line close to it, else a clear one right under the nose; a faint one that is wider than the eyes are apart is fur. */
    const lineAt = (q, reach) => { const l = q && lineOf(p, q, apart * 1.15, turn, reach); return l && (!nose || l.dark > 22 || l.to[0] - l.from[0] < apart) ? l : null; };
    let line = lineAt(lips, nose ? .09 : .18); if (!line && lips && nose) { line = lineAt(nose, .18); if (line && line.dark > 22) lips = nose; else line = null; }
    /* Where the ends of the mouth were said, a line has to be about that long; else they are taken as they are. */
    if (corners && (!closed || !line || span(line.from, line.to) < span(...corners) * .6 || span(line.from, line.to) > span(...corners) * 1.5)) line = null;
    const half = apart * (two ? .3 : .2), ends = exact && corners && lips ? [corners[0].slice(), corners[1].slice(), line ? from(lips, turn, ...line.mid) : lips.slice()] : line ? [from(lips, turn, ...line.from), from(lips, turn, ...line.to), from(lips, turn, ...line.mid)] : lips && corners ? [corners[0].slice(), corners[1].slice(), lips.slice()] : lips && [from(lips, turn, -half, 0), from(lips, turn, half, 0), lips.slice()];
    const high = drop * 2.6, head = { x: 0, y: 0, w: max(apart * 2.3, high * .8), h: max(high, apart * 2), turn: turn * 180 / Math.PI }; [head.x, head.y] = from(middle, turn, 0, drop * .3);
    return { head, neck: from(chinAt, turn, 0, head.h * .1), eyes: pair.map((t, n) => eye(got[n])), mouth: lips && { from: ends[0], to: ends[1], top: ends[2], bottom: ends[2].slice(), chin: chinAt, nose: clamp(drop / (span(ends[0], ends[1]) / 2) * .45, .3, 1), open: 1, teeth: '' } };
  }

  /* A person's face as find() gives it: from the side without the eye that cannot be seen; straight from the side its two points stand for the taps. */
  function faceFound(got, p) { if (got.side) return faceFrom(p, { eyes: got.eyes, mouth: got.mouth }); const face = faceOf(got, p); if (got.hidden) face.eyes.splice(got.hidden === 'left' ? 0 : 1, 1); return face; }

  /* The inside of a mouth in the colours of the picture: its own dark, a little red. */
  function insideOf(p, m) {
    const a = between(m.from, m.to), r = span(m.from, m.to) / 2, tint = shades(p, { x: a[0] - r * .7, y: a[1] - r * .3, w: r * 1.4, h: r * .6 }), mix = (c, to, k) => hex(c.map((v, i) => v + (to[i] - v) * k));
    return { inside: mix(tint.dark, [52, 14, 20], .72), tongue: mix(tint.mid, [196, 88, 94], .72) };
  }
  /* A drawn eye has little or no lid to pull down: it is closed with the skin's own colour and a line in the colour of the lashes. */
  function lidOf(p, e, m) {
    const at = between(e.from, e.to), a = span(e.from, e.to) / 2, skin = flatSkin(p, m ? between(between(e.down, m.from), e.down, .4) : between(e.down, at, -.8), a); if (!skin) return {};
    const b = e.up, dark = shades(p, { x: min(e.from[0], e.to[0]), y: b[1], w: a * 2, h: max(2, a * .4) }).dark; return { lid: hex(skin), lash: hex(dark) };
  }
  /* earsOn(p, alpha, face): the ears of an animal on somebody's head, as [{ at, tip, wide }], or []. On a plain background only: there the outline is known. An ear is a
     tip on each side that stands above the hair, about as high on both sides, and narrow at its top. Pigtails, buns and hats are lower, round or alone. */
  function earsOn(p, alpha, { head: h, eyes }) {
    const top = (x) => { for (let y = 0; y < p.h * .9; y++) if (alpha[y * p.w + x] > .5 && alpha[min(p.h - 1, y + 3) * p.w + x] > .5) return y; return p.h; }, line = Array.from({ length: p.w }, (_, x) => top(x)), brow = min(...eyes.map((e) => e.iris[1]));
    const one = (side) => {
      const x0 = round(h.x), far = min(p.w - 3, max(2, round(h.x + side * h.w))); let tip = x0; for (let x = round(h.x + side * h.w * .18); side * (far - x) > 0; x += side) if (line[x] < line[tip]) tip = x;
      let low = line[tip]; for (let x = tip; side * (x - x0) > 0; x -= side) { if (line[x] > low) low = line[x]; else if (line[x] < low - h.h * .02) break; } const deep = low - line[tip]; if (tip === x0 || line[tip] < 2 || low > brow || deep < h.h * .05) return null;
      const wide = (part) => { const y = line[tip] + deep * part; let a = tip, b = tip; while (a > 0 && line[a - 1] <= y) a--; while (b < p.w - 1 && line[b + 1] <= y) b++; return [a, b]; }, [a, b] = wide(.95), [c, d] = wide(.3); if (d - c > (b - a) * .62 || b - a > h.w * .5) return null;
      const [e, f] = wide(.55), end = [tip, line[tip]], at = [end[0] + ((e + f) / 2 - end[0]) * 2.6, end[1] + deep * 2]; return { at, tip: end, wide: max(b - a, span(at, end) * .5) * .6, deep };
    };
    const l = one(-1), r = one(1); if (!l || !r || abs(l.tip[1] - r.tip[1]) > h.h * .15 || max(l.deep, r.deep) > min(l.deep, r.deep) * 2) return [];
    return [l, r].map(({ at, tip, wide }) => ({ at, tip, wide, how: 'perks' }));
  }
  /* The nearest view: the head with room around it, with the tips of what else moves. Its width; the widest round one is as wide as the picture's shorter side. */
  function nearestOf(p, face) {
    return UI.stage.sums.nearestView(face, [p.w, p.h]);
  }
  const heldIn = (v, w, size) => UI.stage.sums.viewAt(v, w, size);
  /* viewHolding(p, face, boxes): the nearest round view that has the head and all of the boxes [x, y, w, h] inside the circle, as { x, y, w, shows }, shows as the slider counts, 0 to 1. null when no circle on the picture holds them. */
  function viewHolding(p, face, boxes) {
    const h = face.head, least = min(p.w, p.h), base = nearestOf(p, face), all = [[h.x, h.y - h.h * .75], [h.x - h.w * .6, h.y], [h.x + h.w * .6, h.y]].concat(boxes.flatMap(([x, y, w, t]) => [[x, y], [x + w, y], [x, y + t], [x + w, y + t]])).map(([x, y]) => [clamp(x, 0, p.w), clamp(y, 0, p.h)]);
    let c = average(all); for (let n = 2; n < 300; n++) { const far = all.reduce((b, q) => (span(q, c) > span(b, c) ? q : b)); c = c.map((v, k) => v + (far[k] - v) / n); }          // the middle of the smallest circle around them: a step towards the farthest, each smaller than the one before
    for (let n = 0; n <= 20; n++) { const w = base + (least - base) * n / 20, x = heldIn(c[0], w, p.w), y = heldIn(c[1], w, p.h); if (all.every((q) => span(q, [x, y]) <= w / 2)) return { x, y, w, shows: n / 20 }; } return null;
  }
  /* The upper and the lower edge of a drawn mouth, where the picture has them farther out than the finder: what is left out would be pushed from under every picture of the mouth, as a smudge. */
  function middleOf(m, least) {
    const e = edgesOf(m.lined, least); if (!e.above) return {}; const mid = (all, x) => [x, (all[3][1] + all[4][1]) / 2], up = mid(e.above, m.top[0]), low = mid(e.below, m.bottom[0]);
    return { ...(m.top[1] - up[1] > least * 2.5 ? { top: up } : {}), ...(low[1] - m.bottom[1] > least * 2.5 ? { bottom: low } : {}) };
  }
  /* The rig: one part, the picture, with its face. */
  function bentRig(url, p, face, more = {}) {
    const k = (v) => (Array.isArray(v) ? v.map(k) : typeof v === 'number' ? round(v * 10) / 10 : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, n === 'nose' || n === 'open' ? round(x * 100) / 100 : k(x)])) : v), h = face.head;
    /* Lids of one's own only when both eyes agree on the skin: two colours mean that one was taken from a beak or a shadow. */
    const lids = face.eyes.map((e) => lidOf(p, e, face.mouth)), alike = lids.every((l) => l.lid) && lids.every((l) => [1, 3, 5].every((i) => abs(parseInt(l.lid.slice(i, i + 2), 16) - parseInt(lids[0].lid.slice(i, i + 2), 16)) < 14));
    const all = more.drawn && face.mouth ? withRooms(p, face) : null, seen = all && all.mouth, whole1 = seen && seen.lined ? middleOf(seen, h.w * .012) : {}, room = all && grinOf(p, all) ? seen.room : null, mouth = face.mouth && Object.assign({}, face.mouth, whole1, insideOf(p, face.mouth), room ? { room: [room.x - room.w, room.y - room.h, room.w * 2, room.h * 2], ...edgesOf(seen.lined, h.w * .012) } : {}), least = min(p.w, p.h);
    /* What people see: the nearest view, or more of the picture, when asked. On the way to `look`, a view that has to hold something else too, its middle goes there. */
    const base = nearestOf(p, face), w = base + (least - base) * clamp(num(more.shows)), look = more.look, part = !look ? 0 : look.w > base ? clamp((w - base) / (look.w - base)) : 1, at = (v, to, size) => heldIn(v + (look ? to - v : 0) * part, w, size);
    return {
      format: 'forge-rig', version: 1, name: String(more.name || '').slice(0, 80), author: '', license: '', origin: 'made with CoreForge maker', template: 'bent-picture', size: [p.w, p.h], focus: more.full ? { x: round(p.w / 2), y: round(p.h / 2), w: max(p.w, p.h), face: 0 } : { x: round(at(h.x, look && look.x, p.w)), y: round(at(h.y, look && look.y, p.h)), w: round(w), face: 0 }, ...(more.full ? { shape: 'full' } : {}), style: 'smooth',
      features: { eyes: face.eyes.length ? 'present' : 'none', brows: face.eyes.length ? 'present' : 'none', mouth: mouth ? 'present' : 'none' }, images: { picture: url },
      parts: [{ id: 'face', tags: ['head', 'body'], pivot: [round(p.w / 2), p.h], z: 0, moves: {}, art: { image: 'picture', at: [0, 0, p.w, p.h], face: k({ head: h, neck: face.neck, bones: face.bones, eyes: face.eyes.map((e, n) => Object.assign({}, e, alike ? lids[n] : {})), mouth }) } }]
    };
  }
