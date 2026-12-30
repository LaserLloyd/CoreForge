    /* ---- Rows from a server, page by page ---- */
    const far = {
      rows: new Map(), total: null, totals: null, pages: new Map(), call: null, turn: 0,
      ask() {
        if (far.call) far.call.abort();
        far.call = new AbortController(); far.turn++;
        far.rows.clear(); far.pages.clear(); far.total = null; far.totals = null;
        mode = 'loading'; wrap.scrollTop = 0; compute(); draw();
        far.page(0);
      },
      need(from, to) { for (let p = Math.floor(from / PAGE); p <= Math.floor(to / PAGE); p++) if (!far.pages.has(p)) far.page(p); },
      query: () => ({ sort: state.sort.map((s) => ({ key: s.key, way: s.way > 0 ? 'asc' : 'desc' })), filters: Object.assign({}, state.filters), search: search ? search.value.trim() : '' }),
      async page(p) {
        const turn = far.turn;
        far.pages.set(p, 'asked');
        try {
          const got = await o.source(Object.assign({ offset: p * PAGE, limit: PAGE, signal: far.call.signal }, far.query()));
          if (turn !== far.turn) return;
          const rows = Array.isArray(got) ? got : got.rows, fresh = far.total === null;
          rows.forEach((row, i) => far.rows.set(p * PAGE + i, record(row, p * PAGE + i)));
          far.total = Array.isArray(got) ? Math.max(far.total || 0, p * PAGE + rows.length + (rows.length === PAGE ? 1 : 0)) : got.total;
          if (got.totals) far.totals = got.totals;
          mode = 'ready';
          if (fresh || Array.isArray(got)) { compute(); draw(); if (fresh) say(); } else { drawn.forEach((x, k) => { if (k[0] === '#') drawn.delete(k); }); tops = null; paint(true); }
        } catch (e) {
          if (turn !== far.turn) return;
          global.console.error('UIComponents.table: source failed', e);
          far.pages.delete(p);
          mode = 'failed'; trouble = { details: e, retry: () => { if (far.total === null) far.ask(); else { mode = 'ready'; draw(); } } };
          draw();
        }
      }
    };

