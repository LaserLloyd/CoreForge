/* What the screens of this app do. The parts are in web/ui-theme/ (a page on each in web/ui-theme/parts/), the frame is
   base/web/shell.js. In this file: the board with its shared views, the charts, two beside each other. */
(function () {
  'use strict';
  const UI = window.UIComponents, Shell = window.Shell, node = UI.node, $ = (id) => document.getElementById(id);
  let board = null;                      // { rows, parts, columns, about, changed }, as app.py gives it
  const rowOf = (id) => board.rows.find((r) => r.id === id);
  const write = (v) => (v === null || v === undefined || v === '' ? '–' : typeof v === 'number' ? UI.formatNumber(v) : v);
  const bonus = () => Shell.settings.count_bonus;
  const group = () => board.columns.find((c) => c.key === board.group);
  const about = (r) => (group() ? r[board.group] : r.note || '');

  /* ---- The board ---- */

  let table = null;
  function drawBoard() {
    $('best').replaceChildren(...board.rows.slice(0, 3).map((r) => node('a', { class: 'ui-card ui-card--interactive', href: '#/board/' + r.id },
      node('span', { class: 'best__place', text: String(r.place) }), node('span', {}, node('strong', { text: r.name }), node('span', { class: 'ui-text-secondary', text: about(r) })), node('span', { class: 'best__score', text: write(r.score) }))));
    $('changed').replaceChildren(board.rows.length + ' results, changed ', node('time', { datetime: new Date(board.changed * 1000).toISOString(), 'data-ui-ago': '' }));
    UI.init($('changed'));
    if (table) { table.rows = board.rows; return; }
    table = UI.table($('table'), {
      name: 'board', rows: board.rows, sort: { key: 'score', way: 'desc' }, select: true, phone: 'cards',
      columns: [
        { key: 'name', label: 'Name', always: true, show: (r) => node('span', { class: 'name' }, node('span', { class: 'place', text: String(r.place) }), r.name) },
        { key: 'score', label: 'Score', type: 'number', first: 'desc', show: (r) => node('span', { class: 'score' }, node('b', { text: write(r.score) }), strip(r)) },
        ...board.parts.map((p) => ({ key: p.key, label: p.label, type: 'number', first: 'desc', hidden: true })),
        ...board.columns.map((c) => Object.assign({ first: c.good === 'up' ? 'desc' : 'asc' }, c, c.type === 'choice' ? { choices: [...new Set(board.rows.map((r) => r[c.key]))].sort() } : null))
      ],
      actions: (rows) => [{ label: 'Compare', icon: 'columns', disabled: rows.length !== 2, run: () => Shell.go('compare/' + rows.map((r) => r.id).join('/')) }],
      onSelect: (rows) => { if (rows.length === 1) UI.announce('One more to compare them'); },
      onOpen: (r) => table.expand(r.id),
      expand: detail
    });
  }
  // The score as one thin bar: how each part added to it.
  const strip = (r) => node('span', { class: 'strip', 'aria-hidden': 'true' }, ...board.parts.map((p, i) => { const s = node('i'); s.style.flexGrow = r[p.key] || 0; s.style.background = 'var(--chart-' + (i + 1) + ')'; return s; }), (() => { const more = node('i', { class: 'strip__bonus' }), rest = node('i'), most = board.parts.reduce((a, p) => a + p.most, 0) + Math.max(...board.rows.map((x) => x.bonus)); more.style.flexGrow = r.bonus; rest.style.flexGrow = most - r.sum - r.bonus; return [more, rest]; })());
  function detail(r) {
    const chart = node('div'), best = board.rows.find((x) => x.id !== r.id);
    const box = node('div', { class: 'detail' }, node('div', {}, node('p', { text: r.note || '' }), node('div', { class: 'ui-row' },
      node('a', { class: 'ui-btn ui-btn--sm', href: '#/compare/' + r.id + '/' + best.id }, UI.icon('columns'), 'Compare with ' + best.name),
      node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', on: { click: () => share('board/' + r.id) } }, UI.icon('link'), 'Link to this'))), chart);
    UI.chart(chart, { type: 'bar', horizontal: true, label: 'The parts of ' + r.name, max: Math.max(...board.parts.map((p) => p.most)), values: true, actions: false, height: 40 + 34 * board.parts.length,
      data: board.parts.map((p, i) => ({ label: p.label, value: r[p.key], color: i + 1 })) });
    return box;
  }

  /* ---- Sharing: the address says it all. '#/board/lark' opens that row, '#/board/view/...' the filters, sorting and columns ---- */

  async function share(where) {
    const address = window.location.href.split('#')[0] + '#/' + where;
    if (await UI.copy(address)) UI.toast('Link copied', { kind: 'success' });
  }
  $('share').addEventListener('click', () => share('board/view/' + encodeURIComponent(JSON.stringify(table.state))));
  $('export').addEventListener('click', () => UI.menu([
    { label: 'This table as CSV', icon: 'file-text', hint: 'What shows now, in this order', run: () => table.export(Shell.config.slug + '.csv') },
    { label: 'Copy the table', icon: 'copy', hint: 'For a spreadsheet', run: async () => { if (await table.copy()) UI.toast('Copied', { kind: 'success' }); } },
    { label: 'The scores as a picture', icon: 'image', run: () => { Shell.go('charts'); setTimeout(() => charts.scores.download('png'), 600); } }
  ], { at: $('export') }));

  /* ---- Charts ---- */

  let charts = null;
  function drawCharts() {
    const by = group(), kinds = by ? [...new Set(board.rows.map((r) => r[by.key]))].sort() : [];
    const mean = (kind, key) => { const some = board.rows.filter((r) => r[by.key] === kind); return Math.round(some.reduce((a, r) => a + r[key], 0) / some.length * 10) / 10; };
    const scores = board.rows.map((r) => ({ label: r.name, value: r.sum, bonus: bonus() ? r.bonus : 0 }));
    const byKind = kinds.map((k) => ({ label: k, value: mean(k, 'score') }));
    const byPart = { labels: board.parts.map((p) => p.label), series: board.rows.map((r) => ({ name: r.name, values: board.parts.map((p) => r[p.key]) })) };
    if (charts) { charts.scores.update(scores); if (charts.kinds) charts.kinds.update(byKind); charts.parts.update(byPart); return; }
    $('kinds').hidden = !by;
    charts = {
      scores: UI.chart($('scores'), { type: 'bar', horizontal: true, title: 'Scores', bonusName: 'Bonus', values: true, file: Shell.config.slug + '-scores', height: 60 + 30 * board.rows.length, data: scores, onPick: ({ label }) => Shell.go('board/' + board.rows.find((r) => r.name === label).id) }),
      kinds: by && UI.chart($('kinds'), { type: 'bar', title: 'By ' + by.label.toLowerCase(), note: 'The mean score', height: 280, data: byKind }),
      parts: UI.chart($('parts'), { type: 'heatmap', title: 'Part by part', values: true, data: byPart })
    };
  }

  /* ---- Two beside each other ---- */

  let pair = null;
  function drawPair(a, b) {
    const other = (not) => board.rows.find((r) => r.id !== not);
    const one = rowOf(a) || board.rows[0], two = (b !== one.id && rowOf(b)) || other(one.id);
    [['one', one], ['two', two]].forEach(([id, r]) => { $(id).replaceChildren(...board.rows.map((x) => node('option', { value: x.id, text: x.place + '. ' + x.name }))); $(id).value = r.id; });
    const data = { labels: board.parts.map((p) => p.label), series: [one, two].map((r) => ({ name: r.name, values: board.parts.map((p) => r[p.key]) })) };
    if (pair) pair.update(data); else pair = UI.chart($('pair-chart'), { type: 'bar', title: 'Part by part', min: 0, max: Math.max(...board.parts.map((p) => p.most)), values: true, height: 300, data });
    // The better of two is marked where one of them is better.
    const line = (label, x, y, good, show = write) => { const wins = (v, w) => good && typeof v === 'number' && typeof w === 'number' && v !== w && (good === 'down' ? v < w : v > w); const cell = (v, w) => node('td', { class: wins(v, w) ? 'wins' : null }, show(v), wins(v, w) ? UI.icon('check', { label: 'better' }) : ''); return node('tr', {}, node('th', { scope: 'row', text: label }), cell(x, y), cell(y, x)); };
    $('pair-rest').replaceChildren(node('div', { class: 'ui-table-wrap' }, node('table', { class: 'ui-table' },
      node('thead', {}, node('tr', {}, node('th'), node('th', { text: one.name }), node('th', { text: two.name }))),
      node('tbody', {}, line('Score', one.score, two.score, 'up'), line('Bonus', one.bonus, two.bonus, 'up'), ...board.columns.map((c) => line(c.label, one[c.key], two[c.key], c.good)), one.note || two.note ? line('Note', one.note, two.note) : ''))));
    UI.init($('pair-rest'));
  }
  const chosen = () => Shell.go('compare/' + $('one').value + '/' + $('two').value);
  $('one').addEventListener('change', chosen); $('two').addEventListener('change', chosen);
  $('swap').addEventListener('click', () => Shell.go('compare/' + $('two').value + '/' + $('one').value));

  /* ---- The screens ---- */

  let args = { board: [], compare: [] };
  async function first() {
    if (board) return;
    board = await Shell.api('/api/board');
    Shell.find(async (word) => (word ? board.rows.filter((r) => (r.name + ' ' + about(r)).toLowerCase().includes(word.toLowerCase())).map((r) => ({ label: r.name, hint: [about(r), write(r.score)].filter(Boolean).join(', '), group: 'Results', icon: 'list', run: () => Shell.go('board/' + r.id) })) : []));
  }
  async function fresh() {
    if (!board) return;
    board = await Shell.api('/api/board');
    drawBoard(); if (charts) drawCharts(); if (pair) drawPair(...args.compare);
  }
  Shell.on('board', () => Shell.attempt(fresh));      // results.csv was saved
  Shell.on('settings', () => Shell.attempt(fresh));
  Shell.screen('board', {
    async open(more) {
      args.board = more;
      await first(); drawBoard();
      if (more[0] === 'view') table.state = JSON.parse(more[1]);
      else if (more[0]) {
        if (rowOf(more[0]) && !table.shown.includes(rowOf(more[0]))) table.reset();      // a filter from last time hides it
        table.expand(more[0], true);
        setTimeout(() => { const row = $('table').querySelector('tr[data-id="' + more[0] + '"]'); if (row) row.scrollIntoView({ block: 'center' }); }, 100);      // once the table has its place
      }
    },
    refresh: fresh
  });
  Shell.screen('charts', { async open() { await first(); drawCharts(); }, refresh: fresh });
  Shell.screen('compare', { async open(more) { args.compare = more; await first(); drawPair(...more); }, refresh: fresh });
  Shell.screen('about', { async open() { await first(); UI.markdown($('about'), { thinking: 'text' }).set(board.about); } });
})();
