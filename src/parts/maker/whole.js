  /* ---- All of a drawn mouth, and all of a drawn eye ----
     The finder knows the mouths of people. In a grin from ear to ear, with teeth, it sees a mouth half as wide somewhere inside it. What is asked for and cut
     by those points leaves the ends of the grin where they are, beside the new mouth. On a drawing the picture itself says how far it goes: a drawn mouth is
     what is not skin, and hangs together. */

  /* The colours of the skin between eyes and mouth; empty where it is not flat, as in a photo. */
  function skinsOf(p, { eyes, mouth, head }) { const reach = head.w * .08, l = eyes.flatMap((e) => [.42, .5, .58, .68].flatMap((t) => [0, -.07, .07].map((x) => { const q = between(e.iris || between(e.from, e.to), mouth ? mouth.top : [head.x, head.y + head.h * .2], t); return flatSkin(p, [q[0] + x * head.w, q[1]], reach); }))).filter(Boolean); return l.filter((c, i) => !l.slice(0, i).some((o) => hypot(o[0] - c[0], o[1] - c[1], o[2] - c[2]) < 24)).slice(0, 3); }

  /* What is not skin and hangs together with the oval `from`, inside the box `most` = [x0, y0, x1, y1]. thin: lines up to this wide hold nothing together. Gives
     { box, on, w, h, k, x, y, edge }: where, the cells of k dots, and on which sides it ran into the end of the box [left, top, right, bottom]. */
  function notSkin(p, skins, from, most, thin) {
    const k = max(1, thin / 3), [x0, y0, x1, y1] = [max(0, most[0]), max(0, most[1]), min(p.w, most[2]), min(p.h, most[3])], W = floor((x1 - x0) / k), H = floor((y1 - y0) / k), r = round(thin / k); if (W < 4 || H < 4) return null;
    const other = Uint8Array.from({ length: W * H }, (_, q) => { const i = (min(p.h - 1, floor(y0 + (floor(q / W) + .5) * k)) * p.w + min(p.w - 1, floor(x0 + (q % W + .5) * k))) * 4; return p.d[i + 3] > 128 && skins.every((c) => far(p.d, i, c) > 42) ? 1 : 0; });
    /* Without its lines: made thinner, then as thick again. */
    const core = r ? grown(other.map((v) => 1 - v), W, H, r).map((v) => 1 - v) : other, seen = new Uint8Array(W * H), heap = [];
    for (let q = 0; q < core.length; q++) if (core[q]) { const dx = (x0 + (q % W + .5) * k - from.x) / from.w, dy = (y0 + (floor(q / W) + .5) * k - from.y) / from.h; if (dx * dx + dy * dy < 1) { seen[q] = 1; heap.push(q); } } if (!heap.length) return null;
    while (heap.length) { const q = heap.pop(), x = q % W; for (const o of [x ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (o >= 0 && o < seen.length && core[o] && !seen[o]) { seen[o] = 1; heap.push(o); } }
    const on = r ? grown(seen, W, H, r) : seen; let a = W, b = H, c = 0, d = 0; for (let q = 0; q < on.length; q++) if (on[q]) { const x = q % W, y = floor(q / W); a = min(a, x); b = min(b, y); c = max(c, x); d = max(d, y); }
    return { on, w: W, h: H, k, x: x0, y: y0, box: [x0 + a * k, y0 + b * k, x0 + (c + 1) * k, y0 + (d + 1) * k], edge: [a < 2, b < 2, c > W - 3, d > H - 3] };
  }

  /* With all that is between its upper and its lower edge: teeth as white as a pale face are mouth too. */
  function closed(S) { const on = S.on.slice(); for (let x = 0; x < S.w; x++) { let a = -1, b = 0; for (let y = 0; y < S.h; y++) if (on[y * S.w + x]) { if (a < 0) a = y; b = y; } if (a >= 0) for (let y = a; y < b; y++) on[y * S.w + x] = 1; } return Object.assign({}, S, { on }); }

  /* Where the drawn mouth is, as the picture shows it; null where it does not say: no flat skin, or a beard, hair or a collar that hangs together with it. */
  function mouthIn(p, face, skins = skinsOf(p, face), thin = face.head.w * .012) {
    const m = face.mouth, h = face.head; if (!m || !face.eyes.length || !skins.length) return null;
    const wide = span(m.from, m.to), eyes = average(face.eyes.map((e) => between(e.from, e.to))), mid = between(between(m.from, m.to), between(m.top, m.bottom)), S = notSkin(p, skins, { x: mid[0], y: mid[1], w: wide * .45, h: max(span(m.top, m.bottom) * .4, wide * .15) }, [h.x - h.w * .46, eyes[1] + (min(m.top[1], m.from[1], m.to[1]) - eyes[1]) * .45, h.x + h.w * .46, max(m.chin[1], m.bottom[1]) + h.h * .14], thin); return S && !S.edge.some(Boolean) ? closed(S) : null;
  }

  /* The mouth as the drawing has it, when that is clearly more than what was found; else the one that was found. */
  function wholeMouth(p, face) {
    const m = face.mouth, h = face.head, S = mouthIn(p, face); if (!S) return m; const wide = span(m.from, m.to), [x0, y0, x1, y1] = S.box, all = x1 - x0; if (all < wide * 1.2 && y1 - y0 < max(span(m.top, m.bottom), wide * .2) * 1.6) return m; if (all < wide * .8) return m;
    const column = (a, b) => { let top = S.h, low = 0, sum = 0, n = 0; for (let x = max(0, floor((a - S.x) / S.k)); x < min(S.w, (b - S.x) / S.k); x++) for (let y = 0; y < S.h; y++) if (S.on[y * S.w + x]) { top = min(top, y); low = max(low, y + 1); sum += y + .5; n++; } return n ? { top: S.y + top * S.k, low: S.y + low * S.k, mid: S.y + sum / n * S.k } : null; };
    const left = column(x0, x0 + all * .05), right = column(x1 - all * .05, x1), x = (x0 + x1) / 2, centre = column(x - all * .06, x + all * .06); if (!left || !right || !centre) return m;
    return Object.assign({}, m, { from: [x0, left.mid], to: [x1, right.mid], top: [x, centre.top], bottom: [x, centre.low], chin: [m.chin[0], max(m.chin[1], centre.low + h.h * .05)] });
  }

  /* The same mouth with its thin lines, its lips and the tips of a grin, unless more hangs on them than a mouth. */
  const linedOf = (S, L) => (L && !L.edge.some(Boolean) && L.box[2] - L.box[0] < (S.box[2] - S.box[0]) * 1.3 && L.box[3] - L.box[1] < (S.box[3] - S.box[1]) * 1.45 ? L : S);

  /* The upper and the lower edge of a drawn mouth, each at eight places from corner to corner, closer together at the corners, where it is steep, with `more` around it. */
  function edgesOf(S, more) {
    const [x0, , x1] = S.box, N = 8, at = (n) => (x0 + x1) / 2 - (x1 - x0) / 2 * Math.cos(Math.PI * clamp(n / (N - 1))), above = [], below = []; for (let n = 0; n < N; n++) { const x = at(n); let top = S.h, low = -1; for (let i = max(0, floor(((at(n - 1) + x) / 2 - S.x) / S.k)); i < min(S.w, ((at(n + 1) + x) / 2 - S.x) / S.k); i++) for (let y = 0; y < S.h; y++) if (S.on[y * S.w + i]) { top = min(top, y); low = max(low, y); } if (low < 0) return {}; above.push([x, S.y + top * S.k - more * (n < 2 || n > N - 3 ? 2.5 : 1)]); /* over the corners the folds of a grin go with it; over the middle is a nose */ below.push([x, S.y + (low + 1) * S.k + more]); } return { above, below };
  }

  /* The mouth of a drawn take, read from that picture itself: a guess by the mouth that was there before would lie beside it, and when it closes its lower half
     would stay, as a second mouth. m: what was guessed; room: where it can be. Null where the picture does not say. */
  function takenMouth(p, face, skins, room, m) {
    if (!skins.length || !room) return null; const h = face.head, size = (S) => S.on.reduce((n, v) => n + v, 0) * S.k * S.k, most = [room.x - room.w * 1.05, room.y - room.h * 1.1, room.x + room.w * 1.05, min(room.y + room.h * 1.25, max(m.chin[1], face.mouth.chin[1]) + h.h * .02)]; let S = null, L = null;
    for (const thin of [h.w * .012, 0]) { let T = null; [-.75, -.5, -.25, 0, .25, .5, .75].forEach((t) => { const q = notSkin(p, skins, { x: room.x, y: room.y + room.h * t, w: h.w * .07, h: room.h * .14 }, most, thin); if (q && !q.edge.some(Boolean) && q.box[2] - q.box[0] > h.w * .045 && (!T || size(q) > size(T))) T = q; }); if (T && (!S || T.box[2] - T.box[0] > (S.box[2] - S.box[0]) * 1.3)) S = T; L = T; }          // with its lines too where those alone hold it together, as around white teeth in a pale face
    if (!S) return null; const [x0, y0, x1, y1] = S.box, all = x1 - x0, was = span(m.from, m.to);
    const column = (a, b) => { let top = S.h, low = 0, sum = 0, n = 0; for (let x = max(0, floor((a - S.x) / S.k)); x < min(S.w, (b - S.x) / S.k); x++) for (let y = 0; y < S.h; y++) if (S.on[y * S.w + x]) { top = min(top, y); low = max(low, y + 1); sum += y + .5; n++; } return n ? [S.y + top * S.k, S.y + low * S.k, S.y + sum / n * S.k] : null; };
    const left = column(x0, x0 + all * .06), right = column(x1 - all * .06, x1), x = (x0 + x1) / 2, mid = column(x - all * .06, x + all * .06); if (!left || !right || !mid) return null;
    let [top, low] = mid; if (low - top < all * .16) { let best = 1e9, line = mid[2]; for (let y = floor(top); y < low; y++) { const i = (min(p.h - 1, y) * p.w + floor(x)) * 4, v = p.d[i] + p.d[i + 1] + p.d[i + 2]; if (v < best) { best = v; line = y + .5; } } top = low = line; }          // lips that are shut meet in their darkest line
    return Object.assign({}, m, { from: [x0, left[2]], to: [x1, right[2]], top: [x, top], bottom: [x, low], ...edgesOf(linedOf(S, L), h.w * .012) });
  }

  /* The face with what the drawing says about its mouth and its eyes: `room`, an oval or a box that holds all of it. */
  function withRooms(p, face) {
    const skins = skinsOf(p, face); if (!skins.length) return face; const S = mouthIn(p, face, skins), m = face.mouth, lined = S && linedOf(S, mouthIn(p, face, skins, 0));
    /* What was found may stop short of a thin tip: the corners are in it always. */
    const [a, b, c, d] = S ? [min(S.box[0], m.from[0], m.to[0]), min(S.box[1], m.from[1], m.to[1]), max(S.box[2], m.from[0], m.to[0]), max(S.box[3], m.from[1], m.to[1])] : [];
    return Object.assign({}, face, { eyes: face.eyes.map((e) => Object.assign({}, e, { room: wholeEye(p, face, e, skins) })), mouth: S ? Object.assign({}, face.mouth, { room: { x: (a + c) / 2, y: (b + d) / 2, w: (c - a) / 2, h: (d - b) / 2, turn: 0, box: true }, blot: lined, lined }) : face.mouth });
  }

  /* The teeth a drawn mouth shows: '' none, 'fangs' for small ones apart from each other, 'teeth' for a row. White there is what is much lighter than the rest and has no colour of its own. */
  function biteOf(p, face) {
    const m = face && face.mouth; if (!m) return ''; const [x0, y0, w, h] = m.blot ? [m.blot.box[0], m.blot.box[1], m.blot.box[2] - m.blot.box[0], m.blot.box[3] - m.blot.box[1]] : [m.from[0], min(m.top[1], m.from[1], m.to[1]), span(m.from, m.to), 0]; if (!(w > 8 && h > 3)) return '';
    const k = max(1, w / 96), W = floor(w / k), H = floor(h / k), on = new Uint8Array(W * H), S = m.blot; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = floor(x0 + (x + .5) * k), Y = floor(y0 + (y + .5) * k), i = (Y * p.w + X) * 4, r = p.d[i], g = p.d[i + 1], b = p.d[i + 2], a = floor((X - S.x) / S.k), c = floor((Y - S.y) / S.k); if (S.on[c * S.w + a] && min(r, g, b) > 178 && max(r, g, b) - min(r, g, b) < 42) on[y * W + x] = 1; }
    const sizes = []; for (let q = 0; q < on.length; q++) if (on[q]) { const heap = [q]; let n = 0, a = W, c = 0; on[q] = 0; while (heap.length) { const o = heap.pop(), x = o % W; n++; a = min(a, x); c = max(c, x); for (const e of [x ? o - 1 : -1, x < W - 1 ? o + 1 : -1, o - W, o + W]) if (e >= 0 && e < on.length && on[e]) { on[e] = 0; heap.push(e); } } if (n > max(3, W * H * .003)) sizes.push((c - a + 1) / W); }
    return !sizes.length ? '' : sizes.length < 4 && max(...sizes) < .3 ? 'fangs' : 'teeth';
  }

  /* How wide the mouth is, as a share of the head. A mouth at rest has .25 to .35, and so has many a grin: what tells a grin is a row of teeth in an open mouth. From `wide` on it is one all the same. */
  const GRIN = { teeth: .3, open: .1, wide: .45 }, wideOf = (face) => { const m = face && face.mouth; return m ? max(m.room ? m.room.w * 2 : 0, span(m.from, m.to)) / face.head.w : 0; };

  /* Black lips, told from a black outline by how deep it goes on both edges: a service that is not told draws them red. */
  function inkLips(p, face) {
    const m = face && face.mouth, S = m && m.lined; if (!S) return false; const deep = face.head.w * .022 / S.k, dark = (x, y) => { const i = (clamp(round(S.y + y * S.k), 0, p.h - 1) * p.w + clamp(round(S.x + x * S.k), 0, p.w - 1)) * 4; return max(p.d[i], p.d[i + 1], p.d[i + 2]) < 80; }, x0 = (S.box[0] - S.x) / S.k, x1 = (S.box[2] - S.x) / S.k, hit = [0, 0]; let n = 0;
    for (let i = 0; i < 24; i++) { const x = round(x0 + (x1 - x0) * (.25 + .5 * i / 23)); let a = -1, b = -1; for (let y = 0; y < S.h; y++) if (S.on[y * S.w + x]) { if (a < 0) a = y; b = y; } if (b - a < deep * 2.5) continue; n++; [[a, 1], [b, -1]].forEach(([y, way], e) => { if ([.35, .6, .85, 1.1].every((t) => dark(x, y + way * deep * t))) hit[e]++; }); }
    return n > 12 && hit[0] > n * .6 && hit[1] > n * .5;
  }

  function grinOf(p, face) { const m = face && face.mouth; if (!m || !m.room) return false; const wide = wideOf(face); return wide > GRIN.wide || (wide > GRIN.teeth && m.room.h * 2 > face.head.w * GRIN.open && biteOf(p, face) === 'teeth'); }

  /* The places of a view that are drawn mouth, with `more` around them, softly: what a hole for another mouth has to take away. No box, which would take the jaw beside a grin along. */
  function blotOf(S, size, more) {
    const r = max(1, round(more / S.k)), on = new Uint8Array((S.w + 2 * r) * (S.h + 2 * r)), W = S.w + 2 * r, H = S.h + 2 * r; for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (S.on[y * S.w + x]) on[(y + r) * W + x + r] = 1;
    const big = grown(on, W, H, r), out = new Float32Array(size * size); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const a = floor((x - S.x) / S.k) + r, b = floor((y - S.y) / S.k) + r; if (a >= 0 && b >= 0 && a < W && b < H && big[b * W + a]) out[y * size + x] = 1; } return out;
  }

  /* All of a drawn eye with its lashes, as an oval: what has to go when it shuts. Null where the picture does not say. */
  function wholeEye(p, face, e, skins) {
    const a = span(e.from, e.to) / 2, [x, y] = between(between(e.from, e.to), between(e.up, e.down)), high = max(span(e.up, e.down) / 2, a * .35), others = face.eyes.filter((o) => o !== e).map((o) => ({ x: between(o.from, o.to)[0] })), side = [0, 1].map((n) => min(a * 3.4, ...others.filter((o) => (o.x > x) === !!n).map((o) => abs(o.x - x) * .5))), brow = e.brow ? min(e.up[1] - high * .2, e.brow[1] + (e.up[1] - e.brow[1]) * .45) : y - high * 2;
    const S = notSkin(p, skins, { x, y, w: a * .9, h: high }, [x - side[0], max(brow, y - high * 2.6), x + side[1], y + high * 2.4], 0); if (!S) return null;
    /* Hair over the eye has no end here: on that side what was found counts. */
    const [l, t, r, b] = [S.edge[0] ? x - a * 1.2 : S.box[0], S.edge[1] ? y - high * 1.3 : S.box[1], S.edge[2] ? x + a * 1.2 : S.box[2], S.edge[3] ? y + high * 1.3 : S.box[3]]; return { x: (l + r) / 2, y: (t + b) / 2, w: (r - l) / 2, h: (b - t) / 2, turn: 0 };
  }
