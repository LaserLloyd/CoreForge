/* ui-tables.js: tables with search, filters, columns to move and resize, rows to choose, open and edit, groups,
   totals, and any number of rows (optional part of ThemeForge; needs ui-components.js, ui-layers.js, ui-lists.js,
   ui-menus.js, ui-select.js and ui-dates.js). Directions: docs/parts/tables.md, tables.data.md, tables.edit.md

     <table class="ui-table" data-ui-table="models" data-tools> … <th data-sort="number">Size</th> … </table>
     UIComponents.table(host, { name: 'models', columns: [{ key: 'name', label: 'Name' }, { key: 'size', type: 'number' }], rows });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.panel || !UI.table || !UI.menu || !UI.select || !UI.date) { global.console.error('ui-tables.js needs ui-components.js, ui-layers.js, ui-lists.js, ui-menus.js, ui-select.js and ui-dates.js of the same release before it'); return; }
  if (UI.table.full) return;
  const doc = global.document;
  const { node, t } = UI;
  const small = UI.table, { compare, collator, cellValue } = small.sums;
  const tables = new WeakMap();
  const MANY = 150;                  // from here on only the rows in sight are drawn
  const PAGE = 100;                  // rows asked of a source at once
  const SPARE = 8;                   // rows drawn above and below those in sight
  const OWN = 44;                    // px: the columns for the tick and for "more"
  const lower = (s) => String(s === null || s === undefined ? '' : s).toLowerCase();
  const isRtl = (el) => global.getComputedStyle(el).direction === 'rtl';
  const nothing = (v) => v === null || v === undefined || v === '';

  /*@include values*/
  /* table(el, options): el is a <table> with its rows in it, or a place for one that is drawn from `rows` or `source`. */
  function table(el, options = {}) {
    if (tables.has(el)) return tables.get(el);
    if (small.of(el)) small.of(el).destroy();
    const o = options, given = el.tagName === 'TABLE' ? el : null, d = el.dataset, plain = !!given && !o.rows && !o.source && !o.columns;
    const flag = (name) => (o[name] !== undefined ? o[name] : d[name] === undefined ? undefined : d[name] === '' ? true : d[name] === 'false' ? false : d[name]);
    const name = o.name || d.uiTable || '', store = name ? UI.keep('ui-table:' + name) : null, saved = (store && store.get()) || {};
    const tools = flag('tools') === undefined ? !plain : flag('tools'), pick = flag('select'), more = o.expand || (plain && given.querySelector('tr[data-more]') ? true : null), phone = flag('phone') || 'scroll';
    const grid = given || node('table', { class: 'ui-table ui-table--hover' });
    if (!grid.tHead) grid.createTHead();
    if (!grid.tBodies.length) grid.append(node('tbody'));

  /*@include columns*/
  /*@include rows*/
  /*@include frame*/
  /*@include heads*/
  /*@include filters*/
  /*@include lines*/
  /*@include body*/
  /*@include server*/
  /*@include choosing*/
  /*@include editing*/
  /*@include keys*/
    /* ---- The page around it ---- */
    let frame = 0, waitFor = 0;
    const onScroll = (e) => { if (!many() || (e.target !== doc && e.target.contains && !e.target.contains(grid))) return; if (!frame) frame = global.requestAnimationFrame(() => { frame = 0; paint(); }); };
    doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
    let was = 0;
    const settle = () => {
      const w = root.clientWidth;
      root.toggleAttribute('data-ui-cards', phone === 'cards' && !!w && w < 600);
      // While it fits, the head can stay at the top of the window; a frame that scrolls keeps it to itself.
      if (!height) { root.removeAttribute('data-ui-fits'); root.toggleAttribute('data-ui-fits', wrap.scrollWidth <= wrap.clientWidth + 1); }
      if (w !== was) { const had = was; was = w; if (had && w) resize(); else if (w) { widths(); paint(true); } }
    };
    const eye = new global.ResizeObserver(() => (was ? global.requestAnimationFrame(settle) : settle()));      // drawing inside the observer makes the browser complain
    eye.observe(root);
    const typed = () => { if (o.source) { global.clearTimeout(waitFor); waitFor = global.setTimeout(() => far.ask(), 200); return; } again(true); say(); };
    if (search) search.addEventListener('input', typed);
    // Rows that are not drawn are not found by the browser's search; the table's own finds them. Once more, and it is the browser's.
    root.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'f' && many() && search && doc.activeElement !== search) { e.preventDefault(); search.focus(); search.select(); } });
    const spoke = () => { topBar(); drawChips(); recs.forEach((r) => { r.text = undefined; }); headNow = ''; draw(); };
    doc.addEventListener('ui-strings', spoke);

    // Everything that fits, as rows of texts; from a source page after page.
    async function sheet() {
      const list = shownCols();
      let rows = rowsShown();
      if (chosen.size) rows = rows.filter((r) => chosen.has(r.id));
      else if (o.source) { rows = []; for (let at = 0; at < far.total; at += PAGE) { const got = await o.source(Object.assign({ offset: at, limit: PAGE, signal: far.call.signal }, far.query())); rows.push(...(Array.isArray(got) ? got : got.rows).map(record)); } }
      const cell = (r, c) => { const v = valueOf(r, c); return c.text ? String(c.text(r.row)) : nothing(v) ? '' : c.type === 'number' || c.type === 'date' ? String(v) : words(c, v); };
      return [list.map((c) => c.label)].concat(rows.map((r) => list.map((c) => cell(r, c))));
    }

    const me = {
      node: root,
      get rows() { return recs.map((r) => r.row); },
      // Other rows: what is chosen, open and scrolled to stays, by id.
      set rows(next) { load(next); },
      get shown() { return rowsShown().map((r) => r.row); },
      get selected() { return pickedRows(); },
      set selected(ids) { chosen.clear(); choose([].concat(ids || []).map((x) => (x !== null && typeof x === 'object' ? String(idOf(x)) : x)), true); },
      get state() { return JSON.parse(JSON.stringify(Object.assign({}, state, { group: typeof state.group === 'string' ? state.group : '' }))); },
      set state(s) { take(s); if (s.widths) frozen = null; headNow = ''; keep(); look(); drawChips(); again(); },
      sort(which, way) { const c = typeof which === 'number' ? cols[which] : byKey.get(which); if (c) sort(c, way === 'desc' ? -1 : way === 'asc' ? 1 : 0); },
      filter(key, f) { if (byKey.has(key)) setFilter(key, f); },
      group, expand,
      show(key, on) { state.hidden = state.hidden.filter((k) => k !== key); if (!on) state.hidden.push(key); frozen = null; keep(); draw(); if (many()) resize(); },
      columns: () => state.order.map((k) => byKey.get(k)).map((c) => ({ label: c.label, checked: !state.hidden.includes(c.key), stay: true, disabled: c.always, run: (on) => me.show(c.key, on) })),
      // After something changed: all of it, or one row by its id.
      update(id) {
        if (id === undefined) { recs.forEach((r) => { r.v.clear(); r.text = undefined; }); const y = wrap.scrollTop, n = again(); wrap.scrollTop = y; return n; }
        const rec = recById(id);
        if (!rec || plain) return again();
        rec.v.clear(); rec.text = undefined;
        const x = drawn.get('r' + rec.id);
        if (x && !x.rows[0].querySelector('[data-ui-editing]')) { const held = x.rows[0].contains(doc.activeElement), next = build(x.n); x.rows[0].before(...next); x.rows.forEach((r) => r.remove()); x.rows = next; stop(); if (held) { const f = next[0].querySelector('[tabindex="0"]') || next[0]; f.focus({ preventScroll: true }); } }
        drawFoot();
        return shown;
      },
      reload() { if (o.source) far.ask(); else if (typeof o.rows === 'function') load(o.rows); },
      edit(id, key) { const n = lines.findIndex((l) => l.kind === 'row' && l.rec.id === String(id)), td = n >= 0 && focusAt(n, key); if (td) edit(td); },
      loading() { mode = 'loading'; draw(); },
      fail(why = {}) { mode = 'failed'; trouble = why instanceof Error ? { details: why } : why; draw(); },
      csv: async () => (await sheet()).map(line).join('\r\n'),
      async copy() { const rows = await sheet(), ok = await UI.copy(rows.map((r) => r.map((c) => c.replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n')); UI.announce(t(ok ? 'copied' : 'copyFailed', el), el); return ok; },
      async export(file) {
        const url = URL.createObjectURL(new Blob(['\ufeff' + await me.csv()], { type: 'text/csv;charset=utf-8' })), a = node('a', { download: file || (name || 'table') + '.csv' });
        a.href = url; root.append(a); a.click(); a.remove();
        global.setTimeout(() => URL.revokeObjectURL(url), 10000);
      },
      reset() { Object.assign(state, first()); frozen = null; headNow = ''; if (search) search.value = ''; keep(); look(); drawChips(); again(true); },
      destroy() {
        eye.disconnect(); doc.removeEventListener('scroll', onScroll, { capture: true }); doc.removeEventListener('ui-strings', spoke); if (search) search.removeEventListener('input', typed);
        if (far.call) far.call.abort();
        if (given) root.replaceWith(given); else root.remove();
        tables.delete(el);
      }
    };
    // Rows, a promise of them, or a function that gives either and is asked again by Retry and reload().
    let turn = 0;
    function load(rows) {
      const mine = ++turn, got = typeof rows === 'function' ? new Promise((ok) => ok(rows())) : rows;
      if (got && got.then) {
        mode = 'loading'; draw();
        return got.then((x) => { if (mine === turn) load(x); }, (e) => { if (mine !== turn) return; global.console.error('UIComponents.table: rows failed', e); mode = 'failed'; trouble = { details: e, retry: typeof rows === 'function' ? () => load(rows) : null }; draw(); });
      }
      const y = wrap.scrollTop;
      mode = 'ready'; recs = (got || []).map(record);
      const ids = new Set(recs.map((r) => r.id));
      [...chosen].forEach((id) => { if (!ids.has(id)) chosen.delete(id); });
      compute(); draw();
      if (y) { wrap.scrollTop = y; paint(); }
      return undefined;
    }

    root.append(...[top, chips, wrap, pick ? bar : null].filter(Boolean));
    grid.classList.add('ui-tables__table');
    if (editable) grid.setAttribute('role', 'grid');
    tables.set(el, me);
    look(); topBar(); drawChips();
    if (o.source) far.ask(); else if (plain) again(); else load(o.rows);
    return me;
  }

  UI.table = table;
  UI.table.full = true;
  UI.table.of = (el) => tables.get(el) || small.of(el);
  UI.table.sums = { compare, collator, cellValue, fits, told, words, csv: (rows) => rows.map(line).join('\r\n') };
  // Those the small one of `lists` took before this file came.
  doc.querySelectorAll('table[data-ui-table]').forEach((el) => { if (small.of(el)) table(el); });
  UI.part('tables', /*@version*/'', true);
})(window);
