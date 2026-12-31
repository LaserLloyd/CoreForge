/* GENERATED part ui-numbers.js: CoreForge 3.0.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/CoreForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 0a0cdb498d950e06 */
/* ui-numbers.js: rows of numbers to set, each with a slider, a field and a way back to its default (optional part of
   CoreForge; needs ui-components.js and ui-numbers.css). Directions: docs/parts/numbers.md

     const rows = UIComponents.numbers(host, {
       rows: [{ name: 'weight', label: 'Weight', min: 0, max: 10, step: .1, value: 2, unit: 'kg', hint: 'How heavy it is.' }],
       onChange: (name, value, done) => { model[name] = value; if (done) save(); } });
     rows.values({ weight: 3 });

   A value is always a step of its row inside its range, so the slider and the field say the same. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-numbers.js needs ui-components.js of the same release before it'); return; }
  if (UI.numbers) return;
  const doc = global.document;
  const { node, t } = UI;
  const made = new WeakMap();
  let count = 0;

  // The places after the point that a step has, so that three steps of 0.1 read 0.3.
  const places = (step) => { const s = String(step), tiny = s.split('e-')[1]; return tiny ? +tiny : (s.split('.')[1] || '').length; };

  /* numbers(host, { rows, presets, label, onChange }) */
  function numbers(host, options = {}) {
    if (made.has(host)) return made.get(host);
    const o = options, own = 'ui-numbers-' + (++count) + '-', rows = new Map(), groups = [], chips = [];
    const root = node('div', { class: 'ui-numbers', role: 'group' });

    // What the page shows of one row. `from` is the control a person is in the middle of using: it is left alone.
    function show(s, from) {
      const changed = s.value !== s.usual, text = s.value.toFixed(s.places);
      if (from !== s.slider) s.slider.value = text;
      if (from !== s.field) s.field.value = text;
      s.slider.setAttribute('aria-valuetext', said(s, s.value));
      s.el.style.setProperty('--ui-numbers-at', String((s.value - s.min) / (s.max - s.min || 1)));
      s.el.toggleAttribute('data-ui-changed', changed);
      s.mark.textContent = changed ? t('numbersChanged', root) : '';
      s.reset.disabled = !changed || s.off;
      s.reset.setAttribute('aria-label', t('numbersReset', root, { name: s.label, value: said(s, s.usual) }));
    }
    const said = (s, v) => UI.formatNumber(v, { minimumFractionDigits: s.places, maximumFractionDigits: s.places }) + (s.unit ? ' ' + s.unit : '');
    // What does not belong to one row: the mark of a folded group, the preset that is in use.
    function around() {
      groups.forEach((g) => { const changed = g.rows.some((s) => s.value !== s.usual); g.el.toggleAttribute('data-ui-changed', changed); g.mark.textContent = changed ? t('numbersChanged', root) : ''; });
      chips.forEach((c) => c.el.setAttribute('aria-pressed', String(c.names.length > 0 && c.names.every((k) => rows.get(k).off || rows.get(k).value === rows.get(k).fit(c.values[k])))));
    }

    // A person's change. Every new value is told, and the end of a drag once more if nothing said so yet.
    function take(s, v, done, from) {
      const next = s.fit(v), moved = next !== s.value;
      s.value = next; show(s, done ? null : from);
      if (!moved && !(done && s.live)) return;
      s.live = !done; around();
      if (o.onChange) o.onChange(s.name, next, done);
    }

    function row(r) {
      const min = r.min === undefined ? 0 : +r.min, max = r.max === undefined ? 100 : +r.max, step = +r.step || 1, id = own + rows.size, label = r.label || r.name;
      const s = { name: r.name, label, unit: r.unit || '', min, max, places: Math.max(places(step), places(min)), off: !!r.disabled, live: false };
      s.fit = (v) => { v = +v; if (!Number.isFinite(v)) return s.value; let to = min + Math.round((Math.min(max, Math.max(min, v)) - min) / step) * step; if (to > max) to -= step; return +Math.max(min, to).toFixed(s.places); };
      s.value = min; s.value = s.fit(r.value === undefined ? r.default : r.value); s.usual = r.default === undefined ? s.value : s.fit(r.default);
      const about = [r.hint && id + '-h'].filter(Boolean).join(' ') || null;
      s.mark = node('span', { class: 'ui-visually-hidden' });
      s.slider = node('input', { type: 'range', class: 'ui-numbers__slider', id, min, max, step, disabled: s.off, 'aria-describedby': about,
        on: { input: () => take(s, s.slider.value, false, s.slider), change: () => take(s, s.slider.value, true) } });
      s.field = node('input', { type: 'number', class: 'ui-input ui-input--sm ui-numbers__field', min, max, step, disabled: s.off, inputmode: min < 0 ? null : s.places ? 'decimal' : 'numeric', autocomplete: 'off',
        'aria-labelledby': id + '-n' + (s.unit ? ' ' + id + '-u' : ''), 'aria-describedby': about,
        on: { input: () => { const v = s.field.valueAsNumber; if (Number.isFinite(v) && v >= min && v <= max) take(s, v, false, s.field); }, change: () => take(s, s.field.valueAsNumber, true) } });
      s.reset = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm ui-numbers__reset', type: 'button', on: { click: () => { take(s, s.usual, true); s.slider.focus(); } } }, UI.icon('undo-2'));
      s.el = node('div', { class: 'ui-numbers__row', 'data-ui-disabled': s.off, style: { '--ui-numbers-usual': String((s.usual - min) / (max - min || 1)) } },
        node('label', { class: 'ui-numbers__name', for: id, id: id + '-n' }, node('span', { class: 'ui-numbers__label', text: label }), node('span', { class: 'ui-numbers__mark', 'aria-hidden': 'true' }), s.mark),
        node('span', { class: 'ui-numbers__track' }, s.slider, node('span', { class: 'ui-numbers__usual', 'aria-hidden': 'true' })),
        node('span', { class: 'ui-numbers__value' }, s.field, s.unit && node('span', { class: 'ui-numbers__unit', id: id + '-u', text: s.unit })),
        s.reset,
        r.hint && node('small', { class: 'ui-numbers__hint', id: id + '-h', text: r.hint }));
      rows.set(s.name, s);
      return s;
    }
    function group(g) {
      const mine = g.rows.map(row), mark = node('span', { class: 'ui-visually-hidden' });
      const el = node('details', { class: 'ui-details ui-numbers__group', open: g.open !== false },
        node('summary', {}, node('span', { class: 'ui-numbers__label', text: g.group }), node('span', { class: 'ui-numbers__mark', 'aria-hidden': 'true' }), mark),
        node('div', { class: 'ui-details__body ui-numbers__rows' }, mine.map((s) => s.el)));
      groups.push({ el, mark, rows: mine });
      return el;
    }

    const list = node('div', { class: 'ui-numbers__rows' }, (o.rows || []).map((r) => (r.rows ? group(r) : row(r).el)));
    const bar = (o.presets || []).length ? node('div', { class: 'ui-numbers__presets', role: 'group' }, o.presets.map((p) => {
      const c = { values: p.values || {}, names: Object.keys(p.values || {}).filter((k) => rows.has(k)) };
      c.el = node('button', { class: 'ui-chip', type: 'button', text: p.label, on: { click: () => c.names.forEach((k) => { if (!rows.get(k).off) take(rows.get(k), c.values[k], true); }) } });
      chips.push(c);
      return c.el;
    })) : null;
    root.classList.toggle('ui-numbers--units', [...rows.values()].some((s) => s.unit));
    root.append(...[bar, list].filter(Boolean));

    // A preset whose rows are all switched off has nothing to fill.
    const lock = () => chips.forEach((c) => { c.el.disabled = c.names.length > 0 && c.names.every((k) => rows.get(k).off); });
    const words = () => { if (o.label) root.setAttribute('aria-label', o.label); if (bar) bar.setAttribute('aria-label', t('numbersPresets', root)); rows.forEach((s) => show(s)); around(); };
    const me = {
      node: root,
      // values(): every value by its name. values({ name: 3 }): sets those, and nobody is told.
      values(v) {
        if (v) { Object.keys(v).forEach((k) => { const s = rows.get(k); if (s) { s.value = s.fit(v[k]); s.live = false; show(s); } }); around(); }
        const all = {}; rows.forEach((s, k) => { all[k] = s.value; });
        return all;
      },
      // disable('name', on) for one row, disable(on) for all of them.
      disable(name, on) {
        if (typeof name !== 'string') { on = name; name = null; }
        rows.forEach((s) => { if (name !== null && s.name !== name) return; s.off = on !== false; s.slider.disabled = s.field.disabled = s.off; s.el.toggleAttribute('data-ui-disabled', s.off); show(s); });
        lock();
      },
      destroy() { doc.removeEventListener('ui-strings', words); root.remove(); made.delete(host); }
    };
    doc.addEventListener('ui-strings', words);
    host.append(root); made.set(host, me);
    words(); lock();
    return me;
  }

  UI.numbers = numbers;
  UI.part('numbers', /*@version*/'3.0.0', true);
})(window);
