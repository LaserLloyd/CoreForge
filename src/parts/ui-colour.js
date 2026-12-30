/* ui-colour.js: a theme from the person's own colour (optional part of ThemeForge; needs ui-theme.js and
   ui-components.js). Directions: docs/parts/colour.md

     <div data-ui-colour></div>               the settings alone; the part `themes` has a card for them by itself
     UIComponents.ownColour.make({ colour: '#c2410c' });
     UIComponents.colourTheme('#c2410c', { name: 'Acme' });      // only the colours

   ui-theme.js keeps the finished stylesheet, so the theme is on the page before it is drawn; this part is
   needed only where people change it. */
(function (global) {
  'use strict';
  const UI = global.UIComponents, T = global.UITheme;
  if (!UI || !UI.part || !T || !T.own) { global.console.error('ui-colour.js needs ui-theme.js and ui-components.js before it'); return; }
  if (UI.ownColour) return;
  const doc = global.document, node = UI.node, t = UI.t, RELEASE = UI.version;

  /*@include engine*/

  /* ---- The one on this device ---- */
  const from = () => (T.own() || {}).from || null;
  const START = () => ({ colour: T.theme().swatch, second: null, black: false, corners: 'normal' });

  function keepOwn(changes) {
    const next = { ...START(), ...from(), ...changes };
    const themes = colourTheme(next.colour, { name: 'Own', second: next.second, black: next.black, corners: next.corners });
    const names = { own: `${t('ownColour')} (${t('themeDark')})`, 'own-light': `${t('ownColour')} (${t('themeLight')})` };
    return T.own({ css: colourTheme.css(themes, next.colour, next.second), themes: themes.map(({ tokens, ...rest }) => ({ ...rest, name: names[rest.slug] })), from: next, version: RELEASE });
  }
  function chosen() {
    const now = T.chosen(), pair = T.system();
    return now === 'own' ? 'dark' : now === 'own-light' ? 'light' : now === 'auto' && pair.dark === 'own' && pair.light === 'own-light' ? 'auto' : null;
  }
  function use(way) {
    if (!way) way = chosen() || (T.chosen() === 'auto' ? 'auto' : T.theme(T.chosen()).ground === 'light' ? 'light' : 'dark');
    if (!T.own()) keepOwn({});
    if (way === 'auto') T.set('auto', { dark: 'own', light: 'own-light' }); else T.set(way === 'light' ? 'own-light' : 'own');
  }
  // Made by an older release: worked out again, so it has every token of this one.
  if (from() && T.own().version !== RELEASE) keepOwn({});

  /* ---- Its settings ---- */
  let count = 0;
  function ownColour(host, { onChange = null } = {}) {
    if (host.__uiColour) host.__uiColour.destroy();
    const id = 'ui-colour-' + (++count);
    const change = (changes) => { keepOwn(changes); if (!chosen()) use(); mark(); if (onChange) onChange(from()); };
    let marks = [];

    function row(word, control, note) {
      const label = `${id}-${word}`;
      control.setAttribute('aria-labelledby', label);
      return node('div', { class: 'ui-setting' }, node('div', { class: 'ui-setting__text' }, node('div', { class: 'ui-setting__label' }, node('span', { id: label, text: t(word, host) })), note && node('p', { class: 'ui-setting__desc', text: t(note, host) })),
        node('div', { class: 'ui-setting__control ui-colour__control' }, control));
    }
    function colour(key) {
      const pick = node('input', { type: 'color', class: 'ui-colour__pick', 'aria-label': t('ownPick', host), on: { input: () => change({ [key]: pick.value }) } });
      const code = node('input', { class: 'ui-input ui-colour__code', spellcheck: 'false', autocomplete: 'off', maxlength: '7', 'aria-label': t('ownCode', host), on: { change: () => {
        const text = code.value.trim();
        if (/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(text)) change({ [key]: '#' + (text.replace('#', '').length === 3 ? [...text.replace('#', '')].map((c) => c + c).join('') : text.replace('#', '')).toLowerCase() }); else mark();
      } } });
      const clear = key === 'second' ? node('button', { type: 'button', class: 'ui-btn ui-btn--ghost ui-btn--sm', text: t('clear', host), on: { click: () => change({ second: null }) } }) : null;
      marks.push((now) => {
        const own = now[key];
        pick.value = own || (T.own() ? /--accent-2: (#\w+)/.exec(T.own().css)[1] : now.colour);
        code.value = own || '';
        if (clear) clear.hidden = !own;
      });
      return node('div', { class: 'ui-colour__field', role: 'group' }, pick, code, clear);
    }
    function either(choices, read, write) {
      const buttons = choices.map(([value, word]) => node('button', { type: 'button', text: t(word, host), on: { click: () => write(value) } }));
      marks.push((now) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(read(now) === choices[i][0]))));
      return node('div', { class: 'ui-segmented', role: 'group' }, buttons);
    }
    function black() {
      const box = node('input', { type: 'checkbox', role: 'switch', class: 'ui-switch', on: { change: () => change({ black: box.checked }) } });
      marks.push((now) => { box.checked = !!now.black; });
      return box;
    }

    function draw() {
      marks = [];
      const forget = node('button', { type: 'button', class: 'ui-btn ui-btn--ghost ui-btn--sm ui-colour__forget', text: t('ownForget', host), on: { click: () => { T.own(null); mark(); if (onChange) onChange(null); } } });
      marks.push(() => { forget.disabled = !T.own(); });
      host.replaceChildren(node('div', { class: 'ui-settings' },
        row('ownFirst', colour('colour')),
        row('ownSecond', colour('second'), 'ownSecondNote'),
        row('ownWhen', either([['dark', 'themeDark'], ['light', 'themeLight'], ['auto', 'matchSystem']], chosen, (way) => { use(way); mark(); if (onChange) onChange(from()); })),
        row('ownCorners', either([['sharp', 'ownSharp'], ['normal', 'comfortStandard'], ['soft', 'ownSoft']], (now) => now.corners, (corners) => change({ corners }))),
        row('ownBlack', black(), 'ownBlackNote')), forget);
      mark();
    }
    function mark() { const now = from() || START(); marks.forEach((f) => f(now)); }

    host.classList.add('ui-colour');
    draw();
    doc.addEventListener('ui-strings', draw);
    const off = T.onChange((e) => { if (!e.preview) mark(); });
    return (host.__uiColour = { node: host, destroy() { off(); doc.removeEventListener('ui-strings', draw); host.replaceChildren(); host.classList.remove('ui-colour'); host.__uiColour = null; } });
  }

  UI.colourTheme = colourTheme;
  UI.ownColour = Object.assign(ownColour, { make: keepOwn, use, chosen });
  UI.wire('[data-ui-colour]', (host) => { if (!host.__uiColour) ownColour(host); });
  // A gallery that was drawn before this file came gets its card now.
  doc.querySelectorAll('.ui-themes').forEach((host) => { if (host.__uiThemes) host.__uiThemes.update(); });
  UI.part('colour', /*@version*/'', true);
})(window);
