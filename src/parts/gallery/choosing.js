    /* ---- Choosing: a tick, Ctrl, Shift, a long press, or a drag over several ---- */
    const chosen = new Set();
    let choosing = false, anchor = null, release = null;
    let whole = false;                 // all of a source, also what has not been loaded yet
    const can = (r) => !!o.select && !r.item.state;
    /** What is chosen, in words an app can send to its server. */
    const which = () => (whole ? { all: true, except: recs.filter((r) => can(r) && !chosen.has(r.id)).map((r) => r.id) } : { all: false, ids: [...chosen] });
    const picked = () => recs.filter((r) => chosen.has(r.id)).map((r) => r.item);
    const bar = node('div', { class: 'ui-gallery__bar', role: 'toolbar', hidden: true });
    root.append(bar);

    /** From here on a press chooses instead of opening. Escape, or Back on a phone, ends it. */
    function choose(on) {
      if (!o.select || on === choosing) return;
      choosing = on; root.toggleAttribute('data-ui-choosing', on);
      if (on && !press) hold();
      if (!on) { if (release) release(); release = null; anchor = null; whole = false; if (chosen.size) { chosen.clear(); heard(); } }
      drawn.forEach(marks); drawBar();
    }
    // On a phone Back ends it. Asked for once the finger is up: a browser skips what a page adds before that.
    function hold() { if (!release && (finger || global.matchMedia('(pointer: coarse)').matches)) release = UI.back(() => { release = null; choose(false); }); }
    function setChosen(ids, yes) {
      ids.forEach((id) => { const r = byId(id); if (r && can(r)) { if (yes) chosen.add(id); else chosen.delete(id); } });
      if (chosen.size && !choosing) choose(true);
      drawn.forEach(marks); drawBar(); heard();
    }
    const heard = () => { if (o.onSelect) o.onSelect(picked(), which()); root.dispatchEvent(new CustomEvent('ui-gallery-select', { bubbles: true, detail: Object.assign({ ids: [...chosen] }, which()) })); };
    function chooseAll() { whole = !!o.source && !far.done; setChosen(recs.map((r) => r.id), true); }
    const chooseNone = () => { whole = false; setChosen(recs.map((r) => r.id), false); };
    const toggle = (r) => { anchor = r.id; setChosen([r.id], !chosen.has(r.id)); if (!chosen.size) choose(false); };
    const between = (a, b) => recs.slice(Math.min(a.n, b.n), Math.max(a.n, b.n) + 1).filter(can).map((r) => r.id);
    const reach = (r) => { const from = byId(anchor) || r; if (!anchor) anchor = r.id; setChosen(between(from, r), true); };

    /** The app's actions, and Compare where the part is there and two of a kind are chosen. */
    function actions(items) {
      const mine = (typeof o.actions === 'function' ? o.actions(items) : o.actions || []).filter(Boolean);
      const two = UI.compare && o.compare !== false && items.length === 2 && UI.compare.fits(items[0], items[1]);
      return (two ? [{ id: 'compare', label: t('compareLabel', host), icon: 'columns', keep: true, run: () => { UI.compare.open({ items }); } }] : []).concat(mine);
    }
    function drawBar() {
      const n = chosen.size, items = picked();
      const acts = actions(items);
      bar.hidden = !choosing;
      if (!choosing) return;
      const all = recs.filter(can), full = n === all.length, left = whole ? which().except.length : 0;
      const count = !whole ? UI.formatNumber(n) : far.total === undefined ? `${UI.formatNumber(n)}+` : UI.formatNumber(far.total - left);
      const words = t('boardPicked', host, { count });
      const had = bar.contains(doc.activeElement) && doc.activeElement.dataset.act;
      bar.setAttribute('aria-label', words);
      bar.replaceChildren(
        node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon', type: 'button', 'data-act': 'end', 'aria-label': t('galleryEnd', host), title: t('galleryEnd', host), on: { click: () => choose(false) } }, UI.icon('x')),
        node('strong', { text: words }),
        node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', 'data-act': 'all', text: t(full ? 'selectNone' : 'selectAll', host), on: { click: () => (full ? chooseNone() : chooseAll()) } }),
        node('span', { class: 'ui-gallery__room' }),
        ...acts.map((a) => node('button', { class: 'ui-btn ui-btn--sm' + (a.danger ? ' ui-btn--danger' : ''), type: 'button', 'data-act': 'act-' + (a.id || a.label), disabled: a.disabled || !n, on: { click: (e) => act(a, e.currentTarget) } }, a.icon && UI.icon(a.icon), a.label)));
      if (had) { const b = [...bar.children].find((x) => x.dataset.act === had); if (b) b.focus(); }
    }
    /** run(items, gallery, which) of an action; a promise keeps its button busy, and choosing ends afterwards unless the action says `keep`. */
    function act(a, button) {
      if (button && button.getAttribute('aria-busy') === 'true') return;
      if (button) button.setAttribute('aria-busy', 'true');
      const free = () => { if (button) button.removeAttribute('aria-busy'); };
      new Promise((ok) => ok(a.run(picked(), me, which()))).then((got) => { free(); if (!a.keep && got !== false) choose(false); }, (e) => { free(); global.console.error('UIComponents.gallery: action failed', e); });
    }

    /* ---- The pointer ---- */
    let press = null, eaten = false, finger = false;
    /** The tile under the pointer, or the nearest one. */
    function nearest(x, y) {
      const c = canvas.getBoundingClientRect(), px = x - c.left, py = y - c.top;
      let best = null, least = Infinity;
      recs.forEach((r) => { if (!r.box) return; const b = r.box, d = Math.max(0, b.x - px, px - b.x - b.w) + 3 * Math.max(0, b.y - py, py - b.y - b.h); if (d < least) { least = d; best = r; } });
      return best;
    }
    function sweep() {
      const p = press, to = nearest(p.x, p.y);
      if (to && to !== p.to) {
        p.to = to;
        const ids = new Set(between(p.from, to));
        whole = p.whole && p.yes; chosen.clear(); p.before.forEach((id) => chosen.add(id));
        ids.forEach((id) => { if (p.yes) chosen.add(id); else chosen.delete(id); });
        setChosen([], true); if (!choosing) choose(true);
      }
      // At the edge of what can be seen it goes on by itself.
      const e = eye(), by = p.y < e.top + 48 ? -14 : p.y > e.bottom - 48 ? 14 : 0;
      if (by) scroller().scrollBy(0, by);
      if (layout === 'strip') { const side = p.x < e.left + 48 ? -14 : p.x > e.right - 48 ? 14 : 0; if (side) view.scrollLeft += side; }
      p.frame = global.requestAnimationFrame(sweep);
    }
    function begin(from) {
      const p = press;
      Object.assign(p, { on: true, from, to: null, yes: !chosen.has(from.id), before: [...chosen], whole });
      anchor = from.id;
      try { canvas.setPointerCapture(p.id); } catch (e) { /* a made-up event */ }
      sweep();
    }
    function end() {
      if (!press) return;
      global.clearTimeout(press.rest); global.cancelAnimationFrame(press.frame);
      if (press.on) { eaten = true; global.setTimeout(() => { eaten = false; }, 0); if (!chosen.size) choose(false); else hold(); }
      press = null;
    }
    canvas.addEventListener('pointerdown', (e) => {
      end();
      if (!o.select || (e.pointerType === 'mouse' && e.button) || e.target.closest('.ui-gallery__foot, .ui-gallery__head')) return;
      const r = recAt(e.target), touch = finger = e.pointerType === 'touch';
      // Where tiles are dragged to another place, a drag chooses only from a tick or from between them.
      if (o.sort && r && !e.target.closest('.ui-gallery__tick')) return;
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch, start: r };
      if (touch) press.rest = global.setTimeout(() => { if (press && r && can(r)) { begin(r); if (global.navigator.vibrate) global.navigator.vibrate(12); } }, 400);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!press || e.pointerId !== press.id) return;
      press.x = e.clientX; press.y = e.clientY;
      if (press.on || Math.hypot(press.x - press.x0, press.y - press.y0) < 8) return;
      if (press.touch) { end(); return; }                         // it scrolls
      const from = press.start && can(press.start) ? press.start : nearest(press.x0, press.y0);
      if (from) begin(from);
    });
    ['pointerup', 'pointercancel'].forEach((type) => canvas.addEventListener(type, end));
    canvas.addEventListener('touchmove', (e) => { if (press && press.on) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => { if (press && press.touch && o.select) e.preventDefault(); });
    canvas.addEventListener('click', (e) => {
      if (eaten) { eaten = false; e.preventDefault(); return; }
      const r = recAt(e.target), tick = e.target.closest('.ui-gallery__tick');
      if (!r || e.target.closest('.ui-gallery__foot') || r.item.state) return;
      active = r.id; stop();
      if (can(r) && e.shiftKey) reach(r);
      else if (can(r) && (tick || choosing || e.ctrlKey || e.metaKey)) toggle(r);
      else open(r, e);
    });
