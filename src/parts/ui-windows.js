/* ui-windows.js: windows over the page, docking and a pill switcher (optional part of ThemeForge;
   needs ui-components.js, ui-layers.js and ui-windows.css). Directions: docs/parts/windows.md

     <ui-window name="notes" heading="Notes" dock="left right"> ...content... </ui-window>
     <ui-switcher></ui-switcher>
     UIComponents.windows.open('notes');

   The content stays where the page put it, in a slot: nothing here moves, wraps or styles an
   element it did not make, so a framework that redraws the page (Vue, React, NiceGUI) keeps
   working, and an <iframe> inside is never reloaded. Position and size are written to the frame
   in the window's own shadow tree; what the page may read is in data-ui-* attributes. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.drag) { global.console.error('ui-windows.js needs ui-components.js and ui-layers.js before it'); return; }
  if (UI.windows) return;
  const doc = global.document;
  const root = doc.documentElement;

  const LAYOUTS = ['float', 'left', 'right', 'full'];
  const SIDES = ['left', 'right'];
  const PHONE = '(max-width: 599.98px)';
  const EDGE = 24;            // px from an edge of the area that snaps
  const GAP = 16;             // px a new window keeps from the edges
  const STEP = 24, STEP_BIG = 96;   // px per arrow key, and with Shift
  const MIN_PAGE = 320;       // px the page keeps beside docked windows
  const CLOSE_PULL = 64;      // px a pill is pulled up to close its window
  const SHEET_PULL = 96;      // px a full-screen window is pulled down to minimise it
  const KEEP = 48;            // windows whose place is remembered

  const isPhone = () => { try { return global.matchMedia(PHONE).matches; } catch (e) { return global.innerWidth < 600; } };
  const isRtl = () => global.getComputedStyle(root).direction === 'rtl';
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);

  /*@include sums*/
  /* ---- State --------------------------------------------------------------- */

  const wins = new Map();       // name -> the <ui-window> on the page
  const switchers = new Set();
  let saved = { wins: {}, prefs: {} };
  let key = 'ui-windows';       // where places are kept; null keeps nothing
  let seq = 0;                  // the order windows were first opened in, and used in
  let areaNode = null;
  let docks = {};               // side -> px taken there
  let frame = 0;

  function readSaved() {
    const fresh = { wins: {}, prefs: {} };
    if (!key) return fresh;
    try {
      const d = JSON.parse(global.localStorage.getItem(key + ':v1'));
      if (!d || typeof d !== 'object') return fresh;
      Object.keys(d.wins || {}).slice(0, KEEP).forEach((name) => {
        const w = d.wins[name];
        if (w && (w.state === 'open' || w.state === 'min')) {
          fresh.wins[name] = { state: w.state, order: finite(w.order) ? w.order : 0, done: w.done === true };
          seq = Math.max(seq, fresh.wins[name].order);
        }
      });
      Object.keys(d.prefs || {}).slice(0, KEEP).forEach((name) => {
        const p = d.prefs[name] || {}, out = {};
        if (LAYOUTS.includes(p.layout)) out.layout = p.layout;
        if (cleanRect(p.rect)) out.rect = cleanRect(p.rect);
        if (finite(p.ratio) && p.ratio > 0 && p.ratio < 1) out.ratio = p.ratio;
        fresh.prefs[name] = out;
      });
    } catch (e) { /* no storage, or not ours: start fresh */ }
    return fresh;
  }

  function save() {
    // A window that is not on the page now keeps what was saved about it.
    wins.forEach((el, name) => {
      const s = el.ui;
      if (s.state === 'closed') delete saved.wins[name];
      else saved.wins[name] = { state: s.state, order: s.order, done: s.done };
    });
    if (!key) return;
    try { global.localStorage.setItem(key + ':v1', JSON.stringify(saved)); } catch (e) { /* full or blocked */ }
  }

  const prefs = (name) => saved.prefs[name] || {};
  const setPrefs = (name, patch) => { saved.prefs[name] = Object.assign({}, saved.prefs[name], patch); };

  function area() {
    if (areaNode && areaNode.isConnected) {
      const r = areaNode.getBoundingClientRect();
      if (r.width && r.height) {
        const top = Math.max(0, r.top), left = Math.max(0, r.left);
        return { x: left, y: top, w: Math.min(root.clientWidth, r.right) - left, h: Math.min(global.innerHeight, r.bottom) - top };
      }
    }
    return { x: 0, y: 0, w: root.clientWidth || global.innerWidth, h: global.innerHeight };
  }

  // The part of the area a floating window may use: beside docked ones and clear of the pills.
  function floatArea() {
    const a = area();
    switchers.forEach((sw) => {
      const r = sw.taken();
      if (!r) return;
      if (sw.getAttribute('place') === 'top') { const cut = Math.max(0, r.bottom + 8 - a.y); a.y += cut; a.h -= cut; } else a.h = Math.min(a.h, Math.max(0, r.top - 8 - a.y));
    });
    return a;
  }

  /*@include place*/
  /*@include calls*/
  /* ---- Building ------------------------------------------------------------ */

  const SHAPES = {
    float: ['M3 5h12v10H3z', 'M9 15v4h12V9h-6'], left: ['M3 4h18v16H3z', 'M11 4v16'], right: ['M3 4h18v16H3z', 'M13 4v16'],
    full: ['M3 4h18v16H3z', 'M3 8h18'], min: ['M6 9l6 6 6-6'], close: ['M18 6 6 18', 'M6 6l12 12']
  };
  const SVG = 'http://www.w3.org/2000/svg';
  // Drawn here, not taken from the sprite: a sprite put into the page can't be reached from a shadow tree.
  function shape(name) {
    const svg = doc.createElementNS(SVG, 'svg');
    const set = { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', part: 'icon' };
    Object.keys(set).forEach((k) => svg.setAttribute(k, set[k]));
    SHAPES[name].forEach((d) => { const p = doc.createElementNS(SVG, 'path'); p.setAttribute('d', d); svg.append(p); });
    return svg;
  }
  function appIcon(el) {
    // The app's own drawing, a new one each time: it shows on the bar and on the pill.
    if (typeof el.glyph === 'function') {
      const own = el.glyph(), wrap = own && make('span', 'icon');
      if (wrap) wrap.append(own);
      return wrap || null;
    }
    const name = el.getAttribute('icon');
    if (!name) return null;
    const svg = UI.icon(name);
    ['width', 'height'].forEach((k) => svg.setAttribute(k, 18));
    svg.setAttribute('part', 'icon');
    return svg;
  }
  function make(tag, part, attrs) {
    const node = doc.createElement(tag);
    if (part) node.setAttribute('part', part);
    if (tag === 'button') node.type = 'button';
    Object.keys(attrs || {}).forEach((k) => node.setAttribute(k, attrs[k]));
    return node;
  }
  // Parts are all a page's CSS can see of a shadow tree, so a state is a part name too.
  function mark(node, name, on) {
    const list = node.getAttribute('part').split(' ').filter((x) => x !== name);
    if (on) list.push(name);
    node.setAttribute('part', list.join(' '));
  }
  const label = (node, text) => { node.setAttribute('aria-label', text); node.title = text; };
  function box(node, x, y, w, h) {
    const st = node.style;
    st.left = Math.round(x) + 'px'; st.top = Math.round(y) + 'px';
    st.width = Math.round(w) + 'px'; st.height = Math.round(h) + 'px';
  }

  /*@include window*/
  /*@include switcher*/
  /* ---- The page around it -------------------------------------------------- */

  // F6 goes round: the page, then each window, the one in front first.
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'F6' || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
    const list = [...wins.values()].filter((el) => el.ui.shown).sort((a, b) => a.ui.order - b.ui.order);
    if (!list.length || UI.layers.isOpen()) return;
    e.preventDefault();
    const at = list.findIndex((el) => el.hasFocus());
    const to = at < 0 ? (e.shiftKey ? list.length - 1 : 0) : at + (e.shiftKey ? -1 : 1);
    if (list[to]) { if (at < 0) list[to].ui.from = doc.activeElement; list[to].focusBar(); return; }
    const from = list[at].ui.from;
    if (from && from.isConnected) from.focus();
    else if (doc.activeElement) doc.activeElement.blur();
  });

  // A press inside a frame is not seen here, but the focus going there is.
  global.addEventListener('blur', () => global.setTimeout(() => {
    const at = doc.activeElement, el = at && at.tagName === 'IFRAME' && at.closest('ui-window');
    if (el && el.ui.state === 'open' && shownFirst()[0] !== el) { el.ui.used = ++seq; arrangeSoon(); }
  }, 0));
  global.addEventListener('resize', arrangeSoon);
  if (global.visualViewport) global.visualViewport.addEventListener('resize', arrangeSoon);
  doc.addEventListener('ui-strings', () => { wins.forEach((el) => el.paint()); switchers.forEach((sw) => sw.paint()); });

  saved = readSaved();
  UI.windows = {
    open, minimise, close, layout, attention, closeAll, store, area: setArea,
    // [{ name, state: 'open' | 'min' | 'closed', layout, asleep }]
    list: () => [...wins.values()].map((el) => ({ name: el.name, state: el.ui.state, layout: el.ui.shown ? el.ui.next : null, asleep: el.ui.asleep })),
    // Names that were open or a pill when this person was last here, for an app that makes its
    // windows when they are needed.
    saved: () => Object.keys(saved.wins).sort((a, b) => saved.wins[a].order - saved.wins[b].order),
    refresh() { wins.forEach((el) => el.paint()); arrange(); },
    sums: { firstRect, clampRect, resizeRect, snapAt, dockWidth }
  };
  global.customElements.define('ui-switcher', UISwitcher);
  global.customElements.define('ui-window', UIWindow);
  UI.part('windows', /*@version*/'', true);
})(window);
