  /* ---- The tool ---- */

  const SVG = 'http://www.w3.org/2000/svg';
  /* A face that was less clear than this at first sight may be an animal's. Ears are only taken from an answer this sure. */
  const CLEAR = .8, EARS = .065;
  /* After so long the person may show the face, while the search goes on. */
  const SLOW = 3000;

  /* The two functions edit() and create() of an app, as a painter (docs/parts/painter.md). */
  const plainPainter = (o) => (o.edit || o.create ? { name: '', can: { create: !!o.create, edit: !!o.edit }, parallel: max(1, num(o.parallel) || 3), create: (q) => o.create({ prompt: q.prompt, aspect: q.aspect, area: '1K', signal: q.signal }), edit: (q) => o.edit(Object.assign({ pictures: [q.image], prompt: q.prompt, aspect: q.aspect, area: '1K', signal: q.signal }, q.name === 'under' && { name: q.name, worn: q.worn, avoid: q.avoid, strength: q.strength, mask: q.mask })) } : null);

  function maker(host, options = {}) {
    const o = Object.assign({ picture: '', name: '', app: '', voice: null, finder: null, look: null, edit: null, create: null, painter: null, faces: null, under: null, parallel: 3, settings: null, connect: null, between: null, bends: false, frame: null, description: '', style: '', styles: Object.keys(STYLES), keep: null, point: 'offer', price: 0, plan: false, size: 1024 }, options);
    let painter = o.painter || plainPainter(o);
    const given = o.words || {}, say = speaker((k) => (k === 'provider' && (o.provider || (painter && painter.name))) || (given[k] === undefined ? UI.t(spoken(k), host) : given[k])), reason = (e) => (e && e.uiWord ? say(e.uiWord) : say('failed', { why: (e && e.message) || e }));
    let p = null, original = null, whole = null, crop = [0, 0], source = null, face = null, alpha = null, made = null, show = null, run = null, over = false, turn = 0, timer = 0, taps = null, line = null, found = null, phaseNow = 'empty', asked = false, unsure = false, born = null, frame = null, nature = 'person', behind = false, inPlace = false, cutting = null, layers = null, fold = null, style = o.style, mother = null, lost = null, photo = null, asIs = false, full = false, fileName = '', grain = 0, packs = null, lent = null, elder = false, gains = '';          // old: the character before it was started over; grain: dots of `whole` for one of p, when `original` does not say it; packs: pictures for the file, made once; lent: what an opened character brought along
    let title = String(o.name || '').trim().slice(0, 80), closing = false;       // closing: the last face has come, and what follows from it is not done yet
    const set = { eyes: true, mouth: true, teeth: false, cutout: false, open: 1, shows: 0, bends: !!o.bends, shut: false };          // bends: the mouth of the picture is bent while none is drawn; shut: somebody chose that it stays shut
    /* What the view has to hold beside the head, a chest. sign: the one it was set for; on: whether it counts; look: the round view that holds it, null when none does; from: how much was shown before; hand: whether somebody has set it since. */
    const view = { sign: '', on: false, look: null, from: 0, hand: false, name: '', frames: {} }; let framing = null, gone = null, glides = false, moves = [];
    /* A circle that cannot hold it, all the way out: then the frame has the shape of the picture. */
    const shapeOf = () => (view.name ? (view.name === 'whole' ? 'full' : 'circle') : full || (view.on && !view.look && set.shows >= 1) ? 'full' : 'circle');

    /* ---- What is on the page ---- */
    const btn = (k, press, more = {}, icon) => node('button', Object.assign({ type: 'button', class: 'ui-btn', on: { click: press } }, more), icon ? UI.icon(icon) : null, say(k));
    const file = node('input', { type: 'file', accept: 'image/*', hidden: true }), camera = node('input', { type: 'file', accept: 'image/*', capture: 'user', hidden: true });
    const note = node('p', { class: 'ui-maker__note', role: 'status' }), stop = btn('stop', () => { halt(); tell(''); goOn(); more.told(); });
    const wish = node('input', { class: 'ui-input', type: 'text', placeholder: say('describeHint'), 'aria-label': say('describe'), on: { keydown: (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); order(); } } } });
    const body = node('input', { type: 'checkbox', class: 'ui-checkbox' }), scene = node('input', { type: 'checkbox', class: 'ui-checkbox' }), sceneText = node('input', { class: 'ui-input', type: 'text', hidden: true, placeholder: say('sceneHint'), 'aria-label': say('scene') }); scene.addEventListener('change', () => { sceneText.hidden = !scene.checked; if (scene.checked) sceneText.focus(); });
    const words = node('div', { class: 'ui-maker__first ui-maker__wish' }, UI.icon('sparkles'), node('strong', {}, say('describe')), node('span', {}, say('describeMore')), node('div', { class: 'ui-maker__line' }, wish, btn('make', () => order(), { class: 'ui-btn ui-btn--primary' })), node('label', { class: 'ui-check' }, body, say('withBody')), node('label', { class: 'ui-check' }, scene, say('scene')), sceneText);
    const start = node('div', { class: 'ui-maker__start' }, node('div', { class: 'ui-maker__first' }, UI.icon('image'), node('strong', {}, say('drop')), node('span', {}, say('dropMore')),
      node('div', { class: 'ui-maker__row' }, btn('choose', () => file.click(), { class: 'ui-btn ui-btn--primary ui-btn--lg' }), btn('camera', () => camera.click(), { class: 'ui-btn ui-btn--lg ui-maker__camera' }))), words);
    /* A new character from words: first the quiet picture, then its variants, as many as the person chooses. */
    const order = () => { const text = wish.value.trim(); if (!text) { wish.focus(); return; } const extra = { body: body.checked, scene: scene.checked ? sceneText.value.trim() || say('sceneHint') : '' }; choose(say('goesWords'), { more: 1 + (extra.scene ? 1 : 0), seeded: true }, (keys) => invent(text, Object.assign({ keys }, extra))); };

    const shot = node('canvas', { class: 'ui-maker__picture' }), lines = doc.createElementNS(SVG, 'svg'), dots = node('div', { class: 'ui-maker__dots' }), aim = node('span', { class: 'ui-maker__aim', 'aria-hidden': 'true' }), tip = node('span', { class: 'ui-maker__tip', 'aria-hidden': 'true', hidden: true }), swung = node('canvas', { class: 'ui-maker__swing', 'aria-hidden': 'true', hidden: true });
    /* The picture is made larger as a whole; what lies over it is laid out larger instead, so that dots and lines stay as they are. */
    const page = node('div', { class: 'ui-maker__page' }, shot, swung), overIt = node('div', { class: 'ui-maker__over' }, lines, dots, aim, tip), field = node('div', { class: 'ui-maker__field', role: 'group', 'aria-label': say('adjust'), tabindex: '0' }, page, overIt, node('span', { class: 'ui-maker__scan', 'aria-hidden': 'true' })), swing = swinger(swung);
    const PLAIN = 'ui-btn ui-btn--sm', zooms = (k, icon, run, keys) => node('button', { type: 'button', class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', 'aria-label': say(k), title: say(k) + ' (' + keys + ')', on: { click: run } }, UI.icon(icon)), zoomFace = btn('zoomFace', () => zoom.face(), { class: PLAIN, title: say('zoomFace') + ' (F)' }, 'search'), zoomAll = btn('zoomAll', () => zoom.whole(), { class: PLAIN + ' ui-btn--ghost', title: say('zoomAll') + ' (0)' }), zoomOut = zooms('zoomOut', 'minus', () => zoom.by(1 / NOTCH), '-'), zoomIn = zooms('zoomIn', 'plus', () => zoom.by(NOTCH), '+'), zoomNow = node('output', { class: 'ui-maker__zoom', dir: 'ltr' }, '100%');
    const off = (b, yes) => b.setAttribute('aria-disabled', String(!!yes)), closeUp = node('div', { class: 'ui-maker__close' }, zoomFace, zoomAll, node('span', { class: 'ui-maker__steps' }, zoomOut, zoomNow, zoomIn)), board = node('div', { class: 'ui-maker__board' }, closeUp, field), zoom = zoomer({
      field, page, over: overIt, keys: board, grip: () => grip, drop: () => { if (letGo) letGo(); }, tapping: () => !!taps, face: () => { if (!face || !p) return null; const h = face.head, pts = face.eyes.flatMap((e) => [e.from, e.to]).concat(face.mouth ? [face.mouth.from, face.mouth.to, face.mouth.chin] : []), xs = pts.map((q) => q[0]).concat(h.x - h.w * .58, h.x + h.w * .58), ys = pts.map((q) => q[1]).concat(h.y - h.h * .54, h.y + h.h * .54), at = (v, all) => clamp(v / all); return [at(min(...xs), p.w), at(min(...ys), p.h), at(max(...xs), p.w), at(max(...ys), p.h)]; },
      changed: (s) => { zoomNow.textContent = round(s * 100) + '%'; off(zoomOut, s <= LEAST); off(zoomIn, s >= MOST); off(zoomAll, s <= LEAST); if (p) place(); }
    }); let grip = '', letGo = null, intro = false;      // grip: a dot is pressed, or being moved; intro: nobody has touched a dot of the chest yet, so their names are shown
    const again1 = btn('halfReset', () => { const x = more.list.find((q) => q.pair); if (!x || !x.first) return; x.pair = JSON.parse(x.first); delete x.middle; x.since = Date.now(); intro = true; shownDots = ''; place(); chestMoves(); zoom.frame(chestBox(x)); rebuild(); }, { class: PLAIN + ' ui-maker__reset' });
    /* At the picture itself: set the dots, or poke what moves. It is the character as it was built, on a stage that lies exactly over the picture. */
    let trying = false; const trialOn = node('div', { class: 'ui-maker__trial', hidden: true }), setIt = btn('adjustIt', () => tryHere(false), { class: PLAIN, 'aria-pressed': 'true' }), pokeIt = btn('tryHere', () => tryHere(true), { class: PLAIN, 'aria-pressed': 'false' }), modes = node('div', { class: 'ui-maker__modes', role: 'group', 'aria-label': say('adjust'), hidden: true }, setIt, pokeIt); overIt.append(trialOn); board.prepend(modes);
    const trial = {
      bot: null, rig: null, can: () => !!made && !!more.chest && !taps && phaseNow !== 'tap',
      update() { modes.hidden = !trial.can(); if (!trying) return; if (modes.hidden) { tryHere(false); return; } if (trial.rig === made.rig) return; trial.rig = made.rig; const { size } = made.rig, rig = Object.assign({}, made.rig, { shape: 'full', focus: { x: round(size[0] / 2), y: round(size[1] / 2), w: max(...size), face: 0 } }); if (trial.bot) trial.bot.avatar(rig); else { const bot = trial.bot = UI.stage(trialOn, { avatar: rig, personality: { sleep: false }, shape: 'full', ring: false }); bot.ready.then(() => { if (trial.bot === bot) { trialOn.hidden = false; field.setAttribute('data-ui-trying', ''); } }); } },
      off() { if (trial.bot) trial.bot.destroy(); trial.bot = trial.rig = null; trialOn.replaceChildren(); trialOn.hidden = true; field.removeAttribute('data-ui-trying'); }
    };
    function tryHere(on) { if (on === trying || (on && !trial.can())) return; trying = on; setIt.setAttribute('aria-pressed', String(!on)); pokeIt.setAttribute('aria-pressed', String(on)); dots.inert = on; swing.stop(); hint.textContent = say(on ? 'tryHint' : 'adjust'); if (on) { trialOn.hidden = false; trial.update(); } else { trial.off(); place(); } }
    lines.setAttribute('class', 'ui-maker__lines'); lines.setAttribute('aria-hidden', 'true');
    const task = node('strong', { class: 'ui-maker__task', role: 'status' }), skip = btn('noEye', () => tapped(null)), hint = node('p', { class: 'ui-maker__hint' }, say('adjust'));
    const tapHelp = node('p', { class: 'ui-maker__hint' }), tapBar = node('div', { class: 'ui-maker__taps' }, tapHelp, task, node('div', { class: 'ui-maker__row' }, skip));
    const overBtn = btn('backTo', () => startOver(), { class: 'ui-btn ui-btn--sm' }), undoBtn = node('button', { type: 'button', class: 'ui-btn ui-btn--sm', on: { click: () => swapBack() } }), undoSays = node('p', { class: 'ui-maker__hint', role: 'status' }), overRow = node('div', { class: 'ui-maker__over-row', hidden: true }, overBtn, node('p', { class: 'ui-maker__hint' }, say('backMore'))), undoRow = node('div', { class: 'ui-maker__over-row ui-maker__undo', hidden: true }, undoBtn, undoSays);
    const find = o.finder && btn('find', () => seek(), { class: 'ui-btn ui-btn--sm' }), ask = btn('ask', () => askHelp(), { class: 'ui-btn ui-btn--sm' }), hand = btn('again', () => begin(), { class: 'ui-btn ui-btn--sm', 'data-ui-way': 'tap' }), front = btn('front', () => offer(price() + ' ' + say('goesTo'), () => draw()), { class: 'ui-btn ui-btn--sm' });

    const stageHost = node('div', { class: 'ui-maker__stage' }), says = node('p', { class: 'ui-maker__says', 'aria-hidden': 'true' });
    const hearIt = node('button', { type: 'button', class: 'ui-btn ui-btn--sm ui-maker__hear', on: { click: () => (hearIt.dataset.uiHear ? hush() : hear()) } });
    const small = { class: 'ui-btn ui-btn--sm' }, tries = node('div', { class: 'ui-maker__row' }, btn('talk', () => talk(), small), hearIt, ...['listen', 'think'].map((k) => btn(k, () => { hush(); const s = k + 'ing'; show.state(show.now.state === s ? 'auto' : s); }, small)), ...['happy', 'worried'].map((k) => btn(k, () => { const m = k === 'happy' ? k : 'concerned'; show.mood(show.now.mood === m ? 'neutral' : m); }, small)), btn('laugh', () => show.react('laugh'), small));
    const turnOn = (k, word, extra) => { const input = node('input', { type: 'checkbox', role: 'switch', class: 'ui-switch', on: { change: () => { set[k] = input.checked; if (extra) extra(); rebuild(); } } }); input.refresh = () => { input.checked = set[k]; }; return [input, node('label', { class: 'ui-check' }, input, say(word))]; };
    const [eyesOn, eyesRow] = turnOn('eyes', 'blinks', () => switched('eyes')), [mouthOn, mouthRow] = turnOn('mouth', 'talks', () => switched('mouth')), eyesSays = node('p', { class: 'ui-maker__hint', hidden: true }, say('eyesOff')), mouthSays = node('p', { class: 'ui-maker__hint', hidden: true }, say('mouthOff')), [teethOn, teethRow] = turnOn('teeth', 'teeth', () => { if (set.teeth) talk(); }), [cutOn, cutRow] = turnOn('cutout', 'cutout');
    const opens = node('input', { type: 'range', class: 'ui-range', min: '0.4', max: '1.6', step: '0.05', 'aria-label': say('opens'), on: { input: () => { set.open = +opens.value; rebuild(true); }, change: () => talk() } });
    /* What it is, once somebody said so: a drawn mouth is made in another way than one in a photo. */
    const kindBox = node('select', { class: 'ui-select', on: { change: () => isNow(kindBox.value === 'drawn') } }, ...[['drawn', 'aDrawing'], ['photo', 'aPhoto']].map(([value, word]) => node('option', { value }, say(word)))), kindRow = node('label', { class: 'ui-maker__open', hidden: true }, node('span', {}, say('whatItIs')), kindBox);
    const shows = node('input', { type: 'range', class: 'ui-range', min: '0', max: '1', step: '0.05', 'aria-label': say('shows'), on: { input: () => { set.shows = +shows.value; view.hand = true; view.name = ''; full = false; viewsNow(); rebuild(true); } } });
    /* How much is seen, in plain words: the same names as the stage has. A picture of which only the part around the face was taken gets more of it when a wider view asks for it. */
    const viewRows = [], viewChoices = () => { const row = node('div', { class: 'ui-maker__views', role: 'group', 'aria-label': say('viewed') }, ...['face', 'shoulders', 'waist', 'whole'].map((k) => node('button', { type: 'button', class: 'ui-btn ui-btn--sm', 'data-ui-view': k, on: { click: () => look(k) } }, say('view_' + k)))); viewRows.push(row); return row; };
    const part = () => !!original && original !== whole; let close = false;      // close: only the part around the face is used
    const grained = () => grain || (original.naturalWidth || original.width) / p.w, canWiden = () => part() && !faces.room && !smooth.has('turn') && !(lent && lent.strange);
    /* The head on all of the picture there is, or on what is used when that is all there will be. */
    function seenWith() { const h = face.head, bones = more.bones(), k = grained(), off = canWiden() ? [crop[0] / k, crop[1] / k] : [0, 0], size = canWiden() ? [(whole.naturalWidth || whole.width) / k, (whole.naturalHeight || whole.height) / k] : [p.w, p.h]; return UI.stage.sums.viewsOf({ size, parts: [{ art: { face: { head: Object.assign({}, h, { x: h.x + off[0], y: h.y + off[1] }), bones: bones.map((b) => ({ tip: [b.tip[0] + off[0], b.tip[1] + off[1]] })) } } }] }); }
    function viewsNow() { if (!p || !face) return; const all = seenWith(), now = viewNow(); viewRows.forEach((row) => [...row.children].forEach((b) => { const k = b.dataset.uiView; b.hidden = !all[k]; b.setAttribute('aria-pressed', String(k === now)); })); }
    async function look(k) {
      if (!p || !face || !all4.includes(k)) return false; view.name = k; view.hand = true; full = k === 'whole'; glides = true; viewsNow(); if (canWiden() && k !== 'face') widen(k); await rebuildNow(); return true;
    }
    /* What a name shows, set by hand (framing.js): kept for each name, in the dots of the picture. */
    const viewNow = () => view.name || (shapeOf() === 'full' ? 'whole' : ''), frames = { now: viewNow, at: (k) => (made ? UI.stage.sums.viewsOf(made.rig)[k] : null), own: (k) => !!view.frames[k], async set(k, v) { if (!p || !face || !all4.includes(k)) return false; if (v) view.frames[k] = { x: +v.x, y: +v.y, w: +v.w }; else delete view.frames[k]; view.name = k; view.hand = true; full = k === 'whole'; viewsNow(); await rebuildNow(); return true; } };
    const all4 = ['face', 'shoulders', 'waist', 'whole'], MOST_DOTS = max(1536, o.size);
    /* More of the picture that was brought around the part that is used. That part stays as it is, dot for dot where there is room, and all that was set goes along: marks, drawn faces, a chest. */
    function widen(k) {
      const g = grained(), W = (whole.naturalWidth || whole.width) / g, H = (whole.naturalHeight || whole.height) / g, [cx, cy] = [crop[0] / g, crop[1] / g], h = face.head, size = max(h.w, h.h), need = size * (k === 'waist' ? 5.5 : 3.4), box = k === 'whole' ? [-cx, -cy, W - cx, H - cy] : [h.x - need / 2, h.y - size * 1.2, h.x + need / 2, h.y - size * 1.2 + need];
      const x0 = min(0, ceil(max(-cx, box[0]))), y0 = min(0, ceil(max(-cy, box[1]))), x1 = max(p.w, floor(min(W - cx, box[2]))), y1 = max(p.h, floor(min(H - cy, box[3]))), w = x1 - x0, t = y1 - y0; if (w <= p.w + 1 && t <= p.h + 1) return; const s = min(1, MOST_DOTS / max(w, t)), c = canvasOf(round(w * s), round(t * s)), d = c.getContext('2d'), to = (v) => [(v[0] - x0) * s, (v[1] - y0) * s];
      d.imageSmoothingQuality = 'high'; d.drawImage(whole, (-cx - x0) * s, (-cy - y0) * s, W * s, H * s); d.drawImage(source, -x0 * s, -y0 * s, p.w * s, p.h * s); turn++; crop = [crop[0] + x0 * g, crop[1] + y0 * g]; const all = canvasOf(round(w * g), round(t * g)); all.getContext('2d').drawImage(whole, -crop[0], -crop[1]);
      original = g >= 1 ? all : c; grain = g / s; lay(pixelsOf(c, max(c.width, c.height))); placed(); const pts = (o1) => Object.fromEntries(Object.entries(o1).map(([q, v]) => [q, Array.isArray(v) ? to(v) : v])), old = face.head;
      face = { head: Object.assign({}, old, { x: to([old.x, 0])[0], y: to([0, old.y])[1], w: old.w * s, h: old.h * s }), neck: to(face.neck), eyes: face.eyes.map(pts), mouth: face.mouth && pts(face.mouth) }; found = null;
      more.list = more.list.filter((x) => !x.loose).map((x) => { const q = Object.assign({}, x); ['at', 'tip'].forEach((n) => { if (q[n]) q[n] = to(q[n]); }); if (q.wide) q.wide *= s; if (q.pair) { const half = (v) => Object.assign({}, v, { at: to(v.at), size: v.size.map((n) => n * s) }); q.pair = q.pair.map(half); if (q.first) q.first = JSON.stringify(JSON.parse(q.first).map(half)); if (q.middle) q.middle *= s; delete q.under; delete q.apart; delete q.sign; } return q; });
      Object.values(view.frames).forEach((v) => { [v.x, v.y] = to([v.x, v.y]); v.w *= s; }); alpha = cutting = layers = line = figureAt = null; packs = null; if (lent) lent.kept = lent.was = null; faces.shift(s, -x0 * s, -y0 * s); smooth.shift(s, -x0 * s, -y0 * s); every = null; intro = false; zoom.face(); place();
    }
    const framed = () => { hush(); left(); if (show) { show.destroy(); show = null; stageHost.replaceChildren(); } };
    /* From the picture as it was brought. */
    const again = (at) => { turn++; past = future = lost = null; faces.clear(); smooth.clear(); lent = null; original = whole; crop = [0, 0]; grain = 0; take(pixelsOf(whole, o.size)); placed(); const k = (whole.naturalWidth || whole.width) / p.w; return seek(at && at.map((v) => v / k)); };
    /* What keeps the character, in the bar at the top. After it is kept a line under the character says where it went. */
    const PRIMARY = 'ui-btn ui-btn--primary', use = node('button', { type: 'button', class: PRIMARY, on: { click: () => store() } }, o.app ? say('useIn', { app: o.app }) : say('use')), save = btn('save', () => download(), { class: o.onAccept ? 'ui-btn' : PRIMARY });
    const putAside = () => aside(true), anew = btn('startAgain', putAside, { class: 'ui-btn ui-btn--ghost', title: say('startAgainMore') }), back = btn('bringBack', () => aside(false), { hidden: true }), seeIt = btn('preview', () => preview.open(), { class: 'ui-btn' }, 'play'), seeIt2 = btn('preview', () => preview.open(), { class: 'ui-btn ui-btn--sm' }, 'play');
    const whereTo = node('p', { class: 'ui-maker__hint' }), copyBtn = btn('save', () => download(), { class: 'ui-btn ui-btn--sm' }), kept = node('div', { class: 'ui-maker__row ui-maker__end', hidden: true }, whereTo, btn('startAgain', putAside, { class: 'ui-btn ui-btn--sm ui-btn--ghost', title: say('startAgainMore') }), seeIt2, copyBtn), bill = node('div', { class: 'ui-maker__bill', hidden: true });

    const more = extras({
      under: { stop: () => stop.click(), can: () => { const by = filler(); return !!by && !!(by.can || {}).edit; }, price: () => { const by = filler(); return by === painter ? price() + ' ' + say('goesTo') : costs(by.price, by.plan, 1) + takes(by.seconds) + ' ' + say('goesTo', { provider: by.name || say('provider') }); }, paint: (x) => paintUnder(x) },
      say, btn, tap: (steps, done) => showWhere(steps, done), added: (x) => appeared(x), changed: (why) => { if (phaseNow !== 'ready') phase('ready'); tell(why); rebuild(); }, face: () => face, during: async (...job) => { const got = await during(...job); if (got !== undefined) phase('ready'); return got; },
      find: o.finder && o.finder.body && (async () => { const got = found && await during(say('finding'), () => o.finder.body(source, found)); if (got !== undefined) phase('ready'); return got === undefined ? null : got || []; })
    });
    /* What is special about this face and has to be in every picture: from the app, from the vision model, or from the person, who has the last word. */
    const own = (k) => (typeof k === 'string' ? k : (k && k.always) || ''), special = node('input', { class: 'ui-input', type: 'text', value: own(o.keep), placeholder: say('specialHint'), 'aria-label': say('special'), on: { change: () => { if (made) rebuild(); } } }), specials = node('details', { class: 'ui-maker__special' }, node('summary', {}, say('special')), special), moreLook = node('section', { class: 'ui-maker__group ui-maker__look', hidden: true });
    /* Its teeth are often too small in a picture to be read from it, and a service draws others: so the person is asked, before anything is sent. Empty is fine. */
    const teeth1 = node('input', { class: 'ui-input', type: 'text', value: (o.keep && o.keep.open) || '', on: { change: () => { if (made) rebuild(); } } }), teethAsk = node('label', { class: 'ui-maker__mouth', hidden: true }, say('mouthAsk'), teeth1), kept1 = () => [special.value.trim(), teeth1.value.trim()].filter(Boolean).join(', ');
    const marks = (text) => { special.value = text; teeth1.value = ''; specials.open = false; }, keeping = () => { const always = special.value.trim(), open = teeth1.value.trim(); return open || (o.keep && typeof o.keep === 'object') ? Object.assign({}, typeof o.keep === 'object' ? o.keep : null, { always, open }) : always; };
    /* What it takes to let it talk: one line and one button under the character, as long as its mouth is shut. */
    const talks = node('div', { class: 'ui-maker__talks', hidden: true });
    /* Two ways to draw the faces that stay in place: `part`, under a mask, for a painter with can.mask; `whole`, the picture drawn again and fitted back, for one that edits without. With a painter for
       each the person has the choice, and a wide grin on a drawing starts with the second: a repaint under a mask leaves it half there. */
    let chose = null; const { manner, partly, wholly } = (() => { const name = 'ui-maker-way-' + String(Math.random()).slice(2), one = (k) => node('input', { type: 'radio', name, value: k, on: { change: () => { chose = { k, of: whole }; refresh(); } } }), partly = one('part'), wholly = one('whole'); const line = (x, k) => node('label', {}, x, node('span', {}, node('strong', {}, say(k)), ' ', node('em', {}, say('waySuggested')), node('small', {}, say(k + 'For')))); return { partly, wholly, manner: node('fieldset', { class: 'ui-maker__way', hidden: true }, node('legend', {}, say('ways')), line(partly, 'wayPart'), line(wholly, 'wayWhole')) }; })();
    const waysNow = () => { const all1 = [].concat(o.faces || [], painter || []).filter((x) => x.can && x.can.edit); return { part: all1.find((x) => x.can.mask), whole: all1.find((x) => !x.can.mask) }; };
    let broad = null; function guess() { if (!broad || broad.face !== face || broad.p !== p || broad.drawn !== !!style) broad = { face, p, drawn: !!style, is: !!face && !!face.mouth && !!p && !!style && grinOf(p, withRooms(p, face)) }; return broad.is ? 'whole' : 'part'; }
    const wayNow = () => (chose && chose.of === whole ? chose.k : guess());
    function facesBy() { const by = waysNow(), mine = by.part && by.whole ? by[wayNow()] : by.part || by.whole || null; return mine === painter ? null : mine; }
    /* The choice stands where the first picture is asked for, later with the faces. It is there only when there are two. */
    function offerWays() {
      teethAsk.hidden = !(face && face.mouth && set.mouth && changes()); teeth1.disabled = faces.busy; specials.hidden = !changes();
      const by = waysNow(), two = !!face && !!face.mouth && set.mouth && !!(by.part && by.whole); manner.hidden = !two; if (!two) return; const g = guess(), is = wayNow(); partly.checked = is === 'part'; wholly.checked = is === 'whole'; manner.disabled = faces.busy; [partly, wholly].forEach((x) => { x.parentElement.querySelector('em').hidden = x.value !== g; });
    }
    /* The pictures of the same head that let it talk with its own mouth. */
    const faces = builder({
      set: (which) => setOf(which, joins), say, btn, finder: o.finder, painter: painterFor, price: (keys, paid) => bills(keys, 0, '', paid), lips: (keys) => lipsAgain(keys), begun: (keys) => { begunNow(); if (keys.some((k) => PIECES[k] && PIECES[k].group !== 'turns')) opens1('refine'); refresh(); }, moved: () => offerTalk(), changed: () => rebuild(true), offer: (keys) => improve(keys), now: () => Object.assign({ p, original, source, face, nature, frame, who: o.description, drawn: !!style, keep: keeping(), seed: null, body: false, sceneWords: '', inPlace, off: [set.eyes ? '' : 'eyes', set.mouth ? '' : 'mouth'] }, born), alone, behind: roomUrl,
      done: async () => { closing = true; await build(true); closing = false; smooth.start(); keep(); if (made && o.onBuilt) o.onBuilt({ rig: made.rig, description: born ? born.who : o.description, pieces: faces.pieces }); }
    }); faces.top.append(teethAsk, specials, manner);
    /* From drawn faces to a mouth without jumps, as the last step and by itself. */
    const smooth = smoother({ say, btn, changed: () => rebuild(true), moved: () => keep(), all: () => every, source: () => lends(), outdated: () => { const need = setOf('quick', joins).filter((k) => PIECES[k].group === 'mouth'); return need.length > 0 && need.every((k) => faces.good(k)); } });
    /* What draws between the faces: the app's own way, or the workflow server of the painter. Whether it can is asked once for each, because it decides which
       faces are worth asking for (setOf). */
    let lender = null, asks = null, joins = false, joinsFor = 0;
    function lends() { const of = o.between || (painter && painter.between && painter.between.nets ? painter.between : null); if (of !== lender) { lender = of; asks = of && (of === o.between ? of : pairsOf(painter)); } return asks; }
    function knowSource() { const was = lender, now = lends(); if (lender === was) return; joins = false; joinsFor = 0; if (now) Promise.resolve(now.state(new AbortController().signal)).then((s) => { if (now === asks && !over) { joins = !!(s.ready || s.get); joinsFor = (s.ready && s.minutes) || 0; offerTalk(); faces.show(); } }).catch(() => { /* it says so when it is its turn */ }); }
    /* The character with every drawn face by its own name, and a word for what it is made of. Null as long as faces are on their way, or none is drawn. */
    let every = null;
    function everyFace(raw) {
      if (!face || !face.mouth || faces.busy || !faces.pieces.some(isMouth)) return null; const kept = set.cutout ? alpha : null, more = faces.into({ parts: [{ art: { face: {} } }], images: {} }, { eyes: set.eyes, mouth: set.mouth, alpha: kept, steps: true }), takes = more.parts[0].art.face.takes || {}, own = raw.parts[0].art, bare = Object.assign({}, own.face, { bones: [], takes });
      const sign = JSON.stringify([bare, raw.images.picture.length, Object.values(more.images).map((x) => x.length)]); if (every && every.sign === sign) return every;
      return { sign, size: raw.size, base: raw.images.picture, face: bare, takes, images: more.images, rig: Object.assign({}, raw, { images: Object.assign({ picture: raw.images.picture }, more.images), parts: [{ id: 'face', art: Object.assign({}, own, { face: bare }) }] }) };
    }
    const allDone = node('p', { class: 'ui-maker__done', role: 'status' });
    /* What it is called. The file and the bar say it at once, the bar once the typing rests. */
    let naming = 0; const nameBox = node('input', { class: 'ui-input', type: 'text', maxlength: '80', autocomplete: 'off', spellcheck: 'false', placeholder: say('nameHint'), value: title, on: { input: () => { rename(nameBox.value); clearTimeout(naming); naming = global.setTimeout(keep, 350); }, change: () => { clearTimeout(naming); keep(); if (made) rebuild(true); } } }), nameRow = node('label', { class: 'ui-maker__name', hidden: true }, node('span', {}, say('naming')), nameBox);
    function rename(v) { title = String(v || '').trim().slice(0, 80); if (!made || made.rig.name === title) return; made = { rig: Object.assign({}, made.rig, { name: title }) }; unsaved = ''; if (o.onChange) o.onChange(made); }
    const crowd = node('div', { class: 'ui-maker__heads' }), crowdRow = node('div', { class: 'ui-maker__crowd', hidden: true }, node('span', {}, say('whichFace')), crowd);
    /* It found a face, but this is an animal; one that is not found either is shown with taps. */
    let triedPet = false; const wrong = btn('wrong', async () => { if (!triedPet && await seekPet()) return; begin(); }, { class: 'ui-btn ui-btn--sm' });
    /* ---- Three sections ----
       Line it up is free and says where the face is; refining works on this picture; the last one makes another picture of it. Each says in its line how it stands. What is seen of the
       character, what it can be told to do and the way back to the picture stay outside. On a narrow page one of them is open at a time. */
    let picky = false; const foldOf = (k, word, more, ...kids) => { const state = node('span', { class: 'ui-maker__state' }), at = node('details', { class: 'ui-maker__section' + more, 'data-ui-section': k }, node('summary', {}, node('strong', {}, say(word)), ' ', state), ...kids); return { k, el: at, state }; };
    const lined = foldOf('line', 'secLine', ' ui-maker__fix', node('div', { class: 'ui-maker__fixes' },
      node('div', { class: 'ui-maker__side' }, node('div', { class: 'ui-maker__set ui-maker__switches' }, eyesRow, eyesSays, mouthRow, mouthSays, kindRow), board, again1, crowdRow, tapBar, hint, node('div', { class: 'ui-maker__row ui-maker__ways' }, find, hand, wrong, ask)),
      node('div', { class: 'ui-maker__side' }, node('div', { class: 'ui-maker__set' }, teethRow, cutRow, node('label', { class: 'ui-maker__open' }, node('span', {}, say('opens')), opens), viewChoices(), node('label', { class: 'ui-maker__open' }, node('span', {}, say('shows')), shows)), more.el))), fix = lined.el;
    const refine = foldOf('refine', 'secRefine', '', node('div', { class: 'ui-maker__side' }, talks, smooth.el, faces.el, more.below)), fromWords = btn('fromWords', () => { aside(true); wish.focus(); }, { class: 'ui-btn ui-btn--sm' });
    const further = foldOf('more', 'secMore', '', node('div', { class: 'ui-maker__side' }, moreLook, faces.turns, node('div', { class: 'ui-maker__row' }, front, fromWords))), parts = [lined, refine, further];
    fix.open = true; fix.querySelector('summary').addEventListener('click', () => { picky = !fix.open; }); const narrow = () => el.clientWidth < 700, opens1 = (k) => parts.forEach((x) => { if (x.k === k) x.el.open = true; else if (narrow()) x.el.open = false; });
    parts.forEach((x) => x.el.addEventListener('toggle', () => { if (x.el.open && narrow() && phaseNow === 'ready') parts.forEach((q) => { if (q !== x) q.el.open = false; }); }));
    fix.addEventListener('toggle', () => { if (!fix.open) { swing.stop(); tryHere(false); return; } place(); if (face && !taps) zoom.face(); });
    /* How each of them stands, in its own line. */
    function states() {
      const eyes1 = set.eyes && !!face && face.eyes.length, mouth1 = set.mouth && !!face && face.mouth; lined.state.textContent = say(!face || unsure ? 'lookDots' : eyes1 && mouth1 ? 'marked' : eyes1 ? 'markedEyes' : mouth1 ? 'markedMouth' : 'markedFace'); lined.state.toggleAttribute('data-ui-look', !face || unsure);
      const all = face ? faces.pieces.filter((x) => faces.fits(x.name)) : [], n = all.filter((x) => x.used && PIECES[x.name] && PIECES[x.name].group === 'mouth').length, off1 = all.filter((x) => ['doubt', 'failed'].includes(x.state)).length, far = faces.progress;
      refine.state.textContent = faces.busy ? say('madeOf', far) : [n && say('mouthsNow', { count: n }), all.some((x) => x.name === 'shut' && x.used) && say('eyesNow'), off1 && say('notRight', { count: off1 })].filter(Boolean).join(', ') || say('nothingYet'); refine.state.toggleAttribute('data-ui-look', !!off1 && !faces.busy);
      further.state.textContent = say(style && STYLES[style] ? 'style_' + style : 'lookOwn'); eyesSays.hidden = set.eyes; mouthSays.hidden = set.mouth; further.el.hidden = front.hidden && moreLook.hidden && faces.turns.hidden && fromWords.hidden;
    }
    const work = node('div', { class: 'ui-maker__work' },
      node('section', { class: 'ui-maker__side ui-maker__result', 'aria-label': say('tryIt') }, stageHost, says, tries, undoRow, overRow, allDone, kept), node('div', { class: 'ui-maker__sections' }, ...parts.map((x) => x.el)));
    /* ---- Keeping it: what the bar says ----
       Kept is the character as it was when it was saved, as text; as soon as it is another one there is something to save again. */
    let away = false, sent = '', went = '', filed = '', saving = false, unsaved = '', fresh = 0, /* One that is being opened: with it comes what was kept of it, at once. */ arrives = null;
    const who = () => (title ? say('named', { name: title }) : say('unnamed')), textOf = (m) => m.text || (m.text = JSON.stringify(m.rig)), same = () => !!made && !!sent && textOf(made) === sent;
    function keep() {
      const there = !!made && !!face && phaseNow !== 'tap', v = { name: who(), app: o.app }; anew.hidden = seeIt.hidden = save.hidden = use.hidden = away; back.hidden = !away; anew.disabled = saving; nameRow.hidden = !there || away;
      const all = there && !away && !closing && !faces.busy && !smooth.busy && !faces.progress.held && drawsMouth() && faces.whole && !same(); allDone.hidden = !all; if (all !== !!allDone.firstChild) allDone.replaceChildren(...(all ? [UI.icon('circle-check'), node('span', {}, say('allDone'))] : []));
      if (away) bar.set('aside', say('aside', v)); else if (!there) bar.set(''); else if (saving) bar.set('saving', say('saving', v)); else if (same()) bar.set(fresh ? 'saved' : '', fresh ? went : '');
      else if (unsaved) bar.set('error', unsaved);
      else bar.set('ready', (filed && textOf(made) === filed ? say('filedOnly', v) : faces.busy ? say('unsavedEarly', v) : sent ? say(gains || 'unsavedAgain', v) : say(o.app ? 'unsavedIn' : o.onAccept ? 'unsaved' : 'unsavedFile', v)) + (still() ? ' ' + say(set.shut ? 'staysShut' : 'willShut') : ''));
      const choose1 = there && !away && !same() && still() && !set.shut && !faces.busy; ways1.hidden = !choose1; const sign1 = choose1 ? [changes(), !!(o.connect || fold)].join() : ''; if (ways1.dataset.uiSign !== sign1) { ways1.dataset.uiSign = sign1; ways1.replaceChildren(...(choose1 ? waysOut() : [])); bar.room(); }
      kept.hidden = !same(); whereTo.textContent = went;
    }
    /* A mouth that will stay shut is said where somebody saves, with the ways out of it: have it drawn, bend the one of the picture, or leave it. Saving is open all the time. */
    const small1 = { class: 'ui-btn ui-btn--sm' }, waysOut = (first = () => {}) => [changes() ? btn('letTalk', () => { first(); drawMouth(); }, small1) : o.connect || fold ? btn('connect', () => { first(); connect(); }, small1) : null, btn('bendIt', () => { set.bends = true; set.shut = false; rebuildNow(); }, small1), btn('keepShut', () => { set.shut = true; first(); rebuildNow(); }, small1)].filter(Boolean);
    function drawMouth() { if (asksLook()) { offerTalk(); const b = talks.querySelector('button'); if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); } } else offer(bills(needed(), cuts(), then()), letTalk(needed)); }
    const preview = previewer({
      say, btn, rig: () => (made && face ? made.rig : null), frame: o.frame, frames, look: (k) => look(k), line: () => greeting(), views: viewChoices(), hush: () => hush(), canHear: () => canHear(), hear: (bot, b) => { if (b.dataset.uiHear) hush(); else hear(bot, b); },
      shut: (close1) => (still() ? [node('p', {}, say(set.shut ? 'staysShut' : 'willShut')), ...(set.shut ? [btn('bendIt', () => { set.bends = true; set.shut = false; rebuildNow(); }, small1)] : waysOut(close1))] : [])
    });
    /* It is kept: said in the bar for a moment, and under the character as long as it is true. */
    function done(text, words) { sent = text; went = words; unsaved = ''; gains = ''; clearTimeout(fresh); fresh = global.setTimeout(() => { fresh = 0; const held = bar.held; keep(); if (held && bar.el.hidden) copyBtn.focus({ preventScroll: true }); }, 4000); keep(); }
    async function store() {
      if (!made || !face || saving || same()) return false; const now = made, mine = turn, text = textOf(now); let ok;
      try { ok = o.onAccept({ rig: now.rig, shape: framing ? framing.shape : shapeOf(), face: JSON.parse(JSON.stringify(face)) }); if (ok && typeof ok.then === 'function') { saving = true; unsaved = ''; keep(); ok = await ok; } }
      catch (e) { if (over) return false; saving = false; global.console.warn('maker: ' + ((e && e.message) || e)); if (mine === turn) unsaved = say('notSaved', { name: who(), why: !e || !e.message || /^(TypeError|TimeoutError|AbortError)$/.test(e.name) ? say('noAnswer') : e.message.replace(/[.\s]+$/, '') }); keep(); return false; }
      if (over) return false; saving = false; if (ok === false || mine !== turn) { keep(); return false; } done(text, say(o.app ? 'savedIn' : 'savedHere', { name: who(), app: o.app })); return true;
    }
    /* Start again: the character is put aside, not thrown away, until a new picture takes its place. */
    function aside(yes) {
      if (!p || away === yes) return; away = yes; if (yes) { halt(); tell(''); hush(); faces.halt(); bill.hidden = true; if (!face && !taps) phaseNow = 'empty'; } phase(phaseNow === 'busy' ? 'ready' : phaseNow); offerTalk(); const to = yes ? back : anew; if (!to.hidden && !bar.el.hidden) to.focus({ preventScroll: true });
    }
    const busy = node('div', { class: 'ui-maker__busy' }, node('span', { class: 'ui-spinner', 'aria-hidden': 'true' }), note, stop), el = node('div', { class: 'ui-maker', 'data-ui-phase': 'empty' }, file, camera, start, busy, bill, work, service()), bar = UI.stage.sums.keeper(el, [anew, back, seeIt, save].concat(o.onAccept ? use : [])), ways1 = node('div', { class: 'ui-maker__shut', hidden: true }); bar.el.firstChild.after(ways1); el.prepend(nameRow); el.append(preview.el); host.append(el); refresh();
    [eyesOn, mouthOn, teethOn, cutOn].forEach((x) => x.refresh());

    /* empty: no picture yet. busy: something is being worked out. tap: waiting for a finger. ready: there is a character. */
    const phase = (name) => { phaseNow = name; el.dataset.uiPhase = away ? 'empty' : name; if (name === 'tap' || (name === 'busy' && !face)) fix.open = true; if (name === 'tap') { eyesRow.hidden = mouthRow.hidden = eyesSays.hidden = mouthSays.hidden = true; } el.toggleAttribute('data-ui-picture', !!p && !away); work.setAttribute('aria-busy', String(name === 'busy')); if (name !== 'busy') { [find, ask, hand, front].forEach((b) => { if (b) b.disabled = false; }); } else [find, ask, hand, front].forEach((b) => { if (b) b.disabled = true; }); if (name !== 'ready') hush(); keep(); };
    /* Back to what the person can do now: use the character, show the face, or bring a picture. */
    const goOn = () => { if (!p) phase('empty'); else if (face) phase('ready'); else begin(); };
    const tell = (text, bad) => { note.textContent = text || ''; note.toggleAttribute('data-ui-bad', !!bad); el.toggleAttribute('data-ui-note', !!text); };
    const halt = () => { if (run) run.abort(); run = null; };
    /* One piece of work at a time, which Stop and the next picture end. What comes back after that is dropped. */
    async function during(text, job) {
      halt(); const mine = run = new AbortController(), here = turn; tell(text); bill.hidden = true; if (!(taps && taps.early)) phase('busy');
      try { const got = await job(mine.signal); return mine.signal.aborted || here !== turn || over ? undefined : (run = null, tell(''), got); }
      catch (e) { if (mine.signal.aborted || over) return undefined; run = null; if (!e || !e.uiWord) global.console.warn('maker: ' + ((e && e.message) || e)); goOn(); tell(e && e.name === 'SecurityError' ? say('elsewhere') : reason(e), true); return undefined; }
    }

    /* ---- From a picture to a face ---- */
    async function picture(src, from = null) {
      const mine = ++turn, got = await during(say('loading'), async () => { const url = src && typeof src === 'object' ? await text(src) : String(src); if (!UI.safeUrl(url)) throw fault('notPicture'); return image(url); });
      if (!got || mine !== turn) return false; /* Only now the one before is gone: a picture that cannot be opened costs nothing. */ faces.clear(); smooth.clear(); past = future = lost = null; every = null; picky = false; away = false; if (!from || !from.style) mother = null; if (!(from && (from.style || from.same)) && src !== photo) nameBox.value = title = String(o.name || '').trim().slice(0, 80); fileName = src && src.name ? String(src.name).replace(/\.\w+$/, '') : ''; if (!from || !from.style) { marks(own(o.keep)); style = o.style; photo = null; asIs = false; } else style = from.style; full = false; lent = null; elder = gains = ''; grain = 0; original = whole = unbarred(got); crop = [0, 0]; crowd.parentElement.hidden = true; asked = false; take(pixelsOf(original, o.size), from); placed(); born = from && from.who !== undefined ? from : null; nature = natureOf(from && from.who ? from.who : o.description); refresh(); if (o.finder) return seek(); begin(); return false;
    }
    /* Without the bar that an app or a site has put above or below the picture. */
    let above = 0;
    function unbarred(i) {
      above = 0; const q = pixelsOf(i, 1024), k = (i.naturalWidth || i.width) / q.w, [top, bottom] = barsOf(q); if (!top && !bottom) return i;
      above = round(top * k); const c = canvasOf(round(q.w * k), round((q.h - top - bottom) * k)); c.getContext('2d').drawImage(i, 0, -above); return c;
    }
    /* A small face in a large picture: the part around it, taken from the picture as it came, so that it is sharp. True when that was worth it. */
    function closer({ head }) {
      const k = (original.naturalWidth || original.width) / p.w, side = max(head.w, head.h) * 3, big = max(p.w, p.h); close = side <= big * .5; if (!close || full) return false; grain = 0;
      const c = canvasOf(round(min(side, p.w) * k), round(min(side, p.h) * k)), x = clamp(head.x - side / 2, 0, max(0, p.w - side)), y = clamp(head.y - side * .42, 0, max(0, p.h - side)); c.getContext('2d').drawImage(original, -x * k, -y * k); crop = [crop[0] + x * k, crop[1] + y * k]; original = c; take(pixelsOf(c, o.size)); placed(); return true;
    }
    /* Where the whole picture that was brought lies, in dots of the part that is used. */
    const placed = () => { const k = 1 / grained(); frame = { x: round(-crop[0] * k), y: round(-crop[1] * k), size: round((whole.naturalWidth || whole.width) * k) }; };
    function lay(next) {
      p = next; source = canvasOf(p.w, p.h); const g = source.getContext('2d'), m = g.createImageData(p.w, p.h); m.data.set(p.d); g.putImageData(m, 0, 0);
      shot.width = p.w; shot.height = p.h; shot.getContext('2d').drawImage(source, 0, 0); [field, stageHost].forEach((x) => x.style.setProperty('--ui-maker-ratio', p.w / p.h)); lines.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`);
    }
    function take(next, from = null) {
      lay(next); packs = null; face = null; found = null; taps = null; behind = false; layers = cutting = null; inPlace = !clear(p) && !backOf(p); triedPet = !o.finder || !o.finder.pet; alpha = null; made = null; sent = went = filed = unsaved = ''; clearTimeout(fresh); fresh = 0; more.clear(); tryHere(false); modes.hidden = true; Object.assign(set, { eyes: true, mouth: true, cutout: false, open: 1, shows: 0, bends: !!o.bends, shut: false }, from && from.on); opens.value = '1'; shows.value = '0'; Object.assign(view, { sign: '', on: false, look: null, from: 0, hand: false, name: '', frames: {} }); glides = false; intro = false; swing.stop(); zoom.to(WHOLE); place();
    }
    /* The finder first. When it knows no face there, the person shows it, and the finder may look once more where they point. `at`:
       another face of the picture than the main one. */
    async function seek(at) { const slow = global.setTimeout(early, SLOW); try { return await search(at); } finally { clearTimeout(slow); } }
    async function search(at, before) {
      if (!p) return false; if (!o.finder.find) return seekOld();
      let got = await during(say('finding'), (signal) => o.finder.find(source, { at, signal })); if (got === undefined) return false; if (!got && before) got = before;
      const doubt = !at && (!got || got.seen < CLEAR); if (doubt) { const shownIt = await byService('search'); if (shownIt !== false) return !!shownIt; if (await seekPet()) return true; }
      if (!got) { begin(); return false; } const seen = faceFound(got, p); if (!at) rest(got); const was = me.from; if (closer(seen)) return search([p.w / 2, p.h * .42], carried(got, was));
      found = got.side ? null : got; set.teeth = !got.side; if (found && !more.list.length) { const plain = backOf(p); if (plain) more.list = earsOn(p, plain, seen); } accept(seen); doubtful(got.seen < CLEAR || !!got.side); return true;
    }
    /* A connected service shows where the face is, once for each picture. `how`: 'press', a person asked for it; 'search', the finder is not sure: only when the app
       says so (point: 'auto') or the picture came from a service; 'talk', the picture is about to be sent for its mouth anyway. By itself only a question is
       asked, never a drawing. True: there is a face now; false: go on without; undefined: stop, the reason is said. */
    function ways() { return pointers({ look: o.look, painter }); }
    async function byService(how) {
      const mine = how === 'press' || o.point === 'auto' ? ways() : o.look && (how === 'talk' || born) ? ways() : []; if (asked || !mine.length) return false; asked = true;
      const got = await during(say('asking'), (signal) => pointed(p, mine, signal).catch((e) => { if (signal.aborted || how !== 'search') throw e; global.console.warn('maker: ' + e.message); return null; })); if (got === undefined) return undefined;
      if (!got) { if (how === 'press') { begin(); tell(say('notSeen'), true); } else if (how === 'talk') goOn(); return false; }
      if (!born) nature = ['animal', 'robot'].includes(got.kind) ? got.kind : 'person'; if (!special.value.trim()) marks((got.marks || []).join(', ')); specials.open = true; more.list = []; await shown(nearer(got)); return true;
    }
    const cheap = () => (o.look ? '' : price() + ' '), askHelp = () => offer(cheap() + say('goesTo'), () => inquire());
    /* A finder that has only `face` and `pet`, such as an app's own. */
    async function seekOld() {
      const got = await during(say('finding'), () => o.finder.face(source)); if (got === undefined) return false;
      if ((!got || got.seen < CLEAR) && await seekPet()) return true;
      if (!got) { begin(); return false; } const seen = faceOf(got, p); if (closer(seen)) return seekOld(); found = got; set.teeth = true; accept(seen); return true;
    }
    /* The faces of the picture as small pictures to choose from, when there are several. */
    let others = [];
    function rest(got) {
      const k = (original.naturalWidth || original.width) / p.w, most = max(...got.all.map((f) => f.size)); others = got.all.filter((f) => f.size > most * .3).slice(0, 12).map((f) => ({ at: f.at.map((v) => v * k), size: f.size * k, main: f.main })); if (others.length < 2) others = [];
      crowd.replaceChildren(...others.map((f, n) => {
        const c = canvasOf(88, 88), r = f.size * 1.7, b = node('button', { type: 'button', class: 'ui-maker__head', 'aria-pressed': String(!!f.main), 'aria-label': say('oneFace', { n: n + 1 }), on: { click: () => { crowd.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); again(f.at); } } }, c); c.getContext('2d').drawImage(whole, f.at[0] - r, f.at[1] - r, r * 2, r * 2, 0, 0, 88, 88); return b;
      })); crowd.parentElement.hidden = !others.length;
    }
    const earsOf = (a) => a.ears.map((tip, i) => { const at = between(tip, a.eyes[i], .62); return { at, tip, wide: span(at, tip) * .45, how: 'twitches' }; });
    /* An animal's face: its eyes and mouth stand for the taps, and its ears twitch by themselves. */
    async function seekPet() {
      triedPet = true; if (!o.finder.pet) return false; let got = await during(say('finding'), () => o.finder.pet(source)); if (!got) return false; got = nearer(got); triedPet = true;
      found = null; nature = born ? nature : 'animal'; set.teeth = false; more.list = got.agree > EARS ? [] : earsOf(got); accept(faceFrom(p, got)); doubtful(true); return true;
    }
    /* Points of the picture as it was, in dots of the closer one. */
    const carried = (v, was) => { const now = me.from, go = (x) => (Array.isArray(x) ? (x.length === 2 && typeof x[0] === 'number' ? x.map((q, k) => (was[k] + q * was[2] - now[k]) / now[2]) : x.map(go)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, q]) => [k, k === 'sure' || k === 'all' ? q : go(q)])) : x); return go(v); };
    /* Not sure of the face: its dots are shown at once. */
    function doubtful(yes) { unsure = yes; if (yes) { refine.el.open = false; opens1('line'); } states(); }
    /* The same points once the part around them has been taken closer. */
    function nearer(points) {
      const was = me.from, head = faceFrom(p, points).head; return closer({ head }) ? carried(points, was) : points;
    }
    async function shown(points) {
      points = nearer(points);
      const both = o.finder && points.eyes.length > 1 && points.mouth && (!points.kind || points.kind === 'person') ? await during(say('finding'), () => o.finder.face(source, points).catch(() => null)) : null; if (both === undefined) return;
      /* The finder looks there too, but only counts when it sees the same: on a dog it takes the nose for the mouth. */
      const wide = both && span(...points.eyes) * (points.exact ? .15 : .3), long = both && points.corners ? span(both.mouth.from, both.mouth.to) / span(...points.corners) : 1, same = both && long > .6 && long < 1.6 && [[both.eyeL.iris, points.eyes[0]], [both.eyeR.iris, points.eyes[1]], [between(both.mouth.from, both.mouth.to), points.mouth]].every(([a, b]) => span(a, b) < wide) ? both : null;
      found = same; set.teeth = !!same; accept(same ? faceOf(same, p) : faceFrom(p, points));
    }
    const inquire = async () => { asked = false; return !!await byService('press'); };
    /* A picture drawn for this: the same character from the front, or a new one from words. Sent once: a second try may be paid for twice. */
    async function draw(words) {
      if (words !== undefined) return invent(String(words).trim(), { keys: [] }); if (!draws()) return false;
      const got = await during(say('drawing'), async (signal) => asUrl(await painter.edit({ name: 'front', image: urlOf(onWhite(p), 'image/jpeg'), prompt: FRONT, aspect: '1:1', signal }))); return got ? picture(got, { same: true }) : false;
    }
    /* invent(who, { keys, body, scene }): the quiet picture of a new character, then the variants `keys` of it. */
    async function invent(who, how = {}) {
      if (!painter || !painter.can.create) return false;
      const plan = { who, body: !!how.body, sceneWords: how.scene || '', seed: floor(Math.random() * 2 ** 31), keys: (how.keys || []).concat(how.scene ? ['scene'] : []), redo: () => invent(who, how) };
      let failed = false; const got = await during(say('drawing'), async (signal) => { try { return await asUrl(await painter.create({ name: 'base', prompt: NEW(who, plan.body), aspect: '1:1', seed: plan.seed, signal })); } catch (e) { failed = !signal.aborted; throw e; } });
      if (!got) { if (failed) panel(note.textContent, [['retry', plan.redo]]); return false; } return picture(got, plan);
    }
    /* The quiet picture has a face now. Turned away or not found by itself: the person decides whether it will do. */
    function grow() {
      const plan = born; if (!plan || plan.begun || !plan.keys.length) return; const start = () => { plan.begun = true; faces.build(plan.keys); };
      if (found ? abs(sizesOf(found).yaw) > .12 : face.eyes.length === 1) panel(say('notFront'), [['retry', plan.redo], ['goOn', start]]); else start();
    }
    /* Some more variants of the picture that is there. */
    /* A picture with a place in it is taken apart when its faces are drawn: the character, and the place without it, which then does not bend with the head. One picture more, and one to cut it out where the service does that. */
    const place1 = () => (inPlace && !faces.has('scene') && faces.canAsk('scene') ? ['scene'] : []), cuts = () => (place1().length && painter && painter.can.cut ? 1 : 0);
    const improve = (keys) => (!(keys = keys.filter(faces.can)).length ? undefined : keys.every(faces.free) ? faces.build(keys) : offer(bills(keys), () => faces.build(keys)));

    /* A mouth is drawn or it stays shut: bent out of one picture it does not look like talking. `bends: true` has it bent all the same. */
    const isMouth = (x) => x.used && PIECES[x.name] && PIECES[x.name].group === 'mouth'; function drawsMouth() { return faces.pieces.some(isMouth) || smooth.has('mouth'); }
    function still() { return !!face && !!face.mouth && set.mouth && !set.bends && !drawsMouth(); }
    function changes() { if (facesBy() && facesBy().can && facesBy().can.edit) return true; const can = painter ? painter.can : {}; return !!can.edit || (levelOf(painter) === 'seed' && !!born && born.seed !== null); }
    /* The faces it still needs to talk with a mouth of its own. */
    const needed = () => setOf('quick', joins).filter((k) => faces.fits(k) && !faces.good(k) && faces.can(k)).concat(place1());
    /* The line under a character that does not talk yet, and what its button does: draw the mouth, or name a service first. */
    const counted = (word, far, b) => { if (word === 'retryOff') b.append(' (' + far.off.length + ')'); return b; };
    function offerTalk() { kindNow();
      const quiet = still(), bent = !!face && !!face.mouth && set.mouth && !quiet && !drawsMouth(); eyesRow.hidden = mouthRow.hidden = !face || !!taps; [teethRow, opens.parentElement].forEach((x) => { x.hidden = !bent; }); tries.hidden = quiet;
      const far = faces.progress, link = !!(o.connect || fold); let text = '', word = '', job = null, going = false, large = false;
      if (faces.busy) { const by = painterFor('open'), left = max(0, turns(far.count - far.done, 0, by) * (far.seconds || num(o.seconds || (by && by.seconds))) - far.gone); text = say('drawingFaces', far) + (far.now.length ? ' ' + say('nowFace', { names: far.now.map((k) => say('face_' + k)).join(', ') }) : '') + (left > 50 ? ' ' + say('takesMore', { minutes: Math.ceil(left / 60) }) : takes(left)); word = 'stop'; job = () => faces.halt(); going = true; }
      else if (far.held || far.waiting) { text = far.held || say('stopped', far); word = painter || facesBy() ? 'goOn' : ''; job = () => faces.resume(); large = true; }
      else if (((quiet || bent) && asksLook()) || unsaid()) { looks(); placeTalks(); offerWays(); overNow(); states(); return; }
      else if (quiet && !lost) { large = true; if (changes()) { text = say('drawnTalk') + ' ' + bills(needed(), cuts(), then()); word = 'letTalk'; job = letTalk(needed); } else { text = say(painter ? 'onlyNew' : link ? 'toTalk' : 'noService'); word = link ? 'connect' : ''; job = connect; } }
      else if (bent && !lost && (changes() || link)) { text = say('bentTalk') + (changes() ? ' ' + bills(needed(), cuts(), then()) : ''); word = changes() ? 'letTalk' : 'connect'; job = changes() ? letTalk(needed) : connect; }
      else if (far.off.length && changes()) { const again = far.off; text = say('someOff', { names: again.map((k) => say('face_' + k)).join(', ') }) + ' ' + bills(again); word = 'retryOff'; job = () => faces.build(again); }
      else if (lost && changes()) { const all1 = lost.filter((k) => faces.fits(k) && faces.can(k)); if (all1.length) { text = say('lookDrew', { names: all1.map((k) => say('face_' + k)).join(', ') }) + ' ' + bills(all1); word = 'drawThese'; job = () => faces.build(all1); large = true; } }
      else if (elder && style && set.mouth && changes()) { text = say('seenDouble') + ' ' + bills(lipsNow()); word = 'mouthsAgain'; job = () => lipsAgain(lipsNow()); }
      if (face) { offerLooks(); placeTalks(); } offerWays(); keep(); overNow(); states(); talks.hidden = !face || !text; if (talks.hidden) { talks.dataset.uiSays = ''; return; }
      const sign = text + word; const bar1 = () => { const q = talks.querySelector('progress'); if (q) q.value = far.done + (far.now.length && (far.seconds || num(o.seconds)) ? min(.9, far.gone / (far.seconds || num(o.seconds))) : 0); }; if (talks.dataset.uiSays === sign) { bar1(); return; } talks.dataset.uiSays = sign;
      talks.replaceChildren(...[node('p', { role: 'status' }, text), going && node('progress', { class: 'ui-progress', max: String(far.count), value: String(far.done) }), word && counted(word, far, btn(word, job, { class: 'ui-btn' + (large ? ' ui-btn--primary ui-btn--lg' : ' ui-btn--sm') }))].filter(Boolean));
    }
    /* A person in a photo is drawn first (styles.js). Whether it is a photo cannot be told from its dots: smooth renders and retouched photos are alike there. So the
       person says when it is a drawing already, or wants the photo all the same. */
    function asksLook() { return !!(o.styles && o.styles.length && changes() && nature === 'person' && face && !born && !style && !asIs); }
    const draws = () => !!painter && !!painter.can && !!painter.can.edit, styled = () => (o.styles || []).filter((k) => STYLES[k]);
    const lookRow = node('div', { class: 'ui-maker__looks', role: 'group', 'aria-label': say('otherLook') }, ...styled().map((k) => node('button', { type: 'button', class: 'ui-btn', 'data-ui-style': k, on: { click: () => redrawn(k) } }, say('style_' + k)))), lookSays = node('p', { class: 'ui-maker__hint' }), lookNext = node('div', { class: 'ui-maker__side' });
    function looks() {          // the looks need a painter for the whole picture; whether it is a drawing is asked without one too
      manner.hidden = teethAsk.hidden = true; keep(); talks.hidden = false; const able = draws() && !drawsMouth(), text = able ? say('photoDrawn') + ' ' + price() + ' ' + say('goesTo') : say('drawnOrPhoto'), sign = text + 'looks'; moreLook.hidden = able || !canLook(); if (talks.dataset.uiSays === sign) return; talks.dataset.uiSays = sign; const plain = { class: 'ui-btn ui-btn--sm ui-btn--ghost' };
      talks.replaceChildren(...[node('p', {}, text), able && lookRow, node('div', { class: 'ui-maker__row' }, btn('isDrawing', () => isNow(true), plain), btn('keepPhoto', () => isNow(false), plain))].filter(Boolean));
    }
    /* Another look, whenever a service can draw the whole picture. The same buttons as where a photo is asked about: they stand in one place at a time. */
    const canLook = () => draws() && styled().length > 0 && !!face && nature === 'person';
    function offerLooks() {
      moreLook.hidden = !canLook(); fromWords.hidden = !painter || !painter.can || !painter.can.create; if (moreLook.hidden) return; lookSays.textContent = say('looksMore') + ' ' + price() + ' ' + say('goesTo'); [...lookRow.children].forEach((b) => { b.disabled = faces.busy; b.setAttribute('aria-pressed', String(b.dataset.uiStyle === style)); });
      if (lookRow.parentElement !== moreLook) moreLook.replaceChildren(node('strong', {}, say('otherLook')), lookSays, lookRow, lookNext);
    }
    /* After another look its next step stands under the looks; else it is the first thing of refining. */
    function placeTalks() { const to = lost ? lookNext : refine.el.querySelector('.ui-maker__side'); if (talks.parentElement !== to) to.prepend(talks); }
    /* A look the maker drew itself is a drawing, whatever was there before. */
    function kindNow() { const was = style || asIs ? (style ? 'drawn' : 'photo') : ''; kindRow.hidden = !face || !was || !!photo || nature !== 'person' || !(o.styles && o.styles.length); if (was) kindBox.value = was; }
    async function isNow(drawn) { asIs = true; style = drawn ? 'drawn' : ''; offerTalk(); if (made) { await rebuildNow(); gained(); offerTalk(); } }
    /* mother: the character as it was before its first look, which every further look is drawn from. It goes along in the file, so that the picture is never lost. */
    const faceOnly = (rig) => { const M = rig.maker || {}; return { size: rig.size, url: M.source || rig.images.picture, face: M.face || face }; };
    async function redrawn(k) {
      if (!draws() || !made || faces.busy || saving) return false; const was = snapshot('newLook'), names = faces.pieces.filter((x) => (x.used || x.state === 'waiting') && PIECES[x.name]).map((x) => x.name), plain1 = mother || Object.assign(JSON.parse(bareText()), {}), { size: [W, H], url, face: f } = faceOnly(plain1);
      const from = await image(url), view1 = viewOf({ w: W, h: H }, f), q = (from.naturalWidth || from.width) / W, send = canvasOf(1024, 1024), g = send.getContext('2d'), side = min(max(view1.size * 1.25, view1.size), max(W, H)), x = clamp(f.head.x - side / 2, 0, max(0, W - side)), y = clamp(f.head.y - side * .48, 0, max(0, H - side));
      g.fillStyle = 'white'; g.fillRect(0, 0, 1024, 1024); g.imageSmoothingQuality = 'high'; g.drawImage(from, x * q, y * q, side * q, side * q, 0, 0, 1024, 1024);
      const on = { eyes: set.eyes, mouth: set.mouth }, got = await during(say('drawingLook'), async (signal) => asUrl(await painter.edit({ name: 'style-' + k, image: send.toDataURL('image/png'), prompt: drawnIn(k, special.value.trim()), aspect: '1:1', signal }))); if (!got) return false;
      photo = got; mother = plain1; const there = await picture(got, { style: k, on }); past = was; lost = names.length ? names : was.lost; opens1('more'); offerTalk(); return there;
    }
    /* The character without what was drawn for it, as text. */
    function bareText() { const rig = JSON.parse(textOf(made)), M = rig.maker || {}; delete M.first; (rig.parts || []).forEach((q) => Object.values(q.arts || {}).forEach((a) => { if (!a.face) return; Object.values(a.face.takes || {}).forEach((g) => Object.values(g).forEach((t) => { delete rig.images[t.image]; })); delete a.face.takes; Object.values(a.face.strips || {}).forEach((t) => { delete rig.images[t.sheet]; }); delete a.face.strips; })); return JSON.stringify(rig); }
    /* Who draws which face: `faces`, a painter of its own such as one on this computer, for all that stays in its place; turns and what is behind need the whole picture, which is for the other one. */
    function painterFor(k) { const whole = k === 'scene' || (PIECES[k] && PIECES[k].group === 'turns'); const mine = facesBy(); return (whole ? painter || (mine && !mine.can.mask ? mine : null) : mine || painter) || null; }
    /* How many pictures, what they cost and where they go, for each of the two. more: pictures for the other one on top; last: what is said before the address. */
    function bills(all1, more = 0, last = '', paid = false) {
      const keys = all1.filter((k) => paid || !faces.free(k));
      const own = facesBy() ? keys.filter((k) => painterFor(k) === facesBy()).length : 0, rest = keys.length - own + more, to = (by) => say('goesTo', { provider: by.name || say('provider') }), mine = own ? costs(facesBy().price, facesBy().plan, own) + takes(turns(own, 0, facesBy()) * num(facesBy().seconds)) + ' ' : '';
      return mine + (own ? last + to(facesBy()) : '') + (own && rest ? ' ' : '') + (rest || !own ? price(rest) + ' ' + (own ? '' : last) + say('goesTo') : '');
    }
    /* Before the mouth is drawn its place has to be right: where the finder was not sure, the vision model is asked first. */
    const letTalk = (needed) => async () => { if (unsure && await byService('talk') === undefined) return; faces.build(needed()); };
    /* The app's own way to its settings, which may answer with a painter; else the card on this page. */
    async function connect() {
      if (o.connect) { const got = await o.connect(); if (got && got.can) { painter = got; refresh(); } return; }
      fold.open = true; if (fold.scrollIntoView) fold.scrollIntoView({ block: 'nearest' }); const first = fold.querySelector('select, input'); if (first) first.focus({ preventScroll: true });
    }
    /* Who paints what lies under a chest: `under`, a painter of its own, else the one that draws the faces. */
    const filler = () => o.under || painter;
    const costs = (each, plan, n) => { const many = n > 1; return say(!each ? (many ? 'manyNone' : 'costNone') : plan ? (many ? 'manyPlan' : 'costPlan') : many ? 'many' : 'cost', { usd: (num(each) * n).toFixed(2), count: n }); }, price = (n = 1, before = 0) => costs(o.price || (painter && painter.price) || 0, o.plan || (painter && painter.plan), n) + lasts(n, before);
    /* How long it takes, as many at a time as the painter takes, `before` them those the others wait for; when the painter says how long one picture does. */
    const lasts = (n, before = 0) => { return takes(turns(n - before, before) * num(o.seconds || (painter && painter.seconds))); }, takes = (given) => { const all = num(given); return !all ? '' : ' ' + (all < 50 ? say('takesSeconds', { seconds: max(10, round(all / 10) * 10) }) : say('takes', { minutes: max(1, round(all / 60)) })); };
    const turns = (n, before = 0, by = painter) => before + Math.ceil(n / ((by && by.parallel) || 1)), then = () => (joinsFor ? say('thenSmooth', { minutes: joinsFor }) + ' ' : '');
    /* What leaves the page, to whom and for how much is said before it does. panel(text, [[word, job, values]]) asks; Cancel is always there. */
    function panel(what, choices, quietly) {
      bill.replaceChildren(node('p', {}, what), node('div', { class: 'ui-maker__row' }, ...choices.map(([k, job, v], i) => node('button', { type: 'button', class: 'ui-btn ui-btn--sm' + (i ? '' : ' ui-btn--primary'), on: { click: () => { bill.hidden = true; job(); } } }, say(k, v))), btn('cancel', () => { bill.hidden = true; }, { class: 'ui-btn ui-btn--sm' }))); bill.hidden = false; if (quietly) return; bill.querySelector('button').focus({ preventScroll: true }); if (bill.scrollIntoView) bill.scrollIntoView({ block: 'nearest' });
    }
    const offer = (what, yes) => panel(what, [['go', yes]]);
    /* A new character, and the faces it needs to talk when the service can draw them; the moods can be asked for later. `more`: pictures that come
       on top; `seeded`: the quiet picture will have a seed of ours. */
    function choose(where, { more: extra, seeded }, yes) {
      const level = levelOf(painter), able = level === 'mask' || level === 'edit' || (level === 'seed' && (seeded || (born && born.seed !== null)));
      const keys = able ? setOf('quick', joins) : []; offer(price(keys.length + extra, extra) + ' ' + (keys.length ? then() : '') + where, () => yes(keys));
    }
    /* What can be asked for depends on the service, which a person may name here when the app allows it. */
    function refresh() { knowSource(); const can = painter ? painter.can : {}; words.hidden = !can.create; front.hidden = !can.edit; ask.hidden = !ways().length; start.toggleAttribute('data-ui-two', !!can.create); faces.show(); offerTalk(); }
    function service() {
      if (!o.settings || !UI.painter) return null; const box = node('div'), s = o.settings === true ? {} : o.settings;
      fold = node('details', { class: 'ui-maker__service' }, node('summary', {}, say('service')), box); UI.painter.card(box, Object.assign({}, s, { onPainter: (made, settings) => { painter = made; refresh(); if (still() && changes()) { fold.open = false; const go = talks.querySelector('button'); if (go) go.focus(); } if (s.onPainter) s.onPainter(made, settings); } })); return fold;
    }

    /* ---- Taps on the picture ---- */
    const STEPS = [['tapEye', 'noEye'], ['tapEye2', 'oneEye'], ['tapMouth', 'noMouth']];
    /* askTaps(steps, done): one question after another, each with a button for "there is none"; done gets a point or null for each. */
    function askTaps(steps, done, help = 'tapShow') { tryHere(false); modes.hidden = true; halt(); tell(''); bill.hidden = true; taps = { steps, done, got: [] }; tapHelp.textContent = say(help); place(); nextTap(); phase('tap'); point([p.w / 2, p.h * .4]); zoom.whole(); field.focus({ preventScroll: true }); }
    /* A tap for something that moves may be anywhere: all of the picture is shown for it, and then what was added, or the view from before when nothing was. */
    let before = null; function showWhere(steps, done) { before = zoom.view; const n = more.list.length; askTaps(steps, (got) => { done(got); if (more.list.length === n) zoom.to(before, 260); before = null; /* What was hidden for the taps is above the picture again. */ seen1(); }); seen1(); }
    const seen1 = () => { if (board.scrollIntoView) board.scrollIntoView({ block: 'nearest' }); };
    const chestBox = (x) => { const a = x.pair.flatMap(({ at, size }) => [[at[0] - size[0] * 1.35, at[1] - size[1] * 1.45], [at[0] + size[0] * 1.35, at[1] + size[1] * 1.45]]); return boxOf(a); }, boxOf = (list) => [0, 1].map((c) => clamp(min(...list.map((q) => q[c])) / [p.w, p.h][c])).concat([0, 1].map((c) => clamp(max(...list.map((q) => q[c])) / [p.w, p.h][c])));
    function appeared(x) {
      if (x.pair) { intro = true; shownDots = ''; place(); chestMoves(); zoom.frame(chestBox(x)); return; } const wide = max(x.wide || 0, max(p.w, p.h) * .05), list = [x.at].concat(x.tip ? [x.tip] : []).flatMap((q) => [[q[0] - wide, q[1] - wide], [q[0] + wide, q[1] + wide]]); zoom.frame(boxOf(list), (before || zoom.view).s);
    }
    const chestMoves = () => { if (trying) return; const x = more.chest; if (x && face) swing.play(more.hung(x), face, p); };
    const TAPPED = ([one, two, mouth]) => { const eyes = [one, two].filter(Boolean); if (eyes.length || mouth) { picky = true; shown({ eyes, mouth }); } else { begin(); tell(say('nothing'), true); } };
    /* Still looking after a while: the taps are there already. The first one ends the search; a face that is found first ends the taps. */
    function early() { if (!run || phaseNow !== 'busy' || !p) return; const going = run; run = null; askTaps(STEPS, TAPPED, 'tapEarly'); run = going; taps.early = true; tell(say('stillLooking')); }
    function begin() {
      face = null; if (taps && taps.early) { taps.early = false; tapHelp.textContent = say('tapHelp'); tell(''); } else askTaps(STEPS, TAPPED, 'tapHelp');
      if (!asked && ways().length) panel(say('canAsk') + ' ' + cheap() + say('goesTo'), [['ask', () => inquire()]], true);
    }
    function nextTap() { const [ask, none] = taps.steps[taps.got.length]; task.textContent = say(ask); skip.textContent = say(none); }
    function tapped(at) {
      if (!taps) return; if (taps.early) { taps.early = false; halt(); tell(''); tapHelp.textContent = say('tapShow'); } taps.got.push(at); if (!at && taps.steps[0][1] === 'cancel') { const { done } = taps; taps = null; done([]); return; }
      if (taps.steps === STEPS && taps.got.length === 1 && !at) taps.got.push(null);                     // without a first eye there is no second
      place(); if (taps.got.length < taps.steps.length) { nextTap(); return; } const { done, got } = taps; taps = null; done(got);
    }
    /* Where the pointer is on the picture, at any zoom; `free`: also beside it. */
    const where = (e, free) => { const b = overIt.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; return free ? [x * p.w, y * p.h] : [clamp(x) * p.w, clamp(y) * p.h]; };
    field.addEventListener('click', (e) => {
      if (taps && p && !zoom.quiet) { tapped(where(e)); return; }
      /* Where both halves are, a tap says which of them is in front. */
      const x = more.chest; if (!x || !p || trying || zoom.quiet || e.target.closest('.ui-maker__dot')) return; const at = where(e); if (x.pair.every((q) => hypot((at[0] - q.at[0]) / q.size[0], (at[1] - q.at[1]) / q.size[1]) < 1)) cycle(handles().find((h) => h.tap));
    });
    /* The next way for two halves to meet, seen in the lines at once. */
    function cycle(h) { if (!h) return; h.tap(); more.told(); place(); tell(say('meet_' + meets(more.chest))); rebuild(); }
    /* Without a pointer: the arrows move a cross, Enter sets it. */
    let cross = [0, 0]; const point = (at) => { cross = [clamp(at[0], 0, p.w), clamp(at[1], 0, p.h)]; aim.style.left = cross[0] / p.w * 100 + '%'; aim.style.top = cross[1] / p.h * 100 + '%'; };
    const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }, stepOf = (e) => max(p.w, p.h) * (e.shiftKey ? .03 : .006) / zoom.s;
    field.addEventListener('keydown', (e) => { if (!taps || e.target !== field) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapped(cross.slice()); } else if (ARROWS[e.key]) { e.preventDefault(); point(move(cross, ARROWS[e.key].map((v) => v * stepOf(e)))); zoom.reveal([cross[0] / p.w, cross[1] / p.h]); } });

    /* ---- The dots on the picture ---- */
    const move = (at, d) => [at[0] + d[0], at[1] + d[1]], turnOf = (e) => angleOf(e.from, e.to);
    /* An eye turned about its middle, all its points alike: the line from corner to corner is its angle in the file, and on the stage. `from` stays the left one. */
    function turnEye(e, mid, by) { const t = turnOf(e), a = Math.atan2(Math.sin(by), Math.cos(by)), go = clamp(t + a, -1.5, 1.5) - t; ['from', 'to', 'up', 'down', 'iris', 'brow'].forEach((k) => { if (e[k]) e[k] = from(mid, go, e[k][0] - mid[0], e[k][1] - mid[1]); }); }
    /* One dot for each thing that can be off: where it is, and what a drag to a new place means. */
    function handles() {
      if (taps) return taps.got.filter(Boolean).map((at) => ({ k: 'tap', at }));
      if (!face) return []; const list = [], m = face.mouth;
      if (set.eyes) face.eyes.forEach((e, n) => {
        const mid = between(e.from, e.to), t = turnOf(e), dot1 = p.w / (field.clientWidth || p.w) / zoom.s, away = 12 * dot1, w0 = span(mid, e.to), h0 = span(mid, e.up), high = (to) => { const h = max(2, abs((to[0] - mid[0]) * -Math.sin(t) + (to[1] - mid[1]) * Math.cos(t)) - away); e.up = from(mid, t, 0, -h); e.down = from(mid, t, 0, h); }, wide = (to) => { const w = max(3, span(mid, to) - away); e.from = from(mid, t, -w, 0); e.to = from(mid, t, w, 0); };
        /* The one that turns it stands off its outer upper corner, as on any frame that can be turned. */
        const corner = [(n ? 1 : -1) * (w0 + 22 * dot1), -h0 - 28 * dot1];
        /* A little outside the eye, where a finger can tell them apart; the middle lies on top. */
        list.push({ k: 'eyeWide', n, at: from(mid, t, (n ? 1 : -1) * (w0 + away), 0), drag: wide }, { k: 'eyeHigh', n, at: from(mid, t, 0, -h0 - away), drag: high }, { k: 'eyeTurn', n, shape: 'turn', at: from(mid, t, ...corner), turn: (by) => turnEye(e, mid, by), drag: (to) => turnEye(e, mid, angleOf(mid, to) - angleOf([0, 0], corner) - t) }, { k: 'eye', n, at: mid, main: true, turn: (by) => turnEye(e, mid, by), drag: (to) => { const d = [to[0] - mid[0], to[1] - mid[1]]; ['from', 'to', 'up', 'down', 'iris', 'brow'].forEach((x) => { if (e[x]) e[x] = move(e[x], d); }); } });
      });
      if (m && set.mouth) {
        const open = span(m.top, m.bottom) > span(m.from, m.to) * .04;
        list.push({ k: 'mouthLeft', at: m.from, drag: (to) => { m.from = to; } }, { k: 'mouthRight', at: m.to, drag: (to) => { m.to = to; } });
        if (open) list.push({ k: 'upper', at: m.top, drag: (to) => { m.top = to; } }, { k: 'lower', at: m.bottom, drag: (to) => { m.bottom = to; } });
        else list.push({ k: 'mouth', at: m.top, main: true, drag: (to) => { const d = [to[0] - m.top[0], to[1] - m.top[1]]; ['from', 'to', 'top', 'bottom', 'chin'].forEach((x) => { m[x] = move(m[x], d); }); } });
        list.push({ k: 'chin', at: m.chin, drag: (to) => { m.chin = to; } });
      }
      return list.concat(more.handles([p.w, p.h], p.w / (field.clientWidth || p.w) / zoom.s));
    }
    /* What a dot does, as a small drawing in it. */
    const GLYPHS = { move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3', hang: 'M5 4h14M12 4v7M12 11a4.5 4.5 0 1 0 4.5 4.5', low: 'M12 3v18M7.5 7.5L12 3l4.5 4.5M7.5 16.5L12 21l4.5-4.5', wide: 'M3 12h18M7.5 7.5L3 12l4.5 4.5M16.5 7.5L21 12l-4.5 4.5', meet: 'M8.5 6.5a5.5 5.5 0 1 0 .01 0M15.5 6.5a5.5 5.5 0 1 0 .01 0', turn: 'M19.5 12a7.5 7.5 0 1 1-2.6-5.7M17.5 2v4.8h-4.8' };
    const glyph = (k) => { const g = doc.createElementNS(SVG, 'svg'), line = doc.createElementNS(SVG, 'path'); g.setAttribute('viewBox', '0 0 24 24'); g.setAttribute('aria-hidden', 'true'); line.setAttribute('d', GLYPHS[k]); g.append(line); return g; };
    /* The name of the dot that is pointed at, chosen or held, beside it: over it, higher under a finger, and below it where there is no room. */
    let tipped = -1, tipTimer = 0; function tipFor(i, finger) { clearTimeout(tipTimer); tipped = i; tip.toggleAttribute('data-ui-finger', !!finger); tip.textContent = dots.children[i].getAttribute('aria-label'); tip.hidden = false; tipAt(); }
    function tipAt() {
      const h = handles()[tipped]; if (tip.hidden || !h || h.k === 'tap') { tip.hidden = true; return; } const f = field.getBoundingClientRect(), b = overIt.getBoundingClientRect(), x = b.left - f.left + h.at[0] / p.w * b.width, y = b.top - f.top + h.at[1] / p.h * b.height, half = tip.offsetWidth / 2 + 4, high = tip.hasAttribute('data-ui-finger') ? 58 : 20, up = y - high - tip.offsetHeight > 2;
      tip.style.left = h.at[0] / p.w * b.width + clamp(x, half, max(half, f.width - half)) - x + 'px'; tip.style.top = h.at[1] / p.h * b.height + (up ? -high - tip.offsetHeight : 22) + 'px';
    }
    function tipOff(i, ms = 1200) { clearTimeout(tipTimer); tipTimer = global.setTimeout(() => { if (tipped === i) tip.hidden = true; }, ms); }
    let shownDots = '';
    function place() {
      const list = handles(), sign = list.map((h) => h.k + (h.n || 0)).join();
      if (sign !== shownDots) {
        shownDots = sign; tip.hidden = true; if (letGo) letGo(); dots.replaceChildren(...list.map((h, i) => {
          if (h.k === 'tap') return node('span', { class: 'ui-maker__dot', 'data-ui-kind': 'tap' });
          const name = say(h.k) + (h.nr ? ' ' + h.nr : ''), dot = node('button', { type: 'button', class: 'ui-maker__dot', 'data-ui-kind': h.main ? 'main' : 'edge', 'data-ui-shape': h.shape || null, 'aria-label': name }, h.shape ? glyph(h.shape) : null, h.nr ? node('span', {}, String(h.nr)) : null, intro && h.named ? node('bdi', { class: 'ui-maker__named', 'data-ui-side': h.named, 'aria-hidden': 'true' }, say(h.k)) : null); let held = null, start = null, went1 = false;
          const now = () => handles()[i], go = (to) => { const q = now(); unsure = false; if (more.chest && !h.keeps) { more.chest.since = Date.now(); if (h.chest) renew(more.chest); } q.drag(q.free ? [clamp(to[0], -p.w, p.w * 2), clamp(to[1], -p.h, p.h * 2)] : [clamp(to[0], 0, p.w), clamp(to[1], 0, p.h)]); after(); }, after = () => { place(); if (h.chest) { if (intro) { intro = false; dots.querySelectorAll('.ui-maker__named').forEach((x) => x.remove()); } chestMoves(); } rebuild(true); };
          const done = () => { held = start = null; grip = ''; letGo = null; dot.removeAttribute('data-ui-held'); if (now()) tipOff(i); };
          dot.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); dot.focus({ preventScroll: true }); const q = now(), at = where(e, q.free), is = q.is || q.at; held = [is[0] - at[0], is[1] - at[1]]; start = e.pointerType === 'touch' ? [e.clientX, e.clientY] : null; grip = 'pressed'; went1 = false; letGo = done; dot.setAttribute('data-ui-held', ''); tipFor(i, e.pointerType === 'touch'); if (h.chest) chestMoves(); try { dot.setPointerCapture(e.pointerId); } catch (x) { /* it moves without */ } });
          /* A finger rests before it drags: until it has gone a little way the second one may still come for a pinch. */
          dot.addEventListener('pointermove', (e) => { if (!held) return; if (start) { if (hypot(e.clientX - start[0], e.clientY - start[1]) < 4) return; start = null; } grip = 'moved'; went1 = true; go(move(where(e, now().free), held)); tipFor(i, e.pointerType === 'touch'); }); ['pointerup', 'pointercancel'].forEach((type) => dot.addEventListener(type, () => { if (held) done(); }));
          if (h.tap) dot.addEventListener('click', () => { if (went1) { went1 = false; return; } cycle(now()); });
          dot.addEventListener('pointerenter', (e) => { if (!grip && e.pointerType !== 'touch') tipFor(i); }); dot.addEventListener('pointerleave', () => { if (!held && tipped === i) tipOff(i, 0); }); dot.addEventListener('blur', () => { if (tipped === i) tipOff(i, 0); });
          dot.addEventListener('focus', () => { const q = now(); if (!q || grip) return; if (dot.matches(':focus-visible')) { zoom.reveal([q.at[0] / p.w, q.at[1] / p.h]); tipFor(i); } });
          dot.addEventListener('keydown', (e) => { const d = ARROWS[e.key], q = now(); if (!d) return; e.preventDefault(); e.stopPropagation(); if (q.turn && (h.shape === 'turn' || h.shape === 'hang' || e.ctrlKey || e.altKey || e.metaKey)) { q.turn((d[0] + d[1]) * (e.shiftKey ? 5 : 1) * (h.chest ? 3 : 1) * Math.PI / 180); after(); } else go(move(q.is || q.at, d.map((v) => v * stepOf(e)))); const at = now().at; zoom.reveal([at[0] / p.w, at[1] / p.h]); tipFor(i); });
          return dot;
        }));
      }
      list.forEach((h, i) => { dots.children[i].style.left = h.at[0] / p.w * 100 + '%'; dots.children[i].style.top = h.at[1] / p.h * 100 + '%'; });
      /* The outlines: each eye, and the lips as the character has them. */
      const n = (v) => round(v * 10) / 10, arc = (a, b, c) => `M${n(a[0])} ${n(a[1])}Q${n(2 * b[0] - (a[0] + c[0]) / 2)} ${n(2 * b[1] - (a[1] + c[1]) / 2)} ${n(c[0])} ${n(c[1])}`;
      const drawn = taps || !face ? [] : (set.eyes ? face.eyes.flatMap((e) => [arc(e.from, e.up, e.to), arc(e.from, e.down, e.to)]) : []).concat(face.mouth && set.mouth ? [arc(face.mouth.from, face.mouth.top, face.mouth.to), arc(face.mouth.from, face.mouth.bottom, face.mouth.to)] : [], list.filter((h) => h.shape === 'turn').map((h) => { const e = face.eyes[h.n], a = e[h.n ? 'to' : 'from']; return { kind: 'stem', d: `M${n((a[0] + e.up[0]) / 2)} ${n((a[1] + e.up[1]) / 2)}L${n(h.at[0])} ${n(h.at[1])}` }; }), more.lines());
      lines.replaceChildren(...drawn.map((d) => { const path = doc.createElementNS(SVG, 'path'); path.setAttribute('d', d.d || d); if (d.kind) path.setAttribute('data-ui-kind', d.kind); return path; }));
      const chest = more.list.find((x) => x.pair); again1.hidden = !chest || !!taps; if (chest) off(again1, JSON.stringify(chest.pair) === chest.first); off(zoomFace, !face); tipAt();
    }

    /* ---- From a face to a character ---- */
    function accept(next) { taps = null; unsure = false; face = next; face.mouth = wholeMouth(p, face); if (!face.eyes.length) set.eyes = false; if (!face.mouth) set.mouth = false; fix.open = picky; if (!picky) opens1('refine'); wrong.hidden = triedPet; phase('ready'); [eyesOn, mouthOn, teethOn, cutOn].forEach((x) => x.refresh()); viewsNow(); offerTalk(); place(); if (fix.open) zoom.face(); if (el.getRootNode().activeElement === field && dots.firstChild) dots.firstChild.focus({ preventScroll: true }); build(true); if (faces.pieces.length) faces.redo(); faces.show(); grow(); }
    /* Dragging builds again at once, at most once for each drawing of the page. */
    function rebuild(soon) { place(); if (timer) return; timer = global.setTimeout(() => { timer = 0; build(); }, soon ? 30 : 0); }
    async function build(first) {
      if (over || !p || !face) return; const mine = turn; builds++;
      try {
        if (faces.pieces.some((x) => x.name === 'scene' && x.used) && !set.cutout && !behind) { behind = true; set.cutout = true; alpha = cutting = null; cutOn.refresh(); }
        if (set.cutout && !alpha) { tell(say('cutting')); const job = cutting = cutting || cut().catch((e) => { cutting = null; throw e; }), got = await job; if (cutting === job) { cutting = null; alpha = got; } else if (!alpha) return; tell(''); if (mine !== turn || over) return; if (!alpha) { set.cutout = false; cutOn.refresh(); tell(say('noCutout'), true); } }
        const use = { bones: more.bones(), head: face.head, neck: face.neck, eyes: set.eyes ? face.eyes : [], mouth: face.mouth && set.mouth ? Object.assign({}, face.mouth, { open: set.open, teeth: set.teeth ? TEETH : '' }) : null }, kept = set.cutout ? alpha : null; if (kept && (!layers || layers.alpha !== alpha)) apart();
        if (!line || line.p !== p || line.alpha !== kept) line = { p, alpha: kept, url: '' };
        /* What hangs loose is a part of its own, as long as it is in the list of what moves. */
        const loose = kept ? more.list.filter((x) => x.loose) : [], chest = more.chest, taken = chest ? await apartFor(chest) : '', sign = loose.map((x) => layers.parts.indexOf(x.loose)).join() + !!faces.room + taken; if (mine !== turn || over || taken === null) return; if (!line.url || line.sign !== sign) { line.sign = sign; if (kept && faces.room) roomUrl(faces.room); const from = kept && layers.room ? liftedFrom(p, kept, layers.room) : p; const got = chest && chestOf(from, chest); line.url = got ? packed({ w: p.w, h: p.h, d: got.d }, kept && less(got.alpha, loose)) : packed(from, kept && less(kept, loose)); loose.forEach((x) => lifted(from, x)); }
        holding(chest, use); use.bones = more.bones(); const raw0 = bentRig(line.url, p, use, { drawn: !!style, name: title, shows: set.shows, look: view.on ? view.look : null, full: shapeOf() === 'full' }); if (lent) brought(raw0); const raw = more.put(faces.into(raw0, { eyes: set.eyes, mouth: set.mouth, alpha: kept }), face, p); asSeen(raw); if (still()) raw.parts[0].art.face.speaks = 'still'; else if (set.bends && face.mouth && !drawsMouth()) raw.parts[0].art.face.speaks = 'bent'; if (kept1()) raw.parts[0].art.face.keep = kept1(); every = everyFace(raw); smooth.into(raw, every ? every.sign : ''); noted(raw, !!kept); const rig = UI.stage.check(raw).rig; made = { rig }; more.told(); trial.update(); if (arrives) { sent = arrives.sent === undefined ? textOf(made) : arrives.sent; arrives = null; } if (unsaved) unsaved = ''; viewsNow(); offerTalk(); preview.update();
        await onStage(rig, shapeOf());
        if (over || mine !== turn) return; if (show.problem) throw show.problem.error; if (o.onChange) o.onChange(made); if (first) talk(true);
      } catch (e) { global.console.error(e); tell(reason(e), true); }
    }
    const rebuildNow = () => { clearTimeout(timer); timer = 0; return build(); };
    /* What an opened character has and the maker knows nothing of goes into it again as it was. */
    function brought(raw) {
      const f = raw.parts[0].art.face, { rest } = lent; if (lent.was) colouredAs(f, lent.was); Object.assign(raw, rest.around); Object.assign(f, rest.also); if (rest.soft.length) f.soft = rest.soft.slice(); raw.parts.push(...rest.parts); Object.assign(raw.images, rest.images);
    }
    /* The view: a named one, or the slider's. That of an opened character stays to the dot until somebody changes it, or the head. */
    function asSeen(raw) {
      if (Object.keys(view.frames).length) raw.views = JSON.parse(JSON.stringify(view.frames)); if (view.name && (view.name !== 'whole' || view.frames.whole)) raw.focus = UI.stage.sums.seenIn(raw, view.name).focus; const kept1 = lent && lent.kept, key = JSON.stringify([set.shows, view.name, view.on, shapeOf(), face.head, view.frames]); if (kept1 && (!kept1.key || kept1.key === key)) { kept1.key = key; raw.focus = Object.assign({}, kept1.focus); }
      if (view.name) { const near = UI.stage.sums.nearestView({ head: face.head, bones: more.bones() }, [p.w, p.h]), least = min(p.w, p.h); shows.value = String(view.name === 'whole' ? 1 : clamp((raw.focus.w - near) / max(1, least - near))); set.shows = +shows.value; if (kept1) kept1.key = JSON.stringify([set.shows, view.name, view.on, shapeOf(), face.head, view.frames]); }
    }
    /* What it was made from, for the next time it is opened here (open.js). Pictures only where the character itself does not have them. */
    function noted(raw, cut) {
      if (!packs || packs.p !== p) packs = { p, source: '', whole: '', from: null }; const taken = cut || !!(more.chest && more.chest.apart); if (taken && !packs.source) packs.source = packed(p);
      if (part() && !packs.whole) { const w = whole.naturalWidth || whole.width, t = whole.naturalHeight || whole.height, k = min(1, WHOLE_MOST / max(w, t)); packs.whole = packed(pixelsOf(whole, WHOLE_MOST)); packs.from = [crop[0] * k, crop[1] * k, grained() * k]; }
      const M = { version: MAKING, face, set: Object.assign({}, set), view: { name: view.name, on: view.on, look: view.look, from: view.from, hand: view.hand }, extras: more.noted(), style, ...(mother && style ? { first: mother } : {}), ...(asIs && !style ? { photo: true } : {}), ...(elder ? {} : { mouths: 1 }), place: inPlace, source: taken ? packs.source : '', whole: part() ? packs.whole : '', from: part() ? packs.from : null };
      /* A file that would be too large for the stage goes without the pictures to go back to. */
      const size = () => Object.values(raw.images).concat(M.source, M.whole).reduce((n, x) => n + x.length, 0); ['whole', 'source'].forEach((k) => { if (size() > 11e6) M[k] = ''; }); if (M.first && size() + JSON.stringify(M.first).length > 15e6) delete M.first; raw.maker = M;
    }
    /* A character that is there already, taken back in (open.js): all that was set is set, its faces are those it has, and nothing is drawn. false when it was not made from a picture. */
    async function reopen(rig, was = {}) {
      const mine = ++turn, got = await during(say('loading'), async () => { const given = typeof rig === 'string' ? await (await fetch(rig)).json() : rig && typeof rig.text === 'function' ? JSON.parse(await rig.text()) : rig, a = await opened(given); return Object.assign(a, { all: a.whole && a.from ? await image(a.whole) : null }); }); if (!got || mine !== turn) return false;
      faces.clear(); smooth.clear(); past = future = lost = null; mother = got.first; every = null; away = false; born = null; photo = null; asIs = got.photo; style = got.style || (got.photo ? '' : o.style); elder = false; fileName = ''; nameBox.value = title = got.rig.name; marks(got.keep); crowd.parentElement.hidden = true; asked = false; nature = natureOf(o.description); above = 0;
      const own1 = canvasOf(got.p.w, got.p.h), g = own1.getContext('2d'), m = g.createImageData(got.p.w, got.p.h); m.data.set(got.p.d); g.putImageData(m, 0, 0); original = own1; whole = got.all || own1; crop = got.all ? got.from.slice(0, 2) : [0, 0]; grain = got.all ? got.from[2] : 0; take(got.p); placed(); inPlace = got.place === undefined ? inPlace && (got.pieces.some((x) => x.k === 'scene') || !got.pieces.some((x) => PIECES[x.k] && PIECES[x.k].group === 'mouth')) : got.place;
      Object.keys(set).forEach((k) => { set[k] = got.set[k] === undefined ? set[k] : got.set[k]; }); opens.value = String(set.open); shows.value = String(set.shows); face = got.face; more.list = got.list; if (got.early && style) { const seen = withRooms(got.p, face); const all = got.pieces.filter((x) => x.take && x.take.group === 'mouth').map((x) => { const now = overAll(got.p, seen, x.take), small = x.k === 'round' || x.k === 'open', read = (t) => readAgain(got.p, seen, t, small); return { x, now, mended: read(Object.assign({}, x.take, now)), plain: read(x.take) }; });
        /* With the old mouth in a drawing itself no skin round it mends it: they stay as they were drawn, and want drawing again. Where their mouths are is read anew either way. */
        elder = all.some((q) => q.mended.left > .1); all.forEach(({ x, now, mended, plain }) => { const read = elder ? plain : mended; if (now && !elder) { Object.assign(x.take, now); x.url = packed(now.patch); } if (read.mouth) x.take.mouth = read.mouth; }); } faces.restore(got.pieces); smooth.keep(got.strips); alpha = got.alpha;
      const chest = more.chest, whole1 = got.kept.shape === 'full'; Object.assign(view, got.view, { sign: chest ? chest.sign : '', frames: JSON.parse(JSON.stringify(got.rig.views || {})) }); if (whole1 && !view.on) view.name = 'whole'; if (!whole1 && view.name === 'whole') view.name = ''; full = view.name === 'whole'; if (view.on) set.shows = got.set.shows; close = !!got.all;
      const room = faces.room, loose = more.list.filter((x) => x.loose), cutNow = set.cutout ? alpha : null; layers = alpha && { alpha, parts: loose.map((x) => x.loose), room: room && room.d ? room : null, url: (got.pieces.find((x) => x.k === 'scene') || {}).url || '' };
      line = { p, alpha: cutNow, url: got.picture, sign: (cutNow ? loose : []).map((x) => layers.parts.indexOf(x.loose)).join() + !!room + (chest ? chest.sign : '') };
      lent = { was: got.was, kept: got.kept, rest: got.rest, strange: got.rest.parts.length + got.rest.soft.length + Object.keys(got.rest.also).length > 0 }; packs = { p, source: got.source, whole: got.whole, from: got.from };
      /* One half before the other, from when they were still tied: it is taken apart anew, from the picture it was made from. */ if (chest && got.source && chest.apart && chest.apart.soft.some((s) => s.front && s.tied)) { delete chest.sign; chest.since = 0; line.sign = null; }
      refresh(); picky = false; accept(face); opens1('refine');
      arrives = { sent: was.sent }; gains = ''; await rebuildNow(); arrives = null; if (over || mine !== turn || !made) return false; lent.file = got.rig; gained(); went = say('savedHere', { name: who() }); keep(); return true;
    }
    /* Only built again by this maker, a character may already be another one than its file: then it is there to be saved, with what it gains. What it was made from does not count, nobody sees it. */
    function gained() {
      if (!made || !lent || !lent.file || unsaid()) return; const far = (a, b) => (a === b ? false : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set(Object.keys(a).concat(Object.keys(b)))].some((k) => k !== 'maker' && far(a[k], b[k])) : !(typeof a === 'number' && typeof b === 'number' && abs(a - b) < .01)), mouthOf = (x) => { const f = x.parts[0].arts.rest.face; return [f.mouth, f.takes && f.takes.mouth]; };
      const was = JSON.parse(JSON.stringify(UI.stage.check(lent.file).rig)), now = JSON.parse(textOf(made)); if (!far(was, now)) return; gains = !elder && far(mouthOf(was), mouthOf(now)) ? 'gainsNow' : 'gainsMore'; if (same()) sent = 'as it was';
    }
    /* A file from before it was noted does not say whether it is a drawing. */
    function unsaid() { return !!lent && !style && !asIs && !!face && !!face.mouth && nature === 'person' && !!(o.styles && o.styles.length) && drawsMouth(); }
    /* ---- Back to the picture, and back again ----
       Back to my picture: what was drawn goes, all that was set stays. Nothing is asked, for the character as it was is held and Undo brings it back, and Redo undoes that. New mouths and
       another look are held the same way. past, future: the whole character as text. */
    let past = null, future = null; const snapshot = (what) => ({ text: textOf(made), sent, went, what, lost }), steady = async (job) => { const was = parts.map((x) => x.el.open), got = await job(); parts.forEach((x, n) => { x.el.open = was[n]; }); return got; };
    const underDrawn = () => more.list.some((x) => x.under), drawnOnes = () => faces.pieces.some((x) => x.name !== 'scene') || smooth.has('mouth') || smooth.has('turn') || smooth.has('lids') || underDrawn() || !!mother;
    function overNow() {
      overRow.hidden = !face || !drawnOnes(); overBtn.disabled = undoBtn.disabled = faces.busy; undoRow.hidden = !face || !(past || future); if (undoRow.hidden) return; const word = past ? 'undo' : 'redo'; if (undoBtn.dataset.uiWord !== word) { undoBtn.dataset.uiWord = word; undoBtn.textContent = say(word); } undoSays.textContent = say(past ? past.what : 'asBefore');
    }
    /* Something new is being drawn: what was taken back before is no longer the next step. New mouths can still be taken back. */
    function begunNow() { future = null; if (past && past.what !== 'newLips') past = null; lost = null; elder = false; }
    async function swapBack() {
      const to = past || future, back = !!past; if (!to || !made || faces.busy || saving) return false; const now = snapshot(to.what); if (!await steady(() => reopen(JSON.parse(to.text), to.text === to.sent ? undefined : to))) return false; lost = to.lost; if (back) future = now; else past = now; went = to.went; keep(); offerTalk(); undoBtn.focus({ preventScroll: true }); return true;
    }
    async function startOver() {
      if (!made || faces.busy || saving) return false; const was = snapshot('wentBack');
      if (mother) { const first = JSON.parse(JSON.stringify(mother)), on = { eyes: set.eyes, mouth: set.mouth }, v = view.name, named = title; first.name = named; if (!await steady(() => reopen(first, { sent: 'as it was' }))) return false; gains = ''; nameBox.value = title = named; Object.assign(set, on); [eyesOn, mouthOn].forEach((b) => b.refresh()); if (v) await look(v); else await rebuildNow(); }
      else { past = was; future = null; faces.undraw(); smooth.clear(); elder = gains = ''; lost = null; if (lent && lent.was) lent.was = null; every = null; more.list.forEach((x) => { if (x.under) { x.held = { of: JSON.stringify(x.pair), was: { under: x.under, apart: x.apart, sign: x.sign, meet: x.meet, wear: x.wear } }; delete x.under; renew(x); delete x.sign; x.since = 0; if (line) line.sign = null; } }); more.told(); await rebuildNow(); }
      past = was; future = null; offerTalk(); overNow(); undoBtn.focus({ preventScroll: true }); return true;
    }
    /* All mouths once more, the eyes and the turned heads stay. */
    const lipsNow = () => faces.pieces.filter((x) => PIECES[x.name] && PIECES[x.name].group === 'mouth').map((x) => x.name);
    async function lipsAgain(keys) { if (!made || !keys.length || faces.busy || saving) return false; const was = snapshot('newLips'), run1 = faces.build(keys); past = was; offerTalk(); return run1; }
    /* A switch at the top: what is off is not asked for, drawn, paid for or shown as missing. Turned on where nothing is marked yet, it is shown with a tap. */
    function switched(k) { if (!face) return; if (set[k] && (k === 'eyes' ? !face.eyes.length : !face.mouth)) { begin(); return; } faces.show(); offerTalk(); place(); states(); }
    /* A chest that was added comes into view by itself, and the view goes back when it is taken away again: unless somebody has set the view since. */
    function holding(chest, use) {
      const to = (n) => { set.shows = n; shows.value = String(n); glides = true; };
      if (chest && chest.apart && chest.sign !== view.sign) {
        if (!view.sign) Object.assign(view, { from: set.shows, hand: false }); view.sign = chest.sign; view.on = true;
        /* The halves with a third of their size around them, which is about as far as they swing. */
        view.look = viewHolding(p, use, chest.apart.parts.map((x) => x.at).concat(chest.pair.map(({ at, size }) => [at[0] - size[0] * 1.3, at[1] - size[1] * 1.3, size[0] * 2.6, size[1] * 2.6]))); if (!view.hand) to(max(view.from, view.look ? view.look.shows : 1));
      } else if (view.sign && !more.list.some((x) => x.pair)) { view.sign = ''; if (!view.hand) { view.on = false; to(view.from); } }
    }
    /* The character on its stage. A frame of another shape is another stage: the one before stays until the new one has drawn. A view that changed by itself is gone to, not jumped to. */
    async function onStage(rig, shape) {
      const was = framing, now = framing = { rig, shape, x: rig.focus.x, y: rig.focus.y, w: rig.focus.w }, other = !!show && !!was && was.shape !== shape, go = (glides || other) && !!show && !!was, old = show; glides = false;
      if (!show || other) { hush(); left(); gone = other ? old : null; show = UI.stage(stageHost, { avatar: rig, personality: { sleep: false }, captions: says, watch: true, shape }); if (gone) show.el.classList.add('ui-maker__next'); }
      const back = go && (other ? shape === 'circle' : now.w < was.w), to = show; let ready = to.ready; if (go && back) { if (other) await ready; await glide(Object.assign({ el: to.el }, now), Object.assign({ el: old.el }, was), true); if (over || framing !== now) return; }
      if (to === old) ready = to.avatar(rig); await ready; if (over || framing !== now) return; const near = go && !back && Object.assign({ el: old.el, size: [old.el.offsetWidth, old.el.offsetHeight] }, was); left(); to.el.classList.remove('ui-maker__next'); if (near) glide(near, Object.assign({ el: to.el }, now));
    }
    const left = () => { moves.forEach((a) => a.cancel()); moves = []; if (gone) { gone.destroy(); gone.el.remove(); gone = null; } if (show) show.el.classList.remove('ui-maker__next'); };
    /* From the near view to the far one, or back. It is the far one that is seen all the while, enlarged, because it has everything the near one has. */
    function glide(near, far, back) {
      const size = (v) => v.size || [v.el.offsetWidth, v.el.offsetHeight], [w0, h0] = size(near), [w1, h1] = size(far); if (UI.still() || !w0 || !w1 || !far.el.animate) return null; moves.forEach((a) => a.cancel());
      const d0 = near.w / max(w0, h0), d1 = far.w / max(w1, h1), kx = w0 / w1, ky = h0 / h1, how = { duration: 700, easing: 'cubic-bezier(.4, 0, .2, 1)', direction: back ? 'reverse' : 'normal', fill: back ? 'both' : 'none' }, find = (k) => far.el.querySelector('.ui-stage__' + k);
      moves = [find('canvas').animate([{ transform: `translate(${(far.x - near.x) / d0 / kx}px, ${(far.y - near.y) / d0 / ky}px) scale(${d1 / d0 / kx}, ${d1 / d0 / ky})` }, { transform: 'none' }], how)];
      if (near.shape !== far.shape) moves.push(...[far.el, find('disc'), find('ring')].map((x) => x.animate([{ borderRadius: '50%' }, {}], how)), far.el.animate([{ transformOrigin: '50% 0', transform: `scale(${kx}, ${ky})` }, { transformOrigin: '50% 0', transform: 'none' }], how), stageHost.animate([{ blockSize: stageHost.offsetHeight + h0 - h1 + 'px' }, { blockSize: stageHost.offsetHeight + 'px' }], how));
      return moves[0].finished.catch(() => null);
    }
    /* A chest is taken apart anew a moment after its dots came to rest, for that takes a second. Gives a word for what it was made of. */
    let restTimer = 0, figureAt = null, builds = 0;
    async function apartFor(x) {
      const now = chestSign(x); if (x.sign === now && x.apart) return now; if (x.under && (!x.fill || x.fill.url !== x.under.url)) { const { url, at } = x.under, c = canvasOf(at[2], at[2]); c.getContext('2d').drawImage(await image(url), 0, 0, at[2], at[2]); x.fill = { url, d: pixelsOf(c, at[2]) }; } if (x.sign !== now && x.apart && Date.now() - (x.since || 0) < 400) { global.clearTimeout(restTimer); restTimer = global.setTimeout(() => build(), 420); return x.sign; }
      /* Cut out once for each picture, whatever is dragged meanwhile; of all that waited for it only the last one goes on. */
      if (!alpha) { const at = p; if (!figureAt || figureAt.p !== at) { const mine = figureAt = { p: at, alpha: null, job: null }; mine.job = cutHere(at, source, face.head).catch((e) => { global.console.warn('maker: ' + ((e && e.message) || e)); return null; }).then((got) => { mine.alpha = got; mine.job = null; }); } if (figureAt.job) { const nr = builds; await figureAt.job; if (nr !== builds || at !== p) return null; } }
      const { held } = x; delete x.held; if (!alpha && !figureAt.alpha) { /* Nothing was moved, only what was painted under it was to go: without an outline that stays, and the chest with it. */ if (held && held.was.apart && held.of === JSON.stringify(x.pair)) { Object.assign(x, held.was); return x.sign; } x.apart = null; tell(say('noChest'), true); return ''; } return (x.sign = chestSign(x));
    }
    function chestOf(from, x) {
      const cover = alpha || (figureAt && figureAt.p === p && figureAt.alpha); if (!cover) return null; const got = bustOf(from, cover, face, x.pair, x.meet ? { meet: (x.meet === 'auto' && met(x)) || x.meet, wear: x.wear, middle: x.middle } : {}), few = got.cover && { w: 256, h: max(1, round(256 * p.h / p.w)) };
      if (x.meet === 'auto') x.met = { of: JSON.stringify(shapesOf(x.pair)), as: got.meet }; x.bare = got.hidden && { look: got.look, w: p.w, h: p.h, d: got.d.slice(), alpha: got.alpha, hidden: got.hidden }; if (x.under && x.fill && got.hidden) paintedUnder(got, p.w, x.fill.d, x.under.at); if (got.wear) x.as = got.wear;
      if (few) { few.d = new Uint8ClampedArray(few.w * few.h * 4).fill(255); for (let k = 0; k < few.w * few.h; k++) { const v = got.cover[min(p.h - 1, floor((floor(k / few.w) + .5) / few.h * p.h)) * p.w + min(p.w - 1, floor((k % few.w + .5) / few.w * p.w))] * 255; few.d[k * 4] = few.d[k * 4 + 1] = few.d[k * 4 + 2] = v; } }
      x.apart = { soft: got.soft, mask: few && urlOf(few), parts: got.parts.map(({ name, at, sheet }) => ({ name, at, url: packed(sheet) })), between: got.between }; return got;
    }
    /* One picture from the service, for the place that the halves cover: a square around them, with that place smooth, and clear in the mask where there is one. */
    async function paintUnder(x) {
      const by = filler(), none = () => { tell(say('underNone'), true); return false; };
      /* One from a file is there with its parts, and was not taken apart here yet: the picture that stands is no reason to leave that out. */
      if (!x.bare) { renew(x); delete x.sign; x.since = 0; if (line) line.sign = null; await rebuildNow(); if (over || !more.list.includes(x)) return false; if (!x.bare) { if (x.apart) none(); return false; } }
      const b = x.bare, rows = [b.w, b.h, 0, 0]; for (let k = 0; k < b.hidden.length; k++) if (b.hidden[k]) { const u = k % b.w, v = floor(k / b.w); rows[0] = min(rows[0], u); rows[1] = min(rows[1], v); rows[2] = max(rows[2], u); rows[3] = max(rows[3], v); } if (rows[2] <= rows[0]) return none();
      const side = ceil(max(rows[2] - rows[0], rows[3] - rows[1]) * 1.35), at = [round((rows[0] + rows[2] - side) / 2), round((rows[1] + rows[3] - side) / 2), side], onto = (pic) => { const c = canvasOf(b.w, b.h); c.getContext('2d').putImageData(new ImageData(pic, b.w, b.h), 0, 0); const q = canvasOf(SENT, SENT), g = q.getContext('2d'), k = SENT / side; g.imageSmoothingQuality = 'high'; return { q, g, draw: () => g.drawImage(c, -at[0] * k, -at[1] * k, b.w * k, b.h * k) }; };
      const flat = b.d.slice(); for (let k = 0; k < b.alpha.length; k++) flat[k * 4 + 3] = b.alpha[k] * 255; const sent1 = onto(flat); sent1.g.fillStyle = 'white'; sent1.g.fillRect(0, 0, SENT, SENT); sent1.draw();
      let mask; if (by.can.mask) { const holes = new Uint8ClampedArray(b.w * b.h * 4); for (let k = 0; k < b.hidden.length; k++) holes[k * 4 + 3] = b.hidden[k] > .02 ? 255 : 0; const m = onto(holes); m.g.fillRect(0, 0, SENT, SENT); m.g.globalCompositeOperation = 'destination-out'; m.draw(); mask = m.q.toDataURL('image/png'); }
      const face1 = made && made.rig.parts[0].arts.rest.face, worn = wornOf(x), lies = underWords(worn, b.look, style === 'drawn' || !!(face1 && face1.drawn)), words = mask ? lies : UNDER + ' What goes there: ' + lies + '.';
      const job = { since: performance.now(), seconds: num(by.seconds || (by === painter && o.seconds)) }, got = await during(say('drawing'), async (signal) => { job.signal = signal; x.painting = job; more.told(); return image(await asUrl(await by.edit({ name: 'under', image: sent1.q.toDataURL('image/png'), prompt: words, worn, avoid: underNot(worn), strength: 1, mask, aspect: '1:1', ...(style ? { style } : {}), signal }))); }); if (x.painting === job) delete x.painting; more.told(); if (got === undefined) return false; phase('ready'); if (!more.list.includes(x)) return false;
      const c = canvasOf(side, side), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(got, 0, 0, side, side); x.under = { url: packed(pixelsOf(c, side)), at }; await rebuildNow(); return true;
    }
    /* The place without the character, laid together once for each cut-out. */
    function roomUrl(painted) { if (!layers.room) { layers.room = roomOf(p, painted, alpha); layers.url = packed(layers.room); } return layers.url; }
    /* What hangs loose beside the character is on the list of what moves by itself, once for each cut-out. */
    function apart() {
      const h = face.head, got = looseOf(alpha, p.w, p.h, [h.x, h.y]); layers = { alpha, parts: got.parts, room: null, url: '' };
      more.list = more.list.filter((x) => !x.loose).concat(got.parts.map((x) => ({ at: x.at, tip: x.tip, wide: max(x.box[2], x.box[3]) / 2, how: 'sways', loose: x })));
    }
    const less = (kept, loose) => { if (!loose.length) return kept; const out = new Float32Array(kept); loose.forEach(({ loose: { box: [x0, y0, w, h], cover } }) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (cover[j * w + i]) out[(y0 + j) * p.w + x0 + i] = 0; }); return out; };
    /* The picture of a loose part. Where the edge of the picture cuts it off it goes on a little as it is there, so that no straight end comes in when it sways. */
    function lifted(from, x) {
      const [x0, y0, w, h] = x.loose.box, on = round(max(p.w, p.h) * .04), l = x0 ? 0 : on, t = y0 ? 0 : on, r = x0 + w < p.w ? 0 : on, b = y0 + h < p.h ? 0 : on, sheet = { w: w + l + r, h: h + t + b }; sheet.d = new Uint8ClampedArray(sheet.w * sheet.h * 4);
      for (let j = 0; j < sheet.h; j++) for (let i = 0; i < sheet.w; i++) { const u = clamp(i - l, 0, w - 1), v = clamp(j - t, 0, h - 1), a = ((y0 + v) * p.w + x0 + u) * 4, o = (j * sheet.w + i) * 4; for (let c = 0; c < 3; c++) sheet.d[o + c] = from.d[a + c]; sheet.d[o + 3] = from.d[a + 3] * x.loose.cover[v * w + u]; }
      x.lies = [x0 - l, y0 - t, sheet.w, sheet.h]; x.sheet = packed(sheet);
    }
    /* The service cuts out where it can, because it keeps single hairs; else, or when that fails, it is done here. Only for a picture that was sent there already. */
    async function byPainter(picture, w, h) {
      if (!painter || !painter.can.cut) return null;
      try { const got = await image(await asUrl(await painter.cut({ name: 'cut', image: picture, aspect: '1:1' }))), c = canvasOf(w, h), g = c.getContext('2d', { willReadFrequently: true }), s = max(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(got, (w - s) / 2, (h - s) / 2, s, s); const q = pixelsOf(c, s), out = new Float32Array(w * h); let n = 0; for (let k = 0; k < out.length; k++) n += out[k] = q.d[k * 4 + 3] / 255; return n > out.length * .05 && n < out.length * .98 ? out : null; } catch (e) { global.console.warn('maker: ' + ((e && e.message) || e)); return null; }
    }
    /* A turned head on its own picture has an outline of its own; what hangs loose there is on the sheet already. */
    async function alone(canvas, picture, { head }, own1) {
      const w = canvas.width, q = pixelsOf(canvas, w), got = (!own1 && await byPainter(picture, w, w)) || await cutHere(q, canvas, head); return got && looseOf(got, w, w, [head.x, head.y]).main;
    }
    async function cut() { return (faces.room && await byPainter(faces.squared(original, p), p.w, p.h)) || cutHere(p, source, face.head); }
    async function cutHere(p, source, h) { const plain = backOf(p), someone = o.finder && o.finder.person ? await o.finder.person(source) : null, got = outline(plain, someone && spread(p, plain ? someone : filled(p, someone)), floor(clamp(h.y, 0, p.h - 1)) * p.w + floor(clamp(h.x, 0, p.w - 1))); return got && got !== plain ? snug(p, got) : got; }

    /* It says hello as soon as it is there: without sound, because nobody asked for any yet. A press on Talk is with sound. */
    let voice = null;
    const hush = () => { if (voice) { voice.stop(); voice = null; } };
    /* It says only what it can do. */
    function greeting() { const eyes1 = set.eyes && !!face && face.eyes.length > 0, mouth1 = set.mouth && !!face && !!face.mouth; return say(still() ? (eyes1 ? 'helloStill' : 'helloShut') : mouth1 ? (eyes1 ? 'hello' : 'helloNoEyes') : eyes1 ? 'helloNoMouth' : 'helloNoFace'); }
    function talk(quietly) { if (!show || !made) return; hush(); show.state('auto'); if (quietly) { voice = show.read({ behind: Infinity }); voice.add(greeting()); voice.end(); } else voice = show.speak(greeting()); }

    /* A line in a voice, to judge the mouth by: the app's own voice, else the device's. Where there is neither, there is no button. */
    const device = global.speechSynthesis && global.speechSynthesis.addEventListener ? global.speechSynthesis : null; if (device) device.addEventListener('voiceschanged', hearable);
    function canHear() { return !!o.voice || !!(device && device.getVoices().length); }
    function hearable() { const yes = canHear(); if (!yes) hearIt.remove(); else if (!hearIt.parentNode) tries.firstChild.after(hearIt); }
    function hearing(state, at = hearIt) { at.dataset.uiHear = state; at.toggleAttribute('aria-busy', false); if (state === 'waiting') at.setAttribute('aria-busy', 'true'); at.replaceChildren(UI.icon(state ? 'square' : 'volume'), say(state ? 'hearStop' : 'hear')); }
    async function hear(bot = show, at = hearIt) {
      if (!bot || !made) return; hush(); tell(''); const own = new AbortController(), { signal } = own, mine = voice = { stop() { own.abort(); hearing('', at); } }, text = say('hearLine'), { audioContext, borrowed, lineSound, loudness, fitted, pacer } = UI.stage.sums; let back = () => {}; bot.state('auto'); hearing(o.voice ? 'waiting' : 'speaking', at);
      try {
        const ctx = o.voice && audioContext(); if (ctx) { back = borrowed(); signal.addEventListener('abort', () => back(), { once: true }); }          // now, while the press counts
        const got = o.voice ? await lineSound(await o.voice({ name: title, text, signal }), signal) : null; if (signal.aborted) return; hearing('speaking', at);
        if (got) {
          await ctx.resume(); if (signal.aborted) return; const p1 = pacer({ behind: Infinity }), words = got.words || fitted(p1.add(text, 0).concat(p1.end(0)), loudness(got.buffer)), from = ctx.createBufferSource(), out = ctx.createGain(); from.buffer = got.buffer; from.connect(out); out.connect(ctx.destination);
          const end = () => { bot.audio(null); bot.stop(); }; bot.audio(out); const t0 = ctx.currentTime; bot.say({ words }, () => (ctx.currentTime - t0) * 1000); from.start(); await new Promise((ok) => { from.onended = ok; /* Ended here and now: what stops this line may start another in the same moment. */ signal.addEventListener('abort', () => { from.stop(); end(); ok(); }, { once: true }); }); if (!signal.aborted) end();
        } else { const said = bot.speak(text); signal.addEventListener('abort', () => said.stop(), { once: true }); const how = await said.done; if (signal.aborted || how === 'end' || how === 'stopped') return; said.stop(); throw fault('noAnswer'); }
      } catch (e) { if (!signal.aborted) tell(say('failed', { why: e && e.uiWord ? say(e.uiWord) : (e && e.message) || e }), true); } finally { back(); if (voice === mine) { voice = null; hearing('', at); } }
    }

    function download() {
      if (!made) return; const text = textOf(made), name = (title || fileName || say('fileName')).replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-') + '.json', url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = node('a', { href: url, download: name }); el.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
      if (!o.onAccept) done(text, say('savedFile', { name: who(), file: name })); else if (same()) { went = say('savedFile', { name: who(), file: name }); keep(); } else { filed = text; keep(); }
    }
    [file, camera].forEach((input) => input.addEventListener('change', () => { const f = input.files[0]; input.value = ''; if (f) picture(f); }));
    const drop = UI.dropZone ? UI.dropZone(el, { accept: 'image/*', multiple: false, onFiles: (l) => picture(l[0]) }) : null;
    if (!drop) { el.addEventListener('dragover', (e) => e.preventDefault()); el.addEventListener('drop', (e) => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) { e.preventDefault(); picture(f); } }); }
    /* A picture pasted anywhere on the page is for the maker while it can be seen, unless something else took it. */
    const paste = (e) => { const f = !e.defaultPrevented && e.clipboardData && [...e.clipboardData.files].find((x) => /^image\//.test(x.type)), box = el.getBoundingClientRect(); if (!f || !box.width || !box.height) return; e.preventDefault(); picture(f); }; doc.addEventListener('paste', paste);
    /* The language came after the tool, or changed: the words file of a page may still be on its way. */
    const respeak = () => { const now = say.over(el); went = now(went); unsaved = now(unsaved); [past, future].forEach((x) => { if (x) x.went = now(x.went); }); offerTalk(); }; doc.addEventListener('ui-strings', respeak);

    hearing(''); hearing('', preview.hear); hearable();
    const me = {
      el, picture, open: reopen, preview: () => preview.open(), look, /* { x, y, w } in the dots of the picture, or null for the one that is worked out. */ frame: (k, v = null) => frames.set(k, v), extras: more, find: seek, mark: (points) => shown({ eyes: points.eyes || [], mouth: points.mouth || null }), ask: inquire, draw, invent, redraw: redrawn, get keep() { return kept1(); }, set keep(v) { marks(own(v)); if (made) rebuild(); }, get style() { return style; }, smooth, build: (keys = setOf('quick', joins)) => faces.build(keys), pieces: faces, get painter() { return painter; }, set painter(v) { painter = v; refresh(); },
      /* Where p's picture lies in the one that was brought: left, top, dots of that one for each dot here. */
      get from() { return original && [crop[0], crop[1] + above, grained()]; },
      get face() { return face; }, set face(v) { accept(v); }, get made() { return made; }, /* Whether there is something that was not kept yet. */ get unsaved() { return !!made && !!face && !same(); }, save: () => (o.onAccept ? store() : (download(), Promise.resolve(!!made))), get busy() { return !!run; }, get stage() { return show; }, ready: o.picture ? picture(o.picture) : Promise.resolve(false),
      destroy() { over = true; clearTimeout(timer); clearTimeout(fresh); clearTimeout(naming); if (device) device.removeEventListener('voiceschanged', hearable); clearTimeout(tipTimer); swing.stop(); trial.off(); zoom.destroy(); halt(); hush(); smooth.destroy(); preview.destroy(); faces.destroy(); left(); if (show) show.destroy(); if (drop) drop.destroy(); doc.removeEventListener('paste', paste); doc.removeEventListener('ui-strings', respeak); el.remove(); }
    };
    return me;
  }
