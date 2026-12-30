  /* ---- The player ---- */

  function talk(host, options = {}) {
    const o = Object.assign({ characters: {}, cast: {}, script: '', edit: true, voice: null, voices: {}, sense: UI.stage.sense, film: {} }, options), W = Object.assign({}, WORDS, o.words), say = (k, v) => fill(W[k], v), listeners = new Map();
    const emit = (type, detail) => (listeners.get(type) || []).forEach((fn) => fn(detail)), all = Object.keys(o.characters);
    let lines = [], seats = {}, cast = Object.assign({}, o.cast), at = 0, run = null, mine = null, over = false, url = '';

    const btn = (k, press, more = {}, icon) => node('button', Object.assign({ type: 'button', class: 'ui-btn', on: { click: press } }, more), icon ? UI.icon(icon) : null, node('span', {}, say(k)));
    const row = node('div', { class: 'ui-talk__cast' }), who = node('strong', { class: 'ui-talk__who' }), words = node('p', { class: 'ui-talk__words' }), says = node('div', { class: 'ui-talk__says', 'aria-live': 'off' }, who, words), bar = node('progress', { class: 'ui-progress', max: '1', value: '0', 'aria-label': say('play') }), where = node('span', { class: 'ui-talk__where' });
    const play = btn('play', () => (run ? pause() : start()), { class: 'ui-btn ui-btn--primary ui-btn--lg' }, 'play'), again = btn('again', () => { pause(); at = 0; start(); }), read = btn('mine', () => (mine ? forget() : dictate())), save = btn('save', () => record(), {}, 'download'), note = node('p', { class: 'ui-talk__note', role: 'status' });
    const text = node('textarea', { class: 'ui-textarea', rows: '7', 'aria-label': say('script'), on: { input: () => { script(text.value); } } }), parts = node('div', { class: 'ui-talk__parts' }), sheet = node('details', { class: 'ui-details ui-talk__script' }, node('summary', {}, say('script')), node('div', {}, text, node('p', { class: 'ui-help' }, say('hint')), parts));
    const card = node('div', { class: 'ui-talk__card', hidden: true }), el = node('div', { class: 'ui-talk' }, row, says, node('div', { class: 'ui-talk__bar' }, bar, where), node('div', { class: 'ui-talk__row' }, play, again, read, save), note, card, o.edit && sheet); host.append(el);
    const tell = (words = '', bad) => { note.textContent = words; note.toggleAttribute('data-ui-bad', !!bad); };
    const name = (b, k, icon) => { b.lastChild.textContent = say(k); if (icon) b.firstChild.replaceWith(UI.icon(icon)); };

    /* ---- Who is there ---- */
    /* A name of the script is played by the character of that name, else by the next one that is free. */
    function script(source) {
      pause(); at = 0; mine = null; name(read, 'mine'); const named = speakers(source), names = named.length ? named : all.slice(0, 1), free = all.filter((c) => !names.includes(c)); names.forEach((n) => { if (!o.characters[cast[n]]) cast[n] = o.characters[n] ? n : free.shift() || all[0]; });
      lines = parse(source, names).map((l) => Object.assign(l, planOf(l, o.sense))).filter((l) => l.words.length || l.acts.length); seat(names); progress(); tell(lines.length ? '' : say('empty')); [play, again, read, save].forEach((b) => { b.disabled = !lines.length; });
    }
    function seat(names) {
      Object.keys(seats).forEach((n) => { if (!names.includes(n) || seats[n].plays !== cast[n]) { seats[n].bot.destroy(); delete seats[n]; } });
      row.replaceChildren(...names.map((n) => {
        if (!seats[n]) { const place = node('div', { class: 'ui-talk__stage' }); seats[n] = { plays: cast[n], el: node('figure', { class: 'ui-talk__seat' }, place, node('figcaption', {}, n)), bot: UI.stage(place, { avatar: o.characters[cast[n]], name: n, watch: false }) }; seats[n].bot.on('word', (w) => heardWord(n, w)); }
        return seats[n].el;
      })); el.style.setProperty('--ui-talk-count', String(names.length));
      parts.replaceChildren(...(all.length > 1 ? names.map((n) => { const s = node('select', { class: 'ui-select', on: { change: () => { cast[n] = s.value; pause(); seat(names); } } }, ...all.map((c) => node('option', { value: c }, c))); s.value = cast[n]; return node('label', { class: 'ui-field' }, node('span', { class: 'ui-label' }, say('plays', { name: n })), s); }) : []));
    }
    const progress = () => { bar.value = lines.length ? at / lines.length : 0; where.textContent = lines.length ? say('line', { n: min(at + 1, lines.length), all: lines.length }) : ''; };
    const others = (n, fn) => Object.keys(seats).forEach((m, i) => { if (m !== n) fn(seats[m].bot, i, m); });

    /* ---- Playing ---- */
    let line = null;
    function show(l) { line = l; who.textContent = l && Object.keys(seats).length > 1 ? l.who : ''; words.replaceChildren(...(l ? l.words.flatMap((w) => [node('span', {}, w.text), ' ']) : [])); Object.keys(seats).forEach((n) => { seats[n].el.toggleAttribute('data-ui-now', !!l && n === l.who); }); }
    function heardWord(n, { index }) {
      if (!line || n !== line.who) return; [...words.children].forEach((s, i) => { s.toggleAttribute('data-ui-said', i <= index); s.toggleAttribute('data-ui-now', i === index); });
      line.acts.forEach((a) => { if (a.at === index) { if (a.who) { if (seats[a.who]) seats[a.who].bot.react(a.react); } else others(n, (bot) => bot.react(a.react)); } });
    }
    const wait = (ms, signal) => new Promise((ok) => { const t = global.setTimeout(ok, ms); signal.addEventListener('abort', () => { global.clearTimeout(t); ok(); }, { once: true }); });
    /* The voice of a line: read by the person, or the app's; else the device has to do it. Kept, so that a film sounds like what was played. */
    async function voiceOf(l, signal) { if (!l.buffer && o.voice) { const got = await heard(await o.voice({ name: l.who, text: l.text, signal }), signal); if (got) sounded(l, got); } return l.buffer; }
    function sounded(l, { buffer, words: times }) { l.plan = l.plan || { words: l.words, length: l.length }; l.buffer = buffer; l.loud = loudness(buffer); l.words = times || fitted(l.plan.words, l.loud); l.length = buffer.duration * 1000; }
    /* A browser lets sound start only after a tap. Without one the character shows its button for that, and they go on from there. */
    async function sounding(ctx, bot, signal) {
      const on = ctx.resume().then(() => true); if (ctx.state === 'running' || await Promise.race([on, wait(300, signal).then(() => false)]) || signal.aborted) return;
      await new Promise((ok) => { bot.blocked(() => ctx.resume().then(ok)); on.then(ok); signal.addEventListener('abort', ok, { once: true }); }); bot.blocked(false);
    }
    async function speak(l, signal) {
      const { bot } = seats[l.who]; if (!l.words.length) { show(l); l.acts.forEach((a) => { if (seats[a.who]) seats[a.who].bot.react(a.react); }); return wait(1400, signal); }
      const buffer = await voiceOf(l, signal); if (signal.aborted) return undefined; show(l);
      if (buffer) {
        const ctx = UI.stage.sums.audioContext(); await sounding(ctx, bot, signal); if (signal.aborted) return undefined; const source = ctx.createBufferSource(), out = ctx.createGain(); source.buffer = buffer; source.connect(out); out.connect(ctx.destination); bot.audio(out); const t0 = ctx.currentTime; bot.say({ words: l.words }, () => (ctx.currentTime - t0) * 1000); source.start();
        await new Promise((ok) => { source.onended = ok; signal.addEventListener('abort', () => { try { source.stop(); } catch (e) { /* it is over */ } ok(); }, { once: true }); }); bot.audio(null); bot.stop(); return undefined;
      }
      const talking = bot.speak(l.text, voiceFor(l.who)); signal.addEventListener('abort', () => talking.stop(), { once: true }); const how = await talking.done; if (how === 'end' || signal.aborted) return undefined;
      tell(say('noVoice')); return wait(l.length + 250, signal);
    }
    /* Voices of the device, as far apart as it has them. */
    function voiceFor(n) {
      if (o.voices[n]) return o.voices[n]; const lang = (doc.documentElement.lang || 'en').slice(0, 2), have = global.speechSynthesis ? global.speechSynthesis.getVoices().filter((v) => v.lang.slice(0, 2) === lang) : [], i = Object.keys(seats).indexOf(n); return Object.assign({ pitch: [1, .8, 1.25, .92][i % 4] }, have.length ? { voice: have[i % have.length] } : {});
    }
    async function start() {
      if (run || !lines.length) return; if (at >= lines.length) at = 0; const own = run = new AbortController(), { signal } = own; tell(''); name(play, 'pause', 'pause'); emit('play', {});
      try {
        for (; at < lines.length; at++) {
          const l = lines[at], place = Object.keys(seats).indexOf(l.who); progress(); emit('line', { index: at, who: l.who, text: l.text });
          others(l.who, (bot, i) => { bot.state('listening'); bot.look(Math.sign(place - i) * .7, 0); }); seats[l.who].bot.state('auto'); seats[l.who].bot.look(null);
          await speak(l, signal); if (signal.aborted) return; await wait(380, signal); if (signal.aborted) return;
        }
        emit('end', {});
      } catch (e) { if (!signal.aborted) tell(say('failed', { why: e.message || e }), true); } finally { if (run === own) { run = null; rest(); } }
    }
    function rest() { name(play, 'play', 'play'); progress(); show(null); Object.values(seats).forEach(({ bot }) => { bot.stop(); bot.state('auto'); bot.look(null); }); }
    function pause() { if (!run) return; run.abort(); run = null; rest(); emit('pause', {}); }

    /* ---- In the person's own voice: line by line, read from the page ---- */
    async function dictate() {
      pause(); let stream; try { stream = await global.navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { tell(say('noMic'), true); return; }
      const got = []; let stopped = false, next = () => {}; tell('');
      const mark = node('p', { class: 'ui-talk__read' }), go = btn('next', () => next(), { class: 'ui-btn ui-btn--primary ui-btn--lg' }), halt = btn('stop', () => { stopped = true; next(); }), dot = node('span', { class: 'ui-talk__live', 'aria-hidden': 'true' }); open(node('div', { class: 'ui-talk__head' }, dot, node('span', {}, say('reading'))), mark, node('div', { class: 'ui-talk__row' }, go, halt)); const loud = UI.stage.sums.listen(stream), tick = global.setInterval(() => dot.style.setProperty('--ui-talk-level', String(round((loud.read() || 0) * 20) / 20)), 60);
      try {
        for (const l of lines) {
          if (!l.words.length) { got.push(null); continue; } mark.textContent = (Object.keys(seats).length > 1 ? l.who + ': ' : '') + l.text; name(go, l === lines[lines.length - 1] ? 'done' : 'next'); go.focus(); seats[l.who].bot.audio(stream);
          const rec = new global.MediaRecorder(stream), bits = []; rec.ondataavailable = (e) => bits.push(e.data); const ended = new Promise((ok) => { rec.onstop = ok; }); rec.start(); await new Promise((ok) => { next = ok; }); rec.stop(); await ended; seats[l.who].bot.audio(null); if (stopped) return; got.push(new global.Blob(bits, { type: rec.mimeType }));
        }
        const all = await Promise.all(got.map((b) => (b ? heard(b) : null))); lines.forEach((l, i) => { if (all[i]) sounded(l, all[i]); }); mine = true; name(read, 'forget'); tell(say('recorded')); at = 0; progress();
      } catch (e) { tell(say('failed', { why: e.message || e }), true); } finally { global.clearInterval(tick); loud.end(); stream.getTracks().forEach((q) => q.stop()); shut(); (stopped ? read : play).focus(); }
    }
    function forget() { pause(); mine = null; lines.forEach((l) => { if (l.plan) { Object.assign(l, l.plan); l.buffer = l.loud = l.plan = null; } }); name(read, 'mine'); tell(''); }

    /* ---- The video ---- */
    function open(...what) { card.replaceChildren(...what.filter(Boolean)); card.hidden = false; el.toggleAttribute('data-ui-card', true); }
    function shut() { card.hidden = true; card.replaceChildren(); el.removeAttribute('data-ui-card'); if (url) { URL.revokeObjectURL(url); url = ''; } }
    let taping = null;
    async function record(more) {
      pause(); shut(); if (!UI.stage.sums.filmType()) { tell(say('cannot'), true); return null; } const own = taping = new AbortController(), left = node('progress', { class: 'ui-progress', max: '1', value: '0' }), said = node('strong', { role: 'status' }), halt = btn('stop', () => own.abort()); tell('');
      open(said, left, node('p', { class: 'ui-help' }, say('keep')), node('div', { class: 'ui-talk__row' }, halt)); halt.focus(); let second = -1;
      try {
        for (const l of lines) if (l.words.length) await voiceOf(l, own.signal);
        const got = await film(Object.fromEntries(Object.keys(seats).map((n) => [n, seats[n].bot])), lines, Object.assign({}, o.film, more, { signal: own.signal, onProgress(share, all) { left.value = share; const s = floor(share * all); if (s !== second) { second = s; said.textContent = say('saving', { now: s, all: round(all) }); } } }));
        url = URL.createObjectURL(got.blob); const size = got.blob.size > 1e6 ? (got.blob.size / 1e6).toFixed(1) + ' MB' : round(got.blob.size / 1e3) + ' KB', file = say('fileName') + '.' + got.ext, take = node('a', { class: 'ui-btn ui-btn--primary ui-btn--lg', href: url, download: file }, UI.icon('download'), say('download'));
        open(node('strong', { role: 'status' }, say('saved')), node('video', { class: 'ui-talk__video', src: url, controls: true, playsinline: true }), node('p', { class: 'ui-help' }, say('facts', { seconds: round(got.seconds), kind: got.ext.toUpperCase(), size })), !got.sound && node('p', { class: 'ui-help' }, say('silent')), node('div', { class: 'ui-talk__row' }, take, btn('close', () => { shut(); save.focus(); }))); take.focus(); emit('film', got); return got;
      } catch (e) { shut(); if (!own.signal.aborted) tell(say('failed', { why: e.message || e }), true); save.focus(); return null; } finally { if (taping === own) taping = null; }
    }

    text.value = o.script; script(o.script);
    const me = {
      el, play: start, pause, get playing() { return !!run; }, get lines() { return lines; }, stages: () => Object.fromEntries(Object.keys(seats).map((n) => [n, seats[n].bot])),
      script(next) { text.value = next; script(next); }, record, on(type, fn) { listeners.set(type, (listeners.get(type) || []).concat(fn)); return () => listeners.set(type, listeners.get(type).filter((f) => f !== fn)); },
      destroy() { if (over) return; over = true; pause(); if (taping) taping.abort(); shut(); Object.values(seats).forEach(({ bot }) => bot.destroy()); el.remove(); }
    };
    return me;
  }
