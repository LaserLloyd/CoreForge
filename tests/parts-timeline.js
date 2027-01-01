/* Checks of the part timeline. tests/runtime.html runs them with the same env as tests/parts-kit.js. The shot is made up. */
window.partsTimeline = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI;
  const open = async (body, more) => { if (w && env.done) env.done(w); w = await load(body, Object.assign({ parts: ['layers', 'timeline'] }, more)); d = w.document; UI = w.UIComponents; };
  const $$ = (q, from = d) => [...from.querySelectorAll(q)], $ = (q, from) => $$(q, from)[0] || null;
  const until = async (fn, ms = 3000) => { for (let n = 0; n < ms / 20 && !fn(); n++) await tick(20); return !!fn(); };
  const frames = async (n = 2) => { for (let i = 0; i < n; i++) await new Promise((r) => w.requestAnimationFrame(r)); };
  const point = (node, type, x, y, more = {}) => node.dispatchEvent(new w.PointerEvent(type, Object.assign({ bubbles: true, composed: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }, more)));
  const key = (node, k, more = {}) => node.dispatchEvent(new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, more)));
  const box = (n) => n.getBoundingClientRect(), mid = (n) => { const b = box(n); return [b.left + b.width / 2, b.top + b.height / 2]; };
  const ROWS = () => [{ id: 'move', name: 'Moves' }, { id: 'look', name: 'Looks' }, { id: 'say' }];
  const EVENTS = () => [
    { id: 'in', row: 'move', start: 1, end: 3, name: 'Walks in', kind: 'walk', note: { keep: 1 } },
    { id: 'sit', row: 'move', start: 5, end: 6, name: 'Sits', kind: 'gesture' },
    { id: 'you', row: 'look', start: 4, end: 8, name: 'At you', kind: 'look' },
    { id: 'knock', row: 'say', start: 2, name: 'Knock', kind: 'walk' },
    { id: 'lost', row: 'nowhere', start: 0, end: 1, name: 'Lost' }];

  /* ---- The sums ---- */
  await open('<button id="b">b</button><div id="h" style="width: 700px"></div>');
  const S = UI.timeline.sums;
  check('timeline sums: the ruler counts round seconds, and whole frames of a second once there is room', [S.steps(10, 24), S.steps(48, 24), S.steps(100, 24), S.steps(400, 24), S.steps(2000, 24).major * 24, S.steps(.01, 30).major],
    [{ major: 10, minor: 1 }, { major: 2, minor: .25 }, { major: 1, minor: .125 }, { major: .25, minor: 1 / 24 }, 1, 7200]);
  check('timeline sums: the nearest mark within reach, the frame of a moment, a name for a copy', [S.near(2.1, [0, 2, 2.15, 9], .2), S.near(5, [0, 2, 9], .2), S.onFrame(1.03, 24), S.fresh('in', new Set(['in', 'in-2'])), S.fresh('in-2', new Set(['in', 'in-2'])), S.fresh(7, new Set())],
    [2.15, null, 1.041667, 'in-3', 'in-3', '7-2']);

  /* ---- What it shows ---- */
  let changes = [], times = [], plays = [], loops = [];
  const host = $('#h');
  const line = UI.timeline(host, { label: 'A shot', length: 10, rate: 20, rows: ROWS(), events: EVENTS(), onChange: (e) => changes.push(e), onTime: (t) => times.push(t), onPlay: (p) => plays.push(p), onLoop: (l) => loops.push(l) });
  const track = $('.ui-timeline__track'), view = $('.ui-timeline__view'), scrub = $('.ui-timeline__scrub'), head = $('.ui-timeline__head'), tools = $$('.ui-timeline__tools .ui-btn');
  const [snapBtn, loopBtn, copyBtn, dropBtn, lessBtn, moreBtn] = tools, playBtn = $('.ui-timeline__play');
  const pps = () => +track.style.getPropertyValue('--ui-timeline-pps'), PAD = 16;
  await until(() => pps() > 10); await frames();
  const ev = (name) => $$('.ui-timeline__event').find((n) => $('.ui-timeline__text', n).textContent === name);
  const lane = (n) => $$('.ui-timeline__lane')[n], inLane = (n) => $$('.ui-timeline__event', lane(n)).map((e) => $('.ui-timeline__text', e).textContent);
  const of = (id) => line.events().find((e) => e.id === id);
  const at = (t) => box(track).left + PAD + t * pps();      // where a moment is on the page
  check('timeline: a group with a name, a row for each with its name, events in the order of time', [$('.ui-timeline').getAttribute('role'), $('.ui-timeline').getAttribute('aria-label'), $$('.ui-timeline__lane').map((l) => l.getAttribute('role') + ' ' + l.getAttribute('aria-label')), $$('.ui-timeline__name').map((n) => n.textContent), [0, 1, 2].map(inLane)],
    ['group', 'A shot', ['group Moves', 'group Looks', 'group say'], ['Moves', 'Looks', 'say'], [['Walks in', 'Sits'], ['At you'], ['Knock']]]);
  check('timeline: an event is a button that says its name, kind, row and times', [ev('Walks in').tagName, ev('Walks in').getAttribute('aria-label'), ev('Knock').getAttribute('aria-label'), ev('Walks in').getAttribute('aria-pressed'), d.getElementById(ev('Sits').getAttribute('aria-describedby')).textContent.slice(0, 31)],
    ['BUTTON', 'Walks in, walk, Moves, 1.00 s to 3.00 s', 'Knock, walk, say, at 2.00 s', 'false', 'Arrow keys move it by a frame, ']);
  check('timeline: a colour of the theme for each kind, the same for the same kind', ['Walks in', 'Sits', 'At you', 'Knock'].map((n) => ev(n).style.getPropertyValue('--ui-timeline-c')), ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-1)']);
  check('timeline: a span lies where its times are, a point is a mark at its moment', [Math.abs(box(ev('Walks in')).left - at(1)) < 1, Math.abs(box(ev('Walks in')).right - at(3)) < 1, ev('Knock').hasAttribute('data-ui-point'), Math.abs(mid(ev('Knock'))[0] - at(2)) < 1, ev('Walks in').hasAttribute('data-ui-point')], [true, true, true, true, false]);
  check('timeline: the whole length is in view, with no bar to scroll', [Math.abs(at(10) - (box(view).right - PAD)) < 1, view.scrollWidth <= view.clientWidth, lessBtn.disabled, moreBtn.disabled], [true, true, true, false]);
  check('timeline: the ruler counts seconds', [$$('.ui-timeline__at').slice(0, 3).map((n) => n.textContent), $('.ui-timeline__grid').getAttribute('aria-hidden')], [['0 s', '2 s', '4 s'], 'true']);
  check('timeline: an event of an unknown row is not shown, and handed back as it came', [$$('.ui-timeline__event').length, of('lost')], [4, { id: 'lost', row: 'nowhere', start: 0, end: 1, name: 'Lost' }]);
  check('timeline: events come back in their shape, with what the app put into them', [of('in'), of('knock'), line.events().length], [{ id: 'in', row: 'move', start: 1, end: 3, name: 'Walks in', kind: 'walk', note: { keep: 1 } }, { id: 'knock', row: 'say', start: 2, name: 'Knock', kind: 'walk' }, 5]);
  check('timeline: the clock says seconds and the frame', [$('.ui-timeline__clock').textContent, scrub.getAttribute('role'), scrub.getAttribute('aria-label'), scrub.getAttribute('aria-valuetext'), scrub.getAttribute('aria-valuemax')], ['0.00 s · frame 0', 'slider', 'Time', '0.00 s · frame 0', '10']);

  /* ---- By hand ---- */
  const drag = (node, dx, dy = 0, on = node, stay = false) => { const [x, y] = mid(on); point(on, 'pointerdown', x, y); point(node, 'pointermove', x + dx / 2, y + dy / 2); point(node, 'pointermove', x + dx, y + dy); if (!stay) point(node, 'pointerup', x + dx, y + dy); return [x + dx, y + dy]; };
  let to = drag(ev('Sits'), 1.02 * pps(), 0, ev('Sits'), true);
  const tip = $('.ui-timeline__tip');
  check('timeline: while it is dragged it is held, and its times stand above it', [ev('Sits').getAttribute('data-ui-held'), tip && tip.parentNode === ev('Sits'), tip && tip.textContent, changes.length, ev('Sits').getAttribute('aria-pressed')], ['move', true, '6.00 – 7.00 s · frame 120 – 140', 0, 'true']);
  point(ev('Sits'), 'pointerup', to[0], to[1]);
  check('timeline: let go, it is on a frame, and the app is told once with all events', [changes.length, changes[0].length, of('sit').start, of('sit').end, ev('Sits').hasAttribute('data-ui-held'), !!$('.ui-timeline__tip'), copyBtn.disabled], [1, 5, 6, 7, false, false, false]);
  changes = []; to = drag(ev('Sits'), (3.1 - 6) * pps(), 0, ev('Sits'), true);
  const caught = [ev('Sits').hasAttribute('data-ui-snapped'), $('.ui-timeline__guide').hidden, Math.abs(box($('.ui-timeline__guide')).left - at(3)) < 1.5]; point(ev('Sits'), 'pointerup', to[0], to[1]);
  check('timeline: near the end of another event it is caught there, and a line shows where', [caught, of('sit').start, of('sit').end, $('.ui-timeline__guide').hidden, inLane(0)], [[true, false, true], 3, 4, true, ['Walks in', 'Sits']]);
  changes = []; drag(ev('Sits'), 2.5 * pps(), box(lane(1)).top - box(lane(0)).top);
  check('timeline: dragged to another row', [of('sit').row, of('sit').start, inLane(0), inLane(1), changes.length, ev('Sits').getAttribute('aria-label')], ['look', 5.5, ['Walks in'], ['At you', 'Sits'], 1, 'Sits, gesture, Looks, 5.50 s to 6.50 s']);
  changes = []; drag(ev('Walks in'), 1.26 * pps(), 0, $('.ui-timeline__grip--end', ev('Walks in')));
  check('timeline: pulled at its end it gets longer, and starts where it did', [of('in').start, of('in').end, changes.length], [1, 4.25, 1]);
  changes = []; drag(ev('Walks in'), 9 * pps(), 0, $('.ui-timeline__grip--start', ev('Walks in')));
  check('timeline: a span is never shorter than a frame', [of('in').start, of('in').end], [4.2, 4.25]);
  drag(ev('Walks in'), -3.2 * pps(), 0, $('.ui-timeline__grip--start', ev('Walks in')));
  drag(ev('Walks in'), 20 * pps()); const right = [of('in').start, of('in').end]; drag(ev('Walks in'), -20 * pps());
  check('timeline: an event stays inside the length', [right, of('in').start, of('in').end], [[6.75, 10], 0, 3.25]);
  drag(ev('Knock'), 1.51 * pps()); check('timeline: a point is dragged, and stays a point', [of('knock').start, 'end' in of('knock')], [3.5, false]);
  changes = []; point(ev('Knock'), 'pointerdown', ...mid(ev('Knock'))); point(ev('Knock'), 'pointermove', mid(ev('Knock'))[0] + 80, mid(ev('Knock'))[1]); point(ev('Knock'), 'pointercancel', 0, 0);
  check('timeline: a drag that is broken off changes nothing', [of('knock').start, changes.length], [3.5, 0]);
  snapBtn.click(); drag(ev('Knock'), -1.234 * pps()); const free = of('knock').start; snapBtn.click();
  check('timeline: without snap a hand is free to the millisecond', [snapBtn.getAttribute('aria-pressed'), Math.abs(free - 2.266) < .003, Math.round(free * 20) === free * 20, Math.round(free * 1000) === free * 1000], ['true', true, false, true]);
  lane(2).click(); check('timeline: a press on an empty place of a row chooses nothing', [$$('.ui-timeline__event[aria-pressed="true"]').length, copyBtn.disabled, dropBtn.disabled], [0, true, true]);

  /* ---- By keys ---- */
  line.events(EVENTS()); changes = [];
  const walk = () => ev('Walks in');
  walk().focus(); check('timeline: the event with the focus is the chosen one', [walk().getAttribute('aria-pressed'), copyBtn.disabled], ['true', false]);
  key(walk(), 'ArrowRight'); key(walk(), 'ArrowRight'); key(walk(), 'ArrowLeft');
  check('timeline: arrows move it by a frame, each step told', [of('in').start, of('in').end, changes.length, d.activeElement === walk(), $('.ui-timeline__tip').textContent], [1.05, 3.05, 3, true, '1.05 – 3.05 s · frame 21 – 61']);
  key(walk(), 'PageDown'); key(walk(), 'ArrowRight', { shiftKey: true }); key(walk(), 'ArrowLeft', { altKey: true });
  check('timeline: Page Down a second, Shift its end, Alt its start', [of('in').start, of('in').end], [2, 4.1]);
  key(walk(), 'ArrowDown'); check('timeline: down is the next row, and the focus stays on it', [of('in').row, inLane(1), d.activeElement === walk()], ['look', ['Walks in', 'At you'], true]);
  key(walk(), 'ArrowUp'); key(walk(), 'ArrowUp'); changes = []; key(walk(), 'ArrowUp'); check('timeline: the first row is the end of up, and no change is told', [of('in').row, changes.length], ['move', 0]);
  key(ev('Knock'), 'ArrowRight', { shiftKey: true }); check('timeline: a point has no end to move', [of('knock'), changes.length], [{ id: 'knock', row: 'say', start: 2, name: 'Knock', kind: 'walk' }, 0]);
  line.time(7); key(walk(), 'd', { ctrlKey: true });
  check('timeline: Ctrl+D copies it to the playhead, with an id of its own, and the copy is chosen', [line.events().length, of('in-2'), d.activeElement === $$('.ui-timeline__event', lane(0))[2], d.activeElement.getAttribute('aria-pressed'), changes.length, walk().getAttribute('aria-pressed')],
    [6, { id: 'in-2', row: 'move', start: 7, end: 9.1, name: 'Walks in', kind: 'walk', note: { keep: 1 } }, true, 'true', 1, 'false']);
  line.time(2); ev('Knock').focus(); copyBtn.click();
  check('timeline: a copy of a point that is at the playhead lies one step of the ruler later', [of('knock-2').start, d.activeElement === $$('.ui-timeline__event', lane(2))[1]], [4, true]);
  changes = []; key(d.activeElement, 'Delete');
  check('timeline: Delete takes it away at once, and the focus goes to its neighbour', [line.events().length, of('knock-2'), changes.length, d.activeElement === ev('Knock')], [6, undefined, 1, true]);
  ev('Sits').focus(); dropBtn.click(); check('timeline: the bin button does the same for the chosen one, and then nothing is chosen', [line.events().length, of('sit'), dropBtn.disabled, d.activeElement === scrub], [5, undefined, true, true]);
  check('timeline: what was copied and deleted is said', await until(() => /Sits deleted/.test($$('[data-ui-live]').map((n) => n.textContent).join(' '))), true);

  /* ---- The playhead ---- */
  line.events(EVENTS()); times = [];
  const ry = box(scrub).top + 8;
  point(scrub, 'pointerdown', at(6.02), ry);
  line.time(1);
  check('timeline: a press on the ruler puts the playhead there, on a frame, and tells the app', [times, line.time(), $('.ui-timeline__clock').textContent, scrub.getAttribute('aria-valuenow'), track.hasAttribute('data-ui-scrub')], [[6], 6, '6.00 s · frame 120', '6', true]);
  point(scrub, 'pointermove', at(7.98), ry); point(scrub, 'pointermove', at(20), ry); point(scrub, 'pointerup', at(20), ry);
  check('timeline: dragged, it follows, is caught by the end of an event, and stops at the end', [times, track.hasAttribute('data-ui-scrub')], [[6, 8, 10], false]);
  times = []; scrub.focus(); key(scrub, 'Home'); key(scrub, 'ArrowRight'); key(scrub, 'ArrowRight', { shiftKey: true }); key(scrub, 'PageUp'); key(scrub, 'ArrowLeft');
  check('timeline: the keys on the ruler', [times, scrub.getAttribute('aria-valuetext')], [[0, .05, 1.05, 2.05, 2], '2.00 s · frame 40']);
  times = []; line.time(4.5); check('timeline: time(t) from the app moves it and tells nobody', [times, line.time(), head.style.transform], [[], 4.5, `translateX(${Math.round(4.5 * pps() * 100) / 100}px)`]);
  await until(() => $('.ui-timeline__clock').textContent === '4.50 s · frame 90', 1000); check('timeline: the clock follows a moment later', $('.ui-timeline__clock').textContent, '4.50 s · frame 90');
  // Sixty calls a second: one element is moved, nothing is measured.
  let touched = new Set(), asked = 0; const seen = new w.MutationObserver((list) => list.forEach((m) => touched.add(m.target.nodeType === 1 ? m.target.className : m.target.parentNode.className))); seen.observe(d.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  const style = w.getComputedStyle, rect = w.Element.prototype.getBoundingClientRect, wide = Object.getOwnPropertyDescriptor(w.HTMLElement.prototype, 'offsetWidth'); w.getComputedStyle = function (...a) { asked++; return style.apply(w, a); }; w.Element.prototype.getBoundingClientRect = function () { asked++; return rect.call(this); };
  Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { asked++; return wide.get.call(this); } });
  const clockBox = JSON.stringify(rect.call($('.ui-timeline__clock')));
  for (let i = 0; i < 60; i++) { line.time(i / 60); await frames(1); }
  await tick(150); seen.takeRecords().forEach((m) => touched.add(m.target.className || m.target.parentNode.className)); seen.disconnect(); w.getComputedStyle = style; w.Element.prototype.getBoundingClientRect = rect; Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', wide);
  check('timeline: sixty times a second only the playhead is moved, and the clock and what a screen reader hears written; nothing is measured', [[...touched].sort(), asked, JSON.stringify(rect.call($('.ui-timeline__clock'))) === clockBox, w.getComputedStyle($('.ui-timeline__clock')).contain], [['ui-timeline__clock', 'ui-timeline__head', 'ui-timeline__scrub'], 0, true, 'strict']);

  /* ---- Play and the loop ---- */
  playBtn.click(); const on = [plays.slice(), playBtn.getAttribute('aria-label'), line.playing()]; line.playing(false);
  check('timeline: the play button tells the app and shows what was pressed; the app says when it stopped', [on, playBtn.getAttribute('aria-label'), plays], [[[true], 'Pause', true], 'Play', [true]]);
  const band = $('.ui-timeline__loop'), ends = $$('.ui-timeline__end');
  check('timeline: no loop at first', [band.hidden, $('.ui-timeline__shade').hidden, loopBtn.getAttribute('aria-pressed'), line.loop()], [true, true, 'false', null]);
  loopBtn.click(); check('timeline: the loop button switches it on over the whole length', [loops, band.hidden, loopBtn.getAttribute('aria-pressed'), ends.map((e) => e.getAttribute('role') + ' ' + e.getAttribute('aria-label') + ' ' + e.getAttribute('aria-valuetext'))], [[[0, 10]], false, 'true', ['slider Loop start 0.00 s · frame 0', 'slider Loop end 10.00 s · frame 200']]);
  loops = []; drag(ends[1], -2.99 * pps()); drag(ends[0], 1.52 * pps());
  check('timeline: its ends are pulled, each on a frame, and the app is told', [loops[loops.length - 1], line.loop(), Math.abs(box(band).left - at(1.5)) < 1, Math.abs(box(band).right - at(7)) < 1, Math.abs(box($('.ui-timeline__shade')).width - 5.5 * pps()) < 1], [[1.5, 7], [1.5, 7], true, true, true]);
  loops = []; key(ends[0], 'ArrowRight'); key(ends[1], 'ArrowLeft', { shiftKey: true }); check('timeline: and moved by keys', [loops, ends[0].getAttribute('aria-valuenow')], [[[1.55, 7], [1.55, 6]], '1.55']);
  drag(band, 2 * pps(), 0, band); check('timeline: the band is dragged as a whole', line.loop(), [3.55, 8]);
  loops = []; loopBtn.click(); const off = [loops.slice(), band.hidden, line.loop()]; loopBtn.click();
  check('timeline: switched off the app hears null, and on again it is the range it was', [off, loops], [[[null], true, null], [null, [3.55, 8]]]);
  loops = []; line.loop([2, 4]); const set = line.loop(); line.loop(null); check('timeline: loop(range) from the app sets it and tells nobody', [set, line.loop(), loops, band.hidden], [[2, 4], null, [], true]);

  /* ---- Zoom ---- */
  line.time(5); const fit = pps(); moreBtn.click(); await frames(3);
  check('timeline: closer, the rows scroll sideways and the playhead stays where it was in view', [Math.round(pps() / fit * 100), view.scrollWidth > view.clientWidth + 100, lessBtn.disabled, Math.abs(at(5) - (box(view).left + PAD + 5 * fit)) < 2, Math.abs(box(ev('Walks in')).width - 2 * pps()) < 1], [150, true, false, true, true]);
  moreBtn.focus(); for (let i = 0; i < 12; i++) moreBtn.click(); await frames(3);
  check('timeline: the closest is 24 px for a frame, the focus goes to the other button, and the ruler counts frames between the seconds', [Math.round(pps()), moreBtn.disabled, d.activeElement === lessBtn, $$('.ui-timeline__at').some((n) => /^\d+$/.test(n.textContent)), $$('.ui-timeline__at').length < 80], [480, true, true, true, true]);
  line.time(9); await frames(3); check('timeline: the view turns its page when the playhead leaves it', [at(9) >= box(view).left, at(9) <= box(view).right], [true, true]);
  for (let i = 0; i < 14; i++) lessBtn.click(); await frames(3);
  check('timeline: and back to the whole', [Math.abs(pps() - fit) < .01, lessBtn.disabled, view.scrollWidth <= view.clientWidth], [true, true, true]);

  /* ---- Anew, narrow, right to left ---- */
  line.set({ rows: [{ id: 'look', name: 'Looks' }, { id: 'move', name: 'Moves' }] });
  check('timeline: other rows, and every event is in its own', [inLane(0), inLane(1), of('knock').row, $$('.ui-timeline__event').length], [['At you'], ['Walks in', 'Sits'], 'say', 3]);
  line.set({ length: 20, rate: 25 }); await frames();
  check('timeline: another length and rate', [Math.abs(at(20) - (box(view).right - PAD)) < 1, ev('At you').getAttribute('aria-label'), scrub.getAttribute('aria-valuemax')], [true, 'At you, look, Looks, 4.00 s to 8.00 s', '20']);
  changes = []; line.events([]); check('timeline: without events it says so, and tells nobody', [$('.ui-timeline__none').hidden, $('.ui-timeline__none').textContent, changes.length, w.getComputedStyle($('.ui-timeline__none')).display !== 'none'], [false, 'No events yet', 0, true]);
  line.set({ rows: ROWS(), events: EVENTS(), length: 10 });
  host.style.width = '358px'; await until(() => Math.abs(at(10) - (box(view).right - PAD)) < 1 && box(view).width < 300); await frames();
  check('timeline: on a narrow box nothing sticks out, the names take less room, the time is all in view', [host.scrollWidth <= 358, box($('.ui-timeline__names')).width < 80, box(view).width > 270, tools.every((b) => box(b).right <= box(host).right + 1 && box(b).left >= box(host).left - 1), $('.ui-timeline__none').hidden], [true, true, true, true, true]);
  host.style.width = '700px'; d.documentElement.dir = 'rtl'; await until(() => box(view).width > 500); await frames();
  check('timeline: right to left the names are on the right, and time still runs from left to right', [box($('.ui-timeline__names')).left > box(view).left, box(ev('Sits')).left > box(ev('Walks in')).left, Math.abs(box(ev('Walks in')).left - at(1)) < 1, box(playBtn).left > box(moreBtn).left, view.getAttribute('dir')], [true, true, true, true, 'ltr']);
  walk().focus(); key(walk(), 'ArrowLeft'); check('timeline: and the left arrow is earlier there too', of('in').start, .96); d.documentElement.dir = 'ltr';
  check('timeline: one for a host', UI.timeline(host) === line, true);
  line.destroy(); check('timeline: taken off', [host.childNodes.length, UI.timeline(host, {}) !== line], [0, true]);

  await open('<div id="h" style="width: 640px"></div>', { before: (win) => { win.document.documentElement.lang = 'de'; win.document.documentElement.dataset.motion = 'reduce'; } });
  const de = UI.timeline($('#h'), { length: 4, rows: [{ id: 'a', name: 'Gang' }], events: [{ id: 1, row: 'a', start: 1, end: 2.5, name: 'Kommt' }, { row: 'a', start: 3 }] });
  await until(() => $('.ui-timeline__play').getAttribute('aria-label') === 'Abspielen');
  check('timeline: in the page\'s language', [$('.ui-timeline__play').getAttribute('aria-label'), $('.ui-timeline__event').getAttribute('aria-label'), $('.ui-timeline__clock').textContent, $$('.ui-timeline__tools .ui-btn').slice(0, 2).map((b) => b.textContent)], ['Abspielen', 'Kommt, Gang, 1,00 s bis 2,50 s', '0,00 s · Bild 0', ['Einrasten', 'Schleife']]);
  check('timeline: an event without a kind is grey, one without an id gets one, and a copy of a number is a text', [$('.ui-timeline__event').style.getPropertyValue('--ui-timeline-c'), typeof de.events()[1].id, $$('.ui-timeline__event')[1].getAttribute('aria-label')], ['', 'string', 'Gang, bei 3,00 s']);
  check('timeline: with less motion nothing glides', w.getComputedStyle($('.ui-timeline__event')).transitionDuration.split(', ').every((v) => parseFloat(v) < .01), true);
  de.destroy();
};
