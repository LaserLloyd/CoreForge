    /* ---- Drawing: only what changed is touched ---- */

    const nodes = new Map();
    function draw() {
      if (!size || dead) return;
      const u = unit();
      put(svg, { viewBox: '0 0 ' + W() + ' ' + H(), 'aria-label': t('framesLabel', host, { count: list.length }) });
      nodes.forEach((n, id) => { if (!find(id)) { if (n.g.contains(doc.activeElement)) svg.focus({ preventScroll: true }); n.g.remove(); nodes.delete(id); } });
      list.forEach((f, i) => {
        let n = nodes.get(f.id);
        if (!n) {
          n = { g: make('g', { class: 'ui-frames__frame', role: 'button', tabindex: '0' }), body: make('polygon', { class: 'ui-frames__shape' }), over: make('g'), tag: make('g', { class: 'ui-frames__tag', 'aria-hidden': 'true' }), dot: make('circle'), num: make('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central' }) };
          n.tag.append(n.dot, n.num); n.g.append(n.body, n.over, n.tag);
          n.g.addEventListener('focus', () => { if (!g && !tool && n.g.matches(':focus-visible') && !picked.has(f.id)) { picked = new Set([f.id]); active = null; draw(); chosen(); } });
          nodes.set(f.id, n);
        }
        if (layer.frames.children[i] !== n.g) layer.frames.insertBefore(n.g, layer.frames.children[i] || null);
        const b = bounds([f.polygon]), r = 11 * u, c = [Math.min(b[0] + r * 1.4, (b[0] + b[2]) / 2), Math.min(b[1] + r * 1.4, (b[1] + b[3]) / 2)];
        put(n.body, { points: text(f.polygon) });
        put(n.g, { 'aria-pressed': String(picked.has(f.id)), 'data-check': f.data.check ? '' : null, 'aria-label': t('framesFrame', host, { n: i + 1 }) + ', ' + Math.round(b[2] - b[0]) + ' × ' + Math.round(b[3] - b[1]) + (f.data.check ? ', ' + f.data.check : '') });
        if (n.over.childNodes.length !== f.over.length) n.over.replaceChildren(...f.over.map(() => make('polygon', { class: 'ui-frames__out' })));
        f.over.forEach((v, k) => put(n.over.childNodes[k], { points: text(v) }));
        put(n.dot, { cx: c[0], cy: c[1], r }); put(n.num, { x: c[0], y: c[1], 'font-size': 12 * u });
        n.num.textContent = (i + 1) + (f.data.check ? '?' : '');
      });
      layer.extra.replaceChildren(...o.suggestions.map((b, i) => {
        const s = make('polygon', { class: 'ui-frames__suggest', points: text(outline(b)), role: 'button', tabindex: '0', 'aria-label': t('framesSuggest', host) });
        // A pointer goes the same way as everywhere, so a frame that lies here is still taken hold of; see click().
        s.addEventListener('click', (e) => { if (!e.detail) accept(i); });
        s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.stopPropagation(); e.preventDefault(); accept(i); } });
        return s;
      }));
      drawOver(); drawBar();
    }
    // Corners, what is under the pointer, snapping lines and what is being drawn.
    function drawOver() {
      if (!size || dead) return;
      const u = unit(), out = [], coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
      const show = new Set(picked);
      if (hot && hot.id) show.add(hot.id);
      const now = g && g.far && g.h.id ? g.h : hot;
      if (now && now.id && find(now.id) && (now.kind === 'side' || now.kind === 'gap')) {
        const ends = (q, k) => { const a = q[k], b = q[(k + 1) % q.length]; return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'ui-frames__hot' }; };
        if (now.kind === 'gap') gapSides(pairs(), place(now.id), now.k).forEach((m) => list[m.f] && out.push(make('line', ends(list[m.f].polygon, m.s))));
        else out.push(make('line', ends(find(now.id).polygon, now.k)));
      }
      if (active && active.kind === 'side' && find(active.id)) { const q = find(active.id).polygon, a = q[active.k], b = q[(active.k + 1) % q.length]; out.push(make('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'ui-frames__hot' })); }
      if (!tool) show.forEach((id) => { const f = find(id); if (f && picked.size < 2 || (f && hot && hot.id === id)) f.polygon.forEach((p, k) => out.push(make('circle', { cx: p[0], cy: p[1], r: (now && now.kind === 'corner' && now.id === id && now.k === k ? 8 : coarse ? 8 : 5) * u, class: 'ui-frames__corner' + ((active && active.kind === 'corner' && active.id === id && active.k === k) || (now && now.kind === 'corner' && now.id === id && now.k === k) ? ' ui-frames__corner--hot' : '') }))); });
      guides.forEach(([axis, v, gap]) => out.push(make('line', Object.assign({ class: 'ui-frames__guide' + (gap ? ' ui-frames__guide--gap' : '') }, axis ? { x1: 0, x2: W(), y1: v, y2: v } : { x1: v, x2: v, y1: 0, y2: H() }))));
      if (open.length) out.push(make(tool || !g ? 'polyline' : 'polygon', { points: text(tool === 'draw' && lastPoint && open.length ? open.concat([lastPoint]) : open), class: tool === 'cut' ? 'ui-frames__cut' : 'ui-frames__open' }));
      if (tool === 'draw') open.forEach((p) => out.push(make('circle', { cx: p[0], cy: p[1], r: 5 * u, class: 'ui-frames__corner' })));
      layer.over.replaceChildren(...out);
      const lit = now && now.kind === 'inside' ? now.id : null;
      nodes.forEach((n, id) => n.g.toggleAttribute('data-ui-hot', id === lit));
    }

    const buttons = {};
    function button(name, icon, word, run, keys) {
      const b = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', on: { click: run } }, UI.icon(icon));
      b.word = () => { const w = t(word, host) + (keys ? ' (' + keys + ')' : ''); b.setAttribute('aria-label', t(word, host)); b.setAttribute('data-ui-tooltip', w); };
      b.word(); buttons[name] = b;
      return b;
    }
    const sets = {
      square: () => button('square', 'plus', 'framesNew', square, 'N'), draw: () => button('draw', 'polygon', 'framesDraw', () => setTool('draw'), 'D'),
      lasso: () => button('lasso', 'lasso', 'framesLasso', () => setTool('lasso'), 'L'), cut: () => button('cut', 'scissors', 'framesCut', () => setTool('cut'), 'X'),
      merge: () => button('merge', 'combine', 'framesMerge', merge, 'M'), even: () => button('even', 'columns', 'framesEven', () => even(), 'G'),
      copy: () => button('copy', 'copy', 'framesCopy', duplicate, MAC ? '⌘D' : 'Ctrl+D'),
      options: () => { const b = button('options', 'sliders-horizontal', 'framesOptions', () => UI.menu(optionMenu(), { at: b, label: t('framesOptions', host) })); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); return b; },
      remove: () => button('remove', 'trash', 'framesRemove', remove, 'Del'),
      undo: () => [button('undo', 'undo-2', 'undo', () => step(past, next), 'Ctrl+Z'), button('redo', 'redo-2', 'redo', () => step(next, past), 'Ctrl+Y')],
      zoom: () => [button('out', 'minus', 'viewerZoomOut', () => zoomTo(zoom / 1.25), '-'), button('in', 'plus', 'viewerZoomIn', () => zoomTo(zoom * 1.25), '+'), button('fit', 'maximize-2', 'viewerZoomFit', () => zoomTo(1), '0')]
    };
    if (o.find) sets.find = () => button('find', 'target', 'framesFind', () => setTool('find'));
    const WORDS = { snapFrames: 'framesSnapFrames', snapEdges: 'framesSnapEdges', snapGaps: 'framesSnapGaps', gaps: 'framesGaps', sketch: 'framesSketch', glass: 'framesGlass', sizes: 'framesSizes', tips: 'framesTips' };
    function feature(name, value) {
      if (!(name in FEATURES)) return;
      on[name] = !!value;
      if (store) store.set(Object.assign({}, store.get(), { [name]: !!value }));
      hot = null; svg.style.cursor = cursor(null); draw();
      if (o.onFeatures) o.onFeatures(Object.assign({}, on));
    }
    const optionMenu = () => [{ heading: t('framesOptions', host) }].concat(Object.keys(FEATURES).filter((k) => !o.hide.includes(k)).map((k) => ({ label: t(WORDS[k], host), checked: on[k], stay: true, run: (v) => feature(k, v) })));
    const drawBar = () => {
      const can = (n, v) => { if (buttons[n]) buttons[n].disabled = !v; };
      ['draw', 'lasso', 'cut', 'find', 'merge'].forEach((n) => { if (buttons[n]) buttons[n].setAttribute('aria-pressed', String(tool === n)); });
      can('merge', picked.size && list.length > 1); can('copy', picked.size); can('remove', picked.size); can('undo', past.length); can('redo', next.length); if (!g) can('even', pairs().length); can('out', zoom > 1); can('fit', zoom > 1); can('in', zoom < 8);
    };
    if (o.tools) bar.append(...o.tools.concat(o.find && !o.tools.includes('find') ? ['find'] : []).filter((n) => sets[n]).flatMap((n) => sets[n]()));
    const speak = () => { bar.setAttribute('aria-label', t('framesTools', host)); Object.values(buttons).forEach((b) => b.word()); draw(); };
    doc.addEventListener('ui-strings', speak);

