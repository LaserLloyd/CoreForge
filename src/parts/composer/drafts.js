    /* ---- Each conversation has its own ----
       Text and quotes are kept on this device, under the key that draft() of the part chat uses; files wait in the page. */
    const boxes = new Map();
    let place = '', quotes = [], tray = null, timer = 0;
    const keep = (id) => UI.keep('ui-draft-' + id);
    const read = (id) => { const had = id === '' ? null : keep(id).get(); return { text: had && typeof had.text === 'string' ? had.text : '', quotes: had && Array.isArray(had.quotes) ? had.quotes : [] }; };
    const store = (id, text, list) => { if (id === '') return; if (text.trim() || list.length) keep(id).set(Object.assign({ text, at: Date.now() }, list.length && { quotes: list })); else keep(id).clear(); };
    const save = () => { global.clearTimeout(timer); store(place, field.value, quotes); };
    const later = () => { global.clearTimeout(timer); timer = global.setTimeout(save, 300); };
    const forget = (id) => { if (id === place) global.clearTimeout(timer); if (id !== '') keep(id).clear(); };
    global.addEventListener('pagehide', save); stops.push(() => { global.clearTimeout(timer); global.removeEventListener('pagehide', save); });

    function trayOf(id) {
      if (!boxes.has(id)) {
        const el = node('div', { class: 'ui-composer__tray' }), more = o.files === true ? {} : o.files || {};
        const box = { el, tray: null }; boxes.set(id, box); trays.append(el);
        box.tray = UI.attachments(el, { send: more.send, maxFiles: more.maxFiles, thumbs: more.thumbs, failed: more.failed, retry: more.retry, onChange: (items) => {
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
      const had = read(id); quotes = had.quotes; showQuotes();
      field.value = had.text; changed();
    }
