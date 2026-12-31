/* face.js: what face.html does. The parts an app would write are bot, talk() and the buttons. */
(function () {
  'use strict';
  const UI = window.UIComponents, $ = (id) => document.getElementById(id);
  const cast = {}; ['mira', 'tomas', 'amara', 'yuki', 'pip', 'ember', 'grumble', 'kiwi', 'mochi', 'biscuit', 'bolt', 'person', 'frog', 'duck', 'cat', 'dog', 'robot', 'owl', 'penguin', 'tortoise', 'bee', 'fruitbat', 'octopus', 'lobster'].forEach((k) => { cast[UI.stage.rigs[k].name] = UI.stage.rigs[k]; });
  const bot = UI.stage($('stage'), { avatar: cast.Mira, captions: $('says'), watch: true });
  const lines = {
    neutral: ['Hello. I wait here until you talk to me, and I look around while I do.', 'I can think, work and listen too. Try the buttons below.'],
    happy: ['That is good news! Tell me the rest of it.', 'It worked the first time. I did not expect that!'],
    sad: ['Oh. I hoped that would go better.', 'I am sorry. Shall we try another way?'],
    surprised: ['Wait, what? Say that again.', 'Oh! I did not see that coming.'],
    concerned: ['Are you all right? Take your time.', 'That does not sound good. Let us look at it together.'],
    angry: ['No. That file was not yours to delete.', 'I told it twice, and it did it again.']
  };
  let mood = 'neutral', turn = 0, context = null, out = null, notes = [], ends = 0, timer = 0;

  /* ---- A voice made here: one short note for each syllable, so there is something to hear ---- */
  const wordsOf = (text) => { let at = 120; return text.split(' ').map((word) => { const beats = Math.max(1, (word.toLowerCase().match(/[aeiouy]+/g) || []).length), start = at, end = at + beats * 150 + 40; at = end + (/[.!?]$/.test(word) ? 420 : /,$/.test(word) ? 220 : 45); return { text: word, start, end, beats }; }); };
  const voice = (words) => {
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
    context = context || new Context(); if (context.state !== 'running') context.resume().catch(() => {});
    if (!out) { out = context.createGain(); out.gain.value = .16; const soft = context.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1500; soft.connect(out); out.connect(context.destination); out.into = soft; }
    const t0 = context.currentTime, base = { sad: 150, concerned: 170, angry: 165, surprised: 250, happy: 225 }[mood] || 195;
    words.forEach((w, n) => { for (let i = 0; i < w.beats; i++) {
      const a = t0 + (w.start + i * 150) / 1000, o = context.createOscillator(), g = context.createGain(), f = base * (1 + .16 * Math.sin(n * 1.7 + i) - .1 * n / words.length);
      o.type = 'triangle'; o.frequency.setValueAtTime(f * 1.06, a); o.frequency.exponentialRampToValueAtTime(f, a + .12); g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(1, a + .025); g.gain.linearRampToValueAtTime(0, a + .14);
      o.connect(g); g.connect(out.into); o.start(a); o.stop(a + .16); notes.push(o);
    } });
  };
  let feeding = 0, voiced = null, waiting = null;
  const unsend = () => { window.clearInterval(feeding); window.clearTimeout(feeding); if (waiting) { waiting.destroy(); waiting = null; } if (voiced) { voiced.stop(); voiced = null; } };
  const hush = () => { unsend(); notes.forEach((o) => { try { o.stop(); } catch (e) { /* already over */ } }); notes = []; window.clearTimeout(timer); ends = 0; $('talk').textContent = 'Talk'; };
  function talk() {
    const text = (lines[mood] || lines.neutral)[turn++ % 2], words = wordsOf(text); press(states, 'By itself'); deaf(); bot.state('auto');
    voice(words); bot.say({ words }); $('talk').textContent = 'Stop'; ends = words[words.length - 1].end + 300; timer = window.setTimeout(hush, ends);
  }

  /* ---- The microphone: what it does while you talk (it nods when a sentence ends). Nothing is recorded or sent. ---- */
  let heard = null, asking = false, puppet = false;
  const deaf = () => { if (!heard) return; bot.mic(null); if (puppet) { bot.audio(null); puppet = false; $('echo').setAttribute('aria-pressed', 'false'); } heard.getTracks().forEach((track) => track.stop()); heard = null; $('mic').setAttribute('aria-pressed', 'false'); };
  /* Two uses of the same microphone: it listens to you, or its mouth says what you say. */
  const listen = async (asPuppet) => {
    if (heard) { const same = puppet === asPuppet; deaf(); bot.state('auto'); press(states, 'By itself'); if (same) return; }
    if (asking) return;
    stop(); asking = true;
    try { heard = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { $('says').textContent = 'No microphone here. It needs https (or localhost) and your yes.'; return; } finally { asking = false; }
    if (asPuppet) { puppet = true; bot.state('auto'); bot.audio(heard); $('echo').setAttribute('aria-pressed', 'true'); $('says').textContent = 'Say something: its mouth goes with your voice.'; return; }
    bot.mic(heard); bot.state('listening'); press(states, 'Listening'); $('mic').setAttribute('aria-pressed', 'true'); $('says').textContent = 'Listening. Say a sentence, then pause.';
  };
  $('mic').addEventListener('click', () => listen(false)); $('echo').addEventListener('click', () => listen(true));
  const stop = () => { deaf(); hush(); bot.stop(); };
  $('talk').addEventListener('click', () => (ends ? stop() : talk()));
  /* ---- A reply without sound, as a chat app gets it: it thinks first, then the text comes in small pieces, and the face goes with it. ---- */
  $('stream').addEventListener('click', () => {
    stop(); press(states, 'By itself'); bot.state('auto');
    let rest = $('text').value; const wait = waiting = UI.wait($('waiting'), { state: 'thinking', after: 0 }), reply = voiced = bot.reply().think();
    feeding = window.setTimeout(() => {
      feeding = window.setInterval(() => {
        const piece = rest.slice(0, 5); rest = rest.slice(5); wait.done(); waiting = null; reply.push(piece);
        if (!rest) { reply.done(); window.clearInterval(feeding); }
      }, 90);
    }, 1200);
  });
  /* The voice of the device, where it has one. */
  $('speak').addEventListener('click', () => { stop(); press(states, 'By itself'); bot.state('auto'); bot.speak($('text').value).done.then((how) => { if (how !== 'end' && how !== 'stopped') $('says').textContent = 'This device has no voice, so it moves without sound.'; }); });
  bot.on('tap', () => { if (ends) stop(); });

  /* ---- The buttons ---- */
  const press = (row, label) => row.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === label)));
  const buttons = (host, list, first) => { const row = list.map(([label, run]) => UI.node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click() { press(row, label); run(); } } }, label)); host.append(...row); press(row, first); return row; };
  const states = buttons($('states'), [['By itself', () => bot.state('auto')], ...[['Listening', 'listening'], ['Thinking', 'thinking'], ['Working', 'working'], ['Something failed', 'error']].map(([label, s]) => [label, () => { stop(); bot.state(s); }])], 'By itself');
  const waits = [['Look around', 'curious'], ['Bored', 'bored'], ['Sleepy', 'drowsy'], ['Asleep', 'asleep'], ['Excited', 'eager']];
  waits.forEach(([label, idle]) => $('waits').append(UI.node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click() { stop(); press(states, 'By itself'); bot.state('auto'); bot.idle(idle); } } }, label)));
  const moods = buttons($('moods'), Object.keys(lines).map((m) => [m[0].toUpperCase() + m.slice(1), () => { mood = m; bot.poke(); bot.mood(m); }]), 'Neutral');
  buttons($('reacts'), UI.stage.reactions.map((k) => [k[0].toUpperCase() + k.slice(1), () => bot.react(k)]), '');
  const swap = (label) => { stop(); shown = cast[label]; bot.avatar(shown); make(); bot.mood(mood); press(moods, mood[0].toUpperCase() + mood.slice(1)); };
  buttons($('backs'), ['', 'meadow', 'night', 'underwater', 'room', 'code'].map((k) => [k ? UI.stage.scenes[k].name : 'Nothing', () => bot.scene('back', k)]), 'Nothing');
  buttons($('fronts'), ['', 'rain', 'snow', 'confetti', 'thinking', 'asleep'].map((k) => [k ? UI.stage.scenes[k].name : 'Nothing', () => bot.scene('front', k)]), 'Nothing');
  let making = null, shown = cast.Mira;
  const make = () => { if (making) { making.destroy(); making = null; } if ($('moving').open) making = UI.motion($('motion'), { rig: shown, clip: shown === UI.stage.rigs.tortoise ? 'tuckIn' : 'nod', onSave: ({ rig, file }) => { shown = rig; bot.avatar(rig).then(() => bot.play(file.name)); } }); };
  $('moving').addEventListener('toggle', make);
  /* Each choice shows its character: a small stage that is drawn once and then stands still. */
  let who = []; const choose = (label) => { press(who, label); swap(label); };
  const pickers = (first) => { who.forEach((b) => b.small.destroy()); who = Object.keys(cast).map((label) => { const face = UI.node('span'), b = UI.node('button', { type: 'button', on: { click: () => choose(label) } }, face, UI.node('span', {}, label)); b.small = UI.stage(face, { avatar: cast[label], ring: false, clock: 'manual' }); return b; }); $('who').replaceChildren(...who); press(who, first); };
  pickers('Mira');

  /* ---- Small in a chat, and the whole picture ---- */
  const row = (rig, text) => { const seat = UI.node('span'), el = UI.node('div', { class: 'face-chat__row' }, seat, UI.node('div', { class: 'ui-bubble' }, text)); $('chat').append(el); return UI.stage(seat, { avatar: rig, ring: false, fps: 15 }); };
  const crew = [row(cast.Ember, 'The parcel is here. Shall I open it?'), row(cast.Tomas, 'Wait for me, I am on my way.'), row(cast.Grumble, 'Is it something to eat?')];
  UI.stage($('full'), { avatar: cast.Mochi, shape: 'full', ring: false });
  let turnOf = 0; window.setInterval(() => { if (document.hidden) return; const next = crew[turnOf++ % crew.length]; const voice = next.read(); voice.add($('chat').children[crew.indexOf(next)].textContent); voice.end(); }, 4500);

  /* ---- Two of them, from a script ---- */
  const conversation = UI.talk($('talking'), { characters: Object.fromEntries(Object.keys(cast).map((k) => [k, cast[k]])), script: 'Ember: Hello! Did you see the parcel?\nTomas: *nods* Yes, it came this morning. It is for you.\nEmber: For me? Wow, that is amazing!\nTomas: Well, open it. *laughs* It will not bite.' });

  UI.maker($('maker'), { settings: true, app: 'this page', finder: UI.finder({ from: '../vendor/face-finder/', pets: '../vendor/pet-finder/' }), onAccept({ rig }) { cast.Yours = rig; pickers('Yours'); swap('Yours'); $('stage').scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
}());
