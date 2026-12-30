    /* ---- The items: a list, or a source asked page after page ---- */
    let trouble = {}, turn = 0;
    const far = { done: !o.source, busy: false, failed: false, total: undefined, cursor: undefined, call: null };
    const same = (a, b) => { const keys = new Set([...Object.keys(a), ...Object.keys(b)]); return [...keys].every((k) => a[k] === b[k] || (a[k] && typeof a[k] === 'object' && !a[k].nodeType && k !== 'data' && JSON.stringify(a[k]) === JSON.stringify(b[k]))); };
    function record(item) {
      const it = typeof item === 'string' ? { src: item } : item;
      const known = it.width > 0 && it.height > 0;
      return { id: String(it.id === undefined ? it.src : it.id), item: it, type: typeOf(it), ratio: known ? it.width / it.height : 1, known };
    }
    /** What is new about an item; its tile is made again only when something is. */
    function renew(r, item) {
      const now = record(item);
      if (!same(r.item, now.item)) drop(r.id);
      Object.assign(r, now.known || r.item.src !== now.item.src ? now : { item: now.item, type: now.type });
      return r;
    }
    function set(list) {
      const was = new Map(recs.map((r) => [r.id, r]));
      const next = list.filter(Boolean).map((item) => { const r = record(item), old = was.get(r.id); was.delete(r.id); return old ? renew(old, r.item) : r; });
      const moved = recs.length && next.length && UI.still && !UI.still();
      was.forEach((r) => { drop(r.id); chosen.delete(r.id); });
      recs = next;
      if (moved) glide();
      mode = 'ready';
      state(); arrange(); drawBar();
    }
    /** Tiles that change their place glide there. */
    function glide() { canvas.setAttribute('data-ui-moving', ''); global.clearTimeout(glide.timer); glide.timer = global.setTimeout(() => canvas.removeAttribute('data-ui-moving'), 400); }
    function load(items) {
      const mine = ++turn, got = typeof items === 'function' ? new Promise((ok) => ok(items())) : items;
      if (!got || !got.then) { set(got || []); return; }
      if (!recs.length) { mode = 'loading'; state(); }
      got.then((list) => { if (mine === turn) set(list); }, (e) => {
        if (mine !== turn) return;
        global.console.error('UIComponents.gallery: items failed', e);
        mode = 'failed'; trouble = { details: e, retry: typeof items === 'function' ? () => load(items) : null }; state();
      });
    }

    /** source({ offset, limit, cursor, signal }) gives a list, or { items, total, next }. The end: nothing more, `next: null`, or the total reached. */
    async function more() {
      if (far.busy || far.done) return [];
      const call = far.call = new global.AbortController();
      far.busy = true; far.failed = false;
      if (!recs.length) mode = 'loading';
      state();
      let list = [];
      try {
        const got = await o.source({ offset: recs.length, limit: o.page || PAGE, cursor: far.cursor, signal: call.signal });
        if (call.signal.aborted) return [];
        list = Array.isArray(got) ? got : got.items;
        if (got.total !== undefined) far.total = got.total;
        far.cursor = got.next;
        far.done = !list.length || got.next === null || (far.total !== undefined ? recs.length + list.length >= far.total : got.next === undefined && list.length < (o.page || PAGE));
        far.busy = false;
        const ids = new Set(recs.map((r) => r.id));
        recs = recs.concat(list.map(record).filter((r) => !ids.has(r.id)));
        if (whole) recs.filter((r) => ids.has(r.id) === false && can(r)).forEach((r) => chosen.add(r.id));
        mode = 'ready'; state(); arrange(); if (whole) drawBar();
      } catch (e) {
        if (call.signal.aborted) return [];
        global.console.error('UIComponents.gallery: source failed', e);
        far.busy = false; far.failed = true;
        if (!recs.length) { mode = 'failed'; trouble = { details: e, retry: more }; }
        state();
      }
      return list;
    }
    function restart() {
      if (far.call) far.call.abort();
      Object.assign(far, { done: false, busy: false, failed: false, total: undefined, cursor: undefined });
      recs = []; mode = 'loading'; [...drawn.keys()].forEach(drop); arrange(); more();
    }

    /* ---- Nothing yet, nothing at all, and what went wrong ---- */
    const board = node('div', { class: 'ui-gallery__state' });
    root.prepend(board);
    function state() {
      const none = mode === 'ready' && !recs.length;
      view.hidden = mode !== 'ready' || none;
      board.hidden = !view.hidden;
      root.setAttribute('aria-busy', String(mode === 'loading'));
      if (mode === 'loading') board.replaceChildren(node('div', { class: 'ui-gallery__wait', role: 'status', style: { '--ui-gallery-size': size + 'px' } }, node('span', { class: 'ui-visually-hidden', text: t('viewerLoading', host) }), Array.from({ length: layout === 'strip' ? 6 : 12 }, () => node('span', { class: 'ui-skeleton' }))));
      else if (mode === 'failed') board.replaceChildren(UI.fault(trouble));
      else if (none) board.replaceChildren(typeof o.empty === 'string' ? UI.empty({ icon: 'image', title: o.empty }) : o.empty && o.empty.nodeType ? o.empty : UI.empty(o.empty || { icon: 'image', title: t('tableEmpty', host) }));
      else board.replaceChildren();
      tail.replaceChildren();
      if (mode === 'ready' && far.busy) tail.append(node('span', { class: 'ui-spinner', role: 'status', 'aria-label': t('viewerLoading', host) }));
      if (mode === 'ready' && far.failed) tail.append(node('span', { role: 'alert', text: t('galleryMoreFailed', host) }), node('button', { class: 'ui-btn ui-btn--sm', type: 'button', text: t('faultRetry', host), on: { click: more } }));
    }
