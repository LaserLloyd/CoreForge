    /* ---- The bar under the stage ---- */
    const bar = node('div', { class: 'ui-compare__bar', role: 'toolbar', hidden: !o.tools });
    root.append(bar);
    let label = null, out = null, into = null, see = null, speed = null, drawn = false;
    function draw() {
      if (!o.tools) return;
      if (!drawn) {
        drawn = true;
        const button = (word, icon, run) => node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon', type: 'button', 'aria-label': t(word, host), title: t(word, host), on: { click: run } }, UI.icon(icon));
        const range = (word, props, run) => node('input', Object.assign({ class: 'ui-range ui-compare__amount', type: 'range', 'aria-label': t(word, host), title: t(word, host), on: { input: (e) => run(Number(e.target.value)) } }, props));
        see = range('compareAmount', { min: 0, max: 100, value: at }, move);
        speed = range('comparePace', { min: 200, max: 2000, step: 50, value: pace, dir: 'ltr' }, (v) => { pace = v; ticking(); });
        out = button('viewerZoomOut', 'minus', () => zoom(view.s / 1.25)); into = button('viewerZoomIn', 'plus', () => zoom(view.s * 1.25));
        label = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-compare__zoom', type: 'button', 'aria-label': t('viewerZoomFit', host), title: t('viewerZoomFit', host), dir: 'ltr', on: { click: () => setView({ s: 1, tx: 0, ty: 0 }) } });
        bar.setAttribute('aria-label', t('viewerToolbar', host));
        bar.replaceChildren(
          ...(o.modes.length > 1 ? [node('div', { class: 'ui-segmented', role: 'group', 'aria-label': t('compareLabel', host) }, o.modes.map((m) => node('button', { type: 'button', 'data-mode': m, text: t(MODES[m], host), on: { click: () => turn(m) } })))] : []),
          see, speed, node('span', { class: 'ui-compare__room' }), button('compareSwap', 'shuffle', () => me.swap()), node('span', { class: 'ui-compare__group' }, out, label, into));
        setView(view);
      }
      bar.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      see.hidden = mode !== 'over'; speed.hidden = mode !== 'flicker' || UI.still();
    }
