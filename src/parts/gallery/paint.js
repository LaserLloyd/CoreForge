    /* ---- Arranging: a place for every item, then the tiles near the window ---- */
    let foot = 0, wide = 0, frame = 0, due = 0;
    let index = new Map(), refocus = null;
    const byId = (id) => index.get(String(id));
    const recAt = (n) => { const el = n && n.closest && n.closest('.ui-gallery__tile'); return el && canvas.contains(el) ? byId(el.dataset.id) : null; };
    const rem = () => parseFloat(global.getComputedStyle(doc.documentElement).fontSize) || 16;

    function keyOf(it) { return typeof o.group === 'function' ? String(o.group(it)) : o.group ? dayOf(it.date, o.group) : ''; }
    function split() {
      const was = new Map(groups.map((g) => [g.key + g.nth, g])), count = {};
      groups = []; index = new Map(recs.map((r) => [r.id, r]));
      recs.forEach((r, n) => {
        r.n = n;
        const key = layout === 'strip' ? '' : keyOf(r.item);
        let g = groups[groups.length - 1];
        if (!g || g.key !== key) {
          count[key] = (count[key] || 0) + 1;
          g = Object.assign(was.get(key + count[key]) || {}, { key, nth: count[key], recs: [] });
          groups.push(g);
        }
        g.recs.push(r); r.group = g;
      });
      was.forEach((g) => { if (!groups.includes(g) && g.el) g.el.remove(); });
    }

    /** The places of all; what is at the top of the window stays there. */
    function arrange() {
      global.cancelAnimationFrame(due); due = 0;
      split();
      const W = view.clientWidth;
      if (!W) return;
      const anchor = onTop();
      wide = W;
      let y = 0, across = W;
      const head = 2.75 * rem(), flip = rtl();
      groups.forEach((g) => {
        const p = places(g.recs.map((r) => r.ratio), { layout, width: W, size, gap: o.gap, foot, shape: o.shape });
        g.head = g.key ? head : 0; g.y = y; g.h = g.head + p.height;
        if (layout === 'strip') across = p.width;
        const line = Math.max(across, p.width);
        g.recs.forEach((r, i) => { const b = p.boxes[i]; r.box = { x: flip ? line - b.x - b.w : b.x, y: y + g.head + b.y, w: b.w, h: b.h }; });
        y += g.h + (g.key ? 1.5 * o.gap : o.gap);
      });
      canvas.style.height = Math.max(0, y - o.gap) + 'px';
      canvas.style.width = layout === 'strip' ? across + 'px' : '';
      drawn.forEach((d) => { if (d.rec.box) put(d); });
      if (anchor) { const now = canvas.getBoundingClientRect().top + anchor.rec.box.y; if (Math.abs(now - anchor.top) > 1) scroller().scrollBy(0, now - anchor.top); }
      paint();
    }
    const soon = () => { if (!due) due = global.requestAnimationFrame(arrange); };
    function put({ el, face, rec }) {
      const g = rec.group, b = rec.box;
      Object.assign(el.style, { left: b.x + 'px', top: b.y - g.y - g.head + 'px', width: b.w + 'px', height: b.h + 'px' });
      face.style.height = b.h - foot + 'px';
    }

    /* ---- What can be seen ---- */
    let boxes = null;                  // everything around it that cuts or scrolls
    function around() {
      if (boxes) return boxes;
      boxes = [];
      for (let n = view.parentElement; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement) if (/auto|scroll|hidden|clip/.test(global.getComputedStyle(n).overflowY)) boxes.push(n);
      return boxes;
    }
    const scroller = () => around().find((n) => /auto|scroll/.test(global.getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1) || global;
    function eye() {
      const r = { left: 0, top: 0, right: global.innerWidth, bottom: global.innerHeight };
      around().concat(view).forEach((n) => { const b = n.getBoundingClientRect(); r.left = Math.max(r.left, b.left); r.right = Math.min(r.right, b.right); if (n !== view) { r.top = Math.max(r.top, b.top); r.bottom = Math.min(r.bottom, b.bottom); } });
      return r;
    }
    /** The first tile that is still partly in sight, once the top of the gallery has gone out of it. */
    function onTop() {
      if (layout === 'strip' || !recs.length || !recs[0].box) return null;
      const c = canvas.getBoundingClientRect(), from = eye().top - c.top;
      const rec = from > 0 && recs.find((r) => r.box && r.box.y + r.box.h > from);
      return rec ? { rec, top: c.top + rec.box.y } : null;
    }

    function group(g) {
      if (g.el) return g;
      g.list = node('div', { class: 'ui-gallery__list', role: 'list', 'aria-label': t('galleryLabel', host) });
      if (g.key) {
        const label = typeof o.group === 'function' ? (o.groupLabel ? o.groupLabel(g.key) : g.key) : dayName(g.key, o.group);
        g.title = node('h3', { class: 'ui-gallery__title', text: label });
        g.all = o.select && node('button', { class: 'ui-gallery__day', type: 'button', role: 'checkbox', 'aria-label': t('tablePick', host, { name: label }), on: { click: () => { const ids = g.recs.filter(can).map((r) => r.id); setChosen(ids, !ids.every((id) => chosen.has(id))); } } }, UI.icon('check', { size: 'sm' }));
        g.headEl = node('div', { class: 'ui-gallery__head' }, g.all, g.title);
        g.list.setAttribute('aria-label', label);
      }
      g.el = node('section', { class: 'ui-gallery__group' }, g.headEl, g.list);
      if (o.sort) sorting(g.list);
      return g;
    }

    /** Draw the tiles near what can be seen, and take away those that are far. */
    function paint() {
      frame = 0;
      if (!wide || mode !== 'ready') return;
      const c = canvas.getBoundingClientRect(), e = eye(), high = Math.max(200, e.bottom - e.top), side = layout === 'strip' ? wide : 0;
      const top = e.top - c.top - high * .75, bottom = e.bottom - c.top + high * .75, left = e.left - c.left - side, right = e.right - c.left + side;
      const near = (b) => b.y < bottom && b.y + b.h > top && b.x < right && b.x + b.w > left;
      const held = doc.activeElement && recAt(doc.activeElement);
      const want = recs.filter((r) => r.box && (near(r.box) || r === held || r === asked || (drawn.has(r.id) && drawn.get(r.id).el.hasAttribute('data-ui-held'))));
      const ids = new Set(want.map((r) => r.id));
      drawn.forEach((d, id) => { if (!ids.has(id)) drop(id); });
      let tall = foot;
      groups.forEach((g) => {
        const mine = g.recs.filter((r) => ids.has(r.id));
        if (!mine.length) { if (g.el) g.el.remove(); return; }
        group(g);
        Object.assign(g.el.style, { top: g.y + 'px', height: g.h + 'px' });
        g.list.style.top = g.head + 'px';
        if (g.el.parentNode !== canvas) { const after = groups.slice(groups.indexOf(g) + 1).find((x) => x.el && x.el.parentNode === canvas); canvas.insertBefore(g.el, after ? after.el : null); }
        let last = null;
        mine.forEach((r) => {
          let d = drawn.get(r.id);
          if (!d) { d = build(r); drawn.set(r.id, d); put(d); }
          const next = last ? last.nextSibling : g.list.firstChild;
          if (d.el !== next) { const focus = d.el.contains(doc.activeElement) && doc.activeElement; g.list.insertBefore(d.el, next); if (focus) focus.focus({ preventScroll: true }); }
          d.el.setAttribute('aria-posinset', r.n + 1); d.el.setAttribute('aria-setsize', far.total === undefined ? recs.length : far.total);
          if (d.foot) tall = Math.max(tall, d.foot.offsetHeight);
          last = d.el;
        });
      });
      if (refocus) { const r = byId(refocus.id) || recs[Math.min(refocus.n, recs.length - 1)], d = r && drawn.get(r.id); refocus = null; if (d && doc.activeElement === doc.body) d.face.focus({ preventScroll: true }); }
      stop();
      ends();
      // The words under the pictures have one height for all: that of the tallest so far.
      if (tall > foot) { foot = tall; arrange(); return; }
      if (o.source && !far.done && !far.busy && !far.failed && (layout === 'strip' ? right > c.width : bottom > c.height)) more();
    }
    const later = () => { if (!frame) frame = global.requestAnimationFrame(paint); };
    function drop(id) {
      const d = drawn.get(id);
      if (!d) return;
      const pic = d.el.querySelector('.ui-gallery__pic');
      if (pic && d.el.getAttribute('data-ui-state') === 'loading') pic.removeAttribute('src');      // scrolled past: not loaded for nothing
      if (d.el.contains(doc.activeElement)) refocus = { id, n: d.rec.n };
      d.el.remove(); drawn.delete(id);
    }
    /** Tab has one stop here: the tile used last, or the first in sight. The buttons of that tile come after it. */
    function stop() {
      const at = (active && drawn.get(active)) || [...drawn.values()].filter((d) => !d.rec.item.state).sort((a, b) => a.rec.n - b.rec.n)[0];
      drawn.forEach((d) => { const on = d === at; d.face.tabIndex = on ? 0 : -1; d.el.querySelectorAll('.ui-gallery__tool').forEach((b) => { b.tabIndex = on || d.rec.item.state ? 0 : -1; }); });
    }
    /** Bring one into sight, drawn even when it was far away. */
    let asked = null;
    function bring(r, focus) {
      if (!r.box) return null;
      asked = r; paint();
      const d = drawn.get(r.id);
      if (d) { d.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); if (focus) { active = r.id; d.face.focus({ preventScroll: true }); } }
      asked = null; paint();
      return drawn.get(r.id) || null;
    }

    /* ---- Buttons at the ends of a strip, for a mouse ---- */
    const nudge = (way) => node('button', { class: 'ui-gallery__nudge ui-gallery__nudge--' + way, type: 'button', tabindex: -1, hidden: true, 'aria-label': t(way === 'end' ? 'viewerNext' : 'viewerPrevious', host), on: { click: () => view.scrollBy({ left: (way === 'end' ? 1 : -1) * (rtl() ? -1 : 1) * wide * .8, behavior: UI.still() ? 'auto' : 'smooth' }) } }, UI.icon(way === 'end' ? 'chevron-right' : 'chevron-left'));
    const back = nudge('start'), on = nudge('end');
    root.append(back, on);
    function ends() {
      const room = view.scrollWidth - view.clientWidth, at = Math.abs(view.scrollLeft), strip = layout === 'strip';
      back.hidden = !strip || at < 2; on.hidden = !strip || at > room - 2;
    }

    /** Another layout or size: everything is measured anew. */
    function look() { root.setAttribute('data-layout', layout); foot = 0; boxes = null; [...drawn.keys()].forEach(drop); arrange(); }

    const onScroll = (e) => { if (e.target === doc || e.target === view || (e.target.contains && e.target.contains(root))) later(); };
    doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
    const eyes = new global.ResizeObserver(() => { boxes = null; if (view.clientWidth !== wide) arrange(); else later(); });
    // The page around it grows or shrinks, and the gallery is somewhere else without anybody having scrolled.
    [view, doc.body].forEach((n) => eyes.observe(n));
    const sight = new global.IntersectionObserver(() => later());
    sight.observe(root);
    const onSize = () => { boxes = null; later(); };
    global.addEventListener('resize', onSize);
    const spoke = () => { groups.forEach((g) => { if (g.el) g.el.remove(); g.el = null; g.headEl = null; }); look(); state(); drawBar(); };
    doc.addEventListener('ui-strings', spoke);
    const stops = [() => doc.removeEventListener('scroll', onScroll, { capture: true }), () => eyes.disconnect(), () => sight.disconnect(), () => global.removeEventListener('resize', onSize), () => doc.removeEventListener('ui-strings', spoke), () => { global.cancelAnimationFrame(frame); global.cancelAnimationFrame(due); }];
