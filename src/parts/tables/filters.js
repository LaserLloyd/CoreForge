    /* ---- Sorting, groups, filters ---- */
    function sort(c, way, also) {
      const n = state.sort.findIndex((s) => s.key === c.key), s = state.sort[n];
      const next = way || (s ? -s.way : c.first === 'desc' ? -1 : 1);
      if (also) { if (s) s.way = next; else state.sort.push({ key: c.key, way: next }); } else state.sort = [{ key: c.key, way: next }];
      keep(); again();
      UI.announce(t(next > 0 ? 'sortedUp' : 'sortedDown', el, { name: c.label }), el);
    }
    function group(key) { state.group = key; shut.clear(); keep(); again(); }
    function setFilter(key, f) { if (idle(f)) delete state.filters[key]; else state.filters[key] = f; keep(); drawChips(); again(true); }
    const say = () => { global.clearTimeout(say.t); say.t = global.setTimeout(() => UI.announce(t('tableFound', el, { count: UI.formatNumber(shown) }), el), 700); };

    let asking = null;                                            // the column whose filter is being made
    function drawChips() {
      const list = Object.keys(state.filters).concat(asking && !state.filters[asking] ? [asking] : []).map((k) => byKey.get(k));
      chips.hidden = !list.length;
      const had = new Map([...chips.children].map((c) => [c.dataset.key, c]));
      const make = (c) => node('span', { class: 'ui-chip ui-tables__chip', 'data-key': c.key }, node('button', { class: 'ui-tables__edit', type: 'button', 'aria-haspopup': 'dialog', on: { click: () => ask(c) } }), node('button', { class: 'ui-chip__remove', type: 'button', on: { click: () => { setFilter(c.key, null); if (search) search.focus(); } } }));
      const now = list.map((c) => {
        const chip = had.get(c.key) || make(c), f = state.filters[c.key];
        chip.firstChild.replaceChildren(node('b', { text: c.label }), f ? ' ' + told(c, f) : ' …');
        chip.lastChild.setAttribute('aria-label', t('selectRemove', el, { name: c.label }));
        return chip;
      });
      const clear = list.length > 1 ? chips.querySelector('.ui-tables__none') || node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-tables__none', type: 'button', on: { click: () => { state.filters = {}; keep(); drawChips(); again(true); } } }) : null;
      if (clear) clear.textContent = t('tableNoFilters', el);
      const want = clear ? now.concat(clear) : now;
      if (want.length !== chips.children.length || want.some((x, i) => chips.children[i] !== x)) chips.replaceChildren(...want);
    }
    const filterKind = (c) => (typeof c.filter === 'string' ? c.filter : c.type);
    function ask(c) {
      asking = c.key;
      drawChips();
      const chip = [...chips.children].find((x) => x.dataset.key === c.key), kind = filterKind(c), f = Object.assign({}, state.filters[c.key]);
      const set = (next) => setFilter(c.key, next);
      let body, focus;
      const field = (word, input) => node('label', { class: 'ui-field' }, node('span', { class: 'ui-label', text: t(word, el) }), input);
      if (kind === 'number') {
        const make = (k) => node('input', { class: 'ui-input', type: 'number', step: 'any', value: nothing(f[k]) ? null : f[k], on: { input: (e) => { f[k] = e.target.value === '' ? null : Number(e.target.value); set({ min: f.min, max: f.max }); } } });
        focus = make('min'); body = node('div', { class: 'ui-tables__pair' }, field('tableMin', focus), field('tableMax', make('max')));
      } else if (kind === 'date') {
        const a = node('input', { type: 'date', value: f.from || null }), b = node('input', { type: 'date', value: f.to || null });
        body = node('div', { class: 'ui-tables__days' }, a, b);
        body.addEventListener('change', (e) => { if (e.target === a || e.target === b) set({ from: a.value, to: b.value }); });
      } else if (kind === 'choice' || kind === 'switch') {
        const tally = new Map();
        if (!o.source) recs.forEach((r) => { const v = valueOf(r, c), k = kind === 'switch' ? String(!!v && v !== 'false') : nothing(v) ? '' : String(v); tally.set(k, (tally.get(k) || 0) + 1); });
        const list = kind === 'switch' ? ['true', 'false'] : c.choices ? choicesOf(c).map((x) => String(x.value)).concat(tally.has('') ? [''] : []) : [...tally.keys()].sort((x, y) => (x === '') - (y === '') || collator().compare(x, y));
        const on = new Set((f.in || []).map(String));
        const rows = list.map((v) => node('label', { class: 'ui-check ui-tables__choice' }, node('input', { class: 'ui-checkbox', type: 'checkbox', checked: on.has(v) || null, on: { change: (e) => { if (e.target.checked) on.add(v); else on.delete(v); set({ in: list.filter((x) => on.has(x)) }); } } }),
          node('span', { text: v === '' ? t('tableBlank', el) : words(c, kind === 'switch' ? v === 'true' : v) }), !o.source && node('small', { text: UI.formatNumber(tally.get(v) || 0) })));
        const find = list.length > 8 ? node('input', { class: 'ui-input', type: 'search', placeholder: t('pickSearch', el), 'aria-label': t('pickSearch', el), on: { input: (e) => rows.forEach((r) => { r.hidden = !lower(r.textContent).includes(lower(e.target.value)); }) } }) : null;
        focus = find || rows[0] && rows[0].querySelector('input');
        body = node('div', { class: 'ui-tables__choices' }, find, node('div', { class: 'ui-tables__list' }, rows));
      } else {
        focus = node('input', { class: 'ui-input', type: 'text', value: f.text || null, on: { input: (e) => set({ text: e.target.value }), keydown: (e) => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { e.preventDefault(); box.close(); } } } });
        body = field('tableContains', focus);
      }
      const box = UI.panel(chip, { content: node('div', { class: 'ui-tables__ask' }, body), label: c.label, title: c.label, className: 'ui-tables__panel', focus, back: chip.firstChild, onClose: () => { asking = null; drawChips(); } });
      if (kind === 'date') { const r = UI.dateRange(...body.querySelectorAll('input[type="date"]')); if (!box.sheet) r.node.querySelector('.ui-date__text').focus(); }
    }

