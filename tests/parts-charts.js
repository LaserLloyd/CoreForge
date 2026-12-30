/* Checks of the part charts. tests/runtime.html runs them after tests/parts-data.js, with the same env. */
window.partsCharts = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI;
  const open = async (body, lang) => { if (w && env.done) env.done(w); w = await load(body, { parts: ['charts'], css: ['charts'], before: (win) => { win.document.documentElement.lang = lang || 'en'; } }); d = w.document; UI = w.UIComponents; };
  const $$ = (q, from = d) => [...from.querySelectorAll(q)], $ = (q, from) => $$(q, from)[0] || null;
  const key = (n, k) => n.dispatchEvent(new w.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
  const texts = (from) => $$('text', from).map((n) => n.textContent);
  const box = (n) => { const r = n.getBBox(); return [r.x, r.y, r.width, r.height].map(Math.round); };
  const wait = async (ok) => { for (let i = 0; i < 60 && !ok(); i++) await tick(30); };
  // No text lies on another one, and none leaves the drawing.
  const clean = (from) => {
    const s = $('.ui-chart__svg', from), area = s.getBoundingClientRect(), all = $$('text', s).map((n) => ({ t: n.textContent, r: n.getBoundingClientRect() }));
    return all.filter((a, i) => a.r.left < area.left - 1 || a.r.right > area.right + 1 || a.r.bottom > area.bottom + 5 || all.some((b, j) => j > i && a.r.left < b.r.right && b.r.left < a.r.right && a.r.top + 3 < b.r.bottom - 3 && b.r.top + 3 < a.r.bottom - 3)).map((a) => a.t);
  };

  /* ---- Sums ---- */
  await open('<div id="a" style="width:400px"></div>');
  const { ticks, read, moments } = UI.chart.sums, days = (a, b, step) => moments(new Date(...a), new Date(...b), step).map((x) => `${x.getMonth() + 1}/${x.getDate()}`);
  check('charts: ticks are round numbers around the values', [ticks(0, 97, 5, {}).list, ticks(-3, 8, 4, {}).list, ticks(0, 3, 6, {}, true).list, ticks(0, .5, 5, {}).list], [[0, 20, 40, 60, 80, 100], [-5, 0, 5, 10], [0, 1, 2, 3], [0, .1, .2, .3, .4, .5]]);
  check('charts: round moments', [days([2026, 0, 20], [2026, 3, 2], ['month', 1]), days([2026, 11, 28], [2027, 0, 12], ['week', 1]).length], [['2/1', '3/1', '4/1'], 2]);
  const same = (data, o = {}) => { const m = read(data, o); return [m.labels, m.series.map((s) => s.values)]; };
  check('charts: every form of data', [same({ Mon: 3, Tue: null }), same([['Mon', 3, 9], ['Tue', '', 4]]), same([{ label: 'Mon', value: '3' }]), same({ labels: ['Mon'], series: [[3], { values: [9] }] }), same([3, 5])],
    [[['Mon', 'Tue'], [[3, null]]], [['Mon', 'Tue'], [[3, null], [9, 4]]], [['Mon'], [[3]]], [['Mon'], [[3], [9]]], [[1, 2], [[3, 5]]]]);
  check('charts: a day is that day here', read({ '2026-03-01': 1 }, {}).times[0].getDate(), 1);

  /* ---- Bars ---- */
  const a = UI.chart($('#a'), { title: 'Visits', data: { Mon: 10, Tue: 20, Wed: null, Thu: 5 } });
  const bars = () => $$('.ui-chart__bar', $('#a')), high = () => bars().map((b) => box(b)[3]);
  check('charts: a bar is as high as its value', [bars().length, Math.abs(high()[1] / high()[0] - 2) < .05, Math.abs(high()[0] / high()[2] - 2) < .08], [3, true, true]);
  check('charts: named, with a summary', [$('.ui-chart__svg').getAttribute('role'), $('.ui-chart__svg').getAttribute('aria-label')], ['img', 'Visits. Values: 3. Lowest 5 (Thu), highest 20 (Tue)']);
  const s = $('.ui-chart__svg'); s.dispatchEvent(new w.FocusEvent('focus')); key(s, 'Home');
  check('charts: keys show a value', $('.ui-chart__tip').textContent, 'Mon10'); key(s, 'ArrowRight'); check('charts: ... and the next', [$('.ui-chart__tip').textContent, $('.ui-chart__tip').matches(':popover-open')], ['Tue20', true]);
  let picked = null; $('#a').addEventListener('ui-chart-pick', (e) => { picked = e.detail.label; }); key(s, 'Enter'); check('charts: Enter picks it', picked, 'Tue');
  key(s, 'Escape'); check('charts: Escape hides it', $('.ui-chart__tip').matches(':popover-open'), false);
  const r = s.getBoundingClientRect(), b3 = bars()[2].getBoundingClientRect();
  s.dispatchEvent(new w.PointerEvent('pointermove', { clientX: b3.left + 3, clientY: r.top + 20, bubbles: true })); check('charts: the pointer finds the nearest', $('.ui-chart__tip').textContent, 'Thu5');
  s.dispatchEvent(new w.PointerEvent('pointerleave', {})); check('charts: ... and it goes with the pointer', $('.ui-chart__tip').matches(':popover-open'), false);
  a.table = true; check('charts: the numbers as a table', [$$('#a td').map((n) => n.textContent), $$('#a tbody th').length, $('.ui-chart__plot').hidden], [['10', '20', '–', '5'], 4, true]); a.table = false;
  check('charts: as CSV', a.csv(), ',Value\r\nMon,10\r\nTue,20\r\nWed,\r\nThu,5\r\n');
  const file = new w.DOMParser().parseFromString(a.svg(), 'image/svg+xml');
  check('charts: as a drawing of its own', [!!file.querySelector('parsererror'), a.svg().includes('var('), /Visits/.test(file.documentElement.textContent)], [false, false, true]);
  const png = await a.png(); check('charts: as a picture', [png.type, png.size > 2000], ['image/png', true]);
  const was = high(); a.update({ Mon: 20, Tue: 20, Wed: 1, Thu: 5 }); check('charts: new numbers start from the old ones', high()[0], was[0]); await wait(() => high()[0] === high()[1]); check('charts: ... and arrive', high()[0], high()[1]);
  d.documentElement.dataset.motion = 'reduce'; a.update({ Mon: 1, Tue: 2 }); check('charts: at once where motion is reduced', [bars().length, Math.abs(high()[1] / high()[0] - 2) < .05], [2, true]);
  a.set({ data: { 'A name that is rather long': 3, 'Another name of that length': 5, 'And a third one like these': 4, 'The last of them is here': 1 } });
  check('charts: long names make the bars lie down, and none touch', [box(bars()[1])[2] > box(bars()[0])[2], clean($('#a'))], [true, []]);
  $('#a').style.width = '300px'; await wait(() => $('.ui-chart__svg').getAttribute('width') === '300'); check('charts: drawn anew on another width', [$('.ui-chart__svg').getAttribute('width'), clean($('#a'))], ['300', []]);
  a.set({ horizontal: false, data: [{ label: 'x', value: 8, bonus: 2 }, { label: 'y', value: -4 }] });
  check('charts: a bonus is a hashed piece on top, below zero goes down', [$$('.ui-chart__extra').length, $('.ui-chart__extra').getAttribute('fill').startsWith('url(#'), texts($('.ui-chart__svg')).includes('10'), box(bars()[1])[1] >= box(bars()[0])[1] + box(bars()[0])[3] - 1], [1, true, true, true]);
  a.destroy(); check('charts: taken off', [$('#a').childNodes.length, $('#a').className], [0, '']);

  /* ---- Several series, a table ---- */
  await open('<div style="width:500px"><table id="t" data-ui-chart="bar" data-title="Sales"><thead><tr><th>Q</th><th>North</th><th>South</th></tr></thead><tbody><tr><th>Q1</th><td>1,200</td><td>90</td></tr><tr><th>Q2</th><td>150</td><td data-value="7">seven</td></tr></tbody></table></div><div id="l" style="width:320px"></div>');
  d.documentElement.dataset.motion = 'reduce';
  const t = UI.chart($('#t')), first = () => $('.ui-chart__bar').style.getPropertyValue('--ui-c');
  check('charts: from a table', [$$('.ui-chart__bar').length, $('#t').hidden, t.csv()], [4, true, 'Value,North,South\r\n'.slice(5) + 'Q1,1200,90\r\nQ2,150,7\r\n']);
  $$('.ui-chart__entry')[0].click(); check('charts: the legend takes a series out, the other keeps its colour', [$$('.ui-chart__bar').length, first(), t.hidden, $$('.ui-chart__entry')[0].getAttribute('aria-pressed'), d.activeElement.dataset.name], [2, 'var(--chart-2)', ['North'], 'false', 'North']);
  t.destroy(); check('charts: the table is back', [$('#t').hidden, !!$('.ui-chart')], [false, false]);
  const day = (n) => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10), year = Array.from({ length: 200 }, (_, i) => day(i));
  const l = UI.chart($('#l'), { type: 'line', data: { labels: year, series: [{ name: 'a', values: year.map((_y, i) => (i > 50 && i < 60 ? null : i)) }, { name: 'b', values: year.map(() => 1e6) }] } });
  check('charts: a gap breaks the line', $$('.ui-chart__line').length, 3); check('charts: months under the axis, none touch', [texts($('.ui-chart__svg')).includes('Mar'), clean($('#l'))], [true, []]);
  for (const type of ['area', 'bar']) { l.set({ type, stacked: true }); check(`charts: ${type}, stacked, at 320 pixels`, clean($('#l')), []); }
  for (const type of ['donut', 'gauge', 'heatmap', 'calendar']) { l.set({ type, title: type, data: type === 'gauge' ? 30 : type === 'heatmap' ? { labels: year.slice(0, 24), series: [{ name: 'One', values: year.slice(0, 24).map((_y, i) => i) }] } : { '2026-01-02': 3, '2026-05-04': 5 } }); check(`charts: ${type} at 320 pixels`, [l.state, clean($('#l')), $('.ui-chart__svg').getBoundingClientRect().width <= 320], ['ready', [], true]); }
  const c = $('.ui-chart__svg'); key(c, 'Home'); const at = $('.ui-chart__when').textContent; key(c, 'ArrowRight'); check('charts: in the calendar the arrows go by day and by week', at !== $('.ui-chart__when').textContent && $$('.ui-chart__cell').length >= 365, true);

  l.set({ type: 'bar', title: '', stacked: true, marks: [{ value: 9, label: 'Aim' }], data: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], series: [[3, 4, 5, 6, 7, 8, 9], [1, 1, 1, 1, 1, 1, 1]] } }); $('#l').style.width = '330px'; $('.ui-chart__plot').style.fontSize = '18px';
  $('#l').style.setProperty('--fs-xs', '18px'); await tick(60); l.redraw(); check('charts: large letters have room, every name is there', [clean($('#l')), ['Mon', 'Wed', 'Sun'].every((n) => texts($('.ui-chart__svg')).includes(n))], [[], true]);

  /* ---- States ---- */
  await open('<div id="a"></div><div id="m" data-ui-chart="meter" data-label="Disk" data-value="93" data-levels=\'[{"from":90,"color":"danger","label":"Full"}]\'></div><div id="n" data-ui-chart="stat" data-label="Visits" data-value="1200" data-delta="-0.1" data-values="3,4,5"></div><span id="k" data-ui-chart="spark" data-label="Trend" data-values="3,,4,5"></span>');
  const meter = $('[role=meter]', $('#m')); check('charts: a meter', [meter.getAttribute('aria-valuenow'), meter.getAttribute('aria-valuetext'), $('.ui-meter__fill').style.inlineSize], ['93', '93% · Full', '93%']);
  check('charts: a number with its change and course', [$('.ui-stat__value').textContent, $('.ui-stat__delta').textContent, $('.ui-stat__delta').dataset.way, !!$('#n svg.ui-chart__svg')], ['1,200', '-10%', 'bad', true]);
  check('charts: a small line has no buttons and no legend', [$('#k .ui-chart__head').hidden, $('#k .ui-chart__legend').hidden, $('#k .ui-chart__svg').getAttribute('aria-label')], [true, true, 'Trend. Values: 3. Lowest 3 (1), highest 5 (4)']);
  const answers = []; const f = UI.chart($('#a'), { type: 'line', data: () => new Promise((ok, no) => answers.push([ok, no])) });
  check('charts: says that it loads', [f.state, $('#a').getAttribute('aria-busy'), !!$('#a [role=status]')], ['loading', 'true', true]);
  answers[0][1](new Error('away')); await tick(); check('charts: a failure can be tried again', [f.state, $('#a .ui-fault .ui-btn').textContent], ['failed', 'Try again']);
  $('#a .ui-fault .ui-btn').click(); f.update(); answers[2][0]([1, 2, 3]); await tick(); answers[1][0]([9]); await tick(); check('charts: only the newest answer counts', [f.state, f.csv().split('\r\n').length], ['ready', 5]);
  f.update([]); check('charts: nothing there', [f.state, $('#a .ui-empty').textContent], ['empty', 'No numbers yet.']);

  /* ---- Right to left, another language ---- */
  await open('<div id="a" style="width:400px"></div>', 'ar'); d.documentElement.dir = 'rtl'; await tick(300);
  const rtl = UI.chart($('#a'), { data: { a: 1, b: 2 }, title: 'x' }), [x1, x2] = $$('.ui-chart__bar').map((n) => n.getBBox().x);
  check('charts: from right to left', [x1 > x2, clean($('#a'))], [true, []]); rtl.table = true;
  await wait(() => $('.ui-chart__tools button').getAttribute('aria-label') !== 'Show as chart'); check('charts: in the page\'s language', $('.ui-chart__tools button').getAttribute('aria-label'), 'عرض كرسم بياني');
};
