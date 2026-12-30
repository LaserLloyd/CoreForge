    // ---- wheel and trackpad ------------------------------------------------------------------
    const wheel = createWheelGesture();
    lb.addEventListener('wheel', (e) => {
      if (sheet.contains(e.target) || e.target.closest('.ui-viewer-view')) return;          // these scroll themselves
      e.preventDefault();
      const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? (global.innerHeight || 800) : 1;
      const r = wheel.feed({ dx: e.deltaX * k, dy: e.deltaY * k, ctrl: e.ctrlKey, zoomed: view.s > 1, sheetOpen, rtl });
      if (r.kind === 'zoom') zoomTo(view.s * r.factor, e.clientX, e.clientY);
      else if (r.kind === 'pan') setView({ s: view.s, tx: view.tx + r.dx, ty: view.ty + r.dy });
      else if (r.kind === 'sheet') setSheet(true);
      else if (r.kind === 'step' && multi) stepBy(r.dir);
    }, { passive: false });

    // ---- pointers: swipe, pull, pan, pinch, tap, double tap ---------------------------------
    const pts = new Map();
    let g = null;               // the gesture in progress
    let lastTap = null;
    let lastType = 'mouse';
    let suppressClick = false;
    let pressed = null;         // what the press began on: the stage captures the pointer, so a click names the stage
    const mid = () => { const [a, b] = [...pts.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
    const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    const slideTo = (dy, animate) => {
      slideCur.classList.toggle('ui-viewer-anim', !!animate && !UI.reducedMotion());
      slideCur.style.transform = dy ? `translateY(${dy}px)` : '';
      lb.style.setProperty('--ui-viewer-dim', String(dy > 0 ? Math.max(0.35, 1 - dy / 500) : 1));
    };
    stage.addEventListener('pointerdown', (e) => {
      lastType = e.pointerType || 'mouse';
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pressed = e.target;
      // The arrows lie where a thumb starts a swipe: a finger may swipe from one, a tap presses it.
      const arrow = e.pointerType === 'touch' && !!e.target.closest('.ui-viewer-nav');
      if (!arrow && e.target.closest(`button, a, input, .${chromeCls}, .ui-viewer-play, .ui-viewer-view`)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { stage.setPointerCapture(e.pointerId); } catch { /* not every pointer can be captured */ }
      if (pts.size === 2 && canZoom()) {
        setTrack(0, false); slideTo(0, false);
        g = { kind: 'pinch', v0: view, rect0: current.getBoundingClientRect(), m0: mid(), d0: spread() };
        return;
      }
      if (pts.size > 2) return;
      const now = global.performance.now();
      const base = { x0: e.clientX, y0: e.clientY, lx: e.clientX, ly: e.clientY, lt: now, t0: now, vx: 0, vy: 0, type: e.pointerType, arrow };
      if (e.pointerType === 'mouse') {
        e.preventDefault();
        g = view.s > 1 && e.target === current ? { kind: 'pan', ...base } : { kind: 'mouse', ...base };
        return;
      }
      g = { kind: view.s > 1 ? 'pan' : 'pending', ...base };
    });
    listen(global, 'pointermove', (e) => {
      if (!pts.has(e.pointerId)) {
        if (e.pointerType !== 'touch') {
          const near = nearControl(e.clientX, e.clientY);
          if (player && current && !player.paused && !near) chrome.open();      // over a video that plays, they go when the pointer rests
          else chrome.pointer(current ? overMedia(e.clientX, e.clientY, current.getBoundingClientRect()) : false, near);
        }
        return;
      }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!g) return;
      if (g.kind === 'pinch') {
        if (pts.size === 2) setView(pinchView(g.v0, g.rect0, g.m0, g.d0, mid(), spread()));
        return;
      }
      const now = global.performance.now();
      const dt = Math.max(1, now - g.lt);
      g.vx = 0.7 * ((e.clientX - g.lx) / dt) + 0.3 * g.vx;
      g.vy = 0.7 * ((e.clientY - g.ly) / dt) + 0.3 * g.vy;
      const stepX = e.clientX - g.lx, stepY = e.clientY - g.ly;
      g.lx = e.clientX; g.ly = e.clientY; g.lt = now;
      const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
      if (g.kind === 'pan') { setView({ s: view.s, tx: view.tx + stepX, ty: view.ty + stepY }); return; }
      if (g.kind === 'mouse') return;
      if (g.kind === 'pending') {
        const axis = dragAxis(dx, dy, { zoomed: view.s > 1 });
        if (!axis) return;
        g.kind = axis;
      }
      if (g.kind === 'x') {
        // Moving left reveals what lies to the right: next in LTR, previous in RTL.
        const toward = (dx < 0 ? 1 : -1) * (rtl ? -1 : 1);
        if (multi && g.warmed !== toward && nav.canStep(toward)) { g.warmed = toward; warm(toward); }
        setTrack(multi && nav.canStep(toward) ? dx : rubberBand(dx), false);
      } else if (g.kind === 'y' && !sheetOpen) {
        slideTo(dy > 0 ? dy : dy / 3, false);
      }
    });
    const endPointer = (e, cancelled) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (!g) return;
      if (g.kind === 'pinch') { if (pts.size < 2) g = { kind: 'done' }; return; }
      if (pts.size) return;
      const s = g; g = null;
      if (s.kind === 'done') return;
      const dx = e.clientX - s.x0, dy = e.clientY - s.y0;
      if (cancelled) { setTrack(0, true); slideTo(0, true); return; }
      if (s.kind === 'x') {
        const dir = multi ? settleSwipe({ dx, vx: s.vx, width: stage.clientWidth, canPrev: nav.canStep(-1), canNext: nav.canStep(1), rtl }) : 0;
        if (dir) stepBy(dir); else setTrack(0, true);
        return;
      }
      if (s.kind === 'y') {
        const v = settleVertical({ dy, vy: s.vy, sheetOpen });
        if (v === 'close') { leave(); return; }
        slideTo(0, true);
        if (v === 'sheet') setSheet(true);
        else if (v === 'close-sheet') setSheet(false);
        return;
      }
      if ((s.kind === 'mouse' || s.kind === 'pan') && s.type === 'mouse') {
        // A drag (a pan) that ends over the backdrop must not read as a click on it.
        suppressClick = Math.hypot(dx, dy) > 5;
        return;
      }
      // A touch that hardly moved is a tap, zoomed in or not (zoomed, a drag pans instead).
      if ((s.kind === 'pending' || (s.kind === 'pan' && Math.hypot(dx, dy) < 10)) && s.type !== 'mouse') {
        if (s.arrow) return;   // the arrow answers it
        // A touch tap: show or hide the controls; a second tap close by zooms.
        const tap = { x: e.clientX, y: e.clientY, t: global.performance.now() };
        if (canZoom() && isDoubleTap(lastTap, tap)) { lastTap = null; chrome.tap(); toggleZoomAt(tap.x, tap.y); return; }
        lastTap = tap;
        chrome.tap();
      }
    };
    listen(global, 'pointerup', (e) => endPointer(e, false));
    listen(global, 'pointercancel', (e) => endPointer(e, true));
    let single = 0;             // a click on a video plays or pauses it, unless a second one makes it a double click
    cleanups.push(() => global.clearTimeout(single));
    stage.addEventListener('dblclick', (e) => {
      if (lastType === 'touch' || !canZoom() || (e.target !== current && pressed !== current)) return;
      e.preventDefault();
      global.clearTimeout(single);
      toggleZoomAt(e.clientX, e.clientY);
    });
    // A mouse click on the backdrop closes, unless it is on (or right by) a control that was still
    // fading in: then it was a missed control click. A touch tap never closes (it shows the controls).
    stage.addEventListener('click', (e) => {
      if (lastType === 'touch' || lastType === 'pen') return;
      if (suppressClick) { suppressClick = false; return; }
      if (current && current === player && (e.target === current || pressed === current)) { global.clearTimeout(single); if (e.detail < 2) single = global.setTimeout(toggle, 250); return; }
      if ([e.target, pressed].some((n) => n && n.closest('button, a, input, .ui-viewer-media, .ui-viewer-ph, .ui-viewer-card, .ui-viewer-play, .ui-viewer-frame, .ui-viewer-view'))) return;
      if (nearControl(e.clientX, e.clientY)) return;
      leave();
    });

    // The sheet's head (handle, title) is a drag handle on a phone: pull it down to put it away.
    let sg = null;
    sheetHead.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || e.pointerType === 'mouse') return;
      sg = { id: e.pointerId, y0: e.clientY, ly: e.clientY, lt: global.performance.now(), vy: 0 };
      try { sheetHead.setPointerCapture(e.pointerId); } catch { /* fine */ }
    });
    sheetHead.addEventListener('pointermove', (e) => {
      if (!sg || e.pointerId !== sg.id) return;
      const now = global.performance.now();
      sg.vy = (e.clientY - sg.ly) / Math.max(1, now - sg.lt); sg.ly = e.clientY; sg.lt = now;
      const dy = Math.max(0, e.clientY - sg.y0);
      if (narrow()) sheet.style.transform = dy ? `translateY(${dy}px)` : '';
    });
    const sheetUp = (e) => {
      if (!sg || e.pointerId !== sg.id) return;
      const dy = e.clientY - sg.y0; const vy = sg.vy; sg = null;
      sheet.style.transform = '';
      if (settleVertical({ dy, vy, sheetOpen: true }) === 'close-sheet') setSheet(false);
    };
    sheetHead.addEventListener('pointerup', sheetUp);
    sheetHead.addEventListener('pointercancel', () => { sg = null; sheet.style.transform = ''; });

    // A control tapped right after a pan or a pinch gets no click from Chrome (the tap is read as
    // the end of the gesture), so a viewer button answers its own tap: the browser's click is
    // cancelled and the button is clicked once, here.
    let ctlTouch = null;
    lb.addEventListener('touchstart', (e) => {
      const t0 = e.touches[0];
      const ctl = e.touches.length === 1 && e.target.closest ? e.target.closest('button, a') : null;
      ctlTouch = ctl ? { ctl, x: t0.clientX, y: t0.clientY } : null;
    }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      const s = ctlTouch; ctlTouch = null;
      const t1 = e.changedTouches[0];
      if (!s || !t1 || e.touches.length || s.ctl.disabled || !lb.contains(s.ctl)) return;
      if (Math.abs(t1.clientX - s.x) > 10 || Math.abs(t1.clientY - s.y) > 10) return;
      const under = doc.elementFromPoint(t1.clientX, t1.clientY);
      if (!under || under.closest('button, a') !== s.ctl) return;
      e.preventDefault();
      s.ctl.click();
    });

