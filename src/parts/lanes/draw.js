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
