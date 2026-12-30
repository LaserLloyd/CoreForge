    /* ---- Drawing the body: the rows in sight, and an empty stretch above and below for the others ---- */
    let drawn = new Map(), tall = [], tops = null, usual = 0, span = '';
    const body = () => grid.tBodies[0];
    const many = () => !plain && (!!o.source || lineCount() > MANY);
    function measure() {
      const n = lineCount();
      if (tops && tops.length === n + 1) return;
      tops = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) tops[i + 1] = tops[i] + (tall[i] || usual || 45);
    }
    const lineUnder = (y) => { let a = 0, b = lineCount() - 1; while (a < b) { const m = (a + b + 1) >> 1; if (tops[m] <= y) a = m; else b = m - 1; } return Math.max(0, a); };
    function sight() {
      const w = wrap.getBoundingClientRect(), b = body().getBoundingClientRect(), roof = Math.max(w.top + grid.tHead.offsetHeight, 0), floor = Math.min(w.bottom, global.innerHeight);
      return floor > roof ? [roof - b.top, floor - b.top] : [0, w.height ? -1 : 600];
    }
    function paint(force) {
      const n = lineCount();
      if (plain || mode !== 'ready' || !n) return;
      measure();
      let from = 0, to = n - 1;
      if (many()) { const [a, b] = sight(); if (b < a) { if (drawn.size) return; } from = Math.max(0, lineUnder(a) - SPARE); to = Math.min(n - 1, lineUnder(Math.max(a, b)) + SPARE); }
      if (!force && span === from + ' ' + to) return;
      span = from + ' ' + to;
      const want = [];
      for (let i = from; i <= to; i++) want.push(i);
      // The row that has the focus stays, wherever one scrolls: the keys go on from it.
      const held = [...drawn.values()].find((x) => x.rows.some((r) => r.contains(doc.activeElement)));
      if (held && !force && (held.n < from || held.n > to) && held.n < n) { want.push(held.n); want.sort((x, y) => x - y); }
      const next = new Map(), out = [];
      const gap = (px) => node('tr', { class: 'ui-tables__gap', 'aria-hidden': 'true', 'data-ui-made': '' }, node('td', { colspan: wide(), style: { height: px + 'px' } }));
      let last = -1;
      want.forEach((i) => {
        if (i !== last + 1) out.push(gap(tops[i] - tops[last + 1]));
        const key = keyAt(i), x = drawn.get(key) || { rows: build(i) };
        x.n = i; next.set(key, x); out.push(...x.rows); last = i;
        if (many()) x.rows[0].setAttribute('aria-rowindex', i + 2);
      });
      if (last < n - 1) out.push(gap(tops[n] - tops[last + 1]));
      drawn = next;
      const b = body();
      let at = b.firstChild;
      out.forEach((r) => { if (at === r) at = at.nextSibling; else b.insertBefore(r, at); });
      while (at) { const gone = at; at = at.nextSibling; gone.remove(); }
      if (many()) {
        grid.setAttribute('aria-rowcount', n + 1);
        if (!frozen && grid.offsetWidth) freeze();
        // What a row really measures; the guess for the others is what most of them have.
        let moved = false;
        drawn.forEach((x) => { const h = x.rows.reduce((s, r) => s + r.getBoundingClientRect().height, 0); if (h && Math.abs((tall[x.n] || usual || 45) - h) > .5) { tall[x.n] = h; moved = true; } });
        if (!usual) { const hs = [...drawn.values()].filter((x) => !x.rows[0].matches('.ui-tables__group, .ui-tables__blank')).map((x) => tall[x.n] || 45).sort((x, y) => x - y); if (hs.length) { usual = hs[hs.length >> 1]; moved = true; } }
        if (moved) { tops = null; measure(); const gaps = [...b.querySelectorAll('.ui-tables__gap > td')]; let g = 0, l = -1; want.forEach((i) => { if (i !== l + 1) gaps[g++].style.height = tops[i] - tops[l + 1] + 'px'; l = i; }); if (l < n - 1 && gaps[g]) gaps[g].style.height = tops[n] - tops[l + 1] + 'px'; }
        if (o.source) far.need(from, to);
      } else grid.removeAttribute('aria-rowcount');
      stop();
    }
    // One stop for Tab in the body: the cell or the row where one was, else the first.
    let cursor = null;                                            // { key of the line, column }
    function stop() {
      if (!editable && !rowKeys) return;
      const cells = [...body().querySelectorAll(editable ? 'td[data-key]' : 'tr[data-id]')].filter((x) => !x.hidden && !x.parentElement.hidden);
      let here = null;
      cells.forEach((x) => { const on = cursor && x.closest('tr').dataset.id === cursor.id && (!editable || x.dataset.key === cursor.col); x.tabIndex = on ? 0 : -1; if (on) here = x; });
      if (!here && cells[0]) cells[0].tabIndex = 0;
    }
    function resize() { tall = []; tops = null; usual = 0; paint(true); }

    // A table that is in the page: its own rows change places, and those that do not fit are hidden.
    function drawPlain() {
      const list = shownCols();
      grid.querySelectorAll('tbody > tr[data-ui-made]').forEach((r) => r.remove());
      const good = new Set(lines.filter((x) => x.kind === 'row').map((x) => x.rec));
      recs.forEach((r) => {
        r.tr.hidden = !good.has(r);
        if (r.more) { r.more.hidden = !good.has(r) || !openRows.has(r.id); const cell = r.more.cells[0]; if (r.more.cells.length === 1) cell.colSpan = wide(); }
        const now = list.map((c) => r.cells[c.key]).filter(Boolean), away = cols.filter((c) => !list.includes(c)).map((c) => r.cells[c.key]).filter(Boolean);
        if (now.concat(away).some((c, i) => r.tr.cells[ownKeys.length + i] !== c)) r.tr.append(...now, ...away);
        now.forEach((c, i) => { c.hidden = false; c.classList.toggle('ui-tables__first', i === 0); if (phone === 'cards') c.setAttribute('data-label', list[i].label); });
        away.forEach((c) => { c.hidden = true; });
        marks(r.tr, r);
        if (rowKeys) r.tr.tabIndex = -1;
        r.tr.setAttribute('data-id', r.id);
        if (o.onOpen) r.tr.setAttribute('data-ui-open', '');
      });
      [...grid.tBodies].forEach((b) => {
        const mine = lines.flatMap((x) => (x.kind === 'group' ? (b === body() ? [groupRow(x)] : []) : x.rec.body === b ? [x.rec.tr].concat(x.rec.more || []) : [])), rest = recs.filter((r) => r.body === b && !good.has(r)).flatMap((r) => [r.tr].concat(r.more || []));
        const want = mine.concat(rest);
        if (want.some((r, i) => b.rows[i] !== r)) b.append(...want);
      });
      stop();
    }

    function notice() {
      const cell = (x) => { body().replaceChildren(node('tr', { class: 'ui-tables__notice', 'data-ui-made': '' }, node('td', { colspan: wide() }, x))); drawn = new Map(); span = ''; };
      if (mode === 'loading') { body().replaceChildren(...Array.from({ length: 6 }, () => node('tr', { class: 'ui-tables__blank', 'data-ui-made': '' }, Array.from({ length: wide() }, () => node('td', {}, node('span', { class: 'ui-skeleton' })))))); drawn = new Map(); span = ''; grid.setAttribute('aria-busy', 'true'); UI.announce(t('waitLoading', el), el); return true; }
      grid.removeAttribute('aria-busy');
      if (mode === 'failed') { cell(UI.fault({ title: trouble.title, text: trouble.text, details: trouble.details, retry: trouble.retry })); return true; }
      if (shown) return false;
      const filtered = (search && search.value.trim()) || Object.keys(state.filters).length;
      const empty = filtered ? UI.empty({ icon: 'search', title: t('tableNoMatch', el), action: { label: t('tableNoFilters', el), onClick: () => { state.filters = {}; if (search) search.value = ''; keep(); drawChips(); again(true); } } }) : o.empty && o.empty.nodeType ? o.empty : UI.empty(Object.assign({ title: t('tableEmpty', el) }, typeof o.empty === 'string' ? { title: o.empty } : o.empty));
      if (plain) { drawPlain(); body().append(node('tr', { class: 'ui-tables__notice', 'data-ui-made': '' }, node('td', { colspan: wide() }, empty))); } else cell(empty);
      return true;
    }

    /* ---- The foot: totals of what shows ---- */
    function total(c, rows) {
      if (typeof c.total === 'function') return c.total(rows.map((r) => r.row));
      const v = SUMS[c.total](rows.map((r) => valueOf(r, c)).filter((x) => !nothing(x)).map(Number), rows);
      return c.total === 'count' ? UI.formatNumber(v) : words(Object.assign({}, c, c.total === 'mean' ? { format: Object.assign({ maximumFractionDigits: Math.max(1, (c.format && c.format.minimumFractionDigits) || 0) }, c.format) } : {}), v);
    }
    let foot = null;
    function drawFoot() {
      const list = shownCols(), sums = list.some((c) => c.total) && mode === 'ready' && shown;
      if (!sums) { if (foot) foot.remove(); foot = null; return; }
      const rows = o.source ? [] : lines.flatMap((x) => (x.kind === 'group' ? x.rows : state.group ? [] : [x.rec]));
      const said = (c) => (o.source ? (far.totals && !nothing(far.totals[c.key]) ? words(c, far.totals[c.key]) : '') : total(c, rows));
      const tr = node('tr', { class: 'ui-tables__total', 'data-ui-made': '' }, ownKeys.map((k) => node('td', { class: 'ui-tables__own', 'data-own': k })), list.map((c, i) => { const x = c.total ? said(c) : i === 0 ? t('tableTotal', el) : ''; return node(i ? 'td' : 'th', { scope: i ? null : 'row', class: (c.type === 'number' ? 'num' : '') + (i === 0 ? ' ui-tables__first' : ''), 'data-label': phone === 'cards' && c.total ? c.label : null }, x && x.nodeType ? x : String(x)); }));
      if (foot) foot.replaceWith(tr); else (grid.tFoot || grid.createTFoot()).append(tr);
      foot = tr;
      // A sum can be longer than anything above it.
      if (frozen) list.forEach((c, i) => { const x = tr.cells[ownKeys.length + i]; if (c.total && !state.widths[c.key] && x.scrollWidth > x.clientWidth + 1) { frozen[c.key] = widthOf(c) + x.scrollWidth - x.clientWidth + 16; c.width = 0; widths(); } });
    }

    /* ---- All of it ---- */
    function draw() {
      if (editing) editing.drop();
      const held = body().contains(doc.activeElement);
      drawHead();
      drawn = new Map(); span = ''; tops = null; tall = [];
      if (!notice()) { if (plain) drawPlain(); else paint(true); }
      root.toggleAttribute('data-ui-many', many());
      drawFoot(); drawBar();
      // The keys go on from the row where one was, wherever it is now.
      if (held && !body().contains(doc.activeElement)) { const x = body().querySelector('[tabindex="0"]'); if (x) x.focus({ preventScroll: true }); }
      const n = o.source ? far.total : recs.length;
      count.textContent = mode === 'ready' && n !== null ? (shown === n || o.source ? t('tableCount', el, { count: UI.formatNumber(shown) }) : t('tableOf', el, { n: UI.formatNumber(shown), total: UI.formatNumber(n) })) : '';
      root.dispatchEvent(new CustomEvent('ui-table', { bubbles: true, detail: { shown } }));
      return shown;
    }
    // Another order or other rows: asked of the source, or worked out here.
    function again(rewind) {
      if (o.source) { far.ask(); return shown; }
      if (plain) gather();
      compute();
      if (rewind && many()) wrap.scrollTop = 0;
      return draw();
    }

