    /* ---- The answer ---- */
    const WORDS = { once: 'approvalOnce', always: 'approvalAlways' };
    const scopeOf = (r, id) => { const s = (r.scopes || o.scopes).map((x) => (typeof x === 'string' ? { id: x } : x)).find((x) => x.id === id) || { id }; return Object.assign({ label: WORDS[s.id] ? t(WORDS[s.id], host) : s.id }, s); };

    function buttons(c) {
      const scopes = (c.r.scopes || o.scopes).map((s) => scopeOf(c.r, typeof s === 'string' ? s : s.id));
      const b = (act, text, run, cls, keys, hint) => node('button', { class: 'ui-btn' + (cls ? ' ' + cls : ''), type: 'button', 'data-act': act, disabled: !!c.busy && c.busy !== act, 'aria-busy': c.busy === act ? 'true' : null, 'aria-keyshortcuts': keys, title: hint, text, on: { click: () => { if (!c.busy) run(); } } });
      return node('div', { class: 'ui-approval__acts' }, scopes.map((s, i) => b('allow-' + s.id, s.label, () => say(c, { allow: true, scope: s.id }, 'allow-' + s.id), i ? '' : 'ui-btn--primary', i === 0 ? 'y' : s.id === 'always' ? 'a' : null, s.hint)),
        node('span', { class: 'ui-approval__no' }, b('deny', t('approvalNo', host), () => say(c, { allow: false }, 'deny'), '', 'n'), b('why', t('approvalNoWhy', host), () => { c.asking = true; c.error = ''; paint(c); c.el.querySelector('textarea').focus(); }, 'ui-btn--ghost')));
    }
    function why(c, text) {
      const f = node('textarea', { class: 'ui-textarea ui-textarea--auto ui-approval__field', rows: '2', dir: 'auto', 'aria-label': t('approvalReason', host), placeholder: t('approvalReason', host), 'data-act': 'reason', disabled: !!c.busy }); f.value = text;
      const back = () => { c.asking = false; paint(c); c.el.querySelector('[data-act="why"]').focus(); }, go = () => { if (!c.busy) say(c, Object.assign({ allow: false }, f.value.trim() && { reason: f.value.trim() }), 'send'); };
      f.addEventListener('keydown', (e) => { if (e.isComposing || e.keyCode === 229) return; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back(); } else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
      return node('div', { class: 'ui-approval__reply' }, f, node('div', { class: 'ui-approval__acts' }, node('button', { class: 'ui-btn ui-btn--primary', type: 'button', 'data-act': 'send', 'aria-busy': c.busy ? 'true' : null, text: t('approvalNo', host), on: { click: go } }), node('button', { class: 'ui-btn ui-btn--ghost', type: 'button', disabled: !!c.busy, text: t('back', host), on: { click: back } })));
    }

    // It counts once onAnswer is through with it; what the promise gives may say more, such as { by }.
    async function say(c, answer, act) {
      if (c.r.state !== 'waiting' || c.busy) return;
      c.busy = act; c.error = ''; paint(c);
      let more; try { more = o.onAnswer ? await o.onAnswer(Object.assign({}, c.r), answer) : null; } catch (e) {
        c.busy = ''; if (c.r.state !== 'waiting' || !cards.has(c.id)) return;
        global.console.error('UIComponents.approvals: onAnswer failed', e); c.error = t('approvalFailed', host); paint(c); tick(); const b = c.el.querySelector(`[data-act="${act}"]`); if (b && (doc.activeElement === doc.body || doc.activeElement === c.el)) b.focus({ preventScroll: true }); return;
      }
      c.busy = ''; if (c.r.state !== 'waiting' || !cards.has(c.id)) return;             // answered somewhere else meanwhile
      put(Object.assign({ id: c.id, state: answer.allow ? 'allowed' : 'denied', time: Date.now() }, answer.scope && { scope: answer.scope }, answer.reason && { reason: answer.reason }, more && typeof more === 'object' ? more : null, { id: c.id }));
      UI.announce(nameOf(c.r) + ': ' + t(c.r.state === 'allowed' ? 'approvalAllowed' : 'approvalDenied', host), root);
    }
    const every = (allow) => { const all = mine().filter((c) => !c.busy); all.forEach((c) => { const first = (c.r.scopes || o.scopes)[0]; say(c, allow ? { allow, scope: typeof first === 'string' ? first : first.id } : { allow }, allow ? 'allow-' + (typeof first === 'string' ? first : first.id) : 'deny'); }); };
    // To the next one that waits, else to the card that was answered.
    function onward(c) { const all = [...cards.values()], i = all.indexOf(c), next = all.slice(i + 1).concat(all.slice(0, i)).find((x) => x.r.state === 'waiting' && x.r.answer !== false); (next || c).el.focus({ preventScroll: !next }); }

    list.addEventListener('keydown', (e) => {
      const el = e.target.closest('.ui-approval'), c = el && [...cards.values()].find((x) => x.el === el);
      if (!c || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, .ui-diff')) return;
      const act = c.r.state === 'waiting' && !c.asking && [...el.querySelectorAll('[aria-keyshortcuts]')].find((b) => b.getAttribute('aria-keyshortcuts') === e.key.toLowerCase());
      if (act) { e.preventDefault(); act.click(); return; }
      const all = [...cards.values()].map((x) => x.el), to = e.target === el && all[all.indexOf(el) + ({ ArrowDown: 1, ArrowUp: -1 }[e.key] || NaN)]; if (to) { e.preventDefault(); to.focus(); }
    });
