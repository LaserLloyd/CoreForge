    /* ---- waiting: a ring once it takes longer than a blink ----------------------------- */
    const ring = el('div', { class: 'ui-viewer-wait', role: 'status', hidden: '' }, [el('span', { class: 'ui-spinner', 'aria-hidden': 'true' }), el('span', { class: 'ui-visually-hidden' })]);
    stage.append(ring);
    function waiting(on) {
      global.clearTimeout(waiting.timer);
      if (on) waiting.timer = global.setTimeout(() => { ring.hidden = false; ring.lastChild.textContent = t('viewerLoading'); }, 300);
      else { ring.hidden = true; ring.lastChild.textContent = ''; }
    }

    /* ---- playing: the viewer's own bar, so that it stays in place while the video is zoomed ---- */
    function hush() { const p = player; player = null; if (p) { try { p.pause(); } catch { /* gone */ } } }
    const toggle = () => { const p = player; if (!p) return; if (p.paused) { const got = p.play(); if (got) got.catch(() => {}); } else p.pause(); };
    const skip = (by) => { if (player && Number.isFinite(player.duration)) player.currentTime = Math.max(0, Math.min(player.duration, player.currentTime + by)); };
    const fullscreen = () => {
      if (doc.fullscreenElement) { doc.exitFullscreen().catch(() => {}); return; }
      setSheet(false, { remember: false });
      if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
      else if (player && player.webkitEnterFullscreen) player.webkitEnterFullscreen();      // a phone that fills the screen with a video only
    };
    const SPEEDS = [1, 1.25, 1.5, 2, 0.5, 0.75];
    /** Play, place, sound, speed and full screen for one video or sound. */
    function playBar(m) {
      const video = m.tagName === 'VIDEO';
      const set = (b, icon, label) => { b.replaceChildren(UI.icon(icon)); b.setAttribute('aria-label', label); b.title = label; };
      const play = tool('ui-viewer-toggle', t('viewerStart'), []);
      const at = el('input', { class: 'ui-viewer-range ui-viewer-seek', type: 'range', min: '0', max: '0', step: 'any', value: '0', dir: 'ltr', 'aria-label': t('viewerPlace') });
      const time = el('span', { class: 'ui-viewer-time', dir: 'ltr' });
      const mute = tool('ui-viewer-mute', t('viewerMute'), []);
      const loud = el('input', { class: 'ui-viewer-range ui-viewer-loud', type: 'range', min: '0', max: '1', step: '0.05', dir: 'ltr', 'aria-label': t('viewerVolume') });
      const speed = tool('ui-viewer-speed', t('viewerSpeed'), []);
      const full = tool('ui-viewer-full', t('viewerFull'), [UI.icon('maximize-2')]);
      const bar = el('div', { class: `ui-viewer-play${video ? ` ${chromeCls}` : ''}`, role: 'group', 'aria-label': t('viewerPlaying') },
        [play, at, time, mute, loud, speed, ...(video && (stage.requestFullscreen || m.webkitEnterFullscreen) ? [full] : [])]);
      let dragging = false;
      const draw = () => {
        const long = Number.isFinite(m.duration) ? m.duration : 0;
        at.max = String(long); at.disabled = !long;
        if (!dragging) at.value = String(m.currentTime);
        at.style.setProperty('--ui-viewer-done', long ? `${(100 * m.currentTime) / long}%` : '0%');
        const words = `${clock(m.currentTime)} / ${clock(long || NaN)}`;
        time.textContent = words; at.setAttribute('aria-valuetext', words);
      };
      const state = () => set(play, m.paused ? 'play' : 'pause', t(m.paused ? 'viewerStart' : 'viewerPause'));
      const sound = () => {
        const off = m.muted || !m.volume;
        set(mute, off ? 'volume-off' : 'volume', t(off ? 'viewerUnmute' : 'viewerMute'));
        loud.value = String(off ? 0 : m.volume); loud.style.setProperty('--ui-viewer-done', `${off ? 0 : m.volume * 100}%`);
      };
      const pace = () => { speed.textContent = `${m.playbackRate}×`; speed.setAttribute('aria-label', `${t('viewerSpeed')}: ${m.playbackRate}×`); };
      [['play', state], ['pause', state], ['ended', state], ['timeupdate', draw], ['durationchange', draw], ['seeked', draw], ['volumechange', sound], ['ratechange', pace]].forEach(([n, fn]) => m.addEventListener(n, fn));
      play.addEventListener('click', toggle);
      at.addEventListener('input', () => { dragging = true; m.currentTime = Number(at.value); draw(); });
      // A place chosen with the mouse gives the keys back to the viewer, or its bar would never fade again.
      const letGo = (field) => { if (!field.matches(':focus-visible')) rest(true); };
      at.addEventListener('change', () => { dragging = false; letGo(at); });
      loud.addEventListener('change', () => letGo(loud));
      bar.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
      mute.addEventListener('click', () => { if (m.volume) m.muted = !m.muted; else { m.muted = false; m.volume = 1; } });
      loud.addEventListener('input', () => { m.volume = Number(loud.value); m.muted = false; });
      speed.addEventListener('click', () => { m.playbackRate = SPEEDS[(SPEEDS.indexOf(m.playbackRate) + 1) % SPEEDS.length]; });
      full.addEventListener('click', fullscreen);
      state(); draw(); sound(); pace();
      return bar;
    }
    let deck = null;     // the bar of the video on screen
    /** Where the focus rests when nothing is chosen: the dialog, or the text to be scrolled. */
    const rest = (now) => { if (now || doc.activeElement === lb || !lb.contains(doc.activeElement)) (slideCur.querySelector('.ui-viewer-view') || lb).focus({ preventScroll: true }); };

    /* ---- a video the browser will not start: a real button on the picture ------------- */
    const tell = (blocked) => hearers.slice().forEach((fn) => { try { fn({ blocked }); } catch (e) { global.console.error(e); } });
    function showPrompt(before = '') {
      if (prompt || closed) return;
      const words = (typeof unmute === 'string' && unmute) || t('viewerPlay');
      const button = el('button', { class: 'ui-btn ui-viewer-unmute', type: 'button', 'aria-label': words, title: words }, [UI.icon('play'), el('span', { text: words })]);
      button.addEventListener('click', unmuteTap);
      prompt = button;
      slideCur.append(button);
      UI.announce(before + words, lb);
      tell(true);
    }
    function unprompt() {
      turn++; onTap = null; if (!prompt) return;
      const button = prompt; prompt = null;
      const focused = button.contains(doc.activeElement); button.remove();
      if (focused && !closed) lb.focus();
      tell(false);
    }
    /* Everything here runs inside the tap, which is the only time a browser lets a video start. */
    function unmuteTap() {
      const video = kind() === 'video' ? player : null, retry = onTap || (video ? () => video.play() : null);
      const again = onTap; unprompt(); const mine = turn;
      if (!retry) return;
      // Cut short by something newer, or a file that does not play: neither is the browser holding it back.
      const failed = (e) => { if (mine === turn && !(e && /^(AbortError|NotSupportedError)$/.test(e.name))) blocked(again); };
      try { const got = retry(); if (got && got.then) got.then(null, failed); } catch (e) { global.console.warn('viewer: ' + ((e && e.message) || e)); failed(e); }
    }
    function blocked(retry) {
      if (!closed && retry === false) unprompt();
      else if (!closed) { turn++; onTap = typeof retry === 'function' ? retry : null; showPrompt(); }
      return lb;
    }

    // The same address as the sheet's Download (a video too: it is a file like any other).
    const aim = (it) => { dl.hidden = !it.href; dl.setAttribute('href', it.href); dl.setAttribute('download', it.name); };
    const renderPosition = () => {
      counter.replaceChildren(...(nav.label() ? [el('bdi', { dir: 'ltr', text: nav.label() })] : []));
      if (multi) UI.announce(t('viewerPosition', { n: nav.index + 1, total: nav.size }), lb);
      const atStart = !nav.canStep(-1), atEnd = !nav.canStep(1);
      const lost = (atStart && doc.activeElement === prevBtn) || (atEnd && doc.activeElement === nextBtn);
      prevBtn.hidden = atStart;
      nextBtn.hidden = atEnd;
      if (lost) ((atStart ? nextBtn : prevBtn).hidden ? lb : (atStart ? nextBtn : prevBtn)).focus();
    };

    const show = () => {
      const i = nav.index;
      hush();
      unprompt();
      waiting(false);
      if (deck) { deck.remove(); deck = null; }
      current = null;
      const shown = mediaFor(i);
      const it = nav.current();
      const ok = !failed.has(i);
      if (shown.classList.contains('ui-viewer-media')) current = shown;
      if (current && it.type === 'video') { player = current; deck = playBar(current); stage.append(deck); }
      if (current && (it.type === 'video' ? current.readyState < 2 : !current.complete)) waiting(true);
      under = null;
      slideCur.replaceChildren(shown);
      if (current && it.thumb && (it.type === 'video' ? current.readyState < 2 : !current.complete)) { shown.after(putUnder(it)); fitUnder(); }
      slideCur.classList.toggle('ui-viewer-fills', ok && fills(it.type) && !shown.classList.contains('ui-viewer-card'));
      lb.setAttribute('data-ui-type', ok ? it.type : 'error');
      const was = held;
      held = !current;
      if (held || was) settle();
      const [before, after] = [i - 1, i + 1];
      slidePrev.replaceChildren(...(before >= 0 ? [neighbourFor(before)] : []));
      slideNext.replaceChildren(...(after < nav.size ? [neighbourFor(after)] : []));
      const keep = new Set([i, i - 1, i + 1]);
      for (const k of [...imgs.keys()]) if (!keep.has(k)) imgs.delete(k);
      view = { s: 1, tx: 0, ty: 0 };
      setView(view);
      zoomGroup.hidden = !canZoom();
      aim(it);
      renderPosition();
      drawPair();
      renderSheet();
      if (!closed && lb.open) rest();
      if (onShow) onShow(given.indexOf(it), it);
      /* autoplay is refused in silence; play() says why. Only that one refusal is "blocked". */
      const video = it.type === 'video' ? player : null;
      if (unmute === false || !video) return;
      const got = video.play();
      if (got) got.catch((e) => {
        if (e && e.name === 'NotAllowedError' && video === current && video.paused) showPrompt(multi ? `${t('viewerPosition', { n: nav.index + 1, total: nav.size })}. ` : '');
      });
    };

