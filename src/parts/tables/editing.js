    /* ---- Changing a cell ---- */
    let editing = null;
    function write(rec, c, v) {
      if (plain) { const td = rec.cells[c.key]; if (td.dataset.value !== undefined || c.type !== 'text') td.dataset.value = v === null ? '' : v; if (c.type !== 'switch') td.textContent = words(c, v); }
      else if (c.set) c.set(rec.row, v); else rec.row[c.key] = v;
      rec.v.clear(); rec.text = undefined;
    }
    // onEdit(row, key, value): nothing or true is saved; false, a text or an error is not, and is said at the cell.
    async function send(rec, c, v) {
      try { const got = o.onEdit ? await o.onEdit(rec.row, c.key, v) : true; return got === false ? t('notSaved', el) : typeof got === 'string' ? got : ''; } catch (e) { return (e && e.message) || t('notSaved', el); }
    }
    function trouble2(td, why) {
      const old = td.querySelector('.ui-tables__why');
      if (old) old.remove();
      td.toggleAttribute('data-ui-wrong', !!why);
      if (!why) return;
      td.append(node('span', { class: 'ui-error ui-tables__why', text: why }));
      UI.announce(why, el);
    }
    function edit(td, seed) {
      const rec = recById(td.parentElement.dataset.id), c = byKey.get(td.dataset.key);
      if (!rec || !c || !c.edit) return;
      if (c.type === 'switch') { const s = td.querySelector('input'); s.checked = !s.checked; s.dispatchEvent(new Event('change', { bubbles: true })); return; }
      if (editing) editing.save('');
      if (!root.hasAttribute('data-ui-cards')) freeze();               // the field must not push the columns about
      const v = valueOf(rec, c), more2 = typeof c.edit === 'object' ? c.edit : {}, wide2 = td.getBoundingClientRect().width;
      const before = [...td.childNodes];
      let input, tool = null, wrote = false, want = '';
      if (c.type === 'choice') input = node('select', { class: 'ui-select' }, (nothing(v) || more2.blank) && node('option', { value: '' }), choicesOf(c).map((x) => { const p = node('option', { value: x.value, 'data-icon': x.icon, 'data-hint': x.hint, text: x.label }); p.selected = String(x.value) === String(v); return p; }));
      else input = node('input', { class: 'ui-input', type: c.type === 'number' ? 'number' : c.type === 'date' ? (String(v || '').length > 10 ? 'datetime-local' : 'date') : 'text', step: c.type === 'number' ? 'any' : null });
      Object.keys(more2).forEach((k) => { if (k !== 'blank') input.setAttribute(k, more2[k]); });
      input.setAttribute('aria-label', c.label);
      if (c.type !== 'choice') input.value = seed !== undefined && c.type !== 'date' ? seed : nothing(v) ? '' : v;
      td.replaceChildren(node('span', { class: 'ui-tables__editor', style: root.hasAttribute('data-ui-cards') ? {} : { minWidth: Math.min(wide2 - 8, 360) + 'px' } }, input));
      td.setAttribute('data-ui-editing', '');
      if (c.type === 'choice') tool = UI.select(input); else if (c.type === 'date') tool = UI.date(input);
      const front = () => (tool ? tool.node.querySelector('[role="combobox"], .ui-date__text') : input);
      const read = () => (c.type === 'number' ? (input.value === '' ? null : Number(input.value)) : input.value);
      let busy = false, over = false;
      const close = () => { over = true; editing = null; td.removeAttribute('data-ui-editing'); td.removeAttribute('aria-busy'); trouble2(td, ''); if (tool) tool.destroy(); if (!plain) face(td, rec, c); else if (!wrote) td.replaceChildren(...before); if (!many()) return; const x = drawn.get('r' + rec.id); if (x) { tall[x.n] = 0; } };
      const me2 = {
        drop: close,
        // `go`: where the focus goes afterwards; '' leaves it where it is.
        async save(go) {
          if (go) want = go;
          if (busy || over) return;
          const next = read();
          if (String(nothing(next) ? '' : next) === String(nothing(v) ? '' : v)) { close(); if (go) step(td, go); return; }
          if (input.validity && !input.validity.valid) { trouble2(td, input.validationMessage); return; }
          busy = true; td.setAttribute('aria-busy', 'true');
          const why = await send(rec, c, next);
          busy = false;
          if (over) return;
          td.removeAttribute('aria-busy');
          if (why) { trouble2(td, why); if (want) front().focus(); want = ''; return; }
          write(rec, c, next); wrote = true; close(); drawFoot();
          if (want) step(td, want);
        }
      };
      editing = me2;
      td.onkeydown = (e) => {
        if (over || e.defaultPrevented || e.isComposing || e.keyCode === 229 || !td.contains(e.target)) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); td.focus(); } else if (e.key === 'Enter' && c.type !== 'choice') { e.preventDefault(); e.stopPropagation(); me2.save('down'); } else if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); me2.save(e.shiftKey ? 'back' : 'next'); } else e.stopPropagation();
      };
      td.onfocusout = () => global.setTimeout(() => { const a = doc.activeElement; if (!over && !busy && !td.contains(a) && !(a && a.closest('.ui-combo__panel, .ui-date__panel')) && !td.hasAttribute('data-ui-wrong')) me2.save(''); }, 0);
      if (c.type === 'choice') input.addEventListener('change', () => me2.save('stay'));
      front().focus();
      if (input.select && seed === undefined && !tool) input.select();
      if (c.type === 'choice') tool.open();
    }
    // After a cell: the one below, the next that can be changed, or the same.
    function step(td, go) {
      if (go === 'stay') { td.focus(); return; }
      if (go === 'down') { if (!move(td, 1, 0)) td.focus(); return; }
      const list = shownCols(), by = go === 'back' ? -1 : 1, open = list.filter((c) => c.edit), at = open.findIndex((c) => c.key === td.dataset.key) + by;
      if (open[at]) { const next = td.parentElement.querySelector('td[data-key="' + CSS.escape(open[at].key) + '"]'); next.focus(); if (open[at].type !== 'switch') edit(next); return; }
      const n = lineOf(td.parentElement) + by;
      if (n < 0 || n >= lineCount() || lineAt(n).kind !== 'row') { td.focus(); return; }
      const next = focusAt(n, open[by > 0 ? 0 : open.length - 1].key);
      if (next && open[by > 0 ? 0 : open.length - 1].type !== 'switch') edit(next);
    }

