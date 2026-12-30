    /* ---- Zoom, pan and the line: mouse, fingers, wheel, keys ---- */
    let view = { s: 1, tx: 0, ty: 0 };
    const paneAt = (x, y) => (mode === 'side' && panes.find((p) => { const r = p.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; })) || panes[0];
    /** The place of a picture before the zoom moved it, as the viewer's sums want it: its pane, moved by the view. */
    const rectOf = (pane) => { const r = pane.getBoundingClientRect(); return { left: r.left + view.tx, top: r.top + view.ty, width: r.width, height: r.height }; };
    function setView(next) {
      const p = { w: panes[0].clientWidth, h: panes[0].clientHeight }, shape = Math.max(shapeOf(0), shapeOf(1)) || 1, low = Math.min(shapeOf(0) || shape, shapeOf(1) || shape);
      view = clampPan(next, { w: Math.min(p.w, p.h * shape), h: Math.min(p.h, p.w / low) }, p);
      media.forEach((m) => { m.style.transform = view.s === 1 ? '' : `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`; });
      root.toggleAttribute('data-ui-zoomed', view.s > 1);
      root.toggleAttribute('data-ui-near', view.s >= 4);
      if (label) { label.textContent = zoomLabel(view.s); out.disabled = view.s <= 1; into.disabled = view.s >= 8; }
    }
    function zoom(s, x, y) {
      const pane = x === undefined ? panes[0] : paneAt(x, y), r = pane.getBoundingClientRect();
      setView(zoomAt(view, s, x === undefined ? r.left + r.width / 2 : x, y === undefined ? r.top + r.height / 2 : y, rectOf(pane)));
    }
    const toggle = (x, y) => (view.s > 1 ? setView({ s: 1, tx: 0, ty: 0 }) : zoom(2.5, x, y));
    const toLine = (x, y) => { const r = stage.getBoundingClientRect(), k = (100 * (x - r.left)) / r.width; move(upDown ? (100 * (y - r.top)) / r.height : isRtl(stage) ? 100 - k : k); };

    const down = new Map();
    let hand = null, tapped = null;
    const pair = () => { const [a, b] = [...down.values()]; return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, wide: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    stage.addEventListener('pointerdown', (e) => {
      if ((e.pointerType === 'mouse' && e.button) || e.target.closest('button')) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
      if (down.size === 2) { const p = pair(), pane = paneAt(p.mid.x, p.mid.y); hand = { kind: 'pinch', view, rect: rectOf(pane), from: p }; return; }
      const held = !!e.target.closest('.ui-compare__line');
      hand = { kind: held || (view.s === 1 && (mode === 'slide' || mode === 'over')) ? 'line' : view.s > 1 ? 'pan' : 'none', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, held, moved: false };
      if (held) line.focus({ preventScroll: true }); else if (e.pointerType === 'mouse') { e.preventDefault(); stage.focus({ preventScroll: true }); }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!down.has(e.pointerId) || !hand) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (hand.kind === 'pinch') { if (down.size === 2) { const p = pair(); setView(pinchView(hand.view, hand.rect, hand.from.mid, hand.from.wide, p.mid, p.wide)); } return; }
      if (!hand.moved && Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0) < 5) return;
      hand.moved = true;
      if (hand.kind === 'line') toLine(e.clientX, e.clientY);
      else if (hand.kind === 'pan') setView({ s: view.s, tx: view.tx + e.clientX - hand.x, ty: view.ty + e.clientY - hand.y });
      hand.x = e.clientX; hand.y = e.clientY;
    });
    const up = (e) => {
      if (!down.delete(e.pointerId) || !hand) return;
      if (hand.kind === 'pinch') { if (!down.size) hand = null; return; }
      const h = hand; hand = null;
      if (h.moved || e.type !== 'pointerup') return;
      // Twice in one place zooms; once moves the line there, takes turns, or starts a video.
      const tap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      if (isDoubleTap(tapped, tap)) { tapped = null; toggle(tap.x, tap.y); return; }
      tapped = tap;
      if (h.held) return;                // the first press may have brought the line under the second
      if (mode === 'flicker') show(!first);
      else if (h.kind === 'line' && mode === 'slide') toLine(e.clientX, e.clientY);
      else if (lead) (playing ? pause : play)();
    };
    ['pointerup', 'pointercancel'].forEach((type) => stage.addEventListener(type, up));
    stage.addEventListener('dragstart', (e) => e.preventDefault());
    // On a page the wheel scrolls until Ctrl is held or it is zoomed already; over the whole screen it zooms.
    stage.addEventListener('wheel', (e) => {
      if (!(o.wheel || e.ctrlKey || view.s > 1)) return;
      e.preventDefault();
      zoom(view.s * within(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? .01 : .002)), .7, 1.4), e.clientX, e.clientY);
    }, { passive: false });

    root.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return;
      const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], button = e.target.closest('button');
      const flip = isRtl(stage) ? -1 : 1, far = e.shiftKey ? 10 : 1;
      let used = true;
      if (e.key === '+' || e.key === '=') zoom(view.s * 1.25);
      else if (e.key === '-') zoom(view.s / 1.25);
      else if (e.key === '0') setView({ s: 1, tx: 0, ty: 0 });
      else if (button) used = false;
      else if (arrow && e.target === line) move(at + (upDown ? arrow[0] + arrow[1] : arrow[0] * flip || -arrow[1]) * far);
      else if (e.key === 'Home' && e.target === line) move(0);
      else if (e.key === 'End' && e.target === line) move(100);
      else if (arrow && view.s > 1) setView({ s: view.s, tx: view.tx - arrow[0] * 40 * far, ty: view.ty - arrow[1] * 40 * far });
      else if (e.key === ' ' && mode === 'flicker') show(!first);
      else if (e.key === ' ' && lead) (playing ? pause : play)();
      else if ((e.key === ',' || e.key === '.') && lead) { pause(); seek(lead.currentTime + (e.key === '.' ? 1 : -1) / 30); }
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    });
    const eye = new global.ResizeObserver(() => { layout(); setView(view); });
    eye.observe(stage);
    const spoke = () => { root.setAttribute('aria-label', t('compareLabel', host)); panes.forEach((p, n) => { const l = p.querySelector('.ui-compare__name bdi'); if (l) l.textContent = nameOf(n); }); drawn = false; draw(); move(at); };
    doc.addEventListener('ui-strings', spoke);
    const stops = [() => eye.disconnect(), () => doc.removeEventListener('ui-strings', spoke)];
