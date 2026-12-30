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
  far.destroy();
  const books = UI.select($('#s'), { source: (q, { page, count }) => ({ items: Array.from({ length: 40 }, (_, i) => 'Éclair ' + (count + i)), more: page < 2 }) });
  const down = async () => { $('.ui-combo__list').scrollTop = 1e6; $('.ui-combo__list').dispatchEvent(new w.Event('scroll')); await tick(40); };
  books.open(); await tick(40); const first = $$('.ui-combo__row').length; await down(); await down(); await down();
  check('select: a source gives its next pages as the list is scrolled', [first, $$('.ui-combo__row').length], [40, 120]);
  type($('.ui-combo__find input'), 'ecl'); await tick(250); check('select: the letters found are in bold', $('.ui-combo__hit').textContent, 'Écl'); await shut();
  books.items = Array.from({ length: 1000 }, (_, i) => ({ value: i, label: 'Row ' + i })); books.value = 1; books.destroy();
  const long = UI.select($('#s')); long.open(); check('select: a long list is drawn as far as needed', $$('.ui-combo__row').length < 400, true);
  const search = $('.ui-combo__find input'); key(search, 'ArrowUp'); key(search, 'ArrowUp'); check('select: ... and to its end when asked', $('[data-ui-active]').textContent, 'Row 999'); await shut();

  /* ---- Dates ---- */
  await open(`<form id="f"><label class="ui-field"><span class="ui-label">Day</span><input type="date" id="day" name="day" class="ui-input" value="2026-12-30" min="2026-12-05" data-ui-date data-off="7" data-locale="en-GB"></label>
    <input type="time" id="time" name="time" aria-label="Time" data-ui-date data-locale="en-US"><input type="datetime-local" id="both" name="both" aria-label="Both" data-ui-date data-locale="de-DE"><input type="week" id="wk" name="wk" aria-label="Week" data-ui-date data-locale="en-GB"><input type="month" id="mo" name="mo" aria-label="Month" data-ui-date data-locale="en-GB">
    <div id="r" data-ui-range data-locale="en-GB"><input type="date" id="a" name="a"><input type="date" id="b" name="b"></div></form>`, ['layers', 'dates']);
  const text = (id) => $('#' + id).nextElementSibling.querySelector('.ui-date__text'), enter = (field, v) => { field.focus(); field.value = v; field.dispatchEvent(new w.Event('change', { bubbles: true })); };
  const news = []; $('#f').addEventListener('change', (e) => { if (e.target.id) news.push(e.target.id + '=' + e.target.value); });
  const cell = (day) => $$('.ui-date__panel [data-day="' + day + '"]')[0];
  const D = UI.date, S = D.sums;
  check('dates: days without a clock', [S.plus('2026-12-31', 1), S.plusMonths('2028-01-31', 1), S.weekOf('2027-01-01'), S.dayOfWeek('2026-W53'), S.weekStart('2026-12-30', 7)], ['2027-01-01', '2028-02-29', '2026-W53', '2026-12-28', '2026-12-27']);
  check('dates: read as each place writes them', [D.read('date', '30/12/26', 'en-GB'), D.read('date', '12/30/2026', 'en-US'), D.read('date', '30. Dez 2026', 'de-DE'), D.read('date', '2026/12/30', 'ja-JP'), D.read('date', '٣٠/١٢/٢٠٢٦', 'ar-EG'), D.read('date', '31/02/2026', 'en-GB'), D.read('time', '9:30 pm', 'en-US'), D.read('time', '1430', 'de-DE'), D.read('moment', '30.12.2026 14:05', 'de-DE')],
    ['2026-12-30', '2026-12-30', '2026-12-30', '2026-12-30', '2026-12-30', '', '21:30', '14:30', '2026-12-30T14:05']);
  check('dates: shown in the page\'s way, named by the label', [text('day').value, d.getElementById(text('day').getAttribute('aria-labelledby')).textContent], ['30/12/2026', 'Day']);
  enter(text('day'), '1 jan 2027'); check('dates: what is typed is the value, and said once', [$('#day').value, text('day').value, news], ['2027-01-01', '01/01/2027', ['day=2027-01-01']]);
  enter(text('day'), 'soon'); check('dates: no date is said, and holds the form', [$('#day').value, text('day').value, text('day').getAttribute('aria-invalid'), $('#f').checkValidity()], ['', 'soon', 'true', false]);
  enter(text('day'), '3/1/2027'); check('dates: nor is a day that is off', [$('#day').value, $('#f').checkValidity()], ['2027-01-03', false]);
  $('#day').value = '2026-12-30'; await tick(20); check('dates: a value by script', [text('day').value, text('day').getAttribute('aria-invalid'), $('#f').checkValidity()], ['30/12/2026', null, true]);
  text('day').focus(); key(text('day'), 'ArrowDown'); check('dates: down goes into the calendar, on the day', d.activeElement.dataset.day, '2026-12-30');
  key(d.activeElement, 'PageUp'); key(d.activeElement, 'ArrowLeft'); check('dates: its keys', [d.activeElement.dataset.day, cell('2026-12-01'), cell('2026-11-29').getAttribute('aria-disabled')], ['2026-11-29', cell('2026-12-01'), 'true']);
  d.activeElement.click(); check('dates: one that is off is not taken', $('#day').value, '2026-12-30'); cell('2026-12-05').click(); await tick(20); check('dates: one that is not, is, and the panel goes', [$('#day').value, $$('.ui-date__panel').length, d.activeElement === text('day')], ['2026-12-05', 0, true]);
  enter(text('time'), '9'); text('time').setSelectionRange(0, 0); key(text('time'), 'ArrowUp'); check('dates: a time, and the arrows', [$('#time').value, text('time').value.replace(/\s/g, ' ')], ['10:00', '10:00 AM']);
  text('time').click(); $$('[data-col="m"] [role=option]')[3].click(); $$('[data-col="half"] [role=option]')[1].click(); check('dates: a time from the lists', $('#time').value, '22:15'); key(text('time'), 'Escape'); await tick(20);
  $('#both').value = '2026-12-30T14:05'; text('both').click(); $$('[data-col="h"] [role=option]')[7].click(); cell('2026-12-31').click(); check('dates: day and time', [$('#both').value, text('both').value], ['2026-12-31T07:05', '31.12.2026 07:05']); key(text('both'), 'Escape'); await tick(20);
  text('wk').click(); $('.ui-cal__title').click(); $('[data-day$="-01-01"]').click(); await tick(20); const ws = $$('.ui-date__panel [data-day]')[0].dataset.day; $$('.ui-date__panel [data-day]')[0].click(); check('dates: a week', $('#wk').value, S.weekOf(ws)); await tick(20);
  enter(text('mo'), 'Feb 2027'); check('dates: a month', [$('#mo').value, text('mo').value], ['2027-02', 'February 2027']);
  const two = $$('#r .ui-date__text'); two[0].click(); $('.ui-cal__title').focus(); const [p, q] = $$('.ui-date__panel [data-day]').slice(8, 12).map((x) => x.dataset.day).filter((x, i) => i === 0 || i === 3);
  cell(q).click(); check('dates: the first of two is not the value yet', [$('#a').value, two[1].value], ['', '']); cell(p).click(); await tick(20); check('dates: two days, in order whichever was first', [$('#a').value, $('#b').value], [p, q]);
  enter(two[1], '1/1/2020'); check('dates: ... also when typed', [$('#a').value, $('#b').value], ['2020-01-01', p]);
  check('dates: ready-made spans', [D.span('last7').from, D.span('month-1', 'en-GB').label], [S.plus(D.span('today').from, -6), 'Last month']);
  $('#f').reset(); await tick(20); check('dates: reset', [text('day').value, $('#a').value, two[0].value], ['30/12/2026', '', '']);
  UI.date($('#day')).destroy(); check('dates: taken off, the native one is back', [$('#day').className, $$('#day + .ui-date').length], ['ui-input', 0]);

  /* ---- The hours of a week ---- */
  await open('<input type="hidden" id="h" data-ui-week data-locale="en-GB" value=\'{"mon":[["09:00","17:00"]],"fri":[["22:00","06:00"]]}\'>', ['layers', 'dates']);
  const hours = UI.week($('#h')), blocks = (i) => $$('.ui-week__day')[i].querySelectorAll('.ui-week__block'), val = () => JSON.parse($('#h').value), W = UI.week;
  check('week: a night goes on into the next day, and is told as one', [hours.value.fri, hours.value.sat, hours.text], [[['22:00', '24:00']], [['00:00', '06:00']], 'Mon 09:00 – 17:00; Fri 22:00 – 06:00']);
  check('week: is it now', [W.now(hours.value, new Date(2026, 11, 28, 9, 0)), W.now(hours.value, new Date(2026, 11, 28, 17, 0)), W.now(hours.value, new Date(2026, 11, 26, 5, 59))], [true, false, true]);
  blocks(0)[0].focus(); key(blocks(0)[0], 'ArrowDown'); key(d.activeElement, 'ArrowDown', { shiftKey: true }); key(d.activeElement, 'ArrowRight'); check('week: keys move it, make it longer, take it to another day', [val().mon, val().tue], [[], [['09:30', '18:00']]]);
  key(d.activeElement, 'Delete'); check('week: ... and take it away', val().tue, []); key($('.ui-week__head'), 'z', { ctrlKey: true }); check('week: undo', val().tue, [['09:30', '18:00']]);
  const at2 = (i, h) => { const r = $$('.ui-week__day')[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * h / 24]; };
  const pt = (type, [x, y], el) => el.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientX: x, clientY: y }));
  pt('pointerdown', at2(2, 10.1), $$('.ui-week__day')[2]); pt('pointermove', at2(3, 11.9), $('.ui-week__grid')); pt('pointerup', at2(3, 11.9), $('.ui-week__grid')); check('week: painted over two days', [val().wed, val().thu], [[['10:00', '12:00']], [['10:00', '12:00']]]);
  pt('pointerdown', at2(2, 11), blocks(2)[0]); pt('pointermove', at2(3, 12.5), $('.ui-week__grid')); pt('pointerup', at2(3, 12.5), $('.ui-week__grid')); check('week: moved onto another, they are one', [val().wed, val().thu], [[], [['10:00', '13:30']]]);
  $$('.ui-week__quick .ui-btn')[1].click(); check('week: weekdays at once', [hours.text, val().sat], ['Mon – Fri 09:00 – 17:00; Sat 00:00 – 06:00', [['00:00', '06:00']]]);
  $('#h').value = '{}'; check('week: a value by script', [hours.text, $$('.ui-week__block').length], ['No hours chosen', 0]);

  if (env.done) env.done(w);
};
