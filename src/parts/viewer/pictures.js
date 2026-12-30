    // ---- the pictures ----------------------------------------------------------------
    // Only the picture on screen is loaded at full size. A neighbour shows what the opener's list
    // already has (neighbourSource): its preview, or a placeholder. Its original is fetched when
    // the person moves to it or starts a swipe toward it, never ahead of time with data saver on.
    // Originals are kept by index while they are on screen or a neighbour, so a step back does not
    // global.fetch again.
    const imgs = new Map();
    const imgFor = (i) => {
      let im = imgs.get(i);
      if (!im) {
        const it = nav.items[i];
        im = el('img', { src: it.src, draggable: 'false', decoding: 'async', class: 'ui-viewer-media',
          alt: it.alt || it.name || t('viewerPicture') });
        im.addEventListener('load', () => { failed.delete(i); if (im === current) { waiting(false); renderSheet(); setView(view); } });
        im.addEventListener('error', () => { imgs.delete(i); fail(i, im === current); });
        imgs.set(i, im);
      }
      im.style.transform = '';
      im.classList.remove('ui-viewer-zoomed');
      return im;
    };
    const fail = (i, here) => { failed.add(i); if (here) show(); };
    const pictureOf = { video: 'play', audio: 'music', image: 'image', pdf: 'file-text', page: 'globe', view: 'file-text', file: 'file-text' };
    const link = (label, icon, href, more = {}) => el('a', { class: 'ui-viewer-act', href, ...more }, [UI.icon(icon), el('span', { text: label })]);
    const openLink = (it) => link(t('viewerOpen'), 'external-link', it.href, { target: '_blank', rel: 'noopener noreferrer' });
    const saveLink = (it) => link(t('viewerDownload'), 'download', it.href, { download: it.name });
    const nameOf = (it) => it.name || fileNameFromUrl(it.src) || it.alt || t('viewerFile');
    /** A card in place of a picture: a sound, a file, or what could not be shown. The arrows still work beside it. */
    const card = (it, kids, attrs = {}) => el('div', { class: 'ui-viewer-card', ...attrs }, [
      el('span', { class: 'ui-viewer-card-icon', 'aria-hidden': 'true' }, [UI.icon(pictureOf[it.type])]), ...kids]);
    const nameLines = (it) => [el('p', { class: 'ui-viewer-card-name', text: nameOf(it), dir: 'auto' }), el('p', { class: 'ui-viewer-card-meta', text: factsOf(it) }), ...(it.note ? [el('p', { class: 'ui-viewer-card-note', text: it.note, dir: 'auto' })] : [])];
    const errorFor = (i) => {
      const it = nav.items[i];
      const retry = el('button', { class: 'ui-viewer-act ui-viewer-retry', type: 'button' }, [UI.icon('refresh-cw'), el('span', { text: t('viewerRetry') })]);
      retry.addEventListener('click', () => { failed.delete(i); imgs.delete(i); show(); lb.focus(); });
      const box = card(it, [el('p', { text: t(it.type === 'image' ? 'viewerLoadError' : plays(it.type) ? 'viewerPlayError' : 'viewerShowError') }),
        el('div', { class: 'ui-viewer-card-acts' }, [retry, ...(it.href ? [openLink(it), saveLink(it)] : [])])], { role: 'alert' });
      box.classList.add('ui-viewer-error');
      return box;
    };
    const videoFor = (it, i) => {
      const video = el('video', { src: it.src, autoplay: '', ...(it.loop === false ? {} : { loop: '' }), ...(it.poster ? { poster: it.poster } : {}), playsinline: '', 'aria-label': it.alt || nameOf(it), class: 'ui-viewer-media' });
      const here = () => video === current;
      video.addEventListener('play', () => { if (here()) { unprompt(); chrome.open(); } });
      video.addEventListener('pause', () => { if (here() && !closed) chrome.flash(); });
      video.addEventListener('waiting', () => { if (here()) waiting(true); });
      ['playing', 'canplay', 'loadeddata'].forEach((n) => video.addEventListener(n, () => { if (here()) waiting(false); }));
      video.addEventListener('loadedmetadata', () => { if (here()) { setView(view); renderSheet(); } });
      video.addEventListener('error', () => { if (here()) fail(i, true); });
      return video;
    };
    const audioFor = (it, i) => {
      const audio = el('audio', { src: it.src, autoplay: '', preload: 'metadata' });
      audio.addEventListener('error', () => { if (audio === player) fail(i, true); });
      player = audio;
      return card(it, [...nameLines(it), audio, playBar(audio)]);
    };
    const frameFor = (it) => {
      // A page is somebody's program: it runs apart from this one. The PDF reader of a browser does not start in such a frame.
      const apart = it.type === 'page' ? { sandbox: typeof it.sandbox === 'string' ? it.sandbox : 'allow-scripts allow-forms allow-popups allow-modals allow-downloads', referrerpolicy: 'no-referrer' } : {};
      const frame = el('iframe', { class: 'ui-viewer-frame', title: nameOf(it), ...apart, src: it.src });
      waiting(true);
      frame.addEventListener('load', () => { if (frame.isConnected) waiting(false); });
      return frame;
    };
    const viewFor = (it, i) => {
      const box = el('div', { class: 'ui-viewer-view', tabindex: '0', role: 'document', 'aria-label': nameOf(it) });
      const failure = (e) => { global.console.error('UIComponents.viewer: render failed', e); if (box.isConnected) fail(i, true); };
      const put = (node) => { box.replaceChildren(...(node === undefined || node === null ? [] : [node])); if (box.isConnected) waiting(false); };
      try {
        const got = it.render(it.data, it);
        if (got && typeof got.then === 'function') { waiting(true); got.then(put, failure); } else put(got);
      } catch (e) { global.queueMicrotask(() => failure(e)); }
      return box;
    };
    const mediaFor = (i) => {
      const it = nav.items[i];
      if (failed.has(i)) return errorFor(i);
      if (it.type === 'image') return imgFor(i);
      if (it.type === 'video') return videoFor(it, i);
      if (it.type === 'audio') return audioFor(it, i);
      if (it.type === 'view') return viewFor(it, i);
      if (it.type === 'page' || (it.type === 'pdf' && pdfHere())) return frameFor(it);
      fetchProbe(it);
      return card(it, [...nameLines(it), el('div', { class: 'ui-viewer-card-acts' }, [openLink(it), saveLink(it)])]);
    };
    const neighbourFor = (i) => {
      const it = nav.items[i];
      const how = neighbourSource(it, { video: it.type !== 'image', loaded: imgs.has(i), saveData: wantsSaveData() });
      if (how === 'original') return imgFor(i);
      if (how === 'preview') return el('img', { src: it.thumb, alt: '', draggable: 'false', decoding: 'async', class: 'ui-viewer-media ui-viewer-preview' });
      return el('div', { class: 'ui-viewer-ph' }, it.type === 'image' ? [] : [UI.icon(pictureOf[it.type])]);
    };
    /** Start loading the original one step in `dir` (a swipe toward it, or a step to it). */
    const warm = (dir) => {
      const j = nav.index + dir;
      if (j < 0 || j >= nav.size || imgs.has(j) || failed.has(j)) return;
      const it = nav.items[j];
      if (it.type === 'image' && !wantsSaveData()) imgFor(j);
    };

