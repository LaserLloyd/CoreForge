  /* ---- The calendar -----------------------------------------------------------------------
     calendar(host, { value, kind, months, min, max, off, mark, weeks, first, locale, onPick }): in the page by itself, or in the
     panel of a field. value is a day or [from, to]. `kind` is 'date', 'month' or 'week'. */
  function calendar(host, o = {}) {
    let L = local(o.locale);
    const kind = o.kind || 'date', first = () => (kind === 'week' ? 1 : o.first || L.first), count = o.months || 1;
    const ask = (x) => (typeof x === 'function' ? x() : x);
    const pair = (v) => { const p = [].concat(v || []); return [p[0] || '', p[1] || p[0] || '']; };
    let value = pair(ask(o.value)), view = kind === 'month' ? 'months' : 'days', hover = '';
    let cursor = value[0] || today(), page = cursor.slice(0, 7);
    if (!value[0]) { const min = ask(o.min), max = ask(o.max); if (min && cursor < min) cursor = min; if (max && cursor > max) cursor = max; page = cursor.slice(0, 7); }
    const root = node('div', { class: 'ui-cal' });
    const size = () => (view === 'days' ? 'day' : view === 'months' ? 'month' : 'year');
    const from = (day) => (view === 'days' ? day : view === 'months' ? day.slice(0, 7) + '-01' : day.slice(0, 4) + '-01-01');
    const to = (day) => (view === 'days' ? day : view === 'months' ? lastOf(day) : day.slice(0, 4) + '-12-31');
    // What cannot be chosen: outside min and max, or what the app says. A month or a year goes when all of it does.
    const off = (day) => { const min = ask(o.min), max = ask(o.max); return !!((min && to(day) < min) || (max && from(day) > max) || (view === 'days' && o.off && o.off(day))); };

    function pane(month, n) {
      const arrow = (by, word) => { const last = by < 0 ? n === 0 : n === count - 1 || view !== 'days'; return node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-cal__step', type: 'button', 'aria-label': t(word, root), style: { visibility: last ? 'visible' : 'hidden' }, on: { click: () => turn(by) } }, UI.icon(by < 0 ? 'chevron-left' : 'chevron-right')); };
      const year = Number(month.slice(0, 4)), base = year - whole(year, 12);
      const words = view === 'days' ? L.month(month + '-01') : view === 'months' ? L.n(year) : L.n(base) + ' – ' + L.n(base + 11);
      const title = view === 'years' ? node('span', { class: 'ui-cal__title', text: words })
        : node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-cal__title', type: 'button', 'aria-label': words + ', ' + t('dateFar', root), on: { click: () => { view = view === 'days' ? 'months' : 'years'; draw(true); } } }, words, UI.icon('chevron-down'));
      const head = node('div', { class: 'ui-cal__head' }, arrow(-1, 'datePrevious'), title, arrow(1, 'dateNextPage'));
      const cell = (day, text, name, dim) => node('td', { role: 'gridcell' }, node('button', { class: 'ui-cal__cell', type: 'button', tabindex: -1, 'data-day': day, 'data-ui-dim': dim || null, 'aria-label': name }, node('span', { text })));
      let grid;
      if (view === 'days') {
        const start = weekStart(month + '-01', first()), weeks = o.weeks || kind === 'week';
        grid = node('table', { class: 'ui-cal__grid', role: 'grid', 'aria-label': words },
          node('thead', {}, node('tr', {}, weeks && node('th', { class: 'ui-cal__week' }, node('span', { class: 'ui-visually-hidden', text: t('dateWeekShort', root) })), Array.from({ length: 7 }, (_, i) => { const d = whole(first() - 1 + i, 7); return node('th', { scope: 'col', abbr: L.days[d], text: L.dayShort[d].length > 4 ? L.dayTiny[d] : L.dayShort[d] }); }))),
          node('tbody', {}, Array.from({ length: 6 }, (_, w) => node('tr', {}, weeks && node('th', { class: 'ui-cal__week', scope: 'row', text: L.n(Number(weekOf(plus(start, w * 7 + 3)).slice(6))) }),
            Array.from({ length: 7 }, (_, i) => { const day = plus(start, w * 7 + i), out = day.slice(0, 7) !== month; return out && count > 1 ? node('td') : cell(day, L.n(Number(day.slice(8))), L.full(day), out); })))));
      } else {
        const list = view === 'months' ? L.short.map((x, i) => [year + '-' + two(i + 1) + '-01', x, L.month(two(year, 4) + '-' + two(i + 1) + '-01')]) : Array.from({ length: 12 }, (_, i) => [two(base + i, 4) + '-01-01', L.n(base + i), L.n(base + i)]);
        grid = node('table', { class: 'ui-cal__grid ui-cal__grid--wide', role: 'grid', 'aria-label': words }, node('tbody', {}, [0, 3, 6, 9].map((r) => node('tr', {}, list.slice(r, r + 3).map((x) => cell(...x))))));
      }
      return node('div', { class: 'ui-cal__pane' }, head, grid);
    }
    function draw(focus) {
      const held = focus || root.contains(doc.activeElement);
      root.setAttribute('data-ui-view', view);
      root.replaceChildren(...Array.from({ length: view === 'days' ? count : 1 }, (_, n) => pane(plusMonths(page + '-01', n).slice(0, 7), n)));
      paint();
      if (held) stand();
    }
    const cells = () => [...root.querySelectorAll('[data-day]')];
    const stand = () => { const c = cells().find((x) => x.tabIndex === 0); if (c) c.focus({ preventScroll: true }); };
    // Which are chosen, between the two, today, off: marks only, the cells stay.
    function paint() {
      let [a, b] = value;
      if (kind === 'week' && a) { a = weekStart(a, 1); b = plus(a, 6); }
      if (kind === 'week' && hover) hover = weekStart(hover, 1);
      const half = o.half && o.half(), now = today(), list = cells();
      if (half && hover) [a, b] = hover < half ? [hover, half] : [half, hover];
      const at = list.some((c) => c.dataset.day === from(cursor)) ? from(cursor) : (list.find((c) => !c.hasAttribute('data-ui-dim')) || list[0]).dataset.day;
      list.forEach((c) => {
        const day = c.dataset.day, starts = !!a && from(a) === day, ends = !!b && from(b) === day, inside = !!a && day >= from(a) && day <= from(b), no = off(day);
        const set = (k, on) => c.toggleAttribute(k, on);
        set('data-ui-start', starts); set('data-ui-end', ends); set('data-ui-in', inside && from(a) !== from(b));
        set('data-ui-week', kind === 'week' && view === 'days' && !!hover && day >= hover && day <= plus(hover, 6));
        c.parentElement.setAttribute('aria-selected', String(starts || ends || inside));
        if (from(now) === day) c.setAttribute('aria-current', 'date'); else c.removeAttribute('aria-current');
        if (no) c.setAttribute('aria-disabled', 'true'); else c.removeAttribute('aria-disabled');
        c.tabIndex = day === at && c === list.find((x) => x.dataset.day === at) ? 0 : -1;
        const mark = view === 'days' && o.mark && o.mark(day), old = c.querySelector('.ui-cal__mark');
        if (old) old.remove();
        if (mark) { c.append(node('i', { class: 'ui-cal__mark', 'aria-hidden': 'true', 'data-ui-tone': mark.tone || null })); if (mark.label) { c.title = mark.label; c.setAttribute('aria-label', L.full(day) + ', ' + mark.label); } }
      });
    }
    // The page of the calendar: a month, a year or twelve years on.
    const wide = () => ({ days: 1, months: 12, years: 144 })[view];
    function turn(by) { page = plusMonths(page + '-01', by * wide()).slice(0, 7); cursor = plusMonths(cursor, by * wide()); draw(); }
    function go(day) {
      cursor = day;
      const m = day.slice(0, 7), last = plusMonths(page + '-01', count - 1).slice(0, 7);
      const shown = view === 'days' ? m >= page && m <= last : view === 'months' ? m.slice(0, 4) === page.slice(0, 4) : Math.floor(m.slice(0, 4) / 12) === Math.floor(page.slice(0, 4) / 12);
      if (!shown) { page = m < page || count === 1 ? m : plusMonths(m + '-01', 1 - count).slice(0, 7); draw(true); } else { paint(); stand(); }
    }
    function press(day) {
      if (off(day)) return;
      cursor = day;
      if (size() !== kind && !(size() === 'day')) { page = view === 'years' ? day.slice(0, 5) + page.slice(5) : day.slice(0, 7); cursor = page + '-01'; view = view === 'years' ? 'months' : 'days'; draw(true); return; }
      if (!o.value || typeof o.value !== 'function') value = pair(kind === 'week' ? weekStart(day, 1) : day);
      if (o.onPick) o.onPick(kind === 'month' ? day.slice(0, 7) : kind === 'week' ? weekOf(day) : day);
      update();
    }
    root.addEventListener('click', (e) => { const c = e.target.closest('[data-day]'); if (c) press(c.dataset.day); });
    root.addEventListener('pointerover', (e) => { const c = e.target.closest('[data-day]'); if (e.pointerType === 'touch' || (c ? c.dataset.day : '') === hover) return; hover = c ? c.dataset.day : ''; if (kind === 'week' || o.half) paint(); });
    root.addEventListener('pointerleave', () => { if (hover) { hover = ''; paint(); } });
    root.addEventListener('keydown', (e) => {
      if (!e.target.closest('[data-day]') || e.ctrlKey || e.metaKey || e.altKey) return;
      const side = isRtl(root) ? -1 : 1, unit = size(), row = unit === 'day' ? 7 : 3;
      const by = { ArrowRight: side, ArrowLeft: -side, ArrowDown: row, ArrowUp: -row }[e.key], leaf = { PageDown: 1, PageUp: -1 }[e.key];
      const step = (n) => (unit === 'day' ? plus(cursor, n) : plusMonths(cursor, n * (unit === 'month' ? 1 : 12)));
      let next = '';
      if (by) next = step(by);
      else if (leaf) next = plusMonths(cursor, leaf * wide() * (e.shiftKey && unit === 'day' ? 12 : 1));
      else if (e.key === 'Home' || e.key === 'End') { const n = unit === 'day' ? whole(weekday(cursor) - first(), 7) : whole(unit === 'month' ? cursor.slice(5, 7) - 1 : Number(cursor.slice(0, 4)), 3); next = step(e.key === 'Home' ? -n : row === 7 ? 6 - n : 2 - n); }
      if (!next) return;
      e.preventDefault(); e.stopPropagation();
      go(next);
      if (o.half) { hover = next; paint(); }
    });
    // A finger to the side turns the page.
    const stop = UI.drag(root, { filter: (e) => e.pointerType !== 'mouse', late: () => true, start: (d) => Math.abs(d.dx) > Math.abs(d.dy), end: (d) => { if (!d.cancelled) turn((d.dx < 0 ? 1 : -1) * (isRtl(root) ? -1 : 1)); } });

    function update() { value = o.value && typeof o.value === 'function' ? pair(o.value()) : value; paint(); }
    const words = () => { L = local(o.locale); draw(); };
    doc.addEventListener('ui-strings', words);
    draw();
    if (host) host.append(root);
    return {
      node: root,
      get value() { return value[0]; },
      set value(v) { value = pair(v); if (value[0]) { cursor = value[0]; page = cursor.slice(0, 7); } draw(); },
      // Shows a day and what is chosen now, without taking the focus.
      show(day) { value = o.value && typeof o.value === 'function' ? pair(o.value()) : value; if (day) { const m = day.slice(0, 7); cursor = day; if (m < page || m > plusMonths(page + '-01', count - 1).slice(0, 7)) page = m; } if (kind !== 'month') view = 'days'; draw(); },
      update, focus: stand, destroy() { stop(); doc.removeEventListener('ui-strings', words); root.remove(); }
    };
  }

