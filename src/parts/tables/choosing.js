    /* ---- Choosing rows ---- */
    let lastPick = null;
    const pickedRows = () => (o.source ? [...far.rows.values()] : recs).filter((r) => chosen.has(r.id)).map((r) => r.row);
    function choose(ids, on) {
      if (pick === 'one' && on) chosen.clear();
      ids.forEach((id) => { if (on) chosen.add(String(id)); else chosen.delete(String(id)); });
      grid.querySelectorAll('tbody > tr[data-id]').forEach((tr) => marks(tr, { id: tr.dataset.id }));
      drawBar();
      if (o.onSelect) o.onSelect(pickedRows());
      root.dispatchEvent(new CustomEvent('ui-table-select', { bubbles: true, detail: { ids: [...chosen] } }));
    }
    function drawBar() {
      if (!pick) return;
      const n = chosen.size, now = rowsShown();
      if (all) { const on = now.filter((r) => chosen.has(r.id)).length; all.checked = !!on && on === now.length; all.indeterminate = !!on && on < now.length; }
      const acts = typeof o.actions === 'function' ? o.actions(pickedRows()) : o.actions || [];
      bar.hidden = !n || !acts.length;
      if (bar.hidden) return;
      bar.setAttribute('aria-label', t('boardPicked', el, { count: UI.formatNumber(n) }));
      bar.replaceChildren(node('strong', { text: t('boardPicked', el, { count: UI.formatNumber(n) }) }), ...acts.map((a) => node('button', { class: 'ui-btn ui-btn--sm' + (a.danger ? ' ui-btn--danger' : ''), type: 'button', disabled: a.disabled, on: { click: () => a.run(pickedRows(), me) } }, a.icon && UI.icon(a.icon), a.label)),
        node('span', { class: 'ui-tables__room' }), node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', on: { click: () => choose([...chosen], false) } }, t('selectNone', el)));
    }
    const recById = (id) => (o.source ? [...far.rows.values()] : recs).find((r) => r.id === String(id));
    function expand(id, on) {
      const rec = recById(id);
      if (!rec) return;
      const now = on === undefined ? !openRows.has(rec.id) : on;
      if (now) openRows.add(rec.id); else openRows.delete(rec.id);
      if (plain) { drawPlain(); return; }
      const x = drawn.get('r' + rec.id);
      if (!x) return;
      if (now && x.rows.length === 1) { const m = moreRow(rec); x.rows[0].after(m); x.rows.push(m); } else if (!now && x.rows.length > 1) x.rows.pop().remove();
      marks(x.rows[0], rec);
      tall[x.n] = 0; tops = null; span = ''; paint();
    }

