  /* ---- Placing everything -------------------------------------------------- */

  const shownFirst = () => [...wins.values()].filter((el) => el.ui.state === 'open').sort((a, b) => b.ui.used - a.ui.used);

  function limit() {
    if (isPhone()) return 1;
    let n = 3;
    switchers.forEach((sw) => { const v = parseInt(sw.getAttribute('max-open'), 10); if (v > 0) n = v; });
    return n;
  }

  function arrange() {
    frame = 0;
    const phone = isPhone();
    // 1. Too many open: the ones used longest ago become pills.
    shownFirst().slice(limit()).forEach((el) => { el.ui.state = 'min'; emit(el, 'ui-minimise'); });
    const shown = shownFirst();
    // 2. How each one is drawn. One window to a side; a dock that does not fit fills the page
    //    when somebody chose it, and floats when it was only the default.
    docks = {};
    const total = area().w;
    shown.forEach((el) => {
      const p = prefs(el.name);
      let layout = phone ? 'sheet' : (p.layout || el.firstLayout());
      el.ui.dockW = 0;
      if (SIDES.includes(layout)) {
        const other = docks[layout === 'left' ? 'right' : 'left'] || 0;
        const w = !docks[layout] && el.sides().includes(layout) ? dockWidth(p.ratio, total - other, el.sizes().minW) : null;
        if (w) { docks[layout] = w; el.ui.dockW = w; } else layout = p.layout && !docks[layout] ? 'full' : 'float';
      }
      el.ui.next = layout;
    });
    ['left', 'right'].forEach((side) => root.style.setProperty('--ui-dock-' + side, (docks[side] || 0) + 'px'));
    const sheet = shown.some((el) => el.ui.next === 'sheet');
    root.toggleAttribute('data-ui-window-sheet', sheet);
    // 3. The pills first: floating windows stop above them.
    switchers.forEach((sw) => sw.draw(area(), docks, sheet));
    // 4. The windows, and what each one is told.
    wins.forEach((el) => el.draw(shown.indexOf(el) < 0 ? null : el.ui.next, shown.length - shown.indexOf(el)));
    // 5. Pages that load on demand: the most recent ones stay loaded.
    sleepOld(phone);
  }
  const arrangeSoon = () => { if (!frame) frame = global.requestAnimationFrame(arrange); };

  function sleepOld(phone) {
    let keep = phone ? 3 : 5;
    switchers.forEach((sw) => { const v = parseInt(sw.getAttribute('max-live'), 10); if (v > 0) keep = v; });
    const busy = (el) => (el.ui.state === 'open' ? 2 : el.hasAttribute('busy') || el.hasAttribute('unsaved') ? 1 : 0);
    [...wins.values()].filter((el) => el.ui.loaded)
      .sort((a, b) => busy(b) - busy(a) || b.ui.used - a.ui.used)
      .slice(keep).forEach((el) => { if (el.ui.state !== 'open' && emit(el, 'ui-sleep', null, true)) { el.unload(true); switchers.forEach((sw) => sw.paint()); } });
  }

  const emit = (el, type, detail, cancelable) => el.dispatchEvent(new global.CustomEvent(type, { bubbles: true, cancelable: !!cancelable, detail: Object.assign({ name: el.name }, detail) }));

