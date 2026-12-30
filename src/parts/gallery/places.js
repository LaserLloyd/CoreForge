  /* ---- Where every tile goes (sums only) ------------------------------------
     places(ratios, { layout, width, size, gap, foot, shape }): ratios are width / height. Gives a box { x, y, w, h } for each,
     `foot` px of its height for the words under the picture, and the size of it all.
       square   even tiles in as many columns as fit, `shape` wide for 1 high
       rows     every picture whole, each row filled to the edge
       columns  every picture whole, each under the shortest column
       strip    one row that goes on sideways */
  function places(ratios, { layout, width, size, gap, foot = 0, shape = 1 }) {
    const boxes = [];
    // A very long or very high picture is cut a little: whole, it would be a line.
    const r = ratios.map((x) => Math.min(4, Math.max(.4, x || 1)));
    if (layout === 'strip') {
      let x = 0;
      r.forEach((k) => { const w = Math.round(size * k); boxes.push({ x, y: 0, w, h: size + foot }); x += w + gap; });
      return { boxes, width: Math.max(0, x - gap), height: r.length ? size + foot : 0 };
    }
    if (layout === 'rows') {
      let row = [], sum = 0, y = 0;
      const high = (n, of) => (width - gap * (n - 1)) / of;
      const flush = (h) => {
        let x = 0;
        row.forEach((i) => { const left = Math.round(x), right = Math.min(width, Math.round(x + r[i] * h)); boxes[i] = { x: left, y, w: right - left, h: Math.round(h) + foot }; x += r[i] * h + gap; });
        y += Math.round(h) + foot + gap; row = []; sum = 0;
      };
      for (let i = 0; i < r.length; i++) {
        row.push(i); sum += r[i];
        const h = high(row.length, sum);
        if (h > size) continue;
        // Full with this one, or without it: whichever comes nearer to the height asked for.
        const without = row.length > 1 ? high(row.length - 1, sum - r[i]) : Infinity;
        if (without - size < size - h) { row.pop(); i--; flush(without); } else flush(h);
      }
      if (row.length) flush(Math.min(size, high(row.length, sum)));
      return { boxes, width, height: Math.max(0, y - gap) };
    }
    const cols = Math.max(1, Math.round((width + gap) / (size + gap))), w = (width - gap * (cols - 1)) / cols;
    const left = (c) => Math.round(c * (w + gap)), wide = (c) => Math.round(c * (w + gap) + w) - left(c);
    if (layout === 'columns') {
      const ends = new Array(cols).fill(0);
      r.forEach((k) => { const c = ends.indexOf(Math.min(...ends)), h = Math.round(w / k) + foot; boxes.push({ x: left(c), y: ends[c], w: wide(c), h }); ends[c] += h + gap; });
      return { boxes, width, height: Math.max(0, Math.max(...ends) - gap) };
    }
    const h = Math.round(w / shape) + foot;
    r.forEach((k, i) => { const c = i % cols; boxes.push({ x: left(c), y: Math.floor(i / cols) * (h + gap), w: wide(c), h }); });
    return { boxes, width, height: r.length ? Math.ceil(r.length / cols) * (h + gap) - gap : 0 };
  }

  /* The tile an arrow leads to from tile `i`: 'next' and 'previous' in the order, 'up' and 'down' by what lies nearest that way. */
  function step(boxes, i, way) {
    if (way === 'next' || way === 'previous') { const n = i + (way === 'next' ? 1 : -1); return n >= 0 && n < boxes.length ? n : i; }
    const from = boxes[i], mid = from.x + from.w / 2;
    let best = i, least = Infinity;
    boxes.forEach((b, n) => {
      const gap = way === 'down' ? b.y - from.y - from.h : from.y - b.y - b.h;
      if (gap < 0) return;
      const off = Math.max(0, b.x - mid, mid - b.x - b.w), d = gap + 2 * off + Math.abs(b.x + b.w / 2 - mid) / 1000;
      if (d < least) { least = d; best = n; }
    });
    return best;
  }
