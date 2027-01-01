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
