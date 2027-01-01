  /* ---- What a view shows, set by hand ----
     All of the picture, alive, with a square on it and the round cut inside that: what is dimmed is not seen, in a round frame the corners are not either. Dragged it moves, by a corner, two fingers or the
     wheel it gets larger or smaller. framer(o): { say, btn, rig(), frames: { at(k), own(k), set(k, { x, y, w } or null) } }. Nothing is cut out of the picture: three numbers for each name go into the file. */
  function framer(o) {
    const { say, btn } = o, host = node('div', { class: 'ui-maker__framed' }), corner = (k, n) => node('button', { type: 'button', class: 'ui-maker__corner', 'data-ui-corner': k, tabindex: n ? '-1' : null, 'aria-hidden': n ? 'true' : null, 'aria-label': say('frameSize') });
    const cut = node('div', { class: 'ui-maker__cut', role: 'group', tabindex: '0', 'aria-label': say('frameMove') }, ...['se', 'sw', 'ne', 'nw'].map(corner)), sheet = node('div', { class: 'ui-maker__sheet' }, host, cut), area = node('div', { class: 'ui-maker__framing' }, sheet);
    const auto = btn('frameAuto', () => { keepSoon(0, null); cut.focus({ preventScroll: true }); }, { class: 'ui-btn ui-btn--sm' }), el = node('div', { class: 'ui-maker__frames', hidden: true }, area, node('p', { class: 'ui-maker__hint' }, say('frameHint')), auto);
    let name = '', now = null, size = [1, 1], bot = null, shown = '', timer = 0, hand = null, moves = 0; const down = new Map();
    /* As large as the picture's longer side at most, and past its edge only as far as there is room around it: all four corners stay in reach. */
    const held = ({ x, y, w }) => { const most = max(...size), wide = clamp(w, most / 16, most), at = (v, all) => { const room = max(0, (most * 1.2 - wide) / 2); return clamp(v, all / 2 - room, all / 2 + room); }; return { x: at(x, size[0]), y: at(y, size[1]), w: wide }; };
    function lay() { const [W, H] = size; Object.assign(cut.style, { left: (now.x - now.w / 2) / W * 100 + '%', top: (now.y - now.w / 2) / H * 100 + '%', inlineSize: now.w / W * 100 + '%' }); auto.disabled = !o.frames.own(name); }
    const to = (v) => { now = held(v); lay(); };
    /* Kept when the hand lets go, a moment after the last turn of the wheel or key. */
    function keepSoon(ms, v) { clearTimeout(timer); const k = name, job = () => { timer = 0; o.frames.set(k, v === null ? null : { x: round(now.x), y: round(now.y), w: round(now.w) }); }; if (ms) timer = global.setTimeout(job, ms); else job(); }
    const settle = () => { if (timer) keepSoon(0); };
    /* What is soft moves while the frame does, so a cut edge is seen at once. */
    const stir = () => { const t = performance.now(); if (!bot || t < moves) return; moves = t + MOVING.length; if (o.soft()) bot.play(MOVING); };
    const two = () => { const [a, b] = [...down.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, wide: hypot(a[0] - b[0], a[1] - b[1]) || 1 }; };
    /* One dot of the screen in dots of the picture. */
    const grain = () => size[0] / (sheet.getBoundingClientRect().width || 1);
    function begin(at, by) { hand = down.size > 1 ? { kind: 'two', from: two(), was: now } : { kind: by ? 'size' : 'move', from: at, was: now, by: by && { x: /e$/.test(by) ? 1 : -1, y: /^s/.test(by) ? 1 : -1 } }; }
    area.addEventListener('pointerdown', (e) => {
      if (e.button || down.size > 1 || (!down.size && !cut.contains(e.target))) return; e.preventDefault(); down.set(e.pointerId, [e.clientX, e.clientY]); try { area.setPointerCapture(e.pointerId); } catch (x) { /* it moves without */ }
      const k = e.target.dataset && e.target.dataset.uiCorner; (k ? cut.querySelector('button') : cut).focus({ preventScroll: true }); cut.setAttribute('data-ui-held', ''); begin([e.clientX, e.clientY], k); stir();
    });
    area.addEventListener('pointermove', (e) => {
      if (!down.has(e.pointerId) || !hand) return; down.set(e.pointerId, [e.clientX, e.clientY]); const g = grain(), { was, from, by } = hand; stir();
      if (hand.kind === 'two') { const q = two(); to({ x: was.x + (q.x - from.x) * g, y: was.y + (q.y - from.y) * g, w: was.w * q.wide / from.wide }); return; }
      const dx = (e.clientX - from[0]) * g, dy = (e.clientY - from[1]) * g; if (hand.kind === 'move') { to({ x: was.x + dx, y: was.y + dy, w: was.w }); return; }
      /* The corner across from it stays. */
      const w = held({ x: 0, y: 0, w: was.w + (dx * by.x + dy * by.y) / 2 }).w, d = (w - was.w) / 2; to({ x: was.x + d * by.x, y: was.y + d * by.y, w });
    });
    ['pointerup', 'pointercancel'].forEach((type) => area.addEventListener(type, (e) => { if (!down.delete(e.pointerId)) return; if (down.size) { begin([...down.values()][0]); return; } const was = hand && hand.was; hand = null; cut.removeAttribute('data-ui-held'); if (moved(was)) keepSoon(0); }));
    let first = null; const moved = () => { const k = JSON.stringify(now), yes = k !== first; first = k; return yes; };
    area.addEventListener('wheel', (e) => { e.preventDefault(); stir(); to(Object.assign({}, now, { w: now.w * Math.exp(clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -120, 120) * .0012) })); keepSoon(350); }, { passive: false });
    cut.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return; const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], step = max(...size) * (e.shiftKey ? .04 : .008), more = { '+': 1, '=': 1, '-': -1 }[e.key] || (way && e.target !== cut ? way[0] + way[1] : 0); if (!way && !more) return;
      e.preventDefault(); e.stopPropagation(); stir(); to(more ? Object.assign({}, now, { w: now.w + more * step * 2 }) : { x: now.x + way[0] * step, y: now.y + way[1] * step, w: now.w }); keepSoon(350);
    });
    /* The character as it is now, all of it. Made anew only when its picture is another one. */
    async function update(k) {
      if (el.hidden) return; const rig = o.rig(); if (!rig) return; if (k !== name) settle(); name = k; size = rig.size.slice(); const f = o.frames.at(k); if (!hand && !timer && f) { now = { x: f.x, y: f.y, w: f.w }; first = JSON.stringify(now); } lay();
      const [W, H] = size; sheet.style.aspectRatio = W + ' / ' + H; sheet.style.inlineSize = W / max(W, H) / 1.2 * 100 + '%'; const sign = [W, H, Object.values(rig.images).reduce((n, v) => n + v.length, 0)].join(); if (sign === shown) return; shown = sign;
      const all = Object.assign({}, rig, { shape: 'full' }); delete all.views; if (bot) { await bot.avatar(all); return; } bot = UI.stage(host, { avatar: all, shape: 'full', ring: false, touch: false, personality: { sleep: false } }); await bot.ready;
    }
    return { el, update, get on() { return !el.hidden; }, open(k) { el.hidden = false; update(k); cut.focus({ preventScroll: true }); }, close() { settle(); el.hidden = true; down.clear(); hand = null; shown = ''; if (bot) bot.destroy(); bot = null; host.replaceChildren(); } };
  }
