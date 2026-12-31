    /* ---- Zoom and move, as in the viewer: the page is moved and made larger inside the stage, by the viewer's own sums ---- */

    let view = { s: 1, tx: 0, ty: 0 };
    function setView(next) {
      view = clampPan(next, { w: page.offsetWidth, h: page.offsetHeight }, { w: stage.clientWidth, h: stage.clientHeight });
      page.style.transform = view.s === 1 && !view.tx && !view.ty ? '' : `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`;
      root.toggleAttribute('data-ui-zoomed', view.s > 1);
      svg.style.setProperty('--ui-regions-zoom', String(view.s));
      drawMarks(); tell();
    }
    function zoomTo(s, x, y) {
      const r = page.getBoundingClientRect();
      setView(zoomAt(view, s, x === undefined ? r.left + r.width / 2 : x, y === undefined ? r.top + r.height / 2 : y, r));
    }
    const toggleZoom = (x, y) => (view.s > 1 ? setView({ s: 1, tx: 0, ty: 0 }) : zoomTo(2.5, x, y));

    /* ---- Mouse, pen and fingers. With the brush or the eraser one paints, and two set the size of the brush by how far apart they are and move
       the picture by going together. With Move one takes a handle or the picture, and two zoom and move it as in the viewer. ---- */

    const down = new Map(), wheels = createWheelGesture();
    let hand = null, spot = null, tapped = null;
    const pair = () => { const [a, b] = [...down.values()]; return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, wide: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    const held = (on) => stage.toggleAttribute('data-ui-held', on);
    const inStage = (c) => { const r = stage.getBoundingClientRect(); return { x: c.x - r.left - stage.clientLeft, y: c.y - r.top - stage.clientTop }; };
    const onScreen = (p) => { const r = stage.getBoundingClientRect(); return { clientX: p.x + r.left + stage.clientLeft, clientY: p.y + r.top + stage.clientTop }; };
    /* The ring shows where the brush is and how large. `c` is a place on the screen, or nothing to take it away. */
    function hover(c) {
      spot = c ? inStage(c) : null;
      ring.hidden = !spot || !painting();
      if (!ring.hidden) Object.assign(ring.style, { left: spot.x + 'px', top: spot.y + 'px', width: brush + 'px', height: brush + 'px' });
    }
    function setBrush(v) {
      brush = within(Number(v) || BRUSH[0], BRUSH[0], BRUSH[1]);
      if (spot) Object.assign(ring.style, { width: brush + 'px', height: brush + 'px' });
      tell();
    }
    /* What the pointer is over, shown before it is pressed. */
    function point(e) {
      const now = ready && tool === 'move' && e ? under(at(e), false) : null;
      if (!sameHold(now, hot)) { hot = now; drawMarks(); }
      stage.style.cursor = now ? 'move' : '';
    }
    /* Give up what one pointer was doing: the stroke is taken back, the handle goes back to where it was. */
    function drop() {
      if (hand && hand.kind === 'mark') { marks[hand.h.i] = hand.was; hand = null; drawMarks(); }
      giveUp();
      hand = null; down.clear(); held(false); hover(null);
    }

    const onDown = (e) => {
      if (!ready || (e.pointerType === 'mouse' && e.button > 1) || down.size >= 2) return;
      if (down.size === 1 && !(hand && hand.kind !== 'two')) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
      e.preventDefault();
      if (down.size === 2) {
        const both = new Map(down);
        drop(); both.forEach((v, k) => down.set(k, v));
        hand = { kind: 'two', from: pair(), view, rect: page.getBoundingClientRect(), brush };
        held(true); return;
      }
      const touch = e.pointerType === 'touch', h = tool === 'move' && e.button !== 1 ? under(at(e), touch) : null;
      hand = { kind: e.button === 1 ? 'pan' : painting() ? 'paint' : h ? 'mark' : 'pan', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false };
      held(true);
      if (hand.kind === 'mark') { Object.assign(hand, { h, from: at(e), was: marks[h.i] }); hot = h; gripOf(h).focus({ preventScroll: true }); drawMarks(); return; }
      stage.focus({ preventScroll: true });
      if (hand.kind === 'paint') { hover({ x: e.clientX, y: e.clientY }); begin(dotOf(e)); }
    };
    const onMove = (e) => {
      const was = down.get(e.pointerId);
      if (!was) { if (e.pointerType !== 'touch' && !hand) { if (painting()) hover({ x: e.clientX, y: e.clientY }); else point(e); } return; }
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!hand) return;
      if (hand.kind === 'two') {
        if (down.size !== 2) return;
        const p = pair(), f = hand.from;
        if (painting()) { setView({ s: hand.view.s, tx: hand.view.tx + p.mid.x - f.mid.x, ty: hand.view.ty + p.mid.y - f.mid.y }); hover(p.mid); setBrush((hand.brush * p.wide) / f.wide); }
        else setView(pinchView(hand.view, hand.rect, f.mid, f.wide, p.mid, p.wide));
        return;
      }
      if (hand.kind === 'paint') { hover({ x: e.clientX, y: e.clientY }); const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; goOn((all.length ? all : [e]).map(dotOf)); return; }
      if (!hand.moved && Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0) < 4) return;
      hand.moved = true;
      if (hand.kind === 'pan') setView({ s: view.s, tx: view.tx + e.clientX - hand.x, ty: view.ty + e.clientY - hand.y });
      else { const p = at(e); marks[hand.h.i] = shifted(hand.was, hand.h.part, p[0] - hand.from[0], p[1] - hand.from[1]); drawMarks(); }
      hand.x = e.clientX; hand.y = e.clientY;
    };
    const onUp = (e) => {
      if (!down.delete(e.pointerId) || !hand) return;
      if (hand.kind === 'two') { if (!down.size) { hand = null; held(false); hover(null); } return; }
      const h = hand;
      hand = null; down.clear(); held(false);
      if (e.pointerType === 'touch') hover(null);
      if (h.kind === 'paint') { finish(); return; }
      if (h.kind === 'mark') {
        if (e.type === 'pointercancel') marks[h.h.i] = h.was; else if (h.moved) markStep(h.h.i, h.was);
        if (e.pointerType === 'touch') hot = null;
        drawMarks();
      }
      if (h.moved || e.type !== 'pointerup' || tool !== 'move') return;
      // Twice in one place comes closer, and twice again goes back, as in the viewer.
      const tap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      if (isDoubleTap(tapped, tap)) { tapped = null; toggleZoom(tap.x, tap.y); } else tapped = tap;
    };
    const onLeave = () => { if (!down.size) { hover(null); if (hot) { hot = null; drawMarks(); } } };
    /* The wheel sets the size of the brush while one paints; with Ctrl, a pinch on a trackpad or Move it zooms as in the viewer. */
    const onWheel = (e) => {
      if (!ready) return;
      const k = e.deltaMode === 1 ? 16 : 1, zooms = e.ctrlKey || e.metaKey;
      if (painting() && !zooms) { e.preventDefault(); hover({ x: e.clientX, y: e.clientY }); setBrush(brush * Math.exp(-e.deltaY * k * 0.002)); return; }
      const r = wheels.feed({ dx: e.deltaX * k, dy: e.deltaY * k, ctrl: zooms, zoomed: view.s > 1 });
      if (r.kind === 'zoom') { e.preventDefault(); zoomTo(view.s * r.factor, e.clientX, e.clientY); }
      else if (r.kind === 'pan') { e.preventDefault(); setView({ s: view.s, tx: view.tx + r.dx, ty: view.ty + r.dy }); }
    };

    /* ---- Keys ---- */

    function setTool(name) {
      if (!['brush', 'eraser', 'move'].includes(name) || (name !== 'move' && !list.length) || live || hand) return;
      tool = name;
      hover(null); if (hot) { hot = null; drawMarks(); }
      stage.style.cursor = '';
      tell();
    }
    function key(e) {
      if (dead || !ready || e.isComposing || e.altKey) return false;
      const k = e.key, low = k.length === 1 ? k.toLowerCase() : k, mod = e.ctrlKey || e.metaKey, field = e.target.closest('input, select, textarea');
      if (hand) { if (k === 'Escape') { drop(); return true; } return false; }
      if (mod) {
        if ((field && field.type !== 'range') || (low !== 'z' && low !== 'y')) return false;
        if (live) return true;
        step(low === 'y' || e.shiftKey ? next : past, low === 'y' || e.shiftKey ? past : next, low === 'y' || e.shiftKey ? 'redo' : 'undo');
        return true;
      }
      if (field) return false;
      const simple = { b: () => setTool('brush'), e: () => setTool('eraser'), h: () => setTool('move'), '[': () => setBrush(brush / 1.15), ']': () => setBrush(brush * 1.15),
        '+': () => zoomTo(view.s * 1.25), '=': () => zoomTo(view.s * 1.25), '-': () => zoomTo(view.s / 1.25), '0': () => setView({ s: 1, tx: 0, ty: 0 }) }[low];
      if (simple) { if (!live || low === '[' || low === ']') simple(); return true; }
      const way = ARROWS[k], far = e.shiftKey ? 10 : 1;
      if (way && e.target.closest('[data-ui-handle]')) { nudge(e.target, way, far); return true; }
      if (e.target !== stage) return false;
      const w = stage.clientWidth, h = stage.clientHeight;
      if (way && painting()) {
        const from = spot || { x: w / 2, y: h / 2 }, c = onScreen({ x: within(from.x + way[0] * 4 * far, 0, w), y: within(from.y + way[1] * 4 * far, 0, h) });
        hover({ x: c.clientX, y: c.clientY }); goOn([dotOf(c)]);
        return true;
      }
      if (way && view.s > 1) { setView({ s: view.s, tx: view.tx - way[0] * 40 * far, ty: view.ty - way[1] * 40 * far }); return true; }
      if (k === ' ' && painting()) {
        if (!live) { const c = onScreen(spot || { x: w / 2, y: h / 2 }); hover({ x: c.clientX, y: c.clientY }); begin(dotOf(c)); }
        return true;
      }
      return false;
    }
    const onKey = (e) => { if (key(e)) { e.preventDefault(); e.stopPropagation(); } };
    // Space paints for as long as it is held.
    const onKeyUp = (e) => { if (e.key === ' ' && live && !down.size) { e.preventDefault(); finish(); } };
    const onBlur = () => { if (live && !down.size) finish(); };

    const eye = new global.ResizeObserver(() => { if (dead) return; root.toggleAttribute('data-ui-narrow', root.clientWidth < 520); if (ready) { colours(); setView(view); } });
    eye.observe(stage); eye.observe(root);
    const themed = () => global.requestAnimationFrame(() => { if (!dead) colours(); });
    const heard = [[stage, 'pointerdown', onDown], [stage, 'pointermove', onMove], [stage, 'pointerup', onUp], [stage, 'pointercancel', onUp], [stage, 'pointerleave', onLeave], [stage, 'wheel', onWheel, { passive: false }],
      [stage, 'dragstart', (e) => e.preventDefault()], [stage, 'blur', onBlur], [root, 'keydown', onKey], [root, 'keyup', onKeyUp], [doc, 'ui-theme-change', themed], [doc, 'ui-strings', () => speak()]];
    heard.forEach(([n, type, fn, opt]) => n.addEventListener(type, fn, opt));
