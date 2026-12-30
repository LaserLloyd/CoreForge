    /* ---- What lies under the pointer ---- */

    // { kind: 'corner' | 'side' | 'gap' | 'inside' | 'none', id, k, at }
    function under(p, touch, sides) {
      const u = unit(), zone = (touch ? 22 : 9) * u, one = picked.size === 1 ? [...picked][0] : null;
      let best = null, least = Infinity;
      list.forEach((f) => {
        if (touch && !picked.has(f.id)) return;                            // a finger scrolls the page, unless this frame was tapped
        const b = bounds([f.polygon]);
        if (p[0] < b[0] - zone || p[0] > b[2] + zone || p[1] < b[1] - zone || p[1] > b[3] + zone) return;
        // Inside a small frame there is always room left to take hold of the frame itself.
        const z = inside(f.polygon, p) ? Math.min(zone, Math.min(b[2] - b[0], b[3] - b[1]) / 4) : zone;
        const bonus = f.id === one ? 3 * u : 0;
        f.polygon.forEach((a, k) => {
          const dc = dist(a, p), s = onSide(a, f.polygon[(k + 1) % f.polygon.length], p);
          if (dc <= z * 1.2 && dc - 5 * u - bonus < least) { least = dc - 5 * u - bonus; best = { kind: 'corner', id: f.id, k, at: a }; }
          if (s.d <= z && s.d - bonus < least) { least = s.d - bonus; best = { kind: 'side', id: f.id, k, at: s.at }; }
        });
      });
      if (!touch && on.gaps && !(best && best.kind === 'corner')) {
        // The middle of the gap between two frames belongs to both.
        const hit = pairs().find((q) => {
          if (q.gap < 12 * u) return false;
          const s = list[q.a].polygon[q.i], e = list[q.a].polygon[(q.i + 1) % list[q.a].polygon.length], v = unitOf(s, e), n = normal(list[q.a].polygon, q.i);
          const along = (p[0] - s[0]) * v[0] + (p[1] - s[1]) * v[1], out = (p[0] - s[0]) * n[0] + (p[1] - s[1]) * n[1];
          return along >= q.from && along <= q.to && out > q.gap * 0.33 && out < q.gap * 0.67;
        });
        if (hit && !sides) return { kind: 'gap', id: list[hit.a].id, k: hit.i, at: p };
        if (hit) {                                  // where one side is meant, the nearer one
          const side = (f, k) => Object.assign(onSide(f.polygon[k], f.polygon[(k + 1) % f.polygon.length], p), { kind: 'side', id: f.id, k });
          return [side(list[hit.a], hit.i), side(list[hit.b], hit.j)].sort((x, y) => x.d - y.d)[0];
        }
      }
      if (best) return best;
      const holding = list.filter((f) => inside(f.polygon, p)).sort((x, y) => area(x.polygon) - area(y.polygon));
      // The smallest one, so an inset in a selected frame is taken hold of itself; but several selected
      // frames move together, and one reached by clicking through the others is the one that is meant.
      const f = holding.find((x) => picked.has(x.id) && (picked.size > 1 || x.id === through)) || holding[0];
      return f ? { kind: 'inside', id: f.id, at: p, others: holding.map((x) => x.id) } : { kind: 'none', at: p };
    }
    const arrows = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];
    function cursor(h) {
      if (tool) return tool === 'merge' ? 'pointer' : 'crosshair';
      if (space) return 'grab';
      if (h && h.kind === 'none' && suggested(h.at) >= 0) return 'pointer';
      if (!h || h.kind === 'none') return on.sketch ? 'crosshair' : 'default';
      if (h.kind === 'inside') return 'move';
      if (h.kind === 'corner') return 'pointer';
      const n = normal(find(h.id).polygon, h.k), way = Math.round(Math.atan2(n[1], n[0]) / (Math.PI / 4));
      if (h.kind === 'gap') return way % 4 === 0 ? 'col-resize' : 'row-resize';
      return arrows[((way % 4) + 4) % 4];
    }

    /* ---- Snapping: to the other frames, the edge of the picture, and an even gap ---- */

    function lines(axis, but) {
      const out = on.snapEdges ? [{ v: 0 }, { v: size[axis] }] : [], gap = on.snapGaps && (g ? g.gap : gutter());
      if (!gap && !on.snapFrames) return out;
      list.forEach((f) => {
        if (but.has(f.id)) return;
        f.polygon.forEach((a, k) => {
          const b = f.polygon[(k + 1) % f.polygon.length];
          if (Math.abs(a[axis] - b[axis]) > 1.5 || dist(a, b) < o.min) return;
          const n = normal(f.polygon, k)[axis];
          if (on.snapFrames) out.push({ v: a[axis] });
          if (gap) out.push({ v: a[axis] + Math.sign(n) * gap, gap: true });
        });
      });
      return out;
    }
    function nearest(cands, values) {
      const most = o.snap * unit();
      let best = null;
      cands.forEach((c) => values.forEach((v) => { const d = c.v - v; if (Math.abs(d) <= most && (!best || Math.abs(d) < Math.abs(best.d) - (best.gap ? 0 : EPS))) best = { d, v: c.v, gap: c.gap }; }));
      return best;
    }

    function snapped(p, e) {
      if (e.altKey) return p;
      const x = nearest(lines(0, new Set()), [p[0]]), y = nearest(lines(1, new Set()), [p[1]]);
      return [x ? clamp(x.v, 0, W()) : p[0], y ? clamp(y.v, 0, H()) : p[1]];
    }

