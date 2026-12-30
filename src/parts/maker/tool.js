  function maker(host, options = {}) {
    const o = Object.assign({ picture: '', name: '', look: null, edit: null, price: 0, plan: false, provider: 'the picture service', size: 768, templates: {} }, options), templates = Object.assign({}, TEMPLATES, o.templates), W = Object.assign({}, WORDS, o.words);
    const say = (k, v) => fill(W[k], v);
    const reason = (e) => (e && e.uiWord ? say(e.uiWord) : (e && e.message) || e);                  // an app's or another part's error is shown as it is
    const receiver = () => (options.provider != null ? options.provider : say('provider'));
    const faceName = (k) => (FACE_WORDS[k] && templates[k].name === WORDS[FACE_WORDS[k]] ? say(FACE_WORDS[k]) : templates[k].name || k);
    let p = null, marks = fresh(Object.keys(templates)[0], templates), sheets = {}, made = null, show = null, run = null, baseFor = '', agreed = false, over = false, key = null, turn = 0, timer = 0;
    const btn = (k, fn, more = {}) => node('button', Object.assign({ type: 'button', class: 'ui-btn ui-btn--sm', on: { click: fn } }, more), say(k));
    const file = node('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', hidden: true }), note = node('p', { class: 'ui-maker__note', role: 'status' });
    const shot = node('canvas', { class: 'ui-maker__picture' }), field = node('div', { class: 'ui-maker__field' }, shot), stageHost = node('div', { class: 'ui-maker__stage' });
    const choose = (k, list, get, set) => { const s = node('select', { class: 'ui-select', 'aria-label': say(k), on: { change: () => { set(s.value); changed(true); } } }, ...list.map(([v, l]) => node('option', { value: v }, l))); s.refresh = () => { s.value = get(); }; return s; };
    const states = ['present', 'covered', 'none'].map((v) => [v, say(v)]), kind = choose('kind', Object.keys(templates).map((k) => [k, faceName(k)]), () => marks.template, (v) => { const was = marks; marks = fresh(v, templates); if (was.confidence || was.moved) marks = Object.assign(was, { template: v }); });
    const picks = Object.keys(FEATURES).map((f) => choose(f, states, () => marks[f], (v) => { marks[f] = v; marks.moved = true; })), agape = node('input', { type: 'checkbox', on: { change: () => { marks.open = agape.checked; changed(true); } } });
    const find = btn('find', () => { if (agreed) seek(); else offer(say('goes', { provider: receiver() }), 'sendIt', () => { agreed = true; seek(); }, find); }), better = btn('better', () => ask()), use = btn('use', () => { if (made && o.onAccept) o.onAccept({ rig: made.rig, slots: made.slots, marks: JSON.parse(JSON.stringify(marks)) }); }, { class: 'ui-btn ui-btn--primary' }), save = btn('save', () => download());
    const bill = node('div', { class: 'ui-maker__bill', hidden: true }), list = node('ul', { class: 'ui-maker__slots' }), stop = btn('stop', () => { halt(); tell(''); ready(); }, { hidden: true });
    const work = node('div', { class: 'ui-maker__work', hidden: true },
      node('section', { class: 'ui-maker__side', 'aria-label': say('mark') }, field, node('p', { class: 'ui-maker__hint' }, say('marked')), node('div', { class: 'ui-maker__row' }, o.look && find, ...[['kind', kind]].concat(Object.keys(FEATURES).map((f, i) => [f, picks[i]])).map(([k, s]) => node('label', { class: 'ui-maker__pick' }, node('span', {}, say(k)), s)), node('label', { class: 'ui-maker__check' }, agape, node('span', {}, say('open'))))),
      node('section', { class: 'ui-maker__side', 'aria-label': say('tryIt') }, stageHost, node('div', { class: 'ui-maker__row' }, btn('talk', () => cue('talking')), btn('listen', () => cue('listening')), btn('think', () => cue('thinking')), btn('happy', () => { show.mood(show.now.mood === 'happy' ? 'neutral' : 'happy'); }), btn('sad', () => { show.mood(show.now.mood === 'sad' ? 'neutral' : 'sad'); })), list, node('div', { class: 'ui-maker__row' }, o.edit && better, stop, use, save), bill));
    const el = node('div', { class: 'ui-maker' }, node('div', { class: 'ui-maker__row' }, btn('choose', () => file.click()), file), work, note);
    host.append(el);

    /* The boxes: dragged, sized at the corner, moved with the arrow keys. */
    const frames = {};
    Object.keys(TEMPLATES['flat-front-face'].boxes).forEach((k) => {
      const grip = node('span', { class: 'ui-maker__grip' }), b = frames[k] = node('div', { class: 'ui-maker__box', tabindex: '0', role: 'group', 'aria-label': say(k), 'data-ui-kind': k }, node('span', { class: 'ui-maker__tag', 'aria-hidden': 'true' }, say(k)), grip); field.append(b);
      let from = null;
      b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); e.stopPropagation(); b.focus(); from = { x: e.clientX, y: e.clientY, box: marks.boxes[k].slice(), size: e.target === grip }; try { b.setPointerCapture(e.pointerId); } catch (x) { /* it moves without */ } });
      b.addEventListener('pointermove', (e) => { if (!from) return; const r = field.getBoundingClientRect(), dx = (e.clientX - from.x) / (r.width || 1), dy = (e.clientY - from.y) / (r.height || 1), q = from.box; set(k, from.size ? [q[0], q[1], q[2] + dx, q[3] + dy] : [q[0] + dx, q[1] + dy, q[2], q[3]]); });
      const end = () => { if (from) { from = null; changed(true); } }; b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
      b.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; e.preventDefault(); const q = marks.boxes[k], s = .005; set(k, e.shiftKey ? [q[0], q[1], q[2] + d[0] * s, q[3] + d[1] * s] : [q[0] + d[0] * s, q[1] + d[1] * s, q[2], q[3]]); changed(true); });
    });
    function set(k, b) { marks.boxes[k] = tidy(b); marks.moved = true; if (k === 'head') marks.neck = min(1, marks.boxes.head[1] + marks.boxes.head[3]); place(); }
    function place() {
      Object.keys(frames).forEach((k) => { const b = marks.boxes[k], f = Object.keys(FEATURES).find((x) => FEATURES[x].indexOf(k) >= 0); frames[k].hidden = !!f && marks[f] !== 'present'; ['left', 'top', 'width', 'height'].forEach((s, i) => { frames[k].style[s] = b[i] * 100 + '%'; }); });
      [kind].concat(picks).forEach((s) => s.refresh()); agape.checked = marks.open;
    }
    const tighten = () => Object.keys(FEATURES).forEach((f) => { if (marks[f] === 'present') FEATURES[f].forEach((k) => { marks.boxes[k] = snug(p, marks.boxes[k]); }); });
    const tell = (s, bad) => { note.textContent = s || ''; if (bad) note.dataset.uiState = 'error'; else delete note.dataset.uiState; };
    /* A change of marks builds the character again, at once and without any service. */
    function changed(soon) { bill.hidden = true; place(); if (!p) return; clearTimeout(timer); timer = setTimeout(rebuild, soon ? 120 : 0); }
    function rebuild() {
      if (over || !p) return;
      try {
        const use = Object.assign({}, sheets); if (use.base && baseFor !== goneNow()) delete use.base;           // a face drawn without eyes is no use once the eyes are to stay
        const got = build(p, marks, use, templates, { name: o.name, provider: o.provider, key, words: W }), rig = UI.stage.check(pack(got.rig)).rig; made = { rig, slots: got.slots };
        if (!show) show = UI.stage(stageHost, { avatar: rig, name: o.name, personality: { sleep: false } }); else show.avatar(rig);
        rows(); if (o.onChange) o.onChange(made);
      } catch (e) { global.console.error(e); tell(reason(e), true); }
      ready();
    }
    const SLOT = { base: 'base', body: 'body', eyes: 'eyes', mouth: 'mouths' };
    function rows() { list.replaceChildren(...Object.keys(SLOT).map((k) => { const s = made.slots[k]; return node('li', { 'data-ui-from': s.from }, node('b', {}, say(k)), node('span', {}, s.why ? say('slotWhy', { from: say(s.from === 'none' ? 'noneSlot' : s.from), why: s.why }) : say(s.from === 'none' ? 'noneSlot' : s.from)), o.edit && s.from !== 'none' && Object.keys(sheets).length > 0 && btn(sheets[SLOT[k]] ? 'again' : 'drawIt', () => ask([SLOT[k]]), { disabled: !!run || (k === 'body' && made.slots.base.from !== 'drawn') })); })); }
    function ready() { const busy = !!run, had = el.getRootNode().activeElement === stop; [find, better, use, save].forEach((b) => { b.disabled = busy || !made; }); stop.hidden = !busy; work.setAttribute('aria-busy', String(busy)); if (made) rows(); if (had && !busy) (o.edit ? better : find).focus(); }
    /* A made-up voice, so that trying it needs no sound. */
    let until = 0; const voice = () => { const t = global.performance.now(), s = t / 1000; return t < until && sinOf(s * 2.1) > -.75 ? .25 + .3 * abs(sinOf(s * 14)) + .2 * sinOf(s * 5.3) : 0; }, sinOf = Math.sin;
    function cue(s) { if (!show) return; if (s === 'talking') { show.audio(voice); show.state('auto'); until = global.performance.now() + 5000; } else show.state(show.now.state === s ? 'auto' : s); }

    /* Free at once, even if a host does not heed the signal; what still comes in is dropped. */
    function halt() { if (run) run.abort(); run = null; }
    async function picture(src) {
      const mine = ++turn; halt(); tell(''); bill.hidden = true;
      try {
        const url = src && typeof src === 'object' ? await text(src) : String(src); if (!UI.safeUrl(url)) throw fault('notPicture');
        const got = pixelsOf(await image(url), o.size); if (mine !== turn || over) return false;
        p = got; sheets = {}; made = null; marks = fresh(o.template && templates[o.template] ? o.template : Object.keys(templates)[0], templates); key = keyColour(p); shot.width = p.w; shot.height = p.h; const m = shot.getContext('2d').createImageData(p.w, p.h); m.data.set(p.d); shot.getContext('2d').putImageData(m, 0, 0);
        work.hidden = false; tighten(); place(); rebuild(); return true;
      } catch (e) { if (mine === turn) tell(e.name === 'SecurityError' ? say('elsewhere') : reason(e), true); return false; }
    }
    async function seek() {
      if (!p || !o.look || run) return false; const mine = turn; run = new AbortController(); const { signal } = run; ready(); tell(say('finding'));
      try {
        const req = { picture: urlOf(onto(p, [255, 255, 255]), 'image/jpeg'), prompt: lookPrompt(templates), signal }; let got;
        got = read(await o.look(req), templates);
        if (signal.aborted || mine !== turn || over) return false; marks = got.marks; tighten(); tell(got.notes.length ? say('unsure') : ''); run = null; changed(); return true;
      } catch (e) { if (!signal.aborted) tell(reason(e), true); return false; } finally { if (!run || run.signal === signal) { run = null; ready(); } }
    }
    const goneNow = () => Object.keys(FEATURES).filter((f) => marks[f] === 'present').join(', ') || 'marks on the face';
    const missing = () => { const all = wanted(), l = all.filter((k) => !sheets[k] || made.slots[Object.keys(SLOT).find((n) => SLOT[n] === k)].from !== 'drawn'); return l.length ? l : all; };
    const wanted = () => Object.keys(SHEETS).filter((k) => (k === 'mouths' ? marks.mouth === 'present' : k === 'eyes' ? marks.eyes === 'present' : true));
    /* What it will take, first; nothing is sent before the press after that. */
    function ask(which = missing()) {
      if (!p || run) return; const n = which.length, usd = (n * num(o.price)).toFixed(2);
      offer(say('bill', { cost: say(!o.price ? 'costNone' : o.plan ? 'costPlan' : 'cost', { n, usd }), goes: say('goes', { provider: receiver() }) }), 'go', () => { agreed = true; draw(which); }, better);
    }
    function offer(text, word, yes, back) {
      bill.replaceChildren(node('p', {}, text), node('div', { class: 'ui-maker__row' }, btn(word, () => { bill.hidden = true; yes(); if (run) stop.focus(); }, { class: 'ui-btn ui-btn--sm ui-btn--primary' }), btn('cancel', () => { bill.hidden = true; back.focus(); }))); bill.hidden = false; bill.querySelector('button').focus();
    }
    /* One after another, each once: a call that fails is never sent again by itself, because it may have been paid. */
    async function draw(which = wanted()) {
      if (!p || !o.edit || run) return false; const mine = turn; run = new AbortController(); const { signal } = run; ready(); let i = 0;
      const gone = goneNow(), about = { key: colourName(key), gone, words: (templates[marks.template] || {}).words || '' };
      try {
        for (const slot of which) {
          if (slot === 'body' && made.slots.base.from !== 'drawn') continue;                         // of no use without the face, so not paid for
          tell(say('drawing', { name: say(SHEET_WORDS[slot]), i: ++i, n: which.length }));
          const got = await o.edit({ slot, pictures: [urlOf(onto(p, key))], prompt: SHEETS[slot].prompt(about), aspect: SHEETS[slot].aspect || near(p), area: '1K', signal });
          if (signal.aborted || mine !== turn || over) return false;
          const sheet = pixelsOf(await image(await asUrl(got)), 1024); if (signal.aborted || mine !== turn || over) return false;
          sheets[slot] = sheet; if (slot === 'base') baseFor = gone; rebuild();
        }
        tell(''); return true;
      } catch (e) { if (!signal.aborted) tell(say('failed', { why: reason(e) }), true); return false; } finally { if (run && run.signal === signal) run = null; ready(); }
    }
    const near = (q) => [[1, 1], [4, 5], [3, 4], [2, 3], [5, 4], [4, 3], [3, 2], [16, 9], [9, 16]].sort((a, b) => abs(a[0] / a[1] - q.w / q.h) - abs(b[0] / b[1] - q.w / q.h))[0].join(':');
    function download() { if (!made) return; const url = URL.createObjectURL(new Blob([JSON.stringify(made.rig)], { type: 'application/json' })), a = node('a', { href: url, download: (o.name || say('fileName')).replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-') + '.json' }); el.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
    file.addEventListener('change', () => { const f = file.files[0]; file.value = ''; if (f) picture(f); });
    const drop = UI.dropZone ? UI.dropZone(el, { accept: 'image/png,image/jpeg,image/webp', multiple: false, paste: el, onFiles: (l) => picture(l[0]) }) : null;
    ready(); const me = { el, picture, find: seek, draw, get marks() { return marks; }, set marks(v) { marks = Object.assign(fresh(marks.template, templates), v); changed(); }, get made() { return made; }, get busy() { return !!run; }, ready: o.picture ? picture(o.picture) : Promise.resolve(false), destroy() { over = true; clearTimeout(timer); if (run) run.abort(); if (show) show.destroy(); if (drop) drop.destroy(); el.remove(); } };
    return me;
  }
