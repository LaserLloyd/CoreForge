    /* ---- The line over it, and going from change to change ---- */
    const sum = (k) => files.reduce((n, f) => n + f[k], 0);
    function drawBar() {
      bar.hidden = !o.tools; if (!o.tools) return;
      const held = doc.activeElement && bar.contains(doc.activeElement) ? doc.activeElement.dataset.act : '';
      const button = (act, icon, word, run, more) => node('button', Object.assign({ class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', type: 'button', 'data-act': act, 'aria-label': word, title: word, on: { click: run } }, more), UI.icon(icon));
      const total = files.reduce((n, f) => n + f.changes.length, 0), one = files.length === 1, name = o.title || (one ? nameOf(files[0]) : t('diffFiles', host, { count: files.length }));
      const views2 = node('div', { class: 'ui-segmented', role: 'group', 'aria-label': t('diffView', host) }, [['one', 'diffOne'], ['side', 'diffSide']].map(([v, k]) => node('button', { type: 'button', 'data-act': v, 'aria-pressed': String(view === v), text: t(k, host), on: { click: () => { me.view = v; } } })));
      bar.replaceChildren(...[node('span', { class: 'ui-diff__name', dir: 'auto', text: name, title: name }), counts({ added: sum('added'), removed: sum('removed') }), node('span', { class: 'ui-diff__space' }),
        total > 1 && button('previous', 'chevron-up', t('diffPrevious', host), () => go(-1)), total > 1 && button('next', 'chevron-down', t('diffNext', host), () => go(1)),
        !narrow && views2, button('wrap', 'reply', t('diffWrap', host), () => { me.wrap = !wrap; }, { 'aria-pressed': String(wrap) }), button('copy', 'copy', t('copy', host), copy, { 'aria-haspopup': 'menu' })].filter(Boolean));
      if (held) { const b = bar.querySelector(`[data-act="${held}"]`); if (b) b.focus({ preventScroll: true }); }
    }
    function copy(e) {
      const at2 = e.currentTarget, say = (text) => UI.copy(text).then((ok) => { UI.announce(t(ok ? 'copied' : 'copyFailed', host), root); at2.replaceChildren(UI.icon(ok ? 'check' : 'x')); global.setTimeout(() => at2.replaceChildren(UI.icon('copy')), 1500); });
      const f = files[0], whole = files.length === 1 && f.whole;
      if (!whole) { say(me.patch()); return; }
      UI.menu([{ label: t('diffCopyNew', host), icon: 'file-text', run: () => say(String(o.after === undefined ? '' : o.after)) }, { label: t('diffCopyOld', host), icon: 'history', run: () => say(String(o.before === undefined ? '' : o.before)) }, { label: t('diffCopyPatch', host), icon: 'code', run: () => say(me.patch()) }], { at: at2 });
    }
    function go(by) {
      const all = files.flatMap((f) => (f.changes || []).map((n) => ({ f, n })));
      if (!all.length) return;
      at = at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length;
      const { f, n } = all[at]; if (!f.open) f.el.querySelector('.ui-diff__file').click();
      const el = f.el.querySelectorAll('tbody')[Math.floor(n / BLOCK)]; fill(el);
      const tr = el.children[n % BLOCK]; tr.scrollIntoView({ block: 'center' }); root.querySelectorAll('[data-ui-at]').forEach((x) => x.removeAttribute('data-ui-at')); tr.setAttribute('data-ui-at', '');
      UI.announce(t('diffAt', host, { n: at + 1, total: all.length }), root);
    }

    // Copied is the text alone, of the side where the selection began: no numbers, no signs.
    body.addEventListener('pointerdown', (e) => { const c = e.target.closest('td'), tr = c && c.closest('.ui-diff__table[data-view="side"] tr'); if (tr && tr.children.length === 4) body.dataset.uiSide = c.cellIndex < 2 ? 'old' : 'new'; else delete body.dataset.uiSide; });
    body.addEventListener('copy', (e) => {
      const sel = global.getSelection(); if (!sel || sel.isCollapsed || !e.clipboardData) return;
      const from = sel.getRangeAt(0).cloneContents(), rows = [...from.querySelectorAll('tr')]; if (rows.length < 2) return;
      const which = body.dataset.uiSide, out = []; rows.forEach((tr) => { let c = [...tr.querySelectorAll('.ui-diff__text')]; if (which && tr.children.length > 2) c = c.length > 1 ? [c[which === 'old' ? 0 : 1]] : c; if (c.length && c[c.length - 1].dataset.kind !== 'none') out.push(c[c.length - 1].textContent); });
      e.preventDefault(); e.clipboardData.setData('text/plain', out.join('\n'));
    });
    const sizes = global.ResizeObserver && new global.ResizeObserver(() => { if (!root.clientWidth) return; const now = root.clientWidth < 640; if (now !== narrow) { narrow = now; layout(); drawBar(); } });
    if (sizes) sizes.observe(root);
    const again = () => { layout(); drawBar(); }, all = () => body.querySelectorAll('tbody').forEach(fill);
    doc.addEventListener('ui-strings', again); global.addEventListener('beforeprint', all);
    stops.push(() => { if (sizes) sizes.disconnect(); if (eye) eye.disconnect(); doc.removeEventListener('ui-strings', again); global.removeEventListener('beforeprint', all); });
