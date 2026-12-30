/* Checks of the part talk, of what a sentence calls for, and of the face for a model's reply. tests/runtime.html runs them after
   tests/parts-maker.js, with the same env. */
window.partsTalk = async function (env) {
  'use strict';
  const { check, tick, load } = env, w = await load('<div id="host"></div><div id="bot"></div>', { parts: ['stage', 'rigs', 'thinking', 'talk'], css: ['stage', 'talk'] }), d = w.document, UI = w.UIComponents, host = d.getElementById('host'), R = UI.stage.rigs;
  const until = async (test, turns = 300) => { for (let i = 0; i < turns && !test(); i++) await tick(20); return !!test(); };

  /* ---- What a sentence calls for ---- */
  const calls = { 'Hello there!': 'greet', 'Unfortunately it is closed.': 'sympathy', 'Wow, really?!': 'surprise', 'haha, good one': 'laugh', 'Well done, it worked!': 'celebrate', 'Yes, of course.': 'agree', 'No, that is wrong.': 'disagree', 'No problem at all.': 'agree', 'Just kidding.': 'wink', 'The file has 12 lines.': '', 'Known facts only.': '' };
  Object.keys(calls).forEach((s) => check('sense: ' + s, UI.stage.sense(s), calls[s]));

  /* ---- A face for a reply ---- */
  const bot = UI.stage(d.getElementById('bot'), { avatar: R.person, clock: 'manual' }); await bot.ready; const face = bot.reply(), seen = [], said = []; bot.on('word', (x) => said.push(x.text)); const moods = new Set(), go = (ms) => { for (let i = 0; i < ms; i += 20) { bot.step(20); moods.add(bot.el.dataset.uiMood); } };
  face.push('<think>The user wa'); go(100); seen.push(bot.now.state); face.push('nts tea.</think>Unfort'); face.push('unately the **tea** is gone. '); go(400); seen.push(bot.now.state); face.push('See `x` at https://example.com/a now.').done(); go(7000); seen.push(bot.now.state);
  check('reply: it thinks, talks and rests', seen, ['thinking', 'talking', 'idle']); check('reply: the thinking, the signs and the address are not said', said.join(' '), 'Unfortunately the tea is gone. See x at now.'); check('reply: and it shows what it said', moods.has('concerned'), true);
  const second = bot.reply(); second.tool({ state: 'running' }); go(60); const works = bot.now.state; second.fail(); go(60); check('reply: a tool, and a failure', [works, bot.now.state], ['working', 'error']); bot.destroy();

  /* ---- The script ---- */
  const lines = UI.talk.parse('**Mira:** *laughs* Tea?\nTomas (quietly): Yes. *Mira nods*\nAnd milk.\nNote: nobody says this', ['Mira', 'Tomas']);
  check('talk: names, stars and brackets', lines.map((l) => [l.who, l.text, l.does.map((x) => x.who + ' ' + x.what)]), [['Mira', 'Tea?', ['Mira laughs']], ['Tomas', 'Yes. And milk. Note: nobody says this', ['Tomas quietly', 'Mira Mira nods']]]);
  const loud = new Float32Array(120); loud.fill(.5, 30, 60); loud.fill(.5, 90, 120); const fit = UI.talk.sums.fitted([{ text: 'a', start: 0, end: 300 }, { text: 'b', start: 300, end: 600 }], loud);
  check('talk: words are laid where somebody speaks', fit.map((x) => Math.round(x.start / 100)), [5, 15]);

  /* ---- Two of them. Sound needs a tap that no test can give, so here they talk without; the sums on sound are checked alone. ---- */
  const c = new w.OfflineAudioContext(1, 24000, 24000), o = c.createOscillator(); o.connect(c.destination); o.start(.5); const ear = UI.talk.sums.loudness(await c.startRendering()); check('talk: quiet and loud are told apart', [ear.length, ear[10] < .01, ear[50] > .5], [60, true, true]);
  const show = UI.talk(host, { characters: { Mira: R.person, Bo: R.frog }, script: 'Mira: Hello!\nAnna: Yes.' }), log = []; ['line', 'end', 'film'].forEach((k) => show.on(k, (e) => log.push(k + (e.who ? ' ' + e.who : ''))));
  check('talk: a name without a character gets one that is free', [Object.keys(show.stages()), host.querySelectorAll('.ui-talk__parts select').length], [['Mira', 'Anna'], 2]);
  await until(() => !show.stages().Anna.now.still && !show.stages().Mira.now.still); show.play(); await until(() => show.stages().Mira.now.state === 'talking'); check('talk: one talks, the other listens', [show.stages().Mira.now.state, show.stages().Anna.now.state], ['talking', 'listening']);
  await until(() => log.includes('end'), 700); check('talk: they take turns to the end', log, ['line Mira', 'line Anna', 'end']); check('talk: then nobody talks', show.playing, false);
  if (UI.stage.sums.filmType(1280)) {
    const film = await show.record({ size: [320, 180] }); check('talk: the video says that it has no sound, and has a length and a kind', [film.sound, film.seconds > 1 && film.seconds < 6, film.blob.size > 1000, /^(mp4|webm)$/.test(film.ext)], [false, true, true, true]);
    check('talk: the card offers it', [host.querySelector('.ui-talk__card').hidden, host.querySelector('.ui-talk__card a').download], [false, 'talk.' + film.ext]);
  }
  show.script(''); check('talk: without a script it says so', host.querySelector('.ui-talk__note').textContent, UI.talk.words.empty); show.destroy(); check('talk: it leaves nothing behind', host.childElementCount, 0);
  if (env.done) env.done(w);
};
