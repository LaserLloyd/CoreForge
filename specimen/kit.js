/* kit.js: made-up content for kit.html. Each block is what an app would write. */
(function () {
  'use strict';
  const UI = window.UIComponents, $ = (id) => document.getElementById(id);
  const say = (text) => UI.toast(text);

  UI.frames($('frames'), {
    image: 'panels.svg', size: [900, 600], alt: 'A page with four panels', remember: 'kit-frames',
    frames: [{ key: 'one', polygon: [[20, 20], [420, 20], [420, 280], [20, 280]] }, { key: 'two', polygon: [[440, 20], [880, 20], [880, 200], [440, 280]] }, { key: 'three', polygon: [[20, 300], [300, 300], [300, 580], [20, 580]] }],
    suggestions: [[[320, 300], [880, 220], [880, 580], [320, 580]]]
  });

  // A made-up picture, drawn here in colours of the theme: a kite with a tail over hills.
  const kite = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 768 }), g = c.getContext('2d'), ink = (name) => window.UITheme.token(name);
    const fill = (name, points, strength = 1) => { g.globalAlpha = strength; g.fillStyle = ink(name); g.beginPath(); points.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); g.globalAlpha = 1; };
    const all = [[0, 0], [1024, 0], [1024, 768], [0, 768]];
    fill('--surface-0', all); fill('--chart-3', all, 0.22);
    fill('--chart-4', [[0, 620], [220, 540], [480, 610], [760, 520], [1024, 600], [1024, 768], [0, 768]], 0.5); fill('--chart-4', [[0, 700], [300, 640], [640, 700], [1024, 660], [1024, 768], [0, 768]], 0.6);
    fill('--chart-5', [[520, 120], [660, 260], [520, 440], [400, 260]]); fill('--text-primary', [[520, 120], [520, 440], [400, 260]], 0.18);
    g.strokeStyle = ink('--text-primary'); g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(520, 440); g.bezierCurveTo(470, 520, 590, 560, 520, 640); g.bezierCurveTo(480, 690, 560, 710, 540, 750); g.stroke();
    [[498, 510], [556, 575], [506, 668]].forEach(([x, y], n) => fill(n % 2 ? '--chart-7' : '--chart-6', [[x - 26, y - 12], [x, y], [x - 26, y + 12], [x + 26, y - 12], [x, y], [x + 26, y + 12]]));
    return c.toDataURL('image/png');
  })();
  const painted = UI.regions($('regions'), {
    image: kite, alt: 'A red kite with a long tail over green hills',
    regions: [{ key: 'tail', name: 'Tail' }, { key: 'sail', name: 'Sail' }],
    handles: [{ key: 'knot', name: 'Knot', at: [520, 440] }, { key: 'spar', name: 'Spar', from: [520, 140], to: [520, 390] }],
    onChange: async () => {
      const all = await painted.value();
      $('regions-out').textContent = all.regions.map((r) => r.name + ': ' + (r.mask ? UI.fileSize(Math.round(r.mask.length * 0.75)) : 'empty')).join(', ') + '. Knot at ' + all.handles[0].at.join(', ') + '.';
    }
  });

  const words = (item) => UI.node('p', { text: item.data.text });
  UI.board($('board'), {
    types: {
      note: { label: 'Note', icon: 'file-text', width: 220, height: 130, data: () => ({ text: 'Something to remember' }), render: words },
      task: { label: 'Task', icon: 'list', width: 220, height: 96, data: () => ({ text: 'Something to do' }), render: words }
    },
    items: [
      { id: 'n1', type: 'note', x: 16, y: 16, w: 240, h: 136, title: 'Shed', data: { text: 'Paint the door before the rain.' } },
      { id: 't1', type: 'task', x: 280, y: 16, w: 220, h: 96, title: 'Timber', data: { text: 'Order six boards.' } },
      { id: 'n2', type: 'note', x: 280, y: 136, w: 300, h: 130, title: 'Roof', data: { text: 'Ask for two prices.' } }
    ]
  });

  UI.picker($('picker'), {
    label: 'Characters', name: 'kit', value: 'mara', order: true, search: true, add: () => say('A new one'), addTile: 'end', addLabel: 'New', addGroup: 'Guests', groups: ['Cast', 'Guests'],
    items: [{ id: 'mara', group: 'Cast', name: 'Mara Lind', status: 'live', statusText: 'talking' }, { id: 'odo', group: 'Cast', name: 'Odo', emoji: '\u{1F98A}', badge: 2 }, { id: 'ines', group: 'Cast', name: 'Ines Park', status: 'idle', statusText: 'away' }, { id: 'tam', group: 'Cast', name: 'Tam', status: 'warning', statusText: 'needs a voice' }, { id: 'kei', group: 'Cast', name: 'Kei Mori' }],
    menu: (item) => [{ label: 'Edit', icon: 'pencil', run: () => say('Edit ' + item.name) }, '-', { label: 'Remove', icon: 'trash', danger: true, run: () => say('Remove ' + item.name) }]
  });

  // A made-up server: it answers after a moment, and not at all for "error".
  const people = ['Ada Brandt', 'Ben Okafor', 'Chiyo Mori', 'Dora Lund', 'Emil Novak', 'Farah Aziz', 'Goran Ilic', 'Hana Sato'];
  UI.select($('person'), { clear: true, placeholder: 'Find a person', source: async (query) => {
    await new Promise((done) => window.setTimeout(done, 500));
    if (query === 'error') throw new Error('The made-up server is away');
    return people.filter((p) => p.toLowerCase().includes(query.toLowerCase())).map((p) => ({ value: p, label: p, hint: p.split(' ')[0].toLowerCase() + '@example.org', picture: () => UI.picker.face({ name: p }, 'ui-picker__small') }));
  } });
  $('select-form').addEventListener('submit', (e) => { e.preventDefault(); say([...new FormData(e.target)].map((x) => x.join(': ')).join(', ')); });

  $('dates-form').addEventListener('submit', (e) => { e.preventDefault(); say([...new FormData(e.target)].map((x) => x.join(': ')).join(', ')); });
  // A calendar in the page, with days the app marks.
  UI.calendar($('calendar'), { weeks: true, mark: (day) => (/-(05|12)$/.test(day) ? { tone: 'warning', label: 'Bins go out' } : null), onPick: (day) => say(day) });

  let hidden = false, order = 'name';
  document.addEventListener('ui-menu', (e) => $('menu').classList.toggle('kit-open', e.detail.open));
  $('menu').addEventListener('click', () => UI.menu([
    { label: 'Rename', icon: 'pencil', keys: 'f2', run: () => say('Rename') },
    { label: 'Move to', icon: 'folder', items: ['Work', 'Home', 'Archive'].map((label) => ({ label, run: () => say('Moved to ' + label) })) },
    { label: 'Show hidden', checked: hidden, stay: true, run: (on) => { hidden = on; } },
    '-', { heading: 'Sort by' },
    ...[['name', 'Name'], ['date', 'Date changed']].map(([id, label]) => ({ label, radio: true, checked: order === id, stay: true, run: () => { order = id; } })),
    { label: 'Shared with', tail: UI.node('span', { class: 'ui-badge ui-badge--info', text: 'new' }), run: () => say('Shared with') },
    '-', { label: 'Delete', icon: 'trash', danger: true, run: () => say('Deleted') }
  ], { at: $('menu'), side: 'end', sheet: 'phone' }));
  $('pick').addEventListener('click', async () => {
    const model = await UI.pick({ label: 'Model', items: [{ id: 's9', label: 'Small 9', hint: '5.1 GB', group: 'On this computer' }, { id: 'l2', label: 'Large 2', hint: '41 GB', group: 'On this computer' }, { id: 'c1', label: 'Cloud 1', group: 'Elsewhere' }] });
    if (model) say(model.label);
  });
  UI.commands.standard();
  // Words as functions are asked when the palette is drawn, so they follow the language.

  UI.commands.add({ id: 'theme', label: 'Next theme', group: 'View', keys: 'g t', run: () => { const all = window.UITheme.list().map((t) => t.slug); window.UITheme.set(all[(all.indexOf(window.UITheme.current()) + 1) % all.length]); } });
  UI.commands.add({ id: 'lock', label: () => 'Lock', hint: () => new Intl.DateTimeFormat(UI.locale(), { weekday: 'long' }).format(new Date()), group: 'App', icon: 'lock', keys: 'g l', run: cover });
  $('palette').addEventListener('click', () => UI.commands.open());
  $('keys').addEventListener('click', () => UI.commands.help());
  $('dialog').addEventListener('click', () => $('sized').showModal());

  const makers = ['Oak & Ash', 'Northlight', 'Harbour', 'Mill Lane'], states = [{ value: 'new', label: 'New' }, { value: 'busy', label: 'Running' }, { value: 'done', label: 'Done' }, { value: 'bad', label: 'Failed' }];
  const run = (i) => ({ id: i, name: 'Run ' + (i + 1), maker: makers[i * 7 % 4], score: Math.round((Math.sin(i * 12.9898) + 1) * 500) / 10, cost: i % 5 ? (i * 37 % 900) / 100 : null, day: new Date(Date.UTC(2026, 11, 30 - i % 200)).toISOString().slice(0, 10), state: states[i * 5 % 4].value, on: i % 3 === 0 });
  const tones = { new: 'info', busy: 'live', done: 'success', bad: 'danger' };
  const columns = [{ key: 'name', label: 'Run', always: true, edit: true }, { key: 'maker', label: 'Maker', filter: 'choice' }, { key: 'score', label: 'Score', type: 'number', first: 'desc', format: { minimumFractionDigits: 1 }, total: 'mean', edit: { min: 0, max: 100 } },
    { key: 'cost', label: 'Cost', type: 'number', format: { style: 'currency', currency: 'USD' }, total: 'sum' }, { key: 'day', label: 'Day', type: 'date', edit: true },
    { key: 'state', label: 'State', type: 'choice', choices: states, edit: true, show: (row, v) => UI.node('span', { class: 'ui-badge ui-badge--' + tones[v], text: states.find((s) => s.value === v).label }) }, { key: 'on', label: 'On the board', type: 'switch', edit: true }];
  UI.table($('table'), {
    name: 'kit-runs', height: 440, phone: 'cards', sticky: 'both', columns, rows: Array.from({ length: 24 }, (_, i) => run(i)), select: true,
    actions: [{ label: 'Compare', icon: 'chart-column', run: (rows) => say(rows.map((r) => r.name).join(', ')) }, { label: 'Delete', icon: 'trash', danger: true, run: (rows, table) => { table.rows = table.rows.filter((r) => !rows.includes(r)); } }],
    expand: (row) => 'Everything there is to say about ' + row.name + '.',
    onEdit: async (row, key, value) => { await new Promise((done) => window.setTimeout(done, 300)); return key === 'name' && !value ? 'A run needs a name.' : true; }
  });
  // A made-up server with fifty thousand rows.
  UI.table($('far'), {
    height: 360, columns: columns.map((c) => Object.assign({}, c, { edit: false, total: undefined })), onOpen: (row) => say(row.name),
    source: async ({ offset, limit, sort, search }) => {
      await new Promise((done) => window.setTimeout(done, 200));
      let all = Array.from({ length: 50000 }, (_, i) => i);
      if (search) all = all.filter((i) => ('run ' + (i + 1) + ' ' + makers[i * 7 % 4]).toLowerCase().includes(search.toLowerCase()));
      if (sort[0]) { const k = sort[0].key, way = sort[0].way === 'asc' ? 1 : -1, v = all.map((i) => [i, run(i)[k]]); all = v.sort((a, b) => (a[1] > b[1] ? 1 : a[1] < b[1] ? -1 : 0) * way).map((x) => x[0]); }
      return { rows: all.slice(offset, offset + limit).map(run), total: all.length };
    }
  });

  const tray = UI.attachments($('tray'), {});
  UI.dropZone($('drop'), { maxSize: 20e6, paste: true, onFiles: tray.add, hint: 'Nothing leaves this page',
    targets: ({ types }) => [{ id: 'attach', label: 'Attach' }, types.every((x) => /^image\//.test(x)) && { id: 'read', label: 'Read text from it', detail: 'Pictures only' }] });

  const jobs = UI.jobs($('jobs'), { onCancel: (id) => jobs.set(id, { state: 'cancelled' }), onRetry: (id) => jobs.set(id, { state: 'running', value: 0 }) });
  jobs.set('one', { label: 'Large 2', value: 0.42, detail: '17 of 41 GB' });
  jobs.set('two', { label: 'Small 10', state: 'failed', detail: 'The disk is full' });
  const log = UI.logView($('log'), { max: 2000 });
  log.add(['Started', 'Loaded Small 9 in 2.1 s', 'Warning: the disk is nearly full', 'Error: could not save the picture', 'Tried again: saved']);
  const link = UI.connection({ after: 0, connect: () => new Promise((ok) => window.setTimeout(() => ok(true), 2500)) });
  $('lose').addEventListener('click', link.lost);

  UI.wait.states.forEach((state, i) => UI.wait($('waits'), { state, after: 0, value: state === 'loading' ? .62 : null, position: 3 }).level(.3 + (i % 3) * .3));
  const cast = [UI.stage.rigs.person, UI.stage.rigs.frog].map((avatar, i) => UI.stage($('cast'), { avatar, seed: i + 5 }));
  /* A made-up voice, so the page needs no sound: syllables, and a breath now and then. */
  let talking = 0; const voice = () => { const s = performance.now() / 1000; return performance.now() < talking && Math.sin(s * 2.1) > -.75 ? .25 + .3 * Math.abs(Math.sin(s * 14)) + .2 * Math.sin(s * 5.3) : 0; };
  cast.forEach((c) => c.audio(voice));
  [['Talk', () => { talking = performance.now() + 7000; cast.forEach((c) => c.state('auto')); }], ...['listening', 'thinking', 'working', 'error', 'idle'].map((s) => [s[0].toUpperCase() + s.slice(1), () => cast.forEach((c) => c.state(s))]),
    ...['happy', 'sad', 'surprised', 'neutral'].map((m) => [m[0].toUpperCase() + m.slice(1), () => cast.forEach((c) => c.mood(m))]), ['Fall asleep', () => cast.forEach((c) => { c.state('auto'); c.idle('asleep'); })]]
    .forEach(([label, run]) => $('cues').append(UI.node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click: run } }, label)));
  UI.maker($('maker'), { app: 'your app', onAccept: () => say('Your app gets the character here') });
  const chat = UI.chat($('chat'), {
    onRegenerate: (r) => answer(r.again()), onEdit: (q) => { chat.cut(q); answer(chat.add()); }, onAllow: (r, id, yes) => r.step({ id, state: yes ? 'done' : 'denied' })
  });
  const lines = 'The shelf needs **three** boards:\n\n| Board | Length |\n|---|---:|\n| Top | 80 cm |\n| Sides | 2 x 120 cm |\n\nTo work out the weight:\n\n```python\nweight = 0.8 * 0.3 * 0.018 * 700\nprint(round(weight, 1), "kg")\n```\n\n1. Cut the sides first.\n2. Drill, then sand.';
  function answer(r, at = 0) { if (!at) { r.wait('thinking'); window.setTimeout(() => answer(r, 1), 1600); return; } r.append(lines.slice(at - 1, at + 5)); if (at + 5 < lines.length) window.setTimeout(() => answer(r, at + 6), 40); else r.done({ model: 'Small 9', tokens: 96, seconds: 4.2, context: [1900, 8192] }); }
  chat.add({ role: 'user', text: 'What do I need for a shelf?' });
  chat.add({ versions: ['Three boards and eight screws.', { text: lines, thought: 'A shelf with two sides and a top.', thoughtFor: 3.4, steps: [{ id: 'a', label: 'Read shelf.txt', detail: 'width 80\nheight 120', state: 'done' }], sources: [{ title: 'Wood weights', url: 'https://example.com/wood' }] }], meta: null }).done({ model: 'Small 9', tokens: 96, seconds: 4.2, context: [1900, 8192] });
  $('ask').addEventListener('click', () => { chat.add({ role: 'user', text: 'And the tools?' }); const r = chat.add(); r.step({ id: 'b', label: 'Look in the workshop list', detail: { list: 'workshop' }, state: 'ask' }); answer(r); });

  UI.steps($('setup'), { jump: true, onFinish: () => say('Finished') });

  const verify = async (pin) => pin === '1234';
  function mount() { UI.lock({ mount: $('lock'), length: 4, title: 'My app', icon: 'lock', verify, onUnlock: () => { say('Unlocked'); mount(); } }); $('lock').querySelector('input').blur(); }
  // Faces to choose from; two PINs of different length, and one person without.
  function cover() { UI.lock({ length: 4, title: 'My app', verify: async (pin, who) => ({ mia: '1234', noah: '123456', guest: '' })[who.user] === pin, cancel: true, people: [{ id: 'mia', name: 'Mia' }, { id: 'noah', name: 'Noah', length: 6 }, { id: 'guest', name: 'Guest', icon: 'user', free: true }] }); }
  $('cover').addEventListener('click', cover);
  mount();
})();
