  /* ---- All of a drawn mouth, and all of a drawn eye ----
     The finder knows the mouths of people. In a grin from ear to ear, with teeth, it sees a mouth half as wide somewhere inside it. What is asked for and cut
     by those points leaves the ends of the grin where they are, beside the new mouth. On a drawing the picture itself says how far it goes: a drawn mouth is
     what is not skin, and hangs together. */

  /* The colours of the skin between eyes and mouth; empty where it is not flat, as in a photo. */
  function skinsOf(p, { eyes, mouth, head }) { const reach = head.w * .08, l = eyes.flatMap((e) => [.42, .5, .58, .68].flatMap((t) => [0, -.07, .07].map((x) => { const q = between(e.iris || between(e.from, e.to), mouth ? mouth.top : [head.x, head.y + head.h * .2], t); return flatSkin(p, [q[0] + x * head.w, q[1]], reach); }))).filter(Boolean); if (!l.length) return l;
    /* What most places have is skin; a strand of hair that hangs there is much darker or much lighter than that. */
    const near = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 24, most = l.map((c) => [c, l.filter((o) => near(c, o)).length]).reduce((a, b) => (b[1] > a[1] ? b : a))[0], tone = light3(most) + 8, l1 = l.filter((c) => { const t = (light3(c) + 8) / tone; return t > .42 && t < 2.4; });
    return l1.filter((c, i) => !l1.slice(0, i).some((o) => near(o, c))).slice(0, 3); }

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

  /* A mouth on which hair hangs runs out of its box at the top. Columns that do are hair: at an end they are left off, and a strand in the middle, not broad, is taken off down to the edge
     that the mouth has on both sides of it. Null where more than that hangs on it. */
  function freed(S, from) {
    const { w, h, k } = S, on = S.on.slice(), tops = [], lows = []; for (let x = 0; x < w; x++) { let a = h, b = -1; for (let y = 0; y < h; y++) if (on[y * w + x]) { a = min(a, y); b = y; } tops.push(a); lows.push(b); }
    const out = (x) => tops[x] < 2 || lows[x] > h - 3, mid = clamp(round((from.x - S.x) / k), 0, w - 1), rows = tops.filter((v, x) => lows[x] >= 0 && !out(x)).sort((a, b) => a - b); if (rows.length < 6) return null; const roof = rows[0];
    /* From the middle to both sides, until what comes is out for good. */
    const ends = [-1, 1].map((s) => { let last = -1; for (let x = mid, gap = 0; x >= 0 && x < w; x += s) { if (lows[x] < 0) break; if (out(x)) { if (++gap > w * .2) break; } else { gap = 0; last = x; } } return last; }); let [a, b] = ends; if (a < 0 || b < 0 || b - a < 6) return null;
    let gone = 0, sum = 0; for (let x = 0; x < w; x++) { if (x < a || x > b) { for (let y = 0; y < h; y++) on[y * w + x] = 0; continue; } if (!out(x)) continue; if (lows[x] > h - 3) return null; gone++; sum += x - (a + b) / 2; }
    if (gone > (b - a) * .62) return null;
    /* Beside a strand its slope still belongs to it: a top that lies above what both sides have a little further on. */
    const reach = max(2, round((b - a) * .22)), wide = (f, l, by) => l.map((v, x) => { let m = v; for (let o = max(a, x - by); o <= min(b, x + by); o++) m = f(m, l[o]); return m; }), level = (by) => wide(min, wide(max, tops, by), by);
    if (gone) { const flat = level(ceil(max(reach * .75, gone * .6))); for (let x = a; x <= b; x++) if (tops.slice(max(a, x - reach), min(b, x + reach) + 1).some((v) => v < 2)) for (let y = 0; y < min(h, max(flat[x], roof)); y++) on[y * w + x] = 0; }
    let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let q = 0; q < on.length; q++) if (on[q]) { const x = q % w, y = floor(q / w); x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y); } if (x1 < 0) return null;
    /* hung: on which side the hair hangs, whose corner says little. */
    return Object.assign({}, S, { on, hung: gone ? Math.sign(sum) : 0, box: [S.x + x0 * k, S.y + y0 * k, S.x + (x1 + 1) * k, S.y + (y1 + 1) * k], edge: [false, y0 < 2, false, y1 > h - 3] });
  }

  /* Where the drawn mouth is, as the picture shows it; null where it does not say: no flat skin, or a beard, hair or a collar that hangs together with it. */
  function mouthIn(p, face, skins = skinsOf(p, face), thin = face.head.w * .012) {
    const m = face.mouth, h = face.head; if (!m || !face.eyes.length || !skins.length) return null;
    const wide = span(m.from, m.to), eyes = average(face.eyes.map((e) => between(e.from, e.to))), mid = between(between(m.from, m.to), between(m.top, m.bottom)), look = (by) => { const all = notSkin(p, skins, { x: mid[0], y: mid[1], w: wide * .45, h: max(span(m.top, m.bottom) * .4, wide * .15) }, [h.x - h.w * .46, eyes[1] + (min(m.top[1], m.from[1], m.to[1]) - eyes[1]) * .45, h.x + h.w * .46, max(m.chin[1], m.bottom[1]) + h.h * .14], by); return all && all.edge.some(Boolean) ? freed(all, { x: mid[0] }) : all; }; let S = look(thin);
    /* White teeth in a pale face: only their lines and the lips hold the mouth together, so without lines bits of it are left. */
    if (thin && (!S || S.box[2] - S.box[0] < wide)) { const L = look(0), all = L ? L.box[2] - L.box[0] : 0; if (L && !L.edge.some(Boolean) && all > max(wide * .9, (S ? S.box[2] - S.box[0] : wide) * 1.5) && all < h.w * .85 && L.box[3] - L.box[1] > all * .2) S = L; }
    return S && !S.edge.some(Boolean) ? closed(S) : null;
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
    const [x0, , x1] = S.box, N = 8, at = (n) => (x0 + x1) / 2 - (x1 - x0) / 2 * Math.cos(Math.PI * clamp(n / (N - 1))), above = [], below = []; for (let n = 0; n < N; n++) { const x = at(n); let top = S.h, low = -1; const [e0, e1] = S.ends || [x0, x1]; for (let i = max(0, floor((min((at(n - 1) + x) / 2, e1 - S.k * 2) - S.x) / S.k)); i < min(S.w, (max((at(n + 1) + x) / 2, e0 + S.k * 2) - S.x) / S.k); i++) for (let y = 0; y < S.h; y++) if (S.on[y * S.w + i]) { top = min(top, y); low = max(low, y); } if (low < 0) return {}; above.push([x, S.y + top * S.k - more * (n < 2 || n > N - 3 ? 2.5 : 1)]); /* over the corners the folds of a grin go with it; over the middle is a nose */ below.push([x, S.y + (low + 1) * S.k + more]); } return { above, below };
  }

  /* With a little room at both corners too, or their edge is drawn long where the mouth gets smaller. */
  const beside = (S, by) => Object.assign({}, S, { ends: [S.box[0], S.box[2]], box: [S.box[0] - by, S.box[1], S.box[2] + by, S.box[3]] });

  /* On a painted face a lip goes over into the skin softly, and its rim passes for skin: then the edge lies on the teeth, and they are pulled over the skin when the mouth gets smaller.
     So each edge goes outwards as long as the picture is not yet what it is a little further out, where that is bare skin. */
  function softer(p, wide, skins, now) {
    if (!now.above) return; const dot = (x, y) => { const i = (clamp(floor(y), 0, p.h - 1) * p.w + clamp(floor(x), 0, p.w - 1)) * 4; return [p.d[i], p.d[i + 1], p.d[i + 2]]; }, off = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), bare = (c) => min(...skins.map((v) => off(c, v))), far = round(wide * .05);
    now.above = now.above.map(([x, y]) => { const skin = dot(x, y - far * 1.3); if (bare(skin) > 40) return [x, y]; let n = 0; while (n < far && off(dot(x, y - n), skin) > 18) n++; return [x, n < far ? y - n : y]; });
    /* Under it there is less room: as far as the skin is at its barest, before the edge of the chin; and back from that edge, where it lies on it already. */
    const was = now.below, next = was.map(([x, y]) => {
      const room = min(round(wide * .075), now.chin ? floor(now.chin[1] - wide * .015 - y) : 0); let best = bare(dot(x, y)), at = 0; if (room < 2) { let n = 0; while (n < wide * .02 && bare(dot(x, y - n)) > 40) n++; return [x, n < wide * .02 ? y - n : y]; }
      for (let n = 1; n <= room; n++) { const v = bare(dot(x, y + n)); if (v < best) { best = v; at = n; } } if (best > 40) return [x, y]; const skin = dot(x, y + at); let n = 0; while (n < at && off(dot(x, y + n), skin) > 18) n++; return [x, y + n];
    }), by = next.map((q, n) => q[1] - was[n][1]); now.below = was.map(([x, y], n) => [x, y + (by[n] < 0 ? by[n] : ((by[n - 1] || 0) + by[n] * 2 + (by[n + 1] || 0)) / 4)]);          // one place alone would be a notch
  }

  /* The mouth of a drawn take, read from that picture itself: a guess by the mouth that was there before would lie beside it, and when it closes its lower half
     would stay, as a second mouth. m: what was guessed; room: where it can be. Null where the picture does not say. */
  function takenMouth(p, face, skins, room, m) {
    if (!skins.length || !room) return null; const h = face.head, size = (S) => S.on.reduce((n, v) => n + v, 0) * S.k * S.k, most = [room.x - room.w * 1.05, room.y - room.h * 1.1, room.x + room.w * 1.05, min(room.y + room.h * 1.25, max(m.chin[1], face.mouth.chin[1]) + h.h * .02)]; let S = null, L = null;
    for (const thin of [h.w * .012, 0]) { let T = null; [-.75, -.5, -.25, 0, .25, .5, .75].forEach((t) => { const all1 = notSkin(p, skins, { x: room.x, y: room.y + room.h * t, w: h.w * .07, h: room.h * .14 }, most, thin), q = all1 && all1.edge[1] ? freed(all1, room) : all1; if (q && !q.edge.some(Boolean) && q.box[2] - q.box[0] > h.w * .045 && (!T || size(q) > size(T))) T = q; }); if (T && (!S || T.box[2] - T.box[0] > (S.box[2] - S.box[0]) * 1.3 || (T.box[3] - T.box[1] > (S.box[3] - S.box[1]) * 1.2 && size(T) > size(S) * 1.15))) S = T; L = T; }          // with its lines too where those alone hold it together, as around white teeth in a pale face, or a lower lip under them: that is much more than a line
    if (!S) return null; const [x0, y0, x1, y1] = S.box, all = x1 - x0, was = span(m.from, m.to);
    const column = (a, b) => { let top = S.h, low = 0, sum = 0, n = 0; for (let x = max(0, floor((a - S.x) / S.k)); x < min(S.w, (b - S.x) / S.k); x++) for (let y = 0; y < S.h; y++) if (S.on[y * S.w + x]) { top = min(top, y); low = max(low, y + 1); sum += y + .5; n++; } return n ? [S.y + top * S.k, S.y + low * S.k, S.y + sum / n * S.k] : null; };
    const left = column(x0, x0 + all * .06), right = column(x1 - all * .06, x1), x = (x0 + x1) / 2, mid = column(x - all * .06, x + all * .06); if (!left || !right || !mid) return null; if (S.hung && abs(left[2] - right[2]) > all * .12) (S.hung > 0 ? right : left)[2] = (S.hung > 0 ? left : right)[2];
    let [top, low] = mid; if (low - top < all * .16) { let best = 1e9, line = mid[2]; for (let y = floor(top); y < low; y++) { const i = (min(p.h - 1, y) * p.w + floor(x)) * 4, v = p.d[i] + p.d[i + 1] + p.d[i + 2]; if (v < best) { best = v; line = y + .5; } } top = low = line; }          // lips that are shut meet in their darkest line
    const now = Object.assign({}, m, { from: [x0 - h.w * .012, left[2]], to: [x1 + h.w * .012, right[2]], top: [x, top], bottom: [x, low], ...edgesOf(beside(linedOf(S, L), h.w * .012), h.w * .012) }); softer(p, h.w, skins, now); if (!S.hung || !now.above) return now;
    /* Hair over one end of it: that end is the other one seen in a mirror, as long as it comes out near there. */
    const c = m.chin ? m.chin[0] : x, half = (S.hung > 0 ? c - x0 : x1 - c) + h.w * .012; if (half < all * .3 || abs(half * 2 - all) > all * .4) return now; const N = now.above.length, clean = (n) => (S.hung > 0 ? n < N / 2 : n >= N / 2), full = { above: now.above, below: now.below }, [l1, r1] = [c - half, c + half], where = (n) => c - half * Math.cos(Math.PI * n / (N - 1)), read = (l, q) => { const i = clamp(l.findIndex((v) => v[0] >= q), 1, N - 1), [a, b] = [l[i - 1], l[i]]; return a[1] + (b[1] - a[1]) * clamp((q - a[0]) / max(1e-6, b[0] - a[0])); };
    ['above', 'below'].forEach((k) => { now[k] = full[k].map((v, n) => { const q = where(n); return [q, read(full[k], clean(n) ? q : 2 * c - q)]; }); }); const y = (S.hung > 0 ? left : right)[2]; return Object.assign(now, { from: [l1, y], to: [r1, y], top: [c, top], bottom: [c, low] });
  }

  /* What a service draws again of the old mouth on bare skin, beside a smaller new one: the shine of the old lower lip under the new one, a faint shade where the old corners were. It lies
     where the old mouth was, and nothing else can be there: a mole was not seen in a mouth. Bits that hang together with more stay, as hair does. now: the new mouth, with its edges. */
  function restOfOld(p, face, skins, now) {
    const S = face.mouth && face.mouth.lined, h = face.head.w; if (!S || !skins.length || !now.above) return; const more = h * .03, x0 = max(0, floor(S.box[0] - more * 3)), y0 = max(0, floor(S.box[1] - more * 3)), x1 = min(p.w, ceil(S.box[2] + more * 3)), y1 = min(p.h, ceil(S.box[3] + more * 3)), w = x1 - x0, hh = y1 - y0, size = w * hh; if (w < 8 || hh < 8) return;
    const all = Array.from({ length: size }, (_, q) => q), dot = (q) => ((y0 + floor(q / w)) * p.w + x0 + q % w) * 4, next = (q) => [q % w ? q - 1 : -1, q % w < w - 1 ? q + 1 : -1, q - w, q + w].filter((o) => o >= 0 && o < size), off = (q, c) => hypot(p.d[dot(q)] - c[0], p.d[dot(q) + 1] - c[1], p.d[dot(q) + 2] - c[2]);
    const was = all.map((q) => { const a = floor((x0 + q % w - S.x) / S.k), b = floor((y0 + floor(q / w) - S.y) / S.k); return a >= 0 && b >= 0 && a < S.w && b < S.h && S.on[b * S.w + a] ? 1 : 0; }), old = grown(was, w, hh, max(1, round(more))), edge = (l, x) => { if (x <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (x <= l[i][0]) return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (x - l[i - 1][0]) / max(1e-6, l[i][0] - l[i - 1][0]); return l[l.length - 1][1]; };
    const inNew = (q) => { const x = x0 + q % w, y = y0 + floor(q / w); return x > now.from[0] && x < now.to[0] && y > edge(now.above, x) && y < edge(now.below, x); }, other = all.map((q) => (p.d[dot(q) + 3] < 128 || skins.every((c) => off(q, c) > 20) ? 1 : 0)), seen = other.slice(), gone = new Uint8Array(size); let some = false;
    all.forEach((q) => { if (!seen[q]) return; const part = [q], go = [q]; let out = 0, mine = 0; seen[q] = 0; while (go.length) { const c = go.pop(); if (!old[c]) out++; if (inNew(c)) mine++; next(c).forEach((o) => { if (seen[o]) { seen[o] = 0; go.push(o); part.push(o); } }); } if (!out && mine < part.length * .35) { some = true; part.forEach((o) => { gone[o] = 1; }); } });
    const left = other.map((v, q) => (v && !gone[q] ? 1 : 0)), lines = grown(left, w, hh, 2), flat = skins.length === 1, hole = grown(gone, w, hh, 2).map((v, q) => (v && !left[q] ? 1 : 0)), known = new Float32Array(size), colours = new Float32Array(size * 3); all.forEach((q) => { known[q] = !old[q] && !lines[q] && !inNew(q) ? 1 : 0; for (let c = 0; c < 3; c++) colours[q * 3 + c] = p.d[dot(q) + c]; }); if (!known.some(Boolean) || (!some && !flat)) return;
    /* In flat colours the shade goes too; where the skin is painted only what stands out as a bit of its own. */
    const light = all.filter((q) => known[q] && !other[q]).map((q) => p.d[dot(q)] + p.d[dot(q) + 1] + p.d[dot(q) + 2]).sort((a, b) => a - b), even = flat && light.length > 20 && light[floor(light.length * .9)] - light[floor(light.length * .1)] < 15, skin = healed(colours, known, w, hh);
    all.forEach((q) => { if (!hole[q] && !(even && old[q] && !lines[q] && !inNew(q))) return; for (let c = 0; c < 3; c++) p.d[dot(q) + c] = skin[q * 3 + c]; });
  }

  /* The face with what the drawing says about its mouth and its eyes: `room`, an oval or a box that holds all of it. */
  function withRooms(p, face) {
    const skins = skinsOf(p, face); if (!skins.length) return face; const S = mouthIn(p, face, skins), m = face.mouth, lined = S && linedOf(S, mouthIn(p, face, skins, 0));
    /* What was found may stop short of a thin tip: the corners are in it always. */
    const [a, b, c, d] = S ? [min(S.box[0], m.from[0], m.to[0]), min(S.box[1], m.from[1], m.to[1]), max(S.box[2], m.from[0], m.to[0]), max(S.box[3], m.from[1], m.to[1])] : [];
    return Object.assign({}, face, { eyes: face.eyes.map((e) => Object.assign({}, e, { room: wholeEye(p, face, e, skins) })), mouth: S ? Object.assign({}, face.mouth, { room: { x: (a + c) / 2, y: (b + d) / 2, w: (c - a) / 2, h: (d - b) / 2, turn: 0, box: true }, blot: lined, lined }) : face.mouth });
  }

  /* A drawn mouth from an earlier version may have been cut for less of the old one than is found now: what sticks out of it would be seen beside the new one. Then it gets skin there, made from the skin
     around, and lies over all of the old mouth like one that is drawn today. take: { at, patch }; face: with its rooms. Gives { at, patch }, or null when it covers all of it. */
  function overAll(p, face, take) {
    const S = face.mouth && face.mouth.lined, more = face.head.w * .03; if (!S) return null; const [a, b, tw, th] = take.at.map(round), lies = [S.box[0] - more, S.box[1] - more, S.box[2] + more, S.box[3] + more], x0 = max(0, floor(min(a, lies[0] - more))), y0 = max(0, floor(min(b, lies[1] - more))), x1 = min(p.w, ceil(max(a + tw, lies[2] + more))), y1 = min(p.h, ceil(max(b + th, lies[3] + more))), w = x1 - x0, h = y1 - y0, n = w * h, t = take.patch;
    const was = new Float32Array(n); for (let q = 0; q < n; q++) { const u = floor((x0 + q % w - S.x) / S.k), v = floor((y0 + floor(q / w) - S.y) / S.k); was[q] = u >= 0 && v >= 0 && u < S.w && v < S.h && S.on[v * S.w + u] ? 1 : 0; }
    const old = grown(was, w, h, max(1, round(more))), at = (q) => { const u = x0 + q % w - a, v = y0 + floor(q / w) - b; return u >= 0 && v >= 0 && u < t.w && v < t.h ? (v * t.w + u) * 4 : -1; }, on = Float32Array.from(was, (_, q) => { const i = at(q); return i < 0 ? 0 : t.d[i + 3] / 255; }); let bare = 0, all = 0; for (let q = 0; q < n; q++) if (was[q]) { all++; if (on[q] < .5) bare++; } if (bare <= all * .004) return null;
    /* Round the mouth only skin is laid over: an outline of the cheek or a strand of hair that comes near stays. */
    const close1 = grown(was, w, h, max(1, round(face.head.w * .008))), skins = skinsOf(p, face), known = new Float32Array(n), d = new Float32Array(n * 3), dot = (q) => ((y0 + floor(q / w)) * p.w + x0 + q % w) * 4; for (let q = 0; q < n; q++) { const i = dot(q), j = at(q), c = [0, 1, 2].map((k) => (on[q] > .97 ? t.d[j + k] : p.d[i + k])); for (let k = 0; k < 3; k++) d[q * 3 + k] = c[k]; const like = (v) => skins.some((s) => hypot(v[0] - s[0], v[1] - s[1], v[2] - s[2]) < 24); known[q] = (on[q] > .97 || !old[q]) && like(c) ? 1 : 0; if (old[q] && !close1[q] && !like([p.d[i], p.d[i + 1], p.d[i + 2]])) old[q] = 0; }
    const skin = healed(d, known, w, h), out = new Uint8ClampedArray(n * 4); for (let q = 0; q < n; q++) { const o = old[q], e = on[q], j = at(q), full = e + o * (1 - e); for (let k = 0; k < 3; k++) out[q * 4 + k] = full > 0 ? ((j < 0 ? 0 : t.d[j + k]) * e + skin[q * 3 + k] * o * (1 - e)) / full : 0; out[q * 4 + 3] = full * 255; }
    return { at: [x0, y0, w, h], patch: { w, h, d: out } };
  }

  /* ... and where that mouth is, looked for as in one that is drawn today: an earlier version took the teeth for skin and the mouth for lower than it is. Gives { mouth: its points, or null; left: the share of the old mouth that is still seen beside it, as a second one }. */
  function readAgain(p, face, take, small) {
    const m = face.mouth, t = take.patch, [a, b] = take.at.map(round); if (!m || !m.room || !take.mouth) return { mouth: null, left: 0 }; const flat = { w: p.w, h: p.h, d: new Uint8ClampedArray(p.d) };
    for (let v = 0; v < t.h; v++) for (let u = 0; u < t.w; u++) { const x = a + u, y = b + v; if (x < 0 || y < 0 || x >= p.w || y >= p.h) continue; const o = (y * p.w + x) * 4, i = (v * t.w + u) * 4, k = t.d[i + 3] / 255; for (let c = 0; c < 3; c++) flat.d[o + c] += (t.d[i + c] - flat.d[o + c]) * k; }
    const all = lipsRoom(m), room = m.room, y0 = min(all.y - all.h, room.y - room.h), y1 = max(all.y + all.h, room.y + room.h, take.mouth.chin ? take.mouth.chin[1] - face.head.h * .03 : 0), got = takenMouth(flat, face, skinsOf(p, face), { x: all.x, y: (y0 + y1) / 2, w: max(all.w, room.w), h: (y1 - y0) / 2 }, Object.assign({}, take.mouth, { guess: true })); if (got) delete got.guess; const S = m.lined;
    const beside = (now) => { let left = 0, n = 0, ends1 = 0, tips = 0; if (!S || !now.above) return 0; const skins = skinsOf(p, face), more = face.head.w * .02, mid = (S.box[0] + S.box[2]) / 2, wide = S.box[2] - S.box[0], edge = (l, x) => { const i = clamp(l.findIndex((v) => v[0] >= x), 1, l.length - 1), [c, d] = [l[i - 1], l[i]]; return c[1] + (d[1] - c[1]) * clamp((x - c[0]) / max(1e-6, d[0] - c[0])); };
      for (let q = 0; q < S.on.length; q++) if (S.on[q]) { const x = S.x + (q % S.w + .5) * S.k, y = S.y + (floor(q / S.w) + .5) * S.k, i = (clamp(floor(y), 0, p.h - 1) * p.w + clamp(floor(x), 0, p.w - 1)) * 4, bare = skins.some((c) => hypot(flat.d[i] - c[0], flat.d[i + 1] - c[1], flat.d[i + 2] - c[2]) <= 40), end = abs(x - mid) > wide * .36; n++; if (end) ends1++; if (bare) continue; if (end) tips++; if (x > now.from[0] - more && x < now.to[0] + more && y > edge(now.above, x) - more && y < edge(now.below, x) + more) continue; left++; }
    /* A small mouth has nothing at the corners of a grin: what is there is the old one, also where it runs into the new one. */
    return max(n ? left / n : 0, small && ends1 ? tips / ends1 : 0); };
    /* What the earlier one measured stays where it takes in more of what is drawn. */
    const was = beside(take.mouth), is = got ? beside(got) : was; return is > was + .05 ? { mouth: null, left: was } : { mouth: got, left: is };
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
