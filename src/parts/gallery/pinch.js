    /* ---- Two fingers change the size of the tiles ---- */
    if (o.pinch !== false) {
      let from = null;
      const apart = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) || 1;
      canvas.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && layout !== 'strip') { end(); from = { wide: apart(e), size }; } }, { passive: true });
      canvas.addEventListener('touchmove', (e) => {
        if (!from || e.touches.length !== 2) return;
        if (e.cancelable) e.preventDefault();
        const next = Math.round(Math.min(wide, Math.max(56, from.size * apart(e) / from.wide)));
        if (next === size) return;
        size = next;
        if (layout !== 'rows' && !UI.still()) glide();
        soon();
      }, { passive: false });
      const done = () => { if (from) { from = null; eaten = true; global.setTimeout(() => { eaten = false; }, 50); keep(); root.dispatchEvent(new CustomEvent('ui-gallery-size', { bubbles: true, detail: { size } })); } };
      ['touchend', 'touchcancel'].forEach((type) => canvas.addEventListener(type, done));
    }
