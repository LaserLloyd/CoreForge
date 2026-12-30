  /* ---- Over the whole screen. open({ src, ... }) gives a promise: { blob, edit, mask, strokes }, or null when it was left.
     `onDone(result)` may send it away first; the dialog waits for it and stays, with the reason, when it fails. ---- */
  function open(options) {
    return new Promise((answer) => {
      const from = doc.activeElement, box = node('div', { class: 'ui-crop-dialog__box' }), wrong = node('p', { class: 'ui-crop-dialog__wrong', role: 'alert', hidden: true });
      const done = node('button', { class: 'ui-btn ui-btn--primary ui-btn--sm', type: 'button', text: options.done || t('selectDone', from) });
      const leave = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', text: t('cancel', from) });
      const title = options.title || t('cropLabel', from);
      const dialog = node('dialog', { class: 'ui-crop-dialog', 'aria-label': title }, node('div', { class: 'ui-crop-dialog__head' }, leave, node('h2', { class: 'ui-crop-dialog__title', text: title }), done), wrong, box);
      doc.body.append(dialog);
      dialog.showModal();
      const editor = crop(box, Object.assign({ wheel: true }, options));
      let release = null, pop = null;
      const close = (result) => {
        if (!dialog.isConnected) return;
        if (release) release(); if (pop) pop();
        editor.destroy(); if (dialog.open) dialog.close(); dialog.remove();
        if (from && from.isConnected) from.focus({ preventScroll: true });
        answer(result);
      };
      const finish = async () => {
        done.setAttribute('aria-busy', 'true'); done.disabled = true; wrong.hidden = true;
        try { const result = await editor.result(); if (options.onDone) await options.onDone(result); close(result); }
        catch (e) { wrong.textContent = (e && e.message) || t('waitFailed', from); wrong.hidden = false; done.removeAttribute('aria-busy'); done.disabled = false; }
      };
      done.disabled = true;
      editor.ready.then(() => { done.disabled = false; editor.node.querySelector('.ui-crop__stage').focus({ preventScroll: true }); }, () => {});
      done.addEventListener('click', finish);
      leave.addEventListener('click', () => close(null));
      dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(null); });
      dialog.addEventListener('close', () => close(null));
      release = UI.layers.push({ node: dialog, close: () => close(null) });
      pop = UI.back(() => { pop = null; close(null); });
    });
  }

  /* ---- <input type="file" data-ui-crop="circle" data-width="512">: each picture that is chosen goes through the editor, and the
     field holds the result, for a plain form as well as for a script that hears `change`. ---- */
  const passed = new WeakSet();
  doc.addEventListener('change', async (e) => {
    const input = e.target, files = input.files;
    if (passed.delete(input) || !files || !files.length || !input.matches('input[type="file"][data-ui-crop]')) return;
    e.stopImmediatePropagation();
    const d = input.dataset, list = new global.DataTransfer(), number = (v) => Number(v) || undefined;
    for (const file of files) {
      if (!file.type.startsWith('image/')) { list.items.add(file); continue; }
      const got = await open({ src: file, shapes: d.uiCrop ? d.uiCrop.split(' ') : undefined, tools: d.tools ? d.tools.split(' ') : undefined, width: number(d.width), height: number(d.height), long: number(d.long), type: d.type, quality: number(d.quality) });
      if (got) list.items.add(new global.File([got.blob], file.name.replace(/\.[^.]*$/, '') + ({ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' })[got.blob.type], { type: got.blob.type }));
    }
    input.files = list.files;
    passed.add(input);
    input.dispatchEvent(new global.Event('change', { bubbles: true }));
  }, true);
