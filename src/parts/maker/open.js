  /* ---- A character that is there already, taken back in ----
     The file has all that is seen: the picture, the points, the drawn faces as the patches they became, the parts of a chest. What was drawn for it stays as it is in there,
     until somebody has it drawn again. What a file cannot say by itself lies in `rig.maker`, which the stage does not read:
     { version, face, set, view, extras, style, photo, mouths, first, source, whole }. first: the character before it was drawn in another look. photo: somebody said that it is one; mouths: 1 from when a drawn mouth is covered whole. source: the picture before something was taken off it; whole: the picture this one is a part of, with
     `from`, where it lies in that. Characters without it, made before, are read from what is there. */
  const ofChest = (s) => (s.over || []).some((n) => /^chest(-\d)?$/.test(n));
  const MAKING = 1, WHOLE_MOST = 1536;
  const faceArt = (rig) => { for (const part of rig.parts) for (const k of Object.keys(part.arts)) { const a = part.arts[k]; if (a.face && a.image) return { part, art: a }; } return null; };

  /* opened(rig) → all that the tool needs, or a fault that says why not. */
  async function opened(given) {
    const { rig } = UI.stage.check(JSON.parse(JSON.stringify(given))), at = faceArt(rig); if (!at) throw fault('notOpen'); const { part, art } = at, f = art.face, M = plain(rig.maker) && rig.maker.version === MAKING ? rig.maker : {}, [w, h] = [art.at[2], art.at[3]].map(round);
    const shown = (url) => image(url), draw = async (g, a) => { g.drawImage(await shown(rig.images[a.image]), a.at[0] - art.at[0], a.at[1] - art.at[1], a.at[2], a.at[3]); }, first = await shown(rig.images[art.image]), W = first.naturalWidth, H = first.naturalHeight; if (abs(W - w) > 1 || abs(H - h) > 1) throw fault('notOpen');
    /* As it looks at rest: the picture with all on it that was taken off it. */
    const flat = canvasOf(w, h), g = flat.getContext('2d', { willReadFrequently: true }), mine = (q) => (q.arts.rest && q.arts.rest.image ? q.arts.rest : null), loose = rig.parts.filter((q) => /^loose-\d+$/.test(q.id) && mine(q)), worn = rig.parts.filter((q) => mine(q) && mine(q).with === part.id).sort((a, b) => a.z - b.z);
    for (const q of loose) await draw(g, mine(q)); g.drawImage(first, 0, 0, w, h); for (const q of worn) await draw(g, mine(q));
    const seen = pixelsOf(flat, max(w, h)), cut = clear(seen), p = M.source ? pixelsOf(await shown(M.source), max(w, h)) : seen; if (p.w !== w || p.h !== h) throw fault('notOpen');
    const alpha = cut && M.set && !M.set.cutout ? null : cut ? Float32Array.from({ length: w * h }, (_, k) => seen.d[k * 4 + 3] / 255) : null;
    const bare = (e) => ({ from: e.from, to: e.to, up: e.up, down: e.down, iris: e.iris || between(e.from, e.to), brow: e.brow || [(e.up[0] + e.from[0] + e.to[0]) / 3, e.up[1] - span(e.from, e.to) * .5] }), m = f.mouth && (({ inside, tongue, teeth, open, ...more }) => more)(f.mouth);
    const face = M.face || JSON.parse(JSON.stringify({ head: f.head, neck: f.neck, eyes: f.eyes.map(bare), mouth: m || null }));
    /* What else moves, each at its old place in the list, because its pictures are named after that. */
    const list = [], nr = (q) => +/\d+$/.exec(q.id)[0], halves = (f.soft || []).filter((s) => s.half && s.group === 'chest');
    const sheets = {}; for (const q of loose) { const a = mine(q), c = canvasOf(round(a.at[2]), round(a.at[3])); c.getContext('2d').drawImage(await shown(rig.images[a.image]), 0, 0, c.width, c.height); const d = pixelsOf(c, max(c.width, c.height)); sheets[nr(q)] = { box: a.at.map(round), cover: Float32Array.from({ length: d.w * d.h }, (_, k) => d.d[k * 4 + 3] / 255) }; }
    const looseAt = (q) => { const a = mine(q).at; return { at: q.pivot.slice(), tip: [a[0] + a[2] / 2, a[1] + a[3] / 2], wide: max(a[2], a[3]) / 2, how: q.lag ? 'sways' : 'stays' }; }, topAt = (q) => { const a = mine(q).at, by = rig.parts.find((x) => x.id === q.parent); return { at: [a[0] + a[2] / 2, a[1] + a[3] / 2], wide: a[2] / 2, ratio: a[2] / a[3], how: q.lag ? 'sways' : Object.keys(q.moves).length ? 'bounces' : by && Object.keys(by.moves).length ? 'goes' : 'stays' }; };
    const tops = rig.parts.filter((q) => /^top-\d+$/.test(q.id) && mine(q)), from = M.extras || [];
    loose.forEach((q) => { const n = nr(q); list[n] = Object.assign(looseAt(q), from[n], { loose: { box: sheets[n].box, cover: sheets[n].cover }, sheet: rig.images[mine(q).image], lies: mine(q).at }); });
    tops.forEach((q) => { const n = nr(q); list[n] = Object.assign(topAt(q), from[n], { url: rig.images[mine(q).image] }); });
    const chest = from.find((x) => x && x.pair) || (halves.length === 2 && { pair: halves.map(({ at: c, size, anchor }) => Object.assign({ at: c, size }, anchor ? { anchor } : {})), how: 'chest' }), worn1 = worn.filter((q) => /^(chest-\d+|top|worn-\d+)$/.test(q.id));
    const rest = f.bones.map(({ at: a, tip, wide, how, name, soft, piece, from: o, spring, wide2 }) => Object.assign({ at: a, tip, wide, how }, name || soft || piece || spring || wide2 ? { more: { name, soft, piece, from: o, spring, wide2 } } : {})), put = (x) => { let n = 0; while (list[n]) n++; list[n] = x; };
    if (chest) { const n = from.findIndex((x) => x && x.pair), x = JSON.parse(JSON.stringify(Object.assign({ first: JSON.stringify(chest.pair) }, chest))); if (x.how === 'chest' && halves.length) { if (x.meet === 'auto') { const lies = f.soft.find((s) => s.group === 'chest' && s.half); x.met = { of: JSON.stringify(shapesOf(x.pair)), as: lies && lies.front ? ['left', 'right'][lies.front - 1] : 'line' }; } x.sign = chestSign(x); x.apart = { soft: f.soft.filter((s) => s.group === 'chest' || (s.cloth && ofChest(s))), mask: rig.images['top-mask'] || '', parts: worn1.map((q) => ({ name: q.id, at: mine(q).at, url: rig.images[mine(q).image] })) }; } if (n >= 0 && !list[n]) list[n] = x; else put(x); } rest.forEach(put);
    /* The drawn faces. A patch lies on the picture where its `at` says. */
    const pieces = []; for (const group of Object.keys(f.takes || {})) for (const as of Object.keys(f.takes[group])) { const t = f.takes[group][as], k = /^take-/.test(t.image) ? t.image.slice(5) : as; if (!PIECES[k]) continue; const c = canvasOf(round(t.at[2]), round(t.at[3])); c.getContext('2d').drawImage(await shown(rig.images[t.image]), 0, 0, c.width, c.height); pieces.push({ k, url: rig.images[t.image], take: Object.assign({}, t, { group, wrong: null, spots: pieces.length ? [] : f.keeps || [], patch: pixelsOf(c, max(c.width, c.height)) }) }); }
    const behind = rig.parts.find((q) => q.id === 'scene' && mine(q)); if (behind) { const a = mine(behind), i = await shown(rig.images[a.image]), same = abs(a.at[2] - w) < 1 && abs(a.at[3] - h) < 1 && abs(a.at[0]) < 1; pieces.push({ k: 'scene', url: rig.images[a.image], take: { group: 'scene', wrong: null }, room: same ? pixelsOf(i, max(w, h)) : null }); }
    /* What the maker knows nothing of comes along as it is: other soft parts, pieces in front, parts and words of somebody else. */
    const known = new Set([part, behind].concat(loose, worn1, tops, rig.parts.filter((q) => /^(by|on)-\d+$/.test(q.id)))), strange = rig.parts.filter((q) => !known.has(q)), lent = {}; strange.forEach((q) => Object.values(q.arts).forEach((a) => { if (a.image) lent[a.image] = rig.images[a.image]; }));
    const also = {}; ['gravity', 'front', 'back', 'pieces'].forEach((k) => { if (f[k] && f[k].length) also[k] = f[k]; }); [].concat(f.front || [], f.back || []).forEach((q) => { if (q.mask) lent[q.mask] = rig.images[q.mask]; }); if (f.pieces) lent[f.pieces] = rig.images[f.pieces];
    const soft = (f.soft || []).filter((s) => !chest || !(s.group === 'chest' || (s.cloth && ofChest(s)))); soft.forEach((s) => [s.mask, s.cover && s.cover.mask].concat((s.rides || []).map((q) => q.mask)).forEach((k) => { if (k) lent[k] = rig.images[k]; }));
    const around = {}; Object.keys(rig).forEach((k) => { if (!['format', 'version', 'name', 'size', 'focus', 'shape', 'views', 'features', 'images', 'parts', 'maker'].includes(k)) around[k] = rig[k]; });
    const strips = f.strips && Object.keys(f.strips).length ? { strips: f.strips, images: Object.fromEntries(Object.values(f.strips).map((s) => [s.sheet, rig.images[s.sheet]])) } : null;
    return {
      rig, p, alpha, picture: rig.images[art.image], face, list: list.filter(Boolean), pieces, strips, source: M.source || '', whole: M.whole || '', from: M.from || null, was: { eyes: f.eyes, mouth: f.mouth }, drawn: f.drawn, style: M.style || (f.drawn ? 'drawn' : ''), photo: !!M.photo, first: plain(M.first) && M.first.images ? M.first : null, early: !M.mouths, keep: f.keep || '', rest: { around, also, soft, parts: strange, images: lent },
      set: Object.assign({ eyes: f.eyes.length > 0, mouth: !!f.mouth, teeth: !!(f.mouth && f.mouth.teeth), open: f.mouth ? f.mouth.open : 1, bends: f.speaks !== 'still', cutout: cut, shows: 0 }, M.set), view: Object.assign({ name: '', on: false, hand: true, from: 0, look: null }, M.view), kept: { focus: rig.focus, shape: rig.shape === 'full' ? 'full' : 'circle' }
    };
  }
  /* The colours of the lids and of the mouth's inside were read from the picture as it came; they stay as long as the points are where they were. */
  function colouredAs(face, was) {
    const k = (v) => (v ? v.map((n) => round(n * 10) / 10).join() : ''), alike = (a, b, keys) => keys.every((q) => k(a[q]) === k(b[q])); face.eyes.forEach((e, n) => { const o = was.eyes[n]; if (o && alike(e, o, ['from', 'to', 'up', 'down'])) { e.lid = o.lid; e.lash = o.lash; } });
    if (face.mouth && was.mouth && alike(face.mouth, was.mouth, ['from', 'to', 'top', 'bottom'])) ['inside', 'tongue'].forEach((q) => { face.mouth[q] = was.mouth[q]; });
  }
