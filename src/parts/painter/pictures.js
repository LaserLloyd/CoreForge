  /* ---- Pictures between forms: data: address, Blob, bare base64 ---- */

  const blobText = (blob) => new Promise((ok, no) => { const r = new global.FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(failure('service', 'the picture could not be read')); r.readAsDataURL(blob); });
  const typeOf = (b64) => (b64.startsWith('/9j/') ? 'image/jpeg' : b64.startsWith('UklGR') ? 'image/webp' : 'image/png');

  /* toData(value): a picture in any form a service sends, as a data: address. An address is fetched, because most live an hour. */
  async function toData(v, o = {}, signal) {
    const item = v && Array.isArray(v.data) ? v.data[0] : v;
    if (item && item.error) throw explain(200, item, o.codes);
    const b64 = item && (item.b64_json || item.picture), url = typeof item === 'string' ? item : b64 || (item && item.url);
    if (item && typeof item.arrayBuffer === 'function') return blobText(item);
    if (typeof url !== 'string' || !url) throw failure('service', 'no picture came back');
    if (url.startsWith('data:image/')) return url;
    if (b64) return `data:${typeOf(b64)};base64,${b64}`;
    const got = await send(o, url, {}, signal); if (typeof got.arrayBuffer !== 'function') throw failure('service', 'no picture came back'); return blobText(got);
  }
  function toBlob(data) {
    const [head, body] = data.split(','), raw = global.atob(body), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Blob([bytes], { type: /:(.*?);/.exec(head)[1] });
  }
  const loaded = (src) => new Promise((ok, no) => { const i = new global.Image(); i.onload = () => ok(i); i.onerror = () => no(failure('service', 'the picture could not be opened')); i.src = src; });
  /* The mask of a request is a picture that is clear where something may change. Some want the reverse: white there, black elsewhere. */
  async function whiteMask(mask) {
    const i = await loaded(mask), c = doc.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    const m = g.getImageData(0, 0, c.width, c.height); for (let k = 0; k < m.data.length; k += 4) { m.data[k] = m.data[k + 1] = m.data[k + 2] = 255 - m.data[k + 3]; m.data[k + 3] = 255; } g.putImageData(m, 0, 0); return c.toDataURL('image/png');
  }
  async function clearMask(image) { const i = await loaded(image), c = doc.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; return c.toDataURL('image/png'); }

  /* '3:2' and about how many dots: width and height in steps of 16. */
  function sizeOf(aspect = '1:1', dots = 1024 * 1024) { const [a, b] = String(aspect).split(':').map(Number), k = a > 0 && b > 0 ? a / b : 1, step = (v) => max(1, round(v / 16)) * 16; return [step(sqrt(dots * k)), step(sqrt(dots / k))]; }
  const trimmed = (url) => String(url).replace(/\/+$/, '');
  const bearer = (o) => Object.assign({}, o.key ? { Authorization: 'Bearer ' + o.key } : {}, o.headers);
