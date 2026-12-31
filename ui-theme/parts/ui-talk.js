/* GENERATED part ui-talk.js: CoreForge 3.0.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/CoreForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 063cc1834524f74c */
/* ui-talk.js: characters say a script: one alone or several in conversation, with captions, and saved as a video (optional part of
   CoreForge; needs ui-stage.js). Everything is made in the browser. Directions: docs/parts/talk.md

     UIComponents.talk(host, { characters: { Mira: rig, Tomas: rig }, script: 'Mira: Tea?\nTomas: Always.' });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-talk.js needs ui-stage.js of the same release before it'); return; }
  if (UI.talk) return;
  const { node } = UI, doc = global.document, { min, max, round, floor, sqrt } = Math;
  const clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v)), fill = (words, v = {}) => String(words).replace(/\{(\w+)\}/g, (a, n) => (n in v ? String(v[n]) : a));

  /* ---- The script ---- */

  /* A line begins with who speaks: `Mira: …`, `**Mira:** …`, `Mira (quietly): …`, the forms of role play. One without a name goes on with
     the one before. What stands in *stars* or (brackets) is done, not said. */
  const NAME = /^\s*[*_]{0,3}\[?([\p{L}\p{N}][\p{L}\p{N} .'’-]{0,30}?)\]?[*_]{0,3}\s*(?:\(([^)\n]{1,80})\))?\s*[:：][*_]{0,3}\s*(.*)$/u;
  const DONE = /\*+([^*\n]+)\*+|\(([^()\n]+)\)/g;
  /* parse(script, names): [{ who, text, does: [{ who, what, at }] }]; `at` counts the words before it. With names, only those begin a line; the
     first name speaks where nobody is named. */
  function parse(script, names = null) {
    const known = names && new Map(names.map((n) => [n.toLowerCase(), n])), lines = []; let who = names ? names[0] : '';
    String(script).split(/\r?\n/).forEach((raw) => {
      if (!raw.trim()) return; const m = raw.match(NAME), named = m && (!known || known.has(m[1].toLowerCase())); let rest = raw;
      if (named) { who = known ? known.get(m[1].toLowerCase()) : m[1]; rest = m[3]; }
      const does = [], text = []; let from = 0; const words = (s) => (s.match(/\S+/g) || []).length;
      /* "*Tomas nods*": somebody else does it, when it begins with a name. */
      const act = (what, count) => { const other = known && [...known.keys()].find((n) => what.toLowerCase().startsWith(n + ' ')); does.push({ who: other ? known.get(other) : who, what, at: count }); };
      if (named && m[2]) act(m[2], 0);
      for (const d of rest.matchAll(DONE)) { text.push(rest.slice(from, d.index)); from = d.index + d[0].length; act(d[1] || d[2], words(text.join(' '))); }
      text.push(rest.slice(from)); const say = text.join(' ').replace(/[*_`#]+/g, '').replace(/\s+/g, ' ').trim(), last = lines[lines.length - 1];
      if (!named && last && last.who === who) { does.forEach((x) => { x.at += words(last.text); }); last.text = (last.text + ' ' + say).trim(); last.does.push(...does); } else lines.push({ who, text: say, does });
    });
    return lines;
  }
  /* Everyone who speaks, in order. A word and a colon in the middle of a text ("Note: …") is a name too, unless names are given. */
  const speakers = (script) => [...new Set(parse(script).map((l) => l.who).filter(Boolean))];

  /* What a listener does when the one who speaks shows this. */
  const ANSWERS = { laugh: 'laugh', wink: 'laugh', celebrate: 'celebrate', surprise: 'surprise', sympathy: 'sympathy', greet: 'greet', agree: 'agree' };

  /* planOf(line, sense): the words with their times at a reading pace, and what is done at which word: [{ at, who, react }]. */
  function planOf(line, sense) {
    const pace = UI.stage.sums.pacer({ pace: 2.75, behind: Infinity }), words = pace.add(line.text, 0).concat(pace.end(0)), acts = []; let begun = 0;
    line.does.forEach((d) => { const react = sense(d.what); if (react) acts.push({ at: min(d.at, max(0, words.length - 1)), who: d.who, react }); });
    const told = acts.length;                                                                 // what the script says goes before what the words suggest
    words.forEach((w, i) => { if (!/[.!?…。！？]["'”’)]*$/.test(w.text) && i < words.length - 1) return; const react = sense(words.slice(begun, i + 1).map((x) => x.text).join(' ')); if (react && !told) acts.push({ at: max(begun, i - 1), who: line.who, react }, { at: i, who: null, react: ANSWERS[react] || '' }); begun = i + 1; });
    return { words, acts: acts.filter((a) => a.react), length: words.length ? words[words.length - 1].end : 900 };
  }

  /* ---- The sound of a line ---- */

  const RATE = 60;                                                                            // loudness is worked out so many times a second
  /* loudness(buffer): how loud it is, 0 to 1, RATE times a second, on the scale of the stage's own ear. */
  function loudness(buffer) {
    const all = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c)), n = floor(buffer.duration * RATE), step = buffer.sampleRate / RATE, out = new Float32Array(max(1, n));
    for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = floor(i * step); j < (i + 1) * step && j < buffer.length; j += 2) { for (const d of all) s += d[j] * d[j]; k += all.length; } out[i] = min(1, sqrt(s / max(1, k)) * 3.2); }
    return out;
  }
  /* fitted(words, loud): the plan's words laid on the parts of a recording where somebody speaks. Without the real times of the words this
     is close enough for captions; the mouth goes by the sound itself. */
  function fitted(words, loud) {
    const most = max(...loud), on = Array.from(loud, (v) => v > max(.02, most * .12)), gap = RATE * .18; let last = -1e9;
    on.forEach((v, i) => { if (v) { if (i - last > 1 && i - last < gap) for (let j = last + 1; j < i; j++) on[j] = true; last = i; } });
    const spoken = []; on.forEach((v, i) => { if (v) spoken.push(i); }); const all = words.reduce((s, w) => s + w.end - w.start, 0); if (!spoken.length || !all) return words;
    let gone = 0; const at = (k) => spoken[min(spoken.length - 1, floor(k / all * spoken.length))] / RATE * 1000; return words.map((w) => { const start = at(gone); gone += w.end - w.start; return { text: w.text, start, end: max(start + 60, at(gone)) }; });
  }
  /* What an app's voice gives for a line: a Blob, an address, an AudioBuffer, or { audio, words } with the times of the words. */
  async function heard(got, signal) {
    const { audio, words = null } = got && got.audio ? got : { audio: got }; if (!audio) return null; if (typeof audio.getChannelData === 'function') return { buffer: audio, words };
    const data = typeof audio === 'string' ? await (await UI.stage.sums.blobOf(audio, signal)).arrayBuffer() : await audio.arrayBuffer(); return { buffer: await UI.stage.sums.audioContext().decodeAudioData(data), words };
  }

  /* ---- The film ---- */

  const colour = (name, or) => { const c = global.UITheme && global.UITheme.color ? global.UITheme.color(name) : ''; return c || or; };
  /* The canvas of a film: the characters in their circles, who speaks, and the words. */
  function painter(actors, [W, H], captions) {
    const canvas = doc.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'), n = actors.length, foot = captions ? H * .24 : H * .08, side = round(min(W / n * .86, (H - foot) * .86)), top = (H - foot - side) / 2 + H * .02;
    const paint = { ground: colour('--surface-0', 'black'), disc: colour('--surface-3', 'gray'), text: colour('--text-primary', 'white'), quiet: colour('--text-secondary', 'silver'), ring: colour('--border-strong', 'gray'), voice: colour('--accent', 'white') };
    const font = (px, bold) => (bold ? '600 ' : '') + round(px) + 'px ' + (global.getComputedStyle(doc.body).fontFamily || 'sans-serif');
    return { canvas, draw(dt, talking, line, now) {
      g.fillStyle = paint.ground; g.fillRect(0, 0, W, H);
      actors.forEach((a, i) => {
        const x = round(W / n * (i + .5) - side / 2), r = side / 2; g.save(); g.translate(x, top); g.save(); g.beginPath(); g.arc(r, r, r, 0, 7); g.clip(); g.fillStyle = paint.disc; g.fillRect(0, 0, side, side); a.draw(g, side, dt); g.restore();
        g.beginPath(); g.arc(r, r, r + side * .012, 0, 7); g.lineWidth = side * .014; g.strokeStyle = a === talking ? paint.voice : paint.ring; g.stroke(); g.restore();
      });
      if (!captions || !line) return; const size = H * .046, left = (words) => words.reduce((s, w) => s + g.measureText(w.text + ' ').width, 0); g.textBaseline = 'alphabetic'; let y = H - foot * .72;
      if (n > 1) { g.font = font(size * .72, true); g.fillStyle = paint.quiet; g.textAlign = 'center'; g.fillText(line.who, W / 2, y); y += size * 1.35; }
      /* The row that holds the word of the moment. */
      g.font = font(size); g.textAlign = 'left'; const rows = [[]]; line.words.forEach((w) => { const row = rows[rows.length - 1]; if (row.length && left(row.concat(w)) > W * .86) rows.push([w]); else row.push(w); });
      const row = rows.find((q) => q.length && q[q.length - 1].end >= now) || rows[rows.length - 1]; let x = (W - left(row)) / 2; row.forEach((w) => { g.fillStyle = w.start <= now ? paint.text : paint.quiet; g.fillText(w.text, x, y); x += g.measureText(w.text + ' ').width; });
    } };
  }

  /* film(seats, lines, options): the whole script as a video file. seats: { name: stage }; lines: [{ who, words, acts, length, buffer }]. It is recorded
     as it plays. Rejects with an AbortError when the signal says so. */
  async function film(seats, lines, { size, fps = 30, captions = true, signal, onProgress = () => {} } = {}) {
    const names = Object.keys(seats), sounding = lines.some((l) => l.buffer), [W, H] = (size || (names.length > 1 ? [1280, 720] : [1080, 1080])).map((v) => round(v) & ~1), type = UI.stage.sums.filmType(max(W, H), sounding); if (!type) throw new Error('this browser cannot record video');
    const actors = Object.fromEntries(names.map((n) => [n, seats[n].standIn()])), board = painter(Object.values(actors), [W, H], captions), LEAD = 500, GAP = 380; let at = LEAD;
    const cues = lines.flatMap((l) => { const start = at; at += l.length + GAP; return [{ at: start, line: l, start }].concat(l.acts.map((a) => ({ at: start + (l.words[a.at] ? l.words[a.at].end : 0), act: a, line: l }))); }).sort((a, b) => a.at - b.at), length = at + 500;
    let sound = null;
    if (sounding) {
      const ctx = UI.stage.sums.audioContext(); await ctx.resume(); const out = ctx.createMediaStreamDestination(); let zero = 0, sources = [];
      sound = { stream: out.stream, now: () => (ctx.currentTime - zero) * 1000, hold: () => ctx.suspend(), go: () => ctx.resume(), end() { sources.forEach((s) => { try { s.stop(); } catch (e) { /* it is over */ } }); }, start() { zero = ctx.currentTime; sources = cues.filter((c) => c.start !== undefined && c.line.buffer).map((c) => { const s = ctx.createBufferSource(); s.buffer = c.line.buffer; s.connect(out); s.start(zero + c.start / 1000); return s; }); } };
    }
    let next = 0, now = null, was = 0;
    const paint = (ms) => {
      while (next < cues.length && cues[next].at <= ms) {
        const c = cues[next++]; if (c.act) { names.forEach((n) => { if (c.act.who ? n === c.act.who : n !== c.line.who) actors[n].react(c.act.react); }); continue; }
        now = c; names.forEach((n, i) => { const a = actors[n], w = names.indexOf(c.line.who); if (n === c.line.who) { a.state('talking'); a.look(null); a.say({ words: c.line.words }); } else { a.state('listening'); a.look(Math.sign(w - i) * .7, 0); } });
      }
      const line = now && ms < now.start + now.line.length + GAP / 2 ? now : null, speaker = line && actors[line.line.who]; if (now && !line) actors[now.line.who].state('idle');
      if (speaker && line.line.buffer) speaker.level(line.line.loud[floor((ms - line.start) / 1000 * RATE)] || 0);
      board.draw(max(0, ms - was) / 1000, speaker, line && line.line, line ? ms - line.start : 0); was = ms; onProgress(clamp(ms / length), length / 1000);
    };
    const blob = await UI.stage.sums.tape(board.canvas, type[0], fps, length, paint, signal, sound); return { blob, type: blob.type, ext: type[1], seconds: length / 1000, sound: sounding };
  }

  const WORDS = {
    play: 'Play', pause: 'Pause', again: 'From the start', line: 'Line {n} of {all}', script: 'The script', hint: 'Begin a line with a name and a colon. What stands in *stars* is done, not said.', plays: '{name} is played by', empty: 'Write something for them to say.',
    save: 'Save as a video', saving: 'Recording the video: {now} of {all} s', keep: 'It is recorded as it plays. Leave this page and it waits for you.', stop: 'Stop', saved: 'Your video is ready', facts: '{seconds} s · {kind} · {size}', silent: 'It has captions but no sound: a browser does not let the voice of the device be recorded. Read it in your own voice, then save again.', download: 'Download', close: 'Close', fileName: 'talk',
    mine: 'Read it in my voice', reading: 'Read this aloud', next: 'Next line', done: 'Done', recorded: 'In your voice', forget: 'Use the device\'s voice', noMic: 'No microphone here. It needs https (or localhost) and your yes.', noVoice: 'This device has no voice, so they talk without sound.', cannot: 'This browser cannot record video.', failed: 'That did not work: {why}'
  };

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

  UI.talk = Object.assign(talk, { create: talk, parse, words: WORDS, answers: ANSWERS });
  talk.sums = { parse, planOf, loudness, fitted };
  UI.part('talk', /*@version*/'3.0.0', true);
})(typeof window !== 'undefined' ? window : globalThis);
