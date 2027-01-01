/* GENERATED part ui-timeline.js: CoreForge 3.0.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/CoreForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 08a29f950ac87f97 */
/* ui-timeline.js: rows of events over time, to lay out by hand and to scrub (optional part of CoreForge; needs
   ui-components.js, ui-layers.js and ui-timeline.css). Directions: docs/parts/timeline.md

     const line = UIComponents.timeline(host, { length: 12, rate: 24, rows: [{ id: 'move', name: 'Moves' }],
       events: [{ id: 'a', row: 'move', start: 1, end: 3.5, name: 'Walk in', kind: 'walk' }],
       onChange: (events) => keep(events), onTime: (t) => player.seek(t) });
     line.time(player.now);                        // sixty times a second if you like

   The app plays; this shows and edits. time(t) moves one element with a transform: the sizes were handed over when the box
   changed, so nothing on the page is measured or laid out for it. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.drag) { global.console.error('ui-timeline.js needs ui-components.js and ui-layers.js of the same release before it'); return; }
  if (UI.timeline) return;
  const doc = global.document;
  const { node, t } = UI;
  const made = new WeakMap();
  // PAD: room before 0 and after the end. NEAR: how close, in px, an edge is caught by another. APART: the least room of a
  // number on the ruler. FRAME: how wide one frame is at the closest zoom. FINE: the least room between two small marks.
  const PAD = 16, NEAR = 8, APART = 72, FRAME = 24, FINE = 6, COLOURS = 8, LAZY = 90, ZOOM = 1.5;
  let count = 0;
  const has = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(+v);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const round = (v) => Math.round(v * 1e6) / 1e6;

  /* ---- The sums ---- */
  // The moment of the frame nearest to a moment.
  const onFrame = (s, rate) => round(Math.round(s * rate) / rate);
  // The marks of the ruler at so many px a second: numbers every `major` seconds, small marks every `minor` (0: none).
  // Under a second the steps are whole frames that a second is made of; above, round seconds.
  function steps(pps, rate) {
    const whole = Math.max(1, Math.round(rate)), list = [];
    for (let k = 1; k < whole; k++) if (whole % k === 0) list.push(k / rate);
    list.push(1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600);
    let major = list.find((s) => s * pps >= APART);
    if (!major) { major = 3600; while (major * pps < APART) major *= 2; }
    const parts = (s) => Math.round(major / s), minor = list.find((s) => s < major && s * pps >= FINE && parts(s) <= 10 && Math.abs(major / s - parts(s)) < 1e-6);
    return { major, minor: minor || 0 };
  }
  // The mark nearest to a moment and no further from it than `reach`, or null.
  function near(time, marks, reach) {
    let best = null, far = reach;
    for (const m of marks) { const d = Math.abs(m - time); if (d <= far) { far = d; best = m; } }
    return best;
  }
  // A name for a copy that no event has yet: walk, walk-2, walk-3.
  function fresh(id, taken) {
    const base = String(id).replace(/-\d+$/, ''); let n = 2;
    while (taken.has(base + '-' + n)) n++;
    return base + '-' + n;
  }

  /* timeline(host, { length, rate, rows, events, kinds, label, onChange, onTime, onPlay, onLoop }) */
  function timeline(host, options = {}) {
    if (made.has(host)) return made.get(host);
    const o = Object.assign({}, options), own = 'ui-timeline-' + (++count), kinds = new Map();
    let length = 10, rate = 30, rows = [], recs = [], lanes = [];
    let now = 0, playing = false, loop = null, lastLoop = null, snapping = true, zoom = 1, wide = 0, pps = 1, scrollX = 0;
    let chosen = null, lead = false, lazy = 0, asked = 0, drawn = null, grid = { major: 1, minor: 0 }, grab = null, ids = 0;
    (o.kinds || []).forEach((k) => { if (!kinds.has(String(k))) kinds.set(String(k), kinds.size); });

    const tool = (name, click) => node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', type: 'button', on: { click } }, UI.icon(name));
    const playBtn = node('button', { class: 'ui-btn ui-btn--primary ui-btn--icon ui-btn--sm ui-timeline__play', type: 'button', on: { click: () => { play(!playing); if (o.onPlay) o.onPlay(playing); } } });
    const clock = node('div', { class: 'ui-timeline__clock', 'aria-hidden': 'true' });
    const snapBtn = node('button', { class: 'ui-btn ui-btn--sm', type: 'button', 'aria-pressed': 'true', on: { click: () => { snapping = !snapping; snapBtn.setAttribute('aria-pressed', String(snapping)); } } });
    const loopBtn = node('button', { class: 'ui-btn ui-btn--sm', type: 'button', 'aria-pressed': 'false', on: { click: () => { if (loop) { loop = null; looped(); } else ring(...(lastLoop && lastLoop[0] < length ? [lastLoop[0], Math.min(length, lastLoop[1])] : [0, length])); if (o.onLoop) o.onLoop(loop ? loop.slice() : null); } } });
    const copyBtn = tool('copy', () => { if (chosen) copy(chosen); }), dropBtn = tool('trash', () => { if (chosen) remove(chosen, scrub); });
    const lessBtn = tool('minus', () => zoomTo(zoom / ZOOM)), moreBtn = tool('plus', () => zoomTo(zoom * ZOOM));
    moreBtn.setAttribute('data-ui-tooltip-align', 'end');
    const sep = () => node('span', { class: 'ui-timeline__sep', 'aria-hidden': 'true' });
    const bar = node('div', { class: 'ui-timeline__bar' }, playBtn, clock, node('div', { class: 'ui-timeline__tools' }, snapBtn, loopBtn, sep(), copyBtn, dropBtn, sep(), lessBtn, moreBtn));

    const marks = node('div', { class: 'ui-timeline__grid', 'aria-hidden': 'true' });
    const scrub = node('div', { class: 'ui-timeline__scrub', role: 'slider', tabindex: 0, 'aria-orientation': 'horizontal', 'aria-valuemin': 0,
      on: { keydown: scrubKeys, pointerdown: scrubDown, pointermove: scrubMove, pointerup: scrubUp, pointercancel: scrubUp } });
    const end = (which) => node('button', { class: 'ui-timeline__end ui-timeline__end--' + (which ? 'end' : 'start'), type: 'button', role: 'slider', 'aria-orientation': 'horizontal', on: { keydown: (ev) => endKeys(ev, which) } });
    const ends = [end(0), end(1)], band = node('div', { class: 'ui-timeline__loop', hidden: true }, ends);
    const shade = node('div', { class: 'ui-timeline__shade', hidden: true }), guide = node('div', { class: 'ui-timeline__guide', hidden: true }), head = node('div', { class: 'ui-timeline__head' });
    const tip = node('span', { class: 'ui-timeline__tip', 'aria-hidden': 'true' });
    const rowsEl = node('div', { class: 'ui-timeline__lanes', on: { click: (ev) => { if (ev.target.classList.contains('ui-timeline__lane')) choose(null); } } });
    const track = node('div', { class: 'ui-timeline__track', style: { '--ui-timeline-pad': PAD + 'px' } }, marks, shade, node('div', { class: 'ui-timeline__ruler' }, scrub, band), rowsEl, guide, head);
    // Time reads from left to right in every language: it is a clock.
    const view = node('div', { class: 'ui-timeline__view', dir: 'ltr' }, track);
    const names = node('div', { class: 'ui-timeline__names', 'aria-hidden': 'true' }), none = node('p', { class: 'ui-timeline__none' }), hint = node('span', { class: 'ui-visually-hidden', id: own + '-keys' });
    const root = node('div', { class: 'ui-timeline', role: 'group' }, bar, node('div', { class: 'ui-timeline__body' }, names, view, none), hint);

    /* ---- Words and numbers ---- */
    const count2 = (v) => UI.formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 }), frames = (v) => UI.formatNumber(Math.round(v * rate));
    const secs = (v) => t('timelineSeconds', root, { value: count2(v) });
    const both = (a, b) => (b === null ? secs(a) + ' · ' + t('timelineFrame', root, { value: frames(a) })
      : t('timelineSeconds', root, { value: count2(a) + ' – ' + count2(b) }) + ' · ' + t('timelineFrame', root, { value: frames(a) + ' – ' + frames(b) }));
    const when = (r) => (r.end === null ? t('timelineAt', root, { at: secs(r.start) }) : t('timelineSpan', root, { from: secs(r.start), to: secs(r.end) }));
    const text = (v) => (v === null || v === undefined ? '' : String(v));
    const called = (r) => text(r.src.name) || text(r.src.kind) || (rows[r.row] ? rows[r.row].name : '');
    const said = (r) => [...new Set([text(r.src.name), text(r.src.kind), rows[r.row] ? rows[r.row].name : ''])].filter(Boolean).concat(when(r)).join(', ');

    /* ---- The playhead ---- */
    // What the clock says is written at once for a person's hand, and a moment later for a player: so that sixty calls a
    // second change the clock some ten times, in a box of a fixed size.
    function write() {
      global.clearTimeout(lazy); lazy = 0;
      const words = both(now, null);
      clock.textContent = words; scrub.setAttribute('aria-valuenow', String(now)); scrub.setAttribute('aria-valuetext', words);
    }
    const later = () => { if (!lazy) lazy = global.setTimeout(write, LAZY); };
    const point = () => { head.style.transform = 'translateX(' + Math.round(now * pps * 100) / 100 + 'px)'; };
    // Zoomed in, the view turns its page when the playhead leaves it.
    const follow = () => see(now);
    function see(time) {
      if (zoom <= 1 || !wide) return;
      const x = PAD + time * pps;
      if (x >= scrollX && x <= scrollX + wide) return;
      scrollX = clamp(x - 2 * PAD, 0, Math.max(0, length * pps + 2 * PAD - wide)); view.scrollLeft = scrollX;
    }
    // A person's hand on the time: told to the app.
    function seek(time, caught) {
      const a = caught ? settle(clamp(time, 0, length), caught) : { t: time, hit: false }, to = round(clamp(a.t, 0, length));
      head.toggleAttribute('data-ui-snapped', a.hit);
      if (to === now) return;
      now = to; point(); write();
      if (o.onTime) o.onTime(now);
    }
    const timeAt = (ev, g) => (ev.clientX - g.left + scrollX - g.scroll - PAD) / pps;
    function scrubDown(ev) {
      if (grab || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
      grab = { id: ev.pointerId, left: track.getBoundingClientRect().left, scroll: scrollX, marks: stops(null, 'time') };
      try { scrub.setPointerCapture(ev.pointerId); } catch (e) { /* a made-up event */ }
      lead = true; track.setAttribute('data-ui-scrub', ''); seek(timeAt(ev, grab), grab.marks);
    }
    function scrubMove(ev) { if (grab && ev.pointerId === grab.id) seek(timeAt(ev, grab), grab.marks); }
    function scrubUp(ev) {
      if (!grab || ev.pointerId !== grab.id) return;
      grab = null; lead = false; track.removeAttribute('data-ui-scrub'); head.removeAttribute('data-ui-snapped');
    }
    function scrubKeys(ev) {
      const f = 1 / rate, by = { ArrowLeft: -f, ArrowDown: -f, ArrowRight: f, ArrowUp: f, PageDown: -1, PageUp: 1 }[ev.key];
      let to;
      if (ev.key === 'Home') to = 0; else if (ev.key === 'End') to = length; else if (by) to = onFrame(now + (ev.shiftKey ? Math.sign(by) : by), rate); else return;
      ev.preventDefault(); seek(to); follow();
    }

    /* ---- Snap ---- */
    // The moments worth stopping at: the ends of the other events, the playhead, the loop, the start and the end.
    function stops(skip, what) {
      const m = [0, length];
      recs.forEach((r) => { if (r === skip || r.row < 0) return; m.push(r.start); if (r.end !== null) m.push(r.end); });
      if (what !== 'time') m.push(now);
      if (loop && what !== 'loop') m.push(loop[0], loop[1]);
      return m;
    }
    function settle(time, caught) {
      if (!snapping) return { t: Math.round(time * 1000) / 1000, hit: false };
      const m = near(time, caught, NEAR / pps);
      return m === null ? { t: onFrame(time, rate), hit: false } : { t: m, hit: true };
    }
    function line(time) { guide.hidden = time === null; if (time !== null) guide.style.transform = 'translateX(' + Math.round(time * pps * 100) / 100 + 'px)'; }

    /* ---- The loop ---- */
    function looped() {
      const on = !!loop; band.hidden = shade.hidden = !on; loopBtn.setAttribute('aria-pressed', String(on));
      if (!on) return;
      track.style.setProperty('--ui-timeline-loop-at', String(loop[0])); track.style.setProperty('--ui-timeline-loop-for', String(loop[1] - loop[0]));
      ends.forEach((b, i) => { b.setAttribute('aria-valuemin', '0'); b.setAttribute('aria-valuemax', String(length)); b.setAttribute('aria-valuenow', String(loop[i])); b.setAttribute('aria-valuetext', both(loop[i], null)); });
    }
    function ring(a, b, tell) { loop = [round(a), round(b)]; lastLoop = loop; looped(); if (tell && o.onLoop) o.onLoop(loop.slice()); }
    function endKeys(ev, which) {
      const side = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[ev.key]; if (!side || !loop) return;
      ev.preventDefault(); const f = 1 / rate, to = onFrame(loop[which] + side * (ev.shiftKey ? 1 : f), rate);
      if (which) ring(loop[0], clamp(to, loop[0] + f, length), true); else ring(clamp(to, 0, loop[1] - f), loop[1], true);
    }
    ends.forEach((b, which) => {
      let from = null;
      UI.drag(b, { slop: 2,
        start: () => { from = { at: loop.slice(), scroll: scrollX, marks: stops(null, 'loop') }; b.setAttribute('data-ui-held', ''); },
        move: (f) => { const a = settle(from.at[which] + (f.dx + scrollX - from.scroll) / pps, from.marks), to = which ? clamp(a.t, loop[0] + 1 / rate, length) : clamp(a.t, 0, loop[1] - 1 / rate); ring(which ? loop[0] : to, which ? to : loop[1], true); line(a.hit && to === a.t ? to : null); },
        end: (f) => { b.removeAttribute('data-ui-held'); line(null); if (f.cancelled) ring(from.at[0], from.at[1], true); } });
    });
    {
      let from = null;
      UI.drag(band, { slop: 2, filter: (ev) => ev.target === band,
        start: () => { from = { at: loop.slice(), scroll: scrollX, marks: stops(null, 'loop') }; band.setAttribute('data-ui-held', ''); },
        move: (f) => { const span = from.at[1] - from.at[0], a = settle(from.at[0] + (f.dx + scrollX - from.scroll) / pps, from.marks), to = clamp(a.t, 0, length - span); ring(to, to + span, true); line(a.hit && to === a.t ? to : null); },
        end: (f) => { band.removeAttribute('data-ui-held'); line(null); if (f.cancelled) ring(from.at[0], from.at[1], true); } });
    }

    /* ---- The events ---- */
    const told = () => { if (o.onChange) o.onChange(out()); };
    function out() {
      return recs.map((r) => {
        const e = Object.assign({}, r.src, { id: r.id, start: r.start });
        if (r.row >= 0) e.row = rows[r.row].id;
        if (r.end === null) delete e.end; else e.end = r.end;
        return e;
      });
    }
    function choose(r) {
      if (chosen === r) return;
      if (chosen) chosen.el.setAttribute('aria-pressed', 'false');
      chosen = r; if (r) r.el.setAttribute('aria-pressed', 'true');
      copyBtn.disabled = dropBtn.disabled = !r;
    }
    // Where an event is: its place in time is two numbers that the stylesheet turns into px, so a zoom redraws none of them.
    function place(r) {
      r.el.style.setProperty('--ui-timeline-at', String(r.start)); r.el.style.setProperty('--ui-timeline-for', String(r.end === null ? 0 : r.end - r.start));
      r.el.toggleAttribute('data-ui-point', r.end === null); r.el.setAttribute('aria-label', said(r));
    }
    function dress(r) {
      const name = text(r.src.name), kind = text(r.src.kind);
      if (kind && !kinds.has(kind)) kinds.set(kind, kinds.size);
      r.words.textContent = name; if (name) r.el.title = name; else r.el.removeAttribute('title');
      if (kind) r.el.style.setProperty('--ui-timeline-c', 'var(--chart-' + (kinds.get(kind) % COLOURS + 1) + ')'); else r.el.style.removeProperty('--ui-timeline-c');
    }
    function tipOn(r) {
      tip.textContent = both(r.start, r.end);
      // The tip hangs from the event's start, or from its end near the far side; where the view is too narrow for
      // either (a phone), it is moved just far enough to stay inside.
      const x = PAD + r.start * pps - scrollX, far = x > wide - 240, back = PAD + (r.end > r.start ? r.end : r.start) * pps - scrollX;
      const fits = !far || back >= 240;
      tip.toggleAttribute('data-ui-end', far && fits);
      tip.style.left = fits ? '' : Math.max(-x, wide - 240 - x) + 'px';
      if (tip.parentNode !== r.el) r.el.append(tip);
    }
    const tipOff = () => tip.remove();
    // Every row's events in the order of their time, which is the order of the Tab key.
    function arrange() {
      const had = root.contains(doc.activeElement) ? doc.activeElement : null;
      lanes.forEach((lane, i) => {
        const want = recs.filter((r) => r.row === i).sort((a, b) => a.start - b.start).map((r) => r.el);
        if (want.length !== lane.children.length || want.some((el, k) => lane.children[k] !== el)) lane.replaceChildren(...want);
      });
      recs.forEach((r) => { if (r.row < 0) r.el.remove(); });
      none.hidden = recs.some((r) => r.row >= 0);
      if (had && had !== doc.activeElement && root.contains(had)) had.focus({ preventScroll: true });
    }
    function build(r) {
      r.words = node('span', { class: 'ui-timeline__text', dir: 'auto' });
      r.el = node('button', { class: 'ui-timeline__event', type: 'button', 'aria-pressed': 'false', 'aria-describedby': own + '-keys',
        on: { focus: () => choose(r), click: () => choose(r), blur: () => { if (!r.el.hasAttribute('data-ui-held') && tip.parentNode === r.el) tipOff(); }, keydown: (ev) => keys(ev, r) } },
      node('span', { class: 'ui-timeline__grip ui-timeline__grip--start', 'aria-hidden': 'true' }), r.words, node('span', { class: 'ui-timeline__grip ui-timeline__grip--end', 'aria-hidden': 'true' }));
      let mode = 'move', from = null;
      UI.drag(r.el, { slop: 4,
        filter: (ev) => { const g = ev.target.closest ? ev.target.closest('.ui-timeline__grip') : null; mode = !g || r.end === null ? 'move' : g.classList.contains('ui-timeline__grip--start') ? 'start' : 'end'; return true; },
        start: () => {
          choose(r); const box = rowsEl.getBoundingClientRect();
          from = { start: r.start, end: r.end, row: r.row, top: box.top, high: box.height / (rows.length || 1), scroll: scrollX, marks: stops(r) };
          r.el.setAttribute('data-ui-held', mode); tipOn(r);
        },
        move: (f) => pull(r, from, mode, (f.dx + scrollX - from.scroll) / pps, f.y),
        end: (f) => {
          r.el.removeAttribute('data-ui-held'); r.el.removeAttribute('data-ui-snapped'); r.el.style.transform = '';
          lanes.forEach((l) => l.removeAttribute('data-ui-over')); line(null); tipOff();
          if (f.cancelled) { r.start = from.start; r.end = from.end; r.row = from.row; place(r); return; }
          const moved = r.start !== from.start || r.end !== from.end || r.row !== from.row;
          arrange(); if (moved) told();
        } });
    }
    // An event under a hand. d: how far in seconds; y: where the hand is on the page, for the row.
    function pull(r, from, mode, d, y) {
      const span = from.end === null ? 0 : from.end - from.start, least = 1 / rate; let hit = null;
      if (mode === 'move') {
        const a = settle(from.start + d, from.marks), b = span ? settle(from.end + d, from.marks) : null;
        let s = a.t; hit = a.hit ? a.t : null;
        if (b && b.hit && (!a.hit || Math.abs(b.t - from.end - d) < Math.abs(a.t - from.start - d))) { s = b.t - span; hit = b.t; }
        s = round(clamp(s, 0, Math.max(0, length - span)));
        if (hit !== null && Math.abs(s - hit) > 1e-6 && Math.abs(s + span - hit) > 1e-6) hit = null;
        r.start = s; r.end = span ? round(s + span) : null;
        r.row = clamp(Math.floor((y - from.top) / (from.high || 1)), 0, Math.max(0, rows.length - 1));
        r.el.style.transform = r.row === from.row ? '' : 'translateY(' + (r.row - from.row) * from.high + 'px)';
        lanes.forEach((l, i) => l.toggleAttribute('data-ui-over', i === r.row && r.row !== from.row));
      } else {
        const a = settle((mode === 'start' ? from.start : from.end) + d, from.marks);
        if (mode === 'start') r.start = round(clamp(a.t, 0, from.end - least)); else r.end = round(clamp(a.t, from.start + least, Math.max(length, from.start + least)));
        hit = a.hit && a.t === (mode === 'start' ? r.start : r.end) ? a.t : null;
      }
      place(r); r.el.toggleAttribute('data-ui-snapped', hit !== null); line(hit); tipOn(r);
    }
    // The keys on an event: arrows move it by a frame, Page Up and Down by a second; with Shift the arrows move its end,
    // with Alt its start; up and down change the row.
    function keys(ev, r) {
      const k = ev.key, f = 1 / rate, side = { ArrowLeft: -1, ArrowRight: 1 }[k], page = { PageUp: -1, PageDown: 1 }[k], up = { ArrowUp: -1, ArrowDown: 1 }[k];
      if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); remove(r); return; }
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && k.toLowerCase() === 'd') { ev.preventDefault(); copy(r); return; }
      if (ev.ctrlKey || ev.metaKey || !(side || page || up)) return;
      ev.preventDefault();
      const was = [r.start, r.end, r.row], span = r.end === null ? 0 : r.end - r.start;
      if (side && ev.shiftKey) { if (span) r.end = round(clamp(onFrame(r.end + side * f, rate), r.start + f, Math.max(length, r.start + f))); }
      else if (side && ev.altKey) { if (span) r.start = round(clamp(onFrame(r.start + side * f, rate), 0, r.end - f)); }
      else if (side || page) { r.start = round(clamp(onFrame(r.start + (side ? side * f : page), rate), 0, Math.max(0, length - span))); r.end = span ? round(r.start + span) : null; }
      else r.row = clamp(r.row + up, 0, Math.max(0, rows.length - 1));
      if (was[0] === r.start && was[1] === r.end && was[2] === r.row) return;
      place(r); arrange(); see(side && ev.shiftKey ? r.end : r.start); tipOn(r); UI.announce(said(r), root); told();
    }
    // Gone at once. By the key the focus goes to its neighbour, which is then the chosen one; by the button nothing is
    // chosen after it, so that a second press takes nothing more away.
    function remove(r, after) {
      const next = after || r.el.nextElementSibling || r.el.previousElementSibling, name = called(r);
      if (chosen === r) choose(null);
      recs = recs.filter((x) => x !== r); r.el.remove(); arrange();
      (next && next !== tip ? next : scrub).focus({ preventScroll: true });
      UI.announce(t('timelineGone', root, { name }), root); told();
    }
    // The copy starts at the playhead, in the same row; where the event itself starts there, behind it (a point: one
    // step of the ruler later).
    function copy(r) {
      const span = r.end === null ? 0 : r.end - r.start;
      const s = round(clamp(Math.abs(now - r.start) < 1e-6 ? r.start + (span || grid.major) : now, 0, Math.max(0, length - span)));
      const c = { src: Object.assign({}, r.src), id: fresh(r.id, new Set(recs.map((x) => String(x.id)))), row: r.row, start: s, end: span ? round(s + span) : null };
      build(c); dress(c); place(c); recs.push(c); arrange(); choose(c); see(c.start); c.el.focus({ preventScroll: true });
      UI.announce(t('timelineCopied', root, { name: called(r) }), root); told();
    }
    // The events of the app, in the place of what was there.
    function take(list) {
      const was = chosen ? String(chosen.id) : null; chosen = null; tipOff();
      recs.forEach((r) => r.el.remove());
      recs = (list || []).map((e) => {
        const start = has(e.start) ? round(+e.start) : 0;
        const r = { src: e, id: e.id === undefined || e.id === null ? own + '-' + (++ids) : e.id, row: rows.findIndex((x) => String(x.id) === String(e.row)), start, end: has(e.end) && +e.end > start ? round(+e.end) : null };
        build(r); dress(r); place(r);
        return r;
      });
      arrange(); choose(recs.find((r) => String(r.id) === was) || null); copyBtn.disabled = dropBtn.disabled = !chosen;
    }

    /* ---- Rows, zoom and the ruler ---- */
    function lines() {
      names.replaceChildren(node('div', { class: 'ui-timeline__corner' }), ...rows.map((r) => node('div', { class: 'ui-timeline__name', title: r.name }, node('span', { text: r.name }))));
      lanes = rows.map((r) => node('div', { class: 'ui-timeline__lane', role: 'group', 'aria-label': r.name }));
      rowsEl.replaceChildren(...lanes);
    }
    // The numbers of the ruler and the lines under them, for what is in view and a page to each side.
    function tick() {
      asked = 0;
      if (!wide || (drawn !== null && Math.abs(scrollX - drawn) < wide / 2)) return;
      drawn = scrollX;
      const { major, minor } = grid, w = major * pps, parts = minor ? Math.round(major / minor) : 0, list = [];
      const first = Math.max(0, Math.floor((scrollX - wide - PAD) / w)), last = Math.min(Math.floor(length / major + 1e-6), Math.ceil((scrollX + 2 * wide - PAD) / w));
      for (let i = first; i <= last; i++) {
        const time = i * major, whole = Math.abs(time - Math.round(time)) < 1e-6, small = [];
        for (let k = 1; k < parts; k++) if (time + k * minor <= length + 1e-6) small.push(node('i', { style: { left: (100 * k) / parts + '%' } }));
        list.push(node('span', { class: 'ui-timeline__tick' + (whole ? '' : ' ui-timeline__tick--frame'), style: { left: PAD + time * pps + 'px', width: w + 'px' } },
          (length - time) * pps >= 28 || !time ? node('span', { class: 'ui-timeline__at', text: whole ? t('timelineSeconds', root, { value: UI.formatNumber(Math.round(time)) }) : frames(time) }) : null, small));
      }
      marks.replaceChildren(...list);
    }
    // The sizes: how many px a second is, how wide the whole is, which steps the ruler takes. keep: [a moment, where in
    // the view it stays], for a zoom.
    function lay(keep) {
      const fit = Math.max(1e-6, (wide - 2 * PAD) / length), most = Math.max(1, (FRAME * rate) / fit);
      zoom = clamp(zoom, 1, most); pps = fit * zoom;
      const all = length * pps + 2 * PAD;
      track.style.width = zoom > 1 ? all + 'px' : '';
      track.style.setProperty('--ui-timeline-pps', String(pps));
      const to = clamp(keep ? PAD + keep[0] * pps - keep[1] : scrollX, 0, Math.max(0, all - wide));
      if (to !== scrollX || keep) { scrollX = to; view.scrollLeft = to; }
      lessBtn.disabled = zoom <= 1; moreBtn.disabled = zoom >= most - 1e-9;
      grid = steps(pps, rate); drawn = null; tick(); point();
    }
    // Closer or further: the playhead stays where it is in the view, or the middle where it is out of sight.
    function zoomTo(z, x) {
      if (!wide) return;
      const seen = PAD + now * pps - scrollX, at = x !== undefined ? x : seen >= 0 && seen <= wide ? seen : wide / 2;
      const was = doc.activeElement; zoom = z; lay([(scrollX + at - PAD) / pps, at]);
      if ((was === lessBtn || was === moreBtn) && was.disabled) (was === lessBtn ? moreBtn : lessBtn).focus({ preventScroll: true });
    }
    view.addEventListener('scroll', () => { scrollX = view.scrollLeft; if (!asked) asked = global.requestAnimationFrame(tick); }, { passive: true });
    // Ctrl and the wheel, which is also two fingers on a touchpad.
    view.addEventListener('wheel', (ev) => { if (!ev.ctrlKey && !ev.metaKey) return; ev.preventDefault(); zoomTo(zoom * Math.exp(-ev.deltaY / 300), ev.clientX - view.getBoundingClientRect().left); }, { passive: false });
    // The width of the view, handed over by the browser when it changes.
    const sizes = new global.ResizeObserver((entries) => { const w = entries[entries.length - 1].contentRect.width; if (w === wide) return; wide = w; lay(); });

    function play(on) {
      playing = on; playBtn.replaceChildren(UI.icon(on ? 'pause' : 'play'));
      const say = t(on ? 'timelinePause' : 'timelinePlay', root); playBtn.setAttribute('aria-label', say); playBtn.setAttribute('data-ui-tooltip', say);
    }
    function words() {
      if (o.label) root.setAttribute('aria-label', o.label);
      const name = (b, key) => { const say = t(key, root); b.setAttribute('aria-label', say); b.setAttribute('data-ui-tooltip', say); };
      play(playing); snapBtn.textContent = t('timelineSnap', root); loopBtn.textContent = t('timelineLoop', root);
      name(copyBtn, 'timelineCopy'); name(dropBtn, 'timelineDelete'); name(lessBtn, 'timelineZoomOut'); name(moreBtn, 'timelineZoomIn');
      scrub.setAttribute('aria-label', t('timelineTime', root)); ends[0].setAttribute('aria-label', t('timelineLoopStart', root)); ends[1].setAttribute('aria-label', t('timelineLoopEnd', root));
      hint.textContent = t('timelineKeys', root); none.textContent = t('timelineEmpty', root);
      // The clock is as wide as its longest text, so that its box never changes.
      const longest = both(length, null); let chars = 2; for (const c of longest) chars += c.charCodeAt(0) > 0x2e7f ? 2 : 1;
      clock.style.inlineSize = chars + 'ch';
      recs.forEach(place); if (tip.parentNode) tipOff(); write(); looped(); drawn = null; tick();
    }
    // set({ length, rate, rows, events }): any of them anew.
    function set(n) {
      const list = n.events || (n.rows ? out() : null);
      if (has(n.length) && +n.length > 0) length = +n.length;
      if (has(n.rate) && +n.rate > 0) rate = +n.rate;
      if (n.rows) { rows = n.rows.map((r) => ({ id: r.id, name: r.name === undefined || r.name === null ? String(r.id) : String(r.name) })); lines(); }
      if (list) take(list);
      now = clamp(now, 0, length); scrub.setAttribute('aria-valuemax', String(length));
      if (loop) { if (loop[0] >= length) loop = null; else loop[1] = Math.min(loop[1], length); }
      lay(); words();
    }

    const me = {
      node: root,
      // time(t): the playhead at that moment, and nobody is told. While a person holds the playhead it stays with the hand.
      time(v) {
        if (v === undefined || lead) return now;
        now = clamp(+v || 0, 0, length); point(); follow(); later();
        return now;
      },
      // playing(on): what the button shows. The app plays; this only says what was pressed.
      playing(on) { if (on !== undefined) play(!!on); return playing; },
      // loop([from, to]) sets the range, loop(null) takes it away, loop() reads it.
      loop(range) {
        if (range !== undefined) { if (Array.isArray(range) && has(range[0]) && has(range[1]) && +range[1] > +range[0]) ring(clamp(+range[0], 0, length), clamp(+range[1], 0, length)); else { loop = null; looped(); } }
        return loop ? loop.slice() : null;
      },
      // events(): every event as it is now. events(list): others in their place, and nobody is told.
      events(list) { if (list) take(list); return out(); },
      set(next) { set(next || {}); return me; },
      destroy() { sizes.disconnect(); global.clearTimeout(lazy); global.cancelAnimationFrame(asked); doc.removeEventListener('ui-strings', words); root.remove(); made.delete(host); }
    };
    doc.addEventListener('ui-strings', words);
    host.append(root); made.set(host, me);
    set({ length: o.length, rate: o.rate, rows: o.rows || [], events: o.events || [] });
    sizes.observe(view);
    return me;
  }

  UI.timeline = Object.assign(timeline, { sums: { steps, near, onFrame, fresh } });
  UI.part('timeline', /*@version*/'3.0.0', true);
})(window);
