/* Checks of the parts select, dates and lists (its tables). tests/runtime.html runs them after
   tests/parts-kit.js, with the same env. */
window.partsData = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI;
  const open = async (body, parts) => {
    if (w && env.done) env.done(w);
    w = await load(body, { parts, before: (win) => { try { win.localStorage.clear(); } catch (e) { /* none */ } } }); d = w.document; UI = w.UIComponents;
  };
  const $$ = (q) => [...d.querySelectorAll(q)].filter((n) => !n.closest('[inert]')), $ = (q) => $$(q)[0] || null;   // not what is fading out
  const key = (node, k, more = {}) => node.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, composed: true, cancelable: true }, more)));
  const type = (field, value) => { field.value = value; field.dispatchEvent(new w.Event('input', { bubbles: true })); };

  /* ---- Select ---- */
  await open(`<form id="f"><fieldset id="set"><label class="ui-field"><span class="ui-label">Size</span><select id="one" name="one" class="ui-select" data-ui-select><option value="s">Small</option><option value="m" selected>Medium</option><option value="l" disabled>Large</option></select></label>
    <select id="need" name="need" required aria-label="Need" data-ui-select data-clear><option value="">Pick one</option><optgroup label="G"><option value="a" data-hint="first" data-icon="cpu">Åse</option></optgroup><option value="b">Bo</option></select>
    <select id="many" name="many" multiple aria-label="Many" data-ui-select data-create data-all><option selected>x</option><option>y</option></select>
    <input id="free" name="free" class="ui-input" list="dl" aria-label="Free" data-ui-select><datalist id="dl"><option>Oslo</option><option>Osaka</option></datalist></fieldset></form>`, ['layers', 'select']);
  const rows = () => $$('.ui-combo__row').map((r) => r.querySelector('.ui-combo__text').firstChild.textContent);
  const button = (id) => $('#' + id).nextElementSibling.querySelector('[role=combobox]');
  const shut = async () => { key(d.activeElement, 'Escape'); await tick(20); };
  const heard = []; $('#f').addEventListener('change', (e) => heard.push(e.target.id + '=' + [...new w.FormData($('#f')).getAll(e.target.id)]));
  const size = button('one');
  check('select: named by its label, and says its value', [d.getElementById(size.getAttribute('aria-labelledby')).textContent, size.textContent], ['Size', 'Medium']);
  size.focus(); size.click();
  check('select: opens on the chosen one, without a search for three', [size.getAttribute('aria-expanded'), rows(), $('[data-ui-active]').textContent, !!$('.ui-combo__find')], ['true', ['Small', 'Medium', 'Large'], 'Medium', false]);
  key(size, 'ArrowDown'); check('select: the arrows step over what is switched off', [$('[data-ui-active]').textContent, d.getElementById(size.getAttribute('aria-activedescendant')).textContent], ['Small', 'Small']);
  key(size, 'Enter'); await tick(20);
  check('select: Enter chooses; the native one has it and says so once', [$('#one').value, heard, size.getAttribute('aria-expanded')], ['s', ['one=s'], 'false']);
  $('#one').value = 'm'; check('select: a value set by script shows at once', size.textContent, 'Medium');
  $('#one').append(new w.Option('Huge', 'h')); await tick(20); size.click(); check('select: so do options that come later', rows().includes('Huge'), true); await shut();
  $('#set').disabled = true; size.click(); check('select: a fieldset that is switched off switches it off', [size.matches(':disabled'), !!$('.ui-combo__panel')], [true, false]); $('#set').disabled = false;
  check('select: required stays the browser\'s', [$('#f').checkValidity(), button('need').getAttribute('aria-required'), button('need').textContent], [false, 'true', 'Pick one']);
  UI.validate($('#need'), 'Choose one'); await tick(20); check('select: an error is on what is seen', [button('need').getAttribute('aria-invalid'), !!button('need').getAttribute('aria-describedby')], ['true', true]); UI.validate($('#need'), ''); await tick(20);
  UI.select($('#need')).destroy(); const need = UI.select($('#need'), { search: true, clear: true }); need.open();
  type($('.ui-combo__find input'), 'ase'); check('select: accents do not matter in the search', rows(), ['Åse']);
  key($('.ui-combo__find input'), 'Enter'); await tick(20); check('select: ... Enter takes the first', [$('#need').value, need.chosen[0].hint, !!button('need').querySelector('svg use[href$="#cpu"]')], ['a', 'first', true]);
  key(button('need'), 'Delete'); check('select: Delete empties it', [$('#need').value, button('need').textContent], ['', 'Pick one']);
  const many = UI.select($('#many')); many.open(); type($('.ui-combo__find input'), 'new one'); key($('.ui-combo__find input'), 'Enter'); await tick(20);
  check('select: several, and a new one', [many.value, $$('.ui-combo__chip').length, !!$('.ui-combo__panel')], [['x', 'new one'], 2, true]);
  key($('.ui-combo__find input'), 'Backspace'); check('select: Backspace takes the last one away', many.value, ['x']);
  $('.ui-combo__foot').firstElementChild.click(); check('select: all of them', many.value.length, 3); await shut();
  const free = $('#free'); free.focus(); type(free, 'os'); check('select: an input offers what fits', rows(), ['Oslo', 'Osaka']);
  key(free, 'ArrowDown'); key(free, 'Enter'); await tick(20); check('select: ... and takes it', [free.value, free.getAttribute('aria-expanded')], ['Oslo', 'false']);
  type(free, 'Elsewhere'); key(free, 'Escape'); check('select: ... or leaves any other text', free.value, 'Elsewhere');
  $('#f').reset(); await tick(20); check('select: reset', [button('one').textContent, many.value], ['Medium', ['x']]);
  UI.select($('#one')).destroy(); check('select: taken off, the native one is back', [$('#one').className, $('#one').nextElementSibling], ['ui-select', null]);

  await open('<select id="s" aria-label="Who"></select>', ['layers', 'select']);
  let asked = []; const wait = {};
  const far = UI.select($('#s'), { source: (q, { signal }) => { asked.push([q, signal]); return new Promise((ok, no) => { wait[q] = [ok, no]; }); } });
  far.open(); await tick(20); type($('.ui-combo__find input'), 'a'); await tick(250); type($('.ui-combo__find input'), 'ab'); await tick(250);
  wait.ab[0]([{ value: 1, label: 'Abe', group: 'Team' }]); wait.a[0]([{ value: 2, label: 'Late' }]); await tick(20);
  check('select: only the newest answer counts, and the older question is stopped', [rows(), asked[1][1].aborted, $('.ui-combo__group').getAttribute('aria-label')], [['Abe'], true, 'Team']);
  key($('.ui-combo__find input'), 'Enter'); await tick(20); check('select: what the server gave is an option of the form', [$('#s').value, $('#s').options.length], ['1', 1]);
  const hush = w.console.error; w.console.error = () => {}; far.open(); await tick(20); wait[''][1](new Error('away')); await tick(20); w.console.error = hush;
  check('select: a failed one says so and can be asked again', [!!$('.ui-combo__note .ui-error'), !!$('.ui-combo__note button')], [true, true]); await shut();
  far.items = Array.from({ length: 1000 }, (_, i) => ({ value: i, label: 'Row ' + i })); far.destroy();
  const long = UI.select($('#s')); long.open(); check('select: a long list is drawn as far as needed', $$('.ui-combo__row').length < 400, true);
  const search = $('.ui-combo__find input'); key(search, 'ArrowUp'); key(search, 'ArrowUp'); check('select: ... and to its end when asked', $('[data-ui-active]').textContent, 'Row 999'); await shut();

  if (env.done) env.done(w);
};
