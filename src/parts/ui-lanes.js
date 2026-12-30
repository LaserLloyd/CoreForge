/* ui-lanes.js: columns of cards that people drag from one to the next (optional part of ThemeForge; needs
   ui-components.js, ui-layers.js, ui-lists.js, ui-menus.js and ui-lanes.css). Directions: docs/parts/lanes.md

     const lanes = UIComponents.lanes(host, {
       lanes: [{ id: 'todo', title: 'To do', cards: [{ id: 'a', title: 'Order the timber' }] }, { id: 'done', title: 'Done', cards: [] }],
       onChange: (lanes, change) => save(lanes) });

   What there is lies in one list of plain objects that are never written to: a step back is the list of before. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.menu || !UI.drag || !UI.sortable) { global.console.error('ui-lanes.js needs ui-components.js, ui-layers.js, ui-lists.js and ui-menus.js of the same release before it'); return; }
  if (UI.lanes) return;
  const doc = global.document;
  const { node, t } = UI;
  const boards = new WeakMap();
  let count = 0;

  /*@include sums*/

  /* lanes(host, { lanes, label, name, card, menu, laneMenu, add, readOnly, narrow, onOpen, onChange }) */
  function lanes(host, options = {}) {
    if (boards.has(host)) return boards.get(host);
    const o = Object.assign({ lanes: [], add: true, narrow: 600 }, options);
    const own = 'ui-lanes-' + (++count), store = o.name ? UI.keep('ui-lanes:' + o.name) : null, saved = (store && store.get()) || {};
    let all = [], past = [], next = [], uid = 0, narrow = false, at = saved.at || '', toast = null;
    const shut = new Set(saved.shut || []);
    const tabs = node('nav', { class: 'ui-tabs ui-lanes__tabs' }), strip = node('div', { class: 'ui-lanes__strip' });
    const hint = node('span', { class: 'ui-visually-hidden', id: own + '-hint' });
    const root = node('div', { class: 'ui-lanes', id: own, role: 'group' }, hint, tabs, strip);
    const laneOf = (id) => all.find((l) => l.id === id), holder = (id) => all.find((l) => l.cards.some((c) => c.id === id));
    const cardOf = (id) => { const l = holder(id); return l ? l.cards.find((c) => c.id === id) : null; };
    const newId = () => { let id; do { id = 'c' + Date.now().toString(36) + (++uid); } while (cardOf(id)); return id; };
    const take = (list) => list.map((l) => Object.assign({}, l, { id: String(l.id), cards: (l.cards || []).map((c) => Object.assign({}, c, { id: c.id === undefined || c.id === null ? newId() : String(c.id) })) }));
    const value = () => all.map((l) => { const c = Object.assign({}, l, { cards: l.cards.map((x) => Object.assign({}, x)) }); if (shut.has(l.id)) c.folded = true; else delete c.folded; return c; });
    const tell = (change) => { if (o.onChange) o.onChange(value(), change); };

  /*@include face*/
  /*@include draw*/

    function commit(made, change, own = true) {
      if (made === all) return false;
      if (toast) { UI.dismissToast(toast); toast = null; }
      if (own || !past.length) past.push(all);      // else it goes with the step before, also on the way back
      next = []; all = made;
      draw(); tell(change);
      return true;
    }
    function step(from, to, kind) {
      if (!from.length) return false;
      if (toast) { UI.dismissToast(toast); toast = null; }
      to.push(all); all = from.pop();
      draw(); tell({ kind });
      return true;
    }
    const undo = () => step(past, next, 'undo'), redo = () => step(next, past, 'redo');

    function move(id, to, index) {
      const from = holder(id), lane = laneOf(to === undefined ? from && from.id : String(to));
      if (!from || !lane) return false;
      const made = placed(all, id, lane.id, index), now = made.find((l) => l.id === lane.id).cards, n = now.findIndex((c) => c.id === id);
      const done = commit(made, { kind: 'move', id, card: Object.assign({}, cardOf(id)), from: from.id, to: lane.id, oldIndex: from.cards.findIndex((c) => c.id === id), index: n });
      if (done) UI.announce(t('lanesMoved', host, { name: cardOf(id).title || '', lane: lane.title, n: n + 1, total: now.length }), root);
      return done;
    }
    function add(to, card, index) {
      const made = Object.assign({}, card), lane = laneOf(String(to));
      made.id = made.id === undefined ? newId() : String(made.id);
      const n = index === undefined ? lane.cards.length : Math.max(0, Math.min(index, lane.cards.length));
      commit(all.map((l) => (l === lane ? Object.assign({}, l, { cards: l.cards.slice(0, n).concat(made, l.cards.slice(n)) }) : l)), { kind: 'add', id: made.id, card: Object.assign({}, made), to: lane.id, index: n });
      return made.id;
    }
    function update(id, more, { step: own = true } = {}) {
      const lane = holder(String(id)), was = cardOf(String(id));
      if (!was || Object.keys(more).every((k) => same(was[k], more[k]))) return false;
      const made = Object.assign({}, was, more);
      return commit(all.map((l) => (l === lane ? Object.assign({}, l, { cards: l.cards.map((c) => (c === was ? made : c)) }) : l)), { kind: 'edit', id: made.id, card: Object.assign({}, made), to: lane.id }, own);
    }
    function remove(id) {
      const lane = holder(String(id)), card = cardOf(String(id));
      if (!card) return false;
      const n = lane.cards.indexOf(card), held = drawn.get(card.id).li.contains(doc.activeElement) || doc.activeElement === doc.body;
      commit(all.map((l) => (l === lane ? Object.assign({}, l, { cards: l.cards.filter((c) => c !== card) }) : l)), { kind: 'remove', id: card.id, card: Object.assign({}, card), from: lane.id, oldIndex: n });
      const beside = laneOf(lane.id).cards, near = beside[Math.min(n, beside.length - 1)];
      if (held) { if (near) focus(near.id); else { const b = columns.get(lane.id).el.querySelector('.ui-lanes__add'); if (b) b.focus({ preventScroll: true }); } }
      toast = UI.toast(t('lanesGone', host, { name: card.title || '' }), { action: { label: t('undo', host), onClick: () => { toast = null; undo(); focus(card.id); } } });
      return true;
    }
    function fold(id, on = !shut.has(id)) {
      if (on === shut.has(id) || !laneOf(id)) return;
      if (on) shut.add(id); else shut.delete(id);
      keep(); draw();
      if (!store) tell({ kind: 'fold', to: id, folded: on });
    }
    function keep() { if (store) store.set({ shut: [...shut], at }); }

  /*@include writing*/
  /*@include hands*/

    const me = {
      node: root,
      get lanes() { return value(); },
      // From elsewhere, as when somebody else moved a card: nothing is told, and the steps back start anew.
      set lanes(list) { all = take(list); past = []; next = []; if (!store) { shut.clear(); list.forEach((l) => { if (l.folded) shut.add(String(l.id)); }); } draw(); },
      card: (id) => { const c = cardOf(String(id)); return c ? Object.assign({}, c) : null; },
      add, update, remove, move: (id, to, index) => move(String(id), to, index),
      write: (id) => write(String(id)), rename: (id) => rename(String(id)), fold: (id, on) => fold(String(id), on), show: (id) => show(String(id)), focus: (id) => focus(String(id)),
      undo, redo, get canUndo() { return past.length > 0; }, get canRedo() { return next.length > 0; },
      destroy() { stops.forEach((f) => f()); columns.forEach((c) => c.stop()); root.remove(); boards.delete(host); }
    };
    host.append(root);
    boards.set(host, me);
    all = take(o.lanes);
    if (!saved.shut) o.lanes.forEach((l) => { if (l.folded) shut.add(String(l.id)); });
    draw();
    if (narrow && at) show(at, true);
    return me;
  }

  UI.lanes = lanes;
  UI.lanes.of = (host) => boards.get(host) || null;
  UI.lanes.sums = { placed };
  UI.part('lanes', /*@version*/'', true);
})(window);
