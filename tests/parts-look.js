/* Checks of the parts themes and comfort, and of what ui-theme.js does for them. tests/runtime.html
   runs them with the same env as tests/parts-kit.js. The page of the frames offers the core themes. */
window.partsLook = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI, T;
  const open = async (body, parts, more = {}) => {
    if (w && env.done) env.done(w);
    w = await load(body, Object.assign({ parts, before: (win) => { try { win.localStorage.clear(); } catch (e) { /* none */ } if (more.first) more.first(win); } }, more));
    d = w.document; UI = w.UIComponents; T = w.UITheme;
  };
  const $ = (q) => d.querySelector(q), $$ = (q) => [...d.querySelectorAll(q)], html = () => d.documentElement;
  const key = (k) => d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const point = (node, type, pointerType = 'mouse') => node.dispatchEvent(new w.PointerEvent(type, { bubbles: type !== 'pointerleave', pointerType }));
  const card = (slug) => $(`.ui-theme-card[data-slug="${slug}"]`), on = () => $$('.ui-theme-card[aria-checked="true"]').map((c) => c.dataset.slug);
  const colour = (node, name) => w.getComputedStyle(node).getPropertyValue(name).trim();

  /* ---- Themes ---- */
  await open('<div id="g" data-ui-themes data-try></div>', ['themes']);
  const offered = T.list().map((t) => t.slug), light = offered.find((s) => T.theme(s).ground === 'light'), dark = offered.find((s) => T.theme(s).ground !== 'light' && s !== T.current());
  check('themes: a card for each theme, and one for the system', $$('.ui-theme-card').map((c) => c.dataset.slug), ['auto', ...offered]);
  check('themes: a named radio group with one stop for Tab', [$('#g').getAttribute('role'), $('#g').getAttribute('aria-label'), $$('.ui-theme-card').filter((c) => c.tabIndex === 0).length], ['radiogroup', 'Theme', 1]);
  check('themes: a card is drawn in its own theme', [colour(card(light), '--surface-0') !== colour(card(dark), '--surface-0'), /light/.test(w.getComputedStyle(card(light)).colorScheme)], [true, true]);
  const start = T.current(), heard = []; T.onChange((c) => heard.push([c.slug, c.preview]));
  point(card(light), 'pointerover'); await tick(180);
  check('themes: the pointer on a card tries it on, and nothing is chosen', [T.current(), T.chosen(), on()], [light, start, [start]]);
  point($('#g'), 'pointerleave'); await tick(180);
  check('themes: left without a choice, the page is as before', [T.current(), heard], [start, [[light, true], [start, false]]]);
  point(card(light), 'pointerover', 'touch'); await tick(180); check('themes: a finger only taps', T.current(), start);
  card(light).click(); await tick(180);
  check('themes: a press chooses', [T.current(), T.chosen(), on(), card(light).tabIndex], [light, light, [light], 0]);
  card('auto').click(); check('themes: as the system, and it stays so', [T.chosen(), on(), [T.system().dark, T.system().light].includes(T.current())], ['auto', ['auto'], true]);
  const times = $('.ui-themes__times'), night = times.querySelector('[data-ground="dark"]');
  check('themes: ... with a theme for day and one for night', [times.hidden, night.value], [false, T.system().dark]);
  const other = [...night.options].map((x) => x.value).find((v) => v !== night.value); night.value = other; night.dispatchEvent(new w.Event('change'));
  check('themes: ... that are remembered', [T.system().dark, T.chosen(), w.localStorage.getItem(T.config.storageKey), !!$('.ui-theme-card__pair [data-palette="' + other + '"]')], [other, 'auto', 'auto:' + other + ',', true]);
  T.set(dark); check('themes: a choice made elsewhere shows', on(), [dark]);
  UI.setStrings({ themeDark: 'Dunkel' }); check('themes: words that change', card(dark).textContent.includes('Dunkel'), true);

  await open('<div id="g"></div>', ['themes']);
  let chosen = []; const g = UI.themes($('#g'), { groups: true, picture: 'page', more: [light], onChoose: (s) => chosen.push(s) });
  const fold = $('.ui-themes__more');
  check('themes: some wait behind a fold', [fold.open, fold.contains(card(light)), $$('.ui-themes__title').map((n) => n.textContent).slice(0, 2)], [false, true, ['Dark', 'Light']]);
  $('.ui-theme-card').focus(); key('End');
  check('themes: the arrows choose as they go, and not in a closed fold', [d.activeElement.closest('details'), chosen.length, T.chosen() === d.activeElement.dataset.slug], [null, 1, true]);
  key('ArrowRight'); check('themes: ... and go round', [d.activeElement.dataset.slug, T.chosen()], ['auto', 'auto']);
  html().dir = 'rtl'; key('ArrowLeft'); check('themes: right to left the left arrow is the next one', d.activeElement === $$('.ui-theme-card')[1], true); html().dir = 'ltr';
  T.set(light); check('themes: a theme in use is not left in a closed fold', [fold.open, on()], [true, [light]]);
  g.destroy(); check('themes: taken away', [$('#g').children.length, $('#g').getAttribute('role')], [0, null]);

  /* ---- Comfort ---- */
  await open('<p id="p" style="font-size: 1rem">x</p><div id="c" data-ui-comfort></div><div class="ui-settings" id="own" data-ui-comfort="motion"></div>', ['comfort'], { first: (win) => win.document.documentElement.setAttribute('data-density', 'compact') });
  const px = () => parseFloat(w.getComputedStyle($('#p')).fontSize), pick = (name, value) => $(`#c [data-comfort="${name}"] input[value="${value}"]`).click();
  const was = px(), told = []; d.addEventListener('ui-comfort-change', (e) => told.push(e.detail.text));
  check('comfort: seven settings, one of them in a group of the app', [$$('#c .ui-setting').length, $$('#own > .ui-setting').length, !!$('#own .ui-comfort__sample')], [7, 1, false]);
  pick('text', 'larger'); check('comfort: the text of the page grows, once told', [px() / was, told], [1.25, ['larger']]);
  pick('density', 'spacious'); check('comfort: a density of one\'s own', [html().dataset.density, colour(html(), '--space-4')], ['spacious', '20px']);
  pick('motion', 'reduce'); check('comfort: less motion, for scripts too, and every copy of the setting says so', [UI.still(), colour(html(), '--dur-base'), $('#own input[value="reduce"]').checked], [true, '0ms', true]);
  pick('motion', 'full'); check('comfort: or all of it, whatever the system says', UI.still(), false);
  pick('contrast', 'more'); check('comfort: more contrast', colour(html(), '--border') === colour(html(), '--border-strong'), true);
  pick('lines', 'wide'); pick('font', 'easy'); $('#c .ui-switch').click();
  check('comfort: all of it under one key', JSON.parse(w.localStorage.getItem('ui-comfort')), { text: 'larger', density: 'spacious', motion: 'full', contrast: 'more', lines: 'wide', font: 'easy', transparency: 'reduce' });
  $('#c .ui-comfort__reset').click();
  check('comfort: back to standard is the page as the app wrote it', [px(), html().dataset.density, html().hasAttribute('data-spacing'), html().hasAttribute('data-font'), $('#c .ui-comfort__reset').disabled, $('#c [data-comfort="text"] input:checked').value], [was, 'compact', false, false, true, 'auto']);
  T.comfort({ text: 'large' }); check('comfort: set by the app, seen here', [$('#c [data-comfort="text"] input:checked').value, T.comfort().text, T.comfort(null).text], ['large', 'large', 'auto']);

  /* ---- A theme of the app's own ---- */
  {
    const recipe = await (await fetch('../forgeui/theme_recipe.json')).json(), known = await (await fetch('brand-themes.json')).json();
    if (!window.brandTheme) await new Promise((ok) => { const s = document.createElement('script'); s.src = '../specimen/brand-theme.js'; s.onload = ok; document.head.append(s); });
    check('brand: the page and the command work out the same colours', known.filter(([brand, second, css]) => brandTheme.css(brandTheme(recipe, brand, { name: 'Acme', second }), brand, second) !== css).map(([brand]) => brand), []);
    const made = brandTheme(recipe, '#c2410c', { name: 'Acme' });
    const f = document.createElement('iframe'); f.srcdoc = `<script src="../ui-theme/ui-theme.js" data-storage-key="own-t" data-themes="slate,acme-light" data-own-themes="${brandTheme.own(made)}"><\/script><style>${brandTheme.css(made, '#c2410c')}</style>`;
    document.body.append(f); await new Promise((ok) => { f.onload = ok; });
    const O = f.contentWindow.UITheme; O.set('acme');
    check('brand: it is offered, painted and paired like any other', [O.list().map((t) => t.slug), O.token('--accent'), O.theme().ground, O.partner(), f.contentDocument.querySelector('meta[name="theme-color"]').content === made[0].themeColor], [['slate', 'acme-light', 'acme'], '#c2410c', 'dark', 'acme-light', true]);
    localStorage.removeItem('own-t'); f.remove();
  }

  /* ---- Pages ---- */
  await open('<main id="m" data-ui-view><p id="a">one</p></main><aside></aside>', ['pages']);
  {
    const change = (text) => () => { $('#m').innerHTML = `<h1 id="b">${text}</h1>`; return text; };
    let go = UI.transition(change('two'), { type: 'back', shared: [$('#a'), () => $('#b')] });
    check('pages: what was asked for is what comes back', [await go.changed, $('#b').textContent], ['two', 'two']);
    go.skip(); await go.finished; await tick();
    check('pages: nothing is left on the page', [html().hasAttribute('data-ui-going'), $('#b').style.viewTransitionName || '', $('#m').style.viewTransitionName || ''], [false, '', '']);
    html().dataset.motion = 'reduce'; go = UI.transition(change('three'));
    check('pages: less motion is the plain change, at once', $('#b').textContent, 'three'); await go.finished;
    let said = ''; await UI.transition(() => { throw new Error('no'); }).changed.catch((e) => { said = e.message; });
    delete html().dataset.motion; const bad = UI.transition(() => { throw new Error('no'); }); await bad.changed.catch((e) => { said += e.message; }); await bad.finished;
    check('pages: a change that fails says so', said, 'nono');
  }

  if (env.done) env.done(w);
};
