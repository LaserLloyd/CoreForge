    /* ---- Quoted words, over the field ---- */
    function showQuotes() {
      quotesBox.replaceChildren(...quotes.map((q, i) => node('div', { class: 'ui-composer__quote', role: 'listitem' }, UI.icon('reply'),
        node('div', { class: 'ui-composer__quoted' }, q.name && node('strong', { text: q.name }), node('span', { dir: 'auto', text: unmark(q.markdown) })),
        node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', type: 'button', 'aria-label': t('composerUnquote', host), on: { click: () => unquote(i) } }, UI.icon('x')))));
      quotesBox.hidden = !quotes.length;
    }
    // quote('> words') as markdown.quote() gives it, or { text | markdown, name, id }.
    function quote(from) {
      const q = typeof from === 'string' ? { markdown: from } : Object.assign({}, from);
      if (!q.markdown) q.markdown = String(q.text || '');
      if (!/^\s*>/.test(q.markdown)) q.markdown = q.markdown.trim().split('\n').map((l) => ('> ' + l).trimEnd()).join('\n');
      delete q.text;
      if (!unmark(q.markdown)) return;
      if (!quotes.some((x) => x.markdown === q.markdown)) { quotes = quotes.concat(q); showQuotes(); look(); later(); }
      field.focus({ preventScroll: true });
    }
    function unquote(i) { quotes = quotes.filter((_q, n) => n !== i); showQuotes(); look(); later(); field.focus({ preventScroll: true }); }
