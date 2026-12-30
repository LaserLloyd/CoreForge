    /* ---- The mask. Strokes are kept as lines in the picture's own pixels, so they stay in their place when it is turned or
       cut afterwards, and come out sharp at any size. ---- */
    let brush = o.brush, soft = o.soft, erase = false, lasso = false, live = null, painted = null, under = null, spot = null;

    /** The strokes on a sheet as large as the copy on the screen; only new ones are drawn. */
    function sheetOf(strokes) {
      const k = picture.width / W, m = [k, 0, 0, k, picture.width / 2, picture.height / 2];
      const goesOn = painted && painted.of === picture && painted.strokes.length <= strokes.length && painted.strokes.every((s, n) => s === strokes[n]);
      if (!goesOn) { under = node('canvas', { width: picture.width, height: picture.height }); painted = { of: picture, strokes: [] }; }
      const g = under.getContext('2d');
      strokes.slice(painted.strokes.length).forEach((s) => stroke(g, s, m));
      painted.strokes = strokes;
      return { m, canvas: under };
    }
    let scratch = null;
    /** Slanted stripes, the accent and white: seen on a picture of any colour. */
    function stripes(g) {
      const side = Math.round(10 * (global.devicePixelRatio || 1)), tile = node('canvas', { width: side, height: side }), p = tile.getContext('2d'), look1 = global.getComputedStyle(veil);
      p.fillStyle = look1.color; p.fillRect(0, 0, side, side);
      p.fillStyle = look1.borderTopColor; p.beginPath(); [[0, 0], [side * .3, 0], [0, side * .3]].forEach(([x, y]) => p.lineTo(x, y)); p.fill();
      p.beginPath(); [[side, 0], [side, side * .3], [side * .3, side], [0, side]].forEach(([x, y]) => p.lineTo(x, y)); p.fill();
      return g.createPattern(tile, 'repeat');
    }
    function drawVeil() {
      veil.hidden = mode !== 'mask' || (!S.strokes.length && !live);
      if (veil.hidden) return;
      const base = sheetOf(S.strokes);
      let from = base.canvas;
      if (live) {
        if (!scratch || scratch.width !== from.width || scratch.height !== from.height) scratch = node('canvas', { width: from.width, height: from.height });
        const g = scratch.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0); g.shadowBlur = 0; g.shadowOffsetX = 0; g.globalCompositeOperation = 'copy'; g.drawImage(from, 0, 0);
        stroke(g, live, base.m); from = scratch;
      }
      const g = clean(veil);
      g.drawImage(from, -W / 2, -H / 2, W, H);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-in';
      g.fillStyle = stripes(g); g.fillRect(0, 0, veil.width, veil.height);
    }
    const spotAt = (x, y) => back(place(S, view.k, view.x, view.y), x, y).map((n) => Math.round(n * 10) / 10);
    function begin(x, y) { live = { size: brush / view.k, soft, erase, fill: lasso, points: spotAt(x, y) }; draw(); }
    function goOn(x, y) { if (live) { live.points.push(...spotAt(x, y)); draw(); } }
    function finish(name) { if (!live) return; const s = live; live = null; S = Object.assign({}, S, { strokes: S.strokes.concat(s) }); keep(name); draw(); }
    function invert() { S = Object.assign({}, S, { strokes: S.strokes.concat({ invert: true }) }); keep(); draw(); }
    function clear() { S = Object.assign({}, S, { strokes: [] }); keep(); draw(); }
    /** The ring shows where the brush is and how large. */
    function hover(x, y) {
      spot = x === undefined ? null : { x, y };
      ring.hidden = !spot || mode !== 'mask' || lasso;
      if (spot) Object.assign(ring.style, { left: `${x}px`, top: `${y}px`, width: `${brush}px`, height: `${brush}px` });
    }
