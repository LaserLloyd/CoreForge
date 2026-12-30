    /* ---- Keys: from cell to cell where cells can be changed, else from row to row ---- */
    const lineOf = (tr) => { const x = drawn.get('r' + tr.dataset.id); return x ? x.n : lines.findIndex((l) => l.kind === 'row' && l.rec.id === tr.dataset.id); };
    function bring(n) {
      if (!many()) return;
      measure();
      const [a, b] = sight(), up = tops[n], down = tops[n + 1];
      const by = up < a ? up - a : down > b ? down - b : 0;
      if (by) { const was = wrap.scrollTop; wrap.scrollTop += by; const rest = by - (wrap.scrollTop - was); if (Math.abs(rest) > 1) global.scrollBy(0, rest); }
      paint();
    }
    function focusAt(n, key) {
      bring(n);
      const x = lineAt(n), tr = x.kind === 'group' ? null : plain ? x.rec.tr : (drawn.get(keyAt(n)) || { rows: [] }).rows[0];
      if (x.kind === 'group') { const b = [...grid.querySelectorAll('.ui-tables__fold')].find((f) => f.dataset.group === x.label); if (b) b.focus(); return null; }
      if (!tr) return null;
      const target = editable ? tr.querySelector('td[data-key="' + CSS.escape(key) + '"]') : tr;
      if (!target) return null;
      cursor = { id: tr.dataset.id, col: key };
      stop(); target.focus({ preventScroll: many() });
      if (!many() || editable) target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      return target;
    }
    function move(td, down, across, far2) {
      const list = shownCols(), n = lineOf(td.closest('tr')), i = list.findIndex((c) => c.key === td.dataset.key);
      const to = Math.max(0, Math.min(lineCount() - 1, n + down)), col = list[Math.max(0, Math.min(list.length - 1, i + across))];
      if (to === n && down && !far2) return null;
      return focusAt(to, col ? col.key : '');
    }
    grid.addEventListener('keydown', (e) => {
      const cell = e.target.closest('tbody td[data-key], tbody tr[data-id], .ui-tables__fold');
      if (e.defaultPrevented || !cell || e.target !== cell || (!editable && !rowKeys)) return;
      const ctrl = e.ctrlKey || e.metaKey, fold = cell.matches('.ui-tables__fold'), n = fold ? lines.findIndex((l) => l.kind === 'group' && l.label === cell.dataset.group) : lineOf(cell.closest('tr')), key = cell.dataset.key || (cursor && cursor.col) || (shownCols()[0] || {}).key, list = shownCols(), side = isRtl(grid) ? -1 : 1;
      const go = (to, k = key) => { e.preventDefault(); focusAt(Math.max(0, Math.min(lineCount() - 1, to)), k); };
      const beside = { ArrowRight: side, ArrowLeft: -side }[e.key];
      if (e.altKey) return;
      if (e.key === 'ArrowDown') go(n + 1);
      else if (e.key === 'ArrowUp') { if (n > 0) go(n - 1); }
      else if (e.key === 'PageDown') go(n + 10);
      else if (e.key === 'PageUp') go(n - 10);
      else if (e.key === 'Home') go(editable && !ctrl ? n : 0, list[0].key);
      else if (e.key === 'End') go(editable && !ctrl ? n : lineCount() - 1, editable ? list[list.length - 1].key : key);
      else if (fold) return;
      else if (beside && editable) { const c = list[list.findIndex((x) => x.key === key) + beside]; if (c) go(n, c.key); }
      else if (e.key === ' ' && pick && !(cell.dataset.key && byKey.get(cell.dataset.key).edit && byKey.get(cell.dataset.key).type === 'switch')) { e.preventDefault(); const id = cell.closest('tr').dataset.id; choose([id], !chosen.has(id)); lastPick = id; }
      else if (e.key === 'Enter' || e.key === 'F2' || (e.key === ' ' && editable)) {
        const c = byKey.get(cell.dataset.key);
        if (c && c.edit) { e.preventDefault(); edit(cell); } else if (e.key === 'Enter' && o.onOpen) { e.preventDefault(); o.onOpen(recById(cell.closest('tr').dataset.id).row, e); } else if (more && e.key === 'Enter') { e.preventDefault(); expand(cell.closest('tr').dataset.id); }
      } else if (e.key.length === 1 && !ctrl && editable) { const c = byKey.get(cell.dataset.key); if (c && c.edit && (c.type === 'text' || c.type === 'number')) { e.preventDefault(); edit(cell, e.key); } }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && editable) { const c = byKey.get(cell.dataset.key); if (c && c.edit && (c.type === 'text' || c.type === 'number')) { e.preventDefault(); edit(cell, ''); } }
    });
    grid.addEventListener('focusin', (e) => { const x = e.target.closest('tbody td[data-key], tbody tr[data-id]'); if (x && (editable || rowKeys)) { cursor = { id: x.closest('tr').dataset.id, col: x.dataset.key }; stop(); } });
    grid.addEventListener('click', (e) => {
      const tr = e.target.closest('tbody > tr'), fold = e.target.closest('.ui-tables__fold');
      if (!tr || !grid.contains(tr)) return;
      if (fold) { const k = fold.dataset.group; if (shut.has(k)) shut.delete(k); else shut.add(k); compute(); const y = wrap.scrollTop; draw(); wrap.scrollTop = y; paint(); const b = [...grid.querySelectorAll('.ui-tables__fold')].find((f) => f.dataset.group === k); if (b) b.focus({ preventScroll: true }); return; }
      if (e.target.closest('.ui-tables__open')) { expand(tr.dataset.id); return; }
      const box = e.target.closest('[data-own="pick"] input');
      if (box) {
        // With Shift: all from the last one to this.
        const rows = rowsShown().map((r) => r.id), a = rows.indexOf(lastPick), b = rows.indexOf(tr.dataset.id);
        choose(e.shiftKey && a >= 0 ? rows.slice(Math.min(a, b), Math.max(a, b) + 1) : [tr.dataset.id], box.checked);
        lastPick = tr.dataset.id;
        return;
      }
      if (o.onOpen && tr.dataset.id && !e.target.closest('a, button, input, select, textarea, label, [data-ui-editing], [data-ui-edit], .ui-tables__own') && !String(global.getSelection())) o.onOpen(recById(tr.dataset.id).row, e);
    });
    grid.addEventListener('dblclick', (e) => { const td = e.target.closest('td[data-ui-edit]'); if (td && !td.hasAttribute('data-ui-editing') && !e.target.closest('input')) edit(td); });
    // A finger has no double click to give: a press on the cell that has the focus already.
    grid.addEventListener('pointerup', (e) => { const td = e.target.closest('td[data-ui-edit]'); if (e.pointerType === 'touch' && td && doc.activeElement === td && !td.hasAttribute('data-ui-editing')) edit(td); });
    grid.addEventListener('change', async (e) => {
      const td = e.target.matches('.ui-switch') && e.target.closest('td[data-ui-edit]');
      if (!td || td.hasAttribute('data-ui-editing')) return;
      const rec = recById(td.parentElement.dataset.id), c = byKey.get(td.dataset.key), v = e.target.checked;
      td.setAttribute('aria-busy', 'true'); trouble2(td, '');
      const why = await send(rec, c, v);
      td.removeAttribute('aria-busy');
      if (why) { e.target.checked = !v; trouble2(td, why); } else { write(rec, c, v); drawFoot(); }
    });

