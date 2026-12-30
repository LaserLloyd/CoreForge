    /* ---- The two on their stage ---- */
    const panes = [0, 1].map((n) => node('div', { class: 'ui-compare__pane', 'data-n': n }));
    const line = node('div', { class: 'ui-compare__line', role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': 100 }, node('span', { class: 'ui-compare__grip', 'aria-hidden': 'true' }, ['chevron-left', 'chevron-right'].map((i) => UI.icon(i, { className: 'ui-icon--no-mirror' }))));
    const stage = node('div', { class: 'ui-compare__stage', tabindex: -1, 'data-along': upDown && 'y' }, panes, line);
    if (upDown) line.setAttribute('aria-orientation', 'vertical');
    root.append(stage);
    let media = [], beat = 0;
    const nameOf = (n) => items[n].label || (o.labels && o.labels[n]) || t(n ? 'compareAfter' : 'compareBefore', host);
    const shapeOf = (n) => { const m = media[n], it = items[n]; return (m && (m.naturalWidth || m.videoWidth) ? (m.naturalWidth || m.videoWidth) / (m.naturalHeight || m.videoHeight) : it && it.width / it.height) || 0; };

    function fill() {
      pause();
      media = items.map((it, n) => {
        const film = it.type === 'video';
        const m = film ? node('video', { class: 'ui-compare__media', src: it.src, poster: it.poster, preload: 'auto', playsinline: true, 'aria-label': it.alt || nameOf(n) })
          : node('img', { class: 'ui-compare__media', src: it.src, alt: it.alt || nameOf(n), draggable: 'false', decoding: 'async' });
        panes[n].removeAttribute('data-ui-state');
        m.addEventListener(film ? 'loadedmetadata' : 'load', () => { layout(); setView(view); });
        m.addEventListener('error', () => { if (media[n] === m) { panes[n].setAttribute('data-ui-state', 'broken'); m.replaceWith(node('p', { class: 'ui-compare__broken', role: 'alert' }, UI.icon('image-off', { size: 'lg' }), t(film ? 'viewerPlayError' : 'viewerLoadError', host))); } });
        panes[n].replaceChildren(m, node('span', { class: 'ui-compare__name' }, node('bdi', { text: nameOf(n) })));
        return m;
      });
      films();
      turn(mode, true);
      view = { s: 1, tx: 0, ty: 0 }; layout(); setView(view);
    }

    /** Side by side they stand beside or under each other, whichever shows them larger. The stage takes the shape of what is in it. */
    function layout() {
      const shape = shapeOf(0) || shapeOf(1) || 1.5, w = stage.clientWidth, h = stage.clientHeight;
      if (mode === 'side') {
        const beside = root.hasAttribute('data-ui-fill') ? Math.min(w / 2, h * shape) >= Math.min(w, (h / 2) * shape) : shape < 1 || w >= 560;
        stage.setAttribute('data-ui-stand', beside ? 'beside' : 'under');
        stage.style.setProperty('--ui-compare-shape', beside ? shape * 2 : shape / 2);
      } else { stage.removeAttribute('data-ui-stand'); stage.style.setProperty('--ui-compare-shape', shape); }
    }

    /** Where the line stands, or how much of the second shows through: 0 to 100, from the start of a line of text. */
    function move(n) {
      at = within(n, 0, 100);
      const flip = !upDown && isRtl(stage);
      stage.style.setProperty('--ui-compare-at', `${flip ? 100 - at : at}%`);
      stage.style.setProperty('--ui-compare-see', String(at / 100));
      stage.toggleAttribute('data-ui-flip', flip);
      line.setAttribute('aria-valuenow', Math.round(at));
      line.setAttribute('aria-valuetext', `${nameOf(0)}: ${Math.round(at)}%`);
      if (see && mode === 'over') see.value = String(at);
    }

    function turn(name, quiet) {
      const other = name !== mode;
      mode = name;
      root.setAttribute('data-mode', name);
      line.hidden = name !== 'slide';
      line.setAttribute('aria-label', t('compareSlide', host));
      show(true); ticking();
      layout(); move(at); setView(view); draw();
      if (other && !quiet && o.onMode) o.onMode(name);
    }

    /* Taking turns: by itself where movement is welcome, and with each press. */
    function show(which) { first = which; panes.forEach((p, n) => p.toggleAttribute('data-ui-off', mode === 'flicker' && (n === 0) !== first)); }
    function ticking() { global.clearInterval(beat); beat = 0; if (mode === 'flicker' && !UI.still()) beat = global.setInterval(() => show(!first), pace); }
