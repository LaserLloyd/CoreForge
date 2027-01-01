  /* ---- The package: checked whole before anything of it is used ---- */

  const FORMAT = 'forge-rig', VERSION = 1;
  const MAX = { text: 12e6, parts: 160, shapes: 1500, path: 20000, images: 60, clips: 200, keys: 4000, rows: 512, dots: 64e6 };
  /* What turns an older package into the next version: MIGRATE[1] = (rig) => rig as version 2. */
  const MIGRATE = {};
  const SHAPES = ['closed', 'smile', 'frown', 'small', 'open', 'wide', 'round', 'teeth'];
  /* Other pictures of a head that is bent, by what they show. */
  const TAKES = { mouth: SHAPES.filter((k) => k !== 'closed').concat('soft'), eyes: ['shut', 'half'], looks: ['happy', 'laugh', 'relaxed', 'sad', 'concerned', 'surprised', 'angry'], turns: ['left', 'right'] };
  const MOVES = ['x', 'y', 'rotate', 'scaleX', 'scaleY', 'skewX', 'opacity'];
  const LIMIT = { x: .3, y: .3, rotate: 60, scaleX: .6, scaleY: .95, skewX: 20, opacity: 1 };

  /* check(rig): a clean copy and what was wrong with it. Throws when nothing can be shown.
     What it does not know stays in the copy, so an older kit does not eat a newer tool's work. */
  /* What went wrong, with a short word for the app beside the text for its log. */
  const flaw = (word, text) => Object.assign(new Error(text), { word });
  const wordOf = (e, where) => (e && e.word) || (where === 'drawing' ? 'drawing' : e instanceof TypeError ? 'load' : 'format');

  /* check(rig, { dataOnly }): dataOnly takes only pictures that are in the package itself, for one that came from a person. */
  function check(raw, more = {}) {
    const base = typeof more === 'string' ? more : '', dataOnly = plain(more) && !!more.dataOnly;
    if (!plain(raw) || raw.format !== FORMAT) throw new Error('not a character package');
    const text = JSON.stringify(raw);
    if (text.length > MAX.text) throw flaw('large', 'the package is too large');
    let rig = JSON.parse(text), notes = [];
    const from = num(rig.version, 1);
    if (!(from >= 1) || from % 1) throw flaw('version', 'the package has no version');
    if (from > VERSION) throw flaw('version', 'the package needs a newer CoreForge (version ' + from + ')');
    for (let v = from; v < VERSION; v++) if (MIGRATE[v]) rig = MIGRATE[v](rig);
    rig.version = VERSION;
    const size = Array.isArray(rig.size) ? rig.size.map((n) => num(n)) : [];
    if (!(size[0] > 0 && size[1] > 0 && size[0] <= 8192 && size[1] <= 8192)) throw new Error('the package has no size');
    rig.size = size; const big = max(size[0], size[1]);
    if (!Array.isArray(rig.parts) || !rig.parts.length) throw new Error('the package has no parts');
    if (rig.parts.length > MAX.parts) throw flaw('large', 'the package has too many parts');
    rig.name = String(rig.name || '').slice(0, 80);
    for (const k of ['images', 'palette', 'mouth', 'clips', 'features', 'personality']) if (!plain(rig[k])) rig[k] = {};
    const pictures = Object.keys(rig.images);
    if (pictures.length > MAX.images) throw flaw('large', 'the package has too many pictures');
    if (dataOnly && pictures.map((k) => rig.images[k]).concat(rig.still || []).some((x) => typeof x !== 'string' || !/^data:/i.test(x))) throw flaw('address', 'a picture in the package is not inside it');
    /* A sheet of frames comes after everything else and may be missing: so a bad address of one is not the end of the character. */
    const late = sheetsOf(rig); pictures.forEach((k) => { try { rig.images[k] = pictureUrl(rig.images[k], base); } catch (e) { if (!late.has(k)) throw e; delete rig.images[k]; notes.push('the picture ' + k + ' is left out'); } });

    let shapes = 0;
    const art = (a, where) => {
      if (!a) return null;
      if (Array.isArray(a.draw)) {
        a.draw = a.draw.filter((s) => plain(s) && typeof s.path === 'string' && s.path.length <= MAX.path && /^[\sMmLlHhVvCcSsQqTtAaZz0-9eE.,+-]*$/.test(s.path));
        shapes += a.draw.length; if (shapes > MAX.shapes) throw flaw('large', 'the package has too many shapes');
        return a;
      }
      if (Array.isArray(a.rows)) { a.rows = a.rows.slice(0, MAX.rows).map((r) => String(r).slice(0, MAX.rows)); a.at = pair(a.at, [0, 0]); return a; }
      if (typeof a.image === 'string' && own(rig.images, a.image)) { a.at = Array.isArray(a.at) && a.at.length === 4 ? a.at.map((n) => num(n)) : [0, 0, size[0], size[1]]; if (a.crop) a.crop = Array.isArray(a.crop) && a.crop.length === 4 ? a.crop.map((n) => num(n)) : null; ['with', 'of'].forEach((k) => { if (typeof a[k] !== 'string' || a.face) delete a[k]; }); if (a.face) { a.face = cleanFace(a.face, a.at[2], a.at[3], rig.images, (what) => notes.push(where + ': ' + what)); delete a.crop; if (!a.face) { delete a.face; notes.push(where + ': its face cannot be read, so it does not move'); } } return a; }
      notes.push(where + ': a drawing it cannot show'); return null;
    };
    const ids = new Set();
    rig.parts = rig.parts.filter((p, i) => {
      if (!plain(p) || typeof p.id !== 'string' || ids.has(p.id)) { notes.push('part ' + i + ' left out'); return false; }
      ids.add(p.id);
      p.tags = Array.isArray(p.tags) ? p.tags.filter((x) => typeof x === 'string') : [];
      p.pivot = pair(p.pivot, [size[0] / 2, size[1] / 2]); p.z = num(p.z, i); p.opacity = clamp(num(p.opacity, 1));
      const arts = plain(p.arts) ? p.arts : {};
      if (p.art) arts.rest = p.art;
      delete p.art; p.arts = {};
      Object.keys(arts).forEach((k) => { const a = art(arts[k], p.id + '.' + k); if (a) p.arts[k] = a; });
      if (plain(p.moves)) {
        Object.keys(p.moves).forEach((c) => {
          const m = p.moves[c], out = {};
          if (plain(m)) MOVES.forEach((k) => { if (own(m, k)) { const lim = k === 'x' || k === 'y' ? LIMIT[k] * big : LIMIT[k]; out[k] = clamp(num(m[k]), -lim, lim); } });
          p.moves[c] = out;
        });
      } else p.moves = {};
      if (plain(p.lag)) p.lag = Object.assign({}, p.lag, { hz: clamp(num(p.lag.hz, 2.4), .3, 8), damp: clamp(num(p.lag.damp, .35), .05, 1), turn: num(p.lag.turn, 1), shift: num(p.lag.shift, .6), most: clamp(num(p.lag.most, 8), 0, 40) });
      else delete p.lag;
      return true;
    });
    // A parent that is not there, or a ring of parents, hangs on nothing instead.
    const by = new Map(rig.parts.map((p) => [p.id, p]));
    rig.parts.forEach((p) => {
      if (p.parent !== undefined && !by.has(p.parent)) { notes.push(p.id + ': its parent is missing'); delete p.parent; }
      if (p.mask !== undefined && !by.has(p.mask)) delete p.mask;
      for (let q = p, n = 0; q && q.parent !== undefined; q = by.get(q.parent)) if (++n > rig.parts.length) { notes.push(p.id + ': its parents go round'); delete p.parent; break; }
    });
    if (!rig.parts.some((p) => Object.keys(p.arts).length)) throw new Error('nothing in the package can be drawn');
    const f = plain(rig.focus) ? rig.focus : {};
    rig.focus = { x: num(f.x, size[0] / 2), y: num(f.y, size[1] / 2), w: clamp(num(f.w, min(size[0], size[1])), big / 64, big * 2), face: num(f.face, 0) };
    if (rig.focus.face > 0 && rig.focus.w > rig.focus.face * FEEL.minView) { rig.focus.w = rig.focus.face * FEEL.minView; notes.push('moved closer: the face was too small to see it talk'); }
    /* What is seen in a view of that name, when somebody set it: numbers only. */
    if (rig.views !== undefined) { const own1 = {}; VIEWS.forEach((k) => { const v = ownView(rig, k); if (v) own1[k] = { x: clamp(v.x, 0, size[0]), y: clamp(v.y, 0, size[1]), w: clamp(v.w, big / 64, big * 2) }; }); if (Object.keys(own1).length) rig.views = own1; else delete rig.views; }
    if (rig.shape !== 'full') delete rig.shape;          // for a stage that is not told a shape
    rig.style = rig.style === 'stepped' ? 'stepped' : 'smooth'; rig.rate = clamp(num(rig.rate, 12), 6, 24); rig.pixel = rig.pixel === true;
    const clips = {};
    Object.keys(rig.clips).slice(0, MAX.clips).forEach((k) => { const c = cleanClip(rig.clips[k]); if (c) clips[k] = c; else notes.push('clip ' + k + ' left out'); });
    rig.clips = clips;
    rig.extras = (Array.isArray(rig.extras) ? rig.extras : []).filter((x) => plain(x) && typeof x.channel === 'string').slice(0, 40);
    if (rig.moods !== undefined) rig.moods = Array.isArray(rig.moods) ? rig.moods.filter((m) => typeof m === 'string') : undefined;
    return { rig, notes };
  }
  /* The pictures a character can start without: its sheets of frames. */
  function sheetsOf(rig) { const out = new Set(); (rig.parts || []).forEach((p) => { if (plain(p)) [p.art].concat(plain(p.arts) ? Object.values(p.arts) : []).forEach((a) => { if (plain(a) && plain(a.face) && plain(a.face.strips)) Object.values(a.face.strips).forEach((s) => { if (plain(s) && typeof s.sheet === 'string' && s.sheet !== a.image) out.add(s.sheet); }); }); }); return out; }
  const pair = (v, or) => (Array.isArray(v) && v.length >= 2 ? [num(v[0], or[0]), num(v[1], or[1])] : or);

  /* Where the face is on a picture, in the picture's own units (RIGS.md, "A face on a picture"). Null when it does not say enough. */
  function cleanFace(raw, w, h, images = {}, note = () => {}) {
    if (!plain(raw) || !plain(raw.head)) return null;
    const point = (v) => (Array.isArray(v) && num(v[0], NaN) === v[0] && num(v[1], NaN) === v[1] ? [clamp(v[0], -w, 2 * w), clamp(v[1], -h, 2 * h)] : null), colour = (v, or) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : or);
    const edge = (v) => (Array.isArray(v) && v.length === 8 && v.every(point) ? v.map(point) : null);
    const H = raw.head, head = { x: num(H.x, w / 2), y: num(H.y, h / 2), w: clamp(num(H.w, w / 2), w / 50, w * 2), h: clamp(num(H.h, h / 2), h / 50, h * 2), turn: clamp(num(H.turn), -180, 180) }, apart = (a, b) => abs(a[0] - b[0]) + abs(a[1] - b[1]) > 1;
    const eyesOf = (list) => (Array.isArray(list) ? list : []).filter(plain).map((e) => ({ from: point(e.from), to: point(e.to), up: point(e.up), down: point(e.down), iris: point(e.iris), brow: point(e.brow), lid: colour(e.lid, ''), lash: colour(e.lash, '#2a1c22') })).filter((e) => e.from && e.to && e.up && e.down && apart(e.from, e.to)).slice(0, EYES);        /* theme-lint: allow */
    const eyes = eyesOf(raw.eyes), M = plain(raw.mouth) ? raw.mouth : {}, m = { from: point(M.from), to: point(M.to), top: point(M.top), bottom: point(M.bottom), chin: point(M.chin) };
    const mouth = m.from && m.to && m.top && m.bottom && m.chin && apart(m.from, m.to) ? Object.assign(m, { nose: num(M.nose, .7), open: clamp(num(M.open, 1), .1, 2), inside: colour(M.inside, '#3a1218'), tongue: colour(M.tongue, '#b4545c'), teeth: colour(M.teeth, '') }) : null;        /* theme-lint: allow */
    const rect = (v) => (Array.isArray(v) && v.length === 4 && v.every((n) => num(n, NaN) === n) && v[2] > 0 && v[3] > 0 ? v.slice() : null); if (mouth) { mouth.room = rect(M.room); mouth.above = edge(M.above); mouth.below = edge(M.below); }
    const bones = (Array.isArray(raw.bones) ? raw.bones : []).filter(plain).map((b) => ({ name: String(b.name || '').slice(0, 40), at: point(b.at), tip: point(b.tip), wide: num(Array.isArray(b.wide) ? b.wide[0] : b.wide), wide2: Array.isArray(b.wide) ? max(0, num(b.wide[1])) : max(0, num(b.wide2)), soft: max(0, num(b.soft)), piece: rect(b.piece), from: rect(b.from) || rect(b.piece), how: own(WAYS, b.how) ? b.how : 'sways', spring: cleanSpring(b.spring) })).filter((b) => b.at && b.tip && apart(b.at, b.tip)).slice(0, BONES);
    bones.forEach((b) => { const l = Math.hypot(b.tip[0] - b.at[0], b.tip[1] - b.at[1]); b.wide = clamp(b.wide || l * .4, l * .05, l * 3); });
    /* Takes: other pictures of this head. One that lacks its picture or the points it is for is left out, and the picture is bent as before. */
    const takes = { mouth: {}, eyes: {}, looks: {}, turns: {} }, given = plain(raw.takes) ? raw.takes : {}, fits = { mouth: (t) => mouth && t.mouth, eyes: (t) => eyes.length && t.eyes.length === eyes.length, looks: (t) => t.eyes.length || t.mouth, turns: (t) => t.nose || t.eyes.length };
    Object.keys(takes).forEach((kind) => { if (plain(given[kind])) Object.keys(given[kind]).forEach((name) => {
      const t = given[kind][name], at = plain(t) && Array.isArray(t.at) && t.at.length === 4 && t.at.every((n) => num(n, NaN) === n) && t.at[2] > 0 && t.at[3] > 0 ? t.at.slice() : null, q = plain(t) && plain(t.mouth) ? { from: point(t.mouth.from), to: point(t.mouth.to), top: point(t.mouth.top), bottom: point(t.mouth.bottom), chin: point(t.mouth.chin), above: edge(t.mouth.above), below: edge(t.mouth.below) } : {};
      const got = at && typeof t.image === 'string' && own(images, t.image) && Object.assign({}, t, { at, mouth: q.from && q.to && q.top && q.bottom && apart(q.from, q.to) ? q : null, eyes: eyesOf(t.eyes), nose: point(t.nose), head: plain(t.head) ? { x: num(t.head.x, head.x), y: num(t.head.y, head.y), w: num(t.head.w, head.w), h: num(t.head.h, head.h), turn: num(t.head.turn) } : null, amount: num(t.amount, .35) });
      if (own(TAKES, kind) && TAKES[kind].includes(name) && got && fits[kind](got)) takes[kind][name] = got; else note('the take ' + kind + '.' + name + ' is left out');
    }); });
    /* Strips: sheets of frames (docs/BETWEEN.md). One whose numbers do not fit together is left out, with the same end. */
    const strips = {}, whole = (n, most) => num(n, -1) === n && n >= 0 && n < most && n % 1 === 0; Object.keys(plain(raw.strips) ? raw.strips : {}).forEach((name) => {
      const t = raw.strips[name], four = (v, n) => Array.isArray(v) && v.length === n && v.every((x) => num(x, NaN) === x), count = plain(t) ? num(t.count) : 0, keys = {}; if (plain(t) && plain(t.keys)) Object.keys(t.keys).forEach((k) => { if (whole(t.keys[k], count)) keys[k] = t.keys[k]; });
      const ways = plain(t) && Array.isArray(t.ways) ? t.ways.filter((x) => Array.isArray(x) && Array.isArray(x[2]) && x[2].length > 1 && x[2].every((n) => whole(n, count))) : [], links = plain(t) && Array.isArray(t.links) ? t.links.filter((x) => Array.isArray(x) && whole(x[0], count) && whole(x[1], count)) : [];
      const needs = name === 'mouth' ? ['shut'] : name === 'lids' ? ['up', 'down'] : name === 'turn' ? ['front'] : TAKES.looks.includes(name) ? ['rest', name] : ['']; if (plain(t) && own(images, t.sheet) && four(t.cell, 2) && t.cell[0] > 0 && t.cell[1] > 0 && four(t.at, 4) && t.at[2] > 0 && t.at[3] > 0 && count > 1 && count < 4000 && ways.length && needs.every((k) => own(keys, k)) && (name !== 'mouth' || mouth) && (name !== 'lids' || eyes.length)) strips[name] = Object.assign({}, t, { keys, ways, links }); else note('the strip ' + name + ' is left out');
    });
    const softs = cleanSofts(raw.soft, point, images, note);
    const down = plain(raw) && Array.isArray(raw.gravity) && raw.gravity.length === 2 && raw.gravity.every((n) => num(n, NaN) === n) ? { gravity: raw.gravity.map((n) => clamp(n, -4, 4)) } : {};
    const [front, back] = [raw.front, raw.back].map((v) => cleanShapes(v, point, images, note));
    return { ...down, ...(front.length ? { front } : {}), ...(back.length ? { back } : {}), bones, soft: softs, pieces: typeof raw.pieces === 'string' && own(images, raw.pieces) ? raw.pieces : '', takes, strips, speaks: /^(still|bent)$/.test(raw.speaks) ? raw.speaks : '', drawn: raw.drawn === true, keep: typeof raw.keep === 'string' ? raw.keep : '', keeps: (Array.isArray(raw.keeps) ? raw.keeps : []).filter((k) => Array.isArray(k) && k.length === 3 && k.every((x) => num(x, NaN) === x)), head, neck: point(raw.neck) || [head.x, head.y + head.h * .6], eyes, mouth };
  }

  /* Pictures are raster data in the package, or files beside it. Nothing is asked of another site. */
  function pictureUrl(src, base) {
    if (typeof src !== 'string') throw flaw('address', 'a picture in the package has no address');
    if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=\s]+$/i.test(src)) return src;
    let url, home; try { home = new URL(base || doc.baseURI, doc.baseURI); url = new URL(src, home); } catch (e) { throw flaw('address', 'a picture in the package has a bad address'); }
    if (/^(data|javascript|blob):/i.test(src) || url.origin !== home.origin || !/^(https?|file):$/.test(url.protocol)) throw flaw('address', 'a picture in the package is on another site');
    return url.href;
  }

  /* A clip is data: { length, tracks: { channel: [[ms, value, ease]] }, swap, hide, order, mask: { tag: [[ms, value]] }, marks: [[ms, name]] }. */
  function cleanClip(c) {
    if (!plain(c) || !(num(c.length) > 0)) return null;
    const keys = (list, value) => (Array.isArray(list) ? list.filter((k) => Array.isArray(k) && num(k[0], NaN) >= 0 && value(k[1])).slice(0, MAX.keys).sort((a, b) => a[0] - b[0]) : []);
    const map = (o, value) => { const out = {}; if (plain(o)) Object.keys(o).forEach((k) => { const l = keys(o[k], value); if (l.length) out[k] = l; }); return out; };
    const name = (v) => v === null || typeof v === 'string';
    return Object.assign({}, c, {
      length: min(num(c.length), 60000), layer: String(c.layer || 'gesture'), priority: num(c.priority), tracks: map(c.tracks, (v) => num(v, NaN) === v),
      swap: map(c.swap, name), hide: map(c.hide, (v) => typeof v === 'boolean'), order: map(c.order, (v) => v === null || num(v, NaN) === v), mask: map(c.mask, name), marks: keys(c.marks, (v) => typeof v === 'string')
    });
  }

  /* A clip at a moment, added to what is there already: its values, and which drawings, order and masks it asks for. */
  function at(c, ms, m, weight = 1, side = 1, words = true) {
    Object.keys(c.tracks).forEach((x) => { const v = num(keyed(c.tracks[x], ms)) * weight * (/\.(turn|tilt|lean|x)$/.test(x) ? side : 1); m.ch[x] = (m.ch[x] || 0) + v; });
    if (words) [[c.swap, m.art], [c.hide, m.hide], [c.order, m.order], [c.mask, m.mask]].forEach(([from, to]) => Object.keys(from).forEach((x) => { const v = latest(from[x], ms); if (v !== undefined && v !== null) to[x] = v; }));
  }
