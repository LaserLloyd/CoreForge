  /* ---- A field that is typed in, over a native one ---------------------------------------------- */

  // off: a function(day), or a list of days and weekday numbers; in HTML data-off="6 7 2026-12-25".
  function offOf(given) {
    if (typeof given === 'function') return given;
    const list = (Array.isArray(given) ? given : String(given || '').split(/[\s,]+/)).map(String).filter(Boolean);
    return list.length ? (day) => list.includes(day) || list.includes(String(weekday(day))) : null;
  }

  /* entry(native, { box, kind, L, off, key, gone, done }): the text field and what goes between it and the native one. */
  function entry(native, o) {
    const { kind, L } = o;            // L(): the way of writing, asked each time, for the page may change its language
    const text = node('input', { class: 'ui-input ui-date__text', type: 'text', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
    let telling = false, wrong = false, last = null;
    if (native.classList.contains('ui-input--sm')) text.classList.add('ui-input--sm');
    const show = () => (native.value ? write[kind](native.value, L(), native) : '');
    const stand = UI.standIn(native, { box: o.box, field: text, under: 'ui-date__native', full: o.full, empty: o.empty, key: (e) => o.key(e), gone: o.gone });
    function draw() {
      stand.mirror();
      text.readOnly = native.readOnly;
      text.placeholder = native.dataset.placeholder || { date: L().hint, moment: L().hint + ' ' + L().noTime, time: L().noTime }[kind] || t('selectChoose', native);
      if (!telling && !(wrong && !native.value)) text.value = show();
      if (o.drawn) o.drawn();
    }
    // `why` is said at the field; the form does not go either, as with any wrong field.
    function fault(why) {
      native.setCustomValidity(why || '');
      if (why || wrong) UI.validate(native, why || '');
      wrong = !!why;
    }
    const day = (v) => (kind === 'week' ? dayOfWeek(v) : v.slice(0, 10));
    function set(value) {
      const before = native.value;
      telling = true;
      native.value = last = value;
      telling = false;
      fault(value && o.off && kind !== 'time' && kind !== 'month' && o.off(day(value)) ? t('dateOff', native) : '');
      if (!native.validity.valid && native.value) fault(native.validationMessage);
      text.value = show();
      if (native.value !== before) tell(); else draw();
    }
    function tell() { ['input', 'change'].forEach((type) => native.dispatchEvent(new Event(type, { bubbles: true }))); }
    // What stands in the field now goes to the native one; false when it is no date.
    function commit() {
      const typed = text.value.trim();
      if (typed === show() && !(wrong && typed)) return true;
      const got = typed ? read[kind](typed, L()) : '';
      if (typed && !got) { const had = native.value; telling = true; native.value = ''; telling = false; fault(t(kind === 'time' ? 'dateNotTime' : 'dateNotDay', native, { example: write[kind]({ date: today(), time: '14:30', moment: today() + 'T14:30', month: today().slice(0, 7), week: weekOf(today()) }[kind], L(), native) })); text.value = typed; if (had) tell(); return false; }
      set(got);
      return true;
    }
    text.addEventListener('change', () => { commit(); if (o.typed) o.typed(); });
    text.addEventListener('input', () => { if (o.typing) o.typing(read[kind](text.value, L())); });
    text.addEventListener('keydown', (e) => o.key(e));
    const forget = (e) => { if (e.target === native.form) fault(''); };
    doc.addEventListener('reset', forget);
    const deaf = UI.standIn.hear(native, ['value', 'valueAsDate', 'valueAsNumber'], () => { if (wrong && !telling && native.value && native.value !== last) fault(''); draw(); });
    return { text, native, draw, set, commit, show, name: stand.name, isOff: () => native.matches(':disabled') || native.readOnly, release() { deaf(); doc.removeEventListener('reset', forget); native.setCustomValidity(''); stand.release(); } };
  }

  // Does this phone open the sheet at a touch? Then the keyboard stays away until it is asked for.
  function touch(field, open) {
    const text = field.text, mode = text.inputMode;
    let typing = false;
    text.addEventListener('pointerdown', () => { text.inputMode = UI.panel.phone() && !typing ? 'none' : mode; });
    text.addEventListener('click', () => { if (!typing) open(); });
    text.addEventListener('blur', () => { typing = false; });
    return () => { typing = true; text.inputMode = mode; text.blur(); typing = true; text.focus(); text.select(); };
  }

  /* date(native, { presets, off, mark, weeks, first, clear, locale, onChange }) */
  function date(native, options = {}) {
    if (fields.has(native)) return fields.get(native);
    const kind = KINDS[native.getAttribute('type')];
    if (!kind) throw new Error('UIComponents.date: an <input> of type date, time, datetime-local, month or week is needed');
    const d = native.dataset, L = () => local(options.locale || d.locale), off = offOf(options.off || d.off);
    const presets = options.presets || (d.presets || '').split(/\s+/).filter(Boolean), clears = options.clear !== undefined ? options.clear : d.clear !== undefined && d.clear !== 'false';
    const box = node('span', { class: 'ui-date' });
    const wipe = node('button', { class: 'ui-chip__remove ui-date__clear', type: 'button', tabindex: -1, on: { click: () => { field.set(''); field.text.focus(); } } });
    const drop = node('button', { class: 'ui-date__open', type: 'button', tabindex: -1, 'aria-haspopup': 'dialog', on: { mousedown: (e) => e.preventDefault(), click: () => { if (open) open.close(); else show(true); } } }, kind === 'time' ? UI.icon('clock') : sheetIcon());
    const field = entry(native, { box, kind, L, off, key: keys, gone: () => me.destroy(), typing: (v) => { if (cal && v) cal.show(kind === 'week' ? dayOfWeek(v) : kind === 'month' ? v + '-01' : v.slice(0, 10)); },
      drawn: () => { wipe.hidden = !clears || !native.value || native.matches(':disabled') || native.readOnly; wipe.setAttribute('aria-label', t('clear', native)); drop.setAttribute('aria-label', t(kind === 'time' ? 'dateOpenTime' : 'dateOpen', native)); drop.disabled = native.matches(':disabled') || native.readOnly; if (cal) cal.update(); if (times) times.paint(); } });
    box.append(field.text, wipe, drop);
    let open = null, cal = null, times = null;
    const type = touch(field, () => { if (!open) show(false); });
    const dayPart = () => (kind === 'week' ? native.value && dayOfWeek(native.value) : kind === 'month' ? native.value && native.value + '-01' : native.value.slice(0, 10));
    const timePart = () => (kind === 'moment' ? native.value.slice(11) : native.value);
    const edge = (k) => { const v = native[k]; return !v ? '' : kind === 'week' ? (k === 'min' ? dayOfWeek(v) : plus(dayOfWeek(v), 6)) : kind === 'month' ? (k === 'min' ? v + '-01' : lastOf(v + '-01')) : kind === 'time' ? v : v.slice(0, 10); };
    const step = () => (Number(native.step) > 0 ? Number(native.step) : 60);

    function lateOff(time) {
      const lo = native.min, hi = native.max;
      if (kind === 'time') return lo && hi && lo > hi ? time < lo && time > hi : !!((lo && time < lo) || (hi && time > hi));           // from 22:00 to 06:00 goes over midnight
      const v = (dayPart() || today()) + 'T' + time;
      return !!((lo && v < lo) || (hi && v > hi));
    }
    function show(focus) {
      if (open || field.isOff()) return;
      const sheet = UI.panel.phone(), name = field.name(), both = kind === 'moment';
      cal = kind === 'time' ? null : calendar(null, { locale: options.locale || d.locale, kind: both ? 'date' : kind, value: dayPart, min: () => edge('min'), max: () => edge('max'), off, mark: options.mark, weeks: options.weeks, first: options.first,
        onPick: (v) => { field.set(both ? v + 'T' + (timePart() || nextHour()) : v); if (times) times.paint(true); if (!both) shut(); } });
      times = kind === 'time' || both ? clock({ L: L(), step: step(), fine: Number(native.step) > 0 ? 0 : 5, value: timePart, min: () => (both ? '' : native.min), off: lateOff, done: shut, onPick: (v, last) => { field.set(both ? (dayPart() || today()) + 'T' + v : v); if (last && !both) shut(); } }) : null;
      const now = () => { const n = new Date(), s = step() / 60, m = n.getHours() * 60 + n.getMinutes(), at = clockText(s > 1 ? Math.min(1439, Math.floor(m / s) * s) : m); return kind === 'time' ? at : today() + 'T' + at; };
      const values = { date: today, month: () => today().slice(0, 7), week: () => weekOf(today()), time: now, moment: now };
      const quick = presets.length ? spans(presets, L()).map((x) => [x.label, () => x.value[0]]) : [[capital(L().near.format(0, { date: 'day', month: 'month', week: 'week' }[kind] || 'second')), values[kind]]];
      const fit = (v) => (kind === 'month' ? v.slice(0, 7) : kind === 'week' ? (v.includes('W') ? v : weekOf(v)) : both && v.length === 10 ? v + 'T' + (timePart() || '09:00') : v);
      const foot = node('div', { class: 'ui-date__foot' }, quick.map(([label, value]) => button(label, () => { field.set(fit(value())); if (cal && open) cal.show(dayPart()); if (times) times.paint(true); if (!both) shut(); }, ' ui-btn--ghost')),
        node('span', { class: 'ui-date__room' }), sheet && button(t('dateType', native), () => { shut(); type(); }, ' ui-btn--ghost'), (sheet || both) && button(t('selectDone', native), shut, ' ui-btn--primary'));
      open = UI.panel(box, { sheet, label: name || t('dateOpen', native), title: name, className: 'ui-date__panel', back: field.text, focus: sheet ? null : undefined, onClose: () => { open = null; if (cal) cal.destroy(); cal = null; times = null; drop.setAttribute('aria-expanded', 'false'); },
        content: [node('div', { class: 'ui-date__body' }, cal && cal.node, times && times.node), foot] });
      // The field keeps the focus and the cursor while one clicks about in the calendar.
      if (!sheet) open.node.addEventListener('mousedown', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
      drop.setAttribute('aria-expanded', 'true');
      if (times) times.paint(true);
      if (focus || sheet) (cal || times).focus();
    }
    const nextHour = () => two(Math.min(23, new Date().getHours() + 1)) + ':00';
    const shut = () => { if (open) open.close(); };
    // In a time the arrows change the hour or the minute the cursor stands in.
    function spin(by) {
      const at = field.text.selectionStart || 0, value = native.value || '00:00', hour = at <= field.text.value.search(/\D/) || !native.value;
      const n = whole(minutes(value) + by * (hour ? 60 : Number(native.step) > 0 ? Math.max(1, step() / 60) : 5), 1440);
      field.set(clockText(n));
      field.text.setSelectionRange(at, at);
    }
    function keys(e) {
      if (e.isComposing || e.defaultPrevented) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (field.isOff()) return;
        if (kind === 'time' && !e.altKey) { if (field.commit()) spin(e.key === 'ArrowDown' ? -1 : 1); return; }
        if (e.altKey && e.key === 'ArrowUp') { shut(); return; }
        field.commit();
        if (open) (cal || times).focus(); else show(true);
      } else if (e.key === 'Enter') { const was = !!open; if (!field.commit() || was) e.preventDefault(); shut(); }
      else if (e.key === 'Escape' && !open && field.text.value !== field.show()) { e.preventDefault(); e.stopPropagation(); field.set(native.value); }
      else if (e.key.length === 1 && e.target !== field.text && !e.isTrusted) field.text.value += e.key;                                  // pressed at the native field
    }
    field.text.addEventListener('blur', () => global.setTimeout(() => { if (open && !open.sheet && doc.activeElement !== field.text && !open.node.contains(doc.activeElement)) shut(); }, 0));
    if (options.onChange) native.addEventListener('change', () => options.onChange(native.value));

    const me = {
      node: box, get value() { return native.value; }, set value(v) { native.value = v || ''; },
      open: () => show(true), close: shut, update: field.draw,
      destroy() { shut(); field.release(); fields.delete(native); }
    };
    fields.set(native, me);
    if (options.value !== undefined) me.value = options.value;
    field.draw();
    return me;
  }

