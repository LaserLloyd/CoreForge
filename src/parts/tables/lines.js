    /* ---- Which rows, in which order: `lines` ---- */
    let lines = [], shown = 0;
    const lineAt = (n) => (o.source ? { kind: 'row', rec: far.rows.get(n) || null } : lines[n]);
    const lineCount = () => (o.source ? far.total || 0 : lines.length);
    const keyAt = (n) => { const x = lineAt(n); return x.kind === 'group' ? 'g' + x.label : x.rec ? 'r' + x.rec.id : '#' + n; };
    const rowsShown = () => (o.source ? [...far.rows.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]) : lines.flatMap((x) => (x.kind === 'row' ? [x.rec] : x.open ? [] : x.rows)));
    function compute() {
      if (o.source) { shown = far.total || 0; return; }
      const want = lower(search && search.value).split(/\s+/).filter(Boolean), filters = Object.entries(state.filters).map(([k, f]) => [byKey.get(k), f]);
      let list = recs.filter((r) => want.every((w) => textOf(r).includes(w)) && filters.every(([c, f]) => fits(c, f, valueOf(r, c))));
      if (state.sort.length) {
        const say2 = collator(), by = state.sort.map((s) => [byKey.get(s.key), s.way]);
        list = list.map((r, n) => ({ r, n, k: by.map(([c]) => sorted(c, valueOf(r, c))) })).sort((a, b) => { for (let i = 0; i < by.length; i++) { const x = compare(a.k[i], b.k[i], by[i][1], say2); if (x) return x; } return a.n - b.n; }).map((x) => x.r);
      }
      shown = list.length;
      lines = [];
      if (!state.group) { list.forEach((rec) => lines.push({ kind: 'row', rec })); return; }
      const c = byKey.get(state.group), groups = new Map();
      list.forEach((r) => { const k = typeof state.group === 'function' ? String(state.group(r.row)) : words(c, valueOf(r, c)); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
      groups.forEach((rows, k) => { const open = !shut.has(k); lines.push({ kind: 'group', label: k, rows, open }); if (open) rows.forEach((rec) => lines.push({ kind: 'row', rec })); });
    }

    /* ---- Drawing one line ---- */
    const owns = (rec) => ownKeys.map((k) => {
      if (k === 'pick') return node('td', { class: 'ui-tables__own', 'data-own': k }, node('label', { class: 'ui-tables__tick' }, node('input', { class: 'ui-checkbox', type: 'checkbox', checked: chosen.has(rec.id) || null, 'aria-label': t('tablePick', el, { name: titleOf(rec) }) })));
      return node('td', { class: 'ui-tables__own', 'data-own': k }, (!plain || rec.more) && node('button', { class: 'ui-tables__open', type: 'button', 'aria-expanded': String(openRows.has(rec.id)), 'aria-label': t('tableMore', el, { name: titleOf(rec) }) }, UI.icon('chevron-right')));
    });
    const titleOf = (rec) => { const c = shownCols()[0]; return c ? words(c, valueOf(rec, c)) : rec.id; };
    function face(td, rec, c) {
      const v = valueOf(rec, c), show = c.show && c.show(rec.row, v);
      if (c.edit && c.type === 'switch') td.replaceChildren(node('input', { class: 'ui-switch', type: 'checkbox', role: 'switch', checked: (!!v && v !== 'false') || null, 'aria-label': c.label, tabindex: -1 }));
      else if (show !== undefined && show !== null && show !== false) td.replaceChildren(show.nodeType ? show : String(show));
      else td.textContent = words(c, v);
    }
    function dress(td, rec, c) {
      td.setAttribute('data-key', c.key);
      if (phone === 'cards') td.setAttribute('data-label', c.label);
      if (editable) td.tabIndex = -1;
      if (c.edit) td.setAttribute('data-ui-edit', ''); else if (editable) td.setAttribute('aria-readonly', 'true');
      if (plain && c.type === 'switch' && c.edit) face(td, rec, c);
    }
    function cellOf(rec, c, i) {
      const td = node('td', { class: ((c.type === 'number' && c.align !== 'start') || c.align === 'end' ? 'num' : '') + (i === 0 ? ' ui-tables__first' : '') + (c.type === 'text' ? '' : ' ui-tables__line') + (c.className ? ' ' + c.className : '') });
      dress(td, rec, c); face(td, rec, c);
      return td;
    }
    const wide = () => ownKeys.length + shownCols().length;
    function marks(tr, rec) {
      if (pick) { tr.setAttribute('aria-selected', String(chosen.has(rec.id))); const box = tr.querySelector('[data-own="pick"] input'); if (box) box.checked = chosen.has(rec.id); }
      const b = tr.querySelector('.ui-tables__open'); if (b) b.setAttribute('aria-expanded', String(openRows.has(rec.id)));
    }
    function moreRow(rec) {
      const cell = node('td', { colspan: wide() }), got = o.expand(rec.row, cell);
      if (got && got.then) { cell.append(node('span', { class: 'ui-spinner' }), ' ' + t('waitLoading', el)); got.then((x) => { cell.replaceChildren(x && x.nodeType ? x : String(x === undefined ? '' : x)); resize(); }, (e) => { cell.replaceChildren(UI.fault({ details: e })); resize(); }); } else if (got) cell.append(got.nodeType ? got : String(got));
      return node('tr', { class: 'ui-tables__more', 'data-ui-made': '' }, cell);
    }
    function groupRow(x) {
      const c = byKey.get(state.group), sums = shownCols().filter((k) => k.total && k !== c).map((k) => k.label + ' ' + total(k, x.rows)).join(' · ');
      return node('tr', { class: 'ui-tables__group', 'data-ui-made': '' }, node('th', { colspan: wide(), scope: 'rowgroup' }, node('button', { class: 'ui-tables__fold', type: 'button', 'aria-expanded': String(x.open), 'data-group': x.label }, UI.icon('chevron-right'), node('span', { text: x.label || t('tableBlank', el) }), node('small', { text: UI.formatNumber(x.rows.length) }), sums && node('small', { class: 'ui-tables__sums', text: sums }))));
    }
    function build(n) {
      const x = lineAt(n);
      if (x.kind === 'group') return [groupRow(x)];
      if (!x.rec) return [node('tr', { class: 'ui-tables__blank', 'aria-hidden': 'true' }, Array.from({ length: wide() }, () => node('td', {}, node('span', { class: 'ui-skeleton' }))))];
      const rec = x.rec, tr = node('tr', { 'data-id': rec.id, class: o.rowClass ? o.rowClass(rec.row) || '' : '' }, owns(rec), shownCols().map((c, i) => cellOf(rec, c, i)));
      if (rowKeys) tr.tabIndex = -1;
      if (o.onOpen) tr.setAttribute('data-ui-open', '');
      marks(tr, rec);
      return openRows.has(rec.id) && o.expand ? [tr, moreRow(rec)] : [tr];
    }

