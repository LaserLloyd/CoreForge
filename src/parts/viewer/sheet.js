    // ---- the options sheet ---------------------------------------------------------------
    const probes = new Map();     // src -> {bytes, mime} from one HEAD request
    let sheetOpen = false;
    /** "1920 × 1080 · 0:42 · 3.1 MB · MP4", as much of it as is known. */
    function factsOf(it) {
      const p = probeFor(it);
      const end = endOf(it.name) || endOf(fileNameFromUrl(it.src));
      return [p.width ? `${p.width} × ${p.height}` : '', p.seconds ? clock(p.seconds) : '', sizeOf(it.size === undefined ? p.bytes : it.size), typeLabel(it.mime || p.mime) || end.toUpperCase()].filter(Boolean).join(' · ');
    }
    const sizeOf = (n) => (Number.isFinite(n) ? UI.fileSize(n) : '');
    const probeFor = (it) => {
      const p = { ...(probes.get(it.src) || {}) };
      if (it === nav.current() && player) { if (player.videoWidth) { p.width = player.videoWidth; p.height = player.videoHeight; } if (Number.isFinite(player.duration)) p.seconds = player.duration; }
      if (current && current.tagName === 'IMG' && current.naturalWidth) { p.width = current.naturalWidth; p.height = current.naturalHeight; }
      return p;
    };
    const fetchProbe = (it) => {
      if (!it.src || it.size !== undefined || probes.has(it.src) || /^(blob|data):/i.test(it.src)) return;
      probes.set(it.src, {});
      if (new global.URL(it.src, doc.baseURI).origin !== global.location.origin) return;   // nobody else is asked
      global.fetch(it.src, { method: 'HEAD', credentials: 'same-origin' }).then((r) => {
        if (!r.ok) return;
        const n = Number(r.headers.get('content-length'));
        probes.set(it.src, { bytes: Number.isFinite(n) && n > 0 ? n : null, mime: r.headers.get('content-type') || '' });
        if (closed || nav.current() !== it) return;
        renderSheet();
        const meta = slideCur.querySelector('.ui-viewer-card-meta'); if (meta) meta.textContent = factsOf(it);
      }).catch(() => {});
    };
    const actBtn = (label, icon, onclick, cls = '') => {
      const b = el('button', { class: `ui-viewer-act ${cls}`.trim(), type: 'button' }, [icon, el('span', { text: label })]);
      b.addEventListener('click', onclick);
      return b;
    };
    let later = false;
    function renderSheet() {
      if (!sheetOpen) return;
      // A dialog of the app lies over this one: the button that gets the focus back when it closes has to be there still.
      const over = doc.activeElement && doc.activeElement.closest('dialog[open]');
      if (lb.open && over && over !== lb) {
        if (!later) { later = true; lb.addEventListener('focusin', () => { later = false; if (!closed) renderSheet(); }, { once: true }); }
        return;
      }
      const it = nav.current();
      fetchProbe(it);
      const had = doc.activeElement;
      const focusedIdx = [...sheetBody.querySelectorAll('button, a')].indexOf(had);
      const focusedId = focusedIdx >= 0 && had.getAttribute('data-action');
      const acts = el('div', { class: 'ui-viewer-acts' });
      // The page's own actions first, the viewer's after them, anything destructive last.
      // aria-disabled, not disabled: the button keeps the focus while it is busy.
      const working = (b, on) => ['aria-busy', 'aria-disabled'].forEach((n) => (on ? b.setAttribute(n, 'true') : b.removeAttribute(n)));
      const appBtn = (a) => {
        const b = actBtn(a.label, UI.icon(a.icon || 'chevron-right'), () => {
          const item = nav.current();
          if (!a.keep) {
            close();
            if (typeof onAction === 'function') onAction(a.id, item.data, item);
            return;
          }
          const ids = busy.get(item) || busy.set(item, new Set()).get(item);
          if (ids.has(a.id)) return;
          ids.add(a.id);
          const after = () => { ids.delete(a.id); if (!closed) renderSheet(); };
          const failed = (e) => { global.console.error('UIComponents.viewer: onAction failed', e); after(); };
          let out;
          try { out = typeof onAction === 'function' ? onAction(a.id, item.data, item) : null; } catch (e) { failed(e); return; }
          if (!out || typeof out.then !== 'function') { after(); return; }
          // Marked where it is: a redraw now would take the focus from under a dialog the app has opened.
          sheetBody.querySelectorAll('[data-action]').forEach((n) => { if (n.getAttribute('data-action') === String(a.id) && nav.current() === item) working(n, true); });
          out.then(after, failed);
        }, a.danger ? 'ui-viewer-act-danger' : '');
        b.setAttribute('data-action', a.id);
        if (busy.has(it) && busy.get(it).has(a.id)) working(b, true);
        return b;
      };
      const mine = appActions(); acts.append(...mine.filter((a) => !a.danger).map(appBtn));
      const href = it.href;
      if (it.text) {
        acts.append(actBtn(it.copyLabel || t('viewerCopyText'), UI.icon('copy'), async (e) => {
          const button = e.currentTarget;
          say(t(await UI.copy(it.text) ? 'copied' : 'copyFailed'));
          button.focus();
        }));
      }
      if (isPic() && canCopyImage()) {
        acts.append(actBtn(t('viewerCopyImage'), UI.icon('image'), async () => {
          try { await copyImage(href); say(t('viewerImageCopied')); } catch { say(t('copyFailed')); }
        }));
      }
      if (href) acts.append(saveLink(it), link(t('viewerOpenOriginal'), 'external-link', href, { target: '_blank', rel: 'noopener noreferrer' }));
      acts.append(
        ...mine.filter((a) => a.danger).map(appBtn));
      const rows = el('dl', { class: 'ui-viewer-rows' });
      for (const [label, value] of [[t('viewerFile'), it.name || fileNameFromUrl(it.src)], [t('viewerSize'), factsOf(it)], ...it.details]) {
        if (value) rows.append(el('dt', { text: label }), el('dd', { text: value, dir: 'auto' }));
      }
      const kids = [acts, el('h3', { class: 'ui-viewer-sub', text: t('viewerDetails') }), rows];
      if (it.text) {
        if (it.textLabel) kids.push(el('h3', { class: 'ui-viewer-sub', text: it.textLabel }));
        kids.push(el('p', { class: 'ui-viewer-text', text: it.text, dir: 'auto' }));
      }
      sheetBody.replaceChildren(...kids);
      // A re-render (the next picture, a size that arrived) keeps the focus on the same control.
      if (focusedIdx >= 0) {
        const all = [...sheetBody.querySelectorAll('button, a')];
        const b = (focusedId && all.find((n) => n.getAttribute('data-action') === focusedId)) || all[Math.min(focusedIdx, all.length - 1)];
        if (b) b.focus();
      }
    }
    const setSheet = (on, { remember = true, fromHistory = false, focus = true } = {}) => {
      on = !!on;
      if (on === sheetOpen) return;
      if (on && doc.fullscreenElement === stage) doc.exitFullscreen().catch(() => {});      // the options lie beside it
      sheetOpen = on;
      sheet.hidden = !on;
      sheet.style.transform = '';
      lb.classList.toggle('ui-viewer-sheet-open', on);
      optionsBtn.setAttribute('aria-expanded', String(on));
      if (remember && !narrow()) { try { global.localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* a nicety */ } }
      if (on) {
        renderSheet();
        if (!popSheet && !fromHistory) popSheet = UI.back(() => { popSheet = null; setSheet(false, { fromHistory: true }); });
        // On a phone the toolbar hides under the sheet: the focus moves into the sheet.
        if (focus && (doc.activeElement === optionsBtn || !lb.contains(doc.activeElement) || doc.activeElement === lb)
            && narrow()) (sheetBody.querySelector('button, a') || sheetClose).focus();
      } else {
        const ps = popSheet; popSheet = null;
        if (ps && !fromHistory) ps();
        if (sheet.contains(doc.activeElement) || doc.activeElement === doc.body) {
          (optionsBtn.offsetParent !== null ? optionsBtn : lb).focus();
        }
      }
      global.requestAnimationFrame(() => setView(view));   // the picture area changed size
    };
    optionsBtn.addEventListener('click', () => setSheet(!sheetOpen));
    sheetClose.addEventListener('click', () => setSheet(false));

