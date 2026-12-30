    /* ---- The stage: the picture, the frame around the piece, and the look at them ---- */
    const sheet = (name) => node('canvas', { class: `ui-crop__sheet ui-crop__${name}`, 'aria-hidden': 'true' });
    const shot = sheet('shot'), was = sheet('was'), veil = sheet('veil'), wait = node('div', { class: 'ui-crop__wait' });
    const EDGES = { left: [-1, 0, 'cropEdgeLeft'], right: [1, 0, 'cropEdgeRight'], top: [0, -1, 'cropEdgeTop'], bottom: [0, 1, 'cropEdgeBottom'] };
    const edges = Object.entries(EDGES).map(([name, [x, y]]) => node('div', { class: 'ui-crop__edge', role: 'slider', tabindex: 0, 'data-edge': name, 'data-x': x, 'data-y': y, 'aria-orientation': x ? 'horizontal' : 'vertical' }));
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => node('div', { class: 'ui-crop__corner', 'data-x': x, 'data-y': y, 'aria-hidden': 'true' }));
    const frame = node('div', { class: 'ui-crop__frame' }, node('div', { class: 'ui-crop__shade' }), edges, corners);
    const line = node('div', { class: 'ui-crop__line', role: 'slider', tabindex: 0, 'aria-valuemin': 0, 'aria-valuemax': 100, hidden: true });
    const ring = node('div', { class: 'ui-crop__ring', hidden: true, 'aria-hidden': 'true' });
    const stage = node('div', { class: 'ui-crop__stage', dir: 'ltr', role: 'application', tabindex: 0 }, shot, was, veil, frame, line, ring, wait);
    root.append(stage);

    // The sliders, as a filter the browser applies while the picture is drawn: the same matrix as in the result.
    const NS = 'http://www.w3.org/2000/svg', id = `ui-crop-${Math.random().toString(36).slice(2)}`;
    const matrix = doc.createElementNS(NS, 'feColorMatrix'), filter = doc.createElementNS(NS, 'filter'), svg = doc.createElementNS(NS, 'svg');
    filter.id = id; filter.setAttribute('color-interpolation-filters', 'sRGB'); svg.setAttribute('class', 'ui-crop__filter'); svg.setAttribute('aria-hidden', 'true');
    filter.append(matrix); svg.append(filter); root.append(svg);

    let view = { k: 1, x: 0, y: 0 };      // how large a pixel is, and where the middle of the picture lies
    let look = { s: 1, x: 0, y: 0 };      // closer, away from cropping: there the piece itself stays as it is
    let held = false, drawing = 0, gliding = 0, sharper = 0, split = -1;

    function aim() {
      const w = stage.clientWidth, h = stage.clientHeight, pad = mode === 'crop' ? 24 : 0, k = Math.min((w - 2 * pad) / S.w, (h - 2 * pad) / S.h);
      if (mode === 'crop') return { k, x: w / 2 - k * S.x, y: h / 2 - k * S.y };
      const roomX = Math.max(0, (S.w * k * look.s - w) / 2), roomY = Math.max(0, (S.h * k * look.s - h) / 2);
      look = { s: look.s, x: within(look.x, -roomX, roomX), y: within(look.y, -roomY, roomY) };
      return { k: k * look.s, x: w / 2 + look.x - k * look.s * S.x, y: h / 2 + look.y - k * look.s * S.y };
    }
    /** At once to where the piece fills the stage. */
    function aimed() { if (!S) return; global.cancelAnimationFrame(gliding); view = aim(); draw(); }
    /** The same, in a moment one can follow. */
    function glide() {
      if (UI.still()) { aimed(); return; }
      const from = view, start = global.performance.now();
      global.cancelAnimationFrame(gliding);
      (function go(now) {
        const p = within((now - start) / 180, 0, 1), e = 1 - (1 - p) ** 3, to = aim(), k = from.k * (to.k / from.k) ** e;
        view = { k, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
        draw(); if (p < 1) gliding = global.requestAnimationFrame(go);
      })(start);
    }
    /** Closer to a place on the stage, from the state `s` seen as `v`; `px, py` came from `fx, fy`. */
    function closer(f, px, py, fx = px, fy = py, s = S, v = view, l = look) {
      const w = stage.clientWidth / 2, h = stage.clientHeight / 2;
      if (mode !== 'crop') { const n = within(l.s * f, 1, 40), k = n / l.s; look = { s: n, x: px - w - (fx - w - l.x) * k, y: py - h - (fy - h - l.y) * k }; aimed(); return; }
      const by = Math.min(f, s.w, s.h), sized = fit(Object.assign({}, s, { w: s.w / by, h: s.h / by }), W, H), k = (v.k * s.w) / sized.w;
      S = fit(Object.assign(sized, { x: (fx - v.x) / v.k - (px - w) / k, y: (fy - v.y) / v.k - (py - h) / k, whole: false }), W, H);
      aimed();
    }

    function draw() { if (!drawing && S) drawing = global.requestAnimationFrame(paint); }
    function clean(c) {
      const dpr = global.devicePixelRatio || 1, w = Math.round(stage.clientWidth * dpr), h = Math.round(stage.clientHeight * dpr), g = c.getContext('2d');
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.restore(); g.save();
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h);
      // Away from cropping only the piece itself is there.
      if (mode !== 'crop') { g.beginPath(); g.rect((view.x + view.k * (S.x - S.w / 2)) * dpr, (view.y + view.k * (S.y - S.h / 2)) * dpr, view.k * S.w * dpr, view.k * S.h * dpr); g.clip(); }
      g.imageSmoothingQuality = 'high';
      g.setTransform(...place(S, view.k * dpr, view.x * dpr, view.y * dpr));
      return g;
    }
    function paint() {
      drawing = 0;
      if (!picture) return;
      for (const c of split < 0 ? [shot] : [shot, was]) {
        const g = clean(c);
        g.drawImage(picture, -W / 2, -H / 2, W, H);
        if (detail) g.drawImage(detail.bitmap, detail.x - W / 2, detail.y - H / 2, detail.w, detail.h);
      }
      const m = matrixOf(S);
      shot.style.filter = m ? `url(#${id})` : '';
      if (m) matrix.setAttribute('values', [0, 1, 2].map((r) => [m[r * 4], m[r * 4 + 1], m[r * 4 + 2], 0, m[r * 4 + 3] / 255].join(' ')).join(' ') + ' 0 0 0 1 0');
      drawVeil();
      Object.assign(frame.style, { left: `${view.x + view.k * (S.x - S.w / 2)}px`, top: `${view.y + view.k * (S.y - S.h / 2)}px`, width: `${view.k * S.w}px`, height: `${view.k * S.h}px` });
      stage.toggleAttribute('data-ui-round', S.shape === 'circle');
      global.clearTimeout(sharper);
      sharper = global.setTimeout(sharpen, 160);
    }
    /** Close up, the copy is coarse: fetch what is seen from the original. */
    async function sharpen() {
      const dpr = global.devicePixelRatio || 1, k = Math.min(1, view.k * dpr);
      if (held || k * W < picture.width * 1.15) return;
      const m = place(S, view.k, view.x, view.y), at = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => back(m, x * stage.clientWidth, y * stage.clientHeight));
      const x = Math.floor(within(Math.min(...at.map((p) => p[0])) + W / 2, 0, W - 1)), y = Math.floor(within(Math.min(...at.map((p) => p[1])) + H / 2, 0, H - 1));
      const w = Math.ceil(within(Math.max(...at.map((p) => p[0])) + W / 2, x + 1, W)) - x, h = Math.ceil(within(Math.max(...at.map((p) => p[1])) + H / 2, y + 1, H)) - y;
      const key = [x, y, w, h, k].join();
      if (detail && detail.key === key) return;
      const from = picture, got = await help.ask('piece', { x, y, w, h, k });
      if (from === picture) { detail = Object.assign(got, { key }); draw(); }
    }

    /** Before on the left of a line, after on its right. -1: no line. */
    function cut(at) {
      split = at < 0 ? -1 : within(at, 0, 100);
      line.hidden = was.hidden = split < 0;
      stage.style.setProperty('--ui-crop-at', `${split}%`);
      line.setAttribute('aria-valuenow', Math.round(split)); line.setAttribute('aria-valuetext', `${t('cropBefore', host)}: ${Math.round(split)}%`);
      draw(); tell();
    }
    const eye = new global.ResizeObserver(aimed);
    eye.observe(stage);
    const stops = [() => eye.disconnect(), () => { global.cancelAnimationFrame(gliding); global.cancelAnimationFrame(drawing); global.clearTimeout(sharper); }];
