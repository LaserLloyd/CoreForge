    /* ---- The keyboard ---- */
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && choosing && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); choose(false); return; }
      const face = e.target.classList.contains('ui-gallery__face') ? e.target : null, r = face && recAt(face);
      if (!r || e.altKey) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && o.select) { e.preventDefault(); setChosen(recs.map((x) => x.id), true); return; }
      const a = choosing && chosen.size && [].concat(typeof o.actions === 'function' ? o.actions(picked()) : o.actions || []).find((x) => x && x.key === e.key);
      if (a) { e.preventDefault(); act(a); return; }
      if (e.ctrlKey || e.metaKey) return;
      if (e.key === 'Enter' || (e.key === ' ' && !can(r))) { e.preventDefault(); if (!r.item.state) open(r, e); return; }
      if (e.key === ' ') { e.preventDefault(); if (e.shiftKey) reach(r); else toggle(r); return; }
      const all = recs.map((x) => x.box), flip = rtl(), screen = Math.max(200, eye().bottom - eye().top);
      const way = { ArrowRight: flip ? 'previous' : 'next', ArrowLeft: flip ? 'next' : 'previous', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
      let to = -1;
      if (way) to = step(all, r.n, way);
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = recs.length - 1;
      else if (e.key === 'PageDown' || e.key === 'PageUp') { const down = e.key === 'PageDown', from = r.box.y; to = r.n; while (Math.abs(all[to].y - from) < screen * .8) { const n = step(all, to, down ? 'down' : 'up'); if (n === to) break; to = n; } }
      if (to < 0) return;
      e.preventDefault();
      if (e.shiftKey && o.select) { if (!anchor) anchor = r.id; const from = byId(anchor) || r; chosen.clear(); setChosen(between(from, recs[to]), true); }
      bring(recs[to], true);
    });
    canvas.addEventListener('focusin', (e) => { const r = recAt(e.target); if (r && active !== r.id) { active = r.id; stop(); } });

    /* ---- Opening: the viewer with the same order, out of the tile and back into it ---- */
    function open(r, event) {
      if (o.onOpen && o.onOpen(r.item, event) === false) return null;
      const list = recs.filter((x) => !x.item.state && (x.item.src || x.item.render));
      const give = (x) => Object.assign({}, x.item, { type: x.type, data: x.item.data === undefined ? x.item : x.item.data, thumb: seen.has(smallOf(x)) ? smallOf(x) : x.item.thumb });
      let last = r;
      const dialog = UI.viewer(Object.assign({}, o.viewer, {
        items: list.map(give), index: list.indexOf(r),
        origin: (item, i) => { const d = bring(list[i]); return d ? d.face : null; },
        onShow(i, item) {
          last = list[i];
          if (o.viewer && o.viewer.onShow) o.viewer.onShow(i, item);
          // Near the end of what is here, the next page is asked for.
          if (i > list.length - 6 && !far.done) more().then((got) => { const now = recs.slice(-got.length).filter((x) => got.length && (x.item.src || x.item.render) && !list.includes(x)); if (now.length && dialog && dialog.add) { list.push(...now); dialog.add(now.map(give)); } });
        },
        onClose(i, item) { if (recs.includes(last)) bring(last, true); if (o.viewer && o.viewer.onClose) o.viewer.onClose(i, item); }
      }));
      return dialog;
    }

    /* ---- Dragging tiles to another place (part lists) ---- */
    function sorting(list) {
      if (!UI.sortable) { global.console.error('UIComponents.gallery: sort needs the part lists'); return; }
      UI.sortable(list, {
        items: '.ui-gallery__tile', id: (el) => el.dataset.id, name: (el) => { const r = byId(el.dataset.id); return r ? labelOf(r) : ''; },
        selected: () => [...drawn.values()].filter((d) => chosen.has(d.rec.id)).map((d) => d.el),
        onChange({ item, ids }) {
          // Only the tiles near the window are in the page, so the new place is read from the neighbour.
          const moving = recs.filter((r) => (ids.length > 1 ? chosen.has(r.id) : r.id === ids[0])), rest = recs.filter((r) => !moving.includes(r));
          let n = item.nextElementSibling; while (n && moving.some((r) => r.id === n.dataset.id)) n = n.nextElementSibling;
          let p = item.previousElementSibling; while (p && moving.some((r) => r.id === p.dataset.id)) p = p.previousElementSibling;
          const at = n ? rest.findIndex((r) => r.id === n.dataset.id) : p ? rest.findIndex((r) => r.id === p.dataset.id) + 1 : rest.length;
          const was = recs.map((r) => r.id).join('\n');
          recs = rest.slice(0, at).concat(moving, rest.slice(at));
          if (!UI.still()) glide();
          arrange();
          if (o.onOrder && was !== recs.map((r) => r.id).join('\n')) o.onOrder({ ids: moving.map((r) => r.id), index: at, order: recs.map((r) => r.id) });
        }
      });
    }
