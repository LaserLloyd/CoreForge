/* What the screens of this app do. The parts are in web/ui-theme/ (a page on each in web/ui-theme/parts/), the frame is
   base/web/shell.js. In this file: what goes in, what comes out, the history. The work itself is work.py. */
(function () {
  'use strict';
  const UI = window.UIComponents, Shell = window.Shell, node = UI.node, $ = (id) => document.getElementById(id);
  let modes = [], mode = null;           // what the tool can do, and what is chosen
  let runs = [], shown = null;           // all there was, the newest first, and the one whose result is on the page
  const modeOf = (id) => modes.find((m) => m.id === id) || { label: id, icon: 'zap' };
  const kept = UI.keep('typed');         // what stands in the field is there again after a reload

  /* ---- In ---- */

  const tray = UI.attachments($('tray'), { send: (file, how) => Shell.upload(file, how) });
  let zone = null;

  function choose(id) {
    mode = modeOf(id);
    $('modes').replaceChildren(...modes.map((m) => node('button', { type: 'button', 'aria-pressed': String(m.id === id), on: { click: () => choose(m.id) } }, UI.icon(m.icon), node('span', { text: m.label }))));
    $('hint').textContent = mode.hint;
    $('text').placeholder = mode.placeholder;
    $('start').textContent = mode.button;
    $('choice-line').hidden = !mode.choices;
    if (mode.choices) { $('choice-label').textContent = mode.choices.label; $('choice').replaceChildren(...mode.choices.values.map((v) => node('option', { text: v }))); }
    if (zone) zone.destroy();
    zone = UI.dropZone($('form'), { accept: mode.accept, page: true, paste: $('text'), onFiles: tray.add });
  }
  $('example').addEventListener('click', () => { $('text').value = mode.example.trim(); $('text').focus(); typed(); });
  const typed = () => kept.set({ mode: mode.id, text: $('text').value });
  $('text').addEventListener('input', typed);
  $('text').addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('form').requestSubmit(); } });
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (tray.busy) { UI.toast('A file is still on its way'); return; }
    start({ mode: mode.id, text: $('text').value, choice: mode.choices ? $('choice').value : '', files: tray.items.filter((i) => i.result).map((i) => i.result) });
  });
  const start = (what) => Shell.attempt(async () => {
    const run = await Shell.api('/api/runs', { method: 'POST', body: what });
    take(run);
    Shell.go('work/' + run.id);
    if (Shell.phone.matches) $('out').scrollIntoView({ behavior: UI.still() ? 'auto' : 'smooth' });
  });

  /* ---- Out ---- */

  let wait = null;
  function draw() {
    const run = shown, out = $('out');
    if (run && run.state === 'running') {
      if (!wait) { out.replaceChildren(); wait = UI.wait(out, { state: 'working', size: 'block', after: 0, cancel: true, onCancel: () => Shell.attempt(() => Shell.api('/api/runs/' + shown.id + '/stop', { method: 'POST' })) }); }
      wait.set({ label: run.now || 'Starting', value: run.done || undefined });
      return;
    }
    if (wait) { wait.destroy(); wait = null; }
    if (!run) { out.replaceChildren(UI.empty({ icon: 'zap', title: 'The result comes here', text: 'It stays in the history, too.' })); return; }
    if (run.state !== 'done') {
      out.replaceChildren(UI.fault({ title: run.state === 'stopped' ? 'Stopped' : 'That did not work', text: run.state === 'stopped' ? 'Nothing was made.' : run.result, retry: () => start(run) }));
      return;
    }
    const text = node('div', { class: 'out__text' });
    out.replaceChildren(
      node('header', { class: 'ui-row' }, node('h2', { class: 'ui-heading', text: modeOf(run.mode).label }), node('span', { class: 'ui-small ui-text-secondary', text: run.took < 1 ? 'in under a second' : 'in ' + UI.duration(run.took * 1000) }), node('span', { class: 'ui-spacer' }),
        node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', 'aria-label': 'Copy', title: 'Copy', on: { click: async () => { if (await UI.copy(run.result)) UI.toast('Copied', { kind: 'success' }); } } }, UI.icon('copy'))),
      run.made.length ? node('div', { class: 'ui-row' }, ...run.made.map((f) => node('a', { class: 'ui-btn', href: '/api/files/' + f.id, download: f.name }, UI.icon('download'), f.name, node('span', { class: 'ui-text-secondary', text: UI.fileSize(f.size) })))) : '',
      text);
    UI.markdown(text, { thinking: 'text' }).set(run.result);
  }

  // The newest word on a run: from the list, from our own start, or told by the server while it works.
  function take(run) {
    const at = runs.findIndex((r) => r.id === run.id), before = at < 0 ? '' : runs[at].state;
    if (at < 0) { runs.push(run); runs.sort((a, b) => b.began - a.began); } else if (before !== 'running' && run.state === 'running') return;       // an older word that came late
    else runs[at] = run;
    if (shown && shown.id === run.id) { shown = run; draw(); }
    if (run.state !== before || at < 0) past();
    if (before === 'running' && run.state === 'done' && Shell.settings.say_when_done && document.querySelector('[data-screen="work"]').hidden) UI.toast(modeOf(run.mode).label + ': done', { kind: 'success', action: { label: 'Show', onClick: () => Shell.go('work/' + run.id) } });
    Shell.count('history', runs.filter((r) => r.state === 'running').length);
  }
  Shell.on('run', take);
  Shell.on('gone', (id) => { runs = runs.filter((r) => r.id !== id); past(); });

  /* ---- History ---- */

  const LIGHTS = { running: ['info', 'Running'], done: ['success', 'Done'], failed: ['danger', 'Failed'], stopped: ['', 'Stopped'] };
  function past() {
    if (!runs.length) { $('past').replaceChildren(UI.empty({ icon: 'history', title: 'Nothing done yet', text: 'Everything you do stands here afterwards, with its files.', action: { label: 'Begin', href: '#/work' } })); return; }
    $('past').replaceChildren(...runs.map((r) => node('div', { class: 'past__row', 'data-id': r.id },
      node('a', { class: 'ui-item', href: '#/work/' + r.id }, UI.icon(modeOf(r.mode).icon), node('span', { class: 'ui-item__body' },
        node('span', { class: 'ui-item__head' }, node('span', { class: 'ui-item__title', text: modeOf(r.mode).label + (r.choice ? ' → ' + r.choice : '') }), node('time', { class: 'ui-item__meta', datetime: new Date(r.began * 1000).toISOString(), 'data-ui-ago': '' })),
        node('span', { class: 'ui-item__preview', text: r.files.map((f) => f.name).concat(r.text.trim().split('\n')[0]).filter(Boolean).join(' · ') }))),
      node('span', { class: 'ui-badge' + (LIGHTS[r.state][0] ? ' ui-badge--' + LIGHTS[r.state][0] : ''), text: LIGHTS[r.state][1] }),
      node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', 'aria-label': 'More', 'aria-haspopup': 'menu', on: { click: (e) => UI.menu(actions(r), { at: e.currentTarget }) } }, UI.icon('ellipsis')))));
    UI.init($('past'));
  }
  const actions = (r) => [
    { label: 'Do it again', icon: 'refresh-cw', run: () => start(r) },
    { label: 'Change it', icon: 'pencil', run: () => { choose(r.mode); $('text').value = r.text; if (r.choice) $('choice').value = r.choice; tray.clear(); tray.have(r.files.map((f) => ({ name: f.name, size: f.size, type: f.type, result: f }))); typed(); Shell.go('work'); } },
    '-', { label: 'Delete', icon: 'trash', danger: true, run: () => Shell.attempt(async () => {
      const was = await Shell.api('/api/runs/' + r.id, { method: 'DELETE' });
      UI.toast('Deleted', { action: { label: 'Undo', onClick: () => Shell.attempt(() => Shell.api('/api/runs/' + r.id, { method: 'PUT', body: was })) } });
    }) }
  ];
  UI.contextMenu($('past'), (_e, el) => { const line = el.closest('[data-id]'), r = line && runs.find((x) => x.id === line.dataset.id); return r && actions(r); });

  /* ---- The screens ---- */

  async function first() {
    if (modes.length) return;
    modes = await Shell.api('/api/modes');
    runs = await Shell.api('/api/runs');
    $('start-with').replaceChildren(...modes.map((m) => node('option', { value: m.id, text: m.label })));
    $('start-with').value = Shell.settings.start_with;
    const was = kept.get();
    choose((was && was.text && was.mode) || Shell.settings.start_with);
    if (was) $('text').value = was.text;
    past();
    modes.forEach((m) => UI.commands.add({ id: 'mode-' + m.id, label: m.label, group: 'Do', icon: m.icon, run: () => { choose(m.id); Shell.go('work'); $('text').focus(); } }));
    Shell.find(async (word) => (word ? runs.filter((r) => (r.text + r.files.map((f) => f.name)).toLowerCase().includes(word.toLowerCase())).slice(0, 8).map((r) => ({ label: modeOf(r.mode).label, hint: r.text.trim().split('\n')[0].slice(0, 80), group: 'History', icon: modeOf(r.mode).icon, run: () => Shell.go('work/' + r.id) })) : []));
  }
  Shell.screen('work', { async open([id]) { await first(); shown = runs.find((r) => r.id === id) || null; draw(); }, async refresh() { runs = await Shell.api('/api/runs'); if (shown) shown = runs.find((r) => r.id === shown.id) || null; draw(); past(); } });
  Shell.screen('history', { open: first, async refresh() { runs = await Shell.api('/api/runs'); past(); } });
  Shell.screen('settings', { prepare: first });
})();
