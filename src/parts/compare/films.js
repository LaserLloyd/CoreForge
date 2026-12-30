    /* ---- Two videos kept in step: the longer one leads, the other follows its clock ---- */
    let lead = null, playing = false, wants = false, loud = -1, frame = 0;
    const deck = node('div', { class: 'ui-compare__deck', hidden: true });
    const both = () => media.filter((m) => m.tagName === 'VIDEO' && m.isConnected);
    const longest = () => Math.max(0, ...both().map((m) => m.duration || 0));

    function films() {
      lead = both()[0] || null; loud = -1; wants = false;
      deck.hidden = !lead;
      both().forEach((m) => {
        m.muted = true;
        m.addEventListener('loadedmetadata', () => { lead = both().sort((a, b) => (b.duration || 0) - (a.duration || 0))[0]; tell(); if (o.autoplay && !wants) play(); });
        // One has run out of data: both wait, so neither gets ahead.
        m.addEventListener('waiting', () => { if (playing && !m.ended) hold(); });
        m.addEventListener('canplay', () => { if (wants && !playing && both().every((x) => x.readyState > 2 || x.ended)) start(); });
        m.addEventListener('ended', () => { if (m !== lead) return; if (o.loop) { seek(0); start(); } else { pause(); } });
        ['timeupdate', 'seeked'].forEach((type) => m.addEventListener(type, () => { if (m === lead) tell(); }));
      });
      drawDeck();
    }
    function start() {
      playing = true;
      both().forEach((m) => { if (!m.ended && m.currentTime < (m.duration || Infinity) - .02) m.play().catch(() => {}); });
      global.cancelAnimationFrame(frame); step(); tell();
    }
    function hold() { playing = false; global.cancelAnimationFrame(frame); both().forEach((m) => m.pause()); }
    function play() { if (!lead) return; wants = true; if (lead.ended) seek(0); start(); }
    function pause() { wants = false; if (lead) { hold(); tell(); } }
    function seek(to) { both().forEach((m) => { m.currentTime = within(to, 0, Math.max(0, (m.duration || 0) - .01)); }); tell(); }
    /** A small lag is made good by running a little faster or slower, a large one with a jump. */
    function step() {
      if (!playing) return;
      both().forEach((m) => {
        if (m === lead) return;
        const off = m.currentTime - Math.min(lead.currentTime, m.duration || Infinity);
        if (Math.abs(off) > .3) m.currentTime = lead.currentTime; else m.playbackRate = Math.abs(off) > .02 ? within(1 - off * 2, .75, 1.25) : 1;
      });
      frame = global.requestAnimationFrame(step);
    }

    const start0 = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon', type: 'button', on: { click: () => (wants ? pause() : play()) } });
    const place = node('input', { class: 'ui-range', type: 'range', min: 0, max: 0, step: 'any', dir: 'ltr', on: { input: () => seek(Number(place.value)) } });
    const time = node('span', { class: 'ui-compare__time', dir: 'ltr' });
    const sound = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', on: { click: () => { loud = loud === 1 ? -1 : loud + 1; media.forEach((m, n) => { m.muted = n !== loud; }); drawDeck(); } } });
    deck.append(start0, place, time, sound);
    root.append(deck);
    function tell() {
      if (!lead) return;
      place.max = String(longest()); place.value = String(lead.currentTime);
      time.textContent = `${clock(lead.currentTime)} / ${clock(longest() || NaN)}`;
      place.setAttribute('aria-valuetext', time.textContent);
      if (start0.dataset.on !== String(wants)) { start0.dataset.on = String(wants); start0.replaceChildren(UI.icon(wants ? 'pause' : 'play')); start0.setAttribute('aria-label', t(wants ? 'viewerPause' : 'viewerStart', host)); }
    }
    function drawDeck() {
      if (!lead) return;
      place.setAttribute('aria-label', t('viewerPlace', host));
      sound.replaceChildren(UI.icon(loud < 0 ? 'volume-off' : 'volume'), node('span', { text: loud < 0 ? '' : nameOf(loud) }));
      sound.setAttribute('aria-label', loud < 0 ? t('viewerUnmute', host) : `${t('viewerVolume', host)}: ${nameOf(loud)}`);
      start0.dataset.on = ''; tell();
    }
