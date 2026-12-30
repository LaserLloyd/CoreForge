    /* ---- Rows: a record knows its row, or its <tr> and cells where the page has them already ---- */
    let recs = [], mode = 'ready', trouble = null, counter = 0;
    const seen = new WeakMap(), chosen = new Set(), openRows = new Set(), shut = new Set();
    const idOf = (row, n) => (typeof o.id === 'function' ? o.id(row) : row[o.id || 'id'] !== undefined ? row[o.id || 'id'] : n);
    const raw = (rec, c) => (plain ? cellValue({ cells: [rec.cells[c.key]] }, 0, 'text') : c.value ? c.value(rec.row) : rec.row[c.key]);
    function valueOf(rec, c) {
      if (rec.v.has(c.key)) return rec.v.get(c.key);
      let v = raw(rec, c);
      if (plain && c.type === 'number') v = cellValue({ cells: [rec.cells[c.key]] }, 0, 'number');
      rec.v.set(c.key, v);
      return v;
    }
    const textOf = (rec) => (rec.text === undefined ? (rec.text = plain ? lower(rec.tr.textContent) : cols.map((c) => lower(words(c, valueOf(rec, c)))).join(' ')) : rec.text);
    const record = (row, n) => ({ id: String(idOf(row, n)), row, v: new Map(), text: undefined });
    // The rows of a table that is in the page: those that came since are taken in, the others are read again.
    function gather() {
      const begin = !recs.length;
      let before = -1;
      recs = [];
      [...grid.tBodies].forEach((body) => [...body.rows].forEach((tr) => {
        if (tr.hasAttribute('data-ui-made')) return;
        if (tr.dataset.more !== undefined) { const last = recs[recs.length - 1]; if (last) last.more = tr; return; }
        let rec = seen.get(tr);
        if (!rec) {
          const cells = {};
          cols.forEach((c) => { if (tr.cells[c.at]) cells[c.key] = tr.cells[c.at]; });
          rec = { id: String(tr.dataset.id || tr.id || '#' + (++counter)), row: tr, tr, cells, more: null, at: begin ? counter : before + 1e-6, v: new Map() };   // a new one belongs after the one it stands behind
          seen.set(tr, rec);
          cols.forEach((c) => { if (cells[c.key] && c.edit) dress(cells[c.key], rec, c); });
          const lead = owns(rec); if (lead.length) tr.prepend(...lead);
        }
        rec.v.clear(); rec.text = undefined; rec.body = body; before = rec.at;
        recs.push(rec);
      }));
      recs.sort((a, b) => a.at - b.at);
    }

