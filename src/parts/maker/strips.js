  /* ---- From drawn mouths and lids to strips, in the browser (docs/BETWEEN.md) ----
     The same work as forgeui/between/ does in Python: every take laid on the resting picture, cut to the lips, the chin and the jaw, the ways
     from shape to shape, one sheet for the mouth and one for the lids. `pair` draws what lies between two pictures. */

  const WAYS = [['shut', 'ajar'], ['shut', 'soft'], ['shut', 'teeth'], ['ajar', 'teeth'], ['ajar', 'wide'], ['ajar', 'open'], ['ajar', 'soft'], ['wide', 'open'], ['teeth', 'wide'], ['open', 'soft'], ['soft', 'round']];
  const WITHOUT = { ajar: [['shut', 'open'], ['shut', 'wide'], ['teeth', 'open'], ['wide', 'round']], soft: [['shut', 'round'], ['open', 'round'], ['teeth', 'round'], ['ajar', 'round']] };
  /* How far a picture may be from what its neighbours say: measured by eye on 40 pairs (forgeui/between/strips.py). */
  const TORN = { film: 48, rife: 65 }, TORN_LID = 75;
  const waysOf = (keys) => WAYS.concat(...Object.keys(WITHOUT).filter((k) => !keys.includes(k)).map((k) => WITHOUT[k])).filter(([a, b]) => keys.includes(a) && keys.includes(b));
  const smoothly = (v) => { const k = clamp(v); return k * k * (3 - 2 * k); };

  function blurred(a, w, h, s) {
    const r = max(1, round(s * 4)), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), all = k.reduce((x, y) => x + y, 0); let from = a;
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const out = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let sum = 0; for (let i = -r; i <= r; i++) sum += from[clamp(y + i * dy, 0, h - 1) * w + clamp(x + i * dx, 0, w - 1)] * k[i + r]; out[y * w + x] = sum / all; } from = out; }
    return from;
  }
  const inkOf = (c) => c.getContext('2d', { willReadFrequently: true });
  const sheetOf = (p) => { const c = canvasOf(p.w, p.h), g = inkOf(c), m = g.createImageData(p.w, p.h); m.data.set(p.d); g.putImageData(m, 0, 0); return c; };
  /* A part of a canvas, w by h, as dots. */
  function cutOf(c, [x, y, w, h], W = w, H = h) { const out = canvasOf(W, H), g = inkOf(out); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, w, h, 0, 0, W, H); return { w: W, h: H, d: g.getImageData(0, 0, W, H).data }; }

  /* The lips, the chin and the line of the jaw, and no cheek; `cover` is how far the takes reach at all. */
  function lipsAndJaw({ w, h }, face, chins, cover) {
    const m = face.mouth, half = max(1, span(m.from, m.to) / 2), [mx, my] = between(m.from, m.to), ax = (m.to[0] - m.from[0]) / (2 * half), ay = (m.to[1] - m.from[1]) / (2 * half), chin = max(half * .6, m.chin[1] - my), lowest = max(chin, ...chins.map((y) => y - my)), out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!cover[i]) continue; const across = abs((x - mx) * ax + (y - my) * ay), down = (y - my) * ax - (x - mx) * ay, grown = smoothly((down - .06 * chin) / (.58 * chin)), wide = half * 1.22 + grown * max(half * 1.4, min(half * 2.7, face.head.w * .5 - half * 1.22)); out[i] = (1 - smoothly((across - wide) / (half * .64))) * smoothly((down + chin * .52) / (chin * .22)) * (1 - smoothly((down - lowest - chin * .3) / (chin * .4))) * cover[i]; }
    return out;
  }

  /* One group of patches; frame 0 is the resting picture itself. */
  function stripOf(rest, takes, names, first, mask, tool) {
    const { w, h } = rest; let x0 = w, y0 = h, x1 = 0, y1 = 0; mask.forEach((v, i) => { if (v > .008) { const x = i % w, y = floor(i / w); x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x + 1); y1 = max(y1, y + 1); } }); if (x1 <= x0) return null;
    const box = [x0, y0, x1 - x0, y1 - y0], room = round(max(box[2], box[3]) * .1), dx = room + floor(max(0, round((box[3] + 2 * room) * .75) - box[2] - 2 * room) / 2), dy = room + floor(max(0, round((box[2] + 2 * room) * .75) - box[3] - 2 * room) / 2), view = [max(0, x0 - dx), max(0, y0 - dy)]; view.push(min(w, x1 + dx) - view[0], min(h, y1 + dy) - view[1]);
    /* The size a network works at: in steps of 64, the longer side 384 to 512. */
    const k = min(512, max(384, view[2], view[3])) / max(view[2], view[3]), net = [Math.ceil(view[2] * k / 64) * 64, Math.ceil(view[3] * k / 64) * 64];
    const lay = (name) => { const c = canvasOf(w, h), g = inkOf(c); g.drawImage(rest.c, 0, 0); if (name) { const t = takes[names[name]]; g.drawImage(t.i, ...t.at); } return c; }, seen = (c) => { const o = canvasOf(...net), g = inkOf(o); g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, ...net); g.imageSmoothingQuality = 'high'; g.drawImage(c, ...view, 0, 0, ...net); return { w: net[0], h: net[1], d: g.getImageData(0, 0, ...net).data, c: o }; };        /* theme-lint: allow */
    const where = cutOf(sheetOf({ w, h, d: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : mask[i >> 2] * 255)) }), view, ...net), weight = Float32Array.from({ length: net[0] * net[1] }, (_, i) => where.d[i * 4] / 255), frames = [cutOf(lay(), box)], small = [seen(lay())], keys = { [first]: 0 }, notes = []; let ways = [];
    Object.keys(names).forEach((n) => { const c = lay(n); keys[n] = frames.length; frames.push(cutOf(c, box)); small.push(seen(c)); });
    const apart = (a, b) => { const d = new Float32Array(weight.length); for (let i = 0; i < d.length; i++) if (weight[i]) d[i] = (abs(a.d[i * 4] - b.d[i * 4]) + abs(a.d[i * 4 + 1] - b.d[i * 4 + 1]) + abs(a.d[i * 4 + 2] - b.d[i * 4 + 2])) / 3 * weight[i]; const s = blurred(d, ...net, 2.5 * net[1] / 384).sort(); return s[min(s.length - 1, round(s.length * .997))]; };
    const read = async (url) => { const c = canvasOf(...net), g = inkOf(c); g.drawImage(await image(url), 0, 0, ...net); return { w: net[0], h: net[1], d: g.getImageData(0, 0, ...net).data, c }; };
    /* What a network drew, as a frame of this strip. A cut-out has its cover from both ends, mixed: behind it is no colour a network could know. */
    const back = (p, a, b, t) => { const f = cutOf(p.c, [(box[0] - view[0]) * net[0] / view[2], (box[1] - view[1]) * net[1] / view[3], box[2] * net[0] / view[2], box[3] * net[1] / view[3]], box[2], box[3]); for (let i = 0; i < f.d.length; i += 4) { const c = a.d[i + 3] * (1 - t) + b.d[i + 3] * t; if (c < 250) for (let q = 0; q < 3; q++) f.d[i + q] = (f.d[i + q] - 128 * (1 - c / 255)) / max(.05, c / 255); f.d[i + 3] = c; } return f; };
    const near = new Map();
    async function draw(a, b, limits, order, take) {
      const i = keys[a], j = keys[b];
      for (const by of order.filter((n) => tool.nets.includes(n))) {
        const ask = async (x, y, count, who) => Promise.all((await tool.pair({ first: x.c.toDataURL('image/png'), last: y.c.toDataURL('image/png'), count, by: who, signal: tool.signal })).map(read)), got = await ask(small[i], small[j], 3, by), row = [small[i], ...got, small[j]]; let off = 0;
        for (const n of [1, 2, 3]) off = max(off, apart((await ask(row[n - 1], row[n + 1], 1, tool.nets.includes('rife') ? 'rife' : 'film'))[0], row[n])); if (off > limits[by]) { if (!near.has(b) || near.get(b).off > off / limits[by]) near.set(b, { off: off / limits[by], a, got }); continue; }
        const from = frames.length; take.forEach((n) => { frames.push(back(got[n], frames[i], frames[j], (n + 1) / 4)); small.push(got[n]); }); ways.push([a, b, [i, ...take.map((_, n) => from + n), j]]); return true;
      }
      return false;
    }
    /* No way leads from rest to any key, as with solid black lips that open on teeth: the one that was torn least, when it is nearly whole; else at once to the
       nearest key, as in much hand-drawn animation. */
    function leap() {
      const [b, best] = Array.from(near).filter(([, v]) => v.a === first).sort((x, y) => x[1].off - y[1].off)[0] || [];
      if (best && best.off <= 1.2) { const i = 0, j = keys[b], from = frames.length; best.got.forEach((p, n) => { frames.push(back(p, frames[i], frames[j], (n + 1) / 4)); small.push(p); }); ways.push([first, b, [i, from, from + 1, from + 2, j]]); return; }
      const others = Object.keys(keys).filter((n) => n !== first), far = (n) => { let sum = 0; for (let q = 0; q < weight.length; q += 7) sum += weight[q] * abs(small[keys[n]].d[q * 4] - small[0].d[q * 4]); return sum; }; if (others.length) { const to = others.sort((x, y) => far(x) - far(y))[0]; ways.push([first, to, [0, keys[to]]]); }
    }
    const reach = () => { const got = new Set([first]); for (let more = true; more;) { more = false; ways.forEach(([a, b]) => { if (got.has(a) !== got.has(b)) { got.add(a); got.add(b); more = true; } }); } return got; };
    /* Only what can be reached, numbered anew in the order of the ways. */
    function tidy() {
      const got = reach(); Object.keys(keys).forEach((n) => { if (!got.has(n)) { notes.push(n); delete keys[n]; } }); const order = [0].concat(Array.from(new Set(Object.values(keys).concat(...ways.map((q) => q[2])))).filter((i) => i).sort((a, b) => a - b)), now = new Map(order.map((i, n) => [i, n]));
      [frames, small].forEach((l) => l.splice(0, l.length, ...order.map((i) => l[i]))); Object.keys(keys).forEach((n) => { keys[n] = now.get(keys[n]); }); ways = ways.map(([a, b, l]) => [a, b, l.map((i) => now.get(i))]);
    }
    /* Frames of different ways that look alike: there the mouth may change over. */
    function links() {
      const at = []; for (let y = 0; y < net[1]; y += 3) for (let x = 0; x < net[0]; x += 3) if (weight[y * net[0] + x] > .5) at.push((y * net[0] + x) * 4); const off = (i, j) => at.reduce((s, q) => s + abs(small[i].d[q] - small[j].d[q]) + abs(small[i].d[q + 1] - small[j].d[q + 1]) + abs(small[i].d[q + 2] - small[j].d[q + 2]), 0) / at.length / 3, pairs = ways.flatMap(([, , l]) => l.slice(1).map((n, i) => [l[i], n])), near = new Set(pairs.map(([a, b]) => min(a, b) + ' ' + max(a, b))), most = middle(pairs.map(([a, b]) => off(a, b))), out = [];
      for (let i = 0; i < small.length; i++) for (let j = i + 1; j < small.length; j++) if (!near.has(i + ' ' + j) && off(i, j) < most) out.push([i, j]); return out;
    }
    function write(size, quality) {
      const q = min(1, size / box[2]), cw = max(2, round(box[2] * q)), ch = max(2, round(box[3] * q)), n = frames.length, across = min(n, max(1, min(floor(16000 / cw), Math.ceil(Math.sqrt(n * ch / cw))))), c = canvasOf(cw * across, ch * Math.ceil(n / across)), g = inkOf(c); g.imageSmoothingQuality = 'high';
      frames.forEach((f, i) => { const d = new Uint8ClampedArray(f.d); for (let y = 0; y < box[3]; y++) for (let x = 0; x < box[2]; x++) d[(y * box[2] + x) * 4 + 3] *= mask[(y + y0) * w + x + x0]; g.drawImage(sheetOf({ w: box[2], h: box[3], d }), i % across * cw, floor(i / across) * ch, cw, ch); });
      return { url: c.toDataURL('image/webp', quality), strip: { cell: [cw, ch], count: n, at: box, keys, ways } };
    }
    return { keys, get ways() { return ways; }, frames, notes, draw, leap, reach, tidy, links, write };
  }

  /* A drawn "oh" that opens nearly as far as the "ah" pops out of calm talk: then the way to it ends early, at the last frame that is small enough. */
  function partWay(s, lips, names, rest) {
    const to = s.ways.filter(([, b]) => b === 'round'), gap = (n) => (n === 'shut' ? span(rest.top, rest.bottom) : lips[names[n]].gap), most = names.open ? gap('open') * ROUND_MOST : 0; if (to.length !== 1 || !most || gap('round') <= most) return;
    const [a, , l] = to[0], last = l.length - 1; let n = last; while (n > 1 && gap(a) + (gap('round') - gap(a)) * n / last > most) n--; l.length = n + 1; s.keys.round = l[n];
  }

  /* stripsFrom({ size, base, face, takes, images }, tool): the strips of a character and their sheets. takes: by their own names, `ajar`, `soft` and `half`
     too. tool: { pair, nets, signal, onStep(done, count) }. Gives { strips, images, notes }; null when there is nothing to make them of. */
  async function stripsFrom(all, tool) {
    const [w, h] = all.size, rest = { w, h, c: canvasOf(w, h) }; inkOf(rest.c).drawImage(await image(all.base), 0, 0, w, h); const out = { strips: {}, images: {}, notes: [] }, mouths = {}, lids = {}, load = async (group) => { const got = {}; for (const [n, t] of Object.entries(all.takes[group] || {})) got[n] = { i: await image(all.images[t.image]), at: t.at, chin: t.mouth && t.mouth.chin, gap: t.mouth && t.mouth.top ? span(t.mouth.top, t.mouth.bottom) : 0 }; return got; };
    const lips = await load('mouth'), eyes = await load('eyes'), looks = await load('looks'), glad = looks.happy ? ['laugh', 'happy'].filter((n) => looks[n]) : []; ['ajar', 'open', 'wide', 'teeth', 'soft', 'round'].forEach((n) => { const t = lips[n] ? n : n === 'ajar' && lips.small ? 'small' : ''; if (t) mouths[n] = t; }); if (eyes.half) lids.half = 'half'; if (eyes.shut) lids.down = 'shut';
    let small = [];
    const cover = (takes, names) => { const c = canvasOf(w, h), g = inkOf(c); g.globalCompositeOperation = 'lighten'; let most = new Float32Array(w * h); names.forEach((n) => { g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; g.drawImage(takes[n].i, ...takes[n].at); const d = g.getImageData(0, 0, w, h).data; for (let i = 0; i < most.length; i++) most[i] = max(most[i], d[i * 4 + 3] / 255); }); const wide = new Float32Array(w * h); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { let m = 0; for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) m = max(m, most[(y + v) * w + x + u]); wide[y * w + x] = m; } const soft = blurred(wide, w, h, 3); const out = soft.map((v, i) => smoothly(min(v, most[i] * 4))); (all.face.keeps || []).forEach(([x, y, r]) => { for (let v = max(0, floor(y - r - 6)); v < min(h, y + r + 6); v++) for (let u = max(0, floor(x - r - 6)); u < min(w, x + r + 6); u++) out[v * w + u] *= clamp((hypot(u - x, v - y) - r) / 6); }); return out; };
    const halves = lids.half ? [['up', 'half'], ['half', 'down']] : [['up', 'down']], ways = waysOf(['shut'].concat(Object.keys(mouths))), count = (Object.keys(mouths).length ? ways.length : 0) + (lids.down ? halves.length : 0) + glad.length; let done = 0; const step = () => { done++; if (tool.onStep) tool.onStep(done, count); if (tool.signal && tool.signal.aborted) throw new DOMException('stopped', 'AbortError'); };
    if (Object.keys(mouths).length && all.face.mouth) {
      const names = Object.values(mouths), s = stripOf(rest, lips, mouths, 'shut', all.face.drawn ? cover(lips, names) : lipsAndJaw(rest, all.face, names.map((n) => (lips[n].chin || [0, 0])[1]), cover(lips, names)), tool);
      if (s) {
        for (const [a, b] of ways) { await s.draw(a, b, TORN, ['film', 'rife'], [0, 1, 2]); step(); } for (const n of Object.keys(mouths)) if (!s.reach().has(n)) for (const other of s.reach()) if (await s.draw(other, n, TORN, ['film', 'rife'], [0, 1, 2])) break;
        small = s.ways.filter(([a]) => a === 'shut').map(([, b]) => b); if (s.ways.length && s.reach().size === 1) s.leap(); partWay(s, lips, mouths, all.face.mouth); s.tidy(); out.notes.push(...s.notes);
        if (s.frames.length > 1) { const { url, strip } = s.write(420, .82); out.images['strip-mouth'] = url; out.strips.mouth = Object.assign({ sheet: 'strip-mouth' }, strip, { links: s.links() }); }
      }
    }
    if (lids.down) {
      const s = stripOf(rest, eyes, lids, 'up', cover(eyes, Object.values(lids)), tool);
      /* In the middle between two lids the iris shines through, whoever draws it: only the first and the last are taken. Better a lid that jumps than one that melts. */
      if (s) { for (const [a, b] of halves) { if (!(await s.draw(a, b, { film: TORN_LID, rife: TORN_LID }, ['rife', 'film'], [0, 2]))) s.ways.push([a, b, [s.keys[a], s.keys[b]]]); step(); } s.tidy(); const { url, strip } = s.write(420, .82); out.images['strip-lids'] = url; out.strips.lids = Object.assign({ sheet: 'strip-lids' }, strip); }
    }
    /* A smile that shows teeth is reached over the quiet laugh, when there is one: so teeth do not fade in through lips. */
    const mood = async (over) => {
      const takes = Object.assign({}, looks, over && { [over]: lips[mouths[over] || over] }), keys = (over ? [over] : []).concat(glad), s = stripOf(rest, takes, Object.fromEntries(keys.map((n) => [n, n])), 'rest', cover(takes, keys), tool), line = ['rest', ...keys]; if (!s) return false;
      let whole = true; for (let i = 1; i < line.length; i++) { whole = await s.draw(line[i - 1], line[i], TORN, ['film', 'rife'], [0, 1, 2]) && whole; if (!over) step(); } if (!whole && line.length > 2) await s.draw('rest', 'happy', TORN, ['film', 'rife'], [0, 1, 2]);
      s.tidy(); if (!('happy' in s.keys)) return false; const { url, strip } = s.write(420, .82); out.images['strip-happy'] = url; out.strips.happy = Object.assign({ sheet: 'strip-happy' }, strip); return true;
    };
    /* Where that is torn, over a small open mouth of the speech: solid dark lips cannot open on a row of teeth in one go. */
    if (glad.length && !await mood()) for (const n of small.concat(lips.smile ? ['smile'] : [])) if (await mood(n)) break;
    return Object.keys(out.strips).length ? out : null;
  }
