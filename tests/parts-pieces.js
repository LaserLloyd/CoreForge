/* Checks of the parts lanes, composer, diff, approvals and reactions. tests/runtime.html runs them with the same env as tests/parts-kit.js. */
window.partsPieces = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI;
  const open = async (body, parts, more) => { if (w && env.done) env.done(w); w = await load(body, Object.assign({ parts }, more)); d = w.document; UI = w.UIComponents; };
  const $ = (q) => d.querySelector(q), $$ = (q) => [...d.querySelectorAll(q)];
  const key = (k, more) => d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
  const named = () => d.activeElement.getAttribute('aria-label');

  /* ---- Lanes ---- */
  const start = () => [
    { id: 'a', title: 'First', extra: 7, cards: [{ id: 'one', title: 'One', own: { deep: 1 } }, { id: 'two', title: '<img src=x onerror=alert(1)>' }, { id: 'three', title: 'Three' }] },
    { id: 'b', title: 'Second', cards: [] }, { id: 'c', title: 'Third', folded: true, cards: [{ id: 'four', title: 'Four' }] }, { id: 'e', title: 'Fourth', cards: [{ id: 'five', title: 'Five' }] }];
  const PARTS = ['layers', 'menus', 'lists', 'lanes'];
  await open('<div id="h" style="height: 400px; width: 1200px"></div>', PARTS, { width: 1240 });
  let told = [], opened = [];
  const L = UI.lanes($('#h'), { lanes: start(), onChange: (lanes, change) => told.push([change.kind, change.id || change.to, lanes.map((l) => l.cards.length).join('')]), onOpen: (c, lane) => opened.push(c.id + lane) });
  const ids = (n) => L.lanes[n].cards.map((c) => c.id).join(' '), card = (id) => $('[data-id="' + id + '"] .ui-lanes__card');
  check('lanes: what goes in comes out', L.lanes, start());
  { const n = L.lanes[0].cards[0].id, to = L.lanes[1].id, had = JSON.stringify(L.lanes); L.move(n, to, 0); L.update(n, { text: 'moved' }, { step: false }); const there = L.card(n).text; L.undo();
    check('lanes: a change that belongs to the step before goes back with it', [there, JSON.stringify(L.lanes) === had, L.canUndo], ['moved', true, false]); L.lanes = start(); told.length = 0; }
  check('lanes: a title is text', [card('two').querySelectorAll('img').length, card('two').querySelector('.ui-lanes__title').textContent], [0, '<img src=x onerror=alert(1)>']);
  check('lanes: counts, and one Tab stop a lane', [$$('.ui-lanes__head .ui-count').map((n) => n.textContent), $$('.ui-lanes__card[tabindex="0"]').length], [['3', '0', '1', '1'], 3]);
  card('one').focus(); key('ArrowDown'); key('ArrowDown'); const down = named(); key('ArrowRight');
  check('lanes: the arrows go through the cards, past empty and folded lanes', [down, named(), told.length], ['Three', 'Five', 0]);
  card('one').focus(); key('ArrowDown', { altKey: true });
  check('lanes: Alt and an arrow move the card, told once', [ids(0), named(), told], ['two one three', 'One', [['move', 'one', '3011']]]);
  key('ArrowRight', { altKey: true }); key('ArrowRight', { altKey: true });
  check('lanes: ... and to the next lane that is open', [ids(0), ids(1), ids(2), ids(3), named()], ['two three', '', 'four', 'one five', 'One']);
  key('z', { ctrlKey: true }); key('z', { ctrlKey: true }); key('z', { ctrlKey: true, shiftKey: true }); key('z', { ctrlKey: true });
  check('lanes: a step back and forward', [ids(0), ids(1), told.slice(-2).map((x) => x[0]), L.canUndo, L.canRedo], ['two one three', '', ['redo', 'undo'], true, true]);
  L.undo(); check('lanes: back at the start nothing is left to undo', [L.lanes, L.canUndo, L.undo()], [start(), false, false]);

  const at = (n, x = .5, y = .5) => { const r = n.getBoundingClientRect(); return [r.left + r.width * x, r.top + r.height * y]; };
  const send = (n, type, [x, y]) => n.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1, clientX: x, clientY: y }));
  const drag = async (from, to) => { const list = from.closest('.ui-lanes__cards'), a = at(from); send(from, 'pointerdown', a); send(list, 'pointermove', [a[0] + 10, a[1] + 10]); send(list, 'pointermove', to); await tick(60); send(list, 'pointerup', to); await tick(30); };
  told = []; await drag(card('one'), at(card('five'), .5, .9)); check('lanes: dragged after a card in another lane', [ids(0), ids(3), told], ['two three', 'five one', [['move', 'one', '2012']]]);
  await drag(card('two'), at($('.ui-lanes__cards[data-lane="b"]'), .5, .8)); check('lanes: dragged into an empty one', [ids(0), ids(1)], ['three', 'two']);
  await drag(card('three'), at($('.ui-lanes__lane[data-lane="c"]'))); check('lanes: dropped onto a folded one', [ids(0), ids(2), told.length], ['', 'four three', 3]);
  card('five').click(); card('five').focus(); key('Enter'); check('lanes: a press and Enter open', opened, ['fivee', 'fivee']);

  L.lanes = start(); told = [];
  $('.ui-lanes__lane[data-lane="b"] .ui-lanes__add').click(); let f = d.activeElement;
  const type = (text) => { f.value = text; f.dispatchEvent(new w.Event('input', { bubbles: true })); };
  type('かんじ'); key('Enter', { isComposing: true }); key('Enter', { keyCode: 229 }); const early = told.length;
  key('Enter'); type('Next'); key('Enter'); const waits = [f.value, d.activeElement === f];
  type('Half'); L.lanes = L.lanes; const kept = [f.isConnected, f.value, d.activeElement === f]; key('Escape');
  check('lanes: new cards one after another; an input method keeps its Enter', [early, L.lanes[1].cards.map((c) => c.title), waits, kept, d.activeElement.className, told.map((x) => x[0])], [0, ['かんじ', 'Next'], ['', true], [true, 'Half', true], 'ui-lanes__add', ['add', 'add']]);
  check('lanes: each new one has an id of its own', new Set(L.lanes[1].cards.map((c) => c.id)).size, 2);
  told = []; card('one').focus(); key('F2'); f = d.activeElement; type('Eins'); key('Enter'); check('lanes: another title', [L.card('one'), named(), told.length], [{ id: 'one', title: 'Eins', own: { deep: 1 } }, 'Eins', 1]);
  key('F2'); f = d.activeElement; type('Uno'); key('Escape'); check('lanes: ... or not', [L.card('one').title, named(), told.length], ['Eins', 'Eins', 1]);
  key('Delete'); const gone = [ids(0), named()]; $('.ui-toast__action').click(); check('lanes: removed, the next one has the focus, and Undo brings it back', [gone, ids(0), named()], [['two three', '<img src=x onerror=alert(1)>'], 'one two three', 'Eins']);
  told = []; L.fold('a'); const shut = $('.ui-lanes__lane[data-lane="a"] .ui-lanes__open'); check('lanes: folded, and it says so', [shut.hidden, shut.getAttribute('aria-label'), L.lanes[0].folded, told[0][0]], [false, 'First, Cards: 3', true, 'fold']);
  shut.click(); check('lanes: open again', [L.lanes[0].folded, card('one').getClientRects().length], [undefined, 1]);
  L.destroy(); check('lanes: gone without a trace', [$('#h').children.length, UI.lanes.of($('#h'))], [0, null]);

  await open('<div id="h" style="height: 500px"></div>', PARTS, { phone: true });
  const P = UI.lanes($('#h'), { lanes: start(), readOnly: false }), wide = $('.ui-lanes__lane').offsetWidth;
  check('lanes: on a phone one at a time, none folded, names above', [wide > 300 && wide < 390, $$('.ui-lanes__tab').map((n) => n.textContent), $$('.ui-lanes__open:not([hidden])').length], [true, ['First3', 'Second0', 'Third1', 'Fourth1'], 0]);
  $('.ui-lanes__tab[data-lane="c"]').click(); await tick(900); const strip = $('.ui-lanes__strip').getBoundingClientRect(), third = $('.ui-lanes__lane[data-lane="c"]').getBoundingClientRect();
  check('lanes: ... a name goes to its lane', [$('.ui-lanes__tab[aria-current]').dataset.lane, Math.abs(third.left - strip.left) < 6], ['c', true]);
  P.destroy();

  /* ---- Composer ---- */
  const C = ['layers', 'menus', 'files', 'composer'];
  const until = async (fn, ms = 3000) => { for (let n = 0; n < ms / 20 && !fn(); n++) await tick(20); return !!fn(); };
  Object.keys(localStorage).filter((k) => k.startsWith('ui-draft-t-')).forEach((k) => localStorage.removeItem(k));
  await open('<div style="height: 500px; display: flex; flex-direction: column"><div style="flex: 1"></div><div id="h"></div></div>', C);
  const { typed: T, unmark } = UI.composer.sums, both = [{ sign: '/', first: true }, { sign: '@' }];
  check('composer: when a sign opens a menu', ['/su', 'so /su', 'hi @ma', 'a@b', '@ma li', '田中さん@ma', '(@ma', '/a/b'].map((x) => { const r = T(x, both); return r && r.sign + r.query; }), ['/su', null, '@ma', null, null, '@ma', '@ma', null]);
  check('composer: a quote without its marks', unmark('> a\n> > b\n>c'), 'a\n> b\nc');
  let sent = [], stopped = 0, answer, ran = 0, finish = {};
  const co = UI.composer($('#h'), { chat: 't-a', enter: 'send', onSend: (m) => { sent.push(m); return answer; }, onStop: () => stopped++,
    files: { send: (file, { signal }) => new Promise((ok, no) => { finish[file.name] = { ok, no }; signal.addEventListener('abort', no); }) },
    menus: { '/': [{ id: 'x', label: 'clear', run: () => ran++ }, { id: 'y', label: 'close it', insert: '/close' }], '@': async (q) => ['Mara', 'Odo'].filter((n) => n.toLowerCase().startsWith(q)).map((label) => ({ id: label[0], label })) } });
  const area = co.field, go = $('.ui-composer__send'), put = (text) => { area.focus(); area.setSelectionRange(area.value.length, area.value.length); area.setRangeText(text, area.value.length, area.value.length, 'end'); area.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const file = (n) => new w.File(['x'], n, { type: 'text/plain' }), rows = () => $$('.ui-composer__menu [role=option]').map((n) => n.textContent), menuOpen = () => !!area.getAttribute('aria-activedescendant');
  check('composer: nothing to send, nothing goes', [go.disabled, co.send(), go.getAttribute('aria-label'), area.getAttribute('aria-label')], [true, false, 'Send', 'Message']);
  put('にほん'); key('Enter', { isComposing: true }); key('Enter', { keyCode: 229 }); key('Enter', { shiftKey: true }); const quiet = sent.length; key('Enter');
  check('composer: Enter sends, not while an input method writes, not with Shift', [quiet, sent.map((m) => m.text), co.text, sent[0].chat], [0, ['にほん'], '', 't-a']);
  co.enter = 'line'; put('a'); key('Enter'); const line = sent.length; key('Enter', { ctrlKey: true }); co.enter = 'send'; check('composer: switched, only Ctrl and Enter send', [line, sent.length], [1, 2]);
  put('b'); co.busy = true; key('Enter'); const click = (detail) => go.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, detail })); click(2); const second = stopped; click(1);
  check('composer: while an answer comes Send is Stop, but not for a double click', [sent.length, second, stopped, go.getAttribute('aria-label'), co.text], [2, 0, 1, 'Stop the answer', 'b']); co.busy = false;

  co.text = ''; put('/cl'); const two = rows(); key('ArrowDown'); key('Enter'); check('composer: a menu while one types', [two, co.text, sent.length, menuOpen()], [['clear', 'close it'], '/close ', 2, false]);
  co.text = ''; put('/clear'); key('Tab'); check('composer: an entry that does something leaves nothing behind', [ran, co.text], [1, '']);
  put('/'); key('Escape'); put('c'); check('composer: Escape puts it away for this word', [menuOpen(), co.text], [false, '/c']);
  co.text = ''; put('Hi @o'); await until(menuOpen); key('Enter'); key('Enter'); check('composer: from a server, and who was named', [sent[2].text, sent[2].mentions], ['Hi @Odo', [{ id: 'O', label: 'Odo', sign: '@' }]]);

  const md = '> one\n> two', q2 = { text: 'three <b>', name: 'Mara', id: '7' }; const { quote } = co; quote(md); quote(md); co.quote(q2); put('yes');
  check('composer: quotes stand over the field, each once, as text', [$$('.ui-composer__quoted span').map((n) => n.textContent), $$('.ui-composer__quoted b').length], [['one\ntwo', 'three <b>'], 0]);
  area.setSelectionRange(0, 0); key('Backspace'); key('Enter'); check('composer: ... and go before the text', [sent[3].markdown, sent[3].quotes, co.quotes], ['> one\n> two\n\nyes', [{ markdown: md }], []]);

  co.files.add([file('p.txt'), file('q.txt')]); await tick(); put('with files'); key('Enter'); const held = [sent.length, go.getAttribute('aria-busy')]; finish['p.txt'].ok({ n: 1 }); await tick(); const half = sent.length; finish['q.txt'].ok({ n: 2 }); await until(() => sent.length === 5);
  check('composer: waits for its files, then goes', [held, half, sent[4].files.map((f) => [f.file.name, f.result.n]), co.files.items.length, co.text], [[4, 'true'], 4, [['p.txt', 1], ['q.txt', 2]], 0, '']);
  co.files.add([file('bad.txt')]); await tick(); finish['bad.txt'].no(new Error('made up')); await tick(60); put('x'); key('Enter'); check('composer: a file that failed holds the message', [sent.length, co.text, co.files.items[0].state], [5, 'x', 'failed']); co.clear();
  co.files.add([file('r.txt')]); await tick(); finish['r.txt'].ok('R'); await tick(60); co.quote('> q'); put('lost'); answer = Promise.reject(new Error('made up')); key('Enter'); put('typed since'); await until(() => /lost/.test(co.text));
  check('composer: what could not be sent comes back', [co.text, co.quotes.length, co.files.items.map((x) => [x.file.name, x.result, x.state])], ['lost\n\ntyped since', 1, [['r.txt', 'R', 'done']]]);

  co.chat = 't-b'; const other = [co.text, co.quotes.length, co.files.items.length]; put('for b'); co.chat = 't-a'; const again = [co.text, co.quotes.length, co.files.items.length]; co.chat = 't-b';
  check('composer: each conversation has its own', [other, again, co.text], [['', 0, 0], ['lost\n\ntyped since', 1, 1], 'for b']);
  co.destroy(); const c2 = UI.composer($('#h'), { chat: 't-a', files: false }); check('composer: text and quotes are there after a reload', [c2.text, c2.quotes.length, $$('.ui-composer__attach').length, c2.enter], ['lost\n\ntyped since', 1, 0, 'auto']); c2.clear(); c2.destroy();
  check('composer: nothing is left of a draft that went', Object.keys(w.localStorage).filter((k) => k === 'ui-draft-t-a').length, 0);

  // A phone's keyboard, made up: what can be seen gets shorter, the page does not.
  let see; await open('<div style="height: 700px; display: flex; flex-direction: column"><div id="above" style="flex: 1; min-height: 0"></div><div id="h"></div></div>', C, { phone: true, before: (win) => { see = new win.EventTarget(); Object.assign(see, { height: 700, width: 390, offsetTop: 0, offsetLeft: 0, scale: 1 }); Object.defineProperty(win, 'visualViewport', { configurable: true, value: see }); } });
  const k = UI.composer($('#h'), {}), low = () => Math.round(k.node.getBoundingClientRect().bottom), high = $('#above').offsetHeight, rest = low(); k.focus(); see.height = 400; see.dispatchEvent(new w.Event('resize')); const up = [low(), $('#above').offsetHeight < high - 200]; see.height = 700; see.dispatchEvent(new w.Event('resize'));
  check('composer: sits on the keyboard of a phone, the messages get the rest, and back', [rest > 690, up[0] > 394 && up[0] <= 400, up[1], low() === rest], [true, true, true, true]); k.destroy();

  /* composer: sending while an answer comes, a store of the app's own, what its buttons say */
  { const kept = new Map([['q1', { text: 'from the store' }]]), slow = {}, went = []; let halted = 0;
  const q = UI.composer($('#h'), { chat: 'q0', enter: 'send', modEnter: 'line', queue: true, onSend: (m) => { went.push(m.text); }, onStop: () => { halted++; q.stopping = true; },
    drafts: { get: (id) => new Promise((ok) => { slow[id] = () => ok(kept.get(id)); }), set: async (id, d) => { kept.set(id, d); }, clear: async (id) => { kept.delete(id); } }, files: { maxSize: (f) => (/^image/.test(f.type) ? 4 : 2), pasteAccept: 'image/*', thumbs: () => 'films' } });
  const B = q.buttons, seen = () => [B.send.hidden, B.stop.hidden, B.stop.disabled], press = (more) => q.field.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: 'Enter', bubbles: true, cancelable: true }, more)));
  slow.q0(); await tick(); const calm = seen(); q.busy = true; const only = seen(); q.text = 'one more'; const both2 = seen(); press(); check('composer: with queue one can send while an answer comes, and Stop stays', [calm, only, both2, went, seen()], [[false, true, false], [true, false, false], [false, false, false], ['one more'], [true, false, false]]);
  B.stop.click(); const ends = [halted, seen(), B.stop.title]; B.stop.click(); q.busy = false; check('composer: Stop is pressed once and says so until the answer has ended', [ends, halted, seen()], [[1, [true, false, true], 'Stopping the answer'], 1, [false, true, false]]);
  q.text = 'a'; q.focus(); q.field.setSelectionRange(1, 1); press({ ctrlKey: true }); press({ metaKey: true, shiftKey: true }); check('composer: Ctrl and Enter can break the line, with Shift too', [q.text, went.length], ['a\n\n', 1]);
  q.text = 'mine'; q.chat = 'q1'; const waiting = q.text; slow.q1(); await tick(); check('composer: drafts in a store of the app', [waiting, q.text, kept.get('q0').text, Object.keys(w.localStorage).some((x) => /ui-draft-q/.test(x))], ['', 'from the store', 'mine', false]);
  q.chat = 'q0'; q.text = 'typed first'; slow.q0(); await tick(); check('composer: ... never over what was typed meanwhile', q.text, 'typed first');
  q.placeholder = 'Ask'; const other2 = q.field.placeholder; q.placeholder = null; check('composer: another placeholder, and back', [other2, q.field.placeholder], ['Ask', 'Message']);
  const clip = (...files) => { const e = new w.Event('paste', { bubbles: true, cancelable: true }); e.clipboardData = { files, getData: () => '' }; q.field.dispatchEvent(e); return e.defaultPrevented; }, made = (n, type, size) => new w.File(['x'.repeat(size)], n, { type });
  const took = [clip(made('a.txt', 'text/plain', 1)), clip(made('a.png', 'image/png', 3)), clip(made('b.png', 'image/png', 5))]; q.files.add([made('c.mp4', 'video/mp4', 1)]); check('files: what comes by paste, a size for each kind, a film as a small picture', [took, q.files.items.map((x) => x.file.name), !!q.node.querySelector('video.ui-attachment__thumb')], [[false, true, true], ['a.png', 'c.mp4'], true]);
  q.destroy(); }
  /* composer: elements of the page, drops left to the app, a draft that is still being read, the next person */
  { const kept = new Map([['u1', 'one'], ['u2', 'two']]), slow = {}, wrote = [], host = $('#h'); let clicks = 0, small = false, sentHere = [];
  host.innerHTML = '<textarea id="mine"></textarea><button id="clip"><b>c</b></button><button id="go"><b>g</b></button><button id="halt"><b>h</b></button><div id="nowhere" hidden></div>';
  const [mine, clip, goes, halts] = ['#mine', '#clip', '#go', '#halt'].map((s) => $(s)); goes.addEventListener('click', () => clicks++);
  const u = UI.composer(host, { enter: 'send', queue: true, layout: 'line', use: { field: mine, attach: clip, send: goes, stop: halts }, onSend: (m) => { sentHere.push(m.text); },
    drafts: { get: (id) => new Promise((ok) => { slow[id] = () => ok(kept.get(id)); }), set(id, d) { wrote.push(id); kept.set(id, d.text); }, clear(id) { wrote.push('-' + id); kept.delete(id); } },
    files: { zone: $('#nowhere'), thumbs: () => !small, maxSize: 3 }, menus: { '/': { label: () => 'Now', items: (x) => [{ label: 'cut' }].filter((i) => i.label.startsWith(x)) } } });
  check('composer: takes elements the page has', [u.field === mine, u.buttons.send === goes, goes.innerHTML, goes.getAttribute('aria-label'), halts.hidden, clip.innerHTML, u.node.contains(clip)], [true, true, '<b>g</b>', 'Send', true, '<b>c</b>', true]);
  u.chat = 'u1'; u.chat = 'u2'; u.chat = 'u1'; slow.u1(); await tick(); check('composer: leaving before the draft was read does not lose it', [u.text, wrote, kept.size], ['one', [], 2]);
  goes.click(); await tick(); check('composer: ... and sent from there it is gone', [sentHere, clicks, u.text, kept.has('u1')], [['one'], 1, '', false]);
  u.focus(); u.text = '/c'; u.field.dispatchEvent(new w.Event('input', { bubbles: true })); await tick(); const list = $('.ui-composer__menu'), menuNow = [list && list.getAttribute('aria-label'), $$('.ui-composer__menu [role=option]').length]; u.text = ''; check('composer: a menu answered at once, its name asked each time', menuNow, ['Now', 1]);
  const dt = new w.DataTransfer(); dt.items.add(new w.File(['x'], 'd.txt')); u.node.dispatchEvent(new w.DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })); const dropped = u.files.items.length;
  const png = (n, size) => new w.File(['x'.repeat(size)], n, { type: 'image/png' }); u.take([png('a.png', 1), png('big.png', 9)]); const pics = () => u.node.querySelectorAll('img.ui-attachment__thumb').length, had = pics(); small = true; u.refresh(); check('composer: drops go elsewhere, take() keeps the rules, pictures off and on', [dropped, u.files.items.map((x) => x.file.name), had, pics()], [0, ['a.png'], 1, 0]);
  wrote.length = 0; u.text = 'a secret'; u.reset(); u.chat = 'u2'; slow.u2(); await tick(400); const next = [u.text, u.files.items.length, wrote.slice()]; u.chat = 'u1'; slow.u1(); await tick(); check('composer: nothing of one person is left for the next, nor written for who left', [next, u.text, u.files.items.length], [['two', 0, []], '', 0]);
  u.destroy(); host.innerHTML = ''; }
  /* composer: Japanese. A word is written in steps, with keys the input method uses for its own list. */
  { let went = [], picked = 0; const j = UI.composer($('#h'), { enter: 'send', onSend: (m) => { went.push(m.text); }, menus: { '/': [{ label: '翻訳', run: () => picked++ }, { label: '校正' }] } }), f = j.field;
  const comp = (type, data = '') => f.dispatchEvent(new w.CompositionEvent(type, { data, bubbles: true })), put = (text, on = true) => { f.value = text; f.setSelectionRange(text.length, text.length); f.dispatchEvent(new w.InputEvent('input', { bubbles: true, isComposing: on })); };
  const key = (k, more) => { const e = new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, more)); f.dispatchEvent(e); return e.defaultPrevented; }, open = () => !!f.getAttribute('aria-controls'), rows = () => $$('.ui-composer__menu [role=option]').length, half = { isComposing: true, keyCode: 229 };
  j.focus(); put('/', false); const first = [open(), rows()]; comp('compositionstart'); put('/ほ'); const second = open(), keys = ['ArrowDown', 'Enter', 'Tab', 'Escape', 'Backspace'].map((k) => key(k, half)); put('/翻'); const third = open(); comp('compositionend', '翻'); const last = [open(), rows()]; key('Enter');
  check('composer: no menu and no key taken while a word is written, the menu after it', [first, second, keys, third, last, picked, went], [[true, 2], false, [false, false, false, false, false], false, [true, 1], 1, []]);
  j.text = ''; const enters = []; comp('compositionstart'); put('にほん'); key('Enter', half); key('Enter', Object.assign({ ctrlKey: true }, half)); comp('compositionend'); enters.push(went.length, key('Enter', { keyCode: 229 }), went.length); key('Enter');
  check('composer: the Enter that ends a word sends nothing, also where the word has ended before it (Safari)', [enters, went, j.text], [[0, false, 0], ['にほん'], '']);
  comp('compositionstart'); put('漢字'); j.insert('より'); const wait = j.text; comp('compositionend'); await tick(); check('composer: insert() waits until the word has ended', [wait, j.text, f.selectionStart], ['漢字', '漢字より', 4]); j.destroy(); }

  /* composer: what a desktop app needs: a Stop of the page, a limit, arrow up, its own dialog and files, a long paste */
  { const host = $('#h'), went = [], heard = [], said = []; let most = 40, up = true; const wait = {};
  host.innerHTML = '<textarea id="mine"></textarea><button id="clip">c</button><button id="go">g</button><button id="halt">h</button>'; const width = host.style.width; host.style.width = '300px';
  const d = UI.composer(host, { enter: 'send', drafts: false, layout: 'grow', use: { field: $('#mine'), attach: $('#clip'), send: $('#go'), stop: $('#halt') }, titles: { send: 'Send (Enter)', stop: 'Stop (Esc)' }, start: UI.node('button', { type: 'button', id: 'own' }, 'o'),
    canSend: ({ text, files }) => text.length <= most && files.every((f) => f.state === 'done'), onBusy: () => said.push('busy'), onUp: () => { said.push('up'); return up; }, onSend: (m) => { went.push([m.text, m.files.map((f) => f.result)]); }, longText: () => most,
    files: { choose: () => heard.push('dialog'), maxFiles: 3, onRefused: (l) => heard.push(...l.map((x) => x.file.name + ' ' + x.why)), onRemove: (i) => heard.push('-' + i.result), failed: () => false, send: (f) => new Promise((ok, no) => { wait[f.name] = { ok, no }; }),
      chip: (item, { remove }) => UI.node('span', { class: 'own', 'data-is': item.state }, item.result || item.file.name, UI.node('button', { type: 'button', class: 'x', on: { click: remove } }, 'x')) } });
  const B = d.buttons, seen = () => [B.send.hidden, B.stop.hidden, B.send.disabled], press = (key) => { const e = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); d.field.dispatchEvent(e); return e.defaultPrevented; }, chips = () => $$('.own').map((n) => n.dataset.is + ' ' + n.firstChild.data), f = (n) => new w.File(['x'], n);
  d.focus(); d.text = 'a'; const calm = seen(); d.busy = true; const now = seen(); press('Enter'); const ends = B.stop.title; d.stopping = true; const ending = B.stop.title; d.busy = false; check('composer: a Stop of the page stands for Send, Enter meanwhile is said', [calm, now, said.splice(0), went.length, B.send.title, ends, ending], [[false, true, false], [true, false, false], ['busy'], 0, 'Send (Enter)', 'Stop (Esc)', 'Stopping the answer']);
  d.text = 'x'.repeat(41); const over = [B.send.disabled, press('Enter'), d.send(), went.length]; most = 50; d.refresh(); check('composer: a limit of the app', [over, B.send.disabled], [[true, true, false, 0], false]); most = 40;
  const not = press('ArrowUp'); d.text = ''; const yes = press('ArrowUp'); up = false; const left = press('ArrowUp'); check('composer: arrow up in an empty field', [not, yes, left, said], [false, true, false, ['up', 'up']]);
  const shape = () => d.node.dataset.layout; d.text = 'one line'; const one = shape(); d.text = 'words that need more than one line beside the buttons here'; const two = shape(); d.text = 'one line'; const again = shape(); d.text = 'a\nb'; const lines = shape(); host.style.width = '290px'; await tick(60); check('composer: one line until it needs a second', [one, two, again, lines, shape()], ['line', 'stack', 'line', 'stack', 'stack']); d.text = '';
  B.attach.click(); d.files.have([{ name: 'h', result: 'H' }]); d.take([f('p'), f('q'), f('r')]); await tick(); const first = [chips(), B.send.disabled]; wait.p.ok('P'); wait.q.no(new Error('made up')); await tick(); check('composer: a dialog of the app, its own look of a file, none over the number, a failed one goes', [heard.splice(0), first, chips(), B.send.disabled], [['dialog', 'r count'], [['done H', 'sending p', 'sending q'], true], ['done H', 'done P'], false]);
  $$('.x')[0].focus(); $$('.x')[0].click(); const next = w.document.activeElement === $$('.x')[0]; $$('.x')[0].click(); check('composer: ... taken away, the focus goes on and back to the field', [next, w.document.activeElement === d.field, heard.splice(0)], [true, true, ['-H', '-P']]);
  const long = 'word '.repeat(12), e = new w.Event('paste', { bubbles: true, cancelable: true }); e.clipboardData = { files: [], getData: () => long }; d.text = 'intro '; d.focus(); d.field.setSelectionRange(6, 6); d.field.dispatchEvent(e); d.insert(long); const act = $$('.ui-toast__action').pop(); act.click(); await tick(); check('composer: a long paste can become a file', [e.defaultPrevented, act.textContent, d.text, chips()], [false, 'Attach as text', 'intro ', ['sending pasted-text.txt']]);
  d.destroy(); host.innerHTML = ''; host.style.width = width; }

  /* ---- Difference view ---- */
  await open('<div id="h" style="width: 760px"></div><pre data-ui-diff data-title="p">-a\n+b</pre>', ['menus', 'diff']);
  const D = UI.diff.sums, whole = (f) => { const a = [], b = []; f.blocks.forEach((x) => { for (let q = 0; q < (x.same ? x.n : x.na); q++) a.push(f.A[x.a + q]); for (let q = 0; q < (x.same ? x.n : x.nb); q++) b.push(f.B[x.b + q]); }); return [a.join('\n'), b.join('\n')]; };
  { let r = 7; const rnd = (n) => { r = (r * 1103515245 + 12345) & 0x7fffffff; return (r >> 8) % n; }; let wrong = 0;
    for (let q = 0; q < 200; q++) {
      const a = Array.from({ length: rnd(40) }, () => 'l' + rnd(q % 3 ? 9 : 90)), b = a.flatMap((x) => [[], ['n' + rnd(5), x], [x + '!'], [x], [x], [x]][rnd(6)]), f = D.compare(a.join('\n'), b.join('\n')), g = whole(f);
      if (g[0] !== a.join('\n') || g[1] !== b.join('\n') || !f.blocks.every((x) => !x.same || f.A.slice(x.a, x.a + x.n).join() === f.B.slice(x.b, x.b + x.n).join())) wrong++;
      const p = D.parse(D.patchOf([f])); if ((f.added || f.removed) && (p.length !== 1 || p[0].added < f.added)) wrong++;
    }
    check('diff: both texts can be put together again from what it finds', wrong, 0); }
  check('diff: the shortest answer', D.compare('a\nb\nc\nd', 'a\nx\nc\nd\ne').blocks, [{ same: true, a: 0, b: 0, n: 1 }, { a: 1, na: 1, b: 1, nb: 1 }, { same: true, a: 2, b: 2, n: 2 }, { a: 4, na: 0, b: 4, nb: 1 }]);
  check('diff: words, and letters where there are no blanks', [D.wordsOf('slope is 2.5 now', 'slope is 2.75 now'), D.wordsOf('月曜日に', '金曜日に'), D.wordsOf('all other', 'words here')], [[[[9, 12]], [[9, 13]]], [[[0, 1]], [[0, 1]]], null]);
  check('diff: a patch as text', D.patchOf([D.compare('a\nb\n', 'a\nc', { title: 'x' })]), '--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n a\n-b\n+c\n\\ No newline at end of file\n');
  { const g = D.parse('diff --git a/o.txt b/n.txt\nsimilarity index 90%\nrename from o.txt\nrename to n.txt\n--- a/o.txt\n+++ b/n.txt\n@@ -9,2 +9,2 @@ top\n--- gone\n+++ came\n same\ndiff --git a/z b/z\nnew file mode 100644\n--- /dev/null\n+++ b/z\n@@ -0,0 +1 @@\n+one\ndiff --git a/p.png b/p.png\nBinary files a/p.png and b/p.png differ\n');
    check('diff: a patch of several files, with lines that look like heads', g.map((f) => [f.from, f.to, f.added, f.removed, f.notes]), [['o.txt', 'n.txt', 1, 1, []], ['', 'z', 1, 0, ['new']], ['p.png', 'p.png', 0, 0, ['binary']]]);
    check('diff: ... and its line numbers', [g[0].A[0], g[0].numA, g[0].numB, g[1].numB], ['-- gone', [9, 10], [9, 10], [1]]); }
  check('diff: a patch without line numbers', D.parse('--- a/x\n+++ b/x\n@@\n a\n-b\n+c\n@@ def f():\n-d\n').map((f) => [f.added, f.removed, f.blocks.filter((x) => x.head !== undefined).map((x) => x.head)]), [[1, 2, ['', 'def f():']]]);
  check('diff: a patch that was in the page', [$('pre').hidden, $('pre + div .ui-diff__name').textContent, $$('pre + div td[data-kind="add"].ui-diff__text').length], [true, 'p', 1]);

  { const h = $('pre + div'), cells = () => [...h.querySelectorAll('.ui-diff__n, .ui-diff__cn')].filter((n) => n.getClientRects().length).length, w2 = () => Math.round(h.querySelector('.ui-diff__text').offsetWidth / h.querySelector('.ui-diff__table').offsetWidth * 100), p2 = UI.diff.of(h); h.style.width = '700px'; await tick(60);
    const one = [cells(), w2()]; p2.view = 'side'; check('diff: no line numbers known, no columns for them', [one, cells(), w2()], [[0, 100], 0, 50]);
    p2.set({ patch: '--- a/x\n+++ b/x\n@@ -1 +1 @@\n-a\n+b\n', view: 'one' }); check('diff: ... with numbers there are', cells() > 0, true); }
  const olds = Array.from({ length: 60 }, (_, n) => 'line ' + n), news = olds.slice(); news[5] = 'line five <b>'; news[50] = 'line 50 more'; news.splice(51, 0, 'and one');
  const df = UI.diff($('#h'), { before: olds.join('\n'), after: news.join('\n') }), texts = (q) => $$('#h ' + q).map((n) => n.textContent), folds = () => texts('.ui-diff__all');
  check('diff: counts, folds, text as text', [df.added, df.removed, folds(), texts('.ui-diff__text[data-kind="add"]'), $$('#h td b').length], [3, 2, ['Unchanged lines: 38', 'Unchanged lines: 6'], ['line five <b>', 'line 50 more', 'and one'], 0]);
  check('diff: words marked within the line', [texts('del'), texts('ins')], [['5'], ['five <b>', ' more']]);
  $$('#h .ui-diff__gap .ui-btn')[0].click(); const twenty = folds(); $$('#h .ui-diff__all')[0].click();
  check('diff: 20 lines more, then all of them', [twenty, folds()], [['Unchanged lines: 18', 'Unchanged lines: 6'], ['Unchanged lines: 6']]);
  df.view = 'side'; const four = $$('#h tr').filter((n) => n.children.length === 4 && n.querySelector('[data-kind="add"].ui-diff__text'));
  check('diff: side by side the new line stands beside the old', four.map((n) => [n.children[1].textContent, n.children[3].textContent]), [['line 5', 'line five <b>'], ['line 50', 'line 50 more'], ['', 'and one']]);
  df.next(); df.next(); check('diff: from change to change', $('#h [data-ui-at]').textContent, 'line 50line 50 more');
  $('#h').style.width = '400px'; await until(() => $$('#h .ui-diff__table[data-view="one"]').length === 1); check('diff: one column where it is narrow', $$('#h .ui-segmented').length, 0);
  df.set({ before: 'a', after: 'a' }); check('diff: nothing changed', $('#h .ui-diff__none').textContent, 'No differences');
  df.set({ before: '', after: Array.from({ length: 20000 }, (_, n) => 'row ' + n).join('\n'), height: 300 }); await tick(100);
  const some = () => $$('#h .ui-diff__text').length, top = some(); $('#h .ui-diff__body').scrollTop = 200000; await until(() => /row 9\d\d\d/.test(texts('.ui-diff__text').join(' ')));
  check('diff: of twenty thousand lines only those near are drawn', [top < 400, some() < 500, $$('#h tbody').length > 300], [true, true, true]); df.destroy();

  /* ---- Approvals ---- */
  await open('<button id="b">b</button><div id="h" style="width: 700px"></div>', ['menus', 'diff', 'approvals']);
  let said = [], reply = null, over = [];
  const ap = UI.approvals($('#h'), { onAnswer: (r, a) => { said.push([r.id, a]); return reply; }, onExpire: (r) => over.push(r.id) }), box = (id) => $('#h [id$="-' + id + '"].ui-approval'), hit = (id, act) => box(id).querySelector('[data-act="' + act + '"]');
  $('#b').focus();
  ap.add({ id: 'x', tool: 'shell', title: 'Run <b>it</b>', command: 'rm -r "<i>a</i>"', args: { n: 2, deep: { k: [1] } } }); ap.add({ id: 'y', tool: 'write', diff: '-a\n+b' }); ap.add({ id: 'z', tool: 'send', scopes: ['once', { id: 'task', label: 'For this task' }], danger: true });
  check('approvals: all as text, no focus taken', [box('x').querySelectorAll('b, i').length, box('x').querySelector('.ui-approval__command').textContent, [...box('x').querySelectorAll('dd')].map((n) => n.textContent), d.activeElement.id], [0, 'rm -r "<i>a</i>"', ['2', '{\n  "k": [\n    1\n  ]\n}'], 'b']);
  check('approvals: a change is drawn as one', box('y').querySelectorAll('.ui-diff td[data-kind="add"].ui-diff__text').length, 1);
  check('approvals: several wait', [ap.waiting, $('.ui-approvals__bar strong').textContent, [...box('z').querySelectorAll('.ui-approval__acts > .ui-btn')].map((n) => n.textContent)], [3, 'Waiting for you: 3', ['Allow once', 'For this task']]);
  let done; reply = new Promise((ok) => { done = ok; }); box('x').focus(); key('y'); key('y'); hit('x', 'allow-always').click(); const during = [said.length, box('x').dataset.uiState, hit('x', 'allow-once').getAttribute('aria-busy'), hit('x', 'deny').disabled]; done({ by: 'Mara' }); await tick();
  check('approvals: Y allows once, and only once', [during, said, ap.items[0].state, ap.items[0].by], [[1, 'waiting', 'true', true], [['x', { allow: true, scope: 'once' }]], 'allowed', 'Mara']);
  check('approvals: the next that waits has the focus', d.activeElement === box('y'), true);
  reply = null; key('q'); hit('y', 'why').click(); const wf = d.activeElement; wf.value = 'later y'; key('y'); key('Enter', { isComposing: true }); const early2 = said.length; reply = Promise.reject(new Error('made up')); key('Enter'); await tick();
  check('approvals: an answer that did not get through can be given again, the reason stays, and it says why', [early2, box('y').dataset.uiState, box('y').querySelector('[role=alert]').textContent, box('y').querySelector('textarea').value], [1, 'waiting', 'The answer did not get through. Try again. made up', 'later y']);
  reply = null; box('y').querySelector('textarea').focus(); key('Enter'); await tick(); check('approvals: no, with a reason', [said[2], ap.items[1].state, box('y').querySelector('.ui-approval__reason').textContent], [['y', { allow: false, reason: 'later y' }], 'denied', 'later y']);
  reply = new Promise((ok) => { done = ok; }); hit('z', 'allow-task').click(); ap.update('z', { state: 'denied', by: 'Odo' }); done(); await tick(); check('approvals: an answer from elsewhere wins', [ap.items[2].state, ap.items[2].by, ap.waiting], ['denied', 'Odo', 0]);
  { const line = (r) => { ap.add(Object.assign({ id: 'l', state: 'allowed', scope: 'once' }, r)); const el = box('l'), out = [el.querySelector('.ui-approval__title'), el.querySelector('.ui-approval__tool'), el.querySelector('.ui-approval__about')].map((n) => (n ? n.textContent : '')); ap.remove('l'); return out; };
    check('approvals: answered, it says what came of it and asks nothing', [line({ tool: 'Bash', title: 'Allow Bash?', command: 'npm test\nls' }), line({ tool: 'sh', title: 'Run it', scope: 'always' }), line({ tool: 'sh', state: 'denied' }), line({ tool: 'Read', title: 'Allow Read?', scope: 'always', scopes: ['once', { id: 'always', label: 'For the rest of this task' }] }), line({ tool: 'sh', title: 'Allow it?', state: 'expired', titleDone: 'Nobody was there' })],
      [['Allowed: Bash', '', 'npm test'], ['Always allowed from now on: Run it', 'sh', ''], ['Not allowed: sh', '', ''], ['Allowed: Read', '', ''], ['Nobody was there', '', '']]); }
  reply = null; said = []; ap.add({ id: 'p', tool: 'p', expires: Date.now() + 250 }); ap.add({ id: 'q', tool: 'q', answer: false }); ap.add({ id: 'r', tool: 'r' }); ap.add({ id: 's', tool: 's' });
  await until(() => over.length === 1, 3000); check('approvals: time runs out', [over, ap.items.find((x) => x.id === 'p').state, box('q').querySelectorAll('button').length], [['p'], 'expired', 0]);
  $('.ui-approvals__bar .ui-btn').click(); await tick(); check('approvals: all at once, but not those one may only see', [said.map((x) => x[0]), ap.waiting], [['r', 's'], 0]); ap.destroy();

  /* ---- Reactions ---- */
  await open('<div style="height: 300px"></div><div id="h"></div>', ['layers', 'menus', 'lists', 'picker', 'reactions']);
  let felt = [], keptAs = null; const up2 = '\u{1F44D}', party = '\u{1F389}', re = UI.reactions($('#h'), { items: [{ emoji: up2, count: 5, mine: true, who: ['Odo', 'Lena'] }, { emoji: party, who: ['Ivo'] }], onChange: (e, on) => { felt.push([e, on]); return keptAs; } });
  const pill = (e) => $('#h [data-emoji="' + e + '"]'), told2 = () => $$('#h .ui-reaction[data-emoji]').map((n) => n.dataset.emoji + n.textContent.slice(n.dataset.emoji.length) + n.getAttribute('aria-pressed'));
  check('reactions: counts, mine, and who it was', [told2(), pill(up2).getAttribute('aria-label')], [[up2 + '5true', party + '1false'], up2 + ' 5: You, Odo, Lena, and 2 more']);
  pill(up2).click(); pill(party).click(); check('reactions: a press leaves or joins', [told2(), felt], [[up2 + '4false', party + '2true'], [[up2, false], [party, true]]]);
  $('.ui-reactions__add').click(); await tick(); const firstOne = d.activeElement.getAttribute('aria-label'); key('ArrowRight'); const heart = d.activeElement; heart.click(); await tick(50);
  check('reactions: the quick chooser', [firstOne, told2()[2], d.activeElement.className, $('.ui-reactions__add').getAttribute('aria-expanded')], [up2, '\u2764\uFE0F1true', 'ui-reaction ui-reactions__add', 'false']);
  await until(() => !$('.ui-reactions__quick')); $('.ui-reactions__add').click(); await tick(); $('.ui-reactions__quick').lastChild.click(); await tick(); const cells = $$('.ui-reactions__all .ui-picker__item'); check('reactions: all of them, with the focus on the first', [cells.length, new Set(cells.map((n) => n.dataset.id)).size, d.activeElement === cells[0]], [72, 72, true]);
  cells.find((n) => n.dataset.id === '\u{1F680}').click(); await tick(50); check('reactions: ... and one of them taken', told2()[3], '\u{1F680}1true');
  pill('\u{1F680}').focus(); pill('\u{1F680}').click(); check('reactions: the last one takes the pill, the focus stays in the row', [told2().length, $('#h').contains(d.activeElement)], [3, true]);
  keptAs = Promise.reject(new Error('made up')); pill(up2).click(); const shown2 = told2()[0]; await tick(); check('reactions: what was not saved is taken back', [shown2, told2()[0]], [up2 + '5true', up2 + '4false']); keptAs = null;
  pill(up2).dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 320 })); check('reactions: who it was as a list', $$('.ui-menu--made [role=menuitem]').map((n) => n.textContent), ['Odo', 'Lena', '2 more']); UI.menu.current.close(); re.destroy();
};
