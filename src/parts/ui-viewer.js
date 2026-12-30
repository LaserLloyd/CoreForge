/* ui-viewer.js: the full-screen viewer for pictures, video, sound, PDF and other files (optional part of ThemeForge; needs ui-components.js,
   ui-layers.js and ui-viewer.css). Directions: docs/parts/viewer.md

     <a href="full.jpg" data-ui-view="album"><img src="small.jpg" alt="Harbour"></a>
     UIComponents.viewer({ items: [{ src: 'full.jpg', alt: 'Harbour' }], index: 0 });

   Keys: left and right move (mirrored right to left; alone, a video or sound goes 5 seconds), + - 0 zoom,
   Space plays, M mutes, F fills the screen, I opens the options, Escape goes back a step. Fingers: sideways moves, two zoom, up brings the options, down closes. Wheel
   and trackpad zoom about the pointer. The ends stop: the last picture never turns into the first. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.back) { global.console.error('ui-viewer.js needs ui-components.js and ui-layers.js before it'); return; }
  if (UI.viewer) return;
  const doc = global.document;
  const KEY = 'ui-viewer-details';   // whether the options stay open beside the picture (wide windows)
  const GAP = 24;           // px between two pictures while one slides in
  const ANIM_MS = 240;

  /*@include sums*/
  /*@include helpers*/
  /* ---- The viewer -----------------------------------------------------------
     items     [{ src, type, mime, thumb, poster, href, name, size, note, alt, render, text, textLabel, details, data }] or addresses;
               type: image, video, audio, pdf, page (somebody's page, apart from yours), view (render gives a node) or file
     index     the one to show first
     actions   [{ id, label, icon, danger, keep }]: the app's own buttons in the options
     onAction  (id, data, item), called after the viewer has closed; with `keep` while it stays
               open, and a promise it returns holds that button busy
     unmute    the words of the button on a video the browser will not start; false: no button by itself
     origin    (item, place) => the element on the page it grows out of, and back into when the person closes it
               (needs the part pages; without it, or with less motion, it opens as ever)
     onShow    (place, item), each time another one is on screen
     onClose   (place, item), once it has closed
     Returns the dialog, or null when there is nothing to show. Its on('blocked', ({ blocked }) => ...)
     says when that button comes and goes, as the stage does. */
  function viewer({ items, index = 0, actions = [], onAction = null, unmute = true, origin = null, onShow = null, onClose = null } = {}) {
    const given = (Array.isArray(items) ? items : [items]).map(cleanItem);
    const first = given[clampIndex(index, given.length)];
    const list = given.filter(Boolean);
    if (!list.length) return null;
    const nav = createGallery(list, Math.max(0, list.indexOf(first)));
    const from = doc.activeElement;
    const t = (k, vars) => UI.t(k, from, vars);
    let multi = nav.size > 1;
    const kind = () => nav.current().type;
    const plays = (type) => type === 'video' || type === 'audio';
    const fills = (type) => type === 'pdf' || type === 'page' || type === 'view';
    // The browser shows a PDF in a frame of its own. A phone shows its first page or nothing: there it is a file to open.
    const pdfHere = () => global.navigator.pdfViewerEnabled !== false && !media('(hover: none)');
    const failed = new Set();     // indexes whose original did not load
    const isPic = () => kind() === 'image' && !failed.has(nav.index);
    const canZoom = () => !!current;                 // a picture or a video
    const rtl = global.getComputedStyle(doc.documentElement).direction === 'rtl';
    // The app's own buttons: one list for all, or a function that gives the list for one picture.
    const appActions = () => { let l = actions; if (typeof l === 'function') { try { const it = nav.current(); l = l(it.data, it); } catch (e) { global.console.error(e); l = []; } } return (Array.isArray(l) ? l : []).filter((a) => a && a.id && a.label); };

    // ---- the parts -----------------------------------------------------------------
    const chromeCls = 'ui-viewer-chrome';
    const iconBtn = (cls, label, icon, extra = {}) => el('button', {
      class: `${cls} ${chromeCls}`, type: 'button', 'aria-label': label, title: label, ...extra }, [icon]);
    const closeBtn = iconBtn('ui-viewer-close', t('close'), UI.icon('x'));
    const prevBtn = iconBtn('ui-viewer-nav ui-viewer-prev', t('viewerPrevious'), UI.icon('chevron-left'));
    const nextBtn = iconBtn('ui-viewer-nav ui-viewer-next', t('viewerNext'), UI.icon('chevron-right'));
    const counter = el('div', { class: `ui-viewer-counter ${chromeCls}`, 'aria-hidden': 'true' });
    const note = el('div', { class: 'ui-viewer-note', role: 'status', hidden: '' });

    const tool = (cls, label, kids, extra = {}) => el('button', {
      class: `ui-viewer-tool ${cls}`, type: 'button', 'aria-label': label, title: label, ...extra }, kids);
    const zoomOut = tool('ui-viewer-zoom-out', t('viewerZoomOut'), [minus()]);
    const zoomFit = tool('ui-viewer-zoom-label', t('viewerZoomFit'), [], { dir: 'ltr' });
    const zoomIn = tool('ui-viewer-zoom-in', t('viewerZoomIn'), [UI.icon('plus')]);
    const zoomGroup = el('div', { class: 'ui-viewer-group ui-viewer-zoom' }, [zoomOut, zoomFit, zoomIn]);
    const panelId = `ui-viewer-sheet-${Math.random().toString(36).slice(2, 8)}`;
    const optionsBtn = tool('ui-viewer-options-toggle', t('viewerOptions'),
      [UI.icon('ellipsis'), el('span', { class: 'ui-viewer-tool-text', text: t('viewerOptions') })],
      { 'aria-expanded': 'false', 'aria-controls': panelId });
    const dl = el('a', { class: 'ui-viewer-tool ui-viewer-download', 'aria-label': t('viewerDownload'), title: t('viewerDownload') },
      [UI.icon('download'), el('span', { class: 'ui-viewer-tool-text', text: t('viewerDownload') })]);
    const bar = el('div', { class: `ui-viewer-bar ${chromeCls}`, role: 'toolbar', 'aria-label': t('viewerToolbar') },
      [zoomGroup, optionsBtn, dl]);
    /* With the part compare: press it at one, go to another of the same kind, press it again. */
    let marked = null;
    const pairBtn = UI.compare && list.length > 1 ? tool('ui-viewer-compare', t('compareLabel'), [UI.icon('columns')]) : null;
    if (pairBtn) {
      dl.before(pairBtn);
      pairBtn.addEventListener('click', () => {
        const it = nav.current(), other = marked;
        if (!other || !UI.compare.fits(other, it)) { marked = it; say(t('compareOther')); } else marked = null;       // at the same one: never mind
        drawPair();
        if (!other || other === it || !UI.compare.fits(other, it)) return;
        if (player) player.pause();
        UI.compare.open({ items: [other, it] });
      });
    }
    function drawPair() {
      if (!pairBtn) return;
      const it = nav.current(), ready = marked && marked !== it && UI.compare.fits(marked, it), words = ready ? t('compareWith', { name: nameOf(marked) }) : t('compareLabel');
      pairBtn.hidden = !UI.compare.fits(it, it);
      pairBtn.setAttribute('aria-label', words); pairBtn.title = words;
      pairBtn.setAttribute('aria-pressed', String(marked === it)); pairBtn.classList.toggle('ui-viewer-ready', !!ready);
    }

    const slidePrev = el('div', { class: 'ui-viewer-slide ui-viewer-slide-prev', 'aria-hidden': 'true' });
    const slideCur = el('div', { class: 'ui-viewer-slide ui-viewer-slide-cur' });
    const slideNext = el('div', { class: 'ui-viewer-slide ui-viewer-slide-next', 'aria-hidden': 'true' });
    const track = el('div', { class: 'ui-viewer-track' }, [slidePrev, slideCur, slideNext]);
    const stage = el('div', { class: 'ui-viewer-stage' }, [track, closeBtn, prevBtn, nextBtn, counter, bar]);

    const sheetTitle = el('h2', { class: 'ui-viewer-sheet-title', text: t('viewerOptions') });
    const sheetClose = el('button', { class: 'ui-viewer-tool ui-viewer-sheet-close', type: 'button',
      'aria-label': t('viewerHideOptions'), title: t('viewerHideOptions') }, [UI.icon('x')]);
    const sheetHead = el('div', { class: 'ui-viewer-sheet-head' }, [el('span', { class: 'ui-viewer-handle', 'aria-hidden': 'true' }), sheetTitle, sheetClose]);
    const sheetBody = el('div', { class: 'ui-viewer-sheet-body' });
    const sheet = el('section', { class: 'ui-viewer-sheet', id: panelId, 'aria-label': t('viewerOptions'), hidden: '' }, [sheetHead, sheetBody]);

    const lb = el('dialog', { class: `ui-viewer${rtl ? ' ui-viewer-rtl' : ''}`, 'aria-label': t('viewerDialog'), tabindex: '-1' }, [stage, sheet, note]);

    for (const n of [bar, closeBtn, prevBtn, nextBtn, counter, sheet]) {
      // A mouse press must not focus a control: Chrome makes a mouse-focused button
      // :focus-visible on the next key press, which pins the faded controls on screen.
      n.addEventListener('mousedown', (e) => { if (e.target.closest('button, a')) e.preventDefault(); });
    }

    // ---- open / close --------------------------------------------------------------
    const cleanups = [];
    const listen = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); cleanups.push(() => target.removeEventListener(type, fn, opts)); };
    const returnFocus = doc.activeElement;
    const chrome = createChrome({ delay: 700, hold: () => held, onChange: (on) => lb.classList.toggle('ui-viewer-awake', on) });
    const settle = () => { if (held || media('(hover: none)')) chrome.pin(); else chrome.open(); };
    let popViewer = null;
    let popSheet = null;
    let closed = false;
    const busy = new WeakMap();    // item -> ids of kept actions still at work
    let current = null;            // the picture or video on screen, which zooms
    let under = null;              // its small picture, until it is there itself
    let growing = null;            // a promise, while it grows out of the page
    let player = null;             // the video or sound on screen
    let held = false;              // the controls stay: a document, a sound and a file have nothing to watch undisturbed
    let prompt = null, onTap = null, turn = 0;    // a video held back: the button; what a tap runs
    const hearers = [];            // of on('blocked')

    const close = ({ fromHistory = false } = {}) => {
      if (closed) return;
      closed = true;
      hush();
      unprompt();
      waiting(false);
      if (doc.fullscreenElement === stage) doc.exitFullscreen().catch(() => {});
      chrome.dispose();
      cleanups.forEach((f) => f());
      if (lb.open) lb.close();
      lb.remove();
      const ps = popSheet; popSheet = null;
      const pv = popViewer; popViewer = null;
      if (ps) ps();
      if (pv && !fromHistory) pv();
      if (returnFocus && returnFocus.isConnected && typeof returnFocus.focus === 'function') {
        try { returnFocus.focus(); } catch { /* best effort */ }
      }
      if (onClose) onClose(given.indexOf(nav.current()), nav.current());
    };
  /*@include shape*/
  /*@include pictures*/
  /*@include playing*/
    // ---- moving: the track slides, then the list steps ---------------------------------
    let animating = false;
    const setTrack = (px, animate) => {
      track.classList.toggle('ui-viewer-anim', !!animate && !UI.reducedMotion());
      track.style.transform = px ? `translateX(${px}px)` : '';
    };
    const stepBy = (dir, { flash = false } = {}) => {
      if (animating || !nav.canStep(dir)) { if (!animating) setTrack(0, true); return false; }
      warm(dir);
      const finish = () => { animating = false; setTrack(0, false); nav.step(dir); show(); if (flash) chrome.flash(); };
      if (UI.reducedMotion() || !track.isConnected) { finish(); return true; }
      animating = true;
      const w = stage.clientWidth || global.innerWidth;
      // Next lies after the picture in reading order: to the right (left in RTL), so the
      // track moves the other way.
      setTrack((rtl ? 1 : -1) * dir * (w + GAP), true);
      let done = false;
      const end = () => { if (done) return; done = true; track.removeEventListener('transitionend', end); finish(); };
      track.addEventListener('transitionend', end);
      global.setTimeout(end, ANIM_MS + 80);
      return true;
    };
    prevBtn.addEventListener('click', () => stepBy(-1));
    nextBtn.addEventListener('click', () => stepBy(1));

  /*@include sheet*/
    // ---- keyboard: ← → (mirrored in RTL), + - 0, I; Esc in the capture phase -----------------
    const mine = (e) => !e.defaultPrevented && (e.target === doc.body || lb.contains(e.target));
    listen(global, 'keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !mine(e)) return;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;
      if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomTo(view.s * ZOOM_STEP); return; }
      if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomTo(view.s / ZOOM_STEP); return; }
      if (e.key === '0') { e.preventDefault(); setView({ s: 1, tx: 0, ty: 0 }); return; }
      if (e.key === 'i' || e.key === 'I') { e.preventDefault(); setSheet(!sheetOpen); return; }
      if (player) {
        const own = e.target && e.target.closest && e.target.closest('button, a');       // Space on a button presses it
        if ((e.key === ' ' && !own) || e.key === 'k' || e.key === 'K') { e.preventDefault(); toggle(); return; }
        if (e.key === 'm' || e.key === 'M') { e.preventDefault(); player.muted = !player.muted; return; }
        if ((e.key === 'f' || e.key === 'F') && current) { e.preventDefault(); fullscreen(); return; }
      }
      const dir = keyDirection(e.key, { rtl });
      if (!dir) return;
      if (!multi) { if (player) { e.preventDefault(); skip(e.key === 'ArrowRight' ? 5 : -5); if (current) chrome.flash(); } return; }
      e.preventDefault();
      stepBy(dir, { flash: true });
    });
    // Escape, and a phone's Back where the browser asks the dialog first: the sheet, then the viewer.
    const stepOut = (e) => { e.preventDefault(); e.stopPropagation(); if (sheetOpen) setSheet(false); else leave(); };
    listen(global, 'keydown', (e) => { if (e.key === 'Escape' && mine(e)) stepOut(e); }, true);
    lb.addEventListener('cancel', (e) => { if (e.target === lb) stepOut(e); });
    lb.addEventListener('close', (e) => { if (e.target === lb) close(); });

  /*@include hands*/
    // ---- the controls: over the picture, a touch tap, keyboard focus ---------------------------
    // "On a control" is worked out from where the controls ARE: a faded control takes no pointer
    // events, so a slow move from the picture to an arrow would otherwise reach it hidden.
    const nearControl = (x, y) => [...lb.querySelectorAll(`.${chromeCls}`)]
      .filter((n) => !n.hidden && n.offsetParent !== null).map((n) => n.getBoundingClientRect())
      .some((r) => r.width > 0 && x >= r.left - 12 && x <= r.right + 12 && y >= r.top - 12 && y <= r.bottom + 12);
    lb.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') chrome.leave(); });
    lb.addEventListener('focusin', (e) => {
      if (e.target.closest && e.target.closest(`.${chromeCls}`) && e.target.matches && e.target.matches(':focus-visible')) chrome.focusIn();
    });
    lb.addEventListener('focusout', (e) => { if (e.target.closest && e.target.closest(`.${chromeCls}`)) chrome.focusOut(); });
    listen(global, 'resize', () => { setTrack(0, false); fitUnder(); setView(view); });

    // ---- go ---------------------------------------------------------------------------------
    const open = () => {
      if (closed) return;            // dismissed before the page had its picture of itself
      doc.body.append(lb);
      lb.showModal();
      cleanups.push(UI.layers.push({ node: lb, close: () => close() }));
      popViewer = UI.back(() => { popViewer = null; leave({ fromHistory: true }); });
      show();
      let wantSheet = false;
      try { wantSheet = !narrow() && global.localStorage.getItem(KEY) === '1'; } catch { /* a nicety */ }
      if (wantSheet) setSheet(true, { remember: false, focus: false });
      // The dialog itself takes the focus, not ✕: a focused control would pin the controls open.
      rest(true);
      // The controls show on open. A touch screen has no hover to bring them back, so there they
      // stay until a tap on the picture hides them; with a mouse they fade after a moment.
      settle();
    };
    const start = UI.transition && source();
    if (start) {
      lb.classList.add('ui-viewer-came', 'ui-viewer-grows');
      growing = UI.transition(open, { type: 'fade', shared: { picture: [start, onScreen] } }).finished.then(() => { growing = null; lb.classList.remove('ui-viewer-grows'); });
    } else open();
    /* More at the end, for a list that goes on: the arrows lead there at once. */
    lb.add = (more) => {
      const next = [].concat(more).map(cleanItem);
      given.push(...next); list.push(...next.filter(Boolean));
      nav.items.push(...next.filter(Boolean));
      multi = nav.size > 1;
      if (closed || !lb.open) return;
      renderPosition();
      if (nav.index + 1 < nav.size && !slideNext.firstChild) slideNext.replaceChildren(neighbourFor(nav.index + 1));
    };
    /* News for one item while the viewer is open, such as a status that came late: update(place or src, { details, ... }). */
    lb.update = (which, more) => {
      const it = typeof which === 'number' ? given[which] : list.find((x) => x.src === which || x.src === safeUrl(which));
      if (!it || !more) return false;
      // Through the same cleaning as at the start. The address and the kind of an item stay what they were.
      const was = Object.assign({}, it, { details: it.details.map(([label, value]) => ({ label, value })) });
      Object.assign(it, cleanItem(Object.assign(was, more, { src: it.src, type: it.type })));
      // The video on screen takes a new loop as it plays: the element is not made again.
      // One that has run to its end stands still; told to repeat, it begins again. (Before loop is set: with it on no video has ended, and WebKit waits a second.)
      if (nav.current() === it && current && current.tagName === 'VIDEO') {
        if ('loop' in more && it.loop && !current.loop && current.ended) { const p = current.play(); if (p) p.catch(() => {}); }
        current.loop = it.loop;
      }
      if (nav.current() === it) { aim(it); renderSheet(); if ('note' in more && held) show(); }
      return true;
    };
    lb.blocked = blocked;
    lb.dismiss = () => close();       // at once: close() of a dialog tells the viewer only afterwards
    lb.on = (type, fn) => { if (type !== 'blocked') return () => {}; hearers.push(fn); return () => { const i = hearers.indexOf(fn); if (i >= 0) hearers.splice(i, 1); }; };
    return lb;
  }

  /* ---- Links that open it: a plain link when there is no script ------------- */

  doc.addEventListener('click', (e) => {
    const link = e.target.closest ? e.target.closest('a[data-ui-view]') : null;
    if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const album = link.getAttribute('data-ui-view');
    const links = album ? [...doc.querySelectorAll('a[data-ui-view]')].filter((a) => a.getAttribute('data-ui-view') === album) : [link];
    const items = links.map((a) => {
      const img = a.querySelector('img');
      return { src: a.href, mime: a.type, thumb: img ? img.currentSrc || img.src : '', width: a.getAttribute('data-width'), height: a.getAttribute('data-height'), alt: img ? img.alt : a.textContent.trim(), name: a.getAttribute('download') || '', text: a.getAttribute('data-ui-text') || '', data: a };
    });
    if (viewer({ items, index: links.indexOf(link), origin: (item) => item.data.querySelector('img') })) e.preventDefault();
  });

  viewer.sums = { createGallery, keyDirection, overMedia, createChrome, dragAxis, rubberBand, settleSwipe, settleVertical, isDoubleTap, zoomAt, clampPan, zoomLabel, pinchView, createWheelGesture, neighbourSource, typeOf, clock, fileNameFromUrl, typeLabel, safeUrl };
  UI.viewer = viewer;
  UI.part('viewer', /*@version*/'', true);
})(window);
