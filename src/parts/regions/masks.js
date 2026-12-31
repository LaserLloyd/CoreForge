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
