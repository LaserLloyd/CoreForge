  /* ---- Between pictures and numbers: the only place that needs a canvas ---- */

  const canvasOf = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
  function pixelsOf(i, most) {
    const iw = i.naturalWidth || i.width, ih = i.naturalHeight || i.height; if (!(iw > 0 && ih > 0)) throw fault('emptyPicture'); if (iw / ih > 3 || ih / iw > 3) throw fault('longPicture');
    const s = min(1, most / max(iw, ih)), c = canvasOf(max(1, round(iw * s)), max(1, round(ih * s))), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    return { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data };
  }
  function urlOf(p, type = 'image/png') { const c = canvasOf(p.w, p.h), g = c.getContext('2d'), m = g.createImageData(p.w, p.h); m.data.set(p.d); g.putImageData(m, 0, 0); const url = c.toDataURL(type, .92); return url.startsWith('data:' + type) ? url : c.toDataURL('image/png'); }
  const clear = (p) => { for (let i = 3; i < p.d.length; i += 4) if (p.d[i] < 250) return true; return false; };
  /* A cut-out picture on a colour, because a service would see black behind it. */
  function onto(p, c) { if (!clear(p)) return p; const o = copy(p); for (let i = 0; i < o.d.length; i += 4) { const a = o.d[i + 3] / 255; for (let n = 0; n < 3; n++) o.d[i + n] = o.d[i + n] * a + c[n] * (1 - a); o.d[i + 3] = 255; } return o; }
  const pack = (rig) => { const out = Object.assign({}, rig, { images: {} }); Object.keys(rig.images).forEach((k) => { out.images[k] = urlOf(rig.images[k], k === 'head' && !rig.images.body && !clear(rig.images[k]) ? 'image/jpeg' : 'image/webp'); }); return JSON.parse(JSON.stringify(out)); };
  const image = (src) => new Promise((ok, no) => { const i = new global.Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(fault('cantOpen')); i.src = src; });
  const text = (blob) => new Promise((ok, no) => { const r = new global.FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(fault('cantRead')); r.readAsDataURL(blob); });
  async function asUrl(v) { if (v && typeof v === 'object' && typeof v.b64_json === 'string') v = 'data:image/png;base64,' + v.b64_json; if (v && typeof v.arrayBuffer === 'function') v = await text(v); if (typeof v !== 'string' || !UI.safeUrl(v)) throw fault('noPicture'); return v; }
