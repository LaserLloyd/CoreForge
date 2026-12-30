    /* ---- Keys ---- */

    function key(e) {
      if (dead || !size || e.isComposing) return false;
      if (e.target && e.target.closest && e.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return false;
      const k = e.key, mod = e.ctrlKey || e.metaKey, low = k.length === 1 ? k.toLowerCase() : k;
      if (g) { if (k === 'Escape') { cancel(); return true; } return false; }
      if (tool === 'draw' && open.length && ((mod && low === 'z' && !e.shiftKey) || k === 'Backspace' || k === 'Delete')) { open.pop(); press = null; draw(); return true; }
      if (mod && low === 'z') return step(e.shiftKey ? next : past, e.shiftKey ? past : next) || true;
      if (mod && low === 'y') return step(next, past) || true;
      if (mod && low === 'a') { picked = new Set(list.map((f) => f.id)); active = null; draw(); chosen(); return true; }
      if (mod && low === 'd') return duplicate() || true;
      if (mod && !k.startsWith('Arrow')) return false;
      if (tool) {
        if (k === 'Escape') { setTool(null); return true; }
        if (tool === 'draw' && k === 'Enter') { closeDraw(); return true; }
        if (tool === 'merge' && (k === 'Enter' || k === ' ')) { partner(list.find((x) => nodes.has(x.id) && nodes.get(x.id).g === doc.activeElement && !picked.has(x.id))); return true; }
        if (k === 'Delete' || k === 'Backspace') return true;
      }
      const simple = { n: square, d: () => setTool('draw'), l: () => setTool('lasso'), x: () => setTool('cut'), m: merge, g: () => even(), '0': () => zoomTo(1), '+': () => zoomTo(zoom * 1.25), '=': () => zoomTo(zoom * 1.25), '-': () => zoomTo(zoom / 1.25) }[low];
      if (simple && !e.altKey) { simple(); return true; }
      const f = list.find((x) => picked.has(x.id));
      if (!f) return false;
      const n = f.polygon.length;
      // S goes round the sides, C round the corners (with Shift the other way).
      if (low === 's' || low === 'c') {
        const kind = low === 's' ? 'side' : 'corner', from = active && active.id === f.id && active.kind === kind ? active.k : e.shiftKey ? 0 : -1;
        picked = new Set([f.id]); active = { id: f.id, kind, k: (from + (e.shiftKey ? -1 : 1) + n) % n };
        draw(); UI.announce(t(kind === 'side' ? 'framesSide' : 'framesCorner', host, { n: active.k + 1, total: n }), svg);
        return true;
      }
      if (k === 'Escape') { if (active) active = null; else picked = new Set(); draw(); chosen(); return true; }
      if (k === 'Insert' || low === 'p') { if (!active || active.kind !== 'side') return false; const a = f.polygon[active.k], b = f.polygon[(active.k + 1) % n], side = active.k; return commit(() => insert(f.id, side, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) !== null, 'corner') || true; }
      if ((k === 'Delete' || k === 'Backspace') && e.repeat) return true;     // a key held too long takes one thing away
      if (k === 'Delete' || k === 'Backspace') { if (active && active.kind === 'corner') dropCorner(f.id, active.k); else remove(); return true; }
      if (k === ' ') { if (nodes.has(f.id)) UI.menu(menuFor(), { at: nodes.get(f.id).g }); return true; }
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (!way) return false;
      const by = Math.max(1, Math.round(unit())) * (e.shiftKey ? 10 : 1), dx = way[0] * by, dy = way[1] * by;
      commit(() => {
        if (active && active.kind === 'corner') {
          const q = f.polygon.map((p, i) => (i === active.k ? [clamp(p[0] + dx, 0, W()), clamp(p[1] + dy, 0, H())] : p));
          if (sound(q)) swap(f.id, q);
        } else if (active || mod) {
          // With Ctrl the right and lower sides follow; with a side chosen, that one.
          const sideTo = active ? active.k : f.polygon.map((_p, i) => i).sort((x, y) => { const a = normal(f.polygon, x), b = normal(f.polygon, y); const v = way[0] ? 0 : 1; return b[v] - a[v]; })[0];
          const nn = normal(f.polygon, sideTo), q = moveSide(f.polygon, sideTo, dx * nn[0] + dy * nn[1], size).map((p) => [Math.round(p[0]), Math.round(p[1])]);
          if (sound(q)) swap(f.id, q);
        } else {
          const b = bounds(list.filter((x) => picked.has(x.id)).map((x) => x.polygon)), x = clamp(dx, -b[0], W() - b[2]), y = clamp(dy, -b[1], H() - b[3]), move2 = (q) => q.map((p) => [p[0] + x, p[1] + y]);
          if (!x && !y) return;
          list = list.map((v) => (picked.has(v.id) ? Object.assign({}, v, { polygon: move2(v.polygon), over: v.over.map(move2) }) : v));
        }
      }, 'nudge', [...picked].join() + (active ? active.kind + active.k : ''));
      return true;
    }
    const onKey = (e) => {
      if (bar.contains(e.target) && !['Escape', 'Delete'].includes(e.key) && !(e.ctrlKey || e.metaKey)) return;
      // Held over the picture, Space moves it; pressed for a moment, it opens the menu of the frame.
      if (e.key === ' ' && !g && !tool && (hot || space) && svg.contains(e.target)) { if (!space) { space = { at: Date.now() }; svg.style.cursor = 'grab'; } e.preventDefault(); return; }
      if (key(e)) { e.preventDefault(); e.stopPropagation(); }
    };
    const onKeyUp = (e) => {
      if (e.key !== ' ' || !space) return;
      const was = space;
      space = null; svg.style.cursor = cursor(hot);
      if (!was.used && Date.now() - was.at < 400 && host.contains(e.target)) key(e);
    };
    const onBlur = () => { space = null; press = null; pan = null; cancel(); svg.style.cursor = cursor(hot); };

