    /* ---- The controls: the tools, back and forward; under them the regions and the zoom, then the brush ---- */

    const shows = [], says = [];            // what has to be right again after a change, and after the language changed
    const TOOLS = [['brush', 'cropBrush', 'pencil', 'B'], ['eraser', 'cropErase', 'eraser', 'E'], ['move', 'regionsMove', 'pin', 'H']];
    const named = (b, word, keys) => { says.push(() => { const w = t(word, host); b.setAttribute('aria-label', w); b.setAttribute('data-ui-tooltip', keys ? w + ' (' + keys + ')' : w); }); return b; };
    const button = (word, icon, run, keys) => named(node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', on: { click: run } }, UI.icon(icon)), word, keys);

    const picks = TOOLS.map(([name, word, icon, keys]) => {
      const text = node('span', { class: 'ui-regions__word' }), b = named(node('button', { type: 'button', 'data-value': name, on: { click: () => setTool(name) } }, UI.icon(icon, { size: 'sm' }), text), word, keys);
      says.push(() => { text.textContent = t(word, host); });
      shows.push(() => { b.setAttribute('aria-pressed', String(tool === name)); b.disabled = !ready || (name !== 'move' && !list.length); });
      return b;
    });
    const tools = node('div', { class: 'ui-segmented ui-regions__tools', role: 'group' }, picks);
    const back = button('undo', 'undo-2', () => step(past, next, 'undo'), MAC ? '⌘Z' : 'Ctrl+Z'), again = button('redo', 'redo-2', () => step(next, past, 'redo'), MAC ? '⇧⌘Z' : 'Ctrl+Y');
    const out = button('viewerZoomOut', 'minus', () => zoomTo(view.s / 1.25), '-'), into = button('viewerZoomIn', 'plus', () => zoomTo(view.s * 1.25), '+');
    const fit = named(node('button', { class: 'ui-btn ui-btn--ghost ui-regions__zoom', type: 'button', dir: 'ltr', on: { click: () => setView({ s: 1, tx: 0, ty: 0 }) } }), 'viewerZoomFit', '0');
    shows.push(() => { back.disabled = !ready || !past.length; again.disabled = !ready || !next.length; out.disabled = !ready || view.s <= 1; into.disabled = !ready || view.s >= 8; fit.disabled = !ready; fit.textContent = zoomLabel(view.s); });
    bar.append(tools, node('span', { class: 'ui-regions__room' }), node('span', { class: 'ui-regions__group' }, back, again));

    /* A slider with its name and its value. */
    function slider(word, min, max, unitOf, now, run) {
      const value = node('output', { class: 'ui-regions__value', dir: 'ltr' }), name = node('span');
      const input = node('input', { class: 'ui-range', type: 'range', dir: 'ltr', min, max, step: 1, on: { input: () => run(Number(input.value)) } });
      says.push(() => { name.textContent = t(word, host); input.setAttribute('aria-label', t(word, host)); });
      shows.push(() => { const v = Math.round(now()); if (Number(input.value) !== v) input.value = String(v); value.textContent = v + unitOf; input.setAttribute('aria-valuetext', value.textContent); input.disabled = !ready || !list.length; });
      return node('label', { class: 'ui-regions__slider' }, name, input, value);
    }
    const sizing = slider('viewerSize', BRUSH[0], BRUSH[1], '', () => brush, (v) => { setBrush(v); const w = stage.clientWidth, h = stage.clientHeight, c = onScreen({ x: w / 2, y: h / 2 }); if (tool !== 'move') hover({ x: c.clientX, y: c.clientY }); });
    const edging = slider('cropSoft', 0, 100, '%', () => soft * 100, (v) => { soft = v / 100; tell(); });
    set.append(chips, node('span', { class: 'ui-regions__group' }, out, fit, into), node('div', { class: 'ui-regions__brush' }, sizing, edging));

    /* The regions to choose from, each with the colour it is painted in. */
    function build() {
      chips.replaceChildren(...list.map((r, i) => {
        r.dot = node('span', { class: 'ui-regions__dot', 'aria-hidden': 'true' });
        r.chip = node('button', { class: 'ui-chip ui-regions__chip', type: 'button', 'data-ui-colour': r.colour, on: { click: () => choose(i) } }, r.dot, node('bdi', { text: r.name }));
        return r.chip;
      }));
      chips.hidden = !list.length;
      buildMarks(); colours(); tell();
    }
    function tell() {
      shows.forEach((f) => f());
      list.forEach((r, i) => { if (r.chip) r.chip.setAttribute('aria-pressed', String(i === cur)); });
      root.setAttribute('data-ui-tool', tool);
      stage.setAttribute('aria-label', t(painting() ? 'cropPaint' : 'cropMove', host));
    }
    function speak() {
      root.setAttribute('aria-label', t('regionsLabel', host)); bar.setAttribute('aria-label', t('regionsTools', host));
      tools.setAttribute('aria-label', t('regionsTools', host)); chips.setAttribute('aria-label', t('regionsRegions', host));
      says.forEach((f) => f());
      tell(); drawMarks();
    }
