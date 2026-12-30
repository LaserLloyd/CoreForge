/* What the screens of this app do. The parts are in web/ui-theme/ (a page on each in web/ui-theme/parts/), the frame is
   base/web/shell.js. In this file: the overview, the jobs, the services, the log. Each asks once for what there is and
   then hears what is new: app.tell() in app.py arrives at Shell.on() here. */
(function () {
  'use strict';
  const UI = window.UIComponents, Shell = window.Shell, node = UI.node, $ = (id) => document.getElementById(id);
  const act = (path) => Shell.attempt(() => Shell.api(path, { method: 'POST' }));
  const ago = (at) => node('time', { datetime: new Date(at * 1000).toISOString(), 'data-ui-ago': '' });

  /* ---- Overview ---- */

  // The numbers at the top: what they are called, how to read them, and which way is good.
  const STATS = [
    { key: 'load', label: 'Load', unit: '%', good: 'down' },
    { key: 'memory', label: 'Memory', unit: '%', good: 'none' },
    { key: 'requests', label: 'Requests a minute', unit: '', good: 'up' },
    { key: 'errors', label: 'Errors, last 5 minutes', unit: '', good: 'down', sum: true }
  ];
  let recent = [], days = 30, stats = null, charts = null;

  const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
  function statOf(s) {                               // now, the change against the minutes before, and the small course
    const all = recent.slice(-150).map((r) => r[s.key]);
    if (s.sum) return { value: all.reduce((a, b) => a + b, 0), data: all.reduce((sums, v, i) => { const at = Math.floor(i / 10); sums[at] = (sums[at] || 0) + v; return sums; }, []), spark: 'bar' };
    const lately = mean(all.slice(-15)), before = mean(all.slice(0, -15));
    return { value: Math.round(all[all.length - 1]) + s.unit, delta: (lately - before) / before, data: all.slice(-60), spark: 'area' };
  }
  const course = () => { const some = recent.slice(-150); return { labels: some.map((r) => new Date(r.at * 1000)), series: [{ name: 'Load', values: some.map((r) => r.load) }, { name: 'Memory', values: some.map((r) => r.memory) }] }; };
  const marks = () => [{ value: Shell.settings.warn_load, label: 'High load', color: 'warning' }];
  const visits = (list) => ({ labels: list.map((d) => d.day), series: [{ name: 'Visits', values: list.map((d) => d.visits) }] });

  async function overview() {
    const now = await Shell.api('/api/overview?days=' + days);
    recent = now.recent;
    if (!charts) {
      stats = STATS.map((s) => { const card = node('div', { class: 'ui-card' }); $('stats').append(card); return UI.chart(card, Object.assign({ type: 'stat', label: s.label, good: s.good }, statOf(s))); });
      charts = {
        live: UI.chart($('live-chart'), { type: 'line', title: 'The last five minutes', unit: 'percent', min: 0, max: 100, height: 240, points: false, smooth: true, marks: marks(), data: course() }),
        visits: UI.chart($('visits'), { type: 'bar', title: 'Visits', unit: 'a day', height: 240, values: false, data: visits(now.days) })
      };
      UI.chart($('hours'), { type: 'heatmap', title: 'When it is busy', note: 'Requests a minute, by the hour', data: { labels: Array.from({ length: 24 }, (_x, h) => String(h)), series: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name, d) => ({ name, values: now.hours[d] })) } });
    } else { tick(); charts.visits.update(visits(now.days)); }
    $('disks').replaceChildren(node('h3', { class: 'ui-card__title', text: 'Disks' }), ...now.disks.map((d) => {
      const host = node('div');
      UI.chart(host, { type: 'meter', label: d.name, value: Math.round(d.used / d.size * 100), text: UI.fileSize(d.used * 1e9) + ' of ' + UI.fileSize(d.size * 1e9), levels: [{ from: Shell.settings.warn_disk, color: 'warning', label: 'Nearly full' }] });
      return host;
    }));
  }
  function tick() {
    if (!charts) return;
    STATS.forEach((s, i) => { const now = statOf(s); stats[i].update(now.data, { value: now.value, delta: now.delta }); });
    charts.live.update(course(), { marks: marks() });
  }
  Shell.on('now', (reading) => { recent.push(reading); recent = recent.slice(-900); if (!$('stats').closest('[hidden]')) tick(); });
  $('span').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    days = Number(b.value);
    $('span').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    Shell.attempt(overview);
  });
  function latest() {                                // the newest jobs, beside the charts
    $('latest').replaceChildren(node('h3', { class: 'ui-card__title', text: 'Latest jobs' }), ...jobs.slice(-6).reverse().map((j) => node('a', { class: 'ui-item', href: '#/jobs/' + j.id },
      node('span', { class: 'ui-item__body' }, node('span', { class: 'ui-item__head' }, node('span', { class: 'ui-item__title', text: j.name }), badge(j)), j.state === 'running' ? bar(j) : node('span', { class: 'ui-item__preview' }, ago(j.started))))));
    UI.init($('latest'));
  }

  /* ---- Jobs ---- */

  const STATES = { running: ['info', 'Running'], done: ['success', 'Done'], failed: ['danger', 'Failed'], cancelled: ['', 'Cancelled'] };
  const badge = (j) => node('span', { class: 'ui-badge' + (STATES[j.state][0] ? ' ui-badge--' + STATES[j.state][0] : ''), text: STATES[j.state][1] });
  const bar = (j) => node('progress', { class: 'ui-progress', max: 1, value: j.done, 'aria-label': j.name });
  let jobs = [], table = null;

  function makeTable() {
    table = UI.table($('jobs'), {
      name: 'jobs', rows: jobs, sort: { key: 'started', way: 'desc' }, phone: 'cards',
      columns: [
        { key: 'name', label: 'Job', always: true },
        { key: 'state', label: 'State', type: 'choice', choices: Object.entries(STATES).map(([value, [, label]]) => ({ value, label })), show: (j) => (j.state === 'running' ? node('span', { class: 'ui-row' }, badge(j), bar(j)) : badge(j)) },
        { key: 'kind', label: 'Kind', type: 'choice', choices: ['Backup', 'Build', 'Care', 'Index', 'Media'] },
        { key: 'started', label: 'Started', type: 'date', value: (j) => new Date(j.started * 1000), format: { dateStyle: 'medium', timeStyle: 'short' } },
        { key: 'took', label: 'Took', type: 'number', show: (j) => UI.duration(j.took * 1000) },
        { key: 'size', label: 'Size', type: 'number', show: (j) => UI.fileSize(j.size) }
      ],
      expand: (j) => node('div', { class: 'job' }, node('p', { text: j.said || (j.state === 'done' ? 'It ended well.' : Math.round(j.done * 100) + ' percent so far.') }),
        node('div', { class: 'ui-row' }, j.state === 'running'
          ? node('button', { class: 'ui-btn', type: 'button', on: { click: () => act('/api/jobs/' + j.id + '/cancel') } }, UI.icon('square'), 'Cancel')
          : node('button', { class: 'ui-btn', type: 'button', on: { click: () => act('/api/jobs/' + j.id + '/again') } }, UI.icon('play'), 'Run again'))),
      onOpen: (j) => table.expand(j.id)
    });
  }
  async function loadJobs() { jobs = await Shell.api('/api/jobs'); if (table) table.rows = jobs; else makeTable(); latest(); }
  Shell.on('job', (j) => {
    const at = jobs.findIndex((x) => x.id === j.id), before = at < 0 ? '' : jobs[at].state;
    if (at < 0) { jobs.push(j); if (table) table.rows = jobs; } else { Object.assign(jobs[at], j); if (table) table.update(j.id); }
    if (j.state === 'failed' && before !== 'failed' && Shell.settings.messages) UI.toast(j.name + ' failed', { kind: 'danger', action: { label: 'Show', onClick: () => Shell.go('jobs/' + j.id) } });
    latest();
  });

  /* ---- Services ---- */

  const LIGHTS = { running: ['success', 'Running'], starting: ['warning', 'Starting'], stopped: ['', 'Stopped'], failed: ['danger', 'Failed'] };
  let services = [];
  const order = async (s, what) => {
    if (what === 'stop' && !await UI.confirm({ title: 'Stop ' + s.name + '?', message: 'It stays off until somebody starts it.', confirmLabel: 'Stop' })) return;
    act('/api/services/' + s.id + '/' + what);
  };
  function drawServices(list) {
    services.forEach((old) => { const now = list.find((s) => s.id === old.id); if (now && now.state === 'failed' && old.state !== 'failed' && Shell.settings.messages) UI.toast(now.name + ' has failed', { kind: 'danger' }); });
    services = list;
    const failed = list.filter((s) => s.state === 'failed'), press = (s, what, label, icon) => node('button', { class: 'ui-btn ui-btn--sm', type: 'button', 'aria-label': label + ' ' + s.name, on: { click: () => order(s, what) } }, UI.icon(icon), label);
    $('services').replaceChildren(...list.map((s) => node('article', { class: 'ui-card service', 'data-id': s.id },
      node('div', { class: 'ui-row' }, node('span', { class: 'ui-dot' + (LIGHTS[s.state][0] ? ' ui-dot--' + LIGHTS[s.state][0] : '') }), node('strong', { text: s.name }), node('span', { class: 'ui-spacer' }), node('span', { class: 'ui-small ui-text-secondary' }, LIGHTS[s.state][1], s.state === 'running' ? [' since ', node('time', { text: new Date(s.since * 1000).toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'short' }) })] : '')),
      node('p', { class: 'ui-text-secondary', text: s.about }),
      node('div', { class: 'ui-row' }, ...(s.state === 'running' ? [press(s, 'restart', 'Restart', 'refresh-cw'), press(s, 'stop', 'Stop', 'square')] : [press(s, 'start', 'Start', 'play')])))));
    Shell.count('services', failed.length);
    $('trouble').replaceChildren(...failed.map((s) => node('div', { class: 'ui-callout ui-callout--danger trouble', role: 'alert' }, node('span', {}, node('strong', { text: s.name }), ' has failed.'), node('button', { class: 'ui-btn ui-btn--sm', type: 'button', text: 'Start it again', on: { click: () => order(s, 'start') } }))));
  }
  async function loadServices() {
    const now = await Shell.api('/api/services');
    drawServices(now.services);
    $('timers').replaceChildren(...now.timers.map((t) => node('tr', {}, node('td', { text: t.name }), node('td', { text: UI.duration(t.every_hours * 3600000) }), node('td', {}, ago(t.next)))));
    UI.init($('timers'));
  }
  Shell.on('services', drawServices);

  /* ---- Log ---- */

  const log = UI.logView($('log'), { max: 5000, label: 'Log' });
  const line = (l) => ({ text: new Date(l.at * 1000).toLocaleTimeString('en-GB') + '  ' + l.text, level: l.level });
  let logged = false;
  async function loadLog() { logged = true; const lines = await Shell.api('/api/log'); log.clear(); log.add(lines.map(line)); }
  Shell.on('log', (lines) => { if (logged && lines.length) log.add(lines.map(line)); });

  /* ---- The screens ---- */

  let begun = false;
  const loadAll = () => Shell.attempt(() => Promise.all([overview(), loadJobs(), loadServices()]));
  const first = async () => { if (!begun) { begun = true; await loadAll(); } };
  Shell.screen('overview', { async open() { await first(); tick(); }, refresh: loadAll });
  Shell.screen('jobs', {
    async open([id]) {                               // '#/jobs/12' opens that row and goes to it
      await first();
      if (!id) return;
      if (!table.shown.some((j) => j.id === Number(id))) table.reset();      // a filter from last time hides it
      table.expand(Number(id), true);
      setTimeout(() => { const row = $('jobs').querySelector('tr[data-id="' + id + '"]'); if (row) row.scrollIntoView({ block: 'center' }); }, 100);      // once the table has its place
    },
    refresh: loadAll
  });
  Shell.screen('services', { open: first, refresh: loadAll });
  Shell.screen('log', { async open() { await first(); if (!logged) await Shell.attempt(loadLog); }, refresh: loadLog });
  Shell.on('settings', () => { if (charts) overview(); });
  Shell.find(async (word) => (word ? jobs.filter((j) => j.name.toLowerCase().includes(word.toLowerCase())).slice(-5).reverse().map((j) => ({ label: j.name, hint: STATES[j.state][1], group: 'Jobs', icon: 'list-checks', run: () => Shell.go('jobs/' + j.id) })) : []));
})();
