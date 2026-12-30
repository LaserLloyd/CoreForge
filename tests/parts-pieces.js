/* Checks of the parts lanes and composer. tests/runtime.html runs them with the same env as tests/parts-kit.js. */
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
};
