/* ui-gallery.js: a grid of pictures, videos and other files that opens in the viewer (optional part of ThemeForge;
   needs ui-components.js, ui-layers.js, ui-viewer.js and ui-gallery.css). Directions: docs/parts/gallery.md, gallery.choose.md

     <div data-ui-gallery="rows"><a href="full.jpg"><img src="small.jpg" alt="Harbour" width="400" height="300"></a> …</div>
     UIComponents.gallery(host, { items: [{ src: 'full.jpg', thumb: 'small.jpg', width: 1920, height: 1080 }], layout: 'columns' });

   Every tile has a place worked out from the shapes of all of them; only those near the window are in the page. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.back || !UI.viewer) { global.console.error('ui-gallery.js needs ui-components.js, ui-layers.js and ui-viewer.js of the same release before it'); return; }
  if (UI.gallery) return;
  const doc = global.document;
  const { node, t } = UI, { typeOf, clock, fileNameFromUrl } = UI.viewer.sums;
  const galleries = new WeakMap();
  const PAGE = 60;                   // items asked of a source at once
  const LAYOUTS = ['square', 'rows', 'columns', 'strip'];

  /*@include places*/
  /*@include days*/

  /* gallery(host, options): `items` (a list, a promise, or a function that gives either), or `source` for page after page. */
  function gallery(host, options = {}) {
    if (galleries.has(host)) return galleries.get(host);
    const o = Object.assign({ gap: 8, shape: 1 }, options);
    const store = o.name ? UI.keep('ui-gallery:' + o.name) : null, saved = (store && store.get()) || {};
    const rtl = () => global.getComputedStyle(host).direction === 'rtl';
    let layout = saved.layout || o.layout || 'square', size = saved.size || o.size || (layout === 'strip' ? 120 : 180);
    let recs = [], groups = [], active = null, mode = o.source ? 'loading' : 'ready';
    const root = node('div', { class: 'ui-gallery', 'data-fit': o.fit, 'data-sort': !!o.sort });
    const canvas = node('div', { class: 'ui-gallery__canvas' }), view = node('div', { class: 'ui-gallery__view' }, canvas), tail = node('div', { class: 'ui-gallery__tail' });
    root.append(view, tail);

  /*@include tile*/
  /*@include paint*/
  /*@include loading*/
  /*@include choosing*/
  /*@include keys*/
  /*@include pinch*/
    const me = {
      node: root,
      get items() { return recs.map((r) => r.item); },
      // Other items: what is chosen and scrolled to stays, by id.
      set items(next) { load(next); },
      get total() { return far.total === undefined ? recs.length : far.total; },
      get layout() { return layout; },
      set layout(name) { layout = name; keep(); look(); },
      get size() { return size; },
      set size(px) { size = px; keep(); look(); },
      get selected() { return picked(); },
      set selected(ids) { whole = false; chosen.clear(); setChosen([].concat(ids || []).map(String), true); if (!chosen.size) choose(false); },
      get chosen() { return which(); },
      get selecting() { return choosing; },
      set selecting(on) { choose(on); },
      add(more, where = 'end') { const list = [].concat(more); load(where === 'start' ? list.concat(me.items) : me.items.concat(list)); },
      // One item by its id, with what is new about it; without an id all are drawn again.
      update(id, more) {
        const list = id === undefined ? recs : recs.filter((r) => r.id === String(id));
        list.forEach((r) => { if (more) renew(r, Object.assign({}, r.item, more)); else drop(r.id); });
        arrange();
      },
      remove(ids) { const gone = [].concat(ids).map(String); load(recs.filter((r) => !gone.includes(r.id)).map((r) => r.item)); },
      open(id) { const r = byId(id); if (r) open(r); },
      show(id, focus) { const r = byId(id); if (r) bring(r, focus); },
      itemAt(n) { const r = recAt(n); return r ? r.item : null; },
      tileOf(id) { const d = drawn.get(String(id)); return d ? d.el : null; },
      reload() { if (o.source) restart(); else if (typeof o.items === 'function') load(o.items); },
      loading() { mode = 'loading'; state(); },
      fail(why = {}) { mode = 'failed'; trouble = why instanceof Error ? { details: why } : why; state(); },
      destroy() { stops.forEach((f) => f()); if (far.call) far.call.abort(); choose(false); host.classList.remove('ui-gallery-host'); root.remove(); galleries.delete(host); if (given) host.append(...given); }
    };
    function keep() { if (store) store.set({ layout, size }); }

    // Links that are in the page already are the items, and a plain list of links without this script.
    const given = !o.items && !o.source ? [...host.childNodes] : null;
    if (given) { o.items = [...host.querySelectorAll('a[href]')].map(fromLink); host.replaceChildren(); }
    host.classList.add('ui-gallery-host');
    host.append(root);
    galleries.set(host, me);
    look();
    if (o.source) restart(); else load(o.items || []);
    return me;
  }

  /** <a href="full" type="video/mp4" data-date="…" data-caption="…"><img src="small" alt width height></a> */
  function fromLink(a) {
    const img = a.querySelector('img'), d = a.dataset;
    return { id: a.id || undefined, src: a.href, mime: a.type, thumb: img ? img.currentSrc || img.src : '', alt: img ? img.alt : a.textContent.trim(), name: a.getAttribute('download') || '',
      width: Number(d.width || (img && img.getAttribute('width'))) || 0, height: Number(d.height || (img && img.getAttribute('height'))) || 0,
      caption: d.caption, date: d.date, seconds: Number(d.seconds) || undefined };
  }

  UI.gallery = gallery;
  UI.gallery.of = (host) => galleries.get(host);
  UI.gallery.sums = { places, step, dayOf };
  UI.wire('[data-ui-gallery]', (el) => { if (!galleries.has(el)) gallery(el, { layout: LAYOUTS.includes(el.dataset.uiGallery) ? el.dataset.uiGallery : undefined, size: Number(el.dataset.size) || undefined, group: el.dataset.group || false, captions: el.dataset.captions || false }); });
  UI.part('gallery', /*@version*/'', true);
})(window);
