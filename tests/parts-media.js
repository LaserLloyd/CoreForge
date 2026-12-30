/* Checks of the part gallery (and compare and crop). tests/runtime.html runs them with the same env as tests/parts-kit.js. */
window.partsMedia = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI;
  const open = async (body, parts, more) => { if (w && env.done) env.done(w); w = await load(body, Object.assign({ parts }, more)); d = w.document; UI = w.UIComponents; };
  const $ = (q) => d.querySelector(q), $$ = (q) => [...d.querySelectorAll(q)];
  const key = (k, more) => d.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
  const until = async (fn, ms = 3000) => { for (let n = 0; n < ms / 20 && !fn(); n++) await tick(20); return !!fn(); };
  const art = (width, height, colour = 'teal') => { const c = Object.assign(document.createElement('canvas'), { width, height }), g = c.getContext('2d'); g.fillStyle = colour; g.fillRect(0, 0, width, height); return c.toDataURL('image/png'); };
  const small = art(8, 8), broad = art(16, 8, 'navy');
  const many = (n, more = () => ({})) => Array.from({ length: n }, (_, i) => Object.assign({ id: i, src: small + '#' + i, thumb: small, width: 300, height: 200, name: 'p' + i + '.png' }, more(i)));

  /* ---- Gallery ---- */
  await open('<div id="g" style="width: 640px"></div>', ['layers', 'viewer', 'gallery']);
  const { places, step } = UI.gallery.sums;
  {
    const sq = places([1, 2, .5, 1], { layout: 'square', width: 640, size: 200, gap: 8, foot: 20 });
    check('gallery: even tiles, as many columns as fit, with room for the words', [sq.boxes.map((b) => [b.x, b.y, b.w, b.h]), sq.height], [[[0, 0, 208, 228], [216, 0, 208, 228], [432, 0, 208, 228], [0, 236, 208, 228]], 464]);
    const rows = places([1.5, 1.5, 1.5, 1.5, .7, 1], { layout: 'rows', width: 640, size: 200, gap: 8 }), ends = {};
    rows.boxes.forEach((b) => { ends[b.y] = Math.max(ends[b.y] || 0, b.x + b.w); });
    check('gallery: rows are filled to the edge, the last one is not blown up', [Object.values(ends).slice(0, -1).every((x) => x === 640), rows.boxes.every((b) => b.h <= 240)], [true, true]);
    check('gallery: columns go on under the shortest', places([.5, 1, 1, 1], { layout: 'columns', width: 640, size: 200, gap: 8 }).boxes.map((b) => [b.x, b.y]), [[0, 0], [216, 0], [432, 0], [216, 216]]);
    check('gallery: the arrow down goes to what lies below, also from past the end of the last row', [step(sq.boxes, 0, 'down'), step(sq.boxes, 2, 'down'), step(sq.boxes, 3, 'up'), step(sq.boxes, 3, 'next')], [3, 3, 0, 3]);
  }
  let picks = [], ran = [];
  let g = UI.gallery($('#g'), { items: many(5000), select: true, size: 150, onSelect: (list) => { picks = list.map((x) => x.id); }, actions: [{ id: 'go', label: 'Go', key: 'Delete', run: (list) => { ran.push(list.length); } }] });
  const tiles = () => $$('.ui-gallery__tile'), face = (id) => g.tileOf(id).querySelector('.ui-gallery__face');
  check('gallery: of five thousand only those near the window are in the page', [tiles().length > 10 && tiles().length < 120, g.total, parseInt($('.ui-gallery__canvas').style.height, 10) > 100000], [true, 5000, true]);
  w.scrollTo(0, 60000); await tick(80);
  check('gallery: ... and others further down', [tiles().every((n) => Number(n.dataset.id) > 500), tiles().length < 120], [true, true]);
  w.scrollTo(0, 0); await tick(80);
  check('gallery: one stop for Tab, a name, a place in the list', [$$('.ui-gallery__face[tabindex="0"]').length, face(0).getAttribute('aria-label'), g.tileOf(0).getAttribute('aria-setsize'), face(0).getAttribute('role')], [1, 'p0.png', '5000', 'link']);
  face(0).focus(); key('ArrowRight'); key('ArrowDown');
  check('gallery: the arrows go through the grid', d.activeElement === face(5), true);
  key('End'); check('gallery: End brings the last one into the page', [d.activeElement === face(4999), w.scrollY > 100000], [true, true]);
  key('Home'); await tick(80);
  check('gallery: Home the first', [d.activeElement === face(0), w.scrollY], [true, 0]);
  key(' '); key('ArrowRight', { shiftKey: true }); key('ArrowRight', { shiftKey: true });
  check('gallery: Space chooses, Shift and the arrows reach on', [picks, face(1).getAttribute('role'), face(1).getAttribute('aria-checked'), $('.ui-gallery__bar strong').textContent], [[0, 1, 2], 'checkbox', 'true', '3 selected']);
  key('Delete'); await tick();
  check('gallery: an action by its key, and choosing is over', [ran, g.selecting, picks, $('.ui-gallery__bar').hidden], [[3], false, [], true]);
  const click = (id, more) => face(id).dispatchEvent(new w.MouseEvent('click', Object.assign({ bubbles: true, cancelable: true, detail: 1 }, more)));
  click(2, { ctrlKey: true }); click(5, { shiftKey: true }); click(3);
  check('gallery: Ctrl, Shift, then plain presses choose', picks, [2, 4, 5]);
  key('Escape'); check('gallery: Escape ends it', [g.selecting, picks], [false, []]);
  {
    const at = (id) => { const r = face(id).getBoundingClientRect(); return { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; };
    const send = (type, id, more) => face(id).dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true }, at(id), more)));
    send('pointerdown', 1); send('pointermove', 2); await tick(40); send('pointermove', 6); await tick(40); send('pointermove', 4); await tick(40); send('pointerup', 4);
    check('gallery: a drag over several chooses them, and lets go of those it comes back from', picks, [1, 2, 3, 4]);
    g.selecting = false; await tick();
    send('pointerdown', 1, { pointerType: 'touch' }); await tick(450); send('pointermove', 3, { pointerType: 'touch' }); await tick(40); send('pointerup', 3, { pointerType: 'touch' });
    check('gallery: a finger rests first', picks, [1, 2, 3]);
    g.selected = []; await tick();
    check('gallery: ... and nothing chosen ends it', g.selecting, false);
  }
  g.remove([0, 1]); check('gallery: taken away', [g.total, g.tileOf(1), face(2).getAttribute('aria-label')], [4998, null, 'p2.png']);
  const kept = g.tileOf(3); g.items = g.items.slice(0, 40); check('gallery: other items, the same tiles', [g.total, g.tileOf(3) === kept], [40, true]);
  g.update(3, { name: 'other.png' }); check('gallery: news for one', [face(3).getAttribute('aria-label'), g.tileOf(3) === kept], ['other.png', false]);

  /* into the viewer and back */
  click(4); const dialog = $('dialog.ui-viewer');
  check('gallery: opens in the viewer, in the same order', [dialog.open, dialog.querySelector('.ui-viewer-counter').textContent], [true, '3 / 40']);
  dialog.querySelector('.ui-viewer-next').click(); await tick(400); dialog.dismiss();
  check('gallery: the focus comes back to the one seen last', [$('dialog.ui-viewer'), d.activeElement === face(5)], [null, true]);
  g.destroy(); check('gallery: gone', [$('#g').children.length, UI.gallery.of($('#g'))], [0, undefined]);

  /* pages from a server, failures, days */
  const asked = []; let fail = true;
  g = UI.gallery($('#g'), { size: 150, page: 20, group: 'day', source: async ({ offset, limit, cursor }) => {
    asked.push([offset, cursor]); if (offset === 20 && fail) { fail = false; throw new Error('gone'); }
    return { items: many(limit, (i) => ({ id: offset + i, date: new Date(2026, 4, 20 - Math.floor((offset + i) / 15)) })), total: 45, next: 'c' + offset };
  } });
  check('gallery: waiting is drawn', [$('.ui-gallery').getAttribute('aria-busy'), $$('.ui-gallery__wait .ui-skeleton').length], ['true', 12]);
  await until(() => g.items.length); w.scrollTo(0, 400); await until(() => $('.ui-gallery__tail button'));
  check('gallery: a page that fails leaves the rest and a button', [g.items.length, $('.ui-gallery__tail [role="alert"]').textContent], [20, 'The rest could not be loaded.']);
  $('.ui-gallery__tail button').click(); await until(() => g.items.length >= 40); w.scrollTo(0, 5000); await until(() => g.items.length >= 45);
  check('gallery: page after page to the end, with the cursor', [asked, g.items.length, $('.ui-gallery__tail').children.length], [[[0, null], [20, 'c0'], [20, 'c0'], [40, 'c20']], g.items.length, 0]);
  w.scrollTo(0, 0); await tick(80);
  check('gallery: days have headings', $$('.ui-gallery__title').slice(0, 2).map((n) => /May/.test(n.textContent) && n.textContent), [UI.formatDate(new Date(2026, 4, 20), { weekday: 'long', day: 'numeric', month: 'long' }), UI.formatDate(new Date(2026, 4, 19), { weekday: 'long', day: 'numeric', month: 'long' })]);
  g.destroy();
  g = UI.gallery($('#g'), { items: async () => { throw new Error('no'); } }); await tick();
  check('gallery: nothing came', !!$('.ui-gallery .ui-fault button'), true); g.destroy();
  g = UI.gallery($('#g'), { items: [], empty: 'No pictures yet' }); check('gallery: nothing there', $('.ui-empty').textContent, 'No pictures yet'); g.destroy();

  /* shapes that are not known, broken pictures, files, a job */
  g = UI.gallery($('#g'), { layout: 'rows', size: 100, captions: 'below', items: [{ id: 'a', src: broad }, { id: 'b', src: 'not-there.png' }, { id: 'c', src: 'x/plan.zip', size: 2048 }, { id: 'e', state: 'busy', note: 'Making it' }, { id: 'v', src: '../specimen/media/clip.webm', seconds: 65 }],
    tools: (it) => (it.id === 'a' ? [{ label: 'Info', icon: 'info', run: () => ran.push('info') }] : []) });
  await until(() => g.tileOf('b').dataset.uiState === 'broken' && g.tileOf('a').offsetWidth === 200);
  check('gallery: the shape is learned from the picture', g.tileOf('a').offsetWidth, 200);
  check('gallery: broken, a file, a job, a video', [g.tileOf('b').dataset.uiState, g.tileOf('c').querySelector('.ui-gallery__sign').textContent, g.tileOf('e').dataset.uiState, g.tileOf('v').querySelector('.ui-gallery__badge').textContent], ['broken', 'ZIP · 2 kB', 'busy', '1:05']);
  g.tileOf('a').querySelector('.ui-gallery__tool').click(); check('gallery: a button on a tile', ran.pop(), 'info');
  g.update('e', { state: undefined, src: small, name: 'done.png' }); check('gallery: the job is done', [face('e').getAttribute('role'), face('e').getAttribute('aria-label')], ['link', 'done.png']);
  g.destroy();

  /* one row, right to left, links */
  await open('<div dir="rtl" style="width: 300px"><div id="g" data-ui-gallery="strip"><a href="' + small + '" download="one.png"><img src="' + small + '" alt="One" width="30" height="20"></a><a href="' + broad + '"><img src="' + broad + '" alt="Two" width="30" height="20"></a><a href="' + small + '#3"><img src="' + small + '" alt="Three" width="30" height="20"></a></div></div>', ['layers', 'viewer', 'gallery']);
  g = UI.gallery.of($('#g')); const x = (id) => g.tileOf(g.items[id].src).getBoundingClientRect();
  check('gallery: links become a strip, from the right where people read so', [g.items.map((it) => it.alt), x(0).left > x(1).left, Math.round(x(0).right), x(0).height], [['One', 'Two', 'Three'], true, Math.round($('.ui-gallery__view').getBoundingClientRect().right - 4), 120]);
  check('gallery: buttons at the ends', [$('.ui-gallery__nudge--start').hidden, $('.ui-gallery__nudge--end').hidden], [true, false]);
  $('.ui-gallery__face').focus(); key('ArrowLeft'); check('gallery: the left arrow is the next one there', d.activeElement.getAttribute('aria-label'), 'Two');

  /* an order of one's own */
  await open('<div id="g" style="width: 640px"></div>', ['layers', 'lists', 'viewer', 'gallery']);
  let order = null; g = UI.gallery($('#g'), { items: many(6), size: 150, sort: true, onOrder: (e) => { order = e; } });
  g.tileOf(0).querySelector('.ui-gallery__face').focus(); key('ArrowRight', { altKey: true });
  check('gallery: Alt and an arrow moves a tile, and it is where it says', [order && order.order.slice(0, 3), g.items.map((it) => it.id).slice(0, 3), g.tileOf(0).style.left !== '0px', d.activeElement.closest('.ui-gallery__tile').dataset.id], [['1', '0', '2'], [1, 0, 2], true, '0']);

  /* everything of a server's list, and two fingers */
  await open('<div id="g" style="width: 640px"></div>', ['layers', 'viewer', 'gallery', 'compare']);
  let told = null;
  g = UI.gallery($('#g'), { size: 150, page: 20, select: true, onSelect: (_, chosen) => { told = chosen; }, source: async ({ offset, limit }) => ({ items: many(limit, (i) => ({ id: offset + i })), total: 200 }) });
  await until(() => g.items.length); g.selecting = true;
  $('.ui-gallery__bar [data-act="all"]').click(); $$('.ui-gallery__tile')[1].querySelector('.ui-gallery__face').click();
  check('gallery: all of a server\'s list, but one', [told, $('.ui-gallery__bar strong').textContent], [{ all: true, except: ['1'] }, '199 selected']);
  w.scrollTo(0, 400); await until(() => g.items.length > 20);
  check('gallery: ... and what is loaded afterwards is chosen too', [g.tileOf(21) && g.tileOf(21).hasAttribute('data-ui-chosen'), g.chosen], [true, { all: true, except: ['1'] }]);
  $('.ui-gallery__bar [data-act="end"]').click(); check('gallery: over', g.chosen, { all: false, ids: [] });
  {
    const cv = $('.ui-gallery__canvas'), finger = (id, x) => new w.Touch({ identifier: id, target: cv, clientX: x, clientY: 200 });
    const send = (type, list) => cv.dispatchEvent(new w.TouchEvent(type, { touches: list, cancelable: true, bubbles: true }));
    send('touchstart', [finger(1, 200), finger(2, 300)]); send('touchmove', [finger(1, 100), finger(2, 400)]); await tick(60); send('touchend', []);
    check('gallery: two fingers make the tiles larger', [g.size, $$('.ui-gallery__tile')[0].offsetWidth > 300], [450, true]);
  }
  g.destroy();

  /* ---- Compare ---- */
  g = UI.gallery($('#g'), { items: many(4), select: true, size: 150 });
  g.selected = [0, 2]; check('gallery: two chosen can be compared', $$('.ui-gallery__bar button').map((b) => b.textContent).includes('Compare'), true);
  [...$$('.ui-gallery__bar button')].find((b) => b.textContent === 'Compare').click(); await tick();
  let whole = $('dialog.ui-compare-dialog');
  check('compare: over the whole screen, with their names', [whole.open, [...whole.querySelectorAll('.ui-compare__name')].map((n) => n.textContent), d.activeElement.getAttribute('role')], [true, ['p0.png', 'p2.png'], 'slider']);
  key('ArrowRight'); key('ArrowRight', { shiftKey: true }); check('compare: the arrows move the divider', [whole.compare.at, d.activeElement.getAttribute('aria-valuetext')], [61, 'p0.png: 61%']);
  key('Home'); check('compare: ... to the end', whole.compare.at, 0);
  key('+'); key('+'); check('compare: zoomed, both alike', [whole.compare.zoom, new Set([...whole.querySelectorAll('.ui-compare__media')].map((m) => m.style.transform)).size], [1.5625, 1]);
  whole.dispatchEvent(new w.Event('cancel', { cancelable: true })); await tick(); check('compare: Escape closes it, the gallery stays as it was', [$('dialog.ui-compare-dialog'), g.selected.length], [null, 2]); g.destroy();

  await open('<div id="c" style="width: 700px" data-ui-compare="slide" data-at="30"><img src="' + broad + '" alt="Old one" data-label="Old"><img src="' + art(16, 8, 'red') + '" alt="New one"></div>', ['layers', 'viewer', 'compare']);
  let c = UI.compare.of($('#c')); await tick(60);
  const st = () => $('.ui-compare__stage'), pane = (n) => $(`.ui-compare__pane[data-n="${n}"]`), css = (n, p) => w.getComputedStyle(pane(n))[p];
  check('compare: from markup', [c.mode, c.at, $$('.ui-compare__name').map((n) => n.textContent), st().offsetWidth, st().offsetHeight], ['slide', 30, ['Old', 'New one'], 700, 350]);
  check('compare: each is cut at the divider', [css(0, 'clipPath'), css(1, 'clipPath')], ['inset(0px 70% 0px 0px)', 'inset(0px 0px 0px 30%)']);
  { const r = st().getBoundingClientRect(), send = (type, x) => st().dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'mouse', clientX: r.left + x, clientY: r.top + 90 }));
    send('pointerdown', 210); send('pointermove', 350); send('pointermove', 525); send('pointerup', 525); check('compare: dragged from anywhere', c.at, 75);
    st().dispatchEvent(new w.WheelEvent('wheel', { deltaY: -200, bubbles: true, cancelable: true })); check('compare: the wheel is the page\'s', c.zoom, 1);
    c.zoom = 4; send('pointerdown', 300); send('pointermove', 320); send('pointermove', 340); send('pointerup', 340); check('compare: zoomed, a drag moves both', /translate\(40px, 0px\) scale\(4\)/.test($('.ui-compare__media').style.transform), true); c.zoom = 1; }
  c.mode = 'side'; check('compare: side by side', [st().dataset.uiStand, pane(0).offsetWidth, pane(1).getBoundingClientRect().left > pane(0).getBoundingClientRect().right], ['beside', 349, true]);
  c.mode = 'over'; c.at = 20; check('compare: see-through', css(1, 'opacity'), '0.2');
  c.mode = 'flicker'; const off = () => [0, 1].map((n) => css(n, 'visibility')).join(); const was = off(); await until(() => off() !== was, 1500); check('compare: by turns', [was, off()], ['visible,hidden', 'hidden,visible']);
  c.mode = 'difference'; check('compare: what differs', css(1, 'mixBlendMode'), 'difference');
  c.swap(); check('compare: swapped', $$('.ui-compare__name').map((n) => n.textContent), ['New one', 'Old']);
  d.documentElement.dir = 'rtl'; c.mode = 'slide'; c.at = 25; check('compare: right to left the first is on the right', [css(0, 'clipPath'), css(1, 'clipPath')], ['inset(0px 0px 0px 75%)', 'inset(0px 25% 0px 0px)']); d.documentElement.dir = '';
  c.items = [small, 'not-there.png']; await until(() => pane(1).dataset.uiState); check('compare: a broken one says so', !!pane(1).querySelector('[role="alert"]'), true);
  c.destroy(); check('compare: the page as it was', $$('#c > img').length, 2);

  c = UI.compare($('#c'), { items: ['../specimen/media/clip.webm', '../specimen/media/clip.webm#2'], mode: 'side' });
  await until(() => [...$$('#c video')].every((v) => v.readyState > 2)); const film = $$('#c video');
  c.seek(2); await until(() => film.every((v) => !v.seeking)); film[1].currentTime = 1; c.play(); await tick(900);
  check('compare: two videos on one clock', [film.every((v) => !v.paused), Math.abs(film[0].currentTime - film[1].currentTime) < .15], [true, true]);
  c.pause(); check('compare: both stand still', film.map((v) => v.paused), [true, true]); c.destroy();

  /* from the viewer: one, then another */
  {
    const v = UI.viewer({ items: many(3) }), b = v.querySelector('.ui-viewer-compare');
    b.click(); check('viewer: one is marked for comparing', [b.getAttribute('aria-pressed'), v.querySelector('.ui-viewer-note').hidden], ['true', false]);
    v.querySelector('.ui-viewer-next').click(); await tick(400); check('viewer: the button names it at the next', b.getAttribute('aria-label'), 'Compare with p0.png');
    b.click(); whole = $('dialog.ui-compare-dialog'); check('viewer: both are compared', [...whole.querySelectorAll('.ui-compare__name')].map((n) => n.textContent), ['p0.png', 'p1.png']);
    whole.dismiss(); check('viewer: ... and it is there again', [v.open, b.getAttribute('aria-pressed')], [true, 'false']); v.dismiss();
  }

  /* the viewer: more at the end, the small picture until the large one is there */
  {
    const seen = [], v = UI.viewer({ items: [{ src: small, thumb: broad, width: 400, height: 200 }], onShow: (i) => seen.push(i), onClose: (i) => seen.push('closed ' + i) });
    const under = v.querySelector('.ui-viewer-under');
    check('viewer: the small picture stands in for the large one, as large', !under || under.offsetWidth === Math.min(400, under.offsetWidth) && under.offsetWidth === 2 * under.offsetHeight, true);
    v.add({ src: broad, name: 'two' }); v.querySelector('.ui-viewer-next').click(); await tick(400); v.dismiss();
    check('viewer: more at the end, and what is shown is told', [v.querySelector('.ui-viewer-counter').textContent, seen], ['2 / 2', [0, 1, 'closed 1']]);
  }
};
