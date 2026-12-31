/* GENERATED part ui-lanes.js: ThemeForge 2.6.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 6b6c512c2465e28b */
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

  const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

  // The lanes with one card somewhere else; the very same list when that is where it is. Lanes that did not change stay the same objects.
  function placed(all, id, to, index) {
    const from = all.find((l) => l.cards.some((c) => c.id === id)), card = from.cards.find((c) => c.id === id), was = from.cards.indexOf(card);
    const rest = all.find((l) => l.id === to).cards.filter((c) => c !== card), n = index === undefined ? rest.length : Math.max(0, Math.min(index, rest.length));
    if (from.id === to && was === n) return all;
    return all.map((l) => {
      if (l.id === to) return Object.assign({}, l, { cards: rest.slice(0, n).concat(card, rest.slice(n)) });
      return l === from ? Object.assign({}, l, { cards: l.cards.filter((c) => c !== card) }) : l;
    });
  }

  const initials = (name) => String(name || '').trim().split(/\s+/).map((w) => [...w][0] || '').slice(0, 2).join('').toUpperCase();
  const tone = (n) => (n ? { '--ui-lanes-tone': `var(--cat-${Number(n)})` } : {});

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

    /* ---- What a card shows ---- */
    const label = (l) => { const x = typeof l === 'string' ? { text: l } : l; return node('span', { class: 'ui-badge ui-lanes__label' + (x.kind ? ' ui-badge--' + x.kind : ''), style: tone(x.colour) }, x.colour && node('i', { class: 'ui-lanes__dot' }), x.text); };
    const sign = (m) => { const x = typeof m === 'string' ? { text: m } : m; return node('span', { class: 'ui-lanes__sign', 'data-kind': x.kind, title: x.label }, x.icon && UI.icon(x.icon), x.label && node('span', { class: 'ui-visually-hidden', text: x.label + ' ' }), x.text); };
    const person = (p) => { const x = typeof p === 'string' ? { name: p } : p; return x.image ? node('img', { class: 'ui-avatar ui-avatar--sm', src: x.image, alt: x.name, title: x.name, loading: 'lazy' }) : node('span', { class: 'ui-avatar ui-avatar--sm', role: 'img', 'aria-label': x.name, title: x.name, text: initials(x.name) }); };

    function face(card) {
      const mine = o.card && o.card(Object.assign({}, card));
      if (mine) return [mine];
      return [
        card.image && node('img', { class: 'ui-lanes__image', src: card.image, alt: '', loading: 'lazy', draggable: 'false' }),
        card.labels && card.labels.length > 0 && node('div', { class: 'ui-lanes__labels' }, card.labels.map(label)),
        node('div', { class: 'ui-lanes__title', dir: 'auto', text: card.title || '' }),
        card.text && node('div', { class: 'ui-lanes__text', dir: 'auto', text: card.text }),
        ((card.meta && card.meta.length > 0) || (card.people && card.people.length > 0)) && node('div', { class: 'ui-lanes__foot' }, (card.meta || []).map(sign), card.people && node('span', { class: 'ui-lanes__people' }, card.people.map(person)))
      ];
    }

    const menuOf = (id) => {
      const card = cardOf(id), lane = holder(id), others = all.filter((l) => l !== lane), extra = o.menu ? o.menu(Object.assign({}, card)) : [];
      if (o.readOnly) return extra;
      return [o.onOpen && { label: t('viewerOpen', host), icon: 'maximize-2', run: () => opens(id) }, { label: t('lanesRename', host), icon: 'pencil', keys: 'f2', run: () => rename(id) },
        others.length > 0 && { label: t('lanesTo', host), icon: 'arrow-right', items: others.map((l) => ({ label: l.title, hint: t('lanesCount', host, { count: l.cards.length }), run: () => { move(id, l.id); focus(id, !narrow); } })) }]
        .concat(extra, ['-', { label: t('boardRemove', host), icon: 'trash', danger: true, keys: 'delete', run: () => remove(id) }]).filter(Boolean);
    };
    const opens = (id) => { const c = cardOf(id); if (o.onOpen) o.onOpen(Object.assign({}, c), holder(id).id); else if (!o.readOnly) rename(id); };
    /* ---- On the page ----
       Lanes and cards keep their elements as long as they are there, so that a field, the focus and the place scrolled to survive. */
    const columns = new Map(), drawn = new Map(), current = new Map();      // current: the card of each lane that Tab stops at
    let before = null;             // where the cards were, looked at before a drop puts one elsewhere

    function look() { before = new Map(); drawn.forEach((d, id) => { before.set(id, { r: d.li.getBoundingClientRect(), list: d.li.parentNode }); }); }

    function column(lane) {
      const title = node('h3', { class: 'ui-lanes__name', dir: 'auto' }), number = node('span', { class: 'ui-count', 'aria-hidden': 'true' });
      const list = node('ul', { class: 'ui-lanes__cards', role: 'list', 'data-lane': lane.id });
      const button = (cls, icon, run) => node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm ' + cls, type: 'button', on: { click: run } }, UI.icon(icon));
      const more = o.laneMenu && button('ui-lanes__lane-menu', 'ellipsis', (e) => UI.menu(o.laneMenu(value().find((l) => l.id === lane.id)), { at: e.currentTarget }));
      const folds = button('ui-lanes__fold', 'chevron-left', () => { fold(lane.id, true); c.open.focus(); });
      const plus = o.add && !o.readOnly && node('button', { class: 'ui-lanes__add', type: 'button', on: { click: () => (typeof o.add === 'function' ? o.add(lane.id) : write(lane.id)) } }, UI.icon('plus'), node('span'));
      const names = node('span', { class: 'ui-lanes__name', dir: 'auto' }), number2 = node('span', { class: 'ui-count', 'aria-hidden': 'true' });
      const open = node('button', { class: 'ui-lanes__open', type: 'button', 'aria-expanded': 'false', on: { click: () => { fold(lane.id, false); folds.focus(); } } }, UI.icon('chevron-right'), number2, names);
      const head = node('div', { class: 'ui-lanes__head' }, title, number, more, folds), body = node('div', { class: 'ui-lanes__body' }, head, list);
      const foot = plus && node('li', { class: 'ui-lanes__last' }, plus);
      const el = node('section', { class: 'ui-lanes__lane', 'data-lane': lane.id }, open, body);
      const tab = node('button', { class: 'ui-tab ui-lanes__tab', type: 'button', 'data-lane': lane.id, on: { click: () => show(lane.id) } }, node('span', { dir: 'auto' }), node('span', { class: 'ui-count' }));
      const c = { el, list, tab, open, plus, foot, stop() { if (c.sort) c.sort.destroy(); c.sort = null; } };
      c.paint = (l) => {
        const total = l.cards.length, words = t('lanesCount', host, { count: total });
        const folded = shut.has(l.id) && !narrow;
        [title, names, tab.firstChild].forEach((n) => { n.textContent = l.title; }); [number, number2, tab.lastChild].forEach((n) => { n.textContent = UI.formatNumber ? UI.formatNumber(total) : total; });
        el.setAttribute('aria-label', `${l.title}, ${words}`); [el, tab].forEach((n) => { if (l.colour) n.style.setProperty('--ui-lanes-tone', tone(l.colour)['--ui-lanes-tone']); n.toggleAttribute('data-ui-tone', !!l.colour); });
        el.toggleAttribute('data-ui-folded', folded); head.hidden = narrow && !more; body.hidden = folded; open.hidden = !folded; folds.hidden = narrow;
        folds.setAttribute('aria-label', t('lanesFold', host, { name: l.title })); folds.title = t('lanesFold', host, { name: l.title }); open.setAttribute('aria-label', `${l.title}, ${words}`); open.title = t('lanesUnfold', host, { name: l.title });
        if (more) more.setAttribute('aria-label', t('lanesMore', host, { name: l.title }));
        if (plus) plus.lastChild.textContent = t('lanesAdd', host);
        list.dataset.empty = t('lanesEmpty', host); list.toggleAttribute('data-ui-empty', !total);
        // A list that is folded away has no place on the page, so nothing may be dropped into it: the lane itself takes it.
        if (folded || o.readOnly) c.stop(); else if (!c.sort) c.sort = sorts(l.id, list);
      };
      return c;
    }

    function cardNode(card) {
      const box = node('div', { class: 'ui-lanes__card', role: 'group', tabindex: '-1', 'aria-describedby': o.readOnly ? null : hint.id });
      const li = node('li', { class: 'ui-lanes__item', 'data-id': card.id }, box);
      const more = (!o.readOnly || o.menu) && node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm ui-lanes__more', type: 'button', tabindex: '-1', on: { click: (e) => { const list = menuOf(card.id); if (list.length) UI.menu(list, { at: e.currentTarget }); } } }, UI.icon('ellipsis'));
      const d = { li, box, more, card: null };
      d.paint = (c) => {
        if (d.writing || (d.card && same(d.card, c))) { d.card = c; return; }        // somebody writes in it: later
        d.card = c;
        const held = more && doc.activeElement === more;
        box.replaceChildren(...[...face(c), more].filter(Boolean));
        if (held) more.focus({ preventScroll: true });
        box.setAttribute('aria-label', c.title || '');
        box.toggleAttribute('data-ui-press', !!o.onOpen);
        if (more) more.setAttribute('aria-label', t('lanesMore', host, { name: c.title || '' }));
      };
      return d;
    }

    // Children in this order; those that stand right are not touched, for an element that is moved loses the focus.
    function order(parent, want) { want.forEach((n, i) => { if (parent.children[i] !== n) parent.insertBefore(n, parent.children[i] || null); }); }

    function stopsAt(lane) {
      const has = (id) => lane.cards.some((c) => c.id === id), id = has(current.get(lane.id)) ? current.get(lane.id) : lane.cards[0] && lane.cards[0].id;
      lane.cards.forEach((c) => { const d = drawn.get(c.id), on = c.id === id ? '0' : '-1'; d.box.tabIndex = on; if (d.more) d.more.tabIndex = on; });
    }

    function draw() {
      if (!before) look();
      const was = before, held = root.contains(doc.activeElement) ? doc.activeElement : null;
      before = null;
      narrow = root.clientWidth > 0 && root.clientWidth < o.narrow;
      root.toggleAttribute('data-ui-narrow', narrow);
      root.setAttribute('aria-label', o.label || t('boardLabel', host)); tabs.setAttribute('aria-label', o.label || t('boardLabel', host)); hint.textContent = t('lanesHint', host);
      columns.forEach((c, id) => { if (!laneOf(id)) { c.stop(); c.el.remove(); c.tab.remove(); columns.delete(id); } });
      drawn.forEach((d, id) => { if (!cardOf(id)) { d.li.remove(); drawn.delete(id); } });
      all.forEach((lane) => {
        if (!columns.has(lane.id)) columns.set(lane.id, column(lane));
        columns.get(lane.id).paint(lane);
        lane.cards.forEach((c) => { if (!drawn.has(c.id)) drawn.set(c.id, cardNode(c)); drawn.get(c.id).paint(c); });
        order(columns.get(lane.id).list, lane.cards.map((c) => drawn.get(c.id).li).concat(columns.get(lane.id).foot || []));
        stopsAt(lane);
      });
      order(strip, all.map((l) => columns.get(l.id).el)); order(tabs, all.map((l) => columns.get(l.id).tab));
      if (held && doc.activeElement !== held && root.contains(held)) held.focus({ preventScroll: true });
      if (!laneOf(at)) at = all[0] ? all[0].id : '';
      marks(); glide(was);
    }

    function glide(was) {
      if (!was.size || UI.still() || !root.getClientRects().length) return;
      const css = global.getComputedStyle(root), ms = parseFloat(css.getPropertyValue('--dur-base')) || 180, how = { duration: ms, easing: css.getPropertyValue('--ease-standard').trim() || 'ease' };
      const moves = [];
      drawn.forEach((d, id) => {
        const old = was.get(id), r = d.li.getBoundingClientRect();
        if (!r.width) return;
        if (!old || old.list !== d.li.parentNode) moves.push([d.li, [{ opacity: .3, scale: '.96' }, { opacity: 1, scale: '1' }]]);
        else { const dy = old.r.top - r.top; if (Math.abs(dy) > 1 && old.r.width) moves.push([d.li, [{ translate: `0 ${dy}px` }, { translate: '0 0' }]]); }
      });
      if (moves.length < 200) moves.forEach(([n, frames]) => n.animate(frames, how));
    }

    function focus(id, scroll = true) {
      const d = drawn.get(id); if (!d) return;
      const lane = holder(id); if (shut.has(lane.id) && !narrow) { columns.get(lane.id).open.focus(); return; }
      current.set(lane.id, id); stopsAt(lane);
      if (scroll) { if (narrow && lane.id !== at) show(lane.id); d.box.focus({ preventScroll: true }); d.li.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    }

    /* On a phone: one lane at a time. A swipe goes to the next one, the names above go to any. */
    function marks() { all.forEach((l) => { const b = columns.get(l.id).tab; if (l.id === at) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
    function show(id, now) {
      const c = columns.get(id); if (!c) return;
      if (!narrow) { fold(id, false); c.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); return; }
      at = id; marks(); keep(); c.tab.scrollIntoView({ block: 'nearest', inline: 'center' });
      const a = c.el.getBoundingClientRect(), b = strip.getBoundingClientRect(), pad = parseFloat(global.getComputedStyle(strip).scrollPaddingInlineStart) || 0;
      const rtl = global.getComputedStyle(root).direction === 'rtl';
      strip.scrollBy({ left: rtl ? a.right - b.right + pad : a.left - b.left - pad, behavior: now || UI.still() ? 'instant' : 'smooth' });
    }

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

    /* ---- Writing: a new card, another title ---- */
    const composing = (e) => e.isComposing || e.keyCode === 229;       // an input method still at work: its Enter is not ours

    function field(value, words, { save, leave }) {
      const f = node('textarea', { class: 'ui-textarea ui-textarea--auto ui-lanes__field', rows: '2', 'aria-label': words, placeholder: words, enterkeyhint: 'done', dir: 'auto' });
      f.value = value;
      f.addEventListener('keydown', (e) => {
        if (composing(e)) { e.stopPropagation(); return; }
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save(); } else if (e.key === 'Escape') { e.preventDefault(); leave(); } else if (e.key === 'Tab') return;
        e.stopPropagation();
      });
      return f;
    }

    // The field stays open for the next card. One that is left empty goes by itself; words that were not added stay.
    function write(id) {
      const c = columns.get(id);
      if (!c || o.readOnly) return;
      if (narrow) show(id); else fold(id, false);
      if (c.form) { c.form.querySelector('textarea').focus(); return; }
      const close = (back) => { if (!c.form) return; const form = c.form; c.form = null; form.remove(); if (c.plus) { c.plus.hidden = false; if (back) c.plus.focus(); } };
      const save = () => { const title = f.value.trim(); if (!title) { close(true); return; } add(id, { title }); f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.focus({ preventScroll: true }); c.list.scrollTop = c.list.scrollHeight; c.form.scrollIntoView({ block: 'nearest' }); };
      const f = field('', t('lanesNew', host), { save, leave: () => close(true) });
      c.form = node('form', { class: 'ui-lanes__form', on: { submit: (e) => { e.preventDefault(); save(); } } }, f,
        node('div', { class: 'ui-lanes__form-foot' }, node('button', { class: 'ui-btn ui-btn--primary ui-btn--sm', text: t('pickerAdd', host) }), node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', text: t('cancel', host), on: { click: () => close(true) } })));
      c.form.addEventListener('focusout', (e) => { if (!f.value.trim() && c.form && !c.form.contains(e.relatedTarget)) close(false); });
      if (c.plus) { c.plus.hidden = true; c.foot.append(c.form); } else c.list.after(c.form);
      f.focus();
    }

    function rename(id) {
      const d = drawn.get(id);
      if (!d || d.writing || o.readOnly) return;
      let open = true;
      const title = d.box.querySelector('.ui-lanes__title'), was = d.card.title || '';
      const end = (save, back = true) => { if (!open) return; open = false; d.writing = false; d.card = null; const text = f.value.trim(), c = cardOf(id); if (!c) return; if (!(save && text && text !== was && update(id, { title: text }))) d.paint(c); if (back) focus(id); };
      const f = field(was, t('lanesNew', host), { save: () => end(true), leave: () => end(false) });
      d.writing = true;
      if (title) title.replaceWith(f); else d.box.replaceChildren(f);
      f.addEventListener('blur', () => end(true, false));
      f.focus(); f.select();
    }
    /* ---- Mouse, finger and keys ----
       The dragging is that of the part lists. Folded lanes, and on a phone the names above, take a card too. */
    function sorts(id, list) {
      return UI.sortable(list, {
        group: own, items: ':scope > .ui-lanes__item', id: (li) => li.dataset.id, name: (li) => (cardOf(li.dataset.id) || {}).title || '',
        onto: `#${own} .ui-lanes__lane[data-ui-folded], #${own} .ui-lanes__tab`, filter: (_li, n) => n.classList.contains('ui-lanes__cards') || n.dataset.lane !== id,
        onDrop: (e) => { move(e.id, e.target.dataset.lane); },
        onChange: (e) => { if (e.to === list) move(e.id, id, e.index); }
      });
    }
    let pressed = null;           // the pointer is followed by the list from the press on, so the click names the list
    const itemAt = (n) => { const li = n.closest && n.closest('.ui-lanes__item'); return li && root.contains(li) ? li.dataset.id : null; };
    root.addEventListener('pointerdown', (e) => { pressed = itemAt(e.target); }, true);
    root.addEventListener('pointerup', () => { if (doc.documentElement.hasAttribute('data-ui-dragging')) look(); }, true);
    const click = (e, run) => {
      const id = itemAt(e.target) || (e.target.classList.contains('ui-lanes__cards') ? pressed : null);
      if (!id || e.target.closest('button, a[href], input, textarea, select, label, summary, [contenteditable]')) return;
      focus(id); run(id);
    };
    root.addEventListener('click', (e) => click(e, (id) => { if (o.onOpen) opens(id); }));
    root.addEventListener('dblclick', (e) => click(e, (id) => { if (!o.onOpen && !o.readOnly) rename(id); }));
    root.addEventListener('focusin', (e) => { const id = itemAt(e.target); if (id) { const lane = holder(id); if (lane && current.get(lane.id) !== id) { current.set(lane.id, id); stopsAt(lane); } } });

    root.addEventListener('keydown', (e) => {
      if (composing(e) || e.target.closest('input, textarea, select, [contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey, low = e.key.toLowerCase(), id = itemAt(e.target), done = () => { e.preventDefault(); e.stopPropagation(); };
      if (mod && !e.altKey && (low === 'z' || low === 'y') && !o.readOnly) { done(); if (low === 'y' || e.shiftKey) redo(); else undo(); return; }
      if (!id || mod || (!e.altKey && e.target !== drawn.get(id).box)) return;
      const lane = holder(id), i = lane.cards.findIndex((c) => c.id === id), rtl = global.getComputedStyle(root).direction === 'rtl';
      const side = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
      if (side) {
        // The next lane that is open; without Alt the next that has a card to stand on.
        let n = all.indexOf(lane) + side;
        while (all[n] && ((shut.has(all[n].id) && !narrow) || (!e.altKey && !all[n].cards.length))) n += side;
        done(); if (!all[n]) return;
        if (!e.altKey) focus(all[n].cards[Math.min(i, all[n].cards.length - 1)].id); else if (!o.readOnly) { move(id, all[n].id, i); focus(id); }
        return;
      }
      const last = lane.cards.length - 1, to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: last }[e.key];
      if (to !== undefined) { done(); if (to < 0 || to > last) return; if (!e.altKey) focus(lane.cards[to].id); else if (!o.readOnly) { move(id, lane.id, to); focus(id); } return; }
      if (e.altKey) return;
      if (e.key === 'Enter' || e.key === ' ') { done(); opens(id); } else if (o.readOnly) return;
      else if (e.key === 'F2') { done(); rename(id); } else if (e.key === 'Delete' || e.key === 'Backspace') { done(); remove(id); }
    }, true);

    let frame = 0;
    strip.addEventListener('scroll', () => {
      if (!narrow || frame) return;
      frame = global.requestAnimationFrame(() => {
        frame = 0; if (!narrow) return;
        const s = strip.getBoundingClientRect(), mid = s.left + s.width / 2, off = (l) => { const r = columns.get(l.id).el.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); };
        const near = all.slice().sort((a, b) => off(a) - off(b))[0];
        if (near && near.id !== at) { at = near.id; marks(); keep(); columns.get(at).tab.scrollIntoView({ block: 'nearest', inline: 'center' }); }
      });
    }, { passive: true });
    const words = () => { drawn.forEach((d) => { d.card = null; }); draw(); };
    doc.addEventListener('ui-strings', words);
    const sizes = global.ResizeObserver && new global.ResizeObserver(() => { if ((root.clientWidth > 0 && root.clientWidth < o.narrow) !== narrow) draw(); });
    if (sizes) sizes.observe(root);
    // A long press is for dragging; a finger has the button on the card.
    const stopMenu = UI.contextMenu(root, (e, n) => { const id = itemAt(n) || (n.classList.contains('ui-lanes__cards') ? itemAt(doc.elementFromPoint(e.clientX, e.clientY) || n) : null); if (!id || e.pointerType === 'touch') return null; focus(id); return menuOf(id); });
    const stops = [stopMenu, () => { if (sizes) sizes.disconnect(); doc.removeEventListener('ui-strings', words); global.cancelAnimationFrame(frame); }];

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
  UI.part('lanes', /*@version*/'2.6.3', true);
})(window);
