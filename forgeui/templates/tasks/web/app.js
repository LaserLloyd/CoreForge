/* What the screens of this app do. The parts are in web/ui-theme/ (a page on each in web/ui-theme/parts/), the frame is
   base/web/shell.js. In this file: the board and how it is saved, one task, the list, the calendar. */
(function () {
  'use strict';
  const UI = window.UIComponents, Shell = window.Shell, node = UI.node, $ = (id) => document.getElementById(id);
  let tags = [], people = [];
  let lanes = [], rev = 0;               // what the server has: the lanes with their tasks, and its number
  let board = null;                      // the part that shows them

  const today = () => new Date().toLocaleDateString('sv');       // 2026-01-31, here
  const last = () => lanes[lanes.length - 1].id;
  const all = () => lanes.flatMap((l) => l.cards.map((t) => Object.assign({ lane: l.id }, t)));
  const short = (day) => new Date(day + 'T12:00').toLocaleDateString(document.documentElement.lang, { day: 'numeric', month: 'short' });
  const late = (t, lane) => t.due && lane !== last() && t.due <= today();

  /* ---- The board ---- */

  // A task as the part `lanes` draws it: tags as labels, the day and the steps as small signs at the foot.
  const dress = (t, lane) => Object.assign({}, t, {
    labels: t.tags.map((id) => tags.find((x) => x.id === id)).filter(Boolean).map((x) => ({ text: x.label, colour: x.colour })),
    people: t.who,
    meta: [
      t.due && { icon: 'clock', text: short(t.due), label: 'Due ' + short(t.due), kind: late(t, lane) ? (t.due < today() ? 'danger' : 'warning') : undefined },
      t.steps.length && { icon: 'list-checks', text: t.steps.filter((s) => s.done).length + '/' + t.steps.length, label: 'Steps done' }
    ].filter(Boolean)
  });
  // ... and back again, without what was only for the eye. A card made on the board has nothing but a title yet.
  const plain = ({ id, title, text = '', tags: t = [], who = [], due = '', steps = [], done = '' }) => ({ id, title, text, tags: t, who, due, steps, done });

  function drawBoard() {
    const dressed = lanes.map((l) => Object.assign({}, l, { cards: l.cards.map((t) => dress(t, l.id)) }));
    if (board) { board.lanes = dressed; marks(); return; }
    board = UI.lanes($('lanes'), {
      name: 'tasks', label: 'Tasks', lanes: dressed,
      onOpen: (card) => openTask(card.id),
      onChange: (next, change) => {
        if (change.kind === 'move' && change.card.due && (change.from === last()) !== (change.to === last()) && change.card.due <= today()) {
          board.update(change.id, dress(plain(change.card), change.to), { step: false });      // late only until it is done; the update comes here again, and is saved then
        } else save(board.lanes);
      },
      laneMenu: (lane) => (lane.id === last() ? [{ label: 'Clear this lane', icon: 'trash', danger: true, disabled: !lane.cards.length, run: clear }] : [])
    });
  }
  const marks = () => { $('undo').disabled = !board.canUndo; $('redo').disabled = !board.canRedo; };
  $('undo').addEventListener('click', () => board.undo());
  $('redo').addEventListener('click', () => board.redo());
  $('new-task').addEventListener('click', () => begin());
  function begin() { Shell.go('board'); board.show(lanes[0].id); board.write(lanes[0].id); }

  async function clear() {
    const was = lanes.find((l) => l.id === last()).cards;
    set(lanes.map((l) => (l.id === last() ? Object.assign({}, l, { cards: [] }) : l)));
    UI.toast(was.length + ' done and gone', { action: { label: 'Undo', onClick: () => set(lanes.map((l) => (l.id === last() ? Object.assign({}, l, { cards: was.concat(l.cards) }) : l))) } });
  }

  /* ---- Saving: one after the other, each with the number of the board it was made on ---- */

  let turn = Promise.resolve();
  function save(next) {
    lanes = next.map((l) => Object.assign({}, l, { cards: l.cards.map(plain) }));
    marks(); others();
    const sent = Object.fromEntries(lanes.map((l) => [l.id, l.cards]));
    turn = turn.then(async () => {
      if (await Shell.attempt(async () => { rev = (await Shell.api('/api/board', { method: 'PUT', body: { rev, lanes: sent } })).rev; })) return;
      await Shell.attempt(load);             // not saved: what the server has is what counts
    });
  }
  const set = (next) => { lanes = next; drawBoard(); save(next); };       // for a change that was not made on the board
  async function load() { const now = await Shell.api('/api/board'); lanes = now.lanes; rev = now.rev; drawBoard(); others(); }
  // Another page saved. Our own word comes back, too, and has our number by then.
  Shell.on('board', (now) => { turn = turn.then(() => { if (board && now.rev > rev) return Shell.attempt(load); }); });

  function others() {                        // what else shows tasks
    if (table) table.rows = all();
    if (month) { month.update(); coming(); }
    Shell.count('board', all().filter((t) => late(t, t.lane)).length);
  }

  /* ---- One task ---- */

  let open = null;                           // its id
  const form = $('task-form');
  const find = (id) => all().find((t) => t.id === id);
  function change(what) {
    const t = Object.assign(find(open), what), lane = what.lane || t.lane;
    if (what.lane) set(lanes.map((l) => Object.assign({}, l, { cards: l.cards.filter((x) => x.id !== t.id).concat(l.id === lane ? [plain(t)] : []) })));
    else board.update(t.id, dress(plain(t), lane));      // tells onChange, which saves
  }
  function openTask(id) {
    const t = find(id);
    if (!t) return;
    open = id;
    form.elements.lane.replaceChildren(...lanes.map((l) => node('option', { value: l.id, text: l.title })));
    form.elements.lane.value = t.lane;
    ['title', 'text', 'due'].forEach((k) => { form.elements[k].value = t[k]; });
    drawTask();
    if (!$('task').open) $('task').showModal();
    UI.autosize(form.elements.text);
  }
  function drawTask() {
    const t = find(open), flip = (list, x) => (list.includes(x) ? list.filter((y) => y !== x) : list.concat(x));
    const chips = (host, key, list) => $(host).replaceChildren(...list.map(([id, label]) => node('button', { class: 'ui-chip', type: 'button', 'aria-pressed': String(t[key].includes(id)), text: label, on: { click: () => { change({ [key]: flip(find(open)[key], id) }); drawTask(); } } })));
    chips('task-who', 'who', people.map((p) => [p, p]));
    chips('task-tags', 'tags', tags.map((x) => [x.id, x.label]));
    const steps = (next) => { change({ steps: next }); drawTask(); };
    $('task-steps').replaceChildren(...t.steps.map((s, i) => node('li', {}, (() => { const box = node('input', { class: 'ui-checkbox', type: 'checkbox', id: 'step-' + i, on: { change: () => steps(t.steps.map((x, n) => (n === i ? Object.assign({}, x, { done: !x.done }) : x))) } }); box.checked = s.done; return box; })(),
      node('label', { for: 'step-' + i, text: s.text }), node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', type: 'button', 'aria-label': 'Remove ' + s.text, on: { click: () => steps(t.steps.filter((_x, n) => n !== i)) } }, UI.icon('x')))));
  }
  form.addEventListener('change', (e) => {
    const k = e.target.name;
    if (k === 'title' && !e.target.value.trim()) { e.target.value = find(open).title; return; }
    if (['title', 'text', 'due', 'lane'].includes(k)) change({ [k]: e.target.value });
  });
  $('task-step').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    const text = e.target.value.trim();
    if (text) { change({ steps: find(open).steps.concat({ text, done: false }) }); e.target.value = ''; drawTask(); }
  });
  form.elements.title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
  $('task-more').addEventListener('click', () => UI.menu([
    { label: 'Copy a link', icon: 'link', run: async () => { if (await UI.copy(window.location.href.split('#')[0] + '#/board/' + open)) UI.toast('Link copied', { kind: 'success' }); } },
    '-', { label: 'Delete', icon: 'trash', danger: true, run: () => { $('task').close(); board.remove(open); } }
  ], { at: $('task-more') }));

  /* ---- The list ---- */

  let table = null;
  function drawList() {
    if (table) { table.rows = all(); return; }
    table = UI.table($('list'), {
      name: 'tasks', rows: all(), phone: 'cards', sort: { key: 'due', way: 'asc' },
      columns: [
        { key: 'title', label: 'Task', always: true },
        { key: 'lane', label: 'Lane', type: 'choice', choices: lanes.map((l) => ({ value: l.id, label: l.title })) },
        { key: 'due', label: 'Due', type: 'date', show: (t) => (t.due ? node('span', { class: late(t, t.lane) ? 'late' : null, text: short(t.due) }) : '') },
        { key: 'tags', label: 'Tags', value: (t) => t.tags.map((id) => (tags.find((x) => x.id === id) || {}).label).filter(Boolean).join(', ') },
        { key: 'who', label: 'Who', value: (t) => t.who.join(', ') },
        { key: 'done', label: 'Done on', type: 'date', hidden: true }
      ],
      onOpen: (t) => openTask(t.id),
      empty: { icon: 'list', title: 'No tasks yet', action: { label: 'New task', onClick: begin } }
    });
  }

  /* ---- The calendar ---- */

  let month = null, day = '';
  const due = (test) => all().filter((t) => t.due && t.lane !== last() && test(t.due)).sort((a, b) => (a.due < b.due ? -1 : 1));
  function drawCalendar() {
    if (month) { month.update(); coming(); return; }
    month = UI.calendar($('month'), { value: today(), mark: (d) => { const n = due((x) => x === d).length; return n ? { label: n + ' due', tone: d < today() ? 'danger' : d === today() ? 'warning' : 'info' } : null; }, onPick: (d) => { day = d; coming(); } });
    coming();
  }
  function coming() {
    const groups = day && day !== today() ? [[short(day), due((d) => d === day)]] : [['Late', due((d) => d < today())], ['Today', due((d) => d === today())], ['Later', due((d) => d > today())]];
    $('coming').replaceChildren(...groups.filter(([, list], i) => list.length || groups.length === 1 || i === 1).flatMap(([title, list]) => [node('h2', { class: 'ui-heading', text: title }),
      ...(list.length ? list.map((t) => node('button', { class: 'ui-item', type: 'button', on: { click: () => openTask(t.id) } }, node('span', { class: 'ui-item__body' }, node('span', { class: 'ui-item__head' }, node('span', { class: 'ui-item__title', text: t.title }), node('span', { class: 'ui-item__meta', text: short(t.due) })), node('span', { class: 'ui-item__preview', text: [lanes.find((l) => l.id === t.lane).title, t.who.join(', ')].filter(Boolean).join(' · ') })))) : [node('p', { class: 'ui-text-secondary', text: 'Nothing is due.' })])]));
  }

  /* ---- The screens ---- */

  let begun = null;
  const first = () => (begun = begun || (async () => {
    ({ tags, people } = await Shell.api('/api/start'));
    await load();
    UI.commands.add({ id: 'new-task', label: 'New task', group: 'Tasks', icon: 'plus', keys: 'n', run: begin });
    Shell.find(async (word) => (word ? all().filter((t) => (t.title + ' ' + t.text).toLowerCase().includes(word.toLowerCase())).map((t) => ({ label: t.title, hint: lanes.find((l) => l.id === t.lane).title, group: 'Tasks', icon: 'list-checks', run: () => openTask(t.id) })) : []));
    const now = due((d) => d <= today()).length;
    if (now && Shell.settings.say_due) UI.toast(now === 1 ? 'One task is due' : now + ' tasks are due', { kind: 'warning', timeout: 8000, action: { label: 'Show', onClick: () => Shell.go('calendar') } });
  })());
  Shell.screen('board', { async open([id]) { await first(); if (id) { history.replaceState(history.state, '', '#/board'); openTask(id); } }, refresh: load });
  Shell.screen('list', { async open() { await first(); drawList(); }, refresh: load });
  Shell.screen('calendar', { async open() { await first(); drawCalendar(); }, refresh: load });
})();
