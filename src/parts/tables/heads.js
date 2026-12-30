    /* ---- The heads ---- */
    const colgroup = grid.querySelector('colgroup') || node('colgroup');
    if (!colgroup.isConnected) grid.prepend(colgroup);
    const ownKeys = [more && 'more', pick && 'pick'].filter(Boolean);
    let all = null, frozen = null, headNow = '';
    function headCell(c) {
      const th = c.th || node('th', { scope: 'col', title: c.hint || null });
      if (!c.made) {
        const held = plain ? [...th.childNodes] : [c.label];
        const face = c.sort ? node('button', { class: 'ui-table__sort', type: 'button', on: { click: (e) => sort(c, 0, e.shiftKey) } }, node('span', { class: 'ui-tables__label' }, held)) : node('span', { class: 'ui-tables__label' }, held);
        c.mark = node('span', { class: 'ui-tables__mark' });
        if (c.sort) face.append(c.mark);
        c.th = th; c.made = true;
        th.replaceChildren(node('span', { class: 'ui-tables__head' }, face, tools && node('button', { class: 'ui-tables__menu', type: 'button', 'aria-haspopup': 'menu', on: { click: (e) => UI.menu(headMenu(c), { at: e.currentTarget, sheet: 'phone', label: c.label }) } }, UI.icon('chevron-down'))));
        if (tools) { th.append(node('i', { class: 'ui-tables__grip', 'aria-hidden': 'true' })); hold(c, th); }
        if (c.type === 'number' && !plain) th.classList.add('num');
        th.setAttribute('data-key', c.key);
      }
      const m = th.querySelector('.ui-tables__menu');
      if (m) m.setAttribute('aria-label', t('tableMenu', el, { name: c.label }));
      if (c.sort) {
        const n = state.sort.findIndex((s) => s.key === c.key), s = state.sort[n];
        th.setAttribute('aria-sort', s ? (s.way > 0 ? 'ascending' : 'descending') : 'none');
        c.mark.replaceChildren(UI.icon(s ? (s.way > 0 ? 'arrow-up' : 'arrow-down') : 'arrow-up-down', { className: 'ui-table__sort-icon' }), ...(s && state.sort.length > 1 ? [node('small', { text: UI.formatNumber(n + 1) })] : []));
      }
      return th;
    }
    function headMenu(c) {
      const list = shownCols(), n = list.indexOf(c), s = state.sort.find((x) => x.key === c.key);
      return [
        c.sort && { label: t('tableUp', el), icon: 'arrow-up', radio: true, checked: !!s && s.way > 0, run: () => sort(c, 1) },
        c.sort && { label: t('tableDown', el), icon: 'arrow-down', radio: true, checked: !!s && s.way < 0, run: () => sort(c, -1) },
        c.sort && state.sort.length && !s && { label: t('tableThen', el), icon: 'arrow-up-down', run: () => sort(c, 0, true) },
        c.sort && '-', c.filter && { label: t('tableFilterThis', el), icon: 'sliders-horizontal', run: () => ask(c) },
        !o.source && !plain && { label: t(state.group === c.key ? 'tableNoGroups' : 'tableGroup', el), icon: 'list', run: () => group(state.group === c.key ? '' : c.key) },
        '-', n > 0 && { label: t('tableEarlier', el), icon: 'arrow-left', run: () => place(c.key, n - 1) }, n < list.length - 1 && { label: t('tableLater', el), icon: 'arrow-right', run: () => place(c.key, n + 1) },
        { label: t('tableFit', el), icon: 'maximize-2', run: () => fit(c) },
        !c.always && list.length > 1 && { label: t('tableHide', el), icon: 'eye-off', run: () => me.show(c.key, false) }
      ].filter(Boolean);
    }
    function drawHead() {
      const list = shownCols(), key = ownKeys.concat(list.map((c) => c.key)).join('\n');
      const cells = list.map(headCell);
      if (key !== headNow || !grid.tHead.rows.length) {
        headNow = key;
        if (pick && !all && pick !== 'one') { all = node('input', { class: 'ui-checkbox', type: 'checkbox', on: { change: () => choose(rowsShown().map((r) => r.id), all.checked) } }); }
        const lead = ownKeys.map((k) => node('th', { class: 'ui-tables__own', 'data-own': k, scope: 'col' }, k === 'pick' && all ? node('label', { class: 'ui-tables__tick' }, all) : null));
        const tr = plain ? grid.tHead.rows[grid.tHead.rows.length - 1] : node('tr');
        const away = plain ? cols.filter((c) => !list.includes(c)).map((c) => { headCell(c).hidden = true; return c.th; }) : [];
        cells.forEach((th) => { th.hidden = false; });
        tr.replaceChildren(...lead, ...cells, ...away);
        if (!plain) grid.tHead.replaceChildren(tr);
      }
      if (all) all.setAttribute('aria-label', t('tableAll', el));
      cells.forEach((th, i) => th.classList.toggle('ui-tables__first', i === 0));
      widths();
    }

    /* ---- Widths. As the browser has it, until a column is pulled or the rows are too many to draw: then each has its own. ---- */
    function freeze() {
      if (frozen) return;
      frozen = {};
      shownCols().forEach((c) => { frozen[c.key] = Math.ceil(c.th.getBoundingClientRect().width) || c.width || 140; });
      widths();
    }
    const widthOf = (c) => state.widths[c.key] || c.width || (frozen && frozen[c.key]) || 0;
    function widths() {
      const list = shownCols();
      if (!frozen && Object.keys(state.widths).length && grid.isConnected && list.every((c) => c.th.offsetWidth)) { freeze(); return; }
      colgroup.replaceChildren(...ownKeys.map(() => node('col', { style: { width: OWN + 'px' } })), ...list.map((c) => node('col', { style: widthOf(c) ? { width: widthOf(c) + 'px' } : {} })));
      grid.toggleAttribute('data-ui-fixed', !!frozen);
      grid.style.minWidth = frozen ? list.reduce((n, c) => n + (widthOf(c) || 140), ownKeys.length * OWN) + 'px' : '';
      root.style.setProperty('--ui-own', ownKeys.length * OWN + 'px');
    }
    function setWidth(c, px) { freeze(); state.widths[c.key] = Math.max(48, Math.round(px)); widths(); }
    // As wide as what stands in it now.
    function fit(c) {
      delete state.widths[c.key];
      const was = grid.style.minWidth;
      frozen = null; colgroup.replaceChildren(); grid.removeAttribute('data-ui-fixed'); grid.style.minWidth = 'max-content'; grid.style.width = 'auto';
      const wide = Math.ceil(c.th.getBoundingClientRect().width);
      grid.style.width = ''; grid.style.minWidth = was;
      drawHead(); setWidth(c, wide); keep(); resize();
    }
    function hold(c, th) {
      const grip = th.querySelector('.ui-tables__grip');
      let from = 0, side = 1, marker = null, to = -1;
      UI.drag(grip, { slop: 2, start: () => { freeze(); from = th.getBoundingClientRect().width; side = isRtl(th) ? -1 : 1; root.setAttribute('data-ui-pull', ''); }, move: (m) => setWidth(c, from + m.dx * side), end: () => { root.removeAttribute('data-ui-pull'); keep(); resize(); } });
      grip.addEventListener('dblclick', () => fit(c));
      grip.addEventListener('click', (e) => e.stopPropagation());
      // A head carried to another place. By finger that would be scrolling: there it is in the menu.
      UI.drag(th, {
        filter: (e) => e.pointerType === 'mouse' && !e.target.closest('.ui-tables__grip, .ui-tables__menu'), late: () => true,
        start: () => { marker = node('i', { class: 'ui-tables__marker' }); root.append(marker); th.setAttribute('data-ui-held', ''); },
        move: (m) => {
          const list = shownCols(), boxes = list.map((x) => x.th.getBoundingClientRect()), rtl = isRtl(th), w = wrap.getBoundingClientRect();
          to = boxes.filter((b) => (rtl ? m.x < b.left + b.width / 2 : m.x > b.left + b.width / 2)).length;
          const b = boxes[Math.min(to, boxes.length - 1)], after = to === boxes.length;
          const x = after !== rtl ? b.right : b.left;
          Object.assign(marker.style, { left: Math.max(w.left, Math.min(w.right, x)) - 1 + 'px', top: b.top + 'px', height: Math.min(w.bottom, global.innerHeight) - b.top + 'px' });
        },
        end: (m) => { marker.remove(); th.removeAttribute('data-ui-held'); const n = shownCols().indexOf(c); if (!m.cancelled && to >= 0) place(c.key, to > n ? to - 1 : to); to = -1; }
      });
      th.addEventListener('keydown', (e) => {
        const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key] * (isRtl(th) ? -1 : 1);
        if (!by || !e.altKey) return;
        e.preventDefault();
        if (e.shiftKey) { setWidth(c, th.getBoundingClientRect().width + by * 16); keep(); } else { const f = doc.activeElement; place(c.key, shownCols().indexOf(c) + by); f.focus(); }
      });
    }
    // Column `key` to place n among those that show.
    function place(key, n) {
      const list = shownCols().map((c) => c.key), was = list.indexOf(key);
      if (n < 0 || n >= list.length || n === was) return;
      list.splice(was, 1); list.splice(n, 0, key);
      // The hidden ones keep the neighbour they had before them.
      const out = [];
      let k = 0;
      state.order.forEach((x) => { out.push(state.hidden.includes(x) ? x : list[k++]); });
      state.order = out;
      keep(); draw();
      UI.announce(t('tableMoved', el, { name: byKey.get(key).label, n: n + 1, total: list.length }), el);
    }

