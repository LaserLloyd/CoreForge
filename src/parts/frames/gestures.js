    /* ---- Gestures ---- */

    function begin(e, h, p) {
      const f = h.id && find(h.id);
      g = { pointer: e.pointerId, pen: e.pointerType === 'pen', touch: e.pointerType === 'touch', from: p, x: e.clientX, y: e.clientY, h, far: false, undo: back(), base: f && f.polygon, list, ids: new Set(h.kind === 'inside' ? (picked.has(h.id) ? picked : [h.id]) : h.id ? [h.id] : []), shift: e.shiftKey, sole: picked.size === 1 && picked.has(h.id), many: e.shiftKey || e.ctrlKey || e.metaKey,
        copy: h.id && h.kind !== 'gap' && !e.shiftKey && (e.ctrlKey || e.metaKey || (MAC && e.altKey && h.kind === 'inside')), option: MAC && e.altKey && h.kind === 'inside' };
      g.gap = gutter(g.ids);
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
      if (o.onBusy) o.onBusy(true);
    }
    function finish() { const was = g; g = null; guides = []; global.clearTimeout(holdTimer); if (!was) return; hide(tip); hide(glass); if (o.onBusy) o.onBusy(false); }
    const hide = (n) => { n.hidden = true; };

    function insert(id, k, p) {
      const q = find(id).polygon;
      if (q.length >= o.corners) { say(t('framesCorners', host, { count: o.corners })); return null; }
      const s = onSide(q[k], q[(k + 1) % q.length], p).at;
      swap(id, [...q.slice(0, k + 1), s, ...q.slice(k + 1)]);
      active = { id, kind: 'corner', k: k + 1 };
      picked = new Set([id]);
      return k + 1;
    }
    function dropCorner(id, k) {
      const q = find(id).polygon;
      if (q.length < 4) { say(t('framesThree', host)); return false; }
      const rest = q.filter((_p, i) => i !== k);
      if (!sound(rest)) { say(t('framesBad', host)); return false; }
      // The next corner is in hand then, so Delete once more takes that one and never the frame.
      return commit(() => { swap(id, rest); picked = new Set([id]); active = { id, kind: 'corner', k: k % rest.length }; }, 'corner');
    }

    function down(e) {
      if (dead || !size) return;
      // A second finger: put it back, it is a pinch. A hand that rests beside the pen is not.
      if (g) { if (e.pointerId !== g.pointer && !(g.pen && e.pointerType === 'touch')) cancel(); return; }
      if (e.button === 1 || (space && e.button === 0)) { panStart(e); return; }
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const p = at(e), touch = e.pointerType === 'touch', now = Date.now();
      hide(tip); global.clearTimeout(hintTimer);
      if (tool) { toolDown(e, p); return; }
      let h = under(p, touch);
      const twice = last && now - last.t < TWICE && Math.hypot(e.clientX - last.x, e.clientY - last.y) < (touch ? 24 : 8);
      last = null;
      if (twice && h.kind === 'gap') h = under(p, touch, true);
      if (h.kind === 'none' && !on.sketch) { click(h, e.shiftKey); return; }
      if (touch && !(h.id && picked.has(h.id))) { tapOnly(e, p); return; }
      begin(e, h, p);
      g.twice = twice && (h.kind === 'corner' || h.kind === 'side');        // when it is let go: dragged, it is one more try at moving it
      if (touch && h.kind === 'side') {
        holdTimer = global.setTimeout(() => {
          if (!g || g.far) return;
          try { global.navigator.vibrate && global.navigator.vibrate(15); } catch (err) { /* not allowed */ }
          hold(e, h, p);
        }, HOLD);
      }
    }
    // Go on with the gesture, now holding a new corner.
    function hold(e, h, p) {
      const k = insert(h.id, h.k, p);
      if (k === null) { finish(); return; }
      g.h = { kind: 'corner', id: h.id, k }; g.base = find(h.id).polygon; g.added = true; hot = g.h;
      draw();
    }
    // A finger on something that is not selected: it may be the start of a scroll, so only a tap counts.
    function tapOnly(e, p) {
      const start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      const up = (u) => {
        if (u.pointerId !== start.id) return;
        svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up);
        if (u.type === 'pointerup' && Math.hypot(u.clientX - start.x, u.clientY - start.y) < 10) click({ kind: 'inside', others: list.filter((f) => inside(f.polygon, p)).sort((a, b) => area(a.polygon) - area(b.polygon)).map((f) => f.id) }, false, p);
      };
      svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
    }
    const outline = (b) => (b.length === 4 && !Array.isArray(b[0]) ? box(...b) : b);
    const suggested = (p) => o.suggestions.findIndex((b) => inside(outline(b), p));
    function accept(i) { const q = outline(o.suggestions[i]); o.suggestions = o.suggestions.filter((_x, k) => k !== i); add(q); }
    function click(h, many, p = h.at) {
      let id = h.id || (h.others && h.others[0]) || null;
      if (!id && p && suggested(p) >= 0) { accept(suggested(p)); return; }
      // Another click on a place several frames share goes through them.
      through = null;
      if (h.others && h.others.length > 1 && !many && picked.size === 1) { const i = h.others.indexOf([...picked][0]); if (i >= 0) through = id = h.others[(i + 1) % h.others.length]; }
      if (many && id) { if (picked.has(id)) picked.delete(id); else picked.add(id); active = null; }
      else { picked = new Set(id ? [id] : []); active = id && (h.kind === 'side' || h.kind === 'corner') ? { id, kind: h.kind, k: h.k } : null; }
      draw(); chosen();
    }
    const chosen = () => { if (o.onSelect) o.onSelect([...picked].map(place).sort((a, b) => a - b)); };

    // Where the shape under the hand would be now.
    function follow(p, e) {
      const { h, from, base } = g, free = e.altKey && !g.option, dx = p[0] - from[0], dy = p[1] - from[1];
      guides = [];
      list = g.list.slice();
      if (h.kind === 'inside') {
        const all = g.list.filter((f) => g.ids.has(f.id)), b = bounds(all.map((f) => f.polygon));
        let x = clamp(dx, -b[0], W() - b[2]), y = clamp(dy, -b[1], H() - b[3]);
        if (!free) {
          const sx = nearest(lines(0, g.ids), [b[0] + x, b[2] + x]), sy = nearest(lines(1, g.ids), [b[1] + y, b[3] + y]);
          if (sx && b[0] + x + sx.d >= 0 && b[2] + x + sx.d <= W()) { x += sx.d; guides.push([0, sx.v, sx.gap]); }
          if (sy && b[1] + y + sy.d >= 0 && b[3] + y + sy.d <= H()) { y += sy.d; guides.push([1, sy.v, sy.gap]); }
        }
        const by = (q) => q.map((v) => [v[0] + x, v[1] + y]);
        list = g.list.map((f) => (g.ids.has(f.id) ? Object.assign({}, f, { polygon: by(f.polygon), over: f.over.map(by) }) : f));
      } else if (h.kind === 'corner') {
        let v = p.slice(), q;
        if (!free) {
          const sx = nearest(lines(0, g.ids), [v[0]]), sy = nearest(lines(1, g.ids), [v[1]]);
          if (sx) { v[0] = sx.v; guides.push([0, sx.v, sx.gap]); }
          if (sy) { v[1] = sy.v; guides.push([1, sy.v, sy.gap]); }
          v = [clamp(v[0], 0, W()), clamp(v[1], 0, H())];
        }
        if (e.shiftKey && isBox(base)) { const far = base[(h.k + 2) % 4]; q = box(v[0], v[1], far[0], far[1]); }
        else q = base.map((c, i) => (i === h.k ? v : c));
        settle(h.id, q);
      } else if (h.kind === 'side' || h.kind === 'gap') {
        const n = normal(base, h.k);
        let d = dx * n[0] + dy * n[1];
        const axis = Math.abs(n[0]) > 0.9994 ? 0 : Math.abs(n[1]) > 0.9994 ? 1 : -1;     // straight up or across
        const both = h.kind === 'gap' || e.shiftKey;
        const move = both ? gapSides(g.pairs || (g.pairs = facing(g.list.map((f) => f.polygon), widest())), g.list.findIndex((f) => f.id === h.id), h.k) : null;
        if (!free && axis >= 0) {
          const but = both ? new Set(move.map((m) => g.list[m.f].id)) : g.ids, now = base[h.k][axis] + d * n[axis];
          const s = nearest(lines(axis, but), [now]);
          if (s) { d += s.d * n[axis]; guides.push([axis, s.v, s.gap]); }
        }
        if (both) {
          const next2 = g.list.slice();
          move.forEach((m) => { next2[m.f] = Object.assign({}, next2[m.f], { polygon: moveSide(next2[m.f].polygon, m.s, d * m.way, size) }); });
          if (next2.every((f, i) => f === g.list[i] || sound(f.polygon))) { list = next2; g.good = next2; g.bad = false; } else { list = g.good || g.list; g.bad = true; }
        } else settle(h.id, moveSide(base, h.k, d, size));
      }
      pairsOf = null;
    }
    // Keep the last shape that was sound; the hand may wander further.
    function settle(id, q) { if (sound(q)) { g.good = q; g.bad = false; } else g.bad = true; swap(id, g.good || g.base); }

    // A copy is a new frame: no key, no file, last in the order, the same shape.
    const twin = (f) => Object.assign(take({ polygon: f.polygon, over: f.over }), { had: f.had });
    function startCopy() {
      const from = g.list.filter((f) => (picked.has(g.h.id) ? picked : new Set([g.h.id])).has(f.id)), made = from.map(twin);
      const id = made[from.findIndex((f) => f.id === g.h.id)].id;
      g.gap = gutter(); g.twins = made.map((f, i) => [f.id, from[i].polygon]);
      list = g.list = g.list.concat(made);
      g.ids = new Set(made.map((f) => f.id)); g.h = { kind: 'inside', id }; g.base = find(id).polygon; g.kind = 'copy';
      picked = new Set(g.ids); active = null; hot = null; pairsOf = null;
      svg.style.cursor = 'copy';
    }
    // Without a drag, the copy goes beside the frame, where it covers the least.
    function duplicate() {
      const from = list.filter((f) => picked.has(f.id));
      if (!from.length) return false;
      const b = bounds(from.map((f) => f.polygon)), w = b[2] - b[0], h = b[3] - b[1], gap = gutter() || Math.round(10 * unit());
      const spots = [[w + gap, 0], [0, h + gap], [-w - gap, 0], [0, -h - gap], [gap * 2, gap * 2]].map(([x, y]) => [clamp(x, -b[0], W() - b[2]), clamp(y, -b[1], H() - b[3])]);
      const cost = ([x, y]) => list.reduce((s, f) => { const c = bounds([f.polygon]); return s + Math.max(0, Math.min(c[2], b[2] + x) - Math.max(c[0], b[0] + x)) * Math.max(0, Math.min(c[3], b[3] + y) - Math.max(c[1], b[1] + y)); }, x || y ? 0 : Infinity);
      const [x, y] = spots.slice().sort((p, q) => cost(p) - cost(q))[0].map(Math.round);
      if (!x && !y) { say(t('framesNoRoom', host)); return false; }
      const by = (q) => q.map((p) => [p[0] + x, p[1] + y]);
      const made = from.map(twin).map((f) => Object.assign(f, { polygon: by(f.polygon), over: f.over.map(by) }));
      const ok = commit(() => { list = list.concat(made); picked = new Set(made.map((f) => f.id)); active = null; }, 'copy');
      chosen();
      return ok;
    }

    let queued = 0, lastMove = null;
    function move(e) {
      if (dead || !size) return;
      if (pan) { panMove(e); return; }
      if (g && e.pointerId !== g.pointer) return;
      if (!g) { hover(e); return; }
      if (!g.far) {
        if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < (g.touch ? 8 : 3)) return;
        g.far = true;
        global.clearTimeout(holdTimer);
        if (g.copy) startCopy();
        if (!tool && g.h.kind === 'none') g.from = snapped(g.from, e);
        if (g.h.kind === 'inside' && !picked.has(g.h.id)) { picked = new Set([g.h.id]); active = null; }
        if (g.h.kind === 'side' || g.h.kind === 'corner') { picked = new Set([g.h.id]); active = { id: g.h.id, kind: g.h.kind, k: g.h.k }; }
      }
      lastMove = e;
      if (!queued) queued = global.requestAnimationFrame(flush);
    }
    // Near the edge of the pane the picture comes along.
    function follows(e) {
      const r = pane.getBoundingClientRect(), by = (v, lo, hi) => (v < lo + 24 ? Math.max(-16, (v - lo - 24) / 2) : v > hi - 24 ? Math.min(16, (v - hi + 24) / 2) : 0);
      const l = pane.scrollLeft, up2 = pane.scrollTop;
      pane.scrollLeft += by(e.clientX, r.left, r.right); pane.scrollTop += by(e.clientY, r.top, r.bottom);
      if (pane.scrollLeft !== l || pane.scrollTop !== up2) { lastMove = e; queued = global.requestAnimationFrame(flush); }
    }
    function flush() {
      global.cancelAnimationFrame(queued); queued = 0;
      const e = lastMove; lastMove = null;
      if (!e || !g || !g.far) return;
      if (zoom > 1 && e.type === 'pointermove') follows(e);
      const p = at(e);
      if (tool || g.h.kind === 'none') toolMove(e, p);
      else {
        follow(p, e);
        const q = find(g.h.id).polygon, b = bounds([q]);
        if (on.sizes || g.bad) float(tip, e, g.bad ? t('framesBad', host) : g.h.kind === 'inside' ? Math.round(b[0]) + ', ' + Math.round(b[1]) : Math.round(b[2] - b[0]) + ' × ' + Math.round(b[3] - b[1]));
        else hide(tip);
        if (g.h.kind === 'corner' && on.glass) magnify(e, find(g.h.id).polygon[g.h.k] || p);
      }
      draw();
    }
    function up(e) {
      if (pan) { panEnd(e); return; }
      if (press) { pressUp(e); return; }
      if (!g || e.pointerId !== g.pointer) return;
      if (e.type === 'pointercancel') { cancel(); return; }
      lastMove = lastMove || (g.far ? e : null);
      if (g.far) flush();
      if (g.twice && !g.far && g.h.kind === 'side') { hold(e, g.h, g.from); if (!g) return; }
      const was = g;
      if (tool || was.h.kind === 'none') { toolUp(e); return; }
      if (!was.far && !was.added) {
        finish();
        if (was.twice) { dropCorner(was.h.id, was.h.k); return; }
        // On a Mac, Ctrl and a click is the right button.
        if (MAC && e.ctrlKey && was.mac) { context(was.mac); return; }
        // With clickCorner, a click on a side of the frame already selected is the whole gesture. It is not
        // kept as a first press: a double-click would take the new corner away again.
        if (o.clickCorner && was.sole && !was.many && was.h.kind === 'side') { commit(() => insert(was.h.id, was.h.k, was.from) !== null, 'corner'); hover(e); return; }
        last = was.many ? null : { t: Date.now(), x: e.clientX, y: e.clientY };
        click(was.h.kind === 'gap' ? { kind: 'none' } : was.h, was.many);
        return;
      }
      const made = list, chose = [...picked], part = active;
      was.undo();                                                          // so that commit sees the way from before to now
      finish();
      // A copy left where the frame is would lie on it unseen.
      if (was.twins && was.twins.every(([id, q]) => same(made.find((f) => f.id === id).polygon, q))) { draw(); hover(e); return; }
      commit(() => { list = made.map((f) => { const old = was.list.find((x) => x.id === f.id); return old === f ? f : Object.assign({}, f, { polygon: f.polygon.map((p) => [Math.round(p[0]), Math.round(p[1])]), over: f.over.map((v) => v.map((p) => [Math.round(p[0]), Math.round(p[1])])) }); }); picked = new Set(chose); active = part; }, was.kind || (was.h.kind === 'inside' ? 'move' : was.added ? 'corner' : 'shape'));
      chosen();
      hover(e);
    }
    function cancel() {
      if (!g) return;
      global.cancelAnimationFrame(queued); queued = 0; lastMove = null;
      g.undo();
      open = [];
      finish(); draw();
    }
    // Right click: a point on a side, away with a corner, and the menu inside a frame.
    function context(e) {
      if (dead || !size) return;
      e.preventDefault();
      if (g && MAC && e.ctrlKey) g.mac = e;
      if (g || tool || e.pointerType === 'touch') return;
      const p = at(e);
      let h = under(p, false);
      if (h.kind === 'gap') h = under(p, false, true);
      hide(tip);
      if (h.kind === 'side') commit(() => insert(h.id, h.k, p) !== null, 'corner');
      else if (h.kind === 'corner') dropCorner(h.id, h.k);
      else if (h.kind === 'inside') {
        if (!picked.has(h.id)) click({ kind: 'inside', id: h.id });
        UI.menu(menuFor(), { at: { x: e.clientX, y: e.clientY }, label: t('framesFrame', host, { n: place(h.id) + 1 }) });
      }
      hover(e);
    }
    const menuFor = () => [
      { label: t('framesHalfAcross', host), icon: 'scissors', disabled: picked.size !== 1, run: () => halve(0) },
      { label: t('framesHalfDown', host), icon: 'scissors', disabled: picked.size !== 1, run: () => halve(1) },
      { label: t('framesMerge', host), icon: 'combine', keys: 'm', disabled: list.length < 2, run: merge },
      { label: t('framesStraight', host), icon: 'crop', run: straighten },
      { label: t('framesCopy', host), icon: 'copy', keys: 'mod+d', run: duplicate },
      '-', { label: t('framesRemove', host), icon: 'trash', danger: true, run: remove }];

    /* hover: what a press would do, before it is pressed */
    function hover(e) {
      if (e.pointerType === 'touch') return;
      const h = tool || space ? null : under(at(e), false), same = h && hot && h.kind === hot.kind && h.id === hot.id && h.k === hot.k;
      svg.style.cursor = cursor(h);
      if (tool === 'draw' && open.length) { lastPoint = at(e); draw(); }
      if (same) return;
      hot = h;
      hide(tip); global.clearTimeout(hintTimer);
      drawOver();
      const words = on.tips && h && { side: o.clickCorner && picked.size === 1 && picked.has(h.id) ? 'framesTipSideClick' : 'framesTipSide', corner: 'framesTipCorner', gap: 'framesTipGap', inside: picked.size ? '' : 'framesTipInside' }[h.kind];
      if (words) hintTimer = global.setTimeout(() => float(tip, e, t(words, host)), 400);
    }
    function leave() { if (g) return; hot = null; hide(tip); global.clearTimeout(hintTimer); drawOver(); }
    function float(n, e, words) {
      if (words !== undefined) n.textContent = words;
      n.hidden = false;
      const r = host.getBoundingClientRect(), w = n.offsetWidth, h = n.offsetHeight;
      n.style.left = clamp(e.clientX - r.left + 14, 0, Math.max(0, r.width - w)) + 'px';
      n.style.top = (e.clientY - r.top + 20 + h > r.height ? e.clientY - r.top - h - 12 : e.clientY - r.top + 20) + 'px';
    }
    // A closer look at the corner in hand, off to the side so the hand does not cover it.
    function magnify(e, p) {
      if (!img.naturalWidth) return;
      const side = 132, k = Math.max(2, 3 / unit());
      glass.hidden = false;
      glass.style.backgroundImage = 'url("' + (img.currentSrc || img.src).replace(/["\\\n]/g, encodeURIComponent) + '")';
      glass.style.backgroundSize = W() * k + 'px ' + H() * k + 'px';
      glass.style.backgroundPosition = side / 2 - p[0] * k + 'px ' + (side / 2 - p[1] * k) + 'px';
      put(glassLines, { viewBox: [p[0] - side / 2 / k, p[1] - side / 2 / k, side / k, side / k].join(' ') });
      glassLines.replaceChildren(...list.map((f) => make('polygon', { points: text(f.polygon), class: 'ui-frames__shape' })));
      const r = host.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      glass.style.left = clamp(x - side - 28 < 0 ? x + 28 : x - side - 28, 0, Math.max(0, r.width - side)) + 'px';
      glass.style.top = clamp(y - side - 28 < 0 ? y + 28 : y - side - 28, 0, Math.max(0, r.height - side)) + 'px';
    }

