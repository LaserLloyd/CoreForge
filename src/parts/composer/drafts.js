    /* ---- Each conversation has its own ----
       Text and quotes are kept on this device, under the key that draft() of the part chat uses, or where the app says (`drafts`,
       which may answer later); files wait in the page. */
    const boxes = new Map();
    let place = '', quotes = [], tray = null, timer = 0, changedHere = false, people = 0;
    const keep = (id) => UI.keep('ui-draft-' + id);
    const drafts = o.drafts === false ? { get() {}, set() {}, clear() {} } : o.drafts || { get: (id) => keep(id).get(), set: (id, what) => keep(id).set(what), clear: (id) => keep(id).clear() };
    const sorry = (e) => { global.console.error('UIComponents.composer: drafts', e); };
    const quiet = (work) => { try { const got = work(); return got && got.then ? got.then((x) => x, sorry) : got; } catch (e) { return sorry(e); } };
    const shape = (had) => { if (typeof had === 'string') had = { text: had }; return { text: had && typeof had.text === 'string' ? had.text : '', quotes: had && Array.isArray(had.quotes) ? had.quotes : [] }; };
    const read = (id) => { const had = id === '' ? null : quiet(() => drafts.get(id)); return had && had.then ? had.then(shape) : shape(had); };
    const store = (id, text, list) => { if (id === '') return; if (text.trim() || list.length) quiet(() => drafts.set(id, Object.assign({ text, at: Date.now() }, list.length && { quotes: list }))); else quiet(() => drafts.clear(id)); };
    // Only what changed here: a box that is still waiting for its draft, or another tab, must not empty it.
    const save = () => { global.clearTimeout(timer); if (!changedHere) return; changedHere = false; store(place, field.value, quotes); };
    const later = () => { changedHere = true; global.clearTimeout(timer); timer = global.setTimeout(save, 300); };
    const forget = (id) => { if (id === place) { global.clearTimeout(timer); changedHere = false; } if (id !== '') quiet(() => drafts.clear(id)); };
    global.addEventListener('pagehide', save); stops.push(() => { global.clearTimeout(timer); global.removeEventListener('pagehide', save); });

    function trayOf(id) {
      if (!boxes.has(id)) {
        const el = node('div', { class: 'ui-composer__tray' }), more = o.files === true ? {} : o.files || {};
        const box = { el, tray: null }; boxes.set(id, box); trays.append(el);
        box.tray = UI.attachments(el, { send: more.send, maxFiles: more.maxFiles, thumbs: more.thumbs, failed: more.failed, retry: more.retry, chip: more.chip, onRemove: (item) => {
          if (!tray.items.length && doc.activeElement === doc.body) field.focus({ preventScroll: true });       // the last cross went, and the focus with it
          if (more.onRemove) more.onRemove(item);
        }, onChange: (items) => {
          if (more.onChange) more.onChange(items, id);
          if (id !== place) return;
          if (waits && !items.some((x) => x.state === 'sending')) { waits = false; global.setTimeout(send, 0); }
          look();
        } });
        el.hidden = true;
      }
      return boxes.get(id).tray;
    }
    function go(id, first) {
      id = String(id);
      if (!first) { if (id === place) return; save(); }
      waits = false; chosen = []; menu.close();
      const was = boxes.get(place); if (was && was.tray.items.length) was.el.hidden = true; else if (was && !first) { was.tray.destroy(); was.el.remove(); boxes.delete(place); }
      place = id; tray = trayOf(id); boxes.get(id).el.hidden = !tray.items.length;
      const show = (had) => { quotes = had.quotes; showQuotes(); field.value = had.text; changed(); }, had = read(id);
      if (!had.then) { show(had); return; }
      show({ text: '', quotes: [] });
      had.then((x) => { if (id === place && root.isConnected && !field.value && !quotes.length && (x.text || x.quotes.length)) show(x); });      // never over what was typed meanwhile
    }
    // Somebody else is here now: nothing of anybody's stays in the page, and nothing is written for who left.
    function reset() {
      people++; global.clearTimeout(timer); changedHere = false;
      boxes.forEach((b) => { b.tray.destroy(); b.el.remove(); }); boxes.clear();
      go('', true);
    }
