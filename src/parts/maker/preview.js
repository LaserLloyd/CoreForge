  /* ---- The character as the app will show it ----
     A stage of its own, made from nothing but the character as it would be saved, in the app's own frame (option `frame`). It goes through what a character does by itself: at rest, talking,
     its head turning, what is soft moving; each can also be asked for. previewer(o): { say, btn, rig(), frame, line(), views, shut(close), hear(bot, button), canHear(), hush() }. */
  const TURNING = { length: 4200, tracks: { 'head.turn': [[0, 0], [700, -.85], [1500, -.85], [2500, .85], [3300, .85], [4200, 0]], 'eyes.x': [[0, 0], [400, -.6], [1500, -.5], [2200, .6], [3300, .5], [4200, 0]] } };
  const MOVING = { length: 3000, tracks: { 'body.rise': [[0, 0], [120, -.5], [300, 1], [520, -.3], [760, 0], [1000, -.5], [1200, 1], [1420, -.3], [1700, 0]], 'body.lean': [[1700, 0], [2000, .5], [2400, -.5], [2800, 0]] } };
  function previewer(o) {
    const { say, btn } = o, small = 'ui-btn ui-btn--sm', home = node('div', { class: 'ui-maker__shown' }), says = node('p', { class: 'ui-maker__says', 'aria-hidden': 'true' }), told = node('p', { class: 'ui-visually-hidden', role: 'status' }), shut = node('div', { class: 'ui-maker__shut' });
    let bot = null, timer = 0, wave = null, tour = false, asked = false, seen = null;          // asked: somebody pressed a button before it began by itself

    const soft = () => { const r = o.rig(); return !!r && r.parts.some((x) => Object.values(x.arts).some((a) => a.face && (a.face.soft.length || a.face.bones.length)) || x.lag); };
    const ACTS = { rest: ['atRest', 2600, () => {}], talk: ['talking', 0, () => { const text = o.line(); wave = bot.read({ behind: Infinity }); wave.add(text); wave.end(); return 1200 + text.length * 62; }], turn: ['turning', TURNING.length + 300, () => { bot.play(TURNING); }], move: ['moving', MOVING.length + 1400, () => { bot.play(MOVING); }] };
    const buttons = {}, acts = node('div', { class: 'ui-maker__row ui-maker__acts', role: 'group', 'aria-label': say('tryIt') }, ...Object.keys(ACTS).map((k) => (buttons[k] = btn(ACTS[k][0], () => { tour = false; asked = true; act(k); }, { class: small })))), hear = node('button', { type: 'button', class: small + ' ui-maker__voice', on: { click: () => { calm(); o.hear(bot, hear); } } });
    const framing = framer({ say, btn, rig: o.rig, frames: o.frames, soft }), frameIt = btn('frameIt', () => setting(!framing.on), { class: small }), close = node('button', { type: 'button', class: 'ui-dialog__close', 'aria-label': say('shutIt'), on: { click: () => el.close() } }, UI.icon('x')), el = node('dialog', { class: 'ui-dialog ui-maker__preview', 'aria-label': say('preview'), closedby: 'any' }, node('div', { class: 'ui-dialog__header' }, node('h2', { class: 'ui-dialog__title' }, say('preview')), close), home, framing.el, says, told, acts, node('div', { class: 'ui-maker__row ui-maker__acts' }, hear), o.views, node('div', { class: 'ui-maker__row' }, frameIt), shut);
    /* Its frame is set here too: then all of the picture stands in the place of the stage. */
    async function setting(on) {
      if (on === framing.on) return; frameIt.classList.toggle('ui-btn--primary', on); frameIt.textContent = say(on ? 'frameDone' : 'frameIt'); tour = false; asked = true; calm(); el.toggleAttribute('data-ui-framing', on); if (!on) { framing.close(); return; }
      if (!o.frames.now()) { const w = o.rig().focus.w, off = (b) => abs(o.frames.at(b.dataset.uiView).w - w), first = [...o.views.children].filter((b) => !b.hidden && o.frames.at(b.dataset.uiView)).sort((a, b) => off(a) - off(b))[0]; if (first) await o.look(first.dataset.uiView); } framing.open(o.frames.now());
    }
    /* What was going on ends, the sound too. */
    function calm() { clearTimeout(timer); o.hush(); if (wave) wave.stop(); wave = null; if (bot) bot.state('auto'); Object.values(buttons).forEach((b) => b.removeAttribute('aria-pressed')); told.textContent = ''; }
    function act(k) {
      calm(); if (!bot) return; const [word, long, run] = ACTS[k], more = run() || long; buttons[k].setAttribute('aria-pressed', 'true'); told.textContent = say(word);
      timer = global.setTimeout(() => { const order = Object.keys(ACTS).filter((x) => !buttons[x].hidden), next = tour && order[order.indexOf(k) + 1]; if (next) act(next); else { tour = false; calm(); } }, more);
    }
    async function update() {
      if (!el.open) return; const rig = o.rig(); if (!rig) { el.close(); return; } shut.replaceChildren(...o.shut(() => el.close())); shut.hidden = !shut.firstChild; hear.hidden = !o.canHear(); buttons.move.hidden = !soft(); if (framing.on) framing.update(o.frames.now()); if (seen === rig) return; seen = rig;
      if (bot) { await bot.avatar(rig); return; } bot = UI.stage(home, Object.assign({ captions: says }, o.frame || {}, { avatar: rig })); if (o.frame && o.frame.size) bot.el.style.setProperty('--ui-stage-size', o.frame.size + 'px'); const mine = bot; await bot.ready; if (bot === mine && el.open && !asked) { tour = true; act('rest'); }
    }
    el.addEventListener('close', () => { setting(false); calm(); tour = asked = false; seen = null; if (bot) { bot.destroy(); bot = null; home.replaceChildren(); says.textContent = ''; } });
    return { el, hear, open() { if (el.open) return; o.hush(); el.showModal(); update(); }, update, get stage() { return bot; }, destroy() { framing.close(); if (el.open) el.close(); else if (bot) bot.destroy(); } };
  }
