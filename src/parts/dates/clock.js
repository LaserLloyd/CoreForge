  /* ---- The time: hours and minutes to choose from, or one list where the steps are long ------- */

  function clock(o) {
    const { L } = o, step = o.step / 60, root = node('div', { class: 'ui-clock' });
    const now = () => o.value() || '';
    const list = (key, name, items) => node('div', { class: 'ui-clock__list', role: 'listbox', 'aria-label': name, 'data-col': key }, items.map(([value, text]) => node('div', { class: 'ui-clock__row', role: 'option', tabindex: -1, 'data-value': value, text })));
    const range = (n, by, make) => Array.from({ length: Math.ceil(n / by) }, (_, i) => make(i * by));
    const long = step >= 15;
    let cols;
    if (long) {
      const start = o.min() ? minutes(o.min()) : 0;
      cols = [list('all', t('dateTime', root), range(1440, step, (n) => clockText((n + start) % 1440)).filter((x) => !o.off(x)).map((x) => [x, L.time(x)]))];
    } else {
      const fine = Math.max(1, o.fine || Math.round(step));
      const hours = L.hour12 ? range(12, 1, (n) => [n, L.n(n || 12)]) : range(24, 1, (n) => [n, L.n(n).padStart(2, L.n(0))]);
      cols = [list('h', t('dateHours', root), hours), list('m', t('dateMinutes', root), range(60, fine, (n) => [n, L.n(n).padStart(2, L.n(0))]))];
      if (o.step % 60) cols.push(list('s', t('dateSeconds', root), range(60, Math.max(1, o.step), (n) => [n, L.n(n).padStart(2, L.n(0))])));
      if (L.hour12) cols.push(list('half', t('dateHalf', root), [[0, L.am], [12, L.pm]]));
    }
    root.append(...cols);
    const parts = () => { const [h, m, s] = (now() || '00:00').split(':').map(Number); return { all: clockText(h * 60 + m), h: L.hour12 ? h % 12 : h, m, s: s || 0, half: h < 12 ? 0 : 12 }; };
    function made(key, value) {
      if (key === 'all') return value;
      const p = parts();
      p[key] = Number(value);
      return two(p.h + (L.hour12 ? p.half : 0)) + ':' + two(p.m) + (p.s || o.step % 60 ? ':' + two(p.s) : '');
    }
    // An hour is off when none of its minutes can be had.
    const no = (key, value) => { const x = made(key, value); return key === 'h' || key === 'half' ? range(60, 5, (n) => n).every((m) => o.off(x.slice(0, 3) + two(m))) : o.off(x); };
    function paint(scroll) {
      const p = parts(), any = !!now();
      cols.forEach((col) => {
        let stop = null;
        [...col.children].forEach((r) => {
          const on = any && String(p[col.dataset.col]) === r.dataset.value;
          r.setAttribute('aria-selected', String(on));
          if (no(col.dataset.col, r.dataset.value)) r.setAttribute('aria-disabled', 'true'); else r.removeAttribute('aria-disabled');
          if (on) stop = r;
          r.tabIndex = -1;
        });
        const close = stop || [...col.children].find((r) => (col.dataset.col === 'all' ? r.dataset.value >= '09:00' : Number(r.dataset.value) >= (any ? p[col.dataset.col] : 9))) || col.firstElementChild;
        close.tabIndex = 0;
        if (scroll) col.scrollTop = close.offsetTop - col.clientHeight / 2 + close.offsetHeight / 2;
      });
    }
    const press = (r) => { if (r.getAttribute('aria-disabled') === 'true') return; const col = r.parentElement.dataset.col; o.onPick(made(col, r.dataset.value), col === 'all'); paint(); r.tabIndex = 0; };
    root.addEventListener('click', (e) => { const r = e.target.closest('.ui-clock__row'); if (r) press(r); });
    root.addEventListener('keydown', (e) => {
      const r = e.target.closest('.ui-clock__row');
      if (!r || e.ctrlKey || e.metaKey || e.altKey) return;
      const col = r.parentElement, n = cols.indexOf(col), side = isRtl(root) ? -1 : 1;
      const next = { ArrowDown: r.nextElementSibling || col.firstElementChild, ArrowUp: r.previousElementSibling || col.lastElementChild, Home: col.firstElementChild, End: col.lastElementChild }[e.key];
      const across = { ArrowRight: side, ArrowLeft: -side }[e.key];
      if (next) { e.preventDefault(); r.tabIndex = -1; next.tabIndex = 0; next.focus(); }
      else if (across && cols[n + across]) { e.preventDefault(); cols[n + across].querySelector('[tabindex="0"]').focus(); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(r); if (e.key === 'Enter' && cols[n + 1] && col.dataset.col !== 'all') cols[n + 1].querySelector('[tabindex="0"]').focus(); else if (e.key === 'Enter') o.done(); }
    });
    return { node: root, paint, focus: () => cols[0].querySelector('[tabindex="0"]').focus() };
  }

