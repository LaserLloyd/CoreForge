  /* ---- From a picture, marks and sheets to a character ---- */

  /* A line colour that can be seen: the darkest of the feature, or a darker shade of the skin. */
  const inked = (t) => (hypot(...t.dark.map((v, i) => v - t.mid[i])) > 70 ? t.dark : t.mid.map((v) => v * .4));
  /* Mouths of our own for where none were drawn: a plain shape in the colours of the picture. */
  function ownMouths(b, tint, open) {
    const x = b.x + b.w / 2, y = b.y + b.h * .5, w = b.w / 2, line = hex(inked(tint)), lw = max(1.5, b.w * .035), k = (n) => round(n * 10) / 10, deep = hex(inked(tint).map((v, i) => v * .3 + [72, 24, 32][i] * .7)), tongue = hex([200, 96, 104].map((v, i) => v * .7 + tint.mid[i] * .3));
    const lips = (rx, up, down) => `M${k(x - rx)} ${k(y)}C${k(x - rx * .6)} ${k(y - up)} ${k(x + rx * .6)} ${k(y - up)} ${k(x + rx)} ${k(y)}C${k(x + rx * .7)} ${k(y + down)} ${k(x - rx * .7)} ${k(y + down)} ${k(x - rx)} ${k(y)}Z`;
    const hole = (rx, up, down, more = []) => ({ draw: [{ path: lips(rx, up, down), fill: deep }].concat(more, [{ path: lips(rx, up, down), stroke: line, width: lw }]) }), o = open, bow = (d) => ({ draw: [{ path: `M${k(x - w * .8)} ${k(y)}Q${k(x)} ${k(y + d)} ${k(x + w * .8)} ${k(y)}`, stroke: line, width: lw * 1.3 }] });
    const inner = (rx, d) => ({ path: `M${k(x - rx * .5)} ${k(y + d * .62)}Q${k(x)} ${k(y + d * .26)} ${k(x + rx * .5)} ${k(y + d * .62)}Q${k(x)} ${k(y + d * .82)} ${k(x - rx * .5)} ${k(y + d * .62)}Z`, fill: tongue }), row = (rx, up, d) => ({ path: `M${k(x - rx * .72)} ${k(y - up * .4)}L${k(x + rx * .72)} ${k(y - up * .4)}L${k(x + rx * .6)} ${k(y + d)}L${k(x - rx * .6)} ${k(y + d)}Z`, fill: '#fbf7f0' }); /* theme-lint: allow */
    return { closed: bow(w * .12), smile: bow(w * .5), frown: bow(-w * .35), small: hole(w * .6, w * .12, w * .42 * o), open: hole(w * .8, w * .2, w * 1.15 * o, [inner(w * .8, w * 1.15 * o)]), wide: hole(w, w * .16, w * .62 * o, [row(w, w * .16, w * .14 * o)]), round: hole(w * .42, w * .4 * o, w * .75 * o), teeth: hole(w * .75, w * .14, w * .4 * o, [row(w * .75, w * .14, w * .16 * o)]) };
  }
  /* A beak opens downwards: the picture's own beak stays, and a lower half comes out from behind it. */
  function lowerBeak(b, tint) {
    const k = (n) => round(n * 10) / 10, x = b.x + b.w / 2, y = b.y + b.h * .35, under = hex(tint.mid.map((v) => v * .82)), deep = hex([78, 26, 34]), cup = (w, end) => `M${k(x - w)} ${k(y)}L${k(x + w)} ${k(y)}C${k(x + w)} ${k(y + (end - y) * .7)} ${k(x + w * .45)} ${k(end)} ${k(x)} ${k(end)}C${k(x - w * .45)} ${k(end)} ${k(x - w)} ${k(y + (end - y) * .7)} ${k(x - w)} ${k(y)}Z`;
    const at = (drop, wide = .42) => { const end = b.y + b.h * (1 + drop); return { draw: [{ path: cup(b.w * wide, end), fill: under }, { path: cup(b.w * wide * .74, end - b.h * .13), fill: deep }] }; };
    return { closed: { draw: [] }, small: at(.2), open: at(.52), wide: at(.34, .46), round: at(.42, .34), teeth: at(.16) };
  }
  /* Our own closed eyes: one line each. `y` is where the lids close to, and SQUASH how flat the eyes get on the way: what is drawn shut is drawn taller by that. */
  const SQUASH = .3, tall = (y, at, v) => y + (at - y) / (1 - SQUASH * v);
  const ownShut = (boxes, tint, y0) => ({ draw: boxes.map((b) => { const k = (n) => round(n * 10) / 10, y = b.y + b.h * .62, q = (v) => k(tall(y0, v, 1)); return { path: `M${k(b.x + b.w * .04)} ${q(y - b.h * .06)}Q${k(b.x + b.w / 2)} ${q(y + b.h * .34)} ${k(b.x + b.w * .96)} ${q(y - b.h * .06)}`, stroke: hex(inked(tint)), width: max(1.5, b.w * .075) }; }) });

  /* build(picture, marks, sheets): { rig, slots }. rig.images hold { w, h, d }; slots say where each part came from:
     'drawn', 'own' (our plain shapes, or the picture itself), 'none', and why a sheet was turned down. */
  function build(p, marks, sheets = {}, templates = TEMPLATES, more = {}) {
    /* Brows that hair touches cannot be cut out whole: both stay in the face, which looks better than one in pieces. */
    const tied = marks.brows === 'present' && FEATURES.brows.some((k) => survey(p, pixels(tidy(marks.boxes[k]), p)).tied > .05);
    const T = templates[marks.template] || TEMPLATES['flat-front-face'], W = more.words || WORDS, why = (k, v) => fill(W[k], v), big = max(p.w, p.h), B = {}, images = {}, parts = [], slots = {}, here = (k) => marks[k] === 'present' && !(tied && k === 'brows'), key = more.key || keyColour(p);
    Object.keys(marks.boxes).forEach((k) => { B[k] = pixels(tidy(marks.boxes[k]), p); });
    if (here('eyes')) [['eyeL', 'browL'], ['eyeR', 'browR']].forEach(([e, b]) => { B[e] = reach(p, B[e], marks.brows === 'present' && B[b]); });
    const feats = Object.keys(FEATURES).filter(here), spots = feats.reduce((l, f) => l.concat(FEATURES[f].map((k) => B[k])), []), H = B.head, neck = marks.neck * p.h;
    const all5 = Object.keys(FEATURES).filter((k) => marks[k] === 'present').reduce((l, f) => l.concat(FEATURES[f].map((k) => B[k])), []), skip = (x, y) => all5.some((b) => inside(b, x * p.w, y * p.h, 1.5) > 0);

    // The face without its features: painted by the service, or closed over from its surroundings.
    let bare = copy(p), alpha = null; slots.base = { from: 'own' }; const seen = spots.map((b) => survey(p, b)), beak = T.lower && here('mouth') && !sheets.mouths; spots.forEach((b, n) => { if (!(beak && b === B.mouth)) smooth(bare, b, seen[n]); });
    if (sheets.base) {
      const k = keyed(sheets.base, key), f = k && fit(p, k, skip);
      if (!k) slots.base.why = why('whyFlat'); else if (f.off > .16) slots.base.why = why('whyOther');
      else {
        const L = laid(p, k, f); alpha = L; let ok = true;
        spots.forEach((b, at) => { if (beak && b === B.mouth) return;                                                           // its colours are moved to those of the picture, measured on a ring around the feature
          const off = [[], [], []]; around(b, p, 1.7, (x, y, i) => { const r = away(b, x, y); if (r > 1.35 && r < 1.7 && L.d[i + 3] > 250) for (let c = 0; c < 3; c++) off[c].push(p.d[i + c] - L.d[i + c]); });
          const d = off.map(middle); if (off[0].length < 8 || max(...d.map(abs)) > 60) { ok = false; return; }
          around(b, p, GROW, (x, y, i) => { if (seen[at].outer(x, y)) return; const a = inside(b, x, y, GROW) * L.d[i + 3] / 255; for (let c = 0; c < 3; c++) bare.d[i + c] = bare.d[i + c] * (1 - a) + (L.d[i + c] + d[c]) * a; });
        });
        slots.base.from = 'drawn'; if (!ok) slots.base.why = why('whyColours');
      }
    }

    // Head and body apart, when both can be seen whole.
    let split = false; slots.body = { from: 'own' }; if (!alpha && Object.keys(sheets).length) slots.body.why = why('whyFaceFirst');
    if (sheets.body && alpha) {
      const k = keyed(sheets.body, key), f = k && fit(p, k, (x, y) => y < marks.neck + .04);
      if (!k) slots.body.why = why('whyFlat'); else if (f.off > .2) slots.body.why = why('whyOtherBody');
      else {
        const L = laid(p, k, f); let full = 0; for (let i = 3; i < L.d.length; i += 4 * 17) if (L.d[i] > 128) full++;
        if (full / (L.d.length / 68) < .03) slots.body.why = why('whyNoBody');
        else {
          /* What hangs beside the neck (hair, ears) belongs to the head: only where there is a body does the head fade into it. */
          const head = copy(bare), soft = big * .025, is = new Float32Array(p.w * p.h), q = max(1, round(soft * .3)); for (let i = 0; i < is.length; i++) is[i] = L.d[i * 4 + 3] / 255;
          const near = (x, y) => { let n = 0; for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) n = max(n, is[clamp(y + v * q, 0, p.h - 1) * p.w + clamp(x + u * q, 0, p.w - 1)]); return n; };
          for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = (y * p.w + x) * 4, a = alpha.d[i + 3] / 255, low = y > neck - soft ? ramp(y, neck + soft, neck + soft * 3) * near(x, y) : 0; head.d[i + 3] = 255 * a * (1 - low); const o = y > neck - soft ? a * ramp(y, neck - soft, neck) * is[y * p.w + x] : 0; for (let c = 0; c < 3; c++) L.d[i + c] = L.d[i + c] * (1 - o) + p.d[i + c] * o; L.d[i + 3] = max(L.d[i + 3], 255 * o); }
          images.body = L; images.head = head; split = true; slots.body.from = 'drawn';
        }
      }
    }
    if (!split) images.head = bare;

    // A picture that stays in one piece moves little; the features on it move a little more, which gives it depth.
    const m = split ? T.head : { turn: .012, tilt: 1.8, nod: .012 }, pivot = [round(H.x + H.w / 2), round(split ? neck : p.h)], whole = [0, 0, p.w, p.h];
    if (split) parts.push({ id: 'body', tags: ['body'], pivot: [p.w / 2, p.h], z: 0, moves: { 'body.lean': { rotate: 1.6, x: big * .006 }, 'body.rise': { scaleY: .014 }, 'body.turn': { skewX: 1.2 }, breath: { scaleY: .008 } }, art: { image: 'body', at: whole } });
    parts.push({ id: 'head', tags: ['head'].concat(split ? [] : ['body']), parent: split ? 'body' : undefined, pivot, z: 10, moves: { 'head.turn': { x: big * m.turn }, 'head.tilt': { rotate: m.tilt }, 'head.nod': { y: big * m.nod }, 'body.lean': split ? {} : { x: big * .005 }, 'body.rise': split ? {} : { scaleY: .006 }, breath: { scaleY: split ? 0 : .006 } }, art: { image: 'head', at: whole } });
    const depth = (n) => ({ 'head.turn': { x: big * .008 * n }, 'head.nod': { y: big * .006 * n } });
    const add = (id, c) => { images[id] = c.img; return { image: id, at: c.at }; };
    /* The place of a drawn cell: scaled so that the first one is as wide as the feature. */
    const put = (id, cell, scale, x, y, up) => ({ image: id, crop: cell.crop, at: [x - cell.crop[2] * scale / 2, up ? y : y - cell.crop[3] * scale / 2, cell.crop[2] * scale, cell.crop[3] * scale].map((n) => round(n * 100) / 100) });

    /* Nothing of the open eye may be left on the face when lids are laid on it. A box that was drawn too small leaves some. */
    const leftOf = (b) => { const s = wider(bare, b); return s.skin ? s.found.filter(([x1, y1, x2, y2, n]) => n > 8 && !ringed(b, [s.X + x1, s.Y + y1, s.X + x2 + 1, s.Y + y2 + 1, n]) && away(b, s.X + (x1 + x2) / 2, s.Y + (y1 + y2) / 2) < 1.2) : []; }, unclean = here('eyes') && ['eyeL', 'eyeR'].some((k) => leftOf(B[k]).reduce((n, f) => n + f[4], 0) > B[k].w * B[k].h * .02);
    /* Whose is what where the boxes of an eye and its brow meet. */
    const not = {}; if (here('eyes') && here('brows')) [['eyeL', 'browL'], ['eyeR', 'browR']].forEach(([e, b]) => { const of = shareOut(p, bare, B[e], B[b]); not[e] = of(1); not[b] = of(2); });
    slots.eyes = { from: here('eyes') ? 'own' : 'none' };
    if (here('eyes')) {
      const l = B.eyeL, r = B.eyeR, x = min(l.x, r.x), y = min(l.y, r.y), all = { x, y, w: max(l.x + l.w, r.x + r.w) - x, h: max(l.y + l.h, r.y + r.h) - y }, two = blank(p.w, p.h);
      [l, r].forEach((b, n) => { const c = cut(p, bare, b, undefined, undefined, not[n ? 'eyeR' : 'eyeL']); for (let v = 0; v < c.img.h; v++) for (let u = 0; u < c.img.w; u++) { const i = ((v + c.at[1]) * p.w + u + c.at[0]) * 4, j = (v * c.img.w + u) * 4; if (c.img.d[j + 3] > two.d[i + 3]) for (let n = 0; n < 4; n++) two.d[i + n] = c.img.d[j + n]; } });
      const gx = floor(max(0, x - l.w * .2)), gy = floor(max(0, y - l.h * .2)), gw = min(p.w - gx, round(all.w + l.w * .4)), gh = min(p.h - gy, round(all.h + l.h * .4)), img = blank(gw, gh); for (let v = 0; v < gh; v++) img.d.set(two.d.subarray(((v + gy) * p.w + gx) * 4, ((v + gy) * p.w + gx + gw) * 4), v * gw * 4);
      const arts = { rest: add('eyes', { img, at: [gx, gy, gw, gh] }), shut: ownShut([l, r], shades(p, l), y + all.h * .62) }, swap = [[.6, 'shut']], moves = Object.assign(depth(1), { 'eyes.x': { x: l.w * .07 }, 'eyes.y': { y: l.h * .06 }, lids: { scaleY: -SQUASH } });
      const lid = (cell, s, v) => { const a = put('lids', cell, s, x + all.w / 2, y + all.h * .6), y0 = y + all.h * .62, t = tall(y0, a.at[1], v); a.at[3] = tall(y0, a.at[1] + a.at[3], v) - t; a.at[1] = t; return a; };
      if (sheets.eyes) {
        const { k, pair, c } = once(sheets.eyes, key, (k) => ({ k, pair: k && [onlyLids(k, 0), onlyLids(k, 1)], c: k && cells(k, 1, 2) })), shape = c && c[0].crop ? c[0].crop[2] / c[0].crop[3] : 0;
        if (!k) slots.eyes.why = why('whyFlat'); else if (!c[0].crop) slots.eyes.why = why({ empty: 'whyEyesEmpty', full: 'whyEyesFull', 'over the edge': 'whyEyesOver' }[c[0].why]); else if (!pair[0] || shape < all.w / all.h * .7) slots.eyes.why = why('whyNotPair'); else if (unclean) slots.eyes.why = why('whyStillOpen');
        else { images.lids = k; const s = all.w / c[0].crop[2]; arts.shut = lid(c[0], s, 1); slots.eyes.from = 'drawn'; if (pair[1] && c[1].crop && abs(c[1].crop[2] / c[0].crop[2] - 1) < .2 && c[1].crop[3] > c[0].crop[3]) { arts.half = lid(c[1], s, .5); swap.unshift([.3, 'half']); swap[1][0] = .7; } }
      }
      parts.push({ id: 'eyes', tags: ['eyes'], parent: 'head', pivot: [x + all.w / 2, y + all.h * .62], z: 30, moves, swap: { by: 'lids', at: swap }, arts });
    }
    slots.brows = { from: here('brows') ? 'own' : 'none' }; if (tied) slots.brows.why = why('whyHair');
    if (here('brows')) ['browL', 'browR'].forEach((id, n) => { const b = B[id], c = cut(p, bare, b, undefined, undefined, not[id]); if (c.full > .02) parts.push({ id, tags: ['brows'], parent: 'head', pivot: [b.x + b.w / 2, b.y + b.h / 2], z: 34, moves: Object.assign(depth(1), { 'brows.lift': { y: -H.h * .028 }, 'brows.tilt': { rotate: n ? -11 : 11, y: H.h * .008 } }), art: add(id, c) }); });
    slots.mouth = { from: here('mouth') ? 'own' : 'none' };
    if (here('mouth')) {
      const b = B.mouth, arts = beak ? lowerBeak(b, shades(p, b)) : ownMouths(b, shades(p, b), T.open || 1);
      if (beak) { const under = copy(p); smooth(under, b); parts.push({ id: 'beak', tags: ['beak'], parent: 'head', pivot: [b.x + b.w / 2, b.y], z: 33, art: add('beak', cut(p, under, b)) }); }
      else if (!marks.open) { arts.closed = add('mouth', cut(p, bare, b)); delete arts.smile; delete arts.frown; }
      if (sheets.mouths) {
        const read6 = once(sheets.mouths, key, (k) => { const c = k && cells(k, 3, 2); return { k, c, lips: c && c.map((q) => (q.crop ? lipsOf(k, q.crop) : null)) }; }), k = read6.k && copy(read6.k), c = read6.c && read6.c.slice(), scale = c && c[0].crop && b.w / c[0].crop[2]; let good = c ? c.filter((q) => q.crop).length : 0, lips = false;
        /* Outlined lips in about the tone of the skin, on a face whose own mouth is no more than a line. A beak has none. */
        const drawn = scale && good > 3 && !T.lower ? read6.lips : [], skin = shades(bare, b).mid, ringy = drawn.filter((l, n) => n && l && l.ring && l.light > grey(skin, 0) - 85);
        if (ringy.length > 2) { let own = 0, all = 0; around(b, p, 1.1, (x, y, i) => { if (far(p.d, i, [bare.d[i], bare.d[i + 1], bare.d[i + 2]]) < 24) return; all++; if (grey(p.d, i) > 45 && !faded(p.d, i, bare.d)) own++; }); lips = own < all * .2; }
        if (lips) { c.forEach((q, n) => { if (!q.crop || !drawn[n] || (n && ringy.indexOf(drawn[n]) < 0)) return; const got = n ? peel(k, q.crop, drawn[n]) : null; c[n] = (got && got.crop[2] * scale > b.w * .32 && got) || (n ? { why: 'lips' } : q); }); good = 1 + c.slice(1).filter((q) => q.crop).length; }
        if (!k) slots.mouth.why = why('whyFlat'); else if (!c[0].crop || good < 4) slots.mouth.why = why(lips ? 'whyLips' : 'whyFew', { n: good });
        else {
          /* A tongue in a shade of the key colour is the key's doing. */
          for (let i = 0; i < k.d.length; i += 4) if (k.d[i + 3] > 200) { const a = 1 - ramp(far(k.d, i, key), 110, 210); if (a > 0) for (let n = 0; n < 3; n++) k.d[i + n] += ([204, 100, 108][n] - k.d[i + n]) * a; }
          images.mouths = k; const s = scale, top = b.y + b.h / 2 - (lips ? 0 : c[0].crop[3] * s / 2);   // the upper lip stays where it is, the jaw drops
          MOUTHS.forEach((name, n) => { if (c[n].crop && !(name === 'closed' && !marks.open)) arts[name] = put('mouths', c[n], s, b.x + b.w / 2, name === 'closed' ? b.y + b.h / 2 : top, name !== 'closed'); });
          slots.mouth.from = 'drawn'; if (lips) slots.mouth.why = why('whyPeeled'); else if (good < 6) slots.mouth.why = why('whyOurs', { n: 6 - good });
        }
      }
      parts.push({ id: 'mouth', tags: ['mouth'], parent: 'head', pivot: [b.x + b.w / 2, b.y + b.h / 2], z: 32, width: b.w, moves: beak ? {} : depth(1.2), swap: { by: 'mouth' }, arts });
    }

    const room = min(p.w, p.h) * (split ? 1 : .94), w = clamp(H.w * 1.7, room * .5, room), x = split ? H.x + H.w / 2 : clamp(H.x + H.w / 2, w / 2 + big * .03, p.w - w / 2 - big * .03), y = split ? H.y + H.h * .56 : clamp(H.y + H.h * .56, w / 2 + big * .03, p.h - w / 2 - big * .03);
    const rig = { format: 'forge-rig', version: 1, name: String(more.name || '').slice(0, 80), author: '', license: '', origin: 'made with ThemeForge maker' + (Object.keys(sheets).length ? ', parts drawn by ' + (more.provider || 'an image model') : ''), template: marks.template, size: [p.w, p.h], focus: { x: round(x), y: round(y), w: round(w), face: round(H.w) }, style: 'smooth', backdrop: split && !clear(p) ? hex(rim(p).c) : undefined, features: { eyes: marks.eyes, brows: marks.brows, mouth: marks.mouth }, images, parts };
    return { rig, slots };
  }
