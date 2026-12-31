    /* ---- Handles: a point, or a line with two ends, in pixels of the picture. They are never changed in place, so a step back is the one before. ---- */

    const spot2 = (p, x, y) => (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) ? [Number(p[0]), Number(p[1])] : [W() * x, H() * y]);
    /* A handle as it came, with a place where it had none: a point in the middle, a line upright through it. */
    function markOf(h, n) {
      const data = Object.assign({}, h), line = h.kind === 'line' || (!h.kind && (h.from || h.to));
      ['kind', 'at', 'from', 'to'].forEach((k) => delete data[k]);
      const m = { data, name: String(h.name || h.key || n + 1), kind: line ? 'line' : 'point' };
      return Object.assign(m, line ? { from: spot2(h.from, 0.5, 0.25), to: spot2(h.to, 0.5, 0.75) } : { at: spot2(h.at, 0.5, 0.5) });
    }
    const whole = (p) => [Math.round(p[0]), Math.round(p[1])];
    const numbers = (m) => Object.assign({}, m.data, { name: m.name, kind: m.kind }, m.kind === 'line' ? { from: whole(m.from), to: whole(m.to) } : { at: whole(m.at) });
    /* A handle moved by a part of it: the point, one end, or the line as it is. Nothing leaves the picture. */
    function shifted(m, part, dx, dy) {
      const inside = (p) => [within(p[0] + dx, 0, W()), within(p[1] + dy, 0, H())];
      if (part !== 'line') return Object.assign({}, m, { [part]: inside(m[part]) });
      const lo = [Math.min(m.from[0], m.to[0]), Math.min(m.from[1], m.to[1])], hi = [Math.max(m.from[0], m.to[0]), Math.max(m.from[1], m.to[1])];
      const x = within(dx, -lo[0], W() - hi[0]), y = within(dy, -lo[1], H() - hi[1]);
      return Object.assign({}, m, { from: [m.from[0] + x, m.from[1] + y], to: [m.to[0] + x, m.to[1] + y] });
    }
    /* What lies under the pointer: { i, part }. An end before the line it belongs to; a finger has more room than a mouse. */
    function under(p, touch) {
      const u = unit(), zone = (touch ? 22 : 9) * u;
      let best = null, least = Infinity;
      const end = (i, part, q) => { const d = dist(q, p); if (d <= zone * 1.2 && d - 5 * u < least) { least = d - 5 * u; best = { i, part }; } };
      marks.forEach((m, i) => {
        if (m.kind === 'point') { end(i, 'at', m.at); return; }
        end(i, 'from', m.from); end(i, 'to', m.to);
        const s = onSide(m.from, m.to, p);
        if (s.d <= zone && s.d < least) { least = s.d; best = { i, part: 'line' }; }
      });
      return best;
    }
    const sameHold = (a, b) => (!a && !b) || (!!a && !!b && a.i === b.i && a.part === b.part);

    /* The drawing. The handles are drawn by the frame editor's classes, so a corner there and an end here are one thing to the eye. */
    let drawn = [], hot = null;
    const grip = (attrs) => make('g', Object.assign({ role: 'button', tabindex: '0' }, attrs));
    function buildMarks() {
      drawn = marks.map((m, i) => {
        const n = { g: grip({ class: 'ui-regions__handle', 'data-ui-handle': i, 'data-ui-kind': m.kind }), tag: make('text', { class: 'ui-regions__tag', 'aria-hidden': 'true' }) };
        if (m.kind === 'point') { n.at = make('circle', { class: 'ui-frames__corner' }); n.mid = make('circle', { class: 'ui-regions__mid' }); n.g.append(n.at, n.mid, n.tag); }
        else {
          n.under = make('line', { class: 'ui-regions__under' }); n.line = make('line', { class: 'ui-regions__line' });
          ['from', 'to'].forEach((end) => { n[end + 'Grip'] = grip({ class: 'ui-regions__end', 'data-ui-end': end }); n[end] = make('circle', { class: 'ui-frames__corner' }); n[end + 'Grip'].append(n[end]); });
          n.g.append(n.under, n.line, n.fromGrip, n.toGrip, n.tag);
        }
        return n;
      });
      svg.replaceChildren(...drawn.map((n) => n.g));
      drawMarks();
    }
    const placeWords = (p) => ({ x: Math.round(p[0]), y: Math.round(p[1]) });
    function drawMarks() {
      if (!size || !ready) return;
      const u = unit(), coarse = !!global.matchMedia && global.matchMedia('(pointer: coarse)').matches, held = hand && hand.kind === 'mark' ? hand.h : hot;
      put(svg, { viewBox: '0 0 ' + W() + ' ' + H() });
      marks.forEach((m, i) => {
        const n = drawn[i];
        if (!n) return;
        const lit = (part) => !!held && held.i === i && (held.part === part || held.part === 'line');
        const dot = (c, p, part) => put(c, { cx: p[0], cy: p[1], r: (lit(part) ? 8 : coarse ? 8 : 6) * u, class: 'ui-frames__corner' + (lit(part) ? ' ui-frames__corner--hot' : '') });
        // The name stands beside the handle, on the side with more room.
        const name = (p) => { const left = p[0] > W() - 90 * u; put(n.tag, { x: p[0] + (left ? -12 : 12) * u, y: p[1] - 10 * u < 12 * u ? p[1] + 20 * u : p[1] - 10 * u, 'font-size': 12 * u, 'stroke-width': 3 * u, 'text-anchor': left ? 'end' : 'start' }); n.tag.textContent = m.name; };
        if (m.kind === 'point') {
          dot(n.at, m.at, 'at'); put(n.mid, { cx: m.at[0], cy: m.at[1], r: 1.5 * u }); name(m.at);
          put(n.g, { 'aria-label': t('regionsPoint', host, Object.assign({ name: m.name }, placeWords(m.at))) });
          return;
        }
        const ends = { x1: m.from[0], y1: m.from[1], x2: m.to[0], y2: m.to[1] };
        put(n.under, ends); put(n.line, Object.assign({ class: 'ui-regions__line' + (held && held.i === i && held.part === 'line' ? ' ui-regions__line--hot' : '') }, ends));
        dot(n.from, m.from, 'from'); dot(n.to, m.to, 'to'); name([(m.from[0] + m.to[0]) / 2, (m.from[1] + m.to[1]) / 2]);
        put(n.g, { 'aria-label': t('regionsLine', host, { name: m.name }) });
        put(n.fromGrip, { 'aria-label': t('regionsStart', host, Object.assign({ name: m.name }, placeWords(m.from))) });
        put(n.toGrip, { 'aria-label': t('regionsEnd', host, Object.assign({ name: m.name }, placeWords(m.to))) });
      });
    }
    /* The element of a handle that the keys move: what is said of it is what it is called. */
    const gripOf = (h) => { const n = drawn[h.i]; return n && (h.part === 'from' || h.part === 'to' ? n[h.part + 'Grip'] : n.g); };
    /* A handle was moved from `was`: one step back. Arrow keys held or pressed in a row are one step, not one each. */
    function markStep(i, was, merge) {
      const now = Date.now();
      if (!(merge && nudged.what === merge && now - nudged.at < 800)) keepStep({ kind: 'handle', i, was }); else { next = []; tell(); }
      nudged = { at: now, what: merge || '' };
      change('handle', { handle: i });
    }
    function nudge(el, way, far) {
      const i = Number(el.closest('[data-ui-handle]').getAttribute('data-ui-handle')), end = el.closest('[data-ui-end]'), was = marks[i];
      if (!was) return;
      const part = end ? end.getAttribute('data-ui-end') : was.kind === 'point' ? 'at' : 'line', by = Math.max(1, Math.round(unit())) * far;
      const now = shifted(was, part, way[0] * by, way[1] * by);
      if (['at', 'from', 'to'].every((k) => !now[k] || (now[k][0] === was[k][0] && now[k][1] === was[k][1]))) return;
      marks[i] = now; drawMarks();
      markStep(i, was, i + part);
      UI.announce(gripOf({ i, part }).getAttribute('aria-label'), stage);
    }
