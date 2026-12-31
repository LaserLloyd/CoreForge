/* Checks of the part voice. tests/runtime.html runs them with the same env as tests/parts-kit.js. The microphone is made up; the sound goes
   through the real audio thread once, without a loudspeaker. */
window.partsVoice = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI, mics, asked, node, deny;
  const PARTS = ['layers', 'menus', 'viewer', 'files', 'composer', 'voice'];
  const before = (win) => {
    mics = []; asked = []; deny = null; win.localStorage.removeItem('ui-voice-microphone');
    const mic = () => { const track = { readyState: 'live', stop() { this.readyState = 'ended'; }, onended: null }; return { track, getTracks: () => [track], getAudioTracks: () => [track] }; };
    Object.defineProperty(win.navigator, 'mediaDevices', { configurable: true, value: {
      getUserMedia: async (what) => { asked.push(what.audio); if (deny) throw new win.DOMException('made up', deny); const m = mic(); mics.push(m); return m; },
      enumerateDevices: async () => [['default', 'Default'], ['one', 'Desk'], ['two', 'Headset']].map(([deviceId, label]) => ({ kind: 'audioinput', deviceId, label })) } });
    win.AudioContext = class extends win.EventTarget { constructor() { super(); this.state = 'running'; this.audioWorklet = { addModule: async () => {} }; } resume() { return Promise.resolve(); } close() { this.state = 'closed'; return Promise.resolve(); } createMediaStreamSource() { return { connect() {}, disconnect() {} }; } };
    win.Offline = win.AudioWorkletNode;
    win.AudioWorkletNode = class { constructor() { node = this; this.port = { onmessage: null, postMessage: () => this.port.onmessage({ data: null }) }; } };
  };
  const open = async (body) => { if (w) env.done(w); w = await load(body, { parts: PARTS, before }); d = w.document; UI = w.UIComponents; };
  const until = async (f) => { for (let i = 0; i < 150 && !f(); i++) await tick(20); return !!f(); };
  // ms of a loud or a quiet room
  const say = (ms, loud) => { for (let n = 0; n < ms / 20; n++) node.port.onmessage({ data: Int16Array.from({ length: 320 }, (_, i) => (loud ? 9000 : 12) * Math.sin(i / 5)) }); };
  const $ = (q) => d.querySelector(q);
  const press = (el, type, more) => el.dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, button: 0, pointerId: 1, clientX: 10, clientY: 10 }, more)));

  await open('<textarea id="f">one two</textarea><div id="c"></div><div id="h"></div>');

  /* ---- The sound ---- */
  for (const rate of [48000, 44100, 8000]) {
    const ctx = new w.OfflineAudioContext(1, rate, rate), got = [], tone = ctx.createOscillator(), high = ctx.createOscillator(); tone.frequency.value = 1000; high.frequency.value = rate > 16000 ? 11000 : 1000;
    await ctx.audioWorklet.addModule('../ui-theme/parts/ui-voice.js'); const ear = new w.Offline(ctx, 'ui-voice', { channelCount: 1, channelCountMode: 'explicit' });
    ear.port.onmessage = ({ data }) => { if (data) got.push(...data); }; const half = ctx.createGain(); half.gain.value = rate > 16000 ? .4 : .2; tone.connect(half); high.connect(half); half.connect(ear); tone.start(); high.start(); await ctx.startRendering(); await until(() => got.length >= 15600); await tick(60);
    const mid = got.slice(1600, 14400); let ups = 0, power = 0; mid.forEach((v, i) => { power += v * v; if (i && v >= 0 && mid[i - 1] < 0) ups++; });
    const loud = Math.sqrt(power / mid.length) / 32768;
    check(`voice: ${rate} in, 16000 out, the tone as it was and nothing of one that is too high`, [Math.abs(got.length - 16000) < 400, Math.abs(ups / .8 - 1000) < 5, Math.abs(loud - .4 / Math.SQRT2) < .012], [true, true, true]);
  }
  const { wav, hearing, glue } = UI.voice.sums, bytes = new w.DataView(wav([Int16Array.of(1, -2), Int16Array.of(3)]));
  check('voice: a WAV with a right head', [bytes.byteLength, bytes.getUint32(4, true), bytes.getUint16(22, true), bytes.getUint32(24, true), bytes.getUint32(40, true), bytes.getInt16(46, true)], [50, 42, 1, 16000, 6, -2]);
  const sense = hearing(), piece = (a) => Int16Array.from({ length: 320 }, (_, i) => a * Math.sin(i / 5)), some = (a, n) => { let last; for (let i = 0; i < n; i++) last = sense(piece(a)).speech; return last; };
  check('voice: speech is told from the room, and a cough of 40 ms is not one', [some(20, 30), some(6000, 2), some(20, 20), some(6000, 5), some(20, 5), some(20, 6)], [false, false, false, true, true, false]);
  const at = hearing(); let atOnce; for (let i = 0; i < 6; i++) atOnce = at(piece(6000)).speech; check('voice: who speaks at once is heard', atOnce, true);
  check('voice: blanks between words', [glue('one', 'two'), glue('one ', 'two'), glue('', 'two'), glue('one', ', two'), glue('今日は', '晴れ'), glue('(', 'two'), glue('Да', 'нет')], ['one two', 'one two', 'two', 'one, two', '今日は晴れ', '(two', 'Да нет']);

  /* ---- A field ---- */
  let calls = [], reply = () => 'three', told = [], states = [];
  const film = { playing: true, pause() { this.playing = false; }, play() { this.playing = true; } };
  const V = UI.voice($('#f'), { transcribe: (file, facts) => { calls.push([file, facts]); return reply(facts); }, language: 'de-AT', hush: film, pause: 1000, onText: (s) => told.push(s), onState: (s, why) => states.push(why || s) }), B = V.button;
  check('voice: the button has a name and stands in the field', [B.getAttribute('aria-label'), !!B.closest('.ui-voice__field').querySelector('#f'), UI.voice.of($('#f')) === V, UI.voice($('#f'), {}) === V], ['Speak', true, true, true]);
  B.click(); await until(() => node && mics.length); await tick(); say(600); say(500, true);
  check('voice: it listens', [V.state, B.getAttribute('aria-label'), $('.ui-voice__time').textContent, film.playing, asked[0].echoCancellation], ['listening', 'Stop listening', '0:01', false, true]);
  say(900); check('voice: a short pause is not the end', V.state, 'listening');
  say(200); await until(() => V.state === 'idle');
  check('voice: a pause ends it, the words are at the end of a field nobody touched', [$('#f').value, told, states], ['one two three', ['three'], ['asking', 'listening', 'working', 'idle']]);
  check('voice: the microphone is off and the film goes on', [mics[0].track.readyState, V.stream, film.playing, !!$('.ui-voice__strip')], ['ended', null, true, false]);
  check('voice: what the recogniser gets', [calls[0][0].name, calls[0][0].type, calls[0][1].language, calls[0][0].size < 44 + 2 * 16 * 1700], ['speech.wav', 'audio/wav', 'de-AT', true]);
  const start = async () => { node = null; B.click(); await until(() => node); await tick(); };

  $('#f').focus(); $('#f').setSelectionRange(3, 3); reply = () => 'and'; await start(); say(300, true); B.click(); await until(() => V.state === 'idle'); check('voice: at the cursor', $('#f').value, 'one and two three');
  reply = () => { throw new Error('made up'); }; const complain = w.console.error; w.console.error = () => {}; await start(); say(300, true); B.click(); await until(() => V.state === 'failed');
  const kept = calls[calls.length - 1][0]; check('voice: it failed and the recording is there', [V.error, V.recording === kept, mics[mics.length - 1].track.readyState], ['failed', true, 'ended']);
  reply = async function* () { yield 'a'; await tick(60); yield 'a b'; await tick(60); }; const had = mics.length; $('.ui-voice__acts button').click(); await tick(40); const first = $('.ui-voice__said').textContent; await until(() => V.state === 'idle'); w.console.error = complain;
  check('voice: again with the same recording, words as they come', [first, calls[calls.length - 1][0] === kept, mics.length === had, $('#f').value], ['a', true, true, 'one and a b two three']);
  reply = () => ' '; await start(); say(300, true); B.click(); await until(() => V.state === 'failed'); check('voice: no words', V.error, 'empty'); V.cancel();
  let stopped = null; reply = ({ signal }) => { stopped = signal; return new Promise(() => {}); }; await start(); say(300, true); B.click(); await until(() => stopped); d.body.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); check('voice: Escape stops the recogniser too', [V.state, stopped.aborted, $('#f').value], ['idle', true, 'one and a b two three']);

  /* ---- Hands ---- */
  reply = () => 'held'; node = null; press(B, 'pointerdown'); await until(() => node); await tick(); say(300, true); await tick(380); const hint = $('.ui-voice__hint').textContent; say(3000); const still = V.state; press(B, 'pointerup'); await until(() => V.state === 'idle');
  check('voice: held down it listens until let go, whatever the pause', [hint, still, $('#f').value.includes('held')], ['Let go when you are done. Slide away to cancel.', 'listening', true]);
  const asks = calls.length; node = null; press(B, 'pointerdown'); await until(() => node); await tick(); say(300, true); await tick(380); press(B, 'pointermove', { clientX: 200 }); const away = $('.ui-voice__hint').textContent; press(B, 'pointerup', { clientX: 200 }); await tick(40); check('voice: slid away', [away, V.state, calls.length], ['Let go to cancel', 'idle', asks]);
  node = null; press(B, 'pointerdown'); press(B, 'pointerup'); await until(() => node); await tick(); say(200, true); check('voice: let go before it was open, it goes on', V.state, 'listening'); V.cancel();

  /* ---- Which one, and when there is none ---- */
  check('voice: microphones', (await V.microphones()).map((m) => m.id + m.label), ['oneDesk', 'twoHeadset']); V.microphone = 'two'; await start(); check('voice: the chosen one is asked for', [asked[asked.length - 1].deviceId, V.microphone], [{ exact: 'two' }, 'two']); V.cancel();
  for (const [name, why] of [['NotAllowedError', 'refused'], ['NotFoundError', 'missing'], ['NotReadableError', 'broken']]) { deny = name; w.console.error = () => {}; B.click(); await until(() => V.state === 'failed'); check('voice: ' + name, [V.error, $('.ui-voice__why').textContent.length > 20], [why, true]); V.cancel(); w.console.error = complain; } deny = null;
  V.destroy(); check('voice: gone without a trace', [$('#f').parentNode === d.body, UI.voice.of($('#f')), d.querySelectorAll('.ui-voice').length], [true, null, 0]);

  /* ---- A composer, and words while one speaks ---- */
  const C = UI.composer($('#c'), { chat: 'a' }), live = Object.assign(async function* (sound) { let n = 0; for await (const p of sound) if (p.length && ++n % 10 === 0) yield 'w'.repeat(n / 10); }, { live: true });
  const L = UI.voice(C, { transcribe: live }); C.text = 'Hello'; node = null; L.start(); await until(() => node); await tick(); say(420, true); await tick(40);
  check('voice: in the composer, words while one speaks', [L.button.parentNode === C.slots.voice, C.slots.above.contains(L.strip), $('.ui-voice__said').textContent], [true, true, 'ww']); C.chat = 'b'; L.stop(); await until(() => L.state === 'idle'); const other = C.text; C.chat = 'a';
  check('voice: the words go to the conversation they were said for', [other, C.text], ['', 'Hello ww']); C.clear();
  let tell = null; const T = d.createElement('textarea'); d.body.append(T); const K = UI.voice(T, { pause: 1000, transcribe: Object.assign(async function* (sound, { still }) { tell = still; for await (const p of sound) void p; yield 'loud'; }, { live: true }) });
  node = null; K.start(); await until(() => node); await tick(); say(100, true); await until(() => tell); tell(0); say(300, true); tell(300); say(500, true); const yet = K.state; tell(0); say(400, true); tell(300); say(800, true); await until(() => K.state === 'idle');
  check('voice: in a loud room the pause goes by what the recogniser says', [yet, T.value], ['listening', 'loud']); K.destroy(); T.remove();
  C.field.blur(); C.insert('quiet', { focus: false }); check('voice: words can come without the keyboard', [C.text, d.activeElement === C.field], ['quiet', false]); C.clear();
  let posted = null; w.fetch = async (url, how) => { posted = [url, how.method, [...how.body.entries()].map(([k, v]) => k + '=' + (v.name || v)), how.headers]; return new w.Response('{"text":"from the server"}', { headers: { 'content-type': 'application/json' } }); };
  const P = UI.voice($('#h'), { transcribe: UI.voice.post('/hear', { fields: { model: 'small' }, headers: () => ({ 'x-a': '1' }) }), language: 'pt-BR', onText: (s) => told.push(s) }); node = null; P.start(); await until(() => node); await tick(); say(200, true); P.stop(); await until(() => P.state === 'idle');
  check('voice: posted to an address of the app', [posted, told[told.length - 1]], [['/hear', 'POST', ['file=speech.wav', 'language=pt', 'model=small'], { 'x-a': '1' }], 'from the server']);

  /* ---- A box the app has already ---- */
  const box = d.createElement('div'); box.innerHTML = '<div class="over"></div><div class="row"><textarea id="own">Hello</textarea><span class="mic"></span></div><input id="else">'; d.body.append(box);
  const own = $('#own'), kids = box.querySelector('.row').children.length; let room = 'a'; const strays = [];
  const W = UI.voice(own, { transcribe: () => 'you', place: { button: $('.mic'), above: $('.over') }, chat: () => room, elsewhere: (text, chat) => strays.push([text, chat]) }), speak = async () => { node = null; W.start(); await until(() => node); await tick(); say(200, true); };
  await speak(); check('voice: button and line where the app says, the field untouched', [W.button.parentNode.className, W.strip.parentNode.className, own.parentNode.className, box.querySelector('.row').children.length === kids], ['mic', 'over', 'row', true]);
  $('#else').focus(); W.stop(); await until(() => W.state === 'idle'); check('voice: who writes elsewhere stays there', [own.value, d.activeElement.id, $('#else').value], ['Hello you', 'else', '']);
  await speak(); room = 'b'; W.stop(); await until(() => W.state === 'idle'); check('voice: words for a conversation that is no longer open', [own.value, strays], ['Hello you', [['you', 'a']]]);
  await speak(); W.disabled = true; await until(() => W.state === 'idle'); check('voice: disabled while one speaks', [own.value, W.button.disabled, mics[mics.length - 1].track.readyState], ['Hello you you', true, 'ended']); W.destroy();
  { const V2 = UI.voice(own, { transcribe: () => 'spoken', place: { button: $('.mic'), above: $('.over') } }), comp = (type) => own.dispatchEvent(new w.CompositionEvent(type, { bubbles: true })); own.value = ''; own.focus();
  comp('compositionstart'); own.setRangeText('漢字', 0, 0, 'end'); own.dispatchEvent(new w.InputEvent('input', { bubbles: true, isComposing: true })); node = null; V2.start(); await until(() => node); await tick(); say(200, true); V2.stop(); await until(() => V2.state === 'idle'); await tick(); const during = own.value; comp('compositionend'); await tick();
  check('voice: words wait until a word of an input method has ended', [during, own.value, own.selectionStart === own.value.length], ['漢字', '漢字spoken', true]);
  const wrote = [], where = () => (own.value === 'other' ? 'b' : 'a'), V3 = (V2.destroy(), UI.voice(own, { transcribe: () => 'spoken', place: { button: $('.mic'), above: $('.over') }, chat: where, elsewhere: (text, chat) => wrote.push([text, chat]) })), turn = async () => { node = null; V3.start(); await until(() => node); await tick(); say(200, true); V3.stop(); await until(() => V3.state === 'idle'); };
  const write = (text) => { own.value = text; own.dispatchEvent(new w.InputEvent('input', { bubbles: true, isComposing: true })); };
  comp('compositionstart'); write('漢字'); own.setSelectionRange(0, 2); await turn(); comp('compositionend'); await tick(); const marked = own.value;
  comp('compositionstart'); write('漢'); await turn(); own.value = 'other'; await until(() => wrote.length); check('voice: ... behind a word that is marked, and with their conversation when the page changes it meanwhile', [marked, own.value, wrote], ['漢字spoken', 'other', [['spoken', 'a']]]); 
  own.value = ''; own.focus(); comp('compositionstart'); write('hello'); own.setSelectionRange(5, 5); await turn(); const rests = own.value; await until(() => own.value !== 'hello', 4000); check('voice: ... and behind a word nobody goes on with, as the keyboard of a phone leaves each', [rests, own.value, d.activeElement === own], ['hello', 'hello spoken', true]); V3.destroy(); }
  check('voice: and gone again', [own.parentNode.className, $('.mic').childElementCount, $('.over').childElementCount], ['row', 0, 0]);

  /* ---- The browser's own ---- */
  w.SpeechRecognition = class { start() { w.rec = this; w.setTimeout(() => this.onstart(), 10); } stop() { w.setTimeout(() => this.onend(), 10); } abort() { this.stop(); } }; P.destroy();
  check('voice: on the device only, where the browser has it', UI.voice.browser({ local: true }), null); const O = UI.voice($('#h'), { transcribe: UI.voice.browser(), onText: (s) => told.push(s) }), hear = (s) => w.rec.onresult({ results: [[{ transcript: s }]] }), count = mics.length;
  O.start(); await until(() => O.state === 'listening'); hear('one two'); const r1 = w.rec; r1.onend(); await until(() => w.rec !== r1); hear('three'); O.stop(); await until(() => O.state === 'idle'); check('voice: it is started again until the person is done, and no second microphone is opened', [told[told.length - 1], mics.length], ['one two three', count]);
};
