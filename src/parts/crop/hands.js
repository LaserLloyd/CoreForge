    /* ---- Mouse, fingers, wheel and keys. One moves the picture under the frame, an edge or a corner; two change the size;
       in the mask one paints and two come closer. ---- */
    const down = new Map();
    let hand = null, settling = 0;
    const at = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left - stage.clientLeft, y: e.clientY - r.top - stage.clientTop }; };
    const pair = () => { const [a, b] = [...down.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, wide: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
    const holding = (on) => { held = on; stage.toggleAttribute('data-ui-held', on); };
    /** Move the piece, or in the other tools the look at it. */
    function shift(dx, dy) {
      if (mode === 'crop') put({ x: S.x - dx / view.k, y: S.y - dy / view.k, whole: false }); else look = { s: look.s, x: look.x + dx, y: look.y + dy };
      aimed();
    }

    stage.addEventListener('pointerdown', (e) => {
      if (!S || !picture || (e.pointerType === 'mouse' && e.button > 1)) return;
      const p = at(e), grip = e.target.closest('[data-x], .ui-crop__line');
      down.set(e.pointerId, p);
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* a made-up event */ }
      e.preventDefault();
      (grip && grip.tabIndex === 0 ? grip : stage).focus({ preventScroll: true });
      global.cancelAnimationFrame(gliding); global.clearTimeout(settling);
      if (down.size === 2) { live = null; hover(); hand = { kind: 'pinch', from: pair(), s: S, v: view, l: look }; holding(true); return; }
      hand = grip === line ? { kind: 'line' } : grip ? { kind: 'edge', s: S, x: p.x, y: p.y, hx: Number(grip.dataset.x), hy: Number(grip.dataset.y) }
        : mode === 'mask' && e.button !== 1 ? { kind: 'paint' } : { kind: 'move' };
      holding(true);
      if (hand.kind === 'paint') { hover(p.x, p.y); begin(p.x, p.y); }
    });
    stage.addEventListener('pointermove', (e) => {
      const p = at(e), was0 = down.get(e.pointerId);
      if (mode === 'mask' && down.size < 2 && (e.pointerType !== 'touch' || was0)) hover(p.x, p.y);
      if (!was0 || !hand) return;
      down.set(e.pointerId, p);
      if (hand.kind === 'pinch') { if (down.size === 2) { const n = pair(); closer(n.wide / hand.from.wide, n.x, n.y, hand.from.x, hand.from.y, hand.s, hand.v, hand.l); } }
      else if (hand.kind === 'line') cut((100 * p.x) / stage.clientWidth);
      else if (hand.kind === 'move') shift(p.x - was0.x, p.y - was0.y);
      else if (hand.kind === 'edge') { S = Object.assign(stretch(hand.s, hand.hx, hand.hy, (p.x - hand.x) / view.k, (p.y - hand.y) / view.k, ratio(), W, H), { whole: false }); draw(); tell(); }
      else if (hand.kind === 'paint') { const list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (list.length ? list : [e]).forEach((c) => { const q = at(c); goOn(q.x, q.y); }); }
    });
    const up = (e) => {
      if (!down.delete(e.pointerId) || !hand) return;
      if (e.pointerType === 'touch') hover();
      if (hand.kind === 'pinch' && down.size) return;
      const { kind } = hand;
      hand = null; down.clear(); holding(false);
      if (kind === 'paint') finish(); else if (kind !== 'line') { keep(); glide(); }
    };
    ['pointerup', 'pointercancel'].forEach((name) => stage.addEventListener(name, up));
    stage.addEventListener('pointerleave', () => { if (!down.size) hover(); });
    stage.addEventListener('dblclick', (e) => { if (mode !== 'mask' && mode !== 'crop') { const p = at(e); if (look.s > 1) { look = { s: 1, x: 0, y: 0 }; glide(); } else closer(2.5, p.x, p.y); } });
    // On a page the wheel scrolls until Ctrl is held; in the dialog it comes closer.
    stage.addEventListener('wheel', (e) => {
      if (!S || !(o.wheel || e.ctrlKey)) return;
      e.preventDefault();
      const p = at(e);
      closer(within(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 16 : 1) * (e.ctrlKey ? .01 : .002)), .7, 1.4), p.x, p.y);
      keep('wheel');
    }, { passive: false });

    root.addEventListener('keydown', (e) => {
      if (!S || e.altKey) return;
      const letter = e.key.toLowerCase(), text = e.target.matches('input:not([type="range"]), select, textarea');
      if (e.ctrlKey || e.metaKey) {
        if (text || (letter !== 'z' && letter !== 'y')) return;
        if (letter === 'y' || e.shiftKey) redo(); else undo();
        e.preventDefault(); e.stopPropagation(); return;
      }
      if (text || !stage.contains(e.target)) return;
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], far = e.shiftKey ? 10 : 1, grip = e.target.dataset, w = stage.clientWidth, h = stage.clientHeight;
      let used = true;
      if (way && e.target === line) cut(split + (way[0] - way[1]) * far);
      else if (way && grip.edge) {
        // The look stays until the edge has come to rest.
        S = Object.assign(stretch(S, Number(grip.x), Number(grip.y), (way[0] * far * S.w) / 100, (way[1] * far * S.h) / 100, ratio(), W, H), { whole: false });
        keep('edge'); draw(); global.clearTimeout(settling); settling = global.setTimeout(glide, 700);
      } else if (way && mode === 'mask') {
        const from = spot || { x: w / 2, y: h / 2 }, x = within(from.x + way[0] * 4 * far, 0, w), y = within(from.y + way[1] * 4 * far, 0, h);
        hover(x, y); goOn(x, y);
      } else if (way) { shift(-way[0] * 4 * far, -way[1] * 4 * far); keep('arrows'); }
      else if (e.key === '+' || e.key === '=') { closer(1.1, w / 2, h / 2); keep('wheel'); }
      else if (e.key === '-') { closer(1 / 1.1, w / 2, h / 2); keep('wheel'); }
      else if (e.key === ' ' && mode === 'mask') { if (!live) { const p = spot || { x: w / 2, y: h / 2 }; hover(p.x, p.y); begin(p.x, p.y); } }
      else if ((e.key === '[' || e.key === ']') && mode === 'mask') { brush = within(brush * (e.key === ']' ? 1.15 : 1 / 1.15), 2, 300); if (spot) hover(spot.x, spot.y); tell(); }
      else if (letter === 'e' && mode === 'mask') { erase = !erase; tell(); }
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    });
    // Space held paints as long as it is held.
    root.addEventListener('keyup', (e) => { if (e.key === ' ' && live && !down.size) { e.preventDefault(); finish(); } });
    stage.addEventListener('blur', () => { if (live && !down.size) finish(); });
