    /* ---- On the page ----
       One table for each file, its rows in blocks. A block far from the window is one empty row of its height. */
    const stops = [], blocks = new WeakMap(); let eye = null, line = 0;
    const cell = (kind, sign, text, f, spans) => {
      const c = node('td', { class: 'ui-diff__text', 'data-kind': kind, 'data-sign': sign }), cr = kind !== 'same' && text.endsWith('\r');
      c.append(coloured(text.replace(/\r$/, ''), f.lang)); if (spans) mark(c, spans, kind === 'del' ? 'del' : 'ins');
      if (cr) c.append(node('span', { class: 'ui-diff__sign', 'data-sign': '\u240d', title: 'CR' }));
      return c;
    };
    const number = (list, i, kind) => { const n = i < 0 ? '' : list ? list[i] : i + 1; return node('td', { class: 'ui-diff__n', 'data-kind': kind, 'data-n': n === '' || Number.isNaN(n) ? null : n }); };
    const none = () => [number(null, -1, 'none'), node('td', { class: 'ui-diff__text', 'data-kind': 'none' })];

    // A patch without line numbers has no columns for them.
    const plain = (f) => { if (f.plain === undefined) f.plain = !!f.numA && ![f.numA, f.numB].some((l) => l.some((n) => n >= 0)); return f.plain; }, columns = (f) => (side() ? 2 : 1) + (plain(f) ? 0 : 2);

    function row(f, r) {
      const wide = side();
      if (r.k === 'gap' || r.k === 'head') {
        const b = r.block, all = r.k === 'gap' ? t('diffHidden', host, { count: UI.formatNumber(r.n) }) : b.head || '';
        const open = (n, where) => { if (where === 'all') b.first = b.n; else if (where === 'first') b.first += n; else b.rest += n; layout(f); const c = body.querySelector(`[data-file="${files.indexOf(f)}"] [data-gap="${b.a}"] button`); if (c) c.focus({ preventScroll: true }); else { const s = f.el.querySelector('.ui-diff__scroll'); s.focus({ preventScroll: true }); } };
        const button = (icon, word, act) => node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', type: 'button', 'aria-label': word, title: word, on: { click: act } }, UI.icon(icon));
        const inner = r.k === 'head' ? node('span', { class: 'ui-diff__at', text: (Number.isNaN(b.na) ? '' : t('diffFrom', host, { n: b.nb || b.na })) + (all ? '  ' + all : '') }) : node('div', { class: 'ui-diff__gap' },
          r.n > 20 && b.first > 0 && button('chevron-down', t('diffDown', host), () => open(20, 'first')), r.n > 20 && b.rest > 0 && button('chevron-up', t('diffUp', host), () => open(20, 'rest')),
          node('button', { class: 'ui-diff__all', type: 'button', on: { click: () => open(0, 'all') } }, UI.icon('arrow-up-down'), all));
        return node('tr', { class: 'ui-diff__fold', 'data-gap': b.a }, node('td', { colspan: columns(f) }, inner));
      }
      if (r.k === 'end') return node('tr', { class: 'ui-diff__fold' }, node('td', { colspan: columns(f) }, node('span', { class: 'ui-diff__at', text: t(r.side ? 'diffNoEndNew' : 'diffNoEndOld', host) })));
      if (r.k === 'same') return node('tr', null, number(f.numA, r.a, 'same'), wide && cell('same', ' ', f.A[r.a], f), number(f.numB, r.b, 'same'), cell('same', ' ', f.B[r.b], f));
      if (r.k === 'both') {
        const m = r.paired ? marksOf(f, r.a, r.b) : null;
        return node('tr', null, r.a < 0 ? none() : [number(f.numA, r.a, 'del'), cell('del', '\u2212', f.A[r.a], f, m && m[0])], r.b < 0 ? none() : [number(f.numB, r.b, 'add'), cell('add', '+', f.B[r.b], f, m && m[1])]);
      }
      if (r.k === 'del') { const m = marksOf(f, r.a, r.p); return node('tr', null, number(f.numA, r.a, 'del'), number(null, -1, 'del'), cell('del', '\u2212', f.A[r.a], f, m && m[0])); }
      const m = marksOf(f, r.p, r.b); return node('tr', null, number(null, -1, 'add'), number(f.numB, r.b, 'add'), cell('add', '+', f.B[r.b], f, m && m[1]));
    }

    function fill(el) {
      const x = blocks.get(el); if (!x || x.full) return;
      x.full = true; el.replaceChildren(...x.f.rows.slice(x.from, x.to).map((r) => row(x.f, r)));
    }
    function drain(el) {
      const x = blocks.get(el), sel = global.getSelection();
      if (!x || !x.full || el.contains(doc.activeElement) || (sel && !sel.isCollapsed && sel.containsNode(el, true))) return;
      x.high = el.getBoundingClientRect().height || x.high; x.full = false; rest(el, x);
    }
    const rest = (el, x) => el.replaceChildren(node('tr', { 'aria-hidden': 'true' }, node('td', { colspan: columns(x.f), style: { height: x.high + 'px', padding: '0' } })));

    // As wide as its longest line, in letters; those of East Asia take two.
    const letters = (s) => { let n = s.length; if (/[^\u0000-\u10ff]/.test(s)) for (const c of s) if (c > '\u10ff') n++; const tabs = s.split('\t').length - 1; return n + tabs * 3; };
    const longest = (f) => { let n = 0; [f.A, f.B].forEach((l) => l.forEach((s) => { if (s.length * 2 > n) n = Math.max(n, letters(s)); })); return Math.min(n, 5000); };

    function table(f) {
      const wide = side(), digits = String(Math.max(f.A.length, f.B.length, ...(f.numA || []).slice(-1), ...(f.numB || []).slice(-1)) || 1).length;
      f.rows = rowsOf(f); f.lang = languageOf(o, f); if (!wrap && f.long === undefined) f.long = longest(f);
      const num = () => node('col', { class: 'ui-diff__cn' }), words = ['diffOldLine', 'diffNewLine', 'diffText'].map((k) => t(k, host)), th = (text) => node('th', { scope: 'col' }, node('span', { class: 'ui-visually-hidden', text }));
      const tab = node('table', { class: 'ui-diff__table', 'data-view': wide ? 'side' : 'one', 'data-wrap': wrap ? '' : null, 'data-plain': plain(f), 'aria-label': nameOf(f) || o.label || t('diffLabel', host) },
        node('colgroup', null, wide ? [num(), node('col'), num(), node('col')] : [num(), num(), node('col')]), node('thead', { class: 'ui-diff__head' }, node('tr', null, wide ? [th(words[0]), th(words[2]), th(words[1]), th(words[2])] : words.map(th))));
      tab.style.setProperty('--ui-diff-digits', digits); if (!wrap) tab.style.minWidth = `calc(${(f.long + 3) * (wide ? 2 : 1)} * 1ch + ${2 * (digits + 2)}ch + 32px)`;
      if (!line) line = 21;
      for (let from = 0; from < f.rows.length; from += BLOCK) {
        const to = Math.min(f.rows.length, from + BLOCK), el = node('tbody'), x = { f, from, to, high: (to - from) * line, full: false };
        blocks.set(el, x); tab.append(el);
        if (from === 0) fill(el); else rest(el, x);
        if (eye) eye.observe(el); else fill(el);
      }
      return tab;
    }
    const nameOf = (f) => (f.from && f.to && f.from !== f.to ? `${f.from} \u2192 ${f.to}` : f.to || f.from || '');
    const counts = (f) => node('span', { class: 'ui-diff__counts', role: 'img', 'aria-label': t('diffCounts', host, { added: f.added, removed: f.removed }) }, node('span', { 'data-kind': 'add', text: '+' + UI.formatNumber(f.added) }), node('span', { 'data-kind': 'del', text: '\u2212' + UI.formatNumber(f.removed) }));

    // All files anew, or the one whose fold was opened: that keeps its place in the window.
    function layout(only) {
      const list = only ? [only] : files, inside = !!o.height;
      root.setAttribute('aria-label', o.label || o.title || t('diffLabel', host)); root.toggleAttribute('data-ui-narrow', narrow);
      body.style.maxBlockSize = inside ? (typeof o.height === 'number' ? o.height + 'px' : o.height) : ''; body.toggleAttribute('data-ui-inside', inside);
      if (!only) { if (eye) eye.disconnect(); eye = global.IntersectionObserver ? new global.IntersectionObserver((seen) => seen.forEach((e) => { if (e.isIntersecting) fill(e.target); else drain(e.target); }), { root: inside ? body : null, rootMargin: '800px 0px' }) : null; }
      list.forEach((f) => {
        const old = f.el && f.el.querySelector('.ui-diff__scroll'), empty = !f.added && !f.removed;
        const note = (f.notes || []).map((n) => t({ new: 'diffNew', gone: 'diffGone', binary: 'diffBinary' }[n], host)).join(', ');
        const scroll = node('div', { class: 'ui-diff__scroll', tabindex: '0', role: 'group', 'aria-label': nameOf(f) || t('diffLabel', host), dir: 'ltr' }, f.blocks.length > 0 && !(empty && f.whole) ? table(f) : null, empty && !note && node('p', { class: 'ui-diff__none', dir: 'auto', text: t('diffSame', host) }));
        if (only && old) { const left = old.scrollLeft; old.replaceWith(scroll); scroll.scrollLeft = left; return; }
        const head = files.length > 1 || note ? node('button', { class: 'ui-diff__file', type: 'button', 'aria-expanded': String(f.open), on: { click: () => { f.open = !f.open; head.setAttribute('aria-expanded', String(f.open)); scroll.hidden = !f.open; } } }, UI.icon('chevron-down'), node('span', { class: 'ui-diff__name', dir: 'ltr', text: nameOf(f) }), note && node('span', { class: 'ui-badge', text: note }), (f.added || f.removed) ? counts(f) : null) : null;
        f.el = node('section', { class: 'ui-diff__one', 'data-file': files.indexOf(f) }, head, scroll); scroll.hidden = !f.open;
      });
      if (!only) body.replaceChildren(...(files.length ? files.map((f) => f.el) : [node('p', { class: 'ui-diff__none', text: t('diffSame', host) })]));
      const first = body.querySelector('.ui-diff__table[data-wrap] tbody tr:not(.ui-diff__fold), .ui-diff__table:not([data-wrap]) tbody tr:not(.ui-diff__fold)'); if (first && !wrap) line = first.getBoundingClientRect().height || line;
    }
