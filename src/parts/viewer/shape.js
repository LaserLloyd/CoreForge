    /* ---- Out of a small picture on the page, and back into it ---- */
    const source = () => { const n = origin && origin(nav.current(), given.indexOf(nav.current())); return n && n.isConnected ? n : null; };
    const onScreen = () => [under, current].find((n) => n && n.isConnected && n.getBoundingClientRect().width > 0) || null;
    // The person closes it: the picture goes back to its place. An action of the app closes it at once.
    let leaving = false;
    const leave = (how) => {
      if (closed || leaving) return;
      leaving = true;
      const seen = onScreen();
      if (origin && UI.transition && seen) UI.transition(() => close(how), { type: 'fade', shared: { picture: [seen, source] } }); else close(how);
    };
    closeBtn.addEventListener('click', () => leave());

    const say = (text) => {
      note.textContent = text;
      note.hidden = false;
      global.clearTimeout(say.timer);
      say.timer = global.setTimeout(() => { note.hidden = true; }, 2500);
    };

    // ---- zoom / pan ------------------------------------------------------------------
    let view = { s: 1, tx: 0, ty: 0 };
    const stageSize = () => ({ w: stage.clientWidth || global.innerWidth, h: stage.clientHeight || global.innerHeight });
    const setView = (next) => {
      if (!current) return;
      view = clampPan(next, { w: current.offsetWidth, h: current.offsetHeight }, stageSize());
      current.style.transform = view.s === 1 && !view.tx && !view.ty ? '' : `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`;
      if (under) under.style.transform = current.style.transform;
      current.classList.toggle('ui-viewer-zoomed', view.s > 1);
      lb.classList.toggle('ui-viewer-is-zoomed', view.s > 1);
      zoomFit.textContent = zoomLabel(view.s);
      zoomOut.disabled = view.s <= ZOOM_MIN;
      zoomIn.disabled = view.s >= ZOOM_MAX;
    };
    /* The small picture in the place and size the large one will have: by the width and height the item names, else its own shape. */
    const fitUnder = () => {
      if (!under) return;
      const it = nav.current(), css = global.getComputedStyle(slideCur), w = it.width || under.naturalWidth, h = it.height || under.naturalHeight;
      const room = { w: slideCur.clientWidth - parseFloat(css.paddingLeft) * 2, h: slideCur.clientHeight - parseFloat(css.paddingTop) * 2 };
      const by = Math.min(room.w / w, room.h / h, it.width ? 1 : Infinity);
      if (w && h) Object.assign(under.style, { width: w * by + 'px', height: h * by + 'px' });
    };
    const putUnder = (it) => {
      under = el('img', { src: it.thumb, alt: '', 'aria-hidden': 'true', draggable: 'false', class: 'ui-viewer-under' });
      under.addEventListener('load', fitUnder);
      const mine = current, gone = () => {
        if (current !== mine || !under) return;
        if (growing) { growing.then(gone); return; }        // the browser moves the small one: it has to stay until it is there
        under.remove(); under = null;
      };
      ['load', 'loadeddata'].forEach((type) => mine.addEventListener(type, gone, { once: true }));
      return under;
    };
    const zoomTo = (s, px, py) => {
      if (!canZoom()) return;
      const r = current.getBoundingClientRect();
      const x = px == null ? r.left + r.width / 2 : px;
      const y = py == null ? r.top + r.height / 2 : py;
      setView(zoomAt(view, s, x, y, r));
    };
    const toggleZoomAt = (x, y) => { if (view.s > 1) setView({ s: 1, tx: 0, ty: 0 }); else zoomTo(2.5, x, y); };
    zoomIn.addEventListener('click', () => zoomTo(view.s * ZOOM_STEP));
    zoomOut.addEventListener('click', () => zoomTo(view.s / ZOOM_STEP));
    zoomFit.addEventListener('click', () => setView({ s: 1, tx: 0, ty: 0 }));

