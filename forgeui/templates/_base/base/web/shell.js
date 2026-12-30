/* The shared frame, page side: menu, lock, live line, settings, commands, offline. It works as it is; the screens of
   this app are in web/screens.html and web/app.js.

     Shell.screen('notes', {                    // <section data-screen="notes"> in screens.html
       open(args) {},                           // it is shown; '#/notes/12' gives ['12']
       refresh() {},                            // the connection is back: ask again
       leave() {}
     });
     Shell.screen('settings', { async prepare() {} });      // before its fields are filled: put the choices into a <select>
     Shell.go('notes/12');                      // the same as a link to '#/notes/12'
     await Shell.api('/api/notes', { method: 'POST', body: { text } });      // JSON in and out; an error has words
     await Shell.stream('/api/answer', { text }, (piece) => {}, { signal }); // a route that yields
     await Shell.upload(file, { signal, progress });                         // { id, name, size, type, url }
     Shell.on('notes', (data) => {});           // app.tell("notes", data) in app.py
     Shell.load(host, () => Shell.api('/api/notes'), draw, { title: 'No notes yet' });    // waits, says what failed, or that there is nothing
     Shell.attempt(() => save());               // what goes wrong becomes a message; gives back true when it went well
     Shell.find(async (word) => [{ label, icon, group, run }]);              // more for the search of Ctrl+K
     Shell.title('A note'); Shell.count('notes', 3); Shell.settings.town;     // the header; a number in the menu; the settings */
(function () {
  'use strict';
  const UI = window.UIComponents, node = UI.node, $ = (id) => document.getElementById(id);
  const config = JSON.parse($('shell-config').textContent), nav = config.nav;
  const icon = (name) => UI.icon(name);
  const phone = window.matchMedia('(max-width: 760px)');

  /* ---- The server ---- */

  async function fault(answer) {
    const said = await answer.json().catch(() => ({}));
    if (answer.status === 401) window.location.reload();        // locked meanwhile: the page starts again, with nothing on it
    return Object.assign(new Error(said.error || 'The app answered ' + answer.status), { status: answer.status });
  }
  async function api(path, { method = 'GET', body, signal } = {}) {
    const more = method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) };
    const answer = await fetch(path, Object.assign({ method, signal }, more)).catch((e) => { if (e.name !== 'AbortError' && !$('app').hidden) link.lost(); throw Object.assign(e, { away: true }); });
    if (!answer.ok) throw await fault(answer);
    return answer.json();
  }
  async function stream(path, body, onPiece, { signal } = {}) {
    const answer = await fetch(path, { method: 'POST', signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!answer.ok) throw await fault(answer);
    const reader = answer.body.pipeThrough(new TextDecoderStream()).getReader();
    for (let rest = ''; ;) {
      const { value, done } = await reader.read();
      if (done) return;
      const pieces = (rest + value).split('\n\n');
      rest = pieces.pop();
      for (const piece of pieces) if (piece.includes('data: ')) onPiece(JSON.parse(piece.slice(piece.indexOf('data: ') + 6)));
    }
  }
  const upload = (file, { signal, progress } = {}) => new Promise((done, failed) => {
    const send = new XMLHttpRequest();                          // fetch does not say how much has gone
    send.open('POST', '/api/files?name=' + encodeURIComponent(file.name));
    send.setRequestHeader('Content-Type', 'application/octet-stream');
    send.upload.onprogress = (e) => { if (progress && e.lengthComputable) progress(e.loaded / e.total); };
    send.onload = () => { const said = JSON.parse(send.responseText); if (send.status === 200) done(Object.assign(said, { url: '/api/files/' + said.id })); else failed(new Error(said.error)); };
    send.onerror = () => failed(new Error('The app does not answer.'));
    if (signal) signal.addEventListener('abort', () => { send.abort(); failed(new DOMException('', 'AbortError')); });
    send.send(file);
  });
  async function attempt(work) {
    try { await work(); return true; } catch (e) {
      if (e.name === 'AbortError') return false;
      if (!e.status && !e.away) console.error(e);             // a mistake in a script: the browser's console says where
      UI.toast(e.away ? 'That did not reach the app. Try again.' : e.message, { kind: 'danger' });
      return false;
    }
  }
  async function load(host, get, draw, nothing) {
    const data = await UI.waiting(host, get, { state: 'loading' });
    if (nothing && Array.isArray(data) && !data.length) host.replaceChildren(UI.empty(nothing)); else if (draw) draw(data);
    return data;
  }

  /* ---- The live line: one stream for the whole page. It rests while nobody looks at the page. ---- */

  const heard = new Map();
  let line = null, met = false, resting = 0;
  const link = UI.connection({ connect: async () => { const now = await fetch('/api/session').then((a) => a.json()); if (!now.open) window.location.reload(); return listen(); } });

  function on(kind, fn) {
    if (!heard.has(kind)) { heard.set(kind, []); if (line) hear(kind); }
    heard.get(kind).push(fn);
  }
  const hear = (kind) => line.addEventListener(kind, (e) => { const data = JSON.parse(e.data); heard.get(kind).forEach((fn) => fn(data)); });
  function listen() {
    hang();
    return new Promise((done) => {
      line = new EventSource('/api/live');
      line.addEventListener('hello', () => {
        link.up(); done(true);
        if (met) { fresh.check(); if (at && at.screen.refresh) at.screen.refresh(); }      // it may have changed while we were away
        met = true;
      });
      line.onerror = () => { hang(); link.lost(); done(false); };
      heard.forEach((_fns, kind) => hear(kind));
    });
  }
  function hang() { if (line) line.close(); line = null; }
  document.addEventListener('visibilitychange', () => {
    clearTimeout(resting);
    if ($('app').hidden) return;
    if (document.hidden) resting = setTimeout(hang, 30000); else if (!line) listen();
  });

  /* ---- The lock: the server decides, this page only asks ---- */

  let session = {}, idle = null;
  // A lock the server has not heard of is told to it before anything opens again, also after a reload.
  const owed = (set) => { const key = config.slug + '.lock-owed'; if (set === undefined) return !!localStorage.getItem(key); if (set) localStorage.setItem(key, '1'); else localStorage.removeItem(key); return set; };
  const leave = () => api('/api/lock', { method: 'POST', signal: AbortSignal.timeout(5000) }).then(() => owed(false));

  async function lock() {
    owed(true);
    UI.layers.closeAll(); $('app').hidden = true;
    await leave().catch(() => {});
    window.location.reload();
  }
  async function begin() {
    if (owed()) await leave().catch((e) => { if (e.status !== 401) throw e; owed(false); });
    session = await api('/api/session');
    if (session.open) await start();
    else UI.lock({ title: config.name, icon: 'lock', length: session.length, remember: true, verify: UI.lock.server('/api/unlock'), onUnlock: () => window.location.reload() });
    return true;
  }
  async function start() {
    Object.assign(settings, await api('/api/settings'));
    const { prepare } = screens.get('settings');
    if (prepare) await attempt(prepare);
    furnish();
    $('app').hidden = false;
    route(); listen();
    if (session.pin && config.lock_minutes) idle = UI.autoLock({ name: config.slug, minutes: config.lock_minutes, onLock: lock });
  }

  /* ---- The menu, and which screen is shown: the address says it ---- */

  const screens = new Map();
  let at = null;
  // <button data-icon="plus">New</button> in screens.html: the icon stands before the words.
  document.querySelectorAll('[data-icon]').forEach((el) => el.prepend(icon(el.dataset.icon)));
  document.querySelectorAll('[data-screen]').forEach((el) => {
    el.hidden = true;
    screens.set(el.dataset.screen, { el, actions: el.querySelector(':scope > [data-actions]'), panes: el.hasAttribute('data-panes') });
  });
  const screen = (id, does) => Object.assign(screens.get(id), does);
  const go = (where) => { window.location.hash = '#/' + where; };
  const labelOf = (id) => (nav.find((n) => n.id === id) || { label: config.name }).label;
  function title(text) { $('shell-title').textContent = text; document.title = !text || text === config.name ? config.name : text + ' · ' + config.name; }

  function route() {
    const [id, ...args] = window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    const next = screens.has(id) ? id : nav[0].id, before = at, deep = args.length > 0 && screens.get(next).panes;
    const show = () => {
      const to = screens.get(next);
      if (!before || before.id !== next) {
        if (before) { before.screen.el.hidden = true; if (before.screen.leave) before.screen.leave(); }
        to.el.hidden = false;
        $('shell-actions').replaceChildren(...(to.actions ? [to.actions] : []));
        document.querySelectorAll('#shell-rail [data-to], #shell-tabs [data-to]').forEach((a) => { if (a.dataset.to === next) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      }
      at = { id: next, args, screen: to, deep };
      $('app').toggleAttribute('data-deep', deep);              // on a phone: the second pane, with Back in the header
      $('shell-back').href = '#/' + next;
      title(labelOf(next));
      if (to.open) attempt(() => to.open(args));
    };
    if (!before || (before.id === next && (!phone.matches || before.deep === deep))) show();
    else UI.transition(show, { type: before.id !== next ? 'fade' : deep ? 'forward' : 'back' });
  }

  function count(id, n) {
    document.querySelectorAll('[data-to="' + id + '"]').forEach((a) => {
      const old = a.querySelector('.ui-count');
      if (old) old.remove();
      if (n) a.append(node('span', { class: 'ui-count ui-count--accent', text: String(n) }));
    });
  }

  function menu() {
    const item = (n, kind) => node('a', { class: kind + '__item', href: '#/' + n.id, 'data-to': n.id, title: kind === 'ui-nav' ? n.label : null }, icon(n.icon), node('span', { class: kind + '__label-text ' + (kind === 'ui-tabbar' ? 'ui-tabbar__label' : ''), text: n.label }));
    const press = (label, name, id, run) => node('button', { class: 'ui-nav__item', type: 'button', title: label, id, on: { click: run } }, icon(name), node('span', { class: 'ui-nav__label-text', text: label }));
    $('shell-rail').append(
      node('a', { class: 'ui-brand shell-brand', href: '#/' + nav[0].id }, node('img', { src: '/icon.svg', alt: '' }), node('span', { text: config.name })),
      ...nav.map((n) => item(n, 'ui-nav')), node('span', { class: 'ui-spacer' }),
      press('Search', 'search', 'shell-find', () => UI.commands.run('ui-palette')),
      press('Light or dark', 'sun', 'shell-daynight', dayNight),
      session.pin ? press('Lock', 'lock', 'shell-lock', lock) : ''
    );
    $('shell-find').append(node('span', { class: 'ui-spacer' }), node('span', { class: 'ui-kbd', text: UI.commands.show('mod+k') }));
    $('shell-tabs').append(...nav.map((n) => item(n, 'ui-tabbar')));
    $('shell-back').append(icon('arrow-left'));
    $('shell-find-here').addEventListener('click', () => UI.commands.run('ui-palette'));
  }

  /* ---- Settings: this app's own panes from screens.html, then the ones every app has ---- */

  const settings = {};
  const row = (label, help, ...controls) => node('div', { class: 'ui-setting' }, node('div', { class: 'ui-setting__text' }, node('div', { class: 'ui-setting__label', text: label }), node('p', { class: 'ui-setting__desc', text: help })), node('div', { class: 'ui-setting__control' }, ...controls));

  function furnish() {
    menu();
    const host = document.querySelector('[data-screen="settings"]');
    const own = [...host.querySelectorAll(':scope > [data-pane]')].map((el) => [el.dataset.pane, el.dataset.label, el.dataset.hint || '', [...el.childNodes]]);
    const all = own.concat([
      ['look', 'Look', 'Colours, light and dark', [node('div', { 'data-ui-themes': '', 'data-try': '', 'data-picture': 'page' })]],
      ['reading', 'Reading', 'Text size, space, motion', [node('div', { 'data-ui-comfort': '' })]],
      ['safety', 'PIN and lock', session.pin ? 'Change the PIN, lock now' : 'Not set yet', pinPane()],
      ['about', 'This app', 'New versions, keys', [node('div', { class: 'ui-settings' },
        row('New version', 'The page looks for one by itself and says so.', node('button', { class: 'ui-btn', type: 'button', text: 'Look now', on: { click: async (e) => { e.target.setAttribute('aria-busy', 'true'); await fresh.check(); e.target.removeAttribute('aria-busy'); if (!fresh.ready) UI.toast('This is the newest version'); } } })),
        row('On your phone', 'Open the app there and choose "Add to Home Screen". It then has its own icon and window.'),
        row('Keys', 'Every shortcut of the app.', node('button', { class: 'ui-btn', type: 'button', text: 'Show', on: { click: () => UI.commands.help() } })))]]
    ]);
    const page = node('div', { class: 'ui-settings-page', 'data-hash': 'off' },
      node('div', { class: 'ui-settings-page__side' },
        node('div', { class: 'ui-search' }, icon('search'), node('input', { class: 'ui-input', type: 'search', placeholder: 'Search settings', 'aria-label': 'Search settings' }), node('button', { class: 'ui-search__clear', type: 'button' })),
        node('nav', { class: 'ui-nav', 'aria-label': 'Settings sections' }, ...all.map(([id, label, hint]) => node('a', { class: 'ui-nav__item', href: '#set-' + id }, node('span', { class: 'ui-settings-page__name', text: label }, node('span', { class: 'ui-settings-page__hint', text: hint })))))),
      node('div', { class: 'ui-settings-page__main' }, ...all.map(([id, label, hint, inside]) => node('section', { class: 'ui-settings-pane', id: 'set-' + id, 'aria-labelledby': 'set-' + id + '-title' },
        node('header', { class: 'ui-settings-pane__head' }, node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-settings-pane__back', type: 'button', 'aria-label': 'All settings' }, icon('arrow-left')), node('h2', { class: 'ui-settings-pane__title', id: 'set-' + id + '-title', text: label })),
        node('div', { class: 'ui-settings-group' }, ...inside)))));
    host.replaceChildren(page);
    UI.init(host);
    const shown = UI.settingsPage(page, { hash: false });
    screen('settings', { open: ([id]) => { if (id) shown.show('set-' + id); } });
    // A field with the name of a setting is filled, and saved when it changes. A secret shows only that there is one.
    page.querySelectorAll('[name]').forEach((field) => {
      if (!(field.name in settings)) return;
      fill(field);
      field.addEventListener('change', async () => {
        const line = field.closest('.ui-setting'), value = field.type === 'checkbox' ? field.checked : typeof settings[field.name] === 'number' ? Number(field.value) : field.value.trim();
        UI.settingState(line, 'saving');
        try { await api('/api/settings', { method: 'PUT', body: { [field.name]: value } }); UI.settingState(line, 'saved'); } catch (e) { UI.settingState(line, 'error', 'Not saved: ' + e.message); }
      });
    });
    on('settings', (now) => { Object.assign(settings, now); page.querySelectorAll('[name]').forEach((f) => { if (f.name in now && f !== document.activeElement) fill(f); }); });
    commands();
  }
  function fill(field) {
    const value = settings[field.name];
    if (field.type === 'checkbox') field.checked = value;
    else if (field.type === 'password') { field.value = ''; field.placeholder = value ? 'Saved' : 'None'; } else field.value = value;
  }

  function pinPane() {
    const digits = (name, label) => node('label', { class: 'ui-field' }, node('span', { class: 'ui-label', text: label }), node('input', { class: 'ui-input', type: 'password', name, inputmode: 'numeric', required: '', autocomplete: name === 'old' ? 'current-password' : 'new-password' }));
    const form = node('form', { class: 'ui-stack shell-pin', on: { submit: async (e) => {
      e.preventDefault();
      const pin = form.elements.pin.value, old = form.elements.old && form.elements.old.value;
      if (!/^\d{4,32}$/.test(pin)) { UI.validate(form.elements.pin, 'A PIN has 4 to 32 digits.', { focus: true }); return; }
      if (await attempt(() => api('/api/pin', { method: 'PUT', body: { pin, old } }))) window.location.reload();
    } } }, session.pin ? digits('old', 'The PIN of now') : node('p', { class: 'ui-callout', text: 'Without a PIN the app answers only on this computer. Set one to open it on your phone.' }),
    digits('pin', session.pin ? 'New PIN' : 'PIN, 4 to 32 digits'), node('button', { class: 'ui-btn ui-btn--primary', type: 'submit', text: session.pin ? 'Change the PIN' : 'Set the PIN' }));
    return session.pin ? [form, node('hr', { class: 'ui-divider' }), node('div', { class: 'ui-settings' }, row('Lock now', config.lock_minutes ? 'It also locks by itself after ' + config.lock_minutes + ' quiet minutes.' : 'It asks for the PIN again.', node('button', { class: 'ui-btn', type: 'button', text: 'Lock', on: { click: lock } })))] : [form];
  }

  // The other half of the theme that is on; one without such a partner goes to the app's own two.
  function dayNight() {
    const T = window.UITheme, all = T.list(), now = all.find((x) => x.slug === T.current()), light = now.ground === 'light';
    const other = all.filter((x) => (x.ground === 'light') !== light);
    T.set((other.find((x) => x.family === now.family) || other[0]).slug);
  }

  /* ---- Commands: Ctrl+K finds them, ? lists their keys ---- */

  const finders = [];
  function commands() {
    const C = UI.commands;
    C.standard({ source: async (word) => (await Promise.all(finders.map((find) => find(word)))).flat() });
    nav.forEach((n, i) => C.add({ id: 'go-' + n.id, label: n.label, group: 'Go to', icon: n.icon, keys: 'g ' + (i + 1), run: () => go(n.id) }));
    C.add({ id: 'daynight', label: 'Light or dark', group: 'Look', icon: 'sun', words: 'theme', run: dayNight });
    C.add({ id: 'look', label: 'Choose a theme', group: 'Look', icon: 'palette', run: () => go('settings/look') });
    C.add({ id: 'lock', label: 'Lock', group: 'App', icon: 'lock', keys: 'mod+shift+l', when: () => session.pin, run: lock });
  }

  /* ---- Start ---- */

  const fresh = UI.updates({ worker: '/sw.js' });
  window.addEventListener('hashchange', () => { if (!$('app').hidden) route(); });
  document.addEventListener('DOMContentLoaded', () => begin().catch(() => { offline(); }));
  // Opened without its server: say so, and go on by itself when it is back.
  function offline() {
    const link = UI.connection({ banner: false, connect: async () => { await begin(); cover.remove(); return true; } });
    const cover = node('div', { class: 'shell-cover' }, UI.empty({ icon: 'cloud-off', title: config.name + ' is not running', text: 'This page goes on by itself as soon as the app answers.', action: { label: 'Try now', onClick: () => link.now() } }));
    document.body.append(cover);
    link.lost();
  }

  window.Shell = { config, settings, screen, go, api, stream, upload, attempt, load, on, title, count, phone, lock, row, find: (fn) => finders.push(fn) };
})();
