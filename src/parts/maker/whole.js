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

  /* Where the drawn mouth is, as the picture shows it; null where it does not say: no flat skin, or a beard, hair or a collar that hangs together with it. */
  function mouthIn(p, face, skins = skinsOf(p, face)) {
    const m = face.mouth, h = face.head; if (!m || !face.eyes.length || !skins.length) return null;
    const wide = span(m.from, m.to), eyes = average(face.eyes.map((e) => between(e.from, e.to))), mid = between(between(m.from, m.to), between(m.top, m.bottom)), S = notSkin(p, skins, { x: mid[0], y: mid[1], w: wide * .45, h: max(span(m.top, m.bottom) * .4, wide * .15) }, [h.x - h.w * .46, eyes[1] + (min(m.top[1], m.from[1], m.to[1]) - eyes[1]) * .45, h.x + h.w * .46, max(m.chin[1], m.bottom[1]) + h.h * .14], h.w * .012); return S && !S.edge.some(Boolean) ? S : null;
  }

  /* The mouth as the drawing has it, when that is clearly more than what was found; else the one that was found. */
  function wholeMouth(p, face) {
    const m = face.mouth, h = face.head, S = mouthIn(p, face); if (!S) return m; const wide = span(m.from, m.to), [x0, y0, x1, y1] = S.box, all = x1 - x0; if (all < wide * 1.2 && y1 - y0 < max(span(m.top, m.bottom), wide * .2) * 1.6) return m; if (all < wide * .8) return m;
    const column = (a, b) => { let top = S.h, low = 0, sum = 0, n = 0; for (let x = max(0, floor((a - S.x) / S.k)); x < min(S.w, (b - S.x) / S.k); x++) for (let y = 0; y < S.h; y++) if (S.on[y * S.w + x]) { top = min(top, y); low = max(low, y + 1); sum += y + .5; n++; } return n ? { top: S.y + top * S.k, low: S.y + low * S.k, mid: S.y + sum / n * S.k } : null; };
    const left = column(x0, x0 + all * .05), right = column(x1 - all * .05, x1), x = (x0 + x1) / 2, centre = column(x - all * .06, x + all * .06); if (!left || !right || !centre) return m;
    return Object.assign({}, m, { from: [x0, left.mid], to: [x1, right.mid], top: [x, centre.top], bottom: [x, centre.low], chin: [m.chin[0], max(m.chin[1], centre.low + h.h * .05)] });
  }

  /* The face with what the drawing says about its mouth and its eyes: `room`, an oval or a box that holds all of it. */
  function withRooms(p, face) {
    const skins = skinsOf(p, face); if (!skins.length) return face; const S = mouthIn(p, face, skins), m = face.mouth;
    /* What was found may stop short of a thin tip: the corners are in it always. */
    const [a, b, c, d] = S ? [min(S.box[0], m.from[0], m.to[0]), min(S.box[1], m.from[1], m.to[1]), max(S.box[2], m.from[0], m.to[0]), max(S.box[3], m.from[1], m.to[1])] : [];
    return Object.assign({}, face, { eyes: face.eyes.map((e) => Object.assign({}, e, { room: wholeEye(p, face, e, skins) })), mouth: S ? Object.assign({}, face.mouth, { room: { x: (a + c) / 2, y: (b + d) / 2, w: (c - a) / 2, h: (d - b) / 2, turn: 0, box: true } }) : face.mouth });
  }

  /* All of a drawn eye with its lashes, as an oval: what has to go when it shuts. Null where the picture does not say. */
  function wholeEye(p, face, e, skins) {
    const a = span(e.from, e.to) / 2, [x, y] = between(between(e.from, e.to), between(e.up, e.down)), high = max(span(e.up, e.down) / 2, a * .35), others = face.eyes.filter((o) => o !== e).map((o) => ({ x: between(o.from, o.to)[0] })), side = [0, 1].map((n) => min(a * 3.4, ...others.filter((o) => (o.x > x) === !!n).map((o) => abs(o.x - x) * .5))), brow = e.brow ? min(e.up[1] - high * .2, e.brow[1] + (e.up[1] - e.brow[1]) * .45) : y - high * 2;
    const S = notSkin(p, skins, { x, y, w: a * .9, h: high }, [x - side[0], max(brow, y - high * 2.6), x + side[1], y + high * 2.4], 0); if (!S) return null;
    /* Hair over the eye has no end here: on that side what was found counts. */
    const [l, t, r, b] = [S.edge[0] ? x - a * 1.2 : S.box[0], S.edge[1] ? y - high * 1.3 : S.box[1], S.edge[2] ? x + a * 1.2 : S.box[2], S.edge[3] ? y + high * 1.3 : S.box[3]]; return { x: (l + r) / 2, y: (t + b) / 2, w: (r - l) / 2, h: (b - t) / 2, turn: 0 };
  }
