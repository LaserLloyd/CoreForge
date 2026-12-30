    /* ---- Columns ---- */
    const heads = [...(grid.tHead.rows.length ? grid.tHead.rows[grid.tHead.rows.length - 1].cells : [])];
    const fromHead = (h, i) => {
      const x = h.dataset, type = x.sort || x.type || 'text';
      return { key: x.key || h.textContent.trim(), label: h.textContent.trim(), type, th: h, at: i, sort: x.sort !== undefined, filter: x.filter === 'off' ? false : x.filter || x.sort !== undefined, first: x.first, always: x.always !== undefined, total: x.total, edit: x.edit !== undefined, hidden: x.hidden !== undefined, width: x.width ? Number(x.width) : undefined, choices: x.choices ? x.choices.split(/\s*,\s*/) : undefined };
    };
    const cols = (o.columns ? o.columns.map((c) => (typeof c === 'string' ? { key: c } : Object.assign({}, c))) : heads.map(fromHead));
    cols.forEach((c) => { c.type = c.type || 'text'; if (c.label === undefined) c.label = c.key; if (c.sort === undefined) c.sort = true; if (c.filter === undefined) c.filter = true; });
    const byKey = new Map(cols.map((c) => [c.key, c])), editable = cols.some((c) => c.edit), rowKeys = !editable && !!(o.onOpen || pick);
    const known = (keys) => (keys || []).filter((k) => byKey.has(k));

    /* ---- What the person has chosen: kept under the table's name ---- */
    const first = () => ({ sort: [].concat(o.sort || []).map((s) => (typeof s === 'string' ? { key: s, way: 1 } : { key: s.key, way: s.way === 'desc' || s.way < 0 ? -1 : 1 })), hidden: cols.filter((c) => c.hidden).map((c) => c.key), order: cols.map((c) => c.key), widths: {}, filters: {}, group: flag('group') || '', density: flag('density') || '' });
    const state = first();
    function take(s) {
      if (s.sort) state.sort = [].concat(s.sort).filter((x) => byKey.has(x.key)).map((x) => ({ key: x.key, way: x.way === 'desc' || x.way < 0 ? -1 : 1 }));
      if (s.hidden) state.hidden = known(s.hidden);
      if (s.order) { const had = known(s.order); state.order = had.concat(cols.map((c) => c.key).filter((k) => !had.includes(k))); }
      if (s.widths) state.widths = Object.assign({}, s.widths);
      if (s.filters) state.filters = Object.fromEntries(Object.entries(s.filters).filter(([k, f]) => byKey.has(k) && !idle(f)));
      if (s.group !== undefined) state.group = typeof s.group === 'function' || byKey.has(s.group) ? s.group : '';
      if (s.density !== undefined) state.density = s.density;
    }
    take(saved);
    function keep() { if (store) store.set(Object.assign({}, state, { group: typeof state.group === 'string' ? state.group : '' })); if (o.onState) o.onState(me.state); }
    const shownCols = () => state.order.map((k) => byKey.get(k)).filter((c) => !state.hidden.includes(c.key));

