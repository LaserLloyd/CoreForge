    /* ---- The tools under the stage ---- */
    const panel = node('div', { class: 'ui-crop__panel' }), bar = node('div', { class: 'ui-crop__bar', role: 'toolbar' });
    root.append(panel, bar);
    let shows = [];                       // what has to be right again after each change
    const button = (word, icon, run, more) => node('button', Object.assign({ class: 'ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon', type: 'button', 'aria-label': t(word, host), title: t(word, host), on: { click: run } }, more), UI.icon(icon));
    const choice = (label, list, now, run) => {
      const buttons = list.map(([value, word, icon]) => node('button', { type: 'button', 'data-value': value, on: { click: () => run(value) } }, icon && UI.icon(icon, { size: 'sm' }), node('span', { text: word })));
      shows.push(() => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === String(now())))));
      return node('div', { class: 'ui-segmented', role: 'group', 'aria-label': label }, buttons);
    };
    /** A slider with its name and value. Pressed twice it goes back to `rest`. */
    const slider = (word, { min, max, step = 1, rest, unit = '' }, now, run, end = () => {}) => {
      const value = node('output', { class: 'ui-crop__value', dir: 'ltr' });
      const input = node('input', { class: 'ui-range', type: 'range', dir: 'ltr', min, max, step, 'aria-label': t(word, host), on: { input: () => { run(Number(input.value)); end(); }, dblclick: () => { if (rest !== undefined) { run(rest); end(); } } } });
      shows.push(() => { const v = now(); if (Number(input.value) !== v) input.value = String(v); value.textContent = `${Math.round(v * 10) / 10}${unit}`; input.setAttribute('aria-valuetext', value.textContent); });
      return node('label', { class: 'ui-crop__slider' }, node('span', { text: t(word, host) }), input, value);
    };
    const quarter = (word, way) => { const b = button(word, 'refresh-cw', () => act('turn', way), { class: `ui-btn ui-btn--ghost ui-btn--sm${way < 0 ? ' ui-crop__mirrored' : ''}` }); b.append(node('span', { dir: 'ltr', text: way < 0 ? '−90°' : '+90°' })); return b; };
    const nameOf = (shapeName) => ({ free: t('cropFree', host), original: t('cropOriginal', host), square: t('cropSquare', host), circle: t('cropCircle', host) })[shapeName] || shapeName;

    const PANELS = {
      crop() {
        const turned = (name) => name.split(':').reverse().join(':');
        // A shape such as 4:3 is turned by pressing it again.
        const shapes = choice(t('cropShape', host), o.shapes.map((s) => [s, nameOf(s)]), () => (o.shapes.includes(S.shape) ? S.shape : turned(S.shape)), (name) => act('shape', name === S.shape && name.includes(':') ? turned(name) : name));
        shapes.querySelectorAll('button').forEach((b) => { if (b.dataset.value.includes(':')) { b.title = t('cropTurnShape', host); shows.push(() => { b.lastChild.textContent = S.shape === turned(b.dataset.value) ? S.shape : b.dataset.value; }); } });
        return [o.shapes.length > 1 && shapes,
          node('span', { class: 'ui-crop__group' },
            quarter('cropLeft', -1), quarter('cropRight', 1),
            button('cropFlipX', 'arrow-up-down', () => act('flip', 'flipX'), { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon ui-crop__lying' }), button('cropFlipY', 'arrow-up-down', () => act('flip', 'flipY'))),
          slider('cropStraighten', { min: -45, max: 45, step: .1, rest: 0, unit: '°' }, () => S.angle, (v) => { straighten(v); aimed(); lean(); }, () => keep('angle'))];
      },
      light: () => [['cropBright', 'light'], ['cropContrast', 'contrast'], ['cropColour', 'colour'], ['cropWarmth', 'warmth']]
        .map(([word, key]) => slider(word, { min: -100, max: 100, rest: 0 }, () => S[key], (v) => { S = Object.assign({}, S, { [key]: v }); draw(); }, () => keep(key)))
        .concat(both()),
      mask: () => [choice(t('cropMask', host), [['brush', t('cropBrush', host), 'pencil'], ['lasso', t('cropLasso', host), 'lasso']], () => (lasso ? 'lasso' : 'brush'), (v) => { lasso = v === 'lasso'; tell(); }),
        node('span', { class: 'ui-crop__group' }, pressed(button('cropErase', 'eraser', () => { erase = !erase; tell(); }), () => erase),
          node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', text: t('cropInvert', host), on: { click: invert } }), node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', text: t('clear', host), on: { click: clear } })),
        slider('viewerSize', { min: 2, max: 300, rest: o.brush }, () => brush, (v) => { brush = v; hover(stage.clientWidth / 2, stage.clientHeight / 2); tell(); }),
        slider('cropSoft', { min: 0, max: 100, rest: o.soft * 100, unit: '%' }, () => Math.round(soft * 100), (v) => { soft = v / 100; tell(); })],
      file() {
        const field = (word, key) => {
          const input = node('input', { class: 'ui-input ui-crop__number', type: 'number', inputmode: 'numeric', min: 1, dir: 'ltr', on: { input: () => { size = Number(input.value) > 0 ? { [key]: Number(input.value), [key === 'width' ? 'height' : 'width']: undefined, long: undefined } : {}; tell(); } } });
          shows.push(() => { if (doc.activeElement !== input) input.value = String(outSize()[key]); });
          return node('label', { class: 'ui-crop__field' }, node('span', { text: t(word, host) }), input);
        };
        const heavy = node('output', { class: 'ui-crop__heavy' }), grade = slider('cropQuality', { min: 10, max: 100, unit: '%' }, () => Math.round(quality * 100), (v) => { quality = v / 100; tell(); });
        let asked = 0;
        // Made once to say how large the file is.
        shows.push(() => { grade.hidden = type === 'image/png'; global.clearTimeout(asked); asked = global.setTimeout(async () => { if (!heavy.isConnected) return; const n = asked, blob = await me.blob(); if (n === asked) heavy.textContent = UI.fileSize(blob.size); }, 400); });
        return [node('span', { class: 'ui-crop__group ui-crop__sizes' }, field('cropWidth', 'width'), field('cropHeight', 'height')), choice(t('cropType', host), Object.entries(TYPES), () => type, (v) => { type = v; tell(); }), grade, heavy];
      }
    };
    const pressed = (b, now) => { shows.push(() => b.setAttribute('aria-pressed', String(now()))); return b; };
    const both = () => pressed(node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm', type: 'button', on: { click: () => cut(split < 0 ? 50 : -1) } }, UI.icon('columns'), t('cropBefore', host)), () => split >= 0);
    let leaning = 0;
    function lean() { stage.setAttribute('data-ui-lean', ''); global.clearTimeout(leaning); leaning = global.setTimeout(() => stage.removeAttribute('data-ui-lean'), 900); }

    function turnTo(name) {
      const other = name !== mode;
      mode = name; shows = [];
      root.setAttribute('data-mode', name);
      stage.setAttribute('aria-label', t(name === 'mask' ? 'cropPaint' : 'cropMove', host));
      line.setAttribute('aria-label', t('cropBefore', host));
      edges.forEach((e) => { e.setAttribute('aria-label', t(EDGES[e.dataset.edge][2], host)); e.tabIndex = name === 'crop' ? 0 : -1; });
      panel.replaceChildren(...PANELS[name]().filter(Boolean));
      bar.setAttribute('aria-label', t('viewerToolbar', host));
      const back1 = button('undo', 'undo-2', undo), again = button('redo', 'redo-2', redo), anew = button('cropReset', 'history', () => me.reset(), { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-crop__anew' });
      anew.append(node('span', { text: t('cropReset', host) }));
      shows.push(() => { back1.disabled = !me.canUndo; again.disabled = !me.canRedo; anew.disabled = !me.canUndo; });
      const tabs = o.tools.length > 1 && choice(t('cropLabel', host), o.tools.map((x) => [x, t(TOOLS[x][0], host), TOOLS[x][1]]), () => mode, (x) => { turnTo(x); const b = bar.querySelector(`[data-value="${x}"]`); if (b) b.focus(); });
      bar.replaceChildren(...[tabs, node('span', { class: 'ui-crop__room' }), node('span', { class: 'ui-crop__group' }, back1, again, anew)].filter(Boolean));
      hover();
      if (other) { look = { s: 1, x: 0, y: 0 }; if (name !== 'light') cut(-1); glide(); }
      tell(); draw();
    }
    function tell() {
      if (!S) return;
      shows.forEach((f) => f());
      edges.forEach((e) => { const wide = e.dataset.x !== '0', n = Math.round(wide ? S.w : S.h); e.setAttribute('aria-valuemin', 1); e.setAttribute('aria-valuemax', wide ? lying(S, W, H)[0] : lying(S, W, H)[1]); e.setAttribute('aria-valuenow', n); e.setAttribute('aria-valuetext', `${n} px`); });
      frame.dataset.size = `${outSize().width} × ${outSize().height}`;
    }
    const spoke = () => { root.setAttribute('aria-label', t('cropLabel', host)); if (S) turnTo(mode); };
    doc.addEventListener('ui-strings', spoke);
    stops.push(() => doc.removeEventListener('ui-strings', spoke), () => global.clearTimeout(leaning), () => global.clearTimeout(settling));
