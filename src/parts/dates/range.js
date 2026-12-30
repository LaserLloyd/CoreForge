  /* ---- Two days: from and to -------------------------------------------------------------------------- */

  /* dateRange(from, to, { presets, off, mark, first, clear, months, locale, onChange }): two <input type="date">. */
  function dateRange(from, to, options = {}) {
    if (fields.has(from)) return fields.get(from);
    const d = from.parentElement.dataset, L = () => local(options.locale || d.locale), off = offOf(options.off || d.off);
    const presets = options.presets || (d.presets === undefined ? ['today', 'last7', 'last30', 'month', 'month-1'] : d.presets.split(/\s+/).filter(Boolean)), clears = options.clear !== undefined ? options.clear : d.clear !== undefined && d.clear !== 'false';
    const box = node('span', { class: 'ui-date ui-date--two' });
    const wipe = node('button', { class: 'ui-chip__remove ui-date__clear', type: 'button', tabindex: -1, on: { click: () => { both('', ''); one.text.focus(); } } });
    const drop = node('button', { class: 'ui-date__open', type: 'button', tabindex: -1, 'aria-haspopup': 'dialog', on: { mousedown: (e) => e.preventDefault(), click: () => { if (open) open.close(); else show(one, true); } } }, sheetIcon());
    let open = null, cal = null, half = '', active = null;
    // What both together are called: data-label, or the label of the field they stand in.
    const title = () => { const field = box.closest('.ui-field, .ui-setting'), own = field && [...field.querySelectorAll('.ui-label')].find((n) => !n.closest('label')); return d.label || (own ? own.textContent.trim() : one.name() || t('dateFrom', from)); };
    const drawn = () => {
      const no = one ? one.isOff() : false;
      wipe.hidden = !clears || no || !(from.value || to.value); drop.disabled = no; box.toggleAttribute('data-ui-off', no); box.toggleAttribute('data-ui-wrong', from.getAttribute('aria-invalid') === 'true' || to.getAttribute('aria-invalid') === 'true');
      wipe.setAttribute('aria-label', t('clear', from)); drop.setAttribute('aria-label', t('dateOpen', from)); if (cal) cal.update();
    };
    // Typed the wrong way round they change places.
    const typed = () => { if (from.value && to.value && from.value > to.value) both(to.value, from.value); };
    const make = (native, empty) => entry(native, { box: native === from ? box : null, full: true, empty, kind: 'date', L, off, drawn, typed, gone: () => me.destroy(), key: (e) => keys(e, native === from ? one : two2), typing: (v) => { if (cal && v) cal.show(v); } });
    let one = null;
    one = make(from, 'dateFrom');
    const two2 = make(to, 'dateTo');
    box.append(one.text, node('span', { class: 'ui-date__dash', 'aria-hidden': 'true', text: '–' }), two2.text, wipe, drop);
    const types = new Map([one, two2].map((f) => [f, touch(f, () => { if (open) { active = f; half = f === two2 && from.value ? from.value : ''; cal.update(); } else show(f, false); })]));
    function both(a, b) { half = ''; one.set(a); two2.set(b); if (options.onChange) options.onChange(a, b); }

    function pick(day) {
      if (!half) { half = day; active = two2; one.text.value = L().day(day); two2.text.value = ''; cal.update(); UI.announce(t('dateThen', from), open.node); return; }
      const pair = [half, day].sort();
      both(...pair);
      if (!open.sheet) shut();
    }
    function show(f, focus) {
      if (open || one.isOff()) return;
      const sheet = UI.panel.phone(), name = title();
      active = f; half = f === two2 && from.value ? from.value : '';
      cal = calendar(null, { locale: options.locale || d.locale, months: options.months || (sheet || global.innerWidth < 760 ? 1 : 2), first: options.first, mark: options.mark, off, half: () => half, min: () => from.min || to.min, max: () => to.max || from.max, value: () => (half ? [half, half] : [from.value || to.value, to.value || from.value]), onPick: pick });
      const quick = node('div', { class: 'ui-date__quick' }, spans(presets, L()).map((x) => button(x.label, () => { both(x.value[0], x.value[1] || x.value[0]); if (open.sheet) cal.show(x.value[0]); else shut(); }, ' ui-btn--ghost')));
      const foot = sheet && node('div', { class: 'ui-date__foot' }, node('span', { class: 'ui-date__room' }), button(t('dateType', from), () => { const g = active; shut(); types.get(g)(); }, ' ui-btn--ghost'), button(t('selectDone', from), () => shut(), ' ui-btn--primary'));
      open = UI.panel(box, { sheet, label: name, title: name, className: 'ui-date__panel', back: f.text, onClose: () => { open = null; cal.destroy(); cal = null; half = ''; one.draw(); two2.draw(); one.text.value = one.show() || one.text.value; two2.text.value = two2.show() || two2.text.value; }, content: [node('div', { class: 'ui-date__body' }, presets.length ? quick : null, cal.node), foot || null] });
      if (!sheet) open.node.addEventListener('mousedown', (e) => e.preventDefault());
      if (focus || sheet) cal.focus();
    }
    const shut = () => { if (open) open.close(); };
    function keys(e, f) {
      if (e.isComposing || e.defaultPrevented) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); f.commit(); if (open) cal.focus(); else show(f, true); }
      else if (e.key === 'Enter') { const was = !!open; if (!f.commit() || was) e.preventDefault(); typed(); shut(); }
      else if (e.key === 'Escape' && !open && f.text.value !== f.show()) { e.preventDefault(); e.stopPropagation(); f.set(f.native.value); }
      else if (e.key.length === 1 && !e.isTrusted) f.text.value += e.key;
    }
    [one, two2].forEach((f) => f.text.addEventListener('blur', () => global.setTimeout(() => { if (open && !open.sheet && !box.contains(doc.activeElement) && !open.node.contains(doc.activeElement)) shut(); }, 0)));

    const me = {
      node: box, get value() { return [from.value, to.value]; }, set value(v) { from.value = (v && v[0]) || ''; to.value = (v && v[1]) || ''; },
      open: () => show(one, true), close: shut, update() { one.draw(); two2.draw(); },
      destroy() { shut(); one.release(); two2.release(); fields.delete(from); }
    };
    fields.set(from, me);
    one.draw(); two2.draw();
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', title());
    return me;
  }

