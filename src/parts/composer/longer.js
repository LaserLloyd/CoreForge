    /* ---- One line, or the field over its buttons (layout: 'grow') ----
       Measured each time as one line beside the buttons, so that it cannot flip to and fro. */
    function grow() {
      if (o.layout !== 'grow') return;
      root.dataset.layout = 'line';
      if (field.value) {
        const { height } = field.style; field.style.fieldSizing = 'fixed'; field.style.height = 'auto';
        const more = field.scrollHeight - field.clientHeight > 8;
        field.style.fieldSizing = ''; field.style.height = height;
        if (more) root.dataset.layout = 'stack';
      }
      UI.autosize(field).update();
    }
    // Another width, another number of lines.
    function lines() {
      if (o.layout !== 'grow' || !global.ResizeObserver) return;
      let wide = 0; const see = new global.ResizeObserver(() => { if (host.clientWidth !== wide) { wide = host.clientWidth; grow(); } });
      see.observe(host); stops.push(() => see.disconnect());
    }

    /* ---- A long text that is pasted ----
       It goes in as always, whole; over `longText` characters in the field it is offered as a file instead. */
    function long(e) {
      const pasted = e.clipboardData && e.clipboardData.getData('text/plain'), most = typeof o.longText === 'function' ? o.longText() : o.longText;
      if (!pasted || e.defaultPrevented) return;
      const before = field.value, from = field.selectionStart, to = field.selectionEnd, at = place;
      if (before.length - (to - from) + pasted.length <= most) return;
      const text = pasted.replace(/\r\n?/g, '\n'), after = before.slice(0, from) + text + before.slice(to);
      // Taken out again: all as it was, or only the words where one went on writing.
      const attach = () => {
        if (at !== place) return;
        const now = field.value, n = now === after ? from : now.indexOf(text);
        if (n >= 0) { field.focus({ preventScroll: true }); insert(now === after ? before.slice(from, to) : '', n, n + text.length); }
        me.take([new global.File([pasted], o.longTextName || 'pasted-text.txt', { type: 'text/plain' })]);
      };
      if (o.onLongText) o.onLongText({ text: pasted, attach });
      else UI.toast(t('composerLong', host, { count: most }), { timeout: 12000, action: { label: t('composerLongFile', host), onClick: attach } });
    }
    if (o.longText && o.files) field.addEventListener('paste', long);
