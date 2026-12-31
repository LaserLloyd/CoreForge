/* ui-regions.js: regions painted on a picture, and points and lines placed on it. A person paints which area of a picture
   belongs to a region with a brush and an eraser, and drags a point or the ends of a line to where they belong (optional part
   of CoreForge; needs ui-components.js, ui-layers.js, ui-viewer.js, ui-menus.js and ui-frames.js). Directions: docs/parts/regions.md

     var editor = UIComponents.regions(host, { image: '/cat.webp', regions: [{ key: 'tail', name: 'Tail' }], handles: [{ key: 'root', name: 'Root', at: [300, 420] }] });
     var all = await editor.value();   // { size, regions: [{ key, name, colour, mask }], handles: [{ key, name, kind, at }] }

   A region goes in and out as a small grey picture, white where it is; a handle as numbers, in pixels of the picture. Zoom and
   move are the viewer's, the look of the handles and the sums that find them the frame editor's. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.viewer || !UI.frames) { global.console.error('ui-regions.js needs ui-components.js, ui-layers.js, ui-viewer.js, ui-menus.js and ui-frames.js of the same release before it'); return; }
  if (UI.regions) return;
  const doc = global.document;
  const { node, t } = UI, { zoomAt, clampPan, pinchView, zoomLabel, isDoubleTap, createWheelGesture } = UI.viewer.sums, { dist, onSide } = UI.frames.sums;
  const MAC = /Mac|iPhone|iPad/.test(global.navigator.platform || '');
  const SVG = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => { const n = doc.createElementNS(SVG, tag); put(n, attrs || {}); return n; };
  const put = (n, attrs) => Object.keys(attrs).forEach((k) => { if (attrs[k] === null) n.removeAttribute(k); else if (n.getAttribute(k) !== String(attrs[k])) n.setAttribute(k, attrs[k]); });

  /*@include sums*/
  const editors = new WeakMap();
  const STEPS = 100, HEAVY = 64 << 20;      // how far undo goes back: this many steps, and no more bytes of painting than this
  const BRUSH = [2, 300];                   // the brush across, in pixels of the screen
  const MASK = [64, 2048];                  // the longer side of a region's picture, in dots
  const COLOURS = 8;                        // the chart colours of a theme
  const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

  function regions(host, options = {}) {
    if (editors.has(host)) return editors.get(host);
    const o = Object.assign({ brush: 40, soft: 0.3, mask: 512, tool: 'brush', region: 0 }, Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)));
    let size = null, mw = 0, mh = 0, list = [], marks = [], cur = 0, tool = o.tool, brush = within(Number(o.brush) || 40, BRUSH[0], BRUSH[1]), soft = within(Number(o.soft) || 0, 0, 1);
    let ready = false, dead = false, loads = 0, past = [], next = [], nudged = { at: 0, what: '' };

    const img = node('img', { class: 'ui-regions__image', alt: o.alt || '', draggable: 'false' });
    const sheets = node('div', { class: 'ui-regions__sheets', 'aria-hidden': 'true' });
    const svg = make('svg', { class: 'ui-frames__shapes ui-regions__handles', preserveAspectRatio: 'none' });
    const page = node('div', { class: 'ui-regions__page' }, img, sheets, svg);
    const ring = node('div', { class: 'ui-regions__ring', hidden: true, 'aria-hidden': 'true' });
    const wait = node('div', { class: 'ui-regions__wait' });
    const stage = node('div', { class: 'ui-regions__stage', dir: 'ltr', role: 'application', tabindex: 0, 'data-ui-state': 'busy' }, page, ring, wait);
    const bar = node('div', { class: 'ui-toolbar ui-regions__bar', role: 'toolbar', 'data-ui-roving': true });
    const chips = node('div', { class: 'ui-regions__list', role: 'group', 'data-ui-roving': true });
    const set = node('div', { class: 'ui-regions__set' });
    const root = node('div', { class: 'ui-regions', role: 'group' }, bar, set, stage);

    const W = () => size[0], H = () => size[1];
    // Pixels of the picture for one pixel on the screen, at the zoom of the moment.
    const unit = () => (size ? W() / Math.max(1, page.getBoundingClientRect().width || W()) : 1);
    const at = (e) => { const r = page.getBoundingClientRect(); return [((e.clientX - r.left) * W()) / Math.max(1, r.width), ((e.clientY - r.top) * H()) / Math.max(1, r.height)]; };
    const dotOf = (e) => { const p = at(e); return [(p[0] * mw) / W(), (p[1] * mh) / H()]; };
    const painting = () => ready && (tool === 'brush' || tool === 'eraser') && !!list[cur];
    const change = (kind, more) => { if (o.onChange) o.onChange(Object.assign({ kind }, more)); };

  /*@include masks*/
  /*@include handles*/
  /*@include hands*/
  /*@include tools*/
    /* ---- The picture and what is on it, in; all of it, out ---- */

    const pictured = new Promise((ok, no) => {
      const begin = () => {
        size = o.size ? o.size.slice(0, 2).map(Number) : img.naturalWidth ? [img.naturalWidth, img.naturalHeight] : [1000, 1000];
        const k = Math.min(1, within(Number(o.mask) || 512, MASK[0], MASK[1]) / Math.max(W(), H()));
        mw = Math.max(1, Math.round(W() * k)); mh = Math.max(1, Math.round(H() * k));
        page.style.setProperty('--ui-regions-ratio', String(W() / H()));
        ok();
      };
      if (!o.image || !UI.safeUrl(o.image)) { begin(); return; }
      img.addEventListener('load', begin, { once: true });
      img.addEventListener('error', () => no(new Error('the picture could not be loaded')), { once: true });
      img.src = o.image;
    });
    function broken(e) {
      if (dead) return;
      ready = false;
      stage.setAttribute('data-ui-state', 'broken');
      wait.replaceChildren(UI.icon('image-off', { size: 'lg' }), node('p', { role: 'alert', text: t('viewerLoadError', host) }));
      tell();
      throw e;
    }
    /* Regions and handles anew. Until every grey picture is read the editor waits; one that cannot be read stops it, so that nothing is painted
       over a region nobody saw. */
    function load(what = {}) {
      const mine = ++loads;
      drop(); ready = false;
      stage.setAttribute('data-ui-state', 'busy');
      wait.replaceChildren(node('span', { class: 'ui-spinner', role: 'status', 'aria-label': t('viewerLoading', host) }));
      me.ready = pictured.then(async () => {
        const took = await Promise.all((what.regions || []).map(async (r, n) => {
          const data = Object.assign({}, r); delete data.mask;
          return { data, name: String(r.name || r.key || n + 1), colour: within(Math.round(Number(r.colour)) || (n % COLOURS) + 1, 1, COLOURS), bytes: r.mask ? await grey(r.mask, mw, mh) : new Uint8Array(mw * mh) };
        }));
        if (mine !== loads || dead) return me;
        list = took; marks = (what.handles || []).map(markOf); cur = within(Math.round(Number(o.region)) || 0, 0, Math.max(0, list.length - 1));
        past = []; next = [];
        if (!list.length) tool = 'move';
        ready = true;
        stage.removeAttribute('data-ui-state'); wait.replaceChildren();
        lay(); build(); setView({ s: 1, tx: 0, ty: 0 });
        if (o.onReady) o.onReady(me);
        return me;
      }).catch((e) => { if (mine === loads) broken(e); return me; });
      return me.ready;
    }
    /* One region as its grey picture: a data: address, or a Blob with { as: 'blob' }; null where nothing is painted. */
    async function mask(i, ask = {}) {
      await me.ready;
      const r = list[i];
      if (!r || !r.bytes.some(Boolean)) return null;
      const blob = await png(r.bytes, mw, mh);
      return ask.as === 'blob' ? blob : addressOf(blob);
    }
    async function value(ask = {}) {
      await me.ready;
      const masks = await Promise.all(list.map((_r, i) => mask(i, ask)));
      return { size: size.slice(), regions: list.map((r, i) => Object.assign({}, r.data, { name: r.name, colour: r.colour, mask: masks[i] })), handles: marks.map(numbers) };
    }

    const me = {
      node: root, ready: null, value, mask, load,
      get size() { return size && size.slice(); }, get maskSize() { return mw ? [mw, mh] : null; },
      get handles() { return marks.map(numbers); },
      get tool() { return tool; }, set tool(name) { setTool(name); },
      get region() { return cur; }, set region(i) { choose(i); },
      get brush() { return brush; }, set brush(v) { setBrush(v); },
      get soft() { return soft; }, set soft(v) { soft = within(Number(v) || 0, 0, 1); tell(); },
      get zoom() { return view.s; }, zoomTo: (s) => zoomTo(s),
      get canUndo() { return past.length > 0; }, get canRedo() { return next.length > 0; },
      undo: () => step(past, next, 'undo'), redo: () => step(next, past, 'redo'),
      destroy() {
        drop(); dead = true; ready = false;
        heard.forEach(([n, type, fn, opt]) => n.removeEventListener(type, fn, opt)); eye.disconnect();
        root.remove(); editors.delete(host);
      }
    };
    editors.set(host, me);
    host.append(root);
    speak();
    load({ regions: o.regions, handles: o.handles }).catch((e) => global.console.error('UIComponents.regions:', e));
    return me;
  }

  regions.sums = { stamp, png, grey };
  UI.regions = regions;
  UI.part('regions', /*@version*/'', true);
})(window);
