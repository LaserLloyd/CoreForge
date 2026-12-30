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
