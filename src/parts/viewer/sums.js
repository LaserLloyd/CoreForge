  /* ---- Sums (no page needed, so they are tested on their own) -------------- */

  /** Keep an index inside a list; 0 for an empty one. */
  function clampIndex(i, length) {
    const n = Math.trunc(Number(i));
    if (!Number.isFinite(n) || length <= 0) return 0;
    return Math.min(length - 1, Math.max(0, n));
  }

  /**
   * A cursor over a list of items. `step(+1)` is newer, `step(-1)` older; at an
   * end it returns false and does not move. `label()` is the "n / total" counter.
   */
  function createGallery(items, index = 0) {
    const list = Array.isArray(items) ? items.slice() : [];
    let at = clampIndex(index, list.length);
    return {
      get items() { return list; },
      get index() { return at; },
      get size() { return list.length; },
      current() { return list[at]; },
      canStep(dir) { return dir > 0 ? at < list.length - 1 : at > 0; },
      step(dir) {
        const next = at + (dir > 0 ? 1 : -1);
        if (next < 0 || next >= list.length) return false;
        at = next;
        return true;
      },
      go(i) { at = clampIndex(i, list.length); return at; },
      label() { return list.length > 1 ? `${at + 1} / ${list.length}` : ''; },
    };
  }

  /** The key -> direction map: ArrowRight = next (+1), ArrowLeft = previous (-1). In a
   *  right-to-left page the list runs right to left, so the arrows swap: ArrowLeft is next. */
  function keyDirection(key, { rtl = false } = {}) {
    const d = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0;
    return rtl ? -d : d;
  }

  /**
   * Is the pointer over the picture? The controls show only then (or while it is on one of
   * them), and hide a moment after it leaves. `rect` is the media element's bounding rect.
   */
  function overMedia(clientX, clientY, rect) {
    if (!rect || !(rect.width > 0) || !(rect.height > 0)) return false;
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }

  /**
   * The visibility of the viewer chrome (close, download, caption, counter,
   * arrows). One boolean out, `onChange(visible)`, and three ways in:
   *
   *   pointer(inZone, onControl)  a mouse/pen moved: stay up while it is over the
   *                               picture or on a control, else fade after
   *                               `delay` ms
   *   tap()                       a touch tap on the picture: toggle, and STAY
   *                               (no hover on a phone, so no timer either)
   *   focusIn()/focusOut()        keyboard focus on a control keeps it up
   *
   * `flash()` shows it briefly (a keyboard step), then lets it fade like a
   * pointer that left. `open()` shows it for OPEN_SHOW_MS when the viewer opens, so
   * Close and the toolbar are visible before anyone moves the mouse or taps.
   * Timers are injectable for the tests.
   */
  const OPEN_SHOW_MS = 2000;

  function createChrome({ onChange, delay = 1500, hold = () => false, setTimer = (fn, ms) => global.setTimeout(fn, ms), clearTimer = (id) => global.clearTimeout(id) } = {}) {
    let visible = false;
    let sticky = false;
    let focused = false;
    let timer = null;

    const emit = (v) => { if (!v && hold()) return; if (v !== visible) { visible = v; if (onChange) onChange(v); } };
    const cancel = () => { if (timer !== null) { clearTimer(timer); timer = null; } };
    const fadeLater = () => {
      cancel();
      if (!visible || sticky || focused) return;
      timer = setTimer(() => { timer = null; if (!sticky && !focused) emit(false); }, delay);
    };

    return {
      get visible() { return visible; },
      get sticky() { return sticky; },
      flash() { sticky = false; emit(true); fadeLater(); },
      open(ms = OPEN_SHOW_MS) {
        sticky = false; cancel(); emit(true);
        timer = setTimer(() => { timer = null; if (!sticky && !focused) emit(false); }, ms);
      },
      pointer(inZone, onControl = false) {
        if (inZone || onControl) { sticky = false; cancel(); emit(true); } else fadeLater();
      },
      leave() { fadeLater(); },
      /** Show and stay until a tap hides it: a touch screen has no hover to bring it back. */
      pin() { cancel(); sticky = true; emit(true); },
      tap() {
        cancel();
        if (visible) { sticky = false; emit(false); } else { sticky = true; emit(true); }
      },
      focusIn() { focused = true; cancel(); emit(true); },
      focusOut() { focused = false; fadeLater(); },
      dispose() { cancel(); },
    };
  }

  /** 'x' | 'y' once the finger has moved `slop` px, null before. A zoomed picture always pans. */
  function dragAxis(dx, dy, { zoomed = false, slop = 10 } = {}) {
    if (zoomed) return 'pan';
    if (Math.hypot(dx, dy) < slop) return null;
    return Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
  }

  /** Past an end there is nothing to reveal: the picture moves a third as far, and never more
   *  than `max` px, so the edge is felt rather than hidden. */
  function rubberBand(dx, max = 80) {
    const d = dx / 3;
    return Math.max(-max, Math.min(max, d));
  }

  /**
   * A sideways drag let go: +1 next, -1 previous, 0 spring back. `vx` is px/ms (signed),
   * `width` the stage width. A step past an end is never taken.
   */
  function settleSwipe({ dx, vx = 0, width = 400, canPrev = true, canNext = true, rtl = false }) {
    const far = Math.abs(dx) > Math.max(40, width * 0.25);
    const flick = Math.abs(vx) > 0.45 && Math.abs(dx) > 24 && Math.sign(vx) === Math.sign(dx);
    if (!far && !flick) return 0;
    let dir = dx < 0 ? 1 : -1;
    if (rtl) dir = -dir;
    if (dir > 0 && !canNext) return 0;
    if (dir < 0 && !canPrev) return 0;
    return dir;
  }

  /** A vertical drag let go: 'sheet' (finger went up), 'close-sheet', 'close' or ''. */
  function settleVertical({ dy, vy = 0, sheetOpen = false }) {
    const up = dy < -50 || (vy < -0.45 && dy < -20);
    const down = dy > 50 || (vy > 0.45 && dy > 20);
    if (sheetOpen) return down ? 'close-sheet' : '';
    if (up) return 'sheet';
    if (dy > 110 || (vy > 0.6 && dy > 40)) return 'close';
    return '';
  }

  /** Two taps this close in time and place make a double tap (touch has no dblclick we can trust). */
  function isDoubleTap(prev, cur, { ms = 320, px = 30 } = {}) {
    return !!prev && !!cur && cur.t - prev.t <= ms && Math.hypot(cur.x - prev.x, cur.y - prev.y) <= px;
  }

  const ZOOM_MIN = 1;

  const ZOOM_MAX = 8;

  /** One press of + / - (or a wheel notch is a fraction of it). */
  const ZOOM_STEP = 1.25;

  function clampZoom(s) {
    const n = Number(s);
    if (!Number.isFinite(n)) return ZOOM_MIN;
    return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, n));
  }

  /**
   * Zoom `view` ({s, tx, ty}) to scale `next`, keeping the screen point (px, py) where it is.
   * `rect` is the media element's CURRENT bounding rect (it already includes the transform).
   */
  function zoomAt(view, next, px, py, rect) {
    const s1 = clampZoom(next);
    if (s1 === ZOOM_MIN) return { s: ZOOM_MIN, tx: 0, ty: 0 };
    const s0 = view.s || 1;
    if (!rect || !(rect.width > 0)) return { s: s1, tx: view.tx, ty: view.ty };
    // The untransformed centre: the rect's centre minus the current translation.
    const c0x = rect.left + rect.width / 2 - view.tx;
    const c0y = rect.top + rect.height / 2 - view.ty;
    const ux = (px - c0x - view.tx) / s0;
    const uy = (py - c0y - view.ty) / s0;
    return { s: s1, tx: px - c0x - ux * s1, ty: py - c0y - uy * s1 };
  }

  /**
   * Keep a zoomed picture on screen: `base` is its untransformed size {w, h}, `vp` the viewport
   * {w, h}. The pan is limited to the part that sticks out; a picture that fits is centred.
   */
  function clampPan(view, base, vp) {
    if (!base || !vp) return view;
    const lim = (len, room) => Math.max(0, (len * view.s - room) / 2);
    const lx = lim(base.w, vp.w), ly = lim(base.h, vp.h);
    const clamp = (v, l) => Math.max(-l, Math.min(l, v)) || 0;     // || 0: never a -0
    return { s: view.s, tx: clamp(view.tx, lx), ty: clamp(view.ty, ly) };
  }

  /** "250%". */
  function zoomLabel(s) { return `${Math.round(clampZoom(s) * 100)}%`; }

  /**
   * Two fingers: the scale follows the distance between them and the point that was under
   * their middle stays under their middle as they move (zoom and pan in one). `rect0` is the
   * media's bounding rect when the pinch began, `v0` the view then.
   */
  function pinchView(v0, rect0, m0, d0, m1, d1) {
    const s1 = clampZoom(v0.s * (d1 / (d0 || 1)));
    if (!rect0 || !(rect0.width > 0)) return { s: s1, tx: v0.tx, ty: v0.ty };
    const c0x = rect0.left + rect0.width / 2 - v0.tx;
    const c0y = rect0.top + rect0.height / 2 - v0.ty;
    const ux = (m0.x - c0x - v0.tx) / (v0.s || 1);
    const uy = (m0.y - c0y - v0.ty) / (v0.s || 1);
    if (s1 === ZOOM_MIN) return { s: ZOOM_MIN, tx: 0, ty: 0 };
    return { s: s1, tx: m1.x - c0x - ux * s1, ty: m1.y - c0y - uy * s1 };
  }

  /**
   * The mouse wheel and the trackpad, one gesture at a time (a pause of `idleMs` starts a new one):
   *   ctrl + wheel (a trackpad pinch)   zoom, smoothly
   *   wheel up                          zoom in about the pointer
   *   wheel down, zoomed                zoom out
   *   wheel down at fit size            "scroll on down": the options come up, once the gesture has
   *                                     gone `sheetAt` px, and only if it STARTED at fit size, so a
   *                                     zoom-out that reaches fit never runs on into the sheet
   *   sideways (trackpad)               zoomed: pan; at fit: one step per gesture
   * Returns {kind:'zoom', factor} | {kind:'pan', dx, dy} | {kind:'sheet'} | {kind:'step', dir} | {kind:'none'}.
   */
  function createWheelGesture({ now = () => Date.now(), idleMs = 220, sheetAt = 90, stepAt = 70 } = {}) {
    let last = -Infinity;
    let accX = 0, accY = 0, fired = false, startedAtFit = true;
    return {
      feed({ dx = 0, dy = 0, ctrl = false, zoomed = false, sheetOpen = false, rtl = false }) {
        const t = now();
        if (t - last > idleMs) { accX = 0; accY = 0; fired = false; startedAtFit = !zoomed; }
        last = t;
        if (ctrl) return { kind: 'zoom', factor: Math.min(1.6, Math.max(1 / 1.6, Math.exp(-dy * 0.01))) };
        if (Math.abs(dx) > Math.abs(dy)) {
          if (zoomed) return { kind: 'pan', dx: -dx, dy: -dy };
          accX += dx;
          if (fired || Math.abs(accX) < stepAt) return { kind: 'none' };
          fired = true;
          const dir = accX > 0 ? 1 : -1;
          return { kind: 'step', dir: rtl ? -dir : dir };
        }
        if (dy < 0) return { kind: 'zoom', factor: Math.min(1.25, Math.exp(-dy * 0.002)) };
        if (dy > 0 && zoomed) return { kind: 'zoom', factor: Math.max(1 / 1.25, Math.exp(-dy * 0.002)) };
        if (dy > 0 && startedAtFit && !sheetOpen) {
          accY += dy;
          if (!fired && accY >= sheetAt) { fired = true; return { kind: 'sheet' }; }
        }
        return { kind: 'none' };
      },
    };
  }

  /**
   * What a neighbour slide (the picture one step either side of the one on screen) shows,
   * so that opening one picture never downloads the originals beside it:
   *   'original'  its original is already in memory (it was on screen a moment ago)
   *   'preview'   the size the page's list already has (`item.thumb`, given only when the list
   *               has loaded it, so it comes from the browser's cache)
   *   'none'      a placeholder: a video, no preview, or the device asks to save data
   * A neighbour's ORIGINAL is fetched only when the person moves to it or starts a swipe
   * toward it (see warmNeighbour), and never ahead of time with data saver on.
   */
  function neighbourSource(item, { video = false, loaded = false, saveData = false } = {}) {
    if (!item || video) return 'none';
    if (loaded) return 'original';
    if (saveData) return 'none';
    return item.thumb ? 'preview' : 'none';
  }

  /** The file name a URL ends in ("/media/ab12.png?x=1" -> "ab12.png"); "" when there is none. */
  function fileNameFromUrl(url) {
    if (typeof url !== 'string') return '';
    const path = url.split(/[?#]/)[0];
    const last = path.slice(path.lastIndexOf('/') + 1);
    try { return decodeURIComponent(last); } catch { return last; }
  }

  /** 75 -> "1:15", 3675 -> "1:01:15"; "–:––" for a length nobody knows (a live stream). */
  function clock(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '–:––';
    const n = Math.floor(sec), two = (v) => String(v).padStart(2, '0');
    const h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60;
    return h ? `${h}:${two(m)}:${two(n % 60)}` : `${m}:${two(n % 60)}`;
  }

  const TYPES = ['image', 'video', 'audio', 'pdf', 'page', 'view', 'file'];
  const ENDS = {
    image: /^(png|jpe?g|jfif|gif|apng|webp|avif|svg|bmp|ico|heic|heif|tiff?)$/,
    video: /^(mp4|webm|ogv|mov|m4v|mkv|avi|mpe?g|3gp)$/,
    audio: /^(mp3|m4a|aac|ogg|oga|opus|wav|flac|weba|aiff?|mid|midi)$/,
    pdf: /^pdf$/,
    file: /^(txt|md|csv|tsv|json|jsonl|ya?ml|xml|html?|log|zip|7z|rar|tar|t?gz|bz2|xz|docx?|xlsx?|pptx?|od[tsp]|rtf|epub|eml|ics|vcf|js|css|py|sh|exe|msi|apk|dmg|iso|bin|gguf|safetensors|ttf|otf|woff2?|psd|stl)$/
  };
  const endOf = (name) => (/\.([a-z0-9]{1,11})$/i.exec(name || '') || [])[1] || '';

  /**
   * What an item is: its `type`, else a `render` of its own, else `video`, else its `mime`, else the
   * ending of its address or its name. An address that says nothing is a picture, as it always was.
   */
  function typeOf(it, src = it.src) {
    if (TYPES.includes(it.type)) return it.type;                  // a type like "video/mp4" counts as mime
    if (typeof it.render === 'function') return 'view';
    if (it.video !== undefined) return it.video ? 'video' : 'image';
    const mime = String(it.mime || (/\//.test(it.type) && it.type) || (/^data:([^;,]+)/i.exec(src || '') || [])[1] || '').toLowerCase();
    if (mime) {
      const main = /^(image|video|audio)\//.exec(mime);
      return main ? main[1] : mime.startsWith('application/pdf') ? 'pdf' : 'file';
    }
    for (const end of [endOf(fileNameFromUrl(src)), endOf(it.name)]) {
      const hit = Object.keys(ENDS).find((k) => ENDS[k].test(end.toLowerCase()));
      if (hit) return hit;
    }
    return 'image';
  }

  /** "image/png" -> "PNG". */
  function typeLabel(mime) {
    const m = /^image\/([a-z0-9.+-]+)/i.exec(String(mime || ''));
    if (!m) return '';
    const sub = m[1].toLowerCase().replace('svg+xml', 'svg');
    return sub === 'jpeg' ? 'JPEG' : sub.toUpperCase();
  }

