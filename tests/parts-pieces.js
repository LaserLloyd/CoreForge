/* Checks of the part lanes. tests/runtime.html runs them with the same env as tests/parts-kit.js. */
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
};
