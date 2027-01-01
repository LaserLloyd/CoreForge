  /* ---- The working picture made larger, to set its dots ----
     It changes what is seen while somebody works, never the character. The sums are the viewer's (src/parts/viewer/sums.js), written out here because the
     viewer with its styles and layers is 35 KB more to send, for an app that has no other use for it; tests/parts-maker.js holds them against each other. */

  const LEAST = 1, MOST = 8, NOTCH = 1.25, WHOLE = { s: 1, tx: 0, ty: 0 };
  /* Where the picture lies for a view: its middle moved by tx and ty, its size times s. */
  const laidAt = (v, r) => ({ left: r.left + r.width / 2 + v.tx - r.width * v.s / 2, top: r.top + r.height / 2 + v.ty - r.height * v.s / 2, width: r.width * v.s, height: r.height * v.s });
  /* zoomedAt(view, s, x, y, r): s times as large, and the place (x, y) of the screen stays where it is. r: the frame on the screen. */
  function zoomedAt(v, next, x, y, r) {
    const s = clamp(next, LEAST, MOST); if (s === LEAST) return WHOLE; const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return { s, tx: x - cx - (x - cx - v.tx) / v.s * s, ty: y - cy - (y - cy - v.ty) / v.s * s };
  }
  /* Nothing beside the picture is ever seen. */
  const keptIn = (v, w, h) => { const x = max(0, w * (v.s - 1) / 2), y = max(0, h * (v.s - 1) / 2); return { s: v.s, tx: clamp(v.tx, -x, x) || 0, ty: clamp(v.ty, -y, y) || 0 }; };
  /* Two fingers: as far apart as they are, and what was between them stays there. */
  function pinchedTo(v, r, from, to) { const at = zoomedAt(v, v.s * to.wide / (from.wide || 1), from.x, from.y, r); return at.s === LEAST ? WHOLE : { s: at.s, tx: at.tx + to.x - from.x, ty: at.ty + to.y - from.y }; }
  /* A box of the picture, in shares of it, as large as it goes and in the middle. */
  function framedTo([x0, y0, x1, y1], w, h, most = MOST) { const s = clamp(min(1 / max(.01, x1 - x0), 1 / max(.01, y1 - y0)), LEAST, max(LEAST, most)); return keptIn({ s, tx: (.5 - (x0 + x1) / 2) * w * s, ty: (.5 - (y0 + y1) / 2) * h * s }, w, h); }

  /* zoomer(o): { field, the frame; page, what is made larger; over, what lies on it and keeps its size: dots and lines; keys, the element whose keys count;
     changed(s), told at every step; face(), the box of the face; grip(), whether a dot is being dragged: 'pressed', 'moved' or ''; drop(), lets go of a pressed one; tapping() }. */
  function zoomer(o) {
    const { field, page, over } = o; let view = WHOLE, goal = WHOLE, anim = 0, w0 = 0, quiet = false, hand = null, last = null, wheelAt = -1e9, ours = false, scrolled = -1e9, closer = false; const down = new Map();
    const rect = () => { const b = field.getBoundingClientRect(); return { left: b.left, top: b.top, width: b.width, height: b.height }; };
    function lay(v) {
      view = v; const w = field.clientWidth, h = field.clientHeight; w0 = w || w0; page.style.transform = v.s === 1 ? '' : `translate(${v.tx}px, ${v.ty}px) scale(${v.s})`;
      over.style.inlineSize = over.style.blockSize = v.s * 100 + '%'; over.style.transform = v.s === 1 ? '' : `translate(${v.tx - w * (v.s - 1) / 2}px, ${v.ty - h * (v.s - 1) / 2}px)`; field.toggleAttribute('data-ui-zoomed', v.s > 1); o.changed(v.s);
    }
    /* Gone to in `ms`, or at once. A step in between keeps the same place under the pointer, because all three numbers go evenly. */
    function go(next, ms = 0) {
      const w = field.clientWidth, h = field.clientHeight; goal = keptIn(next, w, h); cancelAnimationFrame(anim); anim = 0; if (!ms || !w || UI.still() || doc.hidden) { lay(goal); return; }
      const from = view, to = goal, t0 = performance.now(), step = (now) => { const t = clamp((now - t0) / ms), k = 1 - (1 - t) ** 3, mix = (a, b) => a + (b - a) * k; anim = t < 1 ? requestAnimationFrame(step) : 0; lay(t < 1 ? { s: mix(from.s, to.s), tx: mix(from.tx, to.tx), ty: mix(from.ty, to.ty) } : to); }; anim = requestAnimationFrame(step);
    }
    const middleAt = (r) => [r.left + r.width / 2, r.top + r.height / 2];
    function by(times, at, ms = 160) { const r = rect(), [x, y] = at || middleAt(r); go(zoomedAt(goal, goal.s * times, x, y, r), ms); }
    const whole = () => go(WHOLE, 260), frame = (box, most, ms = 320) => go(framedTo(box, field.clientWidth, field.clientHeight, most), ms), face = () => { const box = o.face(); if (box) frame(box); };
    /* A place of the picture, in shares of it, is brought into view when it is not. */
    function reveal([x, y]) {
      const w = field.clientWidth, h = field.clientHeight, pad = min(28, w / 4), s = goal.s; if (s === 1) return; const X = w / 2 + goal.tx + (x - .5) * w * s, Y = h / 2 + goal.ty + (y - .5) * h * s, dx = clamp(X, pad, w - pad) - X, dy = clamp(Y, pad, h - pad) - Y; if (dx || dy) go({ s, tx: goal.tx + dx, ty: goal.ty + dy }, 120);
    }

    /* ---- Fingers and mouse: on a dot one drags the dot, beside it the picture; two zoom and move it, wherever they are ---- */
    const two = () => { const [a, b] = [...down.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, wide: hypot(a.x - b.x, a.y - b.y) || 1 }; };
    const still = () => { if (anim) { goal = view; cancelAnimationFrame(anim); anim = 0; } }, catches = (e) => { try { field.setPointerCapture(e.pointerId); } catch (x) { /* it moves without */ } };
    function press(e) {
      if (e.pointerType === 'mouse' && e.button > 1 || down.size > 1) return; if (!down.size) quiet = false; const grip = o.grip(); if (down.size && grip === 'moved') { e.stopPropagation(); return; }
      down.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (down.size === 2) { o.drop(); still(); e.preventDefault(); e.stopPropagation(); catches(e); quiet = true; last = null; hand = { kind: 'two', from: two(), view, r: rect() }; field.setAttribute('data-ui-held', ''); return; }
      if (e.target.closest('.ui-maker__dot, .ui-maker__trial')) return; still(); if (e.button === 1) e.preventDefault(); hand = { kind: 'one', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false };
    }
    function drag(e) {
      if (!down.has(e.pointerId)) return; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!hand) return;
      if (hand.kind === 'two') { if (down.size === 2) go(pinchedTo(hand.view, hand.r, hand.from, two())); return; }
      if (!hand.moved) { if (hypot(e.clientX - hand.x0, e.clientY - hand.y0) < 4) return; hand.moved = true; quiet = true; if (view.s > 1) { catches(e); field.setAttribute('data-ui-held', ''); } }
      if (view.s > 1) go({ s: view.s, tx: view.tx + e.clientX - hand.x, ty: view.ty + e.clientY - hand.y }); hand.x = e.clientX; hand.y = e.clientY;
    }
    function lift(e) {
      if (!down.delete(e.pointerId)) return; const was = hand; hand = null;
      /* One finger of two is up: the other goes on moving the picture. */
      if (was && was.kind === 'two' && down.size) { const [q] = down.values(); hand = { kind: 'one', x: q.x, y: q.y, x0: q.x, y0: q.y, moved: true }; return; }
      field.removeAttribute('data-ui-held'); if (!was || was.kind === 'two' || was.moved || e.type !== 'pointerup' || o.tapping() || e.button === 1) { last = null; return; }
      const now = { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (last && now.t - last.t < 320 && hypot(now.x - last.x, now.y - last.y) < 30) { last = null; if (view.s > 1) whole(); else by(2.5, [now.x, now.y], 240); } else last = now;
    }
    /* The wheel zooms about the pointer, and sideways moves. At full size it leaves the way down to the page, and a page on its way past is not held up. */
    function wheel(e) {
      const now = performance.now(), fresh = now - wheelAt > 220, hard = e.ctrlKey || e.metaKey, k = e.deltaMode === 1 ? 16 : 1, dx = e.deltaX * k, dy = e.deltaY * k; wheelAt = now; if (fresh) { ours = now - scrolled > 300; closer = goal.s > 1; } if (!ours && !hard) return;
      if (!hard && abs(dx) > abs(dy)) { if (goal.s > 1) { e.preventDefault(); go({ s: goal.s, tx: goal.tx - dx, ty: goal.ty - dy }); } return; }
      if (dy > 0 && goal.s === 1) { if (hard || closer) e.preventDefault(); return; } if (!dy) return; e.preventDefault(); closer = true;
      by(hard ? clamp(Math.exp(-dy * .01), 1 / 1.6, 1.6) : clamp(Math.exp(-dy * .002), 1 / NOTCH, NOTCH), [e.clientX, e.clientY], abs(dy) < 40 ? 0 : 140);
    }
    const WAYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    function key(e) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.defaultPrevented) return; const run = { '+': () => by(NOTCH), '=': () => by(NOTCH), '-': () => by(1 / NOTCH), 0: whole, f: face, F: face }[e.key], way = WAYS[e.key];
      if (run) run(); else if (way && e.target === field && !o.tapping() && goal.s > 1) go({ s: goal.s, tx: goal.tx - way[0] * 48, ty: goal.ty - way[1] * 48 }, 120); else return; e.preventDefault();
    }
    const held = (e) => { if (e.touches.length > 1) e.preventDefault(); }, passed = (e) => { if (e.target !== field) scrolled = performance.now(); }, straight = () => { field.scrollLeft = field.scrollTop = 0; };
    const heard = [[field, 'pointerdown', press, true], [field, 'pointermove', drag], [field, 'pointerup', lift], [field, 'pointercancel', lift], [field, 'wheel', wheel, { passive: false }], [field, 'touchstart', held, { passive: false }], [field, 'touchmove', held, { passive: false }], [field, 'scroll', straight], [o.keys, 'keydown', key], [global, 'scroll', passed, { passive: true, capture: true }]];
    heard.forEach(([n, type, f, how]) => n.addEventListener(type, f, how)); const eye = new global.ResizeObserver(() => { const w = field.clientWidth, was = w0; if (!w || w === was) return; const k = was ? w / was : 1; go({ s: goal.s, tx: goal.tx * k, ty: goal.ty * k }); }); eye.observe(field);
    return {
      whole, face, frame, reveal, by, to: go, get view() { return goal; }, get s() { return view.s; },
      /* The click that ends a pan or a pinch is no tap. */
      get quiet() { return quiet; },
      destroy() { cancelAnimationFrame(anim); eye.disconnect(); heard.forEach(([n, type, f, how]) => n.removeEventListener(type, f, how)); }
    };
  }
