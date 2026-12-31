  /* ---- Small helpers -------------------------------------------------------- */

  function el(tag, attrs, kids) {
    const node = doc.createElement(tag);
    Object.keys(attrs || {}).forEach((k) => {
      if (k === 'class') node.className = attrs[k]; else if (k === 'text') node.textContent = attrs[k]; else node.setAttribute(k, attrs[k]);
    });
    if (kids) node.append(...kids);
    return node;
  }
  function minus() {
    const svg = UI.icon('plus');
    const path = doc.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', 'M5 12h14');
    ['viewBox:0 0 24 24', 'fill:none', 'stroke:currentColor', 'stroke-width:2', 'stroke-linecap:round'].forEach((x) => { const i = x.indexOf(':'); svg.setAttribute(x.slice(0, i), x.slice(i + 1)); });
    svg.replaceChildren(path);
    return svg;
  }
  const media = (q) => { try { return global.matchMedia(q).matches; } catch (e) { return false; } };
  const narrow = () => media('(max-width: 720px)');
  const wantsSaveData = () => { const c = global.navigator.connection; return !!(c && c.saveData); };

  // An address that is a file or a page, never a script.
  function safeUrl(url) {
    if (typeof url !== 'string' || !url) return '';
    try {
      const u = new global.URL(url, doc.baseURI);
      return /^(https?|blob):$/.test(u.protocol) || /^data:((image|video|audio)\/|application\/pdf)/i.test(url) ? url : '';
    } catch (e) { return ''; }
  }
  function cleanItem(raw) {
    const it = typeof raw === 'string' ? { src: raw } : raw || {};
    const src = safeUrl(it.src);
    const type = typeOf(it, src);
    if (!src && type !== 'view') return null;
    const text = (v) => (v === undefined || v === null ? '' : String(v));
    return {
      src, thumb: safeUrl(it.thumb), href: safeUrl(it.href) || src, name: text(it.name), alt: text(it.alt),
      type, video: type === 'video', mime: text(it.mime), size: it.size, note: text(it.note), poster: safeUrl(it.poster), sandbox: it.sandbox, render: it.render,
      width: Number(it.width) || 0, height: Number(it.height) || 0,
      loop: it.loop !== false,   // only false turns it off
      text: text(it.text).trim(), textLabel: text(it.textLabel), copyLabel: text(it.copyLabel),
      details: (Array.isArray(it.details) ? it.details : []).map((d) => [text(d.label), text(d.value)]), data: it.data
    };
  }

  // Copying a picture needs https (or localhost) and a browser that has ClipboardItem.
  const canCopyImage = () => !!(global.isSecureContext && global.navigator.clipboard && global.navigator.clipboard.write && global.ClipboardItem);
  async function copyImage(url) {
    let blob = null;
    // A strict policy forbids to fetch data: and blob:, but not to show them: those are drawn again.
    if (!/^(data|blob):/i.test(url)) {
      const res = await global.fetch(url, { credentials: 'same-origin' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      blob = await res.blob();
    }
    if (!blob || blob.type !== 'image/png') {
      // Browsers take only PNG on the clipboard: anything else is drawn again.
      const shown = blob || Object.assign(new global.Image(), { src: url });
      if (!blob) await shown.decode();
      const bmp = await global.createImageBitmap(shown);
      const c = doc.createElement('canvas');
      c.width = bmp.width; c.height = bmp.height;
      c.getContext('2d').drawImage(bmp, 0, 0);
      blob = await new Promise((done) => c.toBlob(done, 'image/png'));
    }
    await global.navigator.clipboard.write([new global.ClipboardItem({ 'image/png': blob })]);
  }

