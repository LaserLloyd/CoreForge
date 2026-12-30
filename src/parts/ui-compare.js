/* ui-compare.js: two pictures, or two videos kept in step, held against each other (optional part of ThemeForge; needs
   ui-components.js, ui-layers.js, ui-viewer.js and ui-compare.css). Directions: docs/parts/compare.md

     <div data-ui-compare><img src="before.jpg" alt="Before"><img src="after.jpg" alt="After"></div>
     UIComponents.compare(host, { items: ['before.jpg', 'after.jpg'], mode: 'side' });
     UIComponents.compare.open({ items: [first, second] });        // over the whole screen

   Both share one view: what zooms or moves one does the same to the other. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.back || !UI.viewer) { global.console.error('ui-compare.js needs ui-components.js, ui-layers.js and ui-viewer.js of the same release before it'); return; }
  if (UI.compare) return;
  const doc = global.document;
  const { node, t } = UI, { typeOf, clock, zoomAt, clampPan, pinchView, zoomLabel, isDoubleTap, fileNameFromUrl } = UI.viewer.sums;
  const all = new WeakMap();
  const MODES = { slide: 'compareSlide', side: 'compareSide', over: 'compareOver', flicker: 'compareFlicker', difference: 'compareDifference' };
  const isRtl = (el) => global.getComputedStyle(el).direction === 'rtl';
  const within = (v, low, high) => Math.min(high, Math.max(low, v));

  /* compare(host, { items: [a, b], mode, modes, at, along, pace, labels, wheel, autoplay, loop, tools, onMode }) */
  function compare(host, options = {}) {
    if (all.has(host)) return all.get(host);
    const o = Object.assign({ modes: Object.keys(MODES), at: 50, along: 'x', pace: 700, loop: true, tools: true }, options);
    const given = o.items ? null : [...host.childNodes];
    let items = clean(o.items || [...host.querySelectorAll('img, video')].map(fromNode));
    let mode = o.modes.includes(o.mode) ? o.mode : o.modes[0], at = o.at, pace = o.pace, first = true;
    const upDown = o.along === 'y';           // the divider lies flat: the first above it, the second below
    const root = node('div', { class: 'ui-compare', role: 'group', 'aria-label': t('compareLabel', host) });

  /*@include stage*/
  /*@include hands*/
  /*@include films*/
  /*@include tools*/
    const me = {
      node: root,
      get items() { return items; },
      set items(next) { items = clean(next); fill(); },
      get mode() { return mode; },
      set mode(name) { if (MODES[name]) turn(name); },
      get at() { return at; },
      set at(n) { move(n); },
      get zoom() { return view.s; },
      set zoom(s) { zoom(s); },
      swap() { items.reverse(); fill(); },
      play, pause, seek,
      destroy() { stops.forEach((f) => f()); pause(); global.clearInterval(beat); root.remove(); all.delete(host); if (given) host.append(...given); }
    };
    if (given) host.replaceChildren();
    host.append(root);
    all.set(host, me);
    fill();
    return me;
  }

  function fromNode(n) { return { src: n.currentSrc || n.src, type: n.tagName === 'VIDEO' ? 'video' : 'image', label: n.dataset.label || n.alt || n.getAttribute('aria-label') || '', poster: n.poster }; }
  function clean(list) { return list.slice(0, 2).map((x) => (typeof x === 'string' ? { src: x } : x)).map((x) => Object.assign({}, x, { type: typeOf(x) === 'video' ? 'video' : 'image' })); }

  /*@include open*/
  UI.compare = compare;
  UI.compare.open = open;
  UI.compare.of = (host) => all.get(host);
  /** Can these two be held against each other: both pictures, or both videos. */
  UI.compare.fits = (a, b) => !!a && !!b && !!a.src && !!b.src && typeOf(a) === typeOf(b) && /^(image|video)$/.test(typeOf(a));
  UI.wire('[data-ui-compare]', (el) => { if (!all.has(el)) compare(el, { mode: el.dataset.uiCompare || undefined, at: Number(el.dataset.at) || 50, along: el.dataset.along }); });
  UI.part('compare', /*@version*/'', true);
})(window);
