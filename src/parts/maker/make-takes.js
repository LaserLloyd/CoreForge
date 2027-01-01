  /* ---- From "the same picture, only the mouth open" to a patch the stage can blend in (RIGS.md, "Other pictures of the same head") ----
     Everything here is in dots of one square around the head, the view: { x, y, size } on the picture. */

  /* The square that is sent to the service and comes back changed: the head with room for a dropped jaw and a turn. */
  function viewOf(p, { head }) {
    const least = min(p.w, p.h), size = round(clamp(max(head.w, head.h) * 1.9, min(least, 160), least)), at = (v, all) => round(clamp(v - size / 2, 0, all - size)); return { x: at(head.x, p.w), y: at(head.y + head.h * .05, p.h), size };
  }
  /* A face moved to another corner and scale. */
  function shifted(v, d, k = 1) { return Array.isArray(v) && typeof v[0] === 'number' ? [(v[0] + d[0]) * k, (v[1] + d[1]) * k] : Array.isArray(v) ? v.map((x) => shifted(x, d, k)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, shifted(x, d, k)])) : v; }
  const inView = (face, V) => { const d = [-V.x, -V.y], h = face.head; return { head: Object.assign({}, h, { x: h.x - V.x, y: h.y - V.y }), eyes: shifted(face.eyes, d), mouth: face.mouth && Object.assign({}, face.mouth, shifted(LIPS.reduce((o, k) => Object.assign(o, { [k]: face.mouth[k] }), {}), d)) }; };
  const LIPS = ['from', 'to', 'top', 'bottom', 'chin'], EYE = ['from', 'to', 'up', 'down', 'iris', 'brow'];

  /* Which part of the view a variant may change: ovals { x, y, w, h (half sizes), turn }. `next` is the face in the new picture, when known. */
  function regionOf(group, face, next = face) {
    const h = face.head, t = h.turn * Math.PI / 180, both = [face, next], down = (p) => (p[0] - h.x) * -Math.sin(t) + (p[1] - h.y) * Math.cos(t), across = (p) => (p[0] - h.x) * Math.cos(t) + (p[1] - h.y) * Math.sin(t);
    const box = (x0, x1, y0, y1) => { const [x, y] = from([h.x, h.y], t, (x0 + x1) / 2, (y0 + y1) / 2); return { x, y, w: (x1 - x0) / 2, h: (y1 - y0) / 2, turn: t }; };
    if (group === 'turns') return [box(-h.w * .8, h.w * .8, -h.h * .74, h.h * .7)];
    if (group === 'eyes') return face.eyes.map((e) => { const a = span(e.from, e.to) / 2, high = max(span(e.up, e.down) * 1.15, a * 1.1), [x, y] = between(between(e.from, e.to), between(e.up, e.down)); const o = { x, y, w: a * 1.65, h: high, turn: angleOf(e.from, e.to) }, r = e.room; /* On a drawing all of the eye with its lashes, and the lid above it. */ return r && (r.w > a * 1.1 || r.h > high * .7) ? { x: (min(x - o.w, r.x - r.w * 1.22) + max(x + o.w, r.x + r.w * 1.22)) / 2, y: (min(y - high, r.y - r.h * 1.3) + max(y + high, r.y + r.h * 1.3)) / 2, w: (max(x + o.w, r.x + r.w * 1.22) - min(x - o.w, r.x - r.w * 1.22)) / 2, h: (max(y + high, r.y + r.h * 1.3) - min(y - high, r.y - r.h * 1.3)) / 2, turn: 0 } : o; });
    const m = both.map((f) => f.mouth).filter(Boolean), xs = m.flatMap((v) => [across(v.from), across(v.to)]), mid = xs.length ? (min(...xs) + max(...xs)) / 2 : 0, ys = m.flatMap((v) => LIPS.map((k) => down(v[k])));
    /* The lips and no more: beside the mouth nothing above its corners, where a fold of the cheek would come and go. Under them the chin with a soft edge along the jaw. Not the cheeks: their light is the face's own. */
    if (group === 'mouth') {
      const lips = face.mouth, half = max(...m.map((v) => span(v.from, v.to))) / 2, line = down(between(lips.from, lips.to)), up = min(line - half * .5, ...m.map((v) => down(v.top) - half * .42)), low = max(...m.map((v) => down(v.bottom))), chin = max(...ys);
      const room = lips.room && Object.assign({}, lips.room, { w: lips.room.w * 1.16 + h.w * .02, h: lips.room.h * 1.2 + h.w * .03 });          // all that is drawn of it, to the tips of a grin
      return (room ? [room] : []).concat([box(mid - half * 1.3, mid + half * 1.3, up, low + (low - up) * .35 + h.h * .05), Object.assign(box(mid - h.w * .37, mid + h.w * .37, line + h.h * .01, chin + h.h * .13), { soft: .5 })]);
    }
    const brows = face.eyes.flatMap((e) => [down(e.brow || e.up), down(e.up)]), top = brows.length ? min(...brows) - h.h * .1 : -h.h * .3, foot = ys.length ? max(...ys) + h.h * .06 : h.h * .4; return [box(-h.w * .5, h.w * .5, top, foot)];
  }
  /* How much of each point of the view belongs to those ovals: 1 inside, falling softly to 0 at the edge and at the end of the view. */
  function maskOf(ovals, size, soft = .3) {
    const out = new Float32Array(size * size), rim = size * .02;
    for (const o of ovals) {
      const c = Math.cos(o.turn), s = Math.sin(o.turn), r = o.box ? hypot(o.w, o.h) : max(o.w, o.h);
      for (let y = max(0, floor(o.y - r)); y < min(size, o.y + r + 1); y++) for (let x = max(0, floor(o.x - r)); x < min(size, o.x + r + 1); x++) {
        const dx = x + .5 - o.x, dy = y + .5 - o.y, u = (dx * c + dy * s) / o.w, q = (dy * c - dx * s) / o.h, v = clamp((1 - (o.box ? (u ** 6 + q ** 6) ** (1 / 6) : hypot(u, q))) / (o.soft || (o.box ? min(soft, .12) : soft))), edge = clamp(min(x, y, size - 1 - x, size - 1 - y) / rim), k = y * size + x; out[k] = max(out[k], v * v * (3 - 2 * v) * edge);
      }
    }
    return out;
  }

  /* The points of a found face that a variant leaves where they are: what the two pictures are laid over each other by. */
  const FIXED = { mouth: ['eyeL.from', 'eyeL.to', 'eyeR.from', 'eyeR.to', 'nose', 'top', 'left', 'right'], eyes: ['eyeL.from', 'eyeL.to', 'eyeR.from', 'eyeR.to', 'nose', 'mouth.from', 'mouth.to', 'chin'], looks: ['eyeL.from', 'eyeL.to', 'eyeR.from', 'eyeR.to', 'nose', 'top', 'left', 'right'] };
  const pick = (found, names) => names.map((n) => n.split('.').reduce((o, k) => o[k], found));
  const mapped = (v, m) => (Array.isArray(v) && typeof v[0] === 'number' ? moved(m, v) : Array.isArray(v) ? v.map((x) => mapped(x, m)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mapped(x, m)])) : v);

  /* Where the features are in the new picture: the face of the base, each point moved as far as the finder saw it move. So a dot that a
     person dragged on the base stays right here. */
  function carried(face, was, now) {
    const by = (p, a, b) => p && [p[0] + b[0] - a[0], p[1] + b[1] - a[1]], mean = (v) => average(v);
    const eye = (e, a, b, ba, bb) => ({ from: by(e.from, a.from, b.from), to: by(e.to, a.to, b.to), up: by(e.up, a.up, b.up), down: by(e.down, a.down, b.down), iris: by(e.iris, a.iris, b.iris), brow: by(e.brow, mean(ba), mean(bb)) });
    const mid = (was.eyeL.iris[0] + was.eyeR.iris[0]) / 2;
    /* The chin goes where the lower lip goes. On a drawing the finder often sees it on the neck; then the lip is right. */
    const E = sizesOf(was).E, t = angleOf(was.eyeL.iris, was.eyeR.iris), fell = (a, b) => (b[1] - a[1]) * Math.cos(t) - (b[0] - a[0]) * Math.sin(t), far = fell(was.chin, now.chin), lip = fell(was.mouth.bottom, now.mouth.bottom), chin = face.mouth && by(face.mouth.chin, was.chin, now.chin), jaw = chin && from(chin, t, 0, clamp(far, min(0, lip) - E * .05, max(0, lip) * 1.15 + E * .05) - far);
    return { eyes: face.eyes.map((e) => (e.iris[0] < mid ? eye(e, was.eyeL, now.eyeL, was.browL, now.browL) : eye(e, was.eyeR, now.eyeR, was.browR, now.browR))), mouth: face.mouth && { from: by(face.mouth.from, was.mouth.from, now.mouth.from), to: by(face.mouth.to, was.mouth.to, now.mouth.to), top: by(face.mouth.top, was.mouth.top, now.mouth.top), bottom: by(face.mouth.bottom, was.mouth.bottom, now.mouth.bottom), chin: jaw } };
  }
  /* Without a finder (an animal, a drawing it does not know): the lower lip with the chin, and the muzzle above, are looked for in the new
     picture as they were in the old one. How far they went apart is the opening. The corners stay where the resting mouth has them. */
  function guessed(face, base, next, group) {
    const out = { eyes: shifted(face.eyes, [0, 0]), mouth: face.mouth && Object.assign({}, face.mouth) };
    if (group === 'eyes') out.eyes.forEach((e) => { const at = between(between(e.from, e.to), e.down, .4); e.up = at.slice(); e.down = at.slice(); });
    if (group === 'mouth' && face.mouth) {
      const m = face.mouth, t = angleOf(m.from, m.to), wide = span(m.from, m.to), room = span(m.bottom, m.chin), far = round(min(room, wide * .4)), low = movedBy(base, next, m.bottom, t, wide * .16, 2, room * 1.05, round(far * .2), far), top = movedBy(base, next, m.top, t, wide * .16, -wide * .2, -1, round(far * .4), round(far * .4)), down = (p, by) => from(p, t, 0, by);
      const lip = low.off < 40 ? low.by : 0, over = top.off < 40 ? min(top.by, lip) : 0;
      /* On flat colour nothing moves: there the opening is the run of dots that changed, from the line of the lips on. */
      if (lip < 3) { const runs = [-.12, 0, .12].map((x) => { let last = 0, gap = 0; for (let y = 0; y < room * .7 && gap < room * .06; y++) { const [u, v] = from(m.top, t, x * wide, y).map(round); if (v < base.h && unlike(base, next, (v * base.w + u) * 4)) { last = y; gap = 0; } else gap++; } return last; }), open = middle(runs); if (open > room * .06 && open < room * .55) { out.mouth.bottom = down(m.bottom, open); out.mouth.chin = down(m.chin, open * .3); return out; } }
      Object.assign(out.mouth, { top: down(m.top, over), bottom: down(m.bottom, lip), chin: down(m.chin, lip) });
    }
    return out;
  }

  /* What a finder cannot see on many drawings, the dots themselves say: how tall the change is on the line down through the mouth, in eye
     distances; and how much of the middle of the eyes is no longer what it was. */
  const unlike = (a, b, i) => hypot(a.d[i] - b.d[i], a.d[i + 1] - b.d[i + 1], a.d[i + 2] - b.d[i + 2]) > 45;
  function opening(face, base, next) {
    const m = face.mouth, E = face.eyes.length > 1 ? span(between(face.eyes[0].from, face.eyes[0].to), between(face.eyes[1].from, face.eyes[1].to)) : face.head.w * .42; if (!m) return 0;
    const t = angleOf(m.from, m.to), mid = between(m.top, m.bottom); let best = 0; for (const x of [-.06, 0, .06]) { let n = 0; for (let y = -E * .3; y < E; y++) { const [u, v] = from(mid, t, x * E, y).map(round); if (u >= 0 && v >= 0 && u < base.w && v < base.h && unlike(base, next, (v * base.w + u) * 4)) n++; } best = max(best, n / E); } return best;
  }
  function covered(face, base, next) {
    let all = 0, other = 0; face.eyes.forEach((e) => { const r = max(2, min(span(e.from, e.to), span(e.up, e.down)) * .3), at = e.iris || between(e.from, e.to); for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const u = round(at[0] + x), v = round(at[1] + y); if (x * x + y * y > r * r || u < 0 || v < 0 || u >= base.w || v >= base.h) continue; all++; if (unlike(base, next, (v * base.w + u) * 4)) other++; } }); return all ? other / all : 0;
  }

  const ALIKE = .6;

  /* The numbers a check goes by, in eye distances, so that they do not depend on the size. */
  function sizesOf(f) {
    const E = span(between(f.eyeL.from, f.eyeL.to), between(f.eyeR.from, f.eyeR.to)) || 1, m = f.mouth, corner = between(m.from, m.to), lid = (e) => span(e.up, e.down) / (span(e.from, e.to) || 1), side = between(f.left, f.right), wide = span(f.left, f.right) || 1, t = angleOf(f.left, f.right);
    return { E, gap: span(m.top, m.bottom) / E, wide: span(m.from, m.to) / E, lift: (((m.top[1] + m.bottom[1]) / 2) - corner[1]) / E, lids: max(lid(f.eyeL), lid(f.eyeR)), yaw: ((f.nose[0] - side[0]) * Math.cos(t) + (f.nose[1] - side[1]) * Math.sin(t)) / wide };
  }
  /* Is it the same head: how alike the two pictures are where nothing was to change (the brow, the hair, the nose), from -1 to 1. The light does
     not count, nor does the edge of the patch: under a dropped jaw lies another piece of the neck. Two heads laid on each other by their eyes stay under .5. */
  function likeness(face, base, next, ovals) {
    const k = max(2, round(base.w / 160)), A = greyed(base, k), B = greyed(next, k), h = face.head, head = maskOf([{ x: h.x / k, y: h.y / k, w: h.w * .55 / k, h: h.h * .53 / k, turn: h.turn * Math.PI / 180 }], A.w, .01), out = maskOf(ovals.map((o) => ({ x: o.x / k, y: o.y / k, w: o.w * 1.1 / k, h: o.h * 1.1 / k, turn: o.turn })), A.w, .01);
    let n = 0, a = 0, b = 0, aa = 0, bb = 0, ab = 0; for (let i = 0; i < A.d.length; i++) if (head[i] > .5 && !out[i] && base.d[(floor(i / A.w) * k * base.w + i % A.w * k) * 4 + 3] > 200) { const u = A.d[i], v = B.d[i]; n++; a += u; b += v; aa += u * u; bb += v * v; ab += u * v; }
    return n < 40 ? 1 : (ab - a * b / n) / (Math.sqrt((aa - a * a / n) * (bb - b * b / n)) || 1);
  }
  /* What a picture has to show to count as what was asked for. Openings and widths of the mouth are in eye distances, turns in widths of the
     head, `dots` is the share of dots that changed where the change was asked for (opening, covered). Set on five characters, by eye. */
  const NEEDS = {
    changed: { eyes: .05, other: .025, mood: .015 },             // without a finder: this share of the patch is another
    size: [.85, 1.18],                                          // the head as large as it was
    open: { gap: .04, dots: .06 }, round: { gap: .02, dots: .06, wide: 1.04, from: .05 }, ajar: { gap: .012, dots: .04 }, soft: { wide: .995 },
    shut: { lids: .07, share: .5, dots: .6, alone: .5 },         // lids: height of the eye by its width; share: of what it was
    half: { most: .85, least: .2 }, turn: .03, repainted: 60
  };
  /* Why a variant is not what was asked for, as the name of a text; null when it is. `alike`: see likeness. */
  function wrongWith(k, group, was, now, alike, change, dots) {
    const N = NEEDS;
    if (group !== 'turns' && alike < ALIKE) return 'badHead';
    if (!was) return change < (group === 'eyes' ? N.changed.eyes : N.changed.other) ? 'badSame' : k === 'shut' && dots < N.shut.alone ? 'badShut' : null;
    if (!now) return 'badFace';
    const a = sizesOf(was), b = sizesOf(now), grown = b.E / a.E;
    if (group !== 'turns' && (grown < N.size[0] || grown > N.size[1])) return 'badHead';
    if (k === 'open' || k === 'wide') return b.gap < a.gap + N.open.gap && dots < N.open.dots ? 'badOpen' : null;
    if (k === 'round') {
      if (b.gap < a.gap + N.round.gap && dots < N.round.dots) return 'badOpen';
      return b.gap >= a.gap + N.round.from && b.wide > a.wide * N.round.wide ? 'badRound' : null;
    }
    if (k === 'ajar') return b.gap < a.gap + N.ajar.gap && dots < N.ajar.dots ? 'badOpen' : null;
    if (k === 'soft') return b.wide > a.wide * N.soft.wide ? 'badRound' : null;
    if (k === 'half') return b.lids > a.lids * N.half.most ? 'badShut' : b.lids < a.lids * N.half.least ? 'badStep' : null;
    if (k === 'shut') return b.lids > max(N.shut.lids, a.lids * N.shut.share) && dots < N.shut.dots ? 'badShut' : null;
    if (group === 'turns') { const d = b.yaw - a.yaw; return abs(d) < N.turn ? 'badTurn' : (d < 0) !== (k === 'left') ? 'badSide' : null; }
    return change < N.changed.mood ? 'badSame' : null;
  }
  /* The finder sees no open mouth or no shut eye where the dots plainly show one, as on some drawings. */
  function blindTo(k, a, b, dots) {
    if (!a || !b) return false;
    if (k === 'shut') return b.lids > max(NEEDS.shut.lids, a.lids * NEEDS.shut.share) && dots >= NEEDS.shut.dots;
    return (k === 'open' || k === 'wide' || (k === 'round' && b.wide > a.wide * .97)) && b.gap < a.gap + .025 && dots > .12;
  }

  /* The place of a turned head: everywhere the two pictures really differ, from the head outwards as far as it hangs together, down to the
     collar. So nothing of the resting head stays beside the new one, and the edge lies where both are the same plain background. While
     it turns the resting head is bent along, by up to `shift` dots: its locks are covered there too. */
  function turnedMask(face, base, next, heads, shift, ends = []) {
    const k = max(2, round(base.w / 200)), W = floor(base.w / k), H = floor(base.h / k), h = face.head, foot = (face.mouth ? face.mouth.chin[1] : h.y + h.h * .45) + h.h * .1, D = new Float32Array(W * H), on = new Uint8Array(W * H), list = [];
    const small = (o, by) => ({ x: o.x / k, y: o.y / k, w: o.w * by / k, h: o.h * by / k, turn: o.turn * Math.PI / 180 }), away = maskOf([small(h, .9)], W, .01);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = 0; j < k; j += 2) for (let i = 0; i < k; i += 2) { const q = ((y * k + j) * base.w + x * k + i) * 4; if (next.d[q + 3] < 200 || base.d[q + 3] < 200) continue; s += hypot(base.d[q] - next.d[q], base.d[q + 1] - next.d[q + 1], base.d[q + 2] - next.d[q + 2]); n++; } D[y * W + x] = n ? s / n : 0; }
    /* Did the shoulders turn along? Then there is no collar to end at: the whole figure is taken. */
    let same = 0, other = 0; for (let y = floor((foot + h.h * .12) / k); y < min(H, (foot + h.h * .3) / k); y++) for (let x = 0; x < W; x++) { const q = (floor((y + .5) * k) * base.w + floor((x + .5) * k)) * 4; if (D[y * W + x] > 40) other++; else if (span([base.d[q], base.d[q + 1]], [base.d[8], base.d[9]]) > 40) same++; }
    const whole = other > (same + other) * .2, low = whole ? base.h * 2 : foot + h.h * .3;
    /* What the calm background differs by is no difference. */
    const least = max(10, middle(Array.from(D).filter((v, i) => !away[i] && floor(i / W) * k < foot)) * 3); maskOf(heads.map((o) => small(o, .5)), W, .01).forEach((v, i) => { if (v > .5) { on[i] = 1; list.push(i); } });
    while (list.length) { const i = list.pop(), x = i % W, y = floor(i / W); for (let v = max(0, y - 2); v <= min(H - 1, y + 2); v++) for (let u = max(0, x - 2); u <= min(W - 1, x + 2); u++) { const j = v * W + u; if (!on[j] && D[j] > least && v * k < low) { on[j] = 1; list.push(j); } } }
    let m = Float32Array.from(on); for (const part of [.33, .66, 1]) for (let y = 0; y < H && y * k < low; y++) for (let x = 0; x < W; x++) if (on[y * W + x]) { const u = round(x + shift / k * part); if (u >= 0 && u < W) m[y * W + u] = 1; }
    /* A margin all round, and a soft edge in it. */
    const along = (r, of) => { for (const [dx, dy] of [[1, 0], [0, 1]]) { const out = new Float32Array(W * H), l = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { l.length = 0; for (let i = -r; i <= r; i++) l.push(m[clamp(y + i * dy, 0, H - 1) * W + clamp(x + i * dx, 0, W - 1)]); out[y * W + x] = of(l); } m = out; } }, mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    along(4, (l) => max(...l)); m.forEach((v, i) => { if (next.d[(floor((floor(i / W) + .5) * k) * base.w + floor((i % W + .5) * k)) * 4 + 3] < 200) m[i] = 0; }); along(2, mean); along(2, mean);
    const mask = new Float32Array(base.w * base.h), rim = base.w * .02, s = { w: W, h: H, d: m }; for (let y = 0; y < base.h; y++) for (let x = 0; x < base.w; x++) { const end = clamp((low - y) / (h.h * .16)), side = min(ends[0] ? rim : x, ends[1] ? rim : y, ends[2] ? rim : base.w - 1 - x, whole && !ends[3] ? base.h - 1 - y : rim); mask[y * base.w + x] = readAt(s, clamp(x / k - .5, 0, W - 1.01), clamp(y / k - .5, 0, H - 1.01)) * end * end * (3 - 2 * end) * clamp(side / rim); }
    return mask;
  }

  /* More than clear speech needs, or a turn that makes the head jump: only said, because it can be used. */
  /* Only the head was to turn. Where the shoulders are others too, as in a picture that came back mirrored, the head would sit on a body that looks the other way. */
  function bodyMoved(base, next, h) { const n = base.w, from = ceil(h.y + h.h * 1.05), step = max(1, round(n / 200)); let all = 0, other = 0; if (n - from < n * .08) return false; for (let y = from; y < n; y += step) for (let x = 0; x < n; x += step) { const i = (y * n + x) * 4; if (base.d[i + 3] < 128) continue; all++; if (abs(base.d[i] - next.d[i]) + abs(base.d[i + 1] - next.d[i + 1]) + abs(base.d[i + 2] - next.d[i + 2]) > 90) other++; } return all > 0 && other / all > .27; }
  const TALK = { open: .62, wide: .24, round: .42, ajar: .16, soft: .18 }, TURN = .17;
  const muchOf = (k, group, a, b) => !!(a && b) && (group === 'turns' ? abs(b.yaw - a.yaw) > TURN : (k in TALK && b.gap - a.gap > TALK[k]) || (k === 'round' && b.wide < a.wide * .5));

  /* takeOf(k, base, next, { face, was, now }): the whole way for one variant. base and next are the view before and after, the same
     size; `was` and `now` what the finder found on each, or null; ends: whether the view ends where the picture does [left, top, right, bottom]. Gives { patch, mask, at, mouth, eyes, head, nose, amount, wrong }. */
  /* On a drawing, whose mouth a finder of people often misreads: how far apart the two are around the features, in the middle of all places there. */
  function around(base, next, mask, moving) { const l = []; for (let i = 0; i < mask.length; i += 3) if (mask[i] > .5 && moving[i] < .05) l.push(hypot(...[0, 1, 2].map((c) => base.d[i * 4 + c] - next.d[i * 4 + c]))); return l.length > 60 ? middle(l) : 0; }
  /* What changed in a drawing hangs together and ends inside the room for it. More of it than this at the edge: the lines lie beside the old ones everywhere. */
  const DRIFT = .012;
  /* How far the two may be apart in grey where nothing was to change, in the mean: more, and the new one does not lie on the old one. */
  const PLACED = 9, ASTRAY = 16;          // above the second it cannot be placed at all: every answer that sat measured under 11
  function takeOf(k, base, next, { face, was, now, ends, drawn, hold }) {
    const { group } = PIECES[k], n = base.w, first = regionOf(group, face), avoid = maskOf(first, n, .05), h = face.head, close = maskOf([{ x: h.x, y: h.y, w: h.w * .75, h: h.h * .72, turn: 0 }], n, .3);
    let start = was && now && group !== 'turns' ? overPoints(pick(now, FIXED[group]), pick(was, FIXED[group])) : STILL;
    /* A turned head has moved itself; the shoulders and the background say how the picture lies. */
    const weigh = (x, y) => { const i = min(n - 1, floor(y)) * n + min(n - 1, floor(x)); return base.d[i * 4 + 3] < 128 ? 0 : (1 - avoid[i]) * (group === 'turns' ? 1 : .15 + close[i]); };
    let m = onTo(base, next, start, weigh);
    /* Without the finder's points a head that came back much larger or smaller is not found from where it was: then from other sizes, and from the eyes where those at least were seen. The best counts. */
    if (start === STILL && group !== 'turns') { const all = [[m, start]], at = [h.x, h.y]; if (hold) all.push([null, overPoints(hold.now, hold.was)]); if (apartBy(base, next, m, weigh) > PLACED * .5) [.78, .86, .93, 1.07, 1.15, 1.25].forEach((s) => all.push([null, [s, 0, at[0] * (1 - s), at[1] * (1 - s)]])); let best = 1e9; all.forEach(([got, from1]) => { const q = got || onTo(base, next, from1, weigh), off = q.some((v) => v !== v) ? 1e9 : apartBy(base, next, q, weigh); if (off < best - .05) { best = off; m = q; start = from1; } }); }
    const c = [n / 2, n / 2], far = (a) => span(moved(a, c), moved(start, c)) > n * .12 || abs(hypot(a[0], a[1]) / hypot(start[0], start[1]) - 1) > .15; if (m.some((v) => v !== v) || far(m)) m = start; if (group === 'turns' && apartBy(base, next, m, weigh) > apartBy(base, next, STILL, weigh) * .8) m = STILL;
    const placed = apartBy(base, next, m, weigh), known = now && mapped(now, m), over = group === 'mouth' && was && known ? jawOver(was, known) : 0, raw = laid(next, m, n, n), flat = over ? shorter(raw, known, over, h) : raw, seen = over ? Object.assign({}, known, { chin: from(known.chin, axisOf(was).t, 0, -over) }) : known, dots = group === 'mouth' ? opening(face, base, flat) : group === 'eyes' ? covered(face, base, flat) : 0;
    /* The finder's points, unless it is blind to an open mouth or a shut eye that the dots show, as on some drawings. A smile or a pout that it
       sees closed is closed, however much changes around it. */
    const a = was && sizesOf(was), b = seen && sizesOf(seen), blind = blindTo(k, a, b, dots);
    const features = was && seen && !blind ? carried(face, was, seen) : group === 'mouth' || group === 'eyes' ? guessed(face, base, flat, group) : { eyes: face.eyes, mouth: face.mouth };
    const lines = drawn || !was || !now; let pulled = 0, drift = 0, plain = null, moving = null, eyes = null, room = null; if (lines && group !== 'turns') {
      const mouths = group !== 'eyes' && face.mouth ? [lipsRoom(face.mouth)] : [], lids = group !== 'mouth' ? regionOf('eyes', face, face) : []; if (lids.length) eyes = lids; if (mouths.length) { room = changedRoom(base, flat, mouths[0], maskOf([{ x: h.x, y: (mouths[0].y + face.mouth.chin[1]) / 2, w: h.w * .42, h: h.h * .3, turn: 0 }], n, .05)); mouths.push(room); }
      const area = maskOf(regionOf(group, face, group === 'eyes' ? face : { mouth: features.mouth }).map((o) => Object.assign({}, o, { w: o.w * 1.25, h: o.h * 1.25 })), n);
      moving = maskOf(mouths.concat(lids), n, .12);
      /* Room for a whole jaw that went down, up to where it is the old line again, and for long lashes. */
      const jaw = mouths.length ? face.mouth.chin[1] - mouths[0].y : 0, wide = (mouths.length ? [{ x: h.x, y: mouths[0].y + jaw * .5, w: h.w * .62, h: max(jaw * 1.5, room.h * 1.5), turn: h.turn * Math.PI / 180 }] : []).concat(lids.map((o) => Object.assign({}, o, { w: o.w * 1.5, h: o.h * 1.5 })), group === 'looks' ? regionOf(group, face, { mouth: features.mouth }).map((o) => Object.assign({}, o, { w: o.w * 1.25, h: o.h * 1.25 })) : []);
      const got = justChanged(base, flat, mouths.concat(lids), maskOf(wide, n)); drift = got.cut; if (drift < DRIFT) { plain = got.mask; flat.d.set(got.d); } else pulled = elastic(base, flat, moving, area, h.w * (group === 'looks' ? .09 : .06));
    }
    if (drawn && group === 'mouth' && room && features.mouth) { const all = lipsRoom(face.mouth), y0 = min(all.y - all.h, room.y - room.h), y1 = max(all.y + all.h, room.y + room.h), wide = max(all.w, room.w), own = takenMouth(flat, face, skinsOf(base, face), { x: all.x, y: (y0 + y1) / 2, w: wide, h: (y1 - y0) / 2 }, Object.assign({}, features.mouth, { guess: !(was && seen && !blind) })); if (own) { delete own.guess; features.mouth = own; restOfOld(flat, face, skinsOf(base, face), own); } }
    const ovals = regionOf(group, face, group === 'eyes' ? face : { mouth: features.mouth }); let mask = maskOf(ovals, n); if (eyes && group === 'looks') { const all = maskOf(eyes, n, .12); mask = mask.map((v, i) => max(v, all[i])); } let paint = 0, zones = []; const rims = plain ? 0 : evened(base, flat, mask, group === 'turns'), alike = likeness(face, base, flat, ovals.concat(first));
    if (plain) { mask = plain; if (group === 'mouth') { zones = [around(base, flat, mask, moving)]; paint = zones[0]; } }
    else if (group === 'mouth') { const lips = was && seen ? lipMask(seen, n, n) : new Float32Array(n * n), mouthful = maskOf([lipsRoom(features.mouth)], n, .25); zones = lines ? [around(base, flat, mask, moving)] : repainted(base, flat, face.mouth, features.mouth, h.w); paint = max(...zones); if (was && seen && !lines) sameLips(base, flat, was, seen); sameLight(base, flat, lines ? moving : lips.map((v, i) => max(v, mouthful[i])), h.w * .07, lines); if (room) { const all = maskOf([Object.assign({}, room, { w: room.w * 1.3, h: room.h * 1.3 })], n, .2); mask = mask.map((v, i) => max(v, all[i])); } mask = seamMask(base, flat, [lipsRoom(face.mouth), room || lipsRoom(features.mouth)], (room ? [face.mouth] : [face.mouth, features.mouth]).flatMap((q) => [q.from, q.to]), mask, h.w * .035); }
    else if (moving) sameLight(base, flat, moving, h.w * .07, true);
    const yaw = group !== 'turns' ? 0 : was && seen ? b.yaw - a.yaw : k === 'left' ? -.18 : .18, turned = group === 'turns' && (seen ? faceOf(seen, flat).head : { x: h.x + h.w * yaw * .5, y: h.y, w: h.w, h: h.h, turn: h.turn });
    if (turned) mask = turnedMask(face, base, flat, [h, turned], h.w * yaw, ends);
    const spots = lines && !turned ? keepSpots(base, flat, mask, h.w, maskOf((face.mouth ? [lipsRoom(face.mouth)] : []).concat(!eyes ? [] : face.eyes.map((e) => { const c = between(e.from, e.to); return { x: c[0], y: (e.up[1] + e.down[1]) / 2, w: span(e.from, e.to) * .65, h: span(e.up, e.down) * .8, turn: 0 }; })), n, .05)) : [];
    let all = 0, other = 0; for (let i = 0; i < mask.length; i++) if (mask[i] > .5) { all++; const j = i * 4; if (hypot(base.d[j] - flat.d[j], base.d[j + 1] - flat.d[j + 1], base.d[j + 2] - flat.d[j + 2]) > 40) other++; }
    const x = ovals.map((o) => max(o.w, o.h)), x0 = floor(clamp(min(...ovals.map((o, i) => o.x - x[i])), 0, n - 1)), y0 = floor(clamp(min(...ovals.map((o, i) => o.y - x[i])), 0, n - 1)), x1 = floor(clamp(max(...ovals.map((o, i) => o.x + x[i])), x0 + 1, n)), y1 = floor(clamp(max(...ovals.map((o, i) => o.y + x[i])), y0 + 1, n)), box = tight(mask, n, turned || plain ? [0, 0, n, n] : [x0, y0, x1, y1]);
    /* How wide a drawn mouth is, a finder of people often misreads: then it is said, not refused. */
    let judged = wrongWith(k, group, was, seen, alike, other / (all || 1), dots), hint = null; if (lines && judged === 'badRound') { hint = judged; judged = null; }
    const out = { k, group, hint, placed, wrong: judged || ((group === 'turns' ? bodyMoved(base, flat, h) : placed > ASTRAY) ? 'badPlace' : null) || (paint > NEEDS.repainted ? 'badMore' : null), rims, alike, paint, zones, dots, over, pulled, drift, spots, room, much: muchOf(k, group, a, b), sizes: b, at: box, patch: cutOut(flat, mask, box), move: m };
    if (group !== 'eyes' && features.mouth) out.mouth = LIPS.concat(features.mouth.above ? ['above', 'below'] : []).reduce((o, q) => Object.assign(o, { [q]: features.mouth[q] }), {}); if (group !== 'mouth') out.eyes = features.eyes.map((e) => EYE.reduce((o, q) => (e[q] ? Object.assign(o, { [q]: e[q] }) : o), {}));
    if (turned) { out.head = turned; out.amount = abs(yaw); out.nose = seen ? seen.nose : [h.x + h.w * yaw, h.y + h.h * .08]; }
    return out;
  }
  /* The mouth with its lips, roughly: an oval. */
  const lipsRoom = (m) => { if (m.room) return Object.assign({}, m.room, { w: m.room.w * 1.08, h: m.room.h * 1.1 }); const [mx, y] = between(m.top, m.bottom), a = span(m.from, m.to) / 2, c = between(m.from, m.to)[0], x = (c + mx) / 2; /* Both corners are in it, also on a turned head, where the middle of the lips is not the middle of the mouth. */ return { x, y, w: max(a * 1.2, a * 1.12 + Math.abs(x - c)), h: span(m.top, m.bottom) / 2 + a * .5, turn: angleOf(m.from, m.to) }; };
  function tight(mask, n, [x0, y0, x1, y1]) { let a = x1, b = y1, c = x0, d = y0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (mask[y * n + x] > .004) { a = min(a, x); b = min(b, y); c = max(c, x + 1); d = max(d, y + 1); } return [a, b, max(1, c - a), max(1, d - b)]; }
  function cutOut(p, mask, [x, y, w, h]) { const d = new Uint8ClampedArray(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = (y + j) * p.w + x + i, o = (j * w + i) * 4; d[o] = p.d[s * 4]; d[o + 1] = p.d[s * 4 + 1]; d[o + 2] = p.d[s * 4 + 2]; d[o + 3] = p.d[s * 4 + 3] * mask[s]; } return { w, h, d }; }
