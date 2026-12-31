/* ui-voice.js: a microphone button that turns speech into words of a field (optional part of ThemeForge; needs ui-components.js,
   ui-menus.js and ui-voice.css). No recogniser comes with it, and nothing is sent anywhere the app does not name. Directions: docs/parts/voice.md

     UIComponents.voice(composer, { transcribe: UIComponents.voice.post('/api/transcribe') });
     UIComponents.voice(document.querySelector('#note'), { transcribe: async (file, { signal, language }) => 'the words' });

   The sound is worked on in the browser's audio thread, which runs this same file. */
(function (global) {
  'use strict';
  /*@include ear*/
  if (typeof global.registerProcessor === 'function') { thread(); return; }
  const UI = global.UIComponents;
  if (!UI || !UI.menu) { global.console.error('ui-voice.js needs ui-components.js and ui-menus.js of the same release before it'); return; }
  if (UI.voice) return;
  const doc = global.document, { node, t } = UI;
  const all = new WeakMap(), chosen = UI.keep('ui-voice-microphone');
  const HOLD = 350, AWAY = 72, TAIL = 160;      // ms that make a press a hold; px of sliding away; ms still heard after letting go
  let speaking = null;                          // one at a time has the microphone

  /*@include recognisers*/
  /*@include capture*/
  /*@include wave*/
  /*@include wording*/
  /*@include place*/

  /* voice(to, options): see docs/parts/voice.md. */
  function voice(to, options = {}) {
    if (all.has(to)) return all.get(to);
    const o = Object.assign({ pause: 2000, format: 'wav', hush: [] }, options), hush = [].concat(o.hush || []);
    const button = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-voice__button', type: 'button' });
    const strip = node('div', { class: 'ui-voice__strip', role: 'group' }), place = placeOf(to, button, o);
    strip.classList.toggle('ui-voice__strip--box', !!place.own);
    let state = 'idle', kind = '', wrong = null, run = null, off = false, many = false, watched = null;

    const language = () => (typeof o.language === 'function' ? o.language() : o.language) || UI.locale();
    const active = () => state === 'asking' || state === 'listening';

    /* ---- What is seen ---- */
    const WORDS = { refused: 'voiceRefused', missing: 'voiceMissing', insecure: 'voiceInsecure', broken: 'voiceBroken', failed: 'voiceFailed', empty: 'voiceEmpty' };
    const sign = (icon, key, press2, look = 'ui-btn--ghost') => node('button', { class: 'ui-btn ui-btn--sm ui-btn--icon ' + look, type: 'button', 'aria-label': t(key, place.root), title: t(key, place.root), on: { click: press2 } }, UI.icon(icon));
    const said = node('p', { class: 'ui-voice__said', dir: 'auto' }), hint = node('p', { class: 'ui-voice__hint' }), time = node('span', { class: 'ui-voice__time', role: 'timer', 'aria-live': 'off' });
    let line = null, done = null;
    function why() {
      if (kind !== 'failed') return t(WORDS[kind], place.root);
      const own = typeof o.failed === 'function' ? o.failed(wrong) : o.failed; return own || t(run && run.own ? 'waitFailed' : 'voiceFailed', place.root);
    }
    function words() {
      const now = run ? run.said : ''; if (said.textContent !== now) { said.textContent = now; said.scrollTop = said.scrollHeight; } said.hidden = !now;
      let more = '';
      if (state === 'asking') more = run.prompt ? 'voiceAsking' : '';
      else if (state === 'listening') more = run.away ? 'voiceAway' : run.long ? 'voiceLetGo' : !run.heard && !run.own && run.seconds >= 6 ? 'voiceNothing' : '';
      hint.textContent = more ? t(more, place.root) : ''; hint.hidden = !more; strip.toggleAttribute('data-ui-away', !!(run && run.away && active()));
    }
    function clock() { const s = Math.floor(run.seconds), text = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (time.textContent !== text) { time.textContent = text; words(); } }
    function draw() {
      const held = strip.contains(doc.activeElement), listening = state === 'listening';
      if (line && !listening) { line.end(); line = null; }
      place.root.dataset.uiVoice = button.dataset.uiVoice = state;
      const name = t(active() ? 'voiceStop' : 'voiceSpeak', place.root), icon = active() && !run.long ? 'square' : 'mic';
      button.setAttribute('aria-label', name); button.title = active() ? name : t('voiceHint', place.root);
      if (button.dataset.sign !== icon) { button.dataset.sign = icon; button.replaceChildren(UI.icon(icon)); }
      if (state === 'working') button.setAttribute('aria-disabled', 'true'); else button.removeAttribute('aria-disabled');
      button.disabled = off; if (!listening) button.style.removeProperty('--ui-voice-level');
      if (state === 'idle') { strip.remove(); if (held) button.focus({ preventScroll: true }); return; }
      strip.setAttribute('aria-label', t('voiceLabel', place.root)); strip.dataset.state = state;
      const away = !(run && run.long && listening) && sign('x', 'cancel', () => cancel()); done = null;      // a held finger can press nothing else
      if (state === 'failed') {
        const again = kind === 'failed' && !(run && run.own) ? 'faultRetry' : 'voiceAgain';
        strip.replaceChildren(node('div', { class: 'ui-voice__line' }, UI.icon(kind === 'empty' ? 'info' : 'triangle-alert'), node('p', { class: 'ui-voice__why', text: why() }), away), said, node('div', { class: 'ui-voice__acts' },
          kind !== 'insecure' && node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click: retry } }, UI.icon('refresh-cw'), t(again, place.root)),
          kind === 'failed' && run && run.said && node('button', { class: 'ui-btn ui-btn--sm ui-btn--ghost', type: 'button', on: { click: () => give(run.said) } }, UI.icon('check'), t('voiceUse', place.root))));
      } else if (listening) {
        if (!line) { line = wave(); }
        done = sign('check', 'voiceDone', () => stop(), 'ui-btn--primary ui-voice__done');
        strip.replaceChildren(node('div', { class: 'ui-voice__line' }, away, node('span', { class: 'ui-dot ui-voice__dot', 'aria-hidden': 'true' }), run.own ? node('span', { class: 'ui-voice__word', text: t('waitListening', place.root) }) : line.node, time,
          many && !run.own && !run.long && sign('sliders-horizontal', 'voiceMicrophone', choose), !run.long && done), said, hint);
      } else strip.replaceChildren(node('div', { class: 'ui-voice__line' }, away, node('span', { class: 'ui-spinner', 'aria-hidden': 'true' }), node('span', { class: 'ui-voice__word', text: t(state === 'working' ? 'voiceWorking' : 'voiceOpening', place.root) })), said, hint);
      words(); if (!strip.isConnected) place.above.append(strip);
      if (line && !run.own) line.go();
      if (held) (strip.querySelector('.ui-voice__acts button') || strip.querySelector('button')).focus({ preventScroll: true });
    }
    function set(next, more = '', error = null) {
      state = next; kind = more; wrong = error; draw();
      const say = { listening: 'waitListening', working: 'voiceWorking' }[next];
      UI.announce(next === 'failed' ? why() : say ? t(say, place.root) : '', place.root);
      if (o.onState) o.onState(next, more, error);
    }

    /* ---- Sound of the page itself: it waits while somebody speaks, and goes on after ---- */
    const sounding = (x) => ('paused' in x ? !x.paused : !!x.playing);
    const silence = (mine) => hush.forEach((x) => { if (sounding(x)) { mine.held.add(x); x.pause(); } });
    const release = (mine) => { mine.held.forEach((x) => Promise.resolve(x.play()).catch(() => {})); mine.held.clear(); };

    /* ---- Listening ---- */
    function start({ hold = false } = {}) {
      if (off || active() || state === 'working') return;
      if (speaking && speaking !== me) speaking.stop();
      const mine = run = { hold, own: !!o.transcribe.own, stopper: new AbortController(), pieces: row(), seconds: 0, quiet: 0, heard: false, said: '', long: false, held: new Set(), chat: place.mark(), began: 0, words: null, file: null, away: false, capture: null, prompt: false, tick: 0 };
      if (!global.isSecureContext || (!mine.own && !(media() && media().getUserMedia))) { set('failed', 'insecure'); return; }
      speaking = me; silence(mine); set('asking');
      if (global.navigator.permissions) global.navigator.permissions.query({ name: 'microphone' }).then((p) => {
        if (watched !== p) { if (watched) watched.onchange = null; watched = p; p.onchange = () => { if (p.state === 'granted' && state === 'failed' && kind === 'refused') cancel(); }; }
        if (run === mine && p.state === 'prompt') { mine.prompt = true; if (state === 'asking') words(); }
      }).catch(() => {});                                                  // not every browser tells
      if (mine.own) {                                                      // it has the microphone itself and says only when it hears something
        const beat = () => { mine.seconds = (global.performance.now() - mine.began) / 1000; silence(mine); clock(); rest(mine, 100); };
        const opened = () => { if (run === mine && state === 'asking') { mine.began = global.performance.now(); mine.tick = global.setInterval(beat, 100); set('listening'); clock(); } };
        listen(mine, { opened, heard: () => { mine.heard = true; mine.quiet = 0; } }); return;
      }
      const sense = hearing(); let four = -99, count = 0;
      const onPiece = (piece) => {
        if (run !== mine) return;
        mine.pieces.add(piece); mine.seconds += piece.length / RATE; if (!active()) return;
        if (state === 'asking') { set('listening'); if (o.transcribe.live) listen(mine, { still: (ms) => { mine.told = ms; mine.toldAt = mine.seconds; } }); }
        const { db, speech, still } = sense(piece); four = Math.max(four, db);
        const told = typeof mine.told === 'number';                       // a recogniser that knows speech from noise is believed
        if (told ? !mine.told : speech) { if (!mine.heard) { mine.heard = true; words(); } mine.quiet = told ? 0 : still; }
        if (++count % 4 === 0) { line.add(four); button.style.setProperty('--ui-voice-level', height(four).toFixed(2)); four = -99; silence(mine); }
        clock(); if (told && mine.told) { mine.quiet = mine.told + (mine.seconds - mine.toldAt) * 1000; rest(mine, 0); } else if (!told && !speech) rest(mine, piece.length / RATE * 1000);
      };
      try { mine.capture = capture({ device: chosen.get() || '', format: o.format, onPiece, onGone: () => { if (run === mine) stop(); } }); } catch (e) { lost(mine, e); return; }
      mine.capture.ready.then(() => {
        if (run !== mine || !media().enumerateDevices) return;
        devices().then((list) => { const more = list.length > 1; if (more !== many) { many = more; if (state === 'listening') draw(); } });
      }, (e) => lost(mine, e));
    }
    /* A pause after the last word ends it. While the button is held, letting go does. */
    function rest(mine, ms) {
      if (!mine.heard || mine.hold || !o.pause) return;
      mine.quiet += ms; if (done) done.style.setProperty('--ui-voice-pause', String(Math.max(0, Math.min(1, (mine.quiet - o.pause * .3) / (o.pause * .7))).toFixed(2)));
      if (mine.quiet >= o.pause && state === 'listening') { mine.paused = true; stop(); }
    }
    function close(mine) { global.clearInterval(mine.tick); if (mine.capture) mine.capture.drop(); if (speaking === me) speaking = null; release(mine); }
    function lost(mine, e) {
      if (run !== mine) return;
      close(mine); mine.stopper.abort(); mine.pieces.end();
      const what = { NotAllowedError: 'refused', SecurityError: 'refused', NotFoundError: 'missing', OverconstrainedError: 'missing' }[e.name] || 'broken';
      if (what === 'broken') global.console.error('UIComponents.voice: the microphone did not open', e);
      set('failed', what, e);
    }
    async function stop() {
      const mine = run; if (!active()) return;
      if (state === 'asking' && !mine.own) { cancel(); return; }
      const hold = mine.hold; global.clearInterval(mine.tick); set('working');
      if (mine.own) mine.pieces.end();
      else {
        if (hold) await new Promise((ok) => global.setTimeout(ok, TAIL));  // the end of the last word
        const blob = await mine.capture.end(); mine.pieces.end(); if (run !== mine) return;
        let parts = mine.pieces.parts;
        if (mine.paused) parts = parts.slice(0, Math.max(1, parts.length - Math.floor((mine.quiet - 400) / 20)));      // the silence that ended it is nobody's words
        const form = blob ? blob.type.split(';')[0] : 'audio/wav';
        mine.file = new File([blob || wav(parts)], 'speech.' + ({ 'audio/wav': 'wav', 'audio/webm': 'webm', 'audio/ogg': 'ogg' }[form] || 'm4a'), { type: form });
      }
      close(mine); if (!o.transcribe.live) listen(mine, {});
    }

    /* ---- Words ---- */
    async function listen(mine, more) {
      const mark = mine.words = {}; let text = '';
      try {
        const live = o.transcribe.live, got = await o.transcribe(live ? mine.pieces : mine.file, Object.assign({ signal: mine.stopper.signal, language: language(), seconds: live ? undefined : mine.seconds }, more));
        if (got && got[Symbol.asyncIterator]) { for await (const next of got) { if (run !== mine || mine.words !== mark) return; text = mine.said = String(next); words(); } } else text = String(got === null || got === undefined ? '' : got);
      } catch (e) {
        if (run !== mine || mine.words !== mark || mine.stopper.signal.aborted) return;
        if (mine.own && /^NotAllowed|^NotFound/.test(e.name)) { lost(mine, e); return; }
        close(mine); mine.pieces.end(); global.console.error('UIComponents.voice: no words', e); set('failed', 'failed', e); return;
      }
      if (run !== mine || mine.words !== mark) return;
      if (active()) { mine.pieces.end(); close(mine); }                    // it knew by itself that this was the end
      give(text);
    }
    function give(text) {
      const mine = run; text = text.trim();
      if (!text) { set('failed', 'empty'); return; }
      set('idle'); place.write(text, mine.chat); UI.announce(text, place.root); if (o.onText) o.onText(text, mine.file);
    }
    function retry() {
      const mine = run;
      if (kind !== 'failed' || mine.own || !mine.pieces.parts.length) { state = 'idle'; start(); return; }
      mine.stopper = new AbortController(); mine.said = ''; set('working'); listen(mine, {});
    }
    function cancel() {
      const mine = run; if (state === 'idle') return;
      run = null; if (mine) { mine.stopper.abort(); mine.pieces.end(); close(mine); } set('idle');
    }

    /* ---- Which microphone ---- */
    // Two of a browser's list are other names for one of the rest.
    const devices = async () => (await media().enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId && !/^(default|communications)$/.test(d.deviceId)).map((d, i) => ({ id: d.deviceId, label: d.label || t('voiceMicrophone', place.root) + ' ' + (i + 1) }));
    async function use(id) {
      if (id) chosen.set(id); else chosen.clear();
      const mine = run; if (mine && mine.capture && state === 'listening') { mine.heard = false; try { await mine.capture.use(id); } catch (e) { lost(mine, e); } }
    }
    async function choose(e) {
      const at = e.currentTarget, list = await devices(), now = chosen.get() || '', known = list.some((d) => d.id === now) ? now : '';
      UI.menu([{ id: '', label: t('voiceDefault', place.root) }].concat(list).map((d) => ({ label: d.label, checked: d.id === known, radio: true, run: () => use(d.id) })), { at, label: t('voiceMicrophone', place.root) });
    }

    /* ---- Hands: a short press begins and the next one ends it; held down, it listens until let go ---- */
    let down = null, quiet = false;
    function press(x, y) { quiet = true; if (state === 'listening' || state === 'asking') { down = { ends: true }; return; } 
      const mine = down = { at: global.performance.now(), x, y }; start({ hold: true });
      global.setTimeout(() => { if (down === mine && run && active()) { run.long = true; draw(); } }, HOLD);
    }
    function lift(broken) {
      const d = down; down = null; if (!d || !run) return;
      if (d.ends) { if (!broken) stop(); return; }
      if (run.capture) run.capture.wake();                                 // a finger counts for the browser only when it is lifted
      if (!active()) return;
      // Let go at once, or before there was anything to hear, as while the browser asks: it goes on until the next press.
      if (run.away) cancel(); else if (state === 'asking' || global.performance.now() - d.at < HOLD) { run.hold = run.long = false; draw(); } else stop();
    }
    button.addEventListener('pointerdown', (e) => { if (e.button || off || state === 'working') return; try { button.setPointerCapture(e.pointerId); } catch (x) { /* a made-up event */ } press(e.clientX, e.clientY); });
    button.addEventListener('pointermove', (e) => { if (!down || down.ends || !run || !active()) return; const away = Math.hypot(e.clientX - down.x, e.clientY - down.y) > AWAY; if (away !== run.away) { run.away = away; words(); if (away) UI.announce(t('voiceAway', place.root), place.root); } });
    button.addEventListener('pointerup', () => lift(false));
    button.addEventListener('pointercancel', () => lift(true));
    button.addEventListener('contextmenu', (e) => { if (down) e.preventDefault(); });
    button.addEventListener('keydown', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat && !down && state !== 'working') press(0, 0); });
    button.addEventListener('keyup', (e) => { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); lift(false); });
    button.addEventListener('blur', () => { if (down) lift(true); });
    // A screen reader presses without a finger or a key.
    button.addEventListener('click', (e) => { if (quiet && e.detail) { quiet = false; return; } quiet = false; if (state === 'working') return; if (active()) stop(); else start(); });
    const escape = (e) => { if (e.key !== 'Escape' || e.isComposing || e.keyCode === 229 || UI.menu.current || state === 'idle' || (state === 'failed' && !place.root.contains(e.target))) return; e.preventDefault(); e.stopPropagation(); down = null; cancel(); };
    doc.addEventListener('keydown', escape, true); doc.addEventListener('ui-strings', draw);

    const me = {
      button, strip, start: () => start(), stop, cancel, retry,
      get state() { return state; }, get error() { return state === 'failed' ? kind : ''; }, get stream() { return (run && run.capture && run.capture.stream) || null; }, get recording() { return (run && run.file) || null; },
      microphones: devices, get microphone() { return chosen.get() || ''; }, set microphone(id) { use(id); },
      get disabled() { return off; }, set disabled(v) { off = !!v; if (off) stop(); draw(); },                     // what was said till then is still written
      destroy() { cancel(); if (watched) watched.onchange = null; doc.removeEventListener('keydown', escape, true); doc.removeEventListener('ui-strings', draw); strip.remove(); delete place.root.dataset.uiVoice; place.off(); all.delete(to); }
    };
    all.set(to, me); draw(); return me;
  }

  UI.voice = Object.assign(voice, { of: (to) => all.get(to) || null, post, browser, sums: { ear, wav, hearing, glue } });
  UI.part('voice', /*@version*/'', true);
})(typeof window !== 'undefined' ? window : globalThis);
