    /* ---- Tools, and a drag on an empty place, which draws a frame ---- */

    let lastPoint = null;
    function toolDown(e, p) {
      if (tool === 'merge') { e.preventDefault(); svg.focus({ preventScroll: true }); partner(list.filter((f) => !picked.has(f.id) && inside(f.polygon, p)).sort((a, b) => area(a.polygon) - area(b.polygon))[0]); return; }
      if (tool === 'draw') {
        // The corner is set when the pointer lets go, so that two fingers can still zoom.
        e.preventDefault(); svg.focus({ preventScroll: true });   // the press moves no focus of its own now
        if (press) { if (e.pointerId !== press.id && e.pointerType === 'touch') { press = null; draw(); } return; }
        press = { id: e.pointerId, x: e.clientX, y: e.clientY, p: snapped(p, e) };
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* made up */ }
        return;
      }
      begin(e, { kind: 'none' }, p);
      open = [p];
      if (tool === 'find') { finish(); open = []; findAt(p); }
    }
    function pressUp(e) {
      if (e.pointerId !== press.id) return;
      const was = press, far = Math.hypot(e.clientX - was.x, e.clientY - was.y) > 12, p = far ? snapped(at(e), e) : was.p;
      press = null;
      if (e.type === 'pointercancel') { draw(); return; }
      if (!open.length && far) { if (add(box(was.p[0], was.p[1], p[0], p[1])) !== null) setTool(null); return; }      // from corner to corner
      if (open.length > 2 && (dist(open[0], p) < 12 * unit() || dist(open[open.length - 1], p) < 4 * unit())) { closeDraw(); return; }
      if (open.length < o.corners) open.push(p); else say(t('framesCorners', host, { count: o.corners }));
      draw();
    }
    function partner(f) {
      if (!f) return;
      picked = new Set([...picked, f.id]);
      setTool(null); merge();
    }
    function toolMove(e, p) {
      if (tool === 'lasso') { if (dist(open[open.length - 1], p) > 2 * unit()) open.push(p); }
      else if (tool === 'cut') open = [g.from, p];
      else {
        let v = p;
        if (!e.altKey) {
          guides = [];
          const sx = nearest(lines(0, new Set()), [p[0]]), sy = nearest(lines(1, new Set()), [p[1]]);
          v = [sx ? sx.v : p[0], sy ? sy.v : p[1]];
          if (sx) guides.push([0, sx.v, sx.gap]); if (sy) guides.push([1, sy.v, sy.gap]);
        }
        if (e.shiftKey) { const s = Math.max(Math.abs(v[0] - g.from[0]), Math.abs(v[1] - g.from[1])); v = [g.from[0] + Math.sign(v[0] - g.from[0] || 1) * s, g.from[1] + Math.sign(v[1] - g.from[1] || 1) * s]; }
        open = box(g.from[0], g.from[1], clamp(v[0], 0, W()), clamp(v[1], 0, H()));
        const b = bounds([open]);
        if (on.sizes) float(tip, e, Math.round(b[2] - b[0]) + ' × ' + Math.round(b[3] - b[1]));
      }
    }
    function toolUp() {
      const was = g, points = open, used = tool;
      finish(); open = [];
      if (!was.far) { if (!used) click({ kind: 'none', at: was.from }); draw(); return; }
      if (used === 'cut') { slice(points[0], points[1]); return; }
      let q = points;
      if (used === 'lasso') { let by = 2 * unit(); do { q = tidy(simplify(points.concat([points[0]]), by).slice(0, -1)); by *= 1.5; } while (q.length > o.corners); }
      if (used) setTool(null);
      add(q);
    }
    // An outline that cannot be used stays, to be put right with Ctrl+Z.
    function closeDraw() { if (open.length < 3) { say(t('framesThree', host)); return; } if (add(open) !== null) setTool(null); }
    async function findAt(p) {
      say(t('framesFinding', host));
      try { const q = await o.find([Math.round(p[0]), Math.round(p[1])]); if (dead) return; say(''); if (q && q.length > 2) { setTool(null); add(q); } else say(t('framesNotFound', host)); }
      catch (e) { global.console.error('UIComponents.frames: find failed', e); say(t('framesNotFound', host)); }
    }
    function setTool(name) {
      tool = tool === name ? null : name || null;
      open = []; press = null; hot = null; lastPoint = null;
      svg.style.cursor = cursor(null);
      say(tool ? t({ draw: 'framesDrawHelp', lasso: 'framesLassoHelp', cut: 'framesCutHelp', find: 'framesFindHelp', merge: 'framesMergeHelp' }[tool], host) : '');
      draw();
    }

    /* ---- What a frame can be told ---- */

    function add(polygon, data) {
      const q = tidy(forward(polygon.map((p) => [clamp(+p[0], 0, W()), clamp(+p[1], 0, H())])));
      if (!sound(q)) { say(t('framesBad', host)); draw(); return null; }
      const f = take(Object.assign({}, data, { polygon: q }));
      commit(() => { list = list.concat([f]); picked = new Set([f.id]); active = null; }, 'add');
      chosen();
      return place(f.id);
    }
    // A square where it covers the least of what is there already.
    function square() {
      const heights = polys().map((q) => { const b = bounds([q]); return Math.min(b[2] - b[0], b[3] - b[1]); });
      // Only where people are looking.
      const v = pane.getBoundingClientRect(), r = svg.getBoundingClientRect(), u = unit();
      let see = [clamp((v.left - r.left) * u, 0, W()), clamp((v.top - r.top) * u, 0, H()), clamp((v.right - r.left) * u, 0, W()), clamp((v.bottom - r.top) * u, 0, H())];
      if (see[2] - see[0] < o.min * 2 || see[3] - see[1] < o.min * 2) see = [0, 0, W(), H()];
      const w = see[2] - see[0], h = see[3] - see[1], s = Math.round(clamp(heights.length ? middle(heights) : Math.min(w, h) * 0.3, o.min * 2, Math.min(w, h) * 0.5));
      let best = null, least = Infinity;
      const seen = [(see[0] + see[2]) / 2, (see[1] + see[3]) / 2];
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
        const x = Math.floor(see[0] + (w - s) * i / 12), y = Math.floor(see[1] + (h - s) * j / 12);
        const covered = list.reduce((sum, f) => { const b = bounds([f.polygon]); return sum + Math.max(0, Math.min(b[2], x + s) - Math.max(b[0], x)) * Math.max(0, Math.min(b[3], y + s) - Math.max(b[1], y)); }, 0);
        const cost = covered + dist([x + s / 2, y + s / 2], seen) * 0.01;
        if (cost < least) { least = cost; best = [x, y]; }
      }
      return add(box(best[0], best[1], best[0] + s, best[1] + s));
    }
    function remove() {
      if (!picked.size) return false;
      const n = list.findIndex((f) => picked.has(f.id)), gone = picked;
      const ok = commit(() => { list = list.filter((f) => !gone.has(f.id)); picked = new Set(); }, 'remove');
      const f = list[Math.min(n, list.length - 1)];
      if (ok && f && nodes.has(f.id) && doc.activeElement === svg) nodes.get(f.id).g.focus({ preventScroll: true });
      say(t('framesGone', host)); chosen();
      return ok;
    }
    function merge() {
      const all = list.filter((f) => picked.has(f.id));
      if (tool === 'merge') { setTool(null); return false; }
      if (!all.length || list.length < 2) { say(t('framesNothing', host)); return false; }
      if (all.length < 2) { setTool('merge'); return false; }               // the next frame pressed is the other one
      const q = join(all.map((f) => f.polygon), widest());
      if (!q) { say(t('framesApart', host)); return false; }
      if (!sound(q)) { say(t('framesBad', host)); return false; }
      const one = Object.assign({}, all[0], { polygon: q, over: all.flatMap((f) => f.over) });
      const ok = commit(() => { list = list.filter((f) => f === all[0] || !picked.has(f.id)).map((f) => (f === all[0] ? one : f)); picked = new Set([one.id]); active = null; }, 'merge');
      chosen();
      return ok;
    }
    // Every frame the stroke crosses; where it crosses selected ones, only those.
    function slice(a, b) {
      let done = 0;
      const parted = (f) => { const parts = cut(f.polygon, a, b, 10 * unit()); return parts && parts.every(sound) ? readingOrder(parts, o.reading).map((i) => parts[i]) : null; };
      const only = list.some((f) => picked.has(f.id) && parted(f));
      commit(() => {
        list = list.flatMap((f) => {
          if (only && !picked.has(f.id)) return [f];
          const parts = parted(f);
          if (!parts) return [f];
          done++;
          // What stuck out of the frame goes with the piece it touches.
          const mine = parts.map(() => []);
          f.over.forEach((v) => { const m = bounds([v]), c = [(m[0] + m[2]) / 2, (m[1] + m[3]) / 2]; let k = parts.findIndex((q) => inside(q, c)); if (k < 0) { const d = parts.map((q) => Math.min(...q.map((p, i) => onSide(p, q[(i + 1) % q.length], c).d))); k = d.indexOf(Math.min(...d)); } mine[k].push(v); });
          return parts.map((q, i) => (i ? Object.assign(take({ polygon: q }), { over: mine[i] }) : Object.assign({}, f, { polygon: q, over: mine[0] })));
        });
      }, 'split');
      if (done) { setTool(null); chosen(); } else say(t('framesCutMiss', host));
      return done > 0;
    }
    function halve(axis) {
      const f = list.find((x) => picked.has(x.id));
      if (!f || picked.size !== 1) return false;
      const b = bounds([f.polygon]), m = (b[axis] + b[axis + 2]) / 2;
      if (!cut(f.polygon, ...(axis ? [[b[0] - 1, m], [b[2] + 1, m]] : [[m, b[1] - 1], [m, b[3] + 1]]), 10 * unit())) return false;
      return axis ? slice([b[0] - 1, m], [b[2] + 1, m]) : slice([m, b[1] - 1], [m, b[3] + 1]);
    }
    // Back to a plain box.
    const straighten = () => commit(() => { list = list.map((f) => (picked.has(f.id) ? Object.assign({}, f, { polygon: box(...bounds([f.polygon])) }) : f)); active = null; }, 'shape');
    // Every gap as wide as the usual one, each side going half the way.
    function even(width) {
      const want = width || gutter();
      if (!want) { say(t('framesNoGap', host)); return false; }
      const by = new Map();
      pairs().filter((p) => p.gap > 0.5).forEach((p) => [[p.a, p.i], [p.b, p.j]].forEach(([f, s]) => { const k = f + ':' + s; if (!by.has(k)) by.set(k, []); by.get(k).push((p.gap - want) / 2); }));
      const ok = commit(() => {
        const out = list.slice();
        by.forEach((d, k) => { const [f, s] = k.split(':').map(Number); const q = moveSide(out[f].polygon, s, d.reduce((x, y) => x + y, 0) / d.length, size).map((p) => [Math.round(p[0]), Math.round(p[1])]); if (sound(q) && q.some((p, i) => dist(p, out[f].polygon[i]) >= 0.5)) out[f] = Object.assign({}, out[f], { polygon: q }); });
        list = out;
      }, 'even');
      say(t(ok ? 'framesEvenDone' : 'framesEvenAlready', host, { count: Math.round(want) }));
      return ok;
    }

