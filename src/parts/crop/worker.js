  /* ---- What takes long, away from the page: opening, sharp pieces, the finished picture, the mask. The same file runs as the
     worker. Where a worker may not run (the bundle on another host, a strict policy), the page does it, in strips. ---- */
  const WHITE = 'white', BLACK = 'black';     /* theme-lint: allow */
  const context = (c) => { const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; return g; };

  /** One stroke of the mask. Soft edges are the shadow of a line that itself lies beside the canvas. */
  function stroke(g, s, m) {
    const { width, height } = g.canvas;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.shadowBlur = 0; g.shadowOffsetX = 0; g.fillStyle = g.strokeStyle = WHITE;
    if (s.invert) { g.globalCompositeOperation = 'source-out'; g.fillRect(0, 0, width, height); return; }
    const k = Math.hypot(m[0], m[1]), aside = s.soft ? 2 * (width + height + s.size * k) : 0, p = s.points;
    g.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    if (s.soft) { g.shadowColor = WHITE; g.shadowBlur = .25 * s.size * s.soft * k; g.shadowOffsetX = aside; }
    g.setTransform(m[0], m[1], m[2], m[3], m[4] - aside, m[5]);
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = s.size * (1 - s.soft / 2);
    g.beginPath(); g.moveTo(p[0], p[1]);
    for (let n = 2; n < p.length - 2; n += 2) g.quadraticCurveTo(p[n], p[n + 1], (p[n] + p[n + 2]) / 2, (p[n + 1] + p[n + 3]) / 2);
    g.lineTo(p[p.length - 2] + .01, p[p.length - 1]);
    if (s.fill) { g.closePath(); g.fill(); if (!s.soft) return; }
    g.stroke();
  }

  function jobs() {
    let original = null;
    const rest = () => (global.document ? new Promise((ok) => setTimeout(ok)) : null);
    return {
      async open({ source, side }) {
        original = source instanceof global.ImageBitmap ? source : await global.createImageBitmap(source);
        const { width, height } = original, k = Math.min(1, side / Math.max(width, height));
        const small = await global.createImageBitmap(original, { resizeWidth: Math.max(1, Math.round(width * k)), resizeHeight: Math.max(1, Math.round(height * k)), resizeQuality: 'high' });
        return { width, height, small };
      },
      async piece({ x, y, w, h, k }) {
        const bitmap = await global.createImageBitmap(original, x, y, w, h, { resizeWidth: Math.max(1, Math.round(w * k)), resizeHeight: Math.max(1, Math.round(h * k)), resizeQuality: 'high' });
        return { x, y, w, h, bitmap };
      },
      async render({ s, width, height, type, quality, round }) {
        const W = original.width, H = original.height, kx = width / s.w, ky = height / s.h, k = Math.max(kx, ky), c = new OffscreenCanvas(width, height), g = context(c);
        // Much smaller: first a good small copy, then turned and cut.
        const from = k < .6 ? await global.createImageBitmap(original, { resizeWidth: Math.max(1, Math.round(W * k)), resizeHeight: Math.max(1, Math.round(H * k)), resizeQuality: 'high' }) : original;
        const jpeg = type === 'image/jpeg', m = place(s, 1, -s.x, -s.y);
        if (jpeg) { g.fillStyle = WHITE; g.fillRect(0, 0, width, height); }
        g.setTransform(m[0] * kx, m[1] * ky, m[2] * kx, m[3] * ky, m[4] * kx + width / 2, m[5] * ky + height / 2);
        g.drawImage(from, -W / 2, -H / 2, W, H);
        g.setTransform(1, 0, 0, 1, 0, 0);
        const t = matrixOf(s);
        for (let top = 0; t && top < height; top += 256) {
          const strip = g.getImageData(0, top, width, Math.min(256, height - top)), d = strip.data;
          for (let n = 0; n < d.length; n += 4) {
            const r = d[n], e = d[n + 1], b = d[n + 2];
            d[n] = t[0] * r + t[1] * e + t[2] * b + t[3]; d[n + 1] = t[4] * r + t[5] * e + t[6] * b + t[7]; d[n + 2] = t[8] * r + t[9] * e + t[10] * b + t[11];
          }
          g.putImageData(strip, 0, top);
          await rest();
        }
        if (round && !jpeg) { g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.ellipse(width / 2, height / 2, width / 2, height / 2, 0, 0, 7); g.fill(); }
        return c.convertToBlob({ type, quality });
      },
      /** white: painted is white, the rest black. black: the other way. clear: painted is see-through, the rest black. */
      async mask({ s, strokes, width, height, type, quality, as }) {
        const c = new OffscreenCanvas(width, height), g = context(c), k = width / s.w, m = place(s, k, width / 2 - k * s.x, height / 2 - k * s.y);
        for (const one of strokes) { stroke(g, one, m); await rest(); }
        g.setTransform(1, 0, 0, 1, 0, 0); g.shadowBlur = 0; g.shadowOffsetX = 0;
        const fill = (how, colour) => { g.globalCompositeOperation = how; g.fillStyle = colour; g.fillRect(0, 0, width, height); };
        if (as === 'clear') fill('source-out', BLACK);
        else { if (as === 'black') fill('source-in', BLACK); fill('destination-over', as === 'black' ? WHITE : BLACK); }
        return c.convertToBlob({ type, quality });
      }
    };
  }

  const FILE = global.document && global.document.currentScript && global.document.currentScript.src;
  if (!global.document) {
    const here = jobs();
    global.onmessage = async ({ data: [id, name, what] }) => {
      try { const out = await here[name](what); global.postMessage([id, out], [out.small, out.bitmap].filter(Boolean)); } catch (e) { global.postMessage([id, null, String((e && e.message) || e)]); }
    };
    return;
  }

  /** ask(name, what) gives a promise of the job's result, from the worker or from here. */
  function helper() {
    const waiting = new Map(), here = jobs();
    let worker = null, count = 0;
    const alone = () => { worker = null; waiting.forEach((w, id) => { waiting.delete(id); here[w.name](w.what).then(w.ok, w.no); }); };
    if (FILE) try {
      worker = new global.Worker(FILE);
      worker.onmessage = ({ data: [id, out, wrong] }) => { const w = waiting.get(id); if (!w) return; waiting.delete(id); if (wrong) w.no(new Error(wrong)); else w.ok(out); };
      worker.onerror = alone;
    } catch (e) { worker = null; }
    return {
      ask: (name, what) => new Promise((ok, no) => {
        if (!worker) { here[name](what).then(ok, no); return; }
        waiting.set(++count, { name, what, ok, no }); worker.postMessage([count, name, what]);
      }),
      end() { if (worker) worker.terminate(); waiting.clear(); }
    };
  }
