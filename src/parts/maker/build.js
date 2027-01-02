  /* ---- The variants of a character: asked for, checked, shown, and put into the rig ----
     builder(o): o lends it the tool: { say, btn, painter(name), price(name), now(), finder, offer(keys), changed(), done() }.
     now() is what the pictures belong to: { p, original, face, who, nature, seed, body, frame }. */

  const SENT = 1024, ORDER = ['round', 'wide', 'shut', 'open', 'teeth', 'smile', 'happy', 'sad', 'surprised', 'left', 'right', 'angry', 'small', 'frown', 'ajar', 'soft', 'half', 'laugh', 'scene'];

  /* What a service can do for variants, best first: only a masked place, the whole picture again, or the same seed with other words. */
  const levelOf = (painter) => { const c = painter && painter.can; return !c ? 'none' : c.edit ? (c.mask ? 'mask' : 'edit') : c.create ? (c.seed ? 'seed' : 'create') : 'none'; };

  /* How large the "oh" may be, as a share of the "ah". */
  const ROUND_MOST = .8;

  function builder(o) {
    const { say, btn } = o, all = new Map(), took = [], small = { class: 'ui-btn ui-btn--sm' };
    let queue = [], active = new Map(), tick = 0, sheet = null, chosen = '', held = '', wait = Promise.resolve(), ended = null, over = false;
    const file = node('input', { type: 'file', accept: 'image/*', hidden: true }), count = node('span', { class: 'ui-maker__count', role: 'status' }), panel = node('div', { class: 'ui-maker__piece', hidden: true });
    const stop = btn('stop', () => halt(), small), go = btn('goOn', () => resume(), small), rest = btn('allFaces', () => { here = true; return o.offer(o.set('full').filter((k) => fits(k) && !good(k))); }, small), bar = node('progress', { class: 'ui-progress', max: '1', hidden: true });
    /* near: the face whose own button was pressed: how far it is, and Stop, stay there. here: asked for from this panel, so what went wrong is brought into view here. */
    let near = '', here = false;
    /* They stand by what they are: mouths, eyes and moods belong to refining the picture, turned heads and the place behind to what else a service can do. */
    const groupOf = (k) => (k === 'scene' ? 'turns' : PIECES[k].group), box = (g) => { const grid = node('ul', { class: 'ui-maker__pieces' }), off = node('ul', { class: 'ui-maker__off', hidden: true }), top = node('div', { class: 'ui-maker__options' }), row = node('div', { class: 'ui-maker__row' }); return { g, grid, off, top, row, el: node('section', { class: 'ui-maker__group', 'data-ui-group': g, hidden: true }, node('strong', {}, say('group' + g[0].toUpperCase() + g.slice(1))), top, grid, off, row) }; };
    const boxes = ['mouth', 'eyes', 'looks', 'turns'].map(box), boxOf1 = (k) => boxes.find((b) => b.g === groupOf(k)), lips = btn('mouthsAgain', () => o.lips(mouths()), small), lipsCost = node('span', { class: 'ui-maker__cost' }), mouths = () => [...all.keys()].filter((k) => groupOf(k) === 'mouth' && can(k)); boxes[0].row.append(lips, lipsCost);
    const el = node('div', { class: 'ui-maker__faces' }, node('div', { class: 'ui-maker__row' }, count, stop, go), bar, ...boxes.slice(0, 3).map((b) => b.el), node('div', { class: 'ui-maker__row' }, rest), file);

    /* What was asked for last, for the line that says how far it is. */
    let batch = new Set(); const WORKING = ['waiting', 'drawing', 'checking'];
    function progress() { const of = [...batch].map((k) => all.get(k)).filter(Boolean); return { count: of.length, done: of.filter((x) => !WORKING.includes(x.state)).length, held, waiting: of.some((x) => x.state === 'waiting'), /* Which ones are on the way, how long one took so far, and how long the first of them has been. */ now: of.filter((x) => ['drawing', 'checking'].includes(x.state)).map((x) => x.k), seconds: took.length ? average(took.map((v) => [v, 0]))[0] : 0, gone: active.size ? (performance.now() - min(...[...active.values()].map((a) => a.since))) / 1000 : 0, off: of.filter((x) => ['doubt', 'failed'].includes(x.state) && fits(x.k)).map((x) => x.k) }; }
    function resume() { held = ''; all.forEach((x) => { if (x.state === 'waiting' && !queue.includes(x)) queue.push(x); }); pump(); }
    const good = (k) => { const x = all.get(k); return !!x && !!x.take && (x.state === 'ready' || x.state === 'used'); };
    /* A face without a mouth gets no mouth shapes. */
    const fits = (k) => { const { face, off: none } = o.now(); return k === 'scene' || (!!face && !(none && none.includes(PIECES[k].group)) && (PIECES[k].group === 'mouth' ? !!face.mouth : PIECES[k].group === 'eyes' ? face.eyes.length > 0 : PIECES[k].group === 'looks' ? (face.eyes.length > 0 && !(none && none.includes('eyes'))) || (!!face.mouth && !(none && none.includes('mouth'))) : face.eyes.length > 0 || !!face.mouth)); };
    const can = (k) => free(k) || levelOf(o.painter(k)) !== 'none';          // nobody there for it, as for a turned head with one that only fills holes: then it is not offered and not asked for
    const canAsk = (k) => { const by = o.painter(k), level = levelOf(by); return k === 'scene' ? !!(by && (o.now().sceneWords ? by.can.create : by.can.edit && o.now().inPlace)) : level === 'mask' || level === 'edit' || (level === 'seed' && o.now().seed !== null); };

    /* ---- The square around the head, before any change ---- */
    async function base() {
      const now = o.now(); if (sheet && sheet.face === now.face && sheet.p === now.p) return sheet;
      const V = levelOf(o.painter('open')) === 'seed' && now.frame ? now.frame : viewOf(now.p, now.face), k = (now.original.naturalWidth || now.original.width) / now.p.w, pixels = canvasOf(V.size, V.size), send = canvasOf(SENT, SENT);
      pixels.getContext('2d', { willReadFrequently: true }).drawImage(o.now().source, -V.x, -V.y);
      const g = send.getContext('2d'); g.fillStyle = 'white'; g.fillRect(0, 0, SENT, SENT); g.imageSmoothingQuality = 'high'; g.drawImage(now.original, V.x * k, V.y * k, V.size * k, V.size * k, 0, 0, SENT, SENT);
      const b = pixelsOf(pixels, V.size), face = withRooms(b, inView(now.face, V)), mine = { p: now.p, face: now.face, V, b, local: face, picture: send.toDataURL('image/png'), was: await find(pixels, face) }; mine.knows = knows(mine.was, face); sheet = mine; return mine;
    }
    /* A finder of people that sees the mouth of a fox somewhere else than where it was put says nothing about how that mouth moves. */
    function knows(was, { eyes, mouth }) { if (!was || eyes.length < 2 || !mouth) return {}; const { E } = sizesOf(was), near = (a, b) => span(a, b) < E * .18, m = was.mouth, k = span(m.from, m.to) / (span(mouth.from, mouth.to) || 1), good = near(was.eyeL.iris, eyes[0].iris) && near(was.eyeR.iris, eyes[1].iris); return { eyes: good, mouth: good && k > .66 && k < 1.5 && near(between(m.top, m.bottom), between(mouth.top, mouth.bottom)) }; }
    /* The finder works on one picture after the other: it needs the whole processor. */
    function find(canvas, face) {
      const hint = face.eyes.length > 1 && face.mouth ? { eyes: face.eyes.slice(0, 2).map((e) => e.iris || between(e.from, e.to)), mouth: between(face.mouth.from, face.mouth.to) } : undefined;
      if (!o.finder || !hint) return Promise.resolve(null); const next = wait.then(() => o.finder.face(canvas, hint)).catch(() => null); wait = next; return next;
    }

    /* A mood shows in the eyes and in the mouth: only in what is not switched off. */
    const moving = (k, f) => { const none = o.now().off || []; return PIECES[k].group !== 'looks' ? f : Object.assign({}, f, none.includes('eyes') ? { eyes: [] } : {}, none.includes('mouth') ? { mouth: null } : {}); };

    /* ---- One piece ---- */
    /* What its teeth are like: in words, when somebody said so, else as a drawing shows it. */
    async function biteNow() { const now = o.now(), said = [now.who, typeof now.keep === 'string' ? now.keep : now.keep && [now.keep.always, now.keep.open].join(' ')].join(' '); return /fang/i.test(said) ? 'fangs' : now.drawn ? biteOf((await base()).b, (await base()).local) : ''; }
    async function ask(x, signal) {
      const painter = o.painter(x.k), now = o.now(), nth = x.nth++; if (x.k === 'scene' && !now.sceneWords) { const all1 = squared(now.original, now.p); return now.inPlace ? painter.edit({ name: x.k, image: all1, prompt: EMPTY, aspect: '1:1', signal }) : all1; }          // behind a plain one there is nothing to paint
      if (x.k === 'scene') return painter.create({ name: x.k, prompt: SCENE(now.sceneWords), aspect: '1:1', signal });
      const level = levelOf(painter), words = level === 'seed' ? 'caption' : painter.says || 'instruction', prompt = promptFor(x.k, { masked: level === 'mask' && PIECES[x.k].group !== 'turns', who: now.who, nature: now.nature, body: now.body, drawn: now.drawn, keep: now.keep, bite: await biteNow(), ink: !!now.drawn && inkLips((await base()).b, (await base()).local), yaw: PIECES[x.k].group === 'turns' && (await base()).was ? sizesOf((await base()).was).yaw : 0, words, nth, marks: level === 'seed' ? '' : marksOf((await base()).b, (await base()).local, (await base()).local.head.w) }), piece = PIECES[x.k];
      if (level === 'seed') return painter.create({ name: x.k, prompt, aspect: '1:1', seed: now.seed, signal });
      const { picture, local, V } = await base(), whole = piece.group === 'turns'; const mask = level === 'mask' && !whole ? holeFor(piece.group, moving(x.k, local), V.size) : undefined; /* Under a mask all of it is new: with less, what was there shines through. Lids keep a little, for the colour of the skin. */ return painter.edit({ name: x.k, image: picture, prompt, mask, strength: mask ? (piece.group === 'eyes' ? .9 : 1) : piece.strength, ...(mask ? { avoid: notFor(x.k, await biteNow()) } : {}), aspect: '1:1', signal });
    }
    /* The mask of a request: clear where the picture may change. A dropped jaw needs more room than a closed mouth shows. */
    function holeFor(group, face, size) {
      const m = face.mouth, low = m && Object.assign({}, m, { chin: [m.chin[0], m.chin[1] + face.head.h * .07] }), all = regionOf(group, face, { mouth: low });
      /* On a drawing the chin stays: what is painted new under it is another chin, another collar. The mouth, and room under it down to the edge of the chin. */
      if (group === 'mouth' && o.now().drawn) { const q = lipsRoom(m), to = max(q.y + q.h, m.chin[1] - face.head.h * .035), top = q.y - q.h * 1.05 - face.head.h * .012, half = max(q.w * 1.12, face.head.w * .13); all.splice(0, 9, { x: q.x, y: (top + to) / 2, w: half, h: (to - top) / 2, turn: q.turn, box: true }); }
      let mask = maskOf(all, size, .12); const S = group === 'mouth' && o.now().drawn && m.blot; if (S) { const q = m.room, middle1 = maskOf([{ x: q.x, y: q.y, w: face.head.w * .17, h: min(q.h * 1.1, face.head.h * .14), turn: 0 }], size, .12), blot = blotOf(S, size, face.head.w * .022), ends = maskOf([m.from, m.to].map(([x, y]) => ({ x, y, w: face.head.w * .035, h: face.head.w * .035, turn: 0 })), size, .12); /* the thin ends of a mouth are easily missed */ mask = middle1.map((v, i) => max(v, blot[i], ends[i])); }
      const c = canvasOf(size, size), g = c.getContext('2d'), d = g.createImageData(size, size); for (let i = 0; i < mask.length; i++) d.data[i * 4 + 3] = 255 * (1 - mask[i]); g.putImageData(d, 0, 0);
      const out = canvasOf(SENT, SENT), h = out.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(c, 0, 0, SENT, SENT); return out.toDataURL('image/png');
    }
    /* The whole picture on a square, and what came back for it as large as the picture. */
    function squared(i, { w, h }) { const c = canvasOf(SENT, SENT), g = c.getContext('2d'), k = SENT / max(w, h); g.fillStyle = 'white'; g.fillRect(0, 0, SENT, SENT); g.imageSmoothingQuality = 'high'; g.drawImage(i, (SENT - w * k) / 2, (SENT - h * k) / 2, w * k, h * k); return c.toDataURL('image/png'); }
    function unsquared(i, { w, h }) { const c = canvasOf(w, h), g = c.getContext('2d'), s = max(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(i, (w - s) / 2, (h - s) / 2, s, s); return pixelsOf(c, s); }
    /* What came back, laid on the base, cut and measured. */
    async function weigh(x) {
      const got = await image(x.picture); if (x.k === 'scene') { x.take = { group: 'scene', wrong: null }; x.room = !x.own && !o.now().sceneWords ? (o.now().inPlace ? unsquared(got, o.now().p) : { d: null }) : null; x.url = x.room ? '' : packed(pixelsOf(got, 768)); x.state = 'ready'; return; }
      if (x.made) { const { b, local, V } = await base(), t = shutHere(b, local); if (!t) throw fault('failed'); x.picture = t.url; x.take = t; x.V = V; x.alone = null; x.packed = {}; x.state = 'ready'; x.why = say('shutHere'); await inHead(x); return; }
      const { b, local, V, was: first, knows: sure, p } = await base(), was = sure[['turns', 'eyes'].includes(PIECES[x.k].group) ? 'eyes' : 'mouth'] ? first : null, c = canvasOf(V.size, V.size), g = c.getContext('2d', { willReadFrequently: true }), w = got.naturalWidth, h = got.naturalHeight; g.imageSmoothingQuality = 'high';
      /* A picture of one's own shows the whole picture again rather than the square that a service was sent. */
      if (x.own && abs(w / h - p.w / p.h) < .02) g.drawImage(got, -V.x, -V.y, p.w, p.h); else { const s = max(V.size / w, V.size / h); g.drawImage(got, (V.size - w * s) / 2, (V.size - h * s) / 2, w * s, h * s); }
      /* Lost in the new picture (a robot with its lights out): then the dots say what changed, and the likeness whether it is the same head. */
      const seen = was || (first && sure.eyes) ? await find(c, local) : null, now = was ? seen : null, points = (f) => ['eyeL.from', 'eyeL.to', 'eyeL.iris', 'eyeR.from', 'eyeR.to', 'eyeR.iris', 'nose'].map((n) => n.split('.').reduce((v, q) => v[q], f)), take = takeOf(x.k, b, pixelsOf(c, V.size), { face: moving(x.k, local), hold: seen && !was ? { was: points(first), now: points(seen) } : null, drawn: o.now().drawn, was: now ? was : null, now, ends: [V.x <= 0, V.y <= 0, V.x + V.size >= p.w, V.y + V.size >= p.h] });
      if (!take.wrong && !o.now().drawn && !between2(x.k, take)) take.wrong = x.k === 'open' ? 'badSmall' : 'badStep'; x.take = take; x.V = V; x.alone = PIECES[x.k].group === 'turns' && o.now().inPlace ? await o.alone(c, x.picture, local, x.own) : null; x.packed = {}; x.state = take.wrong ? 'doubt' : 'ready'; x.why = take.wrong ? say(take.wrong) : take.hint ? say(take.hint) : take.much ? say('muchMore') : ''; await inHead(x); roomy();
    }
    /* An "oh" as large as the "ah" pops out of calm talk. Said as soon as both are there; the strips go to it only part of the way. */
    function roomy() { const [r, a] = ['round', 'open'].map((k) => all.get(k)); if (good('round') && good('open') && r.take.sizes && a.take.sizes && r.take.sizes.gap > a.take.sizes.gap * ROUND_MOST) r.why = say('muchMore'); }

    /* One on the way lies between rest and the one it leads to, when that is there: less open, less narrow, less shut. */
    function between2(k, take) { if (k === 'open' && good('ajar') && take.sizes && all.get('ajar').take.sizes) return take.sizes.gap >= all.get('ajar').take.sizes.gap * 1.6; const to = PIECES[k].step, far = to && good(to) && all.get(to).take.sizes, n = take.sizes; if (!far || !n) return true; return k === 'ajar' ? n.gap < far.gap : k === 'soft' ? n.wide > far.wide : k === 'half' ? n.lids > far.lids : true; }

    /* The eyes of a drawing are shut here, without a service, until the person wants them drawn all the same. */
    const here1 = (x) => !!x && x.k === 'shut' && !x.asked && o.now().drawn, free = (k) => k === 'shut' && o.now().drawn && !(all.get(k) || {}).asked;
    async function draw(x) {
      const mine = new AbortController(), since = performance.now(), asks = !x.picture; active.set(mine, { since, by: o.painter(x.k) }); beat(); x.state = 'drawing'; x.why = ''; show();
      try {
        if (!x.picture && here1(x)) { const { b, local } = await base(), t = shutHere(b, local); if (t) { x.made = true; x.picture = t.url; } }
        if (!x.picture) { const got = await asUrl(await ask(x, mine.signal)); if (mine.signal.aborted) return; x.picture = got; if (asks) took.push((performance.now() - since) / 1000); }
        x.state = 'checking'; show(); await weigh(x);
      } catch (e) {
        if (mine.signal.aborted) return; x.state = 'failed'; x.picture = ''; x.take = null; x.why = e && e.uiWord ? say(e.uiWord) : say('failed', { why: (e && e.message) || e });
        /* These do not get better with the next picture: the rest waits for the person. */
        if (e && ['key', 'money', 'plan', 'busy'].includes(e.kind)) { held = x.why; queue = []; }
      } finally { active.delete(mine); }
      if (over || mine.signal.aborted) return; show(); if (x.take) o.changed(); pump();
    }
    /* While something is being drawn its time goes on. */
    function beat() { if (!tick) tick = global.setInterval(() => { if (active.size) o.moved(); else { global.clearInterval(tick); tick = 0; } }, 1000); }
    /* As many at once as the one who paints them takes: one, unless it says more. */
    const room = (x) => { const by = o.painter(x.k); return [...active.values()].filter((a) => a.by === by).length < ((by && by.parallel) || 1); };
    function pump() {
      for (let i; (i = queue.findIndex(room)) >= 0;) draw(queue.splice(i, 1)[0]); show();
      if (!queue.length && !active.size && ended) { const { ok } = ended; ended = null; near = ''; drawn = ''; show(); const off = (boxes.find((b) => !b.off.hidden) || {}).off; if (here && off && off.scrollIntoView) { const r = off.firstChild.getBoundingClientRect(); if (r.top < 0 || r.bottom > global.innerHeight) off.firstChild.scrollIntoView({ block: 'center' }); } here = false; Promise.resolve(o.done()).then(() => ok(true)); }
    }
    function put(k) { let x = all.get(k); if (!x) { x = { k, state: 'waiting', nth: 0, picture: '', take: null, why: '' }; all.set(k, x); } return x; }

    /* build(keys): asks for these variants, best first. Done when all have come back, good or not. */
    function build(keys) {
      held = ''; if (!active.size && !queue.length) batch = new Set(); ORDER.filter((k) => keys.includes(k) && fits(k) && can(k)).forEach((k) => { const x = put(k); x.state = 'waiting'; x.picture = ''; x.own = x.kept = x.made = false; batch.add(k); if (!queue.includes(x)) queue.push(x); });
      if (!ended) { let ok; const promise = new Promise((r) => { ok = r; }); ended = { ok, promise }; } const { promise } = ended; o.begun(keys); pump(); return promise;
    }
    /* The price of this very picture was said when it was first asked for. */
    const again = (k) => { near = k; here = true; if (k === 'shut') put(k).asked = true; if ((all.get(k) || {}).nth) build([k]); else o.offer([k]); };
    async function own(k, picture) { const x = put(k); x.picture = await asUrl(picture); x.own = true; x.kept = x.made = false; await draw(x); return good(k); }
    /* Everything stops; what has come stays. */
    function halt() { queue = []; active.forEach((a, c) => c.abort()); active.clear(); all.forEach((x) => { if (x.state === 'drawing' || x.state === 'checking') { x.state = 'waiting'; if (!x.own) x.picture = ''; } }); if (ended) { ended.ok(false); ended = null; } show(); }
    function clearAll() { halt(); all.clear(); batch = new Set(); sheet = null; chosen = ''; held = ''; show(); }
    /* The face was shown anew: the pictures are the same, but they are laid on it again. */
    async function redo() { sheet = null; for (const x of [...all.values()]) { if (!x.picture || !x.take || x.kept || x.k === 'scene') continue; const was = x.state; await weigh(x).catch(() => { x.state = 'failed'; x.take = null; }); if (was === 'used' && x.state === 'doubt') x.state = 'used'; if (was === 'out') x.state = 'out'; } if (all.size) { show(); o.changed(); } }

    /* The faces of a character that was there already, as the patches they became. They are not measured again: `kept` ones stay as they are until they are drawn anew. */
    function restore(list) {
      const { p } = o.now(), size = max(p.w, p.h); list.forEach(({ k, url, take, room }) => { const x = put(k); Object.assign(x, { state: 'ready', picture: url, kept: true, take, V: { x: 0, y: 0, size }, packed: { whole: url, cut: url } }); if (k === 'scene') Object.assign(x, { room, url: room ? '' : url }); }); show(); Promise.all([...all.values()].map((x) => inHead(x).catch(() => { x.seen = ''; }))).then(() => { drawn = ''; show(); });
    }
    /* All that was drawn goes, but not the place behind the character, which no face depends on. */
    function undraw() { halt(); [...all.keys()].forEach((k) => { if (k !== 'scene') all.delete(k); }); sheet = null; show(); }
    /* The picture has become a larger part of the one it came from: what was at [x, y] is at [x * s + dx, y * s + dy] now. */
    function shift(s, dx, dy) {
      const to = (v) => (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' ? [v[0] * s, v[1] * s] : Array.isArray(v) ? v.map(to) : plain(v) ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, to(q)])) : v), { p } = o.now(); sheet = null;
      all.forEach((x) => {
        if (!x.take || !x.V) return; x.kept = true; x.V = { x: x.V.x * s + dx, y: x.V.y * s + dy, size: x.V.size * s }; if (s === 1) { if (x.packed.cut !== x.packed.whole) x.packed = { whole: x.packed.whole }; return; } const t = x.take, [a, b, w, h] = t.at, c = canvasOf(max(1, round(w * s)), max(1, round(h * s))), from1 = canvasOf(t.patch.w, t.patch.h), g = from1.getContext('2d'), m = g.createImageData(t.patch.w, t.patch.h); m.data.set(t.patch.d); g.putImageData(m, 0, 0); const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(from1, 0, 0, c.width, c.height);
        x.take = Object.assign({}, t, { at: [a * s, b * s, c.width, c.height], patch: pixelsOf(c, max(c.width, c.height)), mouth: to(t.mouth), eyes: to(t.eyes), nose: to(t.nose), head: t.head && Object.assign({}, t.head, { x: t.head.x * s, y: t.head.y * s, w: t.head.w * s, h: t.head.h * s }), spots: (t.spots || []).map((v) => v.map((n) => n * s)) }); x.alone = null; x.packed = {};
      }); if (!p) return; show();
    }

    /* How it looks in the head: the part that is used, on the resting picture. All of them are cut alike, so that a bad one stands out. */
    async function inHead(x) {
      if (x.k === 'scene' || !x.take || !x.take.patch || !x.V) { x.seen = ''; return; } const { source, face } = o.now(), h = face.head, side = max(h.w, h.h) * 1.12, N = 320, c = canvasOf(N, N), g = c.getContext('2d'), t = x.take, q = canvasOf(t.patch.w, t.patch.h), m = q.getContext('2d'), d = m.createImageData(t.patch.w, t.patch.h);
      d.data.set(t.patch.d); m.putImageData(d, 0, 0); g.imageSmoothingQuality = 'high'; g.setTransform(N / side, 0, 0, N / side, -(h.x - side / 2) * N / side, -(h.y - side / 2) * N / side); g.drawImage(source, 0, 0); g.drawImage(q, t.at[0] + x.V.x, t.at[1] + x.V.y, t.at[2], t.at[3]); x.seen = c.toDataURL('image/webp', .9);
    }

    /* ---- What a person sees: a small picture for each, and what can be done with the chosen one ---- */
    const thumb = (x) => (x && x.picture && x.state !== 'drawing' ? node('img', { src: x.seen || x.picture, alt: '', draggable: 'false' }) : x && (x.state === 'drawing' || x.state === 'checking') ? node('span', { class: 'ui-spinner', 'aria-hidden': 'true' }) : UI.icon(x && x.state === 'failed' ? 'triangle-alert' : 'plus'));
    const stateOf = (x) => (x ? x.state : 'empty'), named = (k) => say('face_' + k);
    let drawn = '';
    function show() {
      const { face } = o.now(); if (over || !face) return; const list = ORDER.filter((k) => fits(k) && (k !== 'scene' || all.has(k) || canAsk(k))), sign = JSON.stringify([list.map((k) => { const x = all.get(k); return [k, stateOf(x), x ? x.nth : 0, x && x.picture ? x.picture.length : 0, x && x.why]; }), chosen, held, canAsk('open'), active.size, canAsk('open') ? o.price(['open', 'wide']) : '']); if (sign === drawn) return; drawn = sign;
      const asked = [...all.values()], far = progress(), working = active.size > 0 || queue.length > 0;
      count.textContent = held || (working || far.waiting ? say('madeOf', far) : ''); count.toggleAttribute('data-ui-bad', !!held); stop.hidden = bar.hidden = !working; bar.max = far.count || 1; bar.value = far.done; go.hidden = working || !asked.some((x) => x.state === 'waiting' && o.painter(x.k)); rest.hidden = working || !canAsk('open') || !o.set('full').some((k) => fits(k) && can(k) && !all.has(k));
      o.moved(); const focus = el.getRootNode().activeElement, back = focus && focus.dataset && boxes.some((b) => b.grid.contains(focus)) ? focus.dataset.uiFace : '', some = mouths();
      lips.parentElement.hidden = working || !some.length || !canAsk('open'); lipsCost.textContent = lips.parentElement.hidden ? '' : o.price(some);
      boxes.forEach((b) => { const its = list.filter((k) => boxOf1(k) === b); b.el.hidden = !its.length; b.grid.replaceChildren(...its.map((k) => { const x = all.get(k), s = stateOf(x); return node('li', {}, node('button', { type: 'button', class: 'ui-maker__face', 'data-ui-face': k, 'data-ui-state': s, 'aria-pressed': String(chosen === k), 'aria-label': named(k) + ': ' + say('is_' + s), on: { click: () => { chosen = chosen === k ? '' : k; show(); } } }, node('span', { class: 'ui-maker__thumb' }, thumb(x)), node('span', {}, named(k)))); })); });
      if (back) { const b = boxOf1(back).grid.querySelector(`[data-ui-face="${back}"]`); if (b) b.focus({ preventScroll: true }); }
      /* What did not work stands there with its reason and what can be done, each by itself, without a tap to find out. */
      const wrong = list.map((k) => all.get(k)).filter((x) => x && (x.state === 'doubt' || x.state === 'failed' || (x.k === near && WORKING.includes(x.state) && working)) && x.k !== chosen); boxes.forEach((b) => { const its = wrong.filter((x) => boxOf1(x.k) === b); b.off.hidden = !its.length; b.off.replaceChildren(...its.map((x) => node('li', { 'data-ui-off': x.k }, node('span', { class: 'ui-maker__thumb' }, thumb(x)), node('div', {}, node('strong', {}, named(x.k)), node('p', {}, x.why || say('is_' + x.state)), node('div', { class: 'ui-maker__row' }, ...doing(x.k, x)))))); });
      panel.hidden = !chosen || !list.includes(chosen); if (panel.hidden) return; boxOf1(chosen).grid.after(panel); const x = all.get(chosen), s = stateOf(x), k = chosen;
      panel.replaceChildren(...[x && x.picture && node('img', { src: x.seen || x.picture, alt: named(k) }), node('div', {}, node('strong', {}, named(k)), node('p', {}, (x && x.why) || say('is_' + s)), node('div', { class: 'ui-maker__row' }, ...doing(k, x)))].filter(Boolean));
    }
    /* The buttons for one of them, and under them what asking for it once more costs. */
    function doing(k, x) {
      const s = stateOf(x), idle = !x || !WORKING.includes(s) || !(active.size || queue.length), set = (to) => { x.state = to; show(); o.changed(); }, asks = idle && canAsk(k);
      if (!idle) return [node('progress', { class: 'ui-progress', 'aria-label': say('is_' + s) }), btn('stop', () => halt(), small)];
      /* The eyes of a drawing: shut here for nothing, or drawn by the service; both stand there. */
      const two = k === 'shut' && o.now().drawn, cost = node('span', { class: 'ui-maker__cost' }, asks && (two || (x && x.nth)) ? o.price([k], true) : ''); if (two) { const s1 = x && x.asked; return [idle && btn('eyesFree', () => { near = k; here = true; put(k).asked = false; build([k]); }, small), asks && btn(s1 && x.nth ? 'redraw' : 'eyesBy', () => again(k), small), (s === 'ready' || s === 'used' || s === 'doubt') && btn('leaveOut', () => set('out'), small), s === 'doubt' && btn('useAnyway', () => set('used'), small), s === 'out' && btn('useAgain', () => set(x.take.wrong ? 'used' : 'ready'), small), idle && btn('ownPicture', () => { chosen = k; file.click(); }, small), asks && cost].filter(Boolean); }
      return [asks && btn(x && x.nth ? 'redraw' : 'drawIt', () => again(k), small), s === 'doubt' && btn('useAnyway', () => set('used'), small), (s === 'ready' || s === 'used' || s === 'doubt') && btn('leaveOut', () => set('out'), small), s === 'failed' && btn('leaveOut', () => { all.delete(k); batch.delete(k); show(); o.moved(); }, small), s === 'out' && btn('useAgain', () => set(x.take.wrong ? 'used' : 'ready'), small), idle && btn('ownPicture', () => { chosen = k; file.click(); }, small), asks && x && x.nth && cost].filter(Boolean);
    }
    file.addEventListener('change', async () => { const f = file.files[0]; file.value = ''; if (f && chosen) try { await own(chosen, f); } catch (e) { const x = put(chosen); x.state = 'failed'; x.why = say(e.uiWord || 'cantRead'); show(); } });

    /* ---- Into the rig ---- */
    const tidy = (v, V) => { const r = (n) => round(n * 10) / 10, f = shifted(v, [V.x, V.y]); return JSON.parse(JSON.stringify(f, (k, n) => (typeof n === 'number' ? r(n) : n))); };
    /* put(rig, { eyes, mouth, alpha }): adds the pictures to `images` and says in the face where they lie. alpha: the cut-out, or null; steps: also
       the ones on the way, by their own names. */
    function into(rig, { eyes, mouth, alpha, steps }) {
      const face = rig.parts[0].art.face, takes = {}, { p } = o.now();
      ORDER.forEach((k) => {
        const named = k !== 'scene' && !steps && PIECES[k].step ? PIECES[k].as : k; if (!good(k) || !named || (named !== k && good(named))) return; const x = all.get(k), t = x.take;
        if (k === 'scene') { if (!alpha) return; if (x.room) { rig.images.scene = o.behind(x.room); rig.parts.push({ id: 'scene', tags: ['background'], pivot: [round(p.w / 2), p.h], z: -20, moves: {}, art: { image: 'scene', at: [0, 0, p.w, p.h] } }); return; } const s = max(p.w, p.h); rig.images.scene = x.url; rig.parts.push({ id: 'scene', tags: ['background'], pivot: [round(p.w / 2), p.h], z: -20, moves: {}, art: { image: 'scene', at: [round((p.w - s) / 2), round((p.h - s) / 2), s, s] } }); return; }
        if ((t.group === 'mouth' && !mouth) || (t.group === 'eyes' && !eyes)) return; const { V } = x, name = 'take-' + k, kind = alpha ? 'cut' : 'whole'; if (!x.packed[kind]) x.packed[kind] = urlOf(alpha ? trimmedBy(t.patch, t.at, V, p, t.group === 'turns' ? null : alpha, x.alone) : t.patch, 'image/webp', .86);
        rig.images[name] = x.packed[kind]; const T = { image: name, at: [round(t.at[0] + V.x), round(t.at[1] + V.y), t.at[2], t.at[3]] };
        if (t.mouth && mouth) T.mouth = tidy(t.mouth, V); if (t.eyes && eyes) T.eyes = tidy(t.eyes, V); if (t.nose) T.nose = tidy(t.nose, V); if (t.head) { const r = (n) => round(n * 10) / 10; T.head = { x: r(t.head.x + V.x), y: r(t.head.y + V.y), w: r(t.head.w), h: r(t.head.h), turn: r(t.head.turn) }; } if (t.amount) T.amount = round(t.amount * 1000) / 1000;
        (takes[t.group] = takes[t.group] || {})[named] = T;
      });
      /* A drawing's strips take all that changed; a mole stays the one of the resting picture in every frame. */
      const spots = []; ORDER.forEach((k) => { const x = good(k) && all.get(k); if (x && x.take.spots) x.take.spots.forEach(([a, b, r]) => { const q = [a + x.V.x, b + x.V.y, r]; if (!spots.some((o) => span(o, q) < 4)) spots.push(q); }); }); if (spots.length) face.keeps = spots; if (o.now().drawn) face.drawn = true;
      if (Object.keys(takes).length) face.takes = takes; return rig;
    }
    /* A patch with the background taken away as it is on the base; a turned head has an outline of its own. */
    function trimmedBy(patch, [x, y], V, p, alpha, alone) {
      const d = new Uint8ClampedArray(patch.d), own = alpha || alone ? null : backOf({ w: patch.w, h: patch.h, d: solid(patch.d) });
      for (let j = 0; j < patch.h; j++) for (let i = 0; i < patch.w; i++) { const u = x + V.x + i, v = y + V.y + j, k = j * patch.w + i; d[k * 4 + 3] *= alpha ? (u < 0 || v < 0 || u >= p.w || v >= p.h ? 0 : alpha[v * p.w + u]) : alone ? alone[(y + j) * V.size + x + i] || 0 : own ? own[k] : 1; }
      return { w: patch.w, h: patch.h, d };
    }
    const solid = (d) => { const out = new Uint8ClampedArray(d); for (let i = 3; i < out.length; i += 4) out[i] = 255; return out; };

    /* What was measured on one, for an app that wants to know more than yes or no. */
    const numbersOf = (t) => ({ rims: +t.rims.toFixed(1), alike: +t.alike.toFixed(2), paint: Math.round(t.paint), zones: t.zones.map(Math.round), dots: +t.dots.toFixed(2), gap: t.sizes ? +t.sizes.gap.toFixed(3) : null, over: Math.round(t.over), pulled: +(t.pulled || 0).toFixed(1), spots: (t.spots || []).length, cut: t.drift === undefined ? null : +(t.drift * 100).toFixed(2), chin: t.mouth && Math.round(t.mouth.chin[1]), placed: t.placed === undefined ? null : +t.placed.toFixed(1), move: t.move.map((v) => +v.toFixed(3)), at: t.at, amount: t.amount });

    return {
      el, /* What is asked before mouths are drawn stands over them; turned heads and the place behind stand by themselves. */ top: boxes[0].top, turns: boxes[3].el, fits, good, build, resume, restore, undraw, shift, get progress() { return progress(); }, own, halt, clear: clearAll, redo, into, squared, show, levelOf: () => levelOf(o.painter('open')), can, canAsk, has: (k) => all.has(k), free, get room() { return good('scene') ? all.get('scene').room || null : null; }, get busy() { return active.size > 0 || queue.length > 0; },
      /* Every mouth and expression there is for this face has been drawn, and none is in doubt. */ get whole() { return o.set('full').every((k) => !fits(k) || good(k) || (all.has(k) && all.get(k).state === 'out')); },
      get pieces() { return ORDER.filter((k) => all.has(k)).map((k) => { const x = all.get(k); return { name: k, state: x.state, why: x.why, picture: x.picture, used: good(k), numbers: x.take && x.take.rims !== undefined ? numbersOf(x.take) : null }; }); },
      use(k, yes = true) { const x = all.get(k); if (!x || !x.take) return false; x.state = yes ? (x.take.wrong ? 'used' : 'ready') : 'out'; show(); o.changed(); return true; }, destroy() { over = true; halt(); global.clearInterval(tick); }
    };
  }
