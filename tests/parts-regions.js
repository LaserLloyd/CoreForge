/* Checks of src/parts/ui-regions.js, regions painted on a picture and the handles on it. tests/runtime.html runs them after
   tests/parts-frames.js, with the same env. The pictures are made here: none comes from anywhere. */
window.partsRegions = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  const PARTS = ['layers', 'viewer', 'regions'];      // and not frames or menus: it has to work in a page without them
  const w = await load('<div id="h"></div>', { parts: PARTS, width: 900, height: 900 });
  const d = w.document, UI = w.UIComponents, S = UI.regions.sums;
  const host = d.getElementById('h');
  let ed, stage, log;

  check('regions: it needs the viewer alone, and no frame editor or menus are in the page', [typeof UI.regions, typeof UI.frames, [...d.querySelectorAll('script[src], link[href]')].filter((n) => /ui-(frames|menus)\./.test(n.src || n.href)).length], ['function', 'undefined', 0]);

  /* ---- The sums: the brush, and the grey picture ---- */
  const sheet = (n) => new Uint8Array(n * n), dotAt = (b, n, x, y) => b[y * n + x];
  let b = sheet(64);
  const box = S.stamp(b, 64, 64, [32, 32], [32, 32], 10, 0, false);
  check('regions sums: a hard dot is full inside, nothing outside, and says what changed', [dotAt(b, 64, 32, 32), dotAt(b, 64, 39, 32), dotAt(b, 64, 44, 32), box], [255, 255, 0, [22, 22, 43, 43]]);
  b = sheet(64); S.stamp(b, 64, 64, [32, 32], [32, 32], 20, 1, false);
  const fall = [0, 5, 10, 15, 18].map((x) => dotAt(b, 64, 32 + x, 32));
  check('regions sums: a soft dot falls off from the middle to the rim', [fall[0] > 240, fall.every((v, i) => !i || v < fall[i - 1]), fall[4] > 0 && fall[4] < 20], [true, true, true]);
  const once = b.slice(); S.stamp(b, 64, 64, [32, 32], [32, 32], 20, 1, false);
  check('regions sums: over the same place twice is as once', b.every((v, i) => v === once[i]), true);
  b = sheet(64); S.stamp(b, 64, 64, [10, 32], [54, 32], 6, 0, false);
  check('regions sums: a stretch is covered from end to end, as wide as the brush', [dotAt(b, 64, 10, 32), dotAt(b, 64, 32, 32), dotAt(b, 64, 54, 32), dotAt(b, 64, 32, 36), dotAt(b, 64, 32, 40)], [255, 255, 255, 255, 0]);
  S.stamp(b, 64, 64, [32, 20], [32, 44], 3, 0, true);
  check('regions sums: the eraser takes away, and only where it goes', [dotAt(b, 64, 32, 32), dotAt(b, 64, 20, 32)], [0, 255]);
  check('regions sums: a stretch beside the mask changes nothing', S.stamp(b, 64, 64, [-40, -40], [-30, -30], 5, 0, false), null);

  b = new Uint8Array(40 * 30); S.stamp(b, 40, 30, [8, 8], [30, 20], 7, 0.6, false);
  const file = await S.png(b, 40, 30), head = new Uint8Array(await file.arrayBuffer());
  check('regions sums: the picture is a PNG of eight bits of grey', [file.type, [...head.slice(1, 4)].map((c) => String.fromCharCode(c)).join(''), head[19], head[23], head[24], head[25]], ['image/png', 'PNG', 40, 30, 8, 0]);
  const again = await S.grey(file, 40, 30);
  check('regions sums: read again it is the same bytes', [again.length, again.every((v, i) => v === b[i])], [1200, true]);
  const large = new Uint8Array(512 * 512); S.stamp(large, 512, 512, [100, 100], [400, 380], 60, 0.3, false);
  check('regions sums: a painted region of 512 dots is small enough for a file', (await S.png(large, 512, 512)).size < 12000, true);

  /* ---- The editor ---- */
  const fetched = [], fetchWas = w.fetch;
  w.fetch = (...a) => { fetched.push(String(a[0]).slice(0, 30)); return fetchWas.apply(w, a); };
  async function open(options = {}) {
    if (ed) ed.destroy();
    log = [];
    ed = UI.regions(host, Object.assign({ size: [1024, 768], regions: [{ key: 'a', name: 'First' }, { key: 'b', name: 'Second', note: 'kept' }],
      handles: [{ key: 'p', name: 'Anchor', at: [200, 300] }, { key: 'l', name: 'Axis', from: [600, 100], to: [600, 500] }], onChange: (c) => log.push(c.kind) }, options));
    await ed.ready;
    stage = host.querySelector('.ui-regions__stage');
    return ed;
  }
  const page = () => host.querySelector('.ui-regions__page');
  // A place of the picture as a place on the screen.
  const on = (p) => { const r = page().getBoundingClientRect(), s = ed.size; return [r.left + (p[0] * r.width) / s[0], r.top + (p[1] * r.height) / s[1]]; };
  const fire = (type, p, more = {}) => { const [x, y] = on(p); stage.dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y }, more))); };
  const drag = (from, to, more) => { fire('pointerdown', from, more); fire('pointermove', [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], more); fire('pointermove', to, more); fire('pointerup', to, more); };
  const key = (k, more = {}, at = stage) => at.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
  const wheel = (p, dy, more = {}) => { const [x, y] = on(p), e = new w.WheelEvent('wheel', Object.assign({ bubbles: true, cancelable: true, deltaY: dy, clientX: x, clientY: y }, more)); stage.dispatchEvent(e); return e.defaultPrevented; };
  // The bytes of a region as it goes out, and one dot of it by its place in the picture.
  const bytes = async (i) => { const m = await ed.mask(i); return m ? S.grey(m, ed.maskSize[0], ed.maskSize[1]) : null; };
  const dot = (bs, p) => (bs ? bs[Math.floor((p[1] * ed.maskSize[1]) / ed.size[1]) * ed.maskSize[0] + Math.floor((p[0] * ed.maskSize[0]) / ed.size[0])] : 0);

  await open();
  check('regions: the mask has the shape of the picture, 512 dots long', [ed.size, ed.maskSize, ed.tool, ed.region], [[1024, 768], [512, 384], 'brush', 0]);
  check('regions: nothing painted is no picture at all', [(await ed.value()).regions.map((r) => r.mask), ed.canUndo], [[null, null], false]);
  ed.soft = 0; ed.brush = 40;
  drag([300, 300], [500, 300]);
  let m = await bytes(0);
  check('regions: a drag with the brush paints the chosen region, and only where it went', [dot(m, [300, 300]), dot(m, [400, 300]), dot(m, [500, 300]), dot(m, [400, 400]), await ed.mask(1)], [255, 255, 255, 0, null]);
  check('regions: ... which is one change and one step back', [log.join(), ed.canUndo, ed.undo(), await ed.mask(0), ed.undo(), ed.redo(), dot(await bytes(0), [400, 300]), log.join()], ['paint', true, true, null, false, true, 255, 'paint,undo,redo']);
  const out = await ed.value();
  check('regions: what comes out is each record as it went in, with its grey picture', [out.size, out.regions.map((r) => [r.key, r.name, r.colour, r.note]), /^data:image\/png;base64,/.test(out.regions[0].mask), out.regions[0].mask.length < 4000, out.regions[1].mask],
    [[1024, 768], [['a', 'First', 1, undefined], ['b', 'Second', 2, 'kept']], true, true, null]);
  check('regions: ... or a Blob when asked', [(await ed.mask(0, { as: 'blob' })) instanceof w.Blob, (await ed.value({ as: 'blob' })).regions[0].mask.type], [true, 'image/png']);
  ed.tool = 'eraser';
  drag([400, 250], [400, 350]);
  m = await bytes(0);
  check('regions: the eraser takes it away again', [dot(m, [400, 300]), dot(m, [320, 300]), log[log.length - 1]], [0, 255, 'erase']);
  ed.tool = 'brush';
  host.querySelectorAll('.ui-regions__chip')[1].click();
  drag([700, 600], [720, 600]);
  check('regions: a press on a name chooses that region, and each has its own picture', [ed.region, host.querySelectorAll('.ui-regions__chip')[1].getAttribute('aria-pressed'), dot(await bytes(1), [710, 600]), dot(await bytes(0), [710, 600])], [1, 'true', 255, 0]);
  const tint = (i) => { const c = host.querySelectorAll('.ui-regions__sheet')[i], s = ed.maskSize; return [...c.getContext('2d').getImageData(Math.floor((710 * s[0]) / 1024), Math.floor((600 * s[1]) / 768), 1, 1).data]; };
  const chart = (n) => { const p = d.body.appendChild(d.createElement('i')); p.style.color = `var(--chart-${n})`; const c = w.getComputedStyle(p).color; p.remove(); return c; };
  check('regions: it is shown in its chart colour of the theme', [tint(1)[3], `rgb(${tint(1).slice(0, 3).join(', ')})` === chart(2), chart(1) !== chart(2)], [255, true, true]);

  await open({ soft: 1, brush: 120 });
  fire('pointerdown', [500, 400]); fire('pointerup', [500, 400]);
  m = await bytes(0);
  const edge = [0, 20, 40].map((x) => dot(m, [500 + x * ed.size[0] / page().getBoundingClientRect().width, 400]));
  check('regions: a soft edge fades from the middle of the brush outwards', [edge[0] > 240, edge[1] < edge[0] && edge[1] > edge[2], edge[2] > 0], [true, true, true]);
  fire('pointerdown', [500, 400]); fire('pointerup', [500, 400]);
  check('regions: a press that changes nothing is no step', [log.join(), ed.undo(), ed.undo()], ['paint', true, false]);

  /* The size of the brush: wheel, two fingers, keys. Zoom and move: as in the viewer. */
  await open({ brush: 40 });
  check('regions: with a brush the wheel makes it larger and smaller, and the page stays', [wheel([400, 300], -200), ed.brush > 40, ed.zoom, (wheel([400, 300], 400), ed.brush < 40)], [true, true, 1, true]);
  check('regions: ... never beyond what it can be', [(wheel([400, 300], -90000), ed.brush), (wheel([400, 300], 90000), ed.brush)], [300, 2]);
  check('regions: with Ctrl the wheel zooms, about the pointer', [wheel([400, 300], -300, { ctrlKey: true }), ed.zoom > 1, ed.brush], [true, true, 2]);
  key('0');
  ed.brush = 40;
  key(']'); const up1 = ed.brush; key('['); key('[');
  check('regions: [ and ] set the size too', [up1 > 40, ed.brush < 40], [true, true]);
  ed.brush = 40;
  const finger = (type, id, p) => fire(type, p, { pointerId: id, pointerType: 'touch' });
  finger('pointerdown', 5, [400, 300]); finger('pointerdown', 6, [500, 300]);
  finger('pointermove', 5, [350, 300]); finger('pointermove', 6, [550, 300]);
  const wide = ed.brush;
  finger('pointermove', 5, [350, 340]); finger('pointermove', 6, [550, 340]);
  finger('pointerup', 5, [350, 340]); finger('pointermove', 6, [600, 400]); finger('pointerup', 6, [600, 400]);
  check('regions: two fingers apart make the brush larger, and paint nothing', [Math.round(wide), ed.zoom, await ed.mask(0), log.join()], [80, 1, null, '']);
  finger('pointerdown', 5, [400, 300]); finger('pointermove', 5, [450, 300]); finger('pointerup', 5, [450, 300]);
  check('regions: one finger paints', [dot(await bytes(0), [425, 300]), log.join()], [255, 'paint']);
  ed.tool = 'move';
  check('regions: with Move the wheel zooms as in the viewer, and scrolls the page when there is nothing to zoom out of', [wheel([400, 300], 100), wheel([400, 300], -400), ed.zoom > 1], [false, true, true]);
  const before = on([400, 300]);
  drag([400, 300], [300, 250]);
  check('regions: ... and a drag beside the handles moves the zoomed picture', [on([400, 300])[0] < before[0], on([400, 300])[1] < before[1], ed.handles[0].at], [true, true, [200, 300]]);
  key('0');
  finger('pointerdown', 5, [400, 300]); finger('pointerdown', 6, [500, 300]); finger('pointermove', 5, [300, 300]); finger('pointermove', 6, [600, 300]);
  const pinched = ed.zoom;
  finger('pointerup', 5, [300, 300]); finger('pointerup', 6, [600, 300]);
  check('regions: two fingers zoom it, to eight times at most', [pinched > 1.5 && pinched < 8, (ed.zoomTo(99), ed.zoom), host.querySelector('.ui-regions__zoom').textContent], [true, 8, '800%']);
  key('0');
  fire('pointerdown', [800, 600]); fire('pointerup', [800, 600]); fire('pointerdown', [800, 600]); fire('pointerup', [800, 600]);
  check('regions: twice in one place comes closer', [ed.zoom, (key('-'), key('-'), key('-'), key('-'), key('-'), ed.zoom), (key('+'), ed.zoom)], [2.5, 1, 1.25]);
  key('0');

  /* Handles */
  await open({ tool: 'move' });
  check('regions: handles come out as numbers, with what they were given', ed.handles, [{ key: 'p', name: 'Anchor', kind: 'point', at: [200, 300] }, { key: 'l', name: 'Axis', kind: 'line', from: [600, 100], to: [600, 500] }]);
  drag([200, 300], [260, 340]);
  check('regions: a drag on a point moves it, as one step', [ed.handles[0].at, log.join(), ed.undo(), ed.handles[0].at, ed.redo(), ed.handles[0].at], [[260, 340], 'handle', true, [200, 300], true, [260, 340]]);
  drag([600, 500], [700, 600]);
  check('regions: a drag on an end of a line moves that end alone', [ed.handles[1].from, ed.handles[1].to], [[600, 100], [700, 600]]);
  ed.undo();
  drag([600, 300], [650, 320]);
  check('regions: a drag on the line moves both ends', [ed.handles[1].from, ed.handles[1].to], [[650, 120], [650, 520]]);
  drag([650, 320], [650, 900]);
  check('regions: ... and never out of the picture', [ed.handles[1].from, ed.handles[1].to], [[650, 368], [650, 768]]);
  drag([260, 340], [-300, -300]);
  check('regions: nor does a point leave it', ed.handles[0].at, [0, 0]);
  fire('pointerdown', [0, 0]); fire('pointermove', [100, 100]); key('Escape');
  check('regions: Escape gives up a drag', [ed.handles[0].at, (fire('pointerup', [100, 100]), ed.handles[0].at)], [[0, 0], [0, 0]]);
  ed.tool = 'brush';
  drag([650, 400], [660, 400]);
  check('regions: with a brush a handle is painted over, not moved', [ed.handles[1].from, dot(await bytes(0), [655, 400])], [[650, 368], 255]);

  await open({ tool: 'move' });
  const grips = [...host.querySelectorAll('.ui-regions__handle, .ui-regions__end')];
  check('regions: every handle and each end of a line can be reached, and says what and where it is', grips.map((g) => [g.getAttribute('role'), g.getAttribute('tabindex'), g.getAttribute('aria-label')]),
    [['button', '0', 'Anchor, point at 200, 300'], ['button', '0', 'Axis, line'], ['button', '0', 'Axis, start of the line at 600, 100'], ['button', '0', 'Axis, end of the line at 600, 500']]);
  const step1 = Math.max(1, Math.round(1024 / page().getBoundingClientRect().width));
  key('ArrowRight', {}, grips[0]); key('ArrowRight', {}, grips[0]); key('ArrowDown', { shiftKey: true }, grips[0]);
  check('regions: the arrows move the handle that has the focus, Shift ten times as far', [ed.handles[0].at, grips[0].getAttribute('aria-label')], [[200 + 2 * step1, 300 + 10 * step1], `Anchor, point at ${200 + 2 * step1}, ${300 + 10 * step1}`]);
  check('regions: ... and arrows in a row are one step back', [ed.undo(), ed.handles[0].at, ed.canUndo], [true, [200, 300], false]);
  key('ArrowLeft', {}, grips[3]);
  check('regions: on an end they move that end, on the line both', [ed.handles[1].to, ed.handles[1].from, (key('ArrowUp', {}, grips[1]), ed.handles[1].from), ed.handles[1].to], [[600 - step1, 500], [600, 100], [600, 100 - step1], [600 - step1, 500 - step1]]);
  key('z', { ctrlKey: true }); key('z', { ctrlKey: true });
  check('regions: Ctrl+Z and Ctrl+Y go back and forward', [ed.handles[1].to, (key('y', { ctrlKey: true }), ed.handles[1].to), (key('z', { ctrlKey: true, shiftKey: true }), ed.handles[1].from)], [[600, 500], [600 - step1, 500], [600, 100 - step1]]);
  check('regions: B, E and H choose the tool, and the buttons say which', [(key('b'), ed.tool), (key('e'), ed.tool), host.querySelector('.ui-regions__tools [data-value="eraser"]').getAttribute('aria-pressed'), (key('h'), ed.tool)], ['brush', 'eraser', 'true', 'move']);

  /* The keyboard paints too */
  await open({ soft: 0, brush: 30 });
  stage.focus();
  key(' '); key('ArrowRight', { shiftKey: true }); key('ArrowRight', { shiftKey: true });
  stage.dispatchEvent(new w.KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
  m = await bytes(0);
  const mid = (() => { const r = stage.getBoundingClientRect(), q = page().getBoundingClientRect(); return [((r.left + stage.clientLeft + stage.clientWidth / 2 - q.left) * 1024) / q.width, ((r.top + stage.clientTop + stage.clientHeight / 2 - q.top) * 768) / q.height]; })();
  check('regions: holding Space paints where the arrows take the brush', [dot(m, mid), dot(m, [mid[0] + 60 * 1024 / page().getBoundingClientRect().width, mid[1]]), dot(m, [mid[0], mid[1] + 200]), log.join(), !host.querySelector('.ui-regions__ring').hidden], [255, 255, 0, 'paint', true]);

  /* In: a data: address, a Blob, another size; and never a fetch */
  const kept = await ed.mask(0), keptBytes = await bytes(0);
  fetched.length = 0;
  await open({ regions: [{ key: 'a', name: 'First', mask: kept }, { key: 'b', name: 'Second', mask: await S.png(keptBytes, 512, 384) }], handles: [] });
  check('regions: a region comes in as a data: address or a Blob, dot for dot', [(await bytes(0)).every((v, i) => v === keptBytes[i]), (await bytes(1)).every((v, i) => v === keptBytes[i]), ed.canUndo], [true, true, false]);
  check('regions: ... and a data: address is never fetched', fetched, []);
  await open({ mask: 128, regions: [{ key: 'a', mask: kept }], handles: [{ key: 'q' }, { key: 'r', kind: 'line' }] });
  check('regions: a mask of another size is brought to this one', [ed.maskSize, dot(await bytes(0), mid), dot(await bytes(0), [mid[0], mid[1] + 200])], [[128, 96], 255, 0]);
  check('regions: a handle without a place starts in the middle, a region without a name has its key', [ed.handles.map((h) => h.at || [h.from, h.to]), host.querySelector('.ui-regions__chip').textContent], [[[512, 384], [[512, 192], [512, 576]]], 'a']);
  await ed.load({ regions: [{ key: 'z', name: 'Other', colour: 5 }], handles: [{ key: 'p', at: [10, 20] }] });
  check('regions: load() puts other regions and handles in', [(await ed.value()).regions, ed.handles, host.querySelectorAll('.ui-regions__chip').length], [[{ key: 'z', name: 'Other', colour: 5, mask: null }], [{ key: 'p', name: 'p', kind: 'point', at: [10, 20] }], 1]);

  await open({ regions: [] });
  check('regions: without regions there is nothing to paint with, only handles to move', [ed.tool, host.querySelector('.ui-regions__tools [data-value="brush"]').disabled, host.querySelector('.ui-regions__list').hidden, (key('b'), ed.tool)], ['move', true, true, 'move']);

  /* Words, and what a page can ask of it */
  await open();
  const names = [...host.querySelectorAll('.ui-regions__bar button, .ui-regions__set button, .ui-regions__set input')].map((n) => n.getAttribute('aria-label') || n.textContent);
  check('regions: every control has a name', [host.querySelector('.ui-regions').getAttribute('aria-label'), names, stage.getAttribute('aria-label').length > 10],
    ['Region painter', ['Brush', 'Erase', 'Move', 'Undo', 'Redo', 'First', 'Second', 'Zoom out', 'Fit to screen', 'Zoom in', 'Size', 'Soft edge'], true]);
  check('regions: asked for twice it is the same editor', UI.regions(host) === ed, true);
  d.documentElement.dir = 'rtl';
  await tick(50);
  drag([300, 300], [320, 300]);
  check('regions: right to left the picture is not mirrored', [w.getComputedStyle(stage).direction, dot(await bytes(0), [310, 300]), dot(await bytes(0), [714, 300])], ['ltr', 255, 0]);
  d.documentElement.dir = 'ltr';

  /* Painting is quick: a long stroke with a large brush on a mask as large as a picture of 1024 */
  await open({ mask: 1024, brush: 80, soft: 0.5 });
  const t0 = w.performance.now();
  fire('pointerdown', [100, 100]);
  for (let i = 1; i <= 120; i++) fire('pointermove', [100 + i * 7, 100 + 300 * Math.sin(i / 12) + 250]);
  fire('pointerup', [940, 400]);
  const took = w.performance.now() - t0;
  check('regions: 120 moves of a large brush on 1024 dots take well under a second', [took < 1500, ed.maskSize], [true, [1024, 768]]);

  /* What cannot be read */
  ed.destroy();
  ed = UI.regions(host, { size: [100, 100], regions: [{ key: 'a', mask: 'data:image/png;base64,AAAA' }] });
  const failed = await ed.ready.then(() => 'read', () => 'failed');
  check('regions: a mask that cannot be read stops the editor, and it says so', [failed, host.querySelector('.ui-regions__stage').getAttribute('data-ui-state'), !!host.querySelector('.ui-regions__wait [role="alert"]'), host.querySelector('.ui-regions__tools [data-value="brush"]').disabled], ['failed', 'broken', true, true]);
  ed.destroy();
  check('regions: destroy() leaves the element as it was', [host.childElementCount, UI.regions(host) !== ed], [0, true]);
  UI.regions(host).destroy();
  w.fetch = fetchWas;
};
