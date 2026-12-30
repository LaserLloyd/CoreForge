  /* ---- What an app and the buttons call ------------------------------------ */

  function open(name) {
    const el = wins.get(name);
    if (!el) return false;
    const s = el.ui;
    const was = s.state;
    if (was !== 'open') {
      const at = doc.activeElement;
      if (at && at !== doc.body && !at.closest('ui-window, ui-switcher')) s.from = at;
      if (was === 'closed') s.order = ++seq;
      s.state = 'open';
      s.done = false;
    }
    s.used = ++seq;
    arrange();
    save();
    if (was !== 'open') emit(el, 'ui-open');
    el.focusBar();
    return true;
  }

  function minimise(name, how) {
    const el = wins.get(name);
    if (!el || el.ui.state !== 'open') return false;
    const had = el.hasFocus();
    el.ui.state = 'min';
    arrange();
    save();
    emit(el, 'ui-minimise', { pointer: !!(how && how.pointer), by: (how && how.by) || 'app' });
    if (had) leave(el, how && how.pointer);
    return true;
  }

  // Where the focus goes from a window that went: a mouse or finger goes back to the page (what
  // was in use before), the keyboard to the pill, so the way back is under the next key press.
  function leave(el, pointer) {
    const from = el.ui.from && el.ui.from.isConnected ? el.ui.from : null;
    if (pointer && from) { from.focus({ preventScroll: true }); return; }
    for (const sw of switchers) if (sw.focusPill(el.name)) return;
    const next = shownFirst()[0];
    if (from) from.focus({ preventScroll: true });
    else if (next) next.focusBar();
  }

  function close(name, how) {
    const el = wins.get(name);
    if (!el || el.ui.state === 'closed') return Promise.resolve(false);
    const busy = el.hasAttribute('busy'), unsaved = el.hasAttribute('unsaved');
    if ((busy || unsaved) && !(how && how.force)) {
      const label = el.label();
      return UI.confirm({
        title: UI.t('winClose', el, { name: label }), message: UI.t(busy ? 'winBusy' : 'winUnsaved', el, { name: label }),
        confirmLabel: UI.t('winCloseAnyway', el), cancelLabel: UI.t('winKeepOpen', el), danger: true
      }).then((yes) => (yes && wins.get(name) === el ? close(name, { force: true }) : false));
    }
    const had = el.hasFocus() || [...switchers].some((sw) => sw.hasFocus());
    el.ui.state = 'closed';
    el.ui.done = false;
    el.unload(false);
    arrange();
    save();
    emit(el, 'ui-close');
    if (had) leave(el, false);
    return Promise.resolve(true);
  }

  function layout(name, value) {
    const el = wins.get(name);
    if (!el) return null;
    if (value === undefined) return el.getAttribute('data-ui-layout');
    if (!LAYOUTS.includes(value) || (SIDES.includes(value) && !el.sides().includes(value))) return null;
    setPrefs(name, { layout: value });
    if (el.ui.state === 'open') el.ui.used = ++seq;
    arrange();
    save();
    const now = el.getAttribute('data-ui-layout');
    if (SIDES.includes(value) && now === 'full') UI.toast(UI.t('winNarrow', el));
    return now;
  }

  function attention(name, on) {
    const el = wins.get(name);
    if (!el) return false;
    const next = on !== false && el.ui.state === 'min';
    if (next && !el.ui.done) UI.announce(UI.t('winFinished', el, { name: el.label() }));
    el.ui.done = next;
    switchers.forEach((sw) => sw.paint());
    save();
    return true;
  }

  // Everything off the screen at once, asking nothing and keeping the saved places: a lock, or
  // somebody else signing in.
  function closeAll() {
    wins.forEach((el) => { el.ui.state = 'closed'; el.ui.done = false; el.unload(false); });
    saved = { wins: {}, prefs: {} };
    key = null;
    arrange();
  }

  // Where places are kept. One name per person; null keeps them for this page only.
  function store(name) {
    key = name ? String(name) : null;
    saved = readSaved();
    wins.forEach((el) => el.restore());
    arrange();
  }

  function setArea(node) {
    if (areaNode && watcher) watcher.unobserve(areaNode);
    areaNode = node || null;
    if (areaNode && watcher) watcher.observe(areaNode);
    arrange();
  }
  const watcher = typeof global.ResizeObserver === 'function' ? new global.ResizeObserver(arrangeSoon) : null;

