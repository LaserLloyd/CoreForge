    /* ---- What is asked ---- */
    const nameOf = (r) => r.title || r.tool || '';
    const plain = (v) => (typeof v === 'string' ? v : JSON.stringify(v, null, 2));
    // Long ones scroll, and are then a stop for Tab.
    const code = (text, label, cls) => node('pre', { class: 'ui-approval__code' + (cls ? ' ' + cls : ''), tabindex: '0', role: 'group', 'aria-label': label, dir: 'ltr', text });

    function facts(args) {
      if (typeof args !== 'object' || Array.isArray(args)) return code(plain(args), t('approvalArgs', host));
      return node('dl', { class: 'ui-approval__facts' }, Object.entries(args).map(([k, v]) => { const s = String(plain(v)); return node('div', null, node('dt', { text: k }), node('dd', null, s.includes('\n') || s.length > 160 ? code(s, k) : node('code', { dir: 'auto', text: s }))); }));
    }
    function body(c) {
      const r = c.r, parts = [];
      if (r.target) parts.push(node('p', { class: 'ui-approval__target' }, UI.icon(r.targetIcon || 'arrow-right'), node('code', { dir: 'auto', text: r.target })));
      if (r.command) parts.push(code(r.command, t('approvalCommand', host), 'ui-approval__command'));
      if (r.args !== undefined && r.args !== null && r.args !== '') parts.push(facts(r.args));
      if (r.diff) {
        const at = node('div', { class: 'ui-approval__diff' }), d = typeof r.diff === 'string' ? { patch: r.diff } : r.diff;
        if (UI.diff) { if (c.diff) c.diff.destroy(); c.diff = UI.diff(at, Object.assign({ height: 320 }, d)); } else at.append(code(d.patch || d.after || '', t('approvalChange', host)));
        parts.push(at);
      }
      return parts;
    }

    // "2 minutes" while there is time, seconds towards the end.
    const left = (r) => { const ms = new Date(r.expires).getTime() - Date.now(); return ms > 0 ? t('approvalLeft', host, { time: UI.duration(ms > 90000 ? Math.ceil(ms / 60000) * 60000 : Math.ceil(ms / 1000) * 1000) }) : ''; };

    function paint(c) {
      const r = c.r, open = r.state === 'waiting', title = node('strong', { class: 'ui-approval__title', id: c.el.id + '-t', dir: 'auto', text: nameOf(r) });
      const tool = r.title && r.tool ? node('code', { class: 'ui-approval__tool', text: r.tool }) : null;
      c.el.dataset.uiState = r.state; c.el.toggleAttribute('data-ui-danger', !!r.danger);
      // What it is about is drawn once: a change that is scrolled or opened stays so while the card is painted again.
      const key = JSON.stringify([r.target, r.command, r.args, r.diff]); if (c.key !== key) { c.key = key; c.body = node('div', { class: 'ui-approval__body' }, body(c)); }
      if (!open) {
        const [icon, word] = DONE[r.state] || DONE.expired, scope = r.state === 'allowed' && r.scope && r.scope !== 'once' ? scopeOf(r, r.scope).label : t(word, host);
        const when = r.time ? node('time', { datetime: new Date(r.time).toISOString(), text: UI.timeAgo(r.time), 'data-ui-ago': true }) : null;
        const was = c.el.querySelector('details'), inner = node('details', { class: 'ui-approval__past', open: !!was && was.open },
          node('summary', null, node('span', { class: 'ui-approval__mark' }, UI.icon(icon)), title, tool, node('span', { class: 'ui-approval__state' }, [scope, r.by && node('bdi', { text: r.by }), when].filter(Boolean).flatMap((x, i) => (i ? [' \u00b7 ', x] : [x])))), r.why && node('p', { class: 'ui-approval__why', dir: 'auto', text: r.why }), c.body);
        c.el.replaceChildren(...[inner, r.reason && node('p', { class: 'ui-approval__reason', dir: 'auto', text: r.reason })].filter(Boolean));
        UI.init(c.el); return;
      }
      const from = r.agent ? node('span', { class: 'ui-approval__who' }, r.agent.image && node('img', { class: 'ui-avatar ui-avatar--sm', src: r.agent.image, alt: '' }), t('approvalAsks', host, { name: r.agent.name || r.agent })) : r.answer === false ? null : node('span', { class: 'ui-approval__who', text: t('approvalNeeds', host) });
      c.time = r.expires ? node('span', { class: 'ui-approval__left', role: 'timer', text: left(r) }) : null;
      const typed = c.el.querySelector('.ui-approval__field'), text = typed ? typed.value : '', act = doc.activeElement && c.el.contains(doc.activeElement) ? doc.activeElement.dataset.act : null, within = c.el.contains(doc.activeElement) && doc.activeElement !== c.el;
      const top = [node('div', { class: 'ui-approval__head' }, node('span', { class: 'ui-approval__mark' }, UI.icon(r.icon || (r.danger ? 'triangle-alert' : 'shield'))), node('div', { class: 'ui-approval__names' }, from, node('span', { class: 'ui-approval__line' }, title, tool)), c.time),
        r.why && node('p', { class: 'ui-approval__why', dir: 'auto', text: r.why })].filter(Boolean);
      const end = [r.note && node('p', { class: 'ui-approval__note', dir: 'auto', text: r.note }), r.answer === false ? null : c.asking ? why(c, text) : buttons(c), c.error && node('p', { class: 'ui-error', role: 'alert', text: c.error })].filter(Boolean);
      // The body is left where it is when it is there already.
      if (c.body.parentNode === c.el) { [...c.el.childNodes].forEach((n) => { if (n !== c.body) n.remove(); }); c.body.before(...top); c.body.after(...end); } else c.el.replaceChildren(...top, c.body, ...end);
      if (act) { const b = c.el.querySelector(`[data-act="${act}"]`); if (b && !b.disabled) b.focus({ preventScroll: true }); else if (within) c.el.focus({ preventScroll: true }); }
    }

    function tick() {
      global.clearTimeout(clock); let soon = Infinity;
      waiting().forEach((c) => {
        if (!c.r.expires || c.busy) return;
        const ms = new Date(c.r.expires).getTime() - Date.now();
        if (ms <= 0) { global.setTimeout(() => { if (c.r.state === 'waiting') { put({ id: c.id, state: 'expired' }); if (o.onExpire) o.onExpire(Object.assign({}, c.r)); } }, 0); return; }
        if (c.time) c.time.textContent = left(c.r); soon = Math.min(soon, ms > 100000 ? 10000 : 1000);
      });
      if (soon < Infinity) clock = global.setTimeout(tick, soon);
    }
    function drawBar() {
      const n = mine().length; bar.hidden = n < 2; if (n < 2) { bar.replaceChildren(); return; }
      bar.replaceChildren(node('strong', { text: t('approvalWaiting', host, { count: n }) }), ...(o.all ? [node('button', { class: 'ui-btn ui-btn--sm', type: 'button', text: t('approvalAllowAll', host), on: { click: () => every(true) } }), node('button', { class: 'ui-btn ui-btn--sm', type: 'button', text: t('approvalDenyAll', host), on: { click: () => every(false) } })] : []));
    }
