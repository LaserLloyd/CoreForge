/* What the screens of this app do. The parts are in web/ui-theme/ (a page on each in web/ui-theme/parts/), the frame is
   base/web/shell.js. In this file: the list, the reader, putting things away and Undo, keys, swiping. */
(function () {
  'use strict';
  const UI = window.UIComponents, Shell = window.Shell, node = UI.node, $ = (id) => document.getElementById(id);
  let places = [], tags = [];
  let items = [];                        // all there is, without the texts; the newest first
  let found = null;                      // the ids the search gave, or null: no search
  let place = '', only = '';             // which place shows, and which tag
  let open = null;                       // the item in the reader
  const chosen = new Set();              // the ids that are ticked

  const byId = (id) => items.find((i) => i.id === id);
  const shown = () => items.filter((i) => (found ? found.has(i.id) : i.place === place) && (!only || i.tags.includes(only)));
  const initials = (name) => name.split(/\s+/).map((w) => w[0]).filter((c) => /\p{L}/u.test(c)).slice(0, 2).join('').toUpperCase();
  const ago = (item) => node('time', { class: 'ui-item__meta', datetime: new Date(item.when * 1000).toISOString(), 'data-ui-ago': '' });
  const tagOf = (id) => { const t = tags.find((x) => x.id === id) || { label: id }; return node('span', { class: 'ui-badge' + (t.tone ? ' ui-badge--' + t.tone : ''), text: t.label }); };

  /* ---- The list ---- */

  function draw() {
    const list = shown(), count = (p) => items.filter((i) => i.place === p.id).length;
    $('places').replaceChildren(...places.map((p) => node('button', { class: 'ui-tab', role: 'tab', type: 'button', 'aria-selected': String(!found && p.id === place), on: { click: () => show(p.id) } }, p.label, count(p) ? node('span', { class: 'ui-count', text: String(count(p)) }) : '')));
    $('tags').replaceChildren(...tags.map((t) => node('button', { class: 'ui-chip', type: 'button', 'aria-pressed': String(only === t.id), text: t.label, on: { click: () => { only = only === t.id ? '' : t.id; draw(); } } })));
    $('items').replaceChildren(...list.map(row));
    if (!list.length) $('items').replaceChildren(UI.empty(found || only ? { icon: 'search', title: 'Nothing found' } : { icon: 'circle-check', title: 'Nothing here', text: place === places[0].id ? 'All looked at. Well done.' : 'What you put here waits here.' }));
    UI.init($('items'));
    drawChosen();
    Shell.count('inbox', items.filter((i) => i.place === places[0].id && !i.read).length);
  }
  function row(i) {
    const tick = node('button', { class: 'ui-avatar tick', type: 'button', 'aria-pressed': String(chosen.has(i.id)), 'aria-label': 'Choose ' + i.title, on: { click: () => { if (!chosen.delete(i.id)) chosen.add(i.id); draw(); } } }, chosen.has(i.id) ? UI.icon('check') : initials(i.who));
    const link = node('a', { class: 'ui-item', href: '#/inbox/' + i.id, draggable: 'false', 'aria-current': open && open.id === i.id ? 'page' : null, 'data-unread': i.read ? null : '' },
      node('span', { class: 'ui-item__body' },
        node('span', { class: 'ui-item__head' }, node('span', { class: 'ui-item__title', text: i.who }), i.star ? UI.icon('star') : '', ago(i)),
        node('span', { class: 'line', text: i.title }),
        node('span', { class: 'ui-item__preview', text: i.begins }),
        i.tags.length ? node('span', { class: 'ui-row marks' }, ...i.tags.map(tagOf)) : ''));
    const line = node('div', { class: 'line-row', 'data-id': i.id }, tick, link);
    swipe(line, i);
    return line;
  }
  function show(id) { place = id; found = null; $('find').value = ''; chosen.clear(); draw(); }

  let asked = 0;
  $('find').addEventListener('input', () => {
    clearTimeout(asked);
    asked = setTimeout(() => Shell.attempt(async () => {
      const word = $('find').value.trim();
      const now = word ? await Shell.api('/api/items?word=' + encodeURIComponent(word)) : null;
      if (word !== $('find').value.trim()) return;                      // more was typed meanwhile
      found = now && new Set(now.map((i) => i.id)); draw();
    }), 150);
  });

  /* ---- Putting away, marking, and Undo ---- */

  let last = null;                       // what brings the last change back
  async function change(ids, what, said, byItself) {
    const list = shown(), at = open ? list.findIndex((i) => i.id === open.id) : -1;
    const next = what.place && open && ids.includes(open.id) ? list.slice(at + 1).concat(list.slice(0, at).reverse()).find((i) => !ids.includes(i.id)) : null;
    await Shell.attempt(async () => {
      const before = (await Shell.api('/api/items', { method: 'PUT', body: { changes: Object.fromEntries(ids.map((id) => [id, what])) } })).before;
      if (!byItself) last = before;
      chosen.clear();
      take(ids.map((id) => Object.assign({}, byId(id), what)));
      if (said) UI.toast(said, { action: { label: 'Undo', onClick: () => undo(before) } });
      if (what.place && open && ids.includes(open.id)) Shell.go('inbox' + (next && Shell.settings.next_after ? '/' + next.id : ''));
    });
  }
  async function undo(back = last) {
    if (!back) return;
    if (back === last) last = null;
    await Shell.attempt(async () => { await Shell.api('/api/items', { method: 'PUT', body: { changes: back } }); take(Object.entries(back).map(([id, was]) => Object.assign({}, byId(id), was))); });
  }
  const put = (ids, p) => change(ids, { place: p.id }, (ids.length === 1 ? '“' + byId(ids[0]).title + '”' : ids.length + ' items') + ' → ' + p.label);
  const one = () => (chosen.size ? [...chosen] : open ? [open.id] : []);
  // What the server says of some items: known ones change, new ones come on top.
  function take(list) {
    list.forEach((i) => { const old = byId(i.id); if (old) Object.assign(old, i); else items.push(i); if (open && open.id === i.id) Object.assign(open, i); });
    items.sort((a, b) => b.when - a.when);
    draw(); drawActs();
  }
  Shell.on('items', (list) => { if (places.length) take(list); });

  const others = (ids) => places.filter((p) => ids.some((id) => byId(id).place !== p.id));
  function drawChosen() {
    const ids = [...chosen];
    $('chosen').hidden = !ids.length;
    $('chosen').replaceChildren(node('strong', { text: ids.length + ' chosen' }), node('span', { class: 'ui-spacer' }),
      ...others(ids).map((p) => node('button', { class: 'ui-btn ui-btn--sm', type: 'button', on: { click: () => put(ids, p) } }, UI.icon(p.icon), p.label)),
      node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', type: 'button', 'aria-label': 'Choose none', on: { click: () => { chosen.clear(); draw(); } } }, UI.icon('x')));
  }

  /* ---- The reader ---- */

  function drawActs() {
    $('acts').replaceChildren(...(open ? [
      // On a phone there is room for one of them; the others are in the menu beside it.
      ...others([open.id]).slice(Shell.phone.matches ? -1 : 0).map((p) => node('button', { class: 'ui-btn' + (p === places[places.length - 1] ? ' ui-btn--primary' : ''), type: 'button', title: p.label + ' (' + p.key + ')', on: { click: () => put([open.id], p) } }, UI.icon(p.icon), node('span', { text: p.label }))),
      node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', 'aria-label': 'More', 'aria-haspopup': 'menu', on: { click: (e) => UI.menu(Shell.phone.matches ? moves(open).concat('-', more(open)) : more(open), { at: e.currentTarget }) } }, UI.icon('ellipsis'))
    ] : []));
  }
  const moves = (i) => others([i.id]).map((p) => ({ label: p.label, icon: p.icon, run: () => put([i.id], p) }));
  const more = (i) => [
    { label: i.star ? 'Take the star away' : 'Star', icon: 'star', keys: 's', run: () => change([i.id], { star: !i.star }) },
    { label: i.read ? 'Not read yet' : 'Read', icon: 'mail', keys: 'm', run: () => change([i.id], { read: !i.read }) },
    { label: 'Tags', icon: 'tag', items: tags.map((t) => ({ label: t.label, checked: i.tags.includes(t.id), run: () => change([i.id], { tags: i.tags.includes(t.id) ? i.tags.filter((x) => x !== t.id) : i.tags.concat(t.id) }) })) }
  ];
  UI.contextMenu($('items'), (_e, el) => { const line = el.closest('[data-id]'), i = line && byId(line.dataset.id); return i && moves(i).concat('-', more(i)); });

  let reading = 0;
  async function read(id) {
    clearTimeout(reading);
    if (!id) {
      open = null;
      $('reader').replaceChildren(UI.empty({ icon: 'mail-open', title: 'Choose one to read', text: 'J and K go through the list, ' + places[places.length - 1].key.toUpperCase() + ' puts it into ' + places[places.length - 1].label + '. ? shows every key.' }));
    } else {
      open = await Shell.api('/api/items/' + id);
      const text = node('div', { class: 'reader__text' });
      $('reader').replaceChildren(
        node('h2', { class: 'ui-title', text: open.title }),
        node('div', { class: 'ui-row' }, node('span', { class: 'ui-avatar', 'aria-hidden': 'true', text: initials(open.who) }), node('strong', { text: open.who }), ago(open), ...open.tags.map(tagOf)), text);
      UI.markdown(text, { thinking: 'text' }).set(open.text);
      UI.init($('reader'));
      $('reader').scrollTop = 0;
      if (Shell.phone.matches) Shell.title('');       // the buttons need the room, and the title stands below
      if (!open.read) reading = setTimeout(() => change([id], { read: true }, '', true), Shell.settings.read_after * 1000);
    }
    draw(); drawActs();
    const line = open && $('items').querySelector('[data-id="' + open.id + '"]');
    if (line) line.scrollIntoView({ block: 'nearest' });
  }

  /* ---- Keys: on a desk one goes through everything without the mouse. ? lists them. ---- */

  const step = (by) => { const list = shown(), at = open ? list.findIndex((i) => i.id === open.id) : -1, to = list[Math.max(0, Math.min(list.length - 1, at < 0 ? 0 : at + by))]; if (to) Shell.go('inbox/' + to.id); };
  const here = () => !!document.querySelector('[data-screen="inbox"]:not([hidden])');
  function keys() {
    const C = UI.commands, add = (id, label, icon, key, run) => C.add({ id, label, icon, keys: key, group: 'Going through', when: here, run });
    add('next', 'Next', 'arrow-down', 'j', () => step(1));
    add('previous', 'Previous', 'arrow-up', 'k', () => step(-1));
    places.forEach((p) => add('to-' + p.id, 'Put into ' + p.label, p.icon, p.key, () => { if (one().length) put(one(), p); }));
    add('star', 'Star', 'star', 's', () => { if (open) change([open.id], { star: !open.star }); });
    add('mark', 'Read or not', 'mail', 'm', () => { if (open) change([open.id], { read: !open.read }); });
    add('choose', 'Choose', 'list-checks', 'x', () => { if (open) { if (!chosen.delete(open.id)) chosen.add(open.id); draw(); } });
    add('undo', 'Undo', 'undo-2', 'z', () => undo());
    add('find', 'Search', 'search', '/', () => $('find').focus());
    Shell.find(async (word) => (word ? items.filter((i) => (i.title + i.who).toLowerCase().includes(word.toLowerCase())).map((i) => ({ label: i.title, hint: i.who, group: 'Items', icon: 'mail', run: () => Shell.go('inbox/' + i.id) })) : []));
  }

  /* ---- A finger on a line: to the right puts it into the last place, to the left into the one before ---- */

  function swipe(line, i) {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    const link = line.lastChild, far = 90, target = (dx) => (dx > 0 ? places[places.length - 1] : places[places.length - 2]);
    UI.drag(line, {
      slop: 12, late: () => true,
      start: (d) => Math.abs(d.dx) > Math.abs(d.dy),
      move: (d) => { link.style.translate = d.dx + 'px'; line.dataset.to = target(d.dx).label; line.toggleAttribute('data-right', d.dx > 0); line.toggleAttribute('data-far', Math.abs(d.dx) > far); },
      end: (d) => { link.style.translate = ''; const p = target(d.dx), go = !d.cancelled && Math.abs(d.dx) > far && p.id !== i.place; ['data-to', 'data-right', 'data-far'].forEach((a) => line.removeAttribute(a)); if (go) put([i.id], p); }
    });
  }

  /* ---- The screens ---- */

  $('arrive').addEventListener('click', () => Shell.attempt(async () => { await Shell.api('/api/arrive', { method: 'POST' }); UI.toast('It is there', { action: { label: 'Show', onClick: () => Shell.go('inbox') } }); }));
  async function all() { items = await Shell.api('/api/items'); draw(); }
  Shell.screen('inbox', {
    async open([id]) {
      if (!places.length) {
        ({ places, tags } = await Shell.api('/api/start'));
        place = places[0].id; keys();
        items = await Shell.load($('items'), () => Shell.api('/api/items'), () => {});
      }
      await Shell.attempt(() => read(id));
    },
    leave() { clearTimeout(reading); },
    refresh: all
  });
})();
