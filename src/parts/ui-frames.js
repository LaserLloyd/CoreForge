/* ui-frames.js: frames on a picture. Mark the panels of a page, the parts of a picture or the
   areas of a scan, and put them right quickly (optional part of CoreForge; needs
   ui-components.js and ui-menus.js). Directions: docs/parts/frames.md

     var editor = UIComponents.frames(host, { image: '/page-1.png', frames: [{ polygon: [[0,0],[400,0],[400,300],[0,300]] }], onChange: save });
     editor.value();   // the frames, in pixels of the picture

   Nothing has to be selected first: what lies under the pointer is what a press takes hold of,
   and it lights up before it is pressed. Inside moves the frame, a side moves that side, a corner
   moves that point, the gap between two frames moves both sides of it. Ctrl and a drag copies. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.menu) { global.console.error('ui-frames.js needs ui-components.js and ui-menus.js of the same release before it'); return; }
  if (UI.frames) return;
  const doc = global.document;
  const { node, t, keep } = UI;
  const MAC = /Mac|iPhone|iPad/.test(global.navigator.platform || '');
  const SVG = 'http://www.w3.org/2000/svg';

  /*@include shapes*/
  /* ---- The editor --------------------------------------------------------------- */

  const editors = new WeakMap();
  const STEPS = 100;                 // how far undo goes back
  const TWICE = 350, HOLD = 450;     // ms: two presses are one double, a finger that rests
  const make = (tag, attrs) => { const n = doc.createElementNS(SVG, tag); put(n, attrs || {}); return n; };
  const put = (n, attrs) => Object.keys(attrs).forEach((k) => { if (attrs[k] === null) n.removeAttribute(k); else if (n.getAttribute(k) !== String(attrs[k])) n.setAttribute(k, attrs[k]); });
  const text = (q) => q.map((p) => p[0] + ',' + p[1]).join(' ');

  function frames(host, options = {}) {
    if (editors.has(host)) return editors.get(host);
    const o = Object.assign({ min: 12, corners: 60, snap: 6, clickCorner: false, tools: ['square', 'draw', 'lasso', 'cut', 'merge', 'copy', 'even', 'remove', 'undo', 'zoom', 'options'], suggestions: [], remember: 'ui-frames', hide: [] }, options);
    // The app's choice first, then what this person chose here before.
    const store = o.remember && keep(o.remember), on = Object.assign({}, FEATURES, options.features);
    Object.entries((store && store.get()) || {}).forEach(([k, v]) => { if (k in FEATURES && !o.hide.includes(k)) on[k] = !!v; });
    let size = o.size ? o.size.slice() : null, list = [], uid = 0, ready = false;
    let picked = new Set(), active = null;                  // ids, and { id, kind: 'side' | 'corner', k }
    let tool = null, open = [], zoom = 1, hot = null, g = null, last = null, guides = [], hintTimer = 0, holdTimer = 0, dead = false;
    let past = [], next = [], nudge = { at: 0, what: '' }, pairsOf = null, space = null, press = null, through = null;

    const img = node('img', { class: 'ui-frames__image', alt: o.alt || '', draggable: 'false' });
    const svg = make('svg', { class: 'ui-frames__shapes', preserveAspectRatio: 'none', role: 'group', tabindex: '-1' });
    const layer = { frames: make('g'), extra: make('g'), over: make('g', { 'aria-hidden': 'true' }) };
    svg.append(layer.frames, layer.extra, layer.over);
    const tip = node('div', { class: 'ui-frames__tip', 'aria-hidden': 'true', hidden: true });
    const glass = node('div', { class: 'ui-frames__glass', 'aria-hidden': 'true', hidden: true });
    const glassLines = make('svg'); glass.append(glassLines);
    const page = node('div', { class: 'ui-frames__page' }, img, svg);
    // Empty ground beside the picture: the pane takes the press and hands the focus to the drawing, where the keys are heard.
    const pane = node('div', { class: 'ui-frames__pane', tabindex: '-1', on: { focus: () => svg.focus({ preventScroll: true }) } }, page);
    const bar = node('div', { class: 'ui-toolbar ui-frames__bar', role: 'toolbar', 'data-ui-roving': true });
    const note = node('p', { class: 'ui-frames__note', role: 'status' });
    host.classList.add('ui-frames');
    host.append(...(o.tools && o.tools.length ? [bar] : []), pane, tip, glass, note);

    const W = () => size[0], H = () => size[1];
    // Pixels of the picture for one pixel on the screen.
    const unit = () => (size ? W() / Math.max(1, svg.getBoundingClientRect().width || W()) : 1);
    const at = (e, free) => {
      const r = svg.getBoundingClientRect(), p = [((e.clientX - r.left) * W()) / Math.max(1, r.width), ((e.clientY - r.top) * H()) / Math.max(1, r.height)];
      return free ? p : [clamp(p[0], 0, W()), clamp(p[1], 0, H())];
    };
    const find = (id) => list.find((f) => f.id === id);
    const place = (id) => list.findIndex((f) => f.id === id);
    const polys = () => list.map((f) => f.polygon);
    const widest = () => o.gap || Math.max(W(), H()) * 0.06;
    const pairs = () => pairsOf || (pairsOf = facing(polys(), widest()));
    // The usual gap, leaving out the gaps of some frames: one that is being dragged has to say nothing about it.
    const gutter = (but) => o.gutter || middle(pairs().filter((p) => !but || !(but.has(list[p.a].id) || but.has(list[p.b].id))).map((p) => p.gap).filter((v) => v > 0.5));
    // A shape people may keep: room on both sides, no crossing, not too many corners.
    const sound = (q) => { if (q.length < 3 || q.length > o.corners) return false; const b = bounds([q]); const w = b[2] - b[0], h = b[3] - b[1]; return w >= o.min && h >= o.min && area(q) >= Math.max(o.min * o.min, (o.min / 2) * Math.hypot(w, h)) && !tangled(q); };
    const say = (words) => { note.textContent = words || ''; if (o.onStatus) o.onStatus(words || ''); };

    /* what comes in and goes out */
    const OWN = ['polygon', 'over', 'bbox', 'reading_idx'];
    const take = (f) => {
      const data = {};
      Object.keys(f).forEach((k) => { if (!OWN.includes(k)) data[k] = f[k]; });
      // Outlines from elsewhere often close themselves with the first point once more, or stand still.
      let q = (f.polygon || []).map((p) => [+p[0], +p[1]]).filter((p, i, all) => !i || dist(p, all[i - 1]) >= 0.5);
      while (q.length > 1 && dist(q[0], q[q.length - 1]) < 0.5) q.pop();
      if (q.length < 3) q = box(...(f.bbox || [0, 0, 1, 1]));
      return { id: ++uid, polygon: q, over: (f.over || []).map((v) => v.map((p) => [+p[0], +p[1]])), had: 'over' in f, data };
    };
    // A finder may say 1605 on a picture of 1600.
    const fit = () => { list = list.map((f) => { const q = f.polygon.map((p) => [clamp(p[0], 0, W()), clamp(p[1], 0, H())]); return same(q, f.polygon) || !sound(q) ? f : Object.assign({}, f, { polygon: q }); }); pairsOf = null; };
    const value = () => list.map((f, i) => {
      const polygon = f.polygon.map((p) => [Math.round(p[0]), Math.round(p[1])]), over = f.over.map((v) => v.map((p) => [Math.round(p[0]), Math.round(p[1])]));
      return Object.assign({ key: null }, f.data, { polygon }, f.had || over.length ? { over } : {}, { bbox: bounds([polygon, ...over]), reading_idx: i + 1 });
    });

    /* undo: whole lists, since frames are small and never changed in place */
    const snapshot = () => ({ list: list.slice(), picked: [...picked] });
    const back = () => { const s = snapshot(); return () => { list = s.list; picked = new Set(s.picked); pairsOf = null; }; };
    function commit(change, kind, merge) {
      const was = snapshot();
      if (change() === false) return false;
      if (kind !== 'move') through = null;
      pairsOf = null;
      const kept = (f, w) => f === w || (f.id === w.id && f.data === w.data && f.over.length === w.over.length && same(f.polygon, w.polygon) && f.over.every((v, k) => same(v, w.over[k])));
      if (hot && hot.id && !(find(hot.id) && !(hot.k >= find(hot.id).polygon.length))) hot = null;
      if (list.length === was.list.length && list.every((f, i) => kept(f, was.list[i]))) { list = was.list; draw(); return false; }
      const now = Date.now();
      // A held arrow key is one step, not one for each repeat.
      if (!(merge && nudge.what === merge && now - nudge.at < 800)) { past.push(was); if (past.length > STEPS) past.shift(); }
      nudge = { at: now, what: merge || '' };
      next = [];
      picked = new Set([...picked].filter((id) => find(id)));
      if (active && (!find(active.id) || active.k >= find(active.id).polygon.length)) active = null;
      draw(); tell(kind);
      return true;
    }
    const tell = (kind) => { if (o.onChange) o.onChange(value(), { kind }); };
    const swap = (id, polygon, over) => { list = list.map((f) => (f.id === id ? Object.assign({}, f, { polygon }, over ? { over } : {}) : f)); };
    function step(from, to) {
      if (!from.length) return false;
      to.push(snapshot());
      const s = from.pop();
      list = s.list; picked = new Set(s.picked); active = null; hot = null; pairsOf = null; nudge.what = '';
      draw(); tell(from === past ? 'undo' : 'redo');
      return true;
    }

  /*@include under*/
  /*@include gestures*/
  /*@include tools*/
  /*@include keys*/
    /* ---- Zoom and pan: the pane scrolls, so a finger, a wheel and the bars all work ---- */

    function zoomTo(z, around) {
      const was = page.getBoundingClientRect(), v = pane.getBoundingClientRect();
      const c = around || { clientX: v.left + v.width / 2, clientY: v.top + v.height / 2 };
      const fx = (c.clientX - was.left) / Math.max(1, was.width), fy = (c.clientY - was.top) / Math.max(1, was.height);
      zoom = clamp(z, 1, 8);
      page.style.setProperty('--ui-frames-zoom', String(zoom));
      const now = page.getBoundingClientRect();
      pane.scrollLeft += now.left + fx * now.width - c.clientX;
      pane.scrollTop += now.top + fy * now.height - c.clientY;
      draw();
    }
    const wheel = (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); if (!g) zoomTo(zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.004)), e); };
    let pan = null, pinch = null;
    const panStart = (e) => { e.preventDefault(); if (space) space.used = true; pan = { id: e.pointerId, x: e.clientX, y: e.clientY, l: pane.scrollLeft, t: pane.scrollTop }; try { svg.setPointerCapture(e.pointerId); } catch (err) { /* made up */ } svg.style.cursor = 'grabbing'; };
    const panMove = (e) => { if (e.pointerId !== pan.id) return; pane.scrollLeft = pan.l - (e.clientX - pan.x); pane.scrollTop = pan.t - (e.clientY - pan.y); };
    const panEnd = (e) => { if (e.pointerId !== pan.id) return; pan = null; svg.style.cursor = cursor(hot); };
    const spread = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    // A touch on the frame in hand is ours; every other finger scrolls as usual.
    const touchStart = (e) => {
      if (!size) return;
      if (g && g.pen) { e.preventDefault(); return; }
      if (e.touches.length === 2) { press = null; cancel(); pinch = { d: spread(e), z: zoom }; e.preventDefault(); return; }
      if (e.touches.length === 1 && (tool || under(at(e.touches[0]), true).id && picked.has(under(at(e.touches[0]), true).id))) e.preventDefault();
    };
    const touchMove = (e) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      zoomTo(pinch.z * spread(e) / Math.max(1, pinch.d), { clientX: (e.touches[0].clientX + e.touches[1].clientX) / 2, clientY: (e.touches[0].clientY + e.touches[1].clientY) / 2 });
    };
    const touchEnd = (e) => { if (e.touches.length < 2) pinch = null; };

  /*@include draw*/
    /* ---- Start ---- */

    const heard = [[svg, 'pointerdown', down], [svg, 'pointermove', move], [svg, 'pointerup', up], [svg, 'pointercancel', up], [svg, 'pointerleave', leave], [svg, 'contextmenu', context], [svg, 'touchstart', touchStart, { passive: false }], [svg, 'touchmove', touchMove, { passive: false }],
      [svg, 'touchend', touchEnd], [svg, 'touchcancel', touchEnd], [pane, 'wheel', wheel, { passive: false }], [host, 'keydown', onKey], [global, 'keyup', onKeyUp], [global, 'blur', onBlur]];
    heard.forEach(([n, type, fn, opt]) => n.addEventListener(type, fn, opt));
    const sizes = global.ResizeObserver && new global.ResizeObserver(() => { if (!g) draw(); });
    if (sizes) sizes.observe(pane);
    function start() {
      if (dead) return;
      if (!size) size = img.naturalWidth ? [img.naturalWidth, img.naturalHeight] : (() => { const b = list.length ? bounds(polys()) : [0, 0, 1000, 1000]; return [Math.ceil(b[2]), Math.ceil(b[3])]; })();
      page.style.setProperty('--ui-frames-ratio', String(W() / H()));
      fit(); ready = true; draw(); speak();
      if (o.onReady) o.onReady(me);
    }
    const load = (items) => { cancel(); list = (items || []).map(take); picked = new Set(); active = null; hot = null; past = []; next = []; pairsOf = null; if (ready) { fit(); draw(); } };

    const me = {
      node: host, value, load,
      get size() { return size && size.slice(); }, get busy() { return !!g; }, get tool() { return tool; }, get zoom() { return zoom; },
      get selected() { return [...picked].map(place).sort((a, b) => a - b); },
      select(which) { picked = new Set([].concat(which === null || which === undefined ? [] : which).map((i) => list[i] && list[i].id).filter(Boolean)); active = null; draw(); chosen(); },
      setTool: (name) => { if (tool !== (name || null)) setTool(name || null); }, add, square, remove, merge, even, straighten, duplicate,
      // Only what is cut from now on follows it: the order, the undo and the selection stay.
      get reading() { return o.reading || 'ltr'; }, set reading(way) { o.reading = way; },
      get features() { return Object.assign({}, on); }, setFeature: feature,
      split: (a, b) => slice(a, b), halve: (way) => halve(way === 'down' || way === 1 ? 1 : 0),
      move(from, to) { return commit(() => { const f = list[from]; if (!f) return false; list = list.filter((x) => x !== f); list.splice(clamp(to, 0, list.length), 0, f); return true; }, 'order'); },
      /* The app's own fields of one frame; undefined takes one away. A step like any other, so Undo knows it. */
      data(i, more) { return commit(() => { const f = list[i]; if (!f) return false; const d = Object.assign({}, f.data); Object.keys(more || {}).forEach((k) => { if (OWN.includes(k) || k === '__proto__') return; if (more[k] === undefined) delete d[k]; else d[k] = more[k]; }); if (JSON.stringify(d) === JSON.stringify(f.data)) return false; list = list.map((x) => (x === f ? Object.assign({}, f, { data: d }) : x)); }, 'data'); },
      order: (way) => commit(() => { const o2 = readingOrder(polys(), way || 'ltr'); list = o2.map((i) => list[i]); }, 'order'),
      suggest(boxes) { o.suggestions = boxes || []; draw(); },
      undo: () => step(past, next), redo: () => step(next, past), zoomTo, key,
      // The picture inside one frame, clear outside its outline. The picture has to come from this site.
      async crop(i, type = 'image/png', quality) {
        const f = list[i], b = bounds([f.polygon, ...f.over]), c = doc.createElement('canvas'), x = c.getContext('2d');
        c.width = b[2] - b[0]; c.height = b[3] - b[1];
        x.translate(-b[0], -b[1]); x.beginPath();
        [forward(f.polygon), ...f.over.map(forward)].forEach((q) => { q.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); });
        x.clip(); x.drawImage(img, 0, 0, W(), H());
        return new Promise((ok, no) => c.toBlob((blob) => (blob ? ok(blob) : no(new Error('no picture'))), type, quality));
      },
      destroy() {
        cancel(); dead = true; global.clearTimeout(hintTimer); heard.forEach(([n, type, fn, opt]) => n.removeEventListener(type, fn, opt)); if (sizes) sizes.disconnect();
        doc.removeEventListener('ui-strings', speak); [bar, pane, tip, glass, note].forEach((n) => n.remove()); host.classList.remove('ui-frames'); editors.delete(host);
      }
    };
    editors.set(host, me);
    load(o.frames);
    if (o.image && UI.safeUrl(o.image)) {
      img.addEventListener('load', () => { if (!ready) start(); }); img.addEventListener('error', () => { say(t('framesNoImage', host)); if (!ready) start(); });
      img.src = o.image;
      if (size) start();
    } else start();
    return me;
  }

  frames.sums = { dist, onSide, inside, area, bounds, tangled, tidy, moveSide, normal, facing, gapSides, union, join, cut, simplify, readingOrder };
  UI.frames = frames;
  UI.part('frames', /*@version*/'', true);
})(window);
