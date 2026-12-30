  /* ---- Over the whole screen: open({ items, ... }) gives the dialog, with the comparison as `dialog.compare` ---- */
  function open(options) {
    const from = doc.activeElement, box = node('div', { class: 'ui-compare-dialog__box' });
    const dialog = node('dialog', { class: 'ui-compare-dialog', 'aria-label': t('compareLabel', from) }, box,
      node('button', { class: 'ui-compare-dialog__close', type: 'button', 'aria-label': t('close', from), title: t('close', from), on: { click: () => close() } }, UI.icon('x')));
    let release = null, pop = null;
    const close = () => {
      if (!dialog.isConnected) return;
      if (release) release(); if (pop) pop();
      dialog.compare.destroy(); if (dialog.open) dialog.close(); dialog.remove();
      if (from && from.isConnected) from.focus({ preventScroll: true });
      if (options.onClose) options.onClose();
    };
    doc.body.append(dialog);
    dialog.showModal();
    const items = options.items.slice(0, 2).map((x) => (typeof x === 'string' ? { src: x } : x));
    dialog.compare = compare(box, Object.assign({ wheel: true, autoplay: true }, options, { items: items.map((x) => Object.assign({}, x, { label: x.label || (options.labels ? '' : x.name || x.alt || fileNameFromUrl(x.src)) })) }));
    dialog.compare.node.setAttribute('data-ui-fill', '');
    dialog.compare.mode = dialog.compare.mode;
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dialog.addEventListener('close', close);
    dialog.dismiss = close;
    release = UI.layers.push({ node: dialog, close });
    pop = UI.back(() => { pop = null; close(); });
    (dialog.querySelector('.ui-compare__line:not([hidden])') || dialog).focus({ preventScroll: true });
    return dialog;
  }
