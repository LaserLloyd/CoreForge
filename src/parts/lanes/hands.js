    /* ---- Mouse, finger and keys ----
       The dragging is that of the part lists. Folded lanes, and on a phone the names above, take a card too. */
    function sorts(id, list) {
      return UI.sortable(list, {
        group: own, items: ':scope > .ui-lanes__item', id: (li) => li.dataset.id, name: (li) => (cardOf(li.dataset.id) || {}).title || '',
        onto: `#${own} .ui-lanes__lane[data-ui-folded], #${own} .ui-lanes__tab`, filter: (_li, n) => n.classList.contains('ui-lanes__cards') || n.dataset.lane !== id,
        onDrop: (e) => { move(e.id, e.target.dataset.lane); },
        onChange: (e) => { if (e.to === list) move(e.id, id, e.index); }
      });
    }
    let pressed = null;           // the pointer is followed by the list from the press on, so the click names the list
    const itemAt = (n) => { const li = n.closest && n.closest('.ui-lanes__item'); return li && root.contains(li) ? li.dataset.id : null; };
    root.addEventListener('pointerdown', (e) => { pressed = itemAt(e.target); }, true);
    root.addEventListener('pointerup', () => { if (doc.documentElement.hasAttribute('data-ui-dragging')) look(); }, true);
    const click = (e, run) => {
      const id = itemAt(e.target) || (e.target.classList.contains('ui-lanes__cards') ? pressed : null);
      if (!id || e.target.closest('button, a[href], input, textarea, select, label, summary, [contenteditable]')) return;
      focus(id); run(id);
    };
    root.addEventListener('click', (e) => click(e, (id) => { if (o.onOpen) opens(id); }));
    root.addEventListener('dblclick', (e) => click(e, (id) => { if (!o.onOpen && !o.readOnly) rename(id); }));
    root.addEventListener('focusin', (e) => { const id = itemAt(e.target); if (id) { const lane = holder(id); if (lane && current.get(lane.id) !== id) { current.set(lane.id, id); stopsAt(lane); } } });

    root.addEventListener('keydown', (e) => {
      if (composing(e) || e.target.closest('input, textarea, select, [contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey, low = e.key.toLowerCase(), id = itemAt(e.target), done = () => { e.preventDefault(); e.stopPropagation(); };
      if (mod && !e.altKey && (low === 'z' || low === 'y') && !o.readOnly) { done(); if (low === 'y' || e.shiftKey) redo(); else undo(); return; }
      if (!id || mod || (!e.altKey && e.target !== drawn.get(id).box)) return;
      const lane = holder(id), i = lane.cards.findIndex((c) => c.id === id), rtl = global.getComputedStyle(root).direction === 'rtl';
      const side = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key];
      if (side) {
        // The next lane that is open; without Alt the next that has a card to stand on.
        let n = all.indexOf(lane) + side;
        while (all[n] && ((shut.has(all[n].id) && !narrow) || (!e.altKey && !all[n].cards.length))) n += side;
        done(); if (!all[n]) return;
        if (!e.altKey) focus(all[n].cards[Math.min(i, all[n].cards.length - 1)].id); else if (!o.readOnly) { move(id, all[n].id, i); focus(id); }
        return;
      }
      const last = lane.cards.length - 1, to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: last }[e.key];
      if (to !== undefined) { done(); if (to < 0 || to > last) return; if (!e.altKey) focus(lane.cards[to].id); else if (!o.readOnly) { move(id, lane.id, to); focus(id); } return; }
      if (e.altKey) return;
      if (e.key === 'Enter' || e.key === ' ') { done(); opens(id); } else if (o.readOnly) return;
      else if (e.key === 'F2') { done(); rename(id); } else if (e.key === 'Delete' || e.key === 'Backspace') { done(); remove(id); }
    }, true);

    let frame = 0;
    strip.addEventListener('scroll', () => {
      if (!narrow || frame) return;
      frame = global.requestAnimationFrame(() => {
        frame = 0; if (!narrow) return;
        const s = strip.getBoundingClientRect(), mid = s.left + s.width / 2, off = (l) => { const r = columns.get(l.id).el.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - mid); };
        const near = all.slice().sort((a, b) => off(a) - off(b))[0];
        if (near && near.id !== at) { at = near.id; marks(); keep(); columns.get(at).tab.scrollIntoView({ block: 'nearest', inline: 'center' }); }
      });
    }, { passive: true });
    const words = () => { drawn.forEach((d) => { d.card = null; }); draw(); };
    doc.addEventListener('ui-strings', words);
    const sizes = global.ResizeObserver && new global.ResizeObserver(() => { if ((root.clientWidth > 0 && root.clientWidth < o.narrow) !== narrow) draw(); });
    if (sizes) sizes.observe(root);
    // A long press is for dragging; a finger has the button on the card.
    const stopMenu = UI.contextMenu(root, (e, n) => { const id = itemAt(n) || (n.classList.contains('ui-lanes__cards') ? itemAt(doc.elementFromPoint(e.clientX, e.clientY) || n) : null); if (!id || e.pointerType === 'touch') return null; focus(id); return menuOf(id); });
    const stops = [stopMenu, () => { if (sizes) sizes.disconnect(); doc.removeEventListener('ui-strings', words); global.cancelAnimationFrame(frame); }];
