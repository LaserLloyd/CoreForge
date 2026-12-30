    /* ---- The frame around it ---- */
    const root = node('div', { class: 'ui-tables', 'data-ui-sticky': (flag('sticky') === 'both' ? 'head first' : flag('sticky') === false ? null : 'head'), 'data-ui-phone': phone });
    const wrap = given && given.parentElement && given.parentElement.classList.contains('ui-table-wrap') ? given.parentElement : node('div', { class: 'ui-table-wrap' });
    if (given) { (wrap.contains(given) ? wrap : given).before(root); wrap.append(given); } else { wrap.append(grid); el.append(root); }
    wrap.classList.add('ui-tables__wrap');
    const height = flag('height');
    if (height) wrap.style.maxHeight = typeof height === 'number' || /^\d+$/.test(height) ? height + 'px' : height;
    const outer = o.filter || (d.filter && doc.querySelector(d.filter)), ext = typeof outer === 'string' ? doc.querySelector(outer) : outer;
    const search = ext || (tools ? node('input', { class: 'ui-input', type: 'search', placeholder: t('tableSearch', el), 'aria-label': t('tableSearch', el) }) : null);
    const count = node('span', { class: 'ui-tables__count', role: 'status' });
    const top = tools ? node('div', { class: 'ui-tables__top' }) : null, chips = node('div', { class: 'ui-tables__chips', hidden: true }), bar = node('div', { class: 'ui-tables__bar', role: 'group', hidden: true });
    const filterable = () => cols.filter((c) => c.filter);
    function topBar() {
      if (!top) return;
      const b = (word, icon, run) => node('button', { class: 'ui-btn ui-btn--sm', type: 'button', 'aria-haspopup': 'menu', on: { click: (e) => run(e.currentTarget) } }, UI.icon(icon), t(word, el));
      if (search && !ext) { search.placeholder = t('tableSearch', el); search.setAttribute('aria-label', t('tableSearch', el)); }
      top.replaceChildren(...[search && !ext && node('div', { class: 'ui-search ui-tables__search' }, UI.icon('search'), search, node('button', { class: 'ui-search__clear', type: 'button', 'aria-label': t('clear', el) })),
        filterable().length && b('tableFilter', 'sliders-horizontal', (at) => UI.menu(filterable().map((c) => ({ label: c.label, checked: !!state.filters[c.key], run: () => ask(c) })), { at, sheet: 'phone', label: t('tableFilter', el) })),
        node('span', { class: 'ui-tables__room' }), count, ...[].concat(o.toolbar || []), b('tableView', 'columns', (at) => UI.menu(view(), { at, sheet: 'phone', label: t('tableView', el) }))].filter(Boolean));
    }
    // Everything about the look in one menu; the sorting too, for cards have no heads to press.
    function view() {
      const way = (k) => { const s = state.sort.find((x) => x.key === k); return s ? s.way : 0; };
      return [
        { label: t('tableColumns', el), icon: 'columns', items: me.columns() },
        { label: t('tableSortBy', el), icon: 'arrow-up-down', items: cols.filter((c) => c.sort).map((c) => ({ label: c.label, checked: !!way(c.key), radio: true, tail: way(c.key) ? UI.icon(way(c.key) > 0 ? 'arrow-up' : 'arrow-down') : undefined, run: () => sort(c) })) },
        !o.source && !plain && { label: t('tableGroupBy', el), icon: 'list', items: [{ label: t('tableNoGroups', el), radio: true, checked: !state.group, run: () => group('') }].concat(cols.map((c) => ({ label: c.label, radio: true, checked: state.group === c.key, run: () => group(c.key) }))) },
        { label: t('tableRows', el), icon: 'menu', items: ['compact', 'comfortable', 'spacious'].map((x) => ({ label: t('table' + x[0].toUpperCase() + x.slice(1), el), radio: true, checked: state.density === x, run: () => { state.density = state.density === x ? '' : x; keep(); look(); resize(); } })) },
        '-', { label: t('tableCopy', el), icon: 'copy', run: () => me.copy() }, { label: t('tableExport', el), icon: 'download', run: () => me.export() },
        '-', { label: t('tableReset', el), icon: 'undo-2', run: () => me.reset() }
      ].filter(Boolean);
    }
    const look = () => { if (state.density) wrap.setAttribute('data-density', state.density); else wrap.removeAttribute('data-density'); };

