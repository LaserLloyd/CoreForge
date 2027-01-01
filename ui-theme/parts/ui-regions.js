/* GENERATED part ui-regions.js: CoreForge 3.0.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/CoreForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 20c69ade401c2feb */
/* ui-regions.js: regions painted on a picture, and points and lines placed on it. A person paints which area of a picture
   belongs to a region with a brush and an eraser, and drags a point or the ends of a line to where they belong (optional part
   of CoreForge; needs ui-components.js, ui-layers.js and ui-viewer.js). Directions: docs/parts/regions.md

     var editor = UIComponents.regions(host, { image: '/cat.webp', regions: [{ key: 'tail', name: 'Tail' }], handles: [{ key: 'root', name: 'Root', at: [300, 420] }] });
     var all = await editor.value();   // { size, regions: [{ key, name, colour, mask }], handles: [{ key, name, kind, at }] }

   A region goes in and out as a small grey picture, white where it is; a handle as numbers, in pixels of the picture. Zoom and
   move are the viewer's; the handles look and are found as the frame editor's corners are, by rules of its own. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.viewer) { global.console.error('ui-regions.js needs ui-components.js, ui-layers.js and ui-viewer.js of the same release before it'); return; }
  if (UI.regions) return;
  const doc = global.document;
  const { node, t } = UI, { zoomAt, clampPan, pinchView, zoomLabel, isDoubleTap, createWheelGesture } = UI.viewer.sums;
  const MAC = /Mac|iPhone|iPad/.test(global.navigator.platform || '');
  const SVG = 'http://www.w3.org/2000/svg';
  const make = (tag, attrs) => { const n = doc.createElementNS(SVG, tag); put(n, attrs || {}); return n; };
  const put = (n, attrs) => Object.keys(attrs).forEach((k) => { if (attrs[k] === null) n.removeAttribute(k); else if (n.getAttribute(k) !== String(attrs[k])) n.setAttribute(k, attrs[k]); });

  /* ---- Sums: a region as bytes, the brush, and the grey picture a region goes in and out as ----
     A region is one byte for each dot of the mask, row by row: 0 is outside, 255 inside, between them the soft edge. */

  const within = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // The nearest place on a line from a to b: { d: how far it is from p, at: the place }.
  function onSide(a, b, p) {
    const x = b[0] - a[0], y = b[1] - a[1], k = within(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1), 0, 1), at = [a[0] + k * x, a[1] + k * y];
    return { d: dist(at, p), at };
  }
  const join2 = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);

  /* One stretch of a stroke, from a to b in dots of the mask, r dots wide to each side; the outer `soft` part of r fades out. Painting lifts a dot to
     what the brush has there, erasing lowers it to what the brush leaves: so a place gone over twice is as it was after once, and a soft edge stays
     as soft as it was painted. Gives the box that may have changed, [x0, y0, x1, y1], or null when the stretch lies beside the mask. */
  function stamp(bytes, w, h, a, b, r, soft, erase) {
    const edge = Math.max(1, r * within(soft, 0, 1)), r2 = r * r, full = Math.max(0, r - edge), full2 = full * full;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(a[0], b[0]) + r));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(a[1], b[1]) + r));
    if (x1 < x0 || y1 < y0) return null;
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy;
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5 - a[1];
      for (let x = x0, i = y * w + x0; x <= x1; x++, i++) {
        const px = x + 0.5 - a[0];
        let k = len2 ? (px * dx + py * dy) / len2 : 0;
        k = k < 0 ? 0 : k > 1 ? 1 : k;
        const ex = px - k * dx, ey = py - k * dy, d2 = ex * ex + ey * ey;
        if (d2 >= r2) continue;
        let v = 255;
        if (d2 > full2) { const s = (r - Math.sqrt(d2)) / edge; v = Math.round(255 * s * s * (3 - 2 * s)); }
        if (erase) { if (bytes[i] > 255 - v) bytes[i] = 255 - v; } else if (bytes[i] < v) bytes[i] = v;
      }
    }
    return [x0, y0, x1 + 1, y1 + 1];
  }

  /* The bytes as a PNG of eight bits of grey and nothing else: a painted region of 512 dots is a few thousand bytes. Written here, because a canvas
     only writes four bytes a dot. Each row is stored as its difference from the row above, which is nothing at all in the flat parts. */
  const SUMS = new Uint32Array(256).map((_v, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const four = (n) => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  function piece(name, data) {
    const type = Uint8Array.from(name, (c) => c.charCodeAt(0));
    let c = 0xFFFFFFFF;
    [type, data].forEach((part) => { for (let i = 0; i < part.length; i++) c = SUMS[(c ^ part[i]) & 255] ^ (c >>> 8); });
    return [four(data.length), type, data, four((c ^ 0xFFFFFFFF) >>> 0)];
  }
  async function png(bytes, w, h) {
    if (!global.CompressionStream) return throughCanvas(bytes, w, h);
    const rows = new Uint8Array((w + 1) * h);
    for (let y = 0, to = 0, from = 0; y < h; y++) {
      rows[to++] = 2;
      for (let x = 0; x < w; x++, from++) rows[to++] = (bytes[from] - (y ? bytes[from - w] : 0)) & 255;
    }
    const packed = new Uint8Array(await new global.Response(new global.Blob([rows]).stream().pipeThrough(new global.CompressionStream('deflate'))).arrayBuffer());
    const head = new Uint8Array(13);
    head.set(four(w), 0); head.set(four(h), 4); head[8] = 8;
    return new global.Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), ...piece('IHDR', head), ...piece('IDAT', packed), ...piece('IEND', new Uint8Array(0))], { type: 'image/png' });
  }
  /* Where the browser cannot pack bytes itself, its canvas writes the picture: the same greys, in a larger file. */
  function throughCanvas(bytes, w, h) {
    const c = Object.assign(global.document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let i = 0, k = 0; i < bytes.length; i++, k += 4) { im.data[k] = im.data[k + 1] = im.data[k + 2] = bytes[i]; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0);
    return new Promise((ok, no) => c.toBlob((blob) => (blob ? ok(blob) : no(new Error('no picture'))), 'image/png'));
  }
  const addressOf = (blob) => new Promise((ok, no) => { const r = new global.FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });

  /* What a region comes in as. An address that carries the picture as text (data:) is read here and never fetched: a page with a strict Content
     Security Policy forbids that. Any other address is loaded as a picture of the page, which asks no more than showing it would. */
  function blobOf(address) {
    const at = address.indexOf(','), head = address.slice(5, at), type = head.replace(/;base64$/i, ''), body = address.slice(at + 1);
    if (head === type) return new global.Blob([decodeURIComponent(body)], { type });
    const raw = global.atob(/%/.test(body) ? decodeURIComponent(body) : body), bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new global.Blob([bytes], { type });
  }
  async function bitmapOf(source) {
    const exact = { colorSpaceConversion: 'none' };
    if (typeof source !== 'string') return global.createImageBitmap(source, exact);
    if (/^data:/i.test(source)) return global.createImageBitmap(blobOf(source), exact);
    const img = Object.assign(new global.Image(), { src: source });
    await img.decode();
    return global.createImageBitmap(img, exact);
  }
  /* A grey picture as the bytes of a mask w by h: white is inside. A picture of another size is brought to this one; a see-through dot is outside. */
  async function grey(source, w, h) {
    const bitmap = await bitmapOf(source), c = Object.assign(global.document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(bitmap, 0, 0, w, h);
    if (bitmap.close) bitmap.close();
    const data = g.getImageData(0, 0, w, h).data, bytes = new Uint8Array(w * h);
    for (let i = 0, k = 0; i < bytes.length; i++, k += 4) bytes[i] = data[k + 3] === 255 ? data[k] : Math.round((data[k] * data[k + 3]) / 255);
    return bytes;
  }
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
    const svg = make('svg', { class: 'ui-regions__handles', preserveAspectRatio: 'none' });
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

    /* ---- The regions on the picture: one sheet each, in its colour, as strong as the region is there ---- */

    let probe = null;
    /* A colour of the theme as three numbers. The browser works it out, whatever way the theme wrote it. */
    function rgbOf(el) {
      const colour = global.getComputedStyle(el).backgroundColor;
      if (!colour) return null;
      probe = probe || Object.assign(doc.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      probe.clearRect(0, 0, 1, 1); probe.fillStyle = colour; probe.fillRect(0, 0, 1, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      return d[3] ? [d[0], d[1], d[2]] : null;
    }
    /* The sheet of a region again, inside a box of the mask or all of it. */
    function show(r, box) {
      const [x0, y0, x1, y1] = box || [0, 0, mw, mh], w = x1 - x0, h = y1 - y0;
      if (w <= 0 || h <= 0 || !r.rgb) return;
      const im = r.pen.createImageData(w, h), d = im.data, [red, green, blue] = r.rgb;
      for (let y = 0, k = 0; y < h; y++) for (let x = 0, i = (y0 + y) * mw + x0; x < w; x++, i++, k += 4) { d[k] = red; d[k + 1] = green; d[k + 2] = blue; d[k + 3] = r.bytes[i]; }
      r.pen.putImageData(im, x0, y0);
    }
    /* After a theme was chosen, and once the page shows the editor: every sheet in the colour its region has now. */
    function colours() {
      list.forEach((r) => { const rgb = r.dot && rgbOf(r.dot); if (rgb && !(r.rgb && rgb.every((v, k) => v === r.rgb[k]))) { r.rgb = rgb; show(r); } });
    }
    function lay() {
      sheets.replaceChildren(...list.map((r, i) => {
        r.sheet = node('canvas', { class: 'ui-regions__sheet', width: mw, height: mh, 'data-ui-colour': r.colour, 'data-ui-active': i === cur });
        r.pen = r.sheet.getContext('2d'); r.rgb = null;
        return r.sheet;
      }));
    }
    function choose(i) {
      if (!list[i] || live) return;
      cur = i;
      list.forEach((r, n) => r.sheet.toggleAttribute('data-ui-active', n === cur));
      tell();
    }

    /* ---- A stroke. It goes straight into the region; what was there before is kept until it ends, for Undo and for giving it up. ---- */

    let live = null;
    // Half the brush, in dots of the mask: the brush is as large on the screen at every zoom.
    const reach = () => Math.max(1, ((brush / 2) * mw) / Math.max(1, page.getBoundingClientRect().width));
    function begin(p) {
      const r = list[cur];
      if (!r) return;
      live = { r, erase: tool === 'eraser', before: r.bytes.slice(), box: null, last: p };
      goOn([p]);
    }
    function goOn(points) {
      if (!live) return;
      const by = reach();
      let box = null;
      points.forEach((p, n) => {
        // A fast hand reports many places in one moment: those too close to tell apart are left out, never the last.
        if (live.box && n < points.length - 1 && dist(p, live.last) < Math.max(1, by / 4)) return;
        box = join2(box, stamp(live.r.bytes, mw, mh, live.last, p, by, soft, live.erase));
        live.last = p;
      });
      if (box) { live.box = join2(live.box, box); show(live.r, box); }
    }
    function finish() {
      const s = live;
      live = null;
      if (!s || !s.box) return;
      const [x0, y0, x1, y1] = s.box, w = x1 - x0, bytes = new Uint8Array(w * (y1 - y0));
      let same = true;
      for (let y = y0, k = 0; y < y1; y++) for (let i = y * mw + x0, end = i + w; i < end; i++, k++) { bytes[k] = s.before[i]; if (same && bytes[k] !== s.r.bytes[i]) same = false; }
      if (same) return;
      const i = list.indexOf(s.r);
      keepStep({ kind: s.erase ? 'erase' : 'paint', i, box: s.box, bytes });
      change(s.erase ? 'erase' : 'paint', { region: i });
    }
    function giveUp() {
      if (!live) return;
      live.r.bytes.set(live.before);
      if (live.box) show(live.r, live.box);
      live = null;
    }

    /* ---- Undo. A step holds what was there before it; going back swaps that with what is there now, and so does going forward. ---- */

    function keepStep(s) {
      past.push(s); next = [];
      let heavy = past.reduce((sum, x) => sum + (x.bytes ? x.bytes.length : 0), 0);
      while (past.length > STEPS || (heavy > HEAVY && past.length > 1)) { const gone = past.shift(); heavy -= gone.bytes ? gone.bytes.length : 0; }
      tell();
    }
    function swap(s) {
      if (!s.box) { const now = marks[s.i]; marks[s.i] = s.was; s.was = now; drawMarks(); return; }
      const r = list[s.i], [x0, y0, x1, y1] = s.box, w = x1 - x0;
      for (let y = y0, k = 0; y < y1; y++) for (let i = y * mw + x0, end = i + w; i < end; i++, k++) { const v = r.bytes[i]; r.bytes[i] = s.bytes[k]; s.bytes[k] = v; }
      show(r, s.box);
    }
    function step(from, to, kind) {
      if (!ready || !from.length || live || hand) return false;
      const s = from.pop();
      swap(s); to.push(s); nudged.what = '';
      tell(); change(kind, s.box ? { region: s.i } : { handle: s.i });
      return true;
    }
    /* ---- Handles: a point, or a line with two ends, in pixels of the picture. They are never changed in place, so a step back is the one before. ---- */

    const spot2 = (p, x, y) => (Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]) ? [Number(p[0]), Number(p[1])] : [W() * x, H() * y]);
    /* A handle as it came, with a place where it had none: a point in the middle, a line upright through it. */
    function markOf(h, n) {
      const data = Object.assign({}, h), line = h.kind === 'line' || (!h.kind && (h.from || h.to));
      ['kind', 'at', 'from', 'to'].forEach((k) => delete data[k]);
      const m = { data, name: String(h.name || h.key || n + 1), kind: line ? 'line' : 'point' };
      return Object.assign(m, line ? { from: spot2(h.from, 0.5, 0.25), to: spot2(h.to, 0.5, 0.75) } : { at: spot2(h.at, 0.5, 0.5) });
    }
    const whole = (p) => [Math.round(p[0]), Math.round(p[1])];
    const numbers = (m) => Object.assign({}, m.data, { name: m.name, kind: m.kind }, m.kind === 'line' ? { from: whole(m.from), to: whole(m.to) } : { at: whole(m.at) });
    /* A handle moved by a part of it: the point, one end, or the line as it is. Nothing leaves the picture. */
    function shifted(m, part, dx, dy) {
      const inside = (p) => [within(p[0] + dx, 0, W()), within(p[1] + dy, 0, H())];
      if (part !== 'line') return Object.assign({}, m, { [part]: inside(m[part]) });
      const lo = [Math.min(m.from[0], m.to[0]), Math.min(m.from[1], m.to[1])], hi = [Math.max(m.from[0], m.to[0]), Math.max(m.from[1], m.to[1])];
      const x = within(dx, -lo[0], W() - hi[0]), y = within(dy, -lo[1], H() - hi[1]);
      return Object.assign({}, m, { from: [m.from[0] + x, m.from[1] + y], to: [m.to[0] + x, m.to[1] + y] });
    }
    /* What lies under the pointer: { i, part }. An end before the line it belongs to; a finger has more room than a mouse. */
    function under(p, touch) {
      const u = unit(), zone = (touch ? 22 : 9) * u;
      let best = null, least = Infinity;
      const end = (i, part, q) => { const d = dist(q, p); if (d <= zone * 1.2 && d - 5 * u < least) { least = d - 5 * u; best = { i, part }; } };
      marks.forEach((m, i) => {
        if (m.kind === 'point') { end(i, 'at', m.at); return; }
        end(i, 'from', m.from); end(i, 'to', m.to);
        const s = onSide(m.from, m.to, p);
        if (s.d <= zone && s.d < least) { least = s.d; best = { i, part: 'line' }; }
      });
      return best;
    }
    const sameHold = (a, b) => (!a && !b) || (!!a && !!b && a.i === b.i && a.part === b.part);

    /* The drawing. A point and an end look as a corner does in the frame editor, so they are one thing to the eye. */
    let drawn = [], hot = null;
    const grip = (attrs) => make('g', Object.assign({ role: 'button', tabindex: '0' }, attrs));
    function buildMarks() {
      drawn = marks.map((m, i) => {
        const n = { g: grip({ class: 'ui-regions__handle', 'data-ui-handle': i, 'data-ui-kind': m.kind }), tag: make('text', { class: 'ui-regions__tag', 'aria-hidden': 'true' }) };
        if (m.kind === 'point') { n.at = make('circle', { class: 'ui-regions__grip' }); n.mid = make('circle', { class: 'ui-regions__mid' }); n.g.append(n.at, n.mid, n.tag); }
        else {
          n.under = make('line', { class: 'ui-regions__under' }); n.line = make('line', { class: 'ui-regions__line' });
          ['from', 'to'].forEach((end) => { n[end + 'Grip'] = grip({ class: 'ui-regions__end', 'data-ui-end': end }); n[end] = make('circle', { class: 'ui-regions__grip' }); n[end + 'Grip'].append(n[end]); });
          n.g.append(n.under, n.line, n.fromGrip, n.toGrip, n.tag);
        }
        return n;
      });
      svg.replaceChildren(...drawn.map((n) => n.g));
      drawMarks();
    }
    const placeWords = (p) => ({ x: Math.round(p[0]), y: Math.round(p[1]) });
    function drawMarks() {
      if (!size || !ready) return;
      const u = unit(), coarse = !!global.matchMedia && global.matchMedia('(pointer: coarse)').matches, held = hand && hand.kind === 'mark' ? hand.h : hot;
      put(svg, { viewBox: '0 0 ' + W() + ' ' + H() });
      marks.forEach((m, i) => {
        const n = drawn[i];
        if (!n) return;
        const lit = (part) => !!held && held.i === i && (held.part === part || held.part === 'line');
        const dot = (c, p, part) => put(c, { cx: p[0], cy: p[1], r: (lit(part) ? 8 : coarse ? 8 : 6) * u, class: 'ui-regions__grip' + (lit(part) ? ' ui-regions__grip--hot' : '') });
        // The name stands beside the handle, on the side with more room.
        const name = (p) => { const left = p[0] > W() - 90 * u; put(n.tag, { x: p[0] + (left ? -12 : 12) * u, y: p[1] - 10 * u < 12 * u ? p[1] + 20 * u : p[1] - 10 * u, 'font-size': 12 * u, 'stroke-width': 3 * u, 'text-anchor': left ? 'end' : 'start' }); n.tag.textContent = m.name; };
        if (m.kind === 'point') {
          dot(n.at, m.at, 'at'); put(n.mid, { cx: m.at[0], cy: m.at[1], r: 1.5 * u }); name(m.at);
          put(n.g, { 'aria-label': t('regionsPoint', host, Object.assign({ name: m.name }, placeWords(m.at))) });
          return;
        }
        const ends = { x1: m.from[0], y1: m.from[1], x2: m.to[0], y2: m.to[1] };
        put(n.under, ends); put(n.line, Object.assign({ class: 'ui-regions__line' + (held && held.i === i && held.part === 'line' ? ' ui-regions__line--hot' : '') }, ends));
        dot(n.from, m.from, 'from'); dot(n.to, m.to, 'to'); name([(m.from[0] + m.to[0]) / 2, (m.from[1] + m.to[1]) / 2]);
        put(n.g, { 'aria-label': t('regionsLine', host, { name: m.name }) });
        put(n.fromGrip, { 'aria-label': t('regionsStart', host, Object.assign({ name: m.name }, placeWords(m.from))) });
        put(n.toGrip, { 'aria-label': t('regionsEnd', host, Object.assign({ name: m.name }, placeWords(m.to))) });
      });
    }
    /* The element of a handle that the keys move: what is said of it is what it is called. */
    const gripOf = (h) => { const n = drawn[h.i]; return n && (h.part === 'from' || h.part === 'to' ? n[h.part + 'Grip'] : n.g); };
    /* A handle was moved from `was`: one step back. Arrow keys held or pressed in a row are one step, not one each. */
    function markStep(i, was, merge) {
      const now = Date.now();
      if (!(merge && nudged.what === merge && now - nudged.at < 800)) keepStep({ kind: 'handle', i, was }); else { next = []; tell(); }
      nudged = { at: now, what: merge || '' };
      change('handle', { handle: i });
    }
    function nudge(el, way, far) {
      const i = Number(el.closest('[data-ui-handle]').getAttribute('data-ui-handle')), end = el.closest('[data-ui-end]'), was = marks[i];
      if (!was) return;
      const part = end ? end.getAttribute('data-ui-end') : was.kind === 'point' ? 'at' : 'line', by = Math.max(1, Math.round(unit())) * far;
      const now = shifted(was, part, way[0] * by, way[1] * by);
      if (['at', 'from', 'to'].every((k) => !now[k] || (now[k][0] === was[k][0] && now[k][1] === was[k][1]))) return;
      marks[i] = now; drawMarks();
      markStep(i, was, i + part);
      UI.announce(gripOf({ i, part }).getAttribute('aria-label'), stage);
    }
    /* ---- Zoom and move, as in the viewer: the page is moved and made larger inside the stage, by the viewer's own sums ---- */

    let view = { s: 1, tx: 0, ty: 0 };
    function setView(next) {
      view = clampPan(next, { w: page.offsetWidth, h: page.offsetHeight }, { w: stage.clientWidth, h: stage.clientHeight });
      page.style.transform = view.s === 1 && !view.tx && !view.ty ? '' : `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`;
      root.toggleAttribute('data-ui-zoomed', view.s > 1);
      svg.style.setProperty('--ui-regions-zoom', String(view.s));
      drawMarks(); tell();
    }
    function zoomTo(s, x, y) {
      const r = page.getBoundingClientRect();
      setView(zoomAt(view, s, x === undefined ? r.left + r.width / 2 : x, y === undefined ? r.top + r.height / 2 : y, r));
    }
    const toggleZoom = (x, y) => (view.s > 1 ? setView({ s: 1, tx: 0, ty: 0 }) : zoomTo(2.5, x, y));

    /* ---- Mouse, pen and fingers. With the brush or the eraser one paints, and two set the size of the brush by how far apart they are and move
       the picture by going together. With Move one takes a handle or the picture, and two zoom and move it as in the viewer. ---- */

    const down = new Map(), wheels = createWheelGesture();
    let hand = null, spot = null, tapped = null;
    const pair = () => { const [a, b] = [...down.values()]; return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, wide: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    const held = (on) => stage.toggleAttribute('data-ui-held', on);
    const inStage = (c) => { const r = stage.getBoundingClientRect(); return { x: c.x - r.left - stage.clientLeft, y: c.y - r.top - stage.clientTop }; };
    const onScreen = (p) => { const r = stage.getBoundingClientRect(); return { clientX: p.x + r.left + stage.clientLeft, clientY: p.y + r.top + stage.clientTop }; };
    /* The ring shows where the brush is and how large. `c` is a place on the screen, or nothing to take it away. */
    function hover(c) {
      spot = c ? inStage(c) : null;
      ring.hidden = !spot || !painting();
      if (!ring.hidden) Object.assign(ring.style, { left: spot.x + 'px', top: spot.y + 'px', width: brush + 'px', height: brush + 'px' });
    }
    function setBrush(v) {
      brush = within(Number(v) || BRUSH[0], BRUSH[0], BRUSH[1]);
      if (spot) Object.assign(ring.style, { width: brush + 'px', height: brush + 'px' });
      tell();
    }
    /* What the pointer is over, shown before it is pressed. */
    function point(e) {
      const now = ready && tool === 'move' && e ? under(at(e), false) : null;
      if (!sameHold(now, hot)) { hot = now; drawMarks(); }
      stage.style.cursor = now ? 'move' : '';
    }
    /* Give up what one pointer was doing: the stroke is taken back, the handle goes back to where it was. */
    function drop() {
      if (hand && hand.kind === 'mark') { marks[hand.h.i] = hand.was; hand = null; drawMarks(); }
      giveUp();
      hand = null; down.clear(); held(false); hover(null);
    }

    const onDown = (e) => {
      if (!ready || (e.pointerType === 'mouse' && e.button > 1) || down.size >= 2) return;
      if (down.size === 1 && !(hand && hand.kind !== 'two')) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
      e.preventDefault();
      if (down.size === 2) {
        const both = new Map(down);
        drop(); both.forEach((v, k) => down.set(k, v));
        hand = { kind: 'two', from: pair(), view, rect: page.getBoundingClientRect(), brush };
        held(true); return;
      }
      const touch = e.pointerType === 'touch', h = tool === 'move' && e.button !== 1 ? under(at(e), touch) : null;
      hand = { kind: e.button === 1 ? 'pan' : painting() ? 'paint' : h ? 'mark' : 'pan', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false };
      held(true);
      if (hand.kind === 'mark') { Object.assign(hand, { h, from: at(e), was: marks[h.i] }); hot = h; gripOf(h).focus({ preventScroll: true }); drawMarks(); return; }
      stage.focus({ preventScroll: true });
      if (hand.kind === 'paint') { hover({ x: e.clientX, y: e.clientY }); begin(dotOf(e)); }
    };
    const onMove = (e) => {
      const was = down.get(e.pointerId);
      if (!was) { if (e.pointerType !== 'touch' && !hand) { if (painting()) hover({ x: e.clientX, y: e.clientY }); else point(e); } return; }
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!hand) return;
      if (hand.kind === 'two') {
        if (down.size !== 2) return;
        const p = pair(), f = hand.from;
        if (painting()) { setView({ s: hand.view.s, tx: hand.view.tx + p.mid.x - f.mid.x, ty: hand.view.ty + p.mid.y - f.mid.y }); hover(p.mid); setBrush((hand.brush * p.wide) / f.wide); }
        else setView(pinchView(hand.view, hand.rect, f.mid, f.wide, p.mid, p.wide));
        return;
      }
      if (hand.kind === 'paint') { hover({ x: e.clientX, y: e.clientY }); const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; goOn((all.length ? all : [e]).map(dotOf)); return; }
      if (!hand.moved && Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0) < 4) return;
      hand.moved = true;
      if (hand.kind === 'pan') setView({ s: view.s, tx: view.tx + e.clientX - hand.x, ty: view.ty + e.clientY - hand.y });
      else { const p = at(e); marks[hand.h.i] = shifted(hand.was, hand.h.part, p[0] - hand.from[0], p[1] - hand.from[1]); drawMarks(); }
      hand.x = e.clientX; hand.y = e.clientY;
    };
    const onUp = (e) => {
      if (!down.delete(e.pointerId) || !hand) return;
      if (hand.kind === 'two') { if (!down.size) { hand = null; held(false); hover(null); } return; }
      const h = hand;
      hand = null; down.clear(); held(false);
      if (e.pointerType === 'touch') hover(null);
      if (h.kind === 'paint') { finish(); return; }
      if (h.kind === 'mark') {
        if (e.type === 'pointercancel') marks[h.h.i] = h.was; else if (h.moved) markStep(h.h.i, h.was);
        if (e.pointerType === 'touch') hot = null;
        drawMarks();
      }
      if (h.moved || e.type !== 'pointerup' || tool !== 'move') return;
      // Twice in one place comes closer, and twice again goes back, as in the viewer.
      const tap = { x: e.clientX, y: e.clientY, t: e.timeStamp };
      if (isDoubleTap(tapped, tap)) { tapped = null; toggleZoom(tap.x, tap.y); } else tapped = tap;
    };
    const onLeave = () => { if (!down.size) { hover(null); if (hot) { hot = null; drawMarks(); } } };
    /* The wheel sets the size of the brush while one paints; with Ctrl, a pinch on a trackpad or Move it zooms as in the viewer. */
    const onWheel = (e) => {
      if (!ready) return;
      const k = e.deltaMode === 1 ? 16 : 1, zooms = e.ctrlKey || e.metaKey;
      if (painting() && !zooms) { e.preventDefault(); hover({ x: e.clientX, y: e.clientY }); setBrush(brush * Math.exp(-e.deltaY * k * 0.002)); return; }
      const r = wheels.feed({ dx: e.deltaX * k, dy: e.deltaY * k, ctrl: zooms, zoomed: view.s > 1 });
      if (r.kind === 'zoom') { e.preventDefault(); zoomTo(view.s * r.factor, e.clientX, e.clientY); }
      else if (r.kind === 'pan') { e.preventDefault(); setView({ s: view.s, tx: view.tx + r.dx, ty: view.ty + r.dy }); }
    };

    /* ---- Keys ---- */

    function setTool(name) {
      if (!['brush', 'eraser', 'move'].includes(name) || (name !== 'move' && !list.length) || live || hand) return;
      tool = name;
      hover(null); if (hot) { hot = null; drawMarks(); }
      stage.style.cursor = '';
      tell();
    }
    function key(e) {
      if (dead || !ready || e.isComposing || e.altKey) return false;
      const k = e.key, low = k.length === 1 ? k.toLowerCase() : k, mod = e.ctrlKey || e.metaKey, field = e.target.closest('input, select, textarea');
      if (hand) { if (k === 'Escape') { drop(); return true; } return false; }
      if (mod) {
        if ((field && field.type !== 'range') || (low !== 'z' && low !== 'y')) return false;
        if (live) return true;
        step(low === 'y' || e.shiftKey ? next : past, low === 'y' || e.shiftKey ? past : next, low === 'y' || e.shiftKey ? 'redo' : 'undo');
        return true;
      }
      if (field) return false;
      const simple = { b: () => setTool('brush'), e: () => setTool('eraser'), h: () => setTool('move'), '[': () => setBrush(brush / 1.15), ']': () => setBrush(brush * 1.15),
        '+': () => zoomTo(view.s * 1.25), '=': () => zoomTo(view.s * 1.25), '-': () => zoomTo(view.s / 1.25), '0': () => setView({ s: 1, tx: 0, ty: 0 }) }[low];
      if (simple) { if (!live || low === '[' || low === ']') simple(); return true; }
      const way = ARROWS[k], far = e.shiftKey ? 10 : 1;
      if (way && e.target.closest('[data-ui-handle]')) { nudge(e.target, way, far); return true; }
      if (e.target !== stage) return false;
      const w = stage.clientWidth, h = stage.clientHeight;
      if (way && painting()) {
        const from = spot || { x: w / 2, y: h / 2 }, c = onScreen({ x: within(from.x + way[0] * 4 * far, 0, w), y: within(from.y + way[1] * 4 * far, 0, h) });
        hover({ x: c.clientX, y: c.clientY }); goOn([dotOf(c)]);
        return true;
      }
      if (way && view.s > 1) { setView({ s: view.s, tx: view.tx - way[0] * 40 * far, ty: view.ty - way[1] * 40 * far }); return true; }
      if (k === ' ' && painting()) {
        if (!live) { const c = onScreen(spot || { x: w / 2, y: h / 2 }); hover({ x: c.clientX, y: c.clientY }); begin(dotOf(c)); }
        return true;
      }
      return false;
    }
    const onKey = (e) => { if (key(e)) { e.preventDefault(); e.stopPropagation(); } };
    // Space paints for as long as it is held.
    const onKeyUp = (e) => { if (e.key === ' ' && live && !down.size) { e.preventDefault(); finish(); } };
    const onBlur = () => { if (live && !down.size) finish(); };

    const eye = new global.ResizeObserver(() => { if (dead) return; root.toggleAttribute('data-ui-narrow', root.clientWidth < 520); if (ready) { colours(); setView(view); } });
    eye.observe(stage); eye.observe(root);
    const themed = () => global.requestAnimationFrame(() => { if (!dead) colours(); });
    const heard = [[stage, 'pointerdown', onDown], [stage, 'pointermove', onMove], [stage, 'pointerup', onUp], [stage, 'pointercancel', onUp], [stage, 'pointerleave', onLeave], [stage, 'wheel', onWheel, { passive: false }],
      [stage, 'dragstart', (e) => e.preventDefault()], [stage, 'blur', onBlur], [root, 'keydown', onKey], [root, 'keyup', onKeyUp], [doc, 'ui-theme-change', themed], [doc, 'ui-strings', () => speak()]];
    heard.forEach(([n, type, fn, opt]) => n.addEventListener(type, fn, opt));
    /* ---- The controls: the tools, back and forward; under them the regions and the zoom, then the brush ---- */

    const shows = [], says = [];            // what has to be right again after a change, and after the language changed
    const TOOLS = [['brush', 'cropBrush', 'pencil', 'B'], ['eraser', 'cropErase', 'eraser', 'E'], ['move', 'regionsMove', 'pin', 'H']];
    const named = (b, word, keys) => { says.push(() => { const w = t(word, host); b.setAttribute('aria-label', w); b.setAttribute('data-ui-tooltip', keys ? w + ' (' + keys + ')' : w); }); return b; };
    const button = (word, icon, run, keys) => named(node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', on: { click: run } }, UI.icon(icon)), word, keys);

    const picks = TOOLS.map(([name, word, icon, keys]) => {
      const text = node('span', { class: 'ui-regions__word' }), b = named(node('button', { type: 'button', 'data-value': name, on: { click: () => setTool(name) } }, UI.icon(icon, { size: 'sm' }), text), word, keys);
      says.push(() => { text.textContent = t(word, host); });
      shows.push(() => { b.setAttribute('aria-pressed', String(tool === name)); b.disabled = !ready || (name !== 'move' && !list.length); });
      return b;
    });
    const tools = node('div', { class: 'ui-segmented ui-regions__tools', role: 'group' }, picks);
    const back = button('undo', 'undo-2', () => step(past, next, 'undo'), MAC ? '⌘Z' : 'Ctrl+Z'), again = button('redo', 'redo-2', () => step(next, past, 'redo'), MAC ? '⇧⌘Z' : 'Ctrl+Y');
    const out = button('viewerZoomOut', 'minus', () => zoomTo(view.s / 1.25), '-'), into = button('viewerZoomIn', 'plus', () => zoomTo(view.s * 1.25), '+');
    const fit = named(node('button', { class: 'ui-btn ui-btn--ghost ui-regions__zoom', type: 'button', dir: 'ltr', on: { click: () => setView({ s: 1, tx: 0, ty: 0 }) } }), 'viewerZoomFit', '0');
    shows.push(() => { back.disabled = !ready || !past.length; again.disabled = !ready || !next.length; out.disabled = !ready || view.s <= 1; into.disabled = !ready || view.s >= 8; fit.disabled = !ready; fit.textContent = zoomLabel(view.s); });
    bar.append(tools, node('span', { class: 'ui-regions__room' }), node('span', { class: 'ui-regions__group' }, back, again));

    /* A slider with its name and its value. */
    function slider(word, min, max, unitOf, now, run) {
      const value = node('output', { class: 'ui-regions__value', dir: 'ltr' }), name = node('span');
      const input = node('input', { class: 'ui-range', type: 'range', dir: 'ltr', min, max, step: 1, on: { input: () => run(Number(input.value)) } });
      says.push(() => { name.textContent = t(word, host); input.setAttribute('aria-label', t(word, host)); });
      shows.push(() => { const v = Math.round(now()); if (Number(input.value) !== v) input.value = String(v); value.textContent = v + unitOf; input.setAttribute('aria-valuetext', value.textContent); input.disabled = !ready || !list.length; });
      return node('label', { class: 'ui-regions__slider' }, name, input, value);
    }
    const sizing = slider('viewerSize', BRUSH[0], BRUSH[1], '', () => brush, (v) => { setBrush(v); const w = stage.clientWidth, h = stage.clientHeight, c = onScreen({ x: w / 2, y: h / 2 }); if (tool !== 'move') hover({ x: c.clientX, y: c.clientY }); });
    const edging = slider('cropSoft', 0, 100, '%', () => soft * 100, (v) => { soft = v / 100; tell(); });
    set.append(chips, node('span', { class: 'ui-regions__group' }, out, fit, into), node('div', { class: 'ui-regions__brush' }, sizing, edging));

    /* The regions to choose from, each with the colour it is painted in. */
    function build() {
      chips.replaceChildren(...list.map((r, i) => {
        r.dot = node('span', { class: 'ui-regions__dot', 'aria-hidden': 'true' });
        r.chip = node('button', { class: 'ui-chip ui-regions__chip', type: 'button', 'data-ui-colour': r.colour, on: { click: () => choose(i) } }, r.dot, node('bdi', { text: r.name }));
        return r.chip;
      }));
      chips.hidden = !list.length;
      buildMarks(); colours(); tell();
    }
    function tell() {
      shows.forEach((f) => f());
      list.forEach((r, i) => { if (r.chip) r.chip.setAttribute('aria-pressed', String(i === cur)); });
      root.setAttribute('data-ui-tool', tool);
      stage.setAttribute('aria-label', t(painting() ? 'cropPaint' : 'cropMove', host));
    }
    function speak() {
      root.setAttribute('aria-label', t('regionsLabel', host)); bar.setAttribute('aria-label', t('regionsTools', host));
      tools.setAttribute('aria-label', t('regionsTools', host)); chips.setAttribute('aria-label', t('regionsRegions', host));
      says.forEach((f) => f());
      tell(); drawMarks();
    }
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
  UI.part('regions', /*@version*/'3.0.0', true);
})(window);
