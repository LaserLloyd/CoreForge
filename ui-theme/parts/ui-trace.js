/* GENERATED part ui-trace.js: CoreForge 3.0.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/CoreForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: fa18ff127865585e */
/* ui-trace.js: a small graph of values while they change, one to four curves over time (optional part of CoreForge; needs
   ui-components.js, ui-charts.js with ui-charts.css, and ui-trace.css). Directions: docs/parts/trace.md

     const graph = UIComponents.trace(host, { label: 'Position', curves: ['Position', 'Speed'], span: 2, target: [.98, 1.02] });
     graph.push(seconds, [position, speed]);        // sixty times a second if you like

   A push only keeps the numbers and asks for one drawing in the next frame. The drawing is on a canvas, with sizes that were
   handed over when the box changed and colours read when the theme did, so the page is never measured or laid out for it. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.chart) { global.console.error('ui-trace.js needs ui-components.js and ui-charts.js of the same release before it'); return; }
  if (UI.trace) return;
  const doc = global.document;
  const { node, t } = UI;
  const { ticks } = UI.chart.sums;
  const made = new WeakMap(), all = new Set();
  const has = (v) => v !== null && v !== undefined && Number.isFinite(+v);
  const TOP = 8, END = 8, GAP = 8, QUIET = 1000;

  /* trace(host, { label, curves, span, target }) */
  function trace(host, options = {}) {
    if (made.has(host)) return made.get(host);
    const o = options, names = (o.curves && o.curves.length ? o.curves : ['']).slice(0, 4).map(String), count = names.length;
    const times = [], lines = names.map(() => []), texts = new Map();
    const canvas = node('canvas', { class: 'ui-trace__canvas', role: 'img' }), pen = canvas.getContext('2d'), probe = node('span', { hidden: true });
    const key = (how, c) => node('span', { class: 'ui-chart__key ui-chart__key--' + how, style: c ? { '--ui-c': c } : null });
    const aim = node('li', { class: 'ui-chart__said', hidden: true }, key('target'), node('span', {}));
    const legend = node('ul', { class: 'ui-chart__legend ui-trace__legend' }, names.map((n, i) => n && node('li', { class: 'ui-chart__said' }, key('line', `var(--chart-${i + 1})`), node('span', { class: 'ui-chart__name', text: n }))), aim);
    const root = node('div', { class: 'ui-trace' }, canvas, legend, probe);
    let wide = 0, high = 0, ratio = 1, frame = 0, quiet = 0, whole = false, at = null, band = null, ink = null, shown = null, last = 0, pad = 0, marks = '', pushed = 0;

    // The colours and the letters, as the theme has them now. Read when the theme changes, never while drawing.
    function dress() {
      const forced = global.matchMedia('(forced-colors: active)').matches, look = (c) => { probe.style.color = c; return global.getComputedStyle(probe).color; }, own = global.getComputedStyle(root);
      ink = { curves: names.map((_n, i) => look(forced ? 'CanvasText' : `var(--chart-${i + 1})`)), grid: look(forced ? 'GrayText' : 'var(--chart-grid)'), text: look(forced ? 'CanvasText' : 'var(--text-secondary)'),
        now: look(forced ? 'Highlight' : 'var(--text-primary)'), font: `${own.fontWeight} ${own.fontSize} ${own.fontFamily}` };
      texts.clear(); marks = ''; ask();
    }
    const text = (v) => { if (!texts.has(v)) texts.set(v, UI.formatNumber(v)); return texts.get(v); };

    function paint(stamp) {
      frame = 0;
      if (!wide || !high || !ink) return;
      const n = times.length, live = !whole && o.span > 0;
      // Time: the whole of it, or the last `span` of it once there is more.
      let t0 = n ? times[0] : 0, t1 = n ? times[n - 1] : 1;
      if (live) { t1 = Math.max(t1, t0 + o.span); t0 = t1 - o.span; }
      if (t1 <= t0) t1 = t0 + 1;
      let first = 0; while (first < n - 1 && times[first + 1] < t0) first++;
      // The range by itself: round numbers around what is in view and the target.
      let lo = Infinity, hi = -Infinity;
      for (const line of lines) for (let i = first; i < n; i++) { const v = line[i]; if (v === null) continue; if (v < lo) lo = v; if (v > hi) hi = v; }
      if (band) { lo = Math.min(lo, band[0]); hi = Math.max(hi, band[1]); }
      if (lo > hi) { lo = 0; hi = 1; }
      const goal = ticks(lo, hi, high < 120 ? 2 : 4, {});
      if (!shown || UI.still()) shown = { lo: goal.lo, hi: goal.hi };
      else {
        const part = 1 - Math.exp(-Math.min(100, Math.max(0, stamp - last) || 16) / 90), near = (goal.hi - goal.lo) / high / 2;
        shown.lo += (goal.lo - shown.lo) * part; shown.hi += (goal.hi - shown.hi) * part;
        if (Math.abs(goal.lo - shown.lo) < near && Math.abs(goal.hi - shown.hi) < near) shown = { lo: goal.lo, hi: goal.hi }; else ask();
      }
      last = stamp;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, wide, high);
      pen.font = ink.font; pen.textBaseline = 'middle'; pen.textAlign = 'right'; pen.lineJoin = pen.lineCap = 'round';
      const list = goal.list.join(); if (list !== marks) { marks = list; pad = Math.ceil(Math.max(...goal.list.map((v) => pen.measureText(text(v)).width))) + GAP; }
      const left = pad, right = wide - END, bottom = high - TOP, x = (v) => left + (v - t0) / (t1 - t0) * (right - left), y = (v) => bottom - (v - shown.lo) / (shown.hi - shown.lo) * (bottom - TOP);
      // The lines of the scale and their numbers.
      pen.lineWidth = 1; pen.strokeStyle = ink.grid; pen.fillStyle = ink.text; pen.setLineDash([]);
      for (const v of goal.list) { const py = Math.round(y(v)) + .5; if (py < TOP - 1 || py > bottom + 1) continue; pen.beginPath(); pen.moveTo(left, py); pen.lineTo(right, py); pen.stroke(); pen.fillText(text(v), left - GAP, py); }
      pen.save(); pen.beginPath(); pen.rect(left, 0, right - left + END, high); pen.clip();
      // The target: a band, or a line where both ends are one value.
      if (band) {
        const a = y(band[1]), b = y(band[0]);
        pen.globalAlpha = .12; pen.fillStyle = ink.now; pen.fillRect(left, a, right - left, b - a); pen.globalAlpha = 1;
        pen.strokeStyle = ink.text; pen.lineWidth = 1.5; pen.setLineDash([6, 4]);
        for (const py of a === b ? [a] : [a, b]) { pen.beginPath(); pen.moveTo(left, py); pen.lineTo(right, py); pen.stroke(); }
        pen.setLineDash([]);
      }
      // The curves. A value that is missing breaks the line.
      pen.lineWidth = 2;
      lines.forEach((line, c) => {
        pen.strokeStyle = ink.curves[c]; pen.beginPath();
        let down = false;
        for (let i = first; i < n; i++) { const v = line[i]; if (v === null) { down = false; continue; } if (down) pen.lineTo(x(times[i]), y(v)); else pen.moveTo(x(times[i]), y(v)); down = true; }
        pen.stroke();
      });
      // Now: a line, and a dot on each curve where it crosses.
      const now = at !== null ? at : live && n ? times[n - 1] : null;
      if (now !== null && now >= t0 && now <= t1) {
        const px = x(now);
        pen.strokeStyle = ink.now; pen.lineWidth = 1.5; pen.beginPath(); pen.moveTo(px, TOP - 4); pen.lineTo(px, bottom + 4); pen.stroke();
        let i = first; while (i < n - 1 && times[i + 1] <= now) i++;
        lines.forEach((line, c) => {
          if (!n || times[i] > now || line[i] === null) return;
          const next = i < n - 1 ? line[i + 1] : null, v = next === null || times[i + 1] === times[i] ? line[i] : line[i] + (next - line[i]) * (now - times[i]) / (times[i + 1] - times[i]);
          pen.beginPath(); pen.arc(px, y(v), 4, 0, 2 * Math.PI); pen.fillStyle = ink.curves[c]; pen.fill();
        });
      }
      pen.restore();
    }
    function ask() { if (!frame) frame = global.requestAnimationFrame(paint); }
    // For people who do not see it: what each curve is at, said when the pushes have stopped for a moment.
    function say() {
      const n = times.length, ends = names.map((name, c) => { let i = n - 1; while (i >= 0 && lines[c][i] === null) i--; return i < 0 ? '' : (name ? name + ': ' : '') + UI.formatNumber(lines[c][i]); }).filter(Boolean);
      canvas.setAttribute('aria-label', [o.label, ends.join(', ')].filter(Boolean).join('. '));
    }
    function tell() { const left = QUIET - (Date.now() - pushed); quiet = left > 0 ? global.setTimeout(tell, left) : 0; if (!quiet) say(); }
    const later = () => { pushed = Date.now(); if (!quiet) quiet = global.setTimeout(tell, QUIET); };
    function put(c, v) { lines[c].push(has(v) ? +v : null); }
    function words() { aim.lastChild.textContent = t('chartTarget', root); aim.hidden = !band; legend.hidden = !band && !names.some(Boolean); texts.clear(); marks = ''; say(); ask(); }

    const me = {
      node: root,
      // push(t, values): one more moment. values: a number for one curve, a list for several; null leaves a gap.
      push(time, values) {
        if (whole) me.clear();
        times.push(+time); for (let c = 0; c < count; c++) put(c, Array.isArray(values) ? values[c] : c ? null : values);
        if (o.span > 0) { let old = 0; while (old < times.length - 2 && times[old + 1] < time - o.span) old++; if (old > 64) { times.splice(0, old); lines.forEach((line) => line.splice(0, old)); } }
        ask(); later();
      },
      // set(times, values): whole curves at once, in the place of what was there. values: a list for one curve, a list of lists for several.
      set(moments, values) {
        me.clear(); whole = true;
        const lists = Array.isArray(values[0]) ? values : [values];
        moments.forEach((m, i) => { times.push(+m); for (let c = 0; c < count; c++) put(c, lists[c] ? lists[c][i] : null); });
        ask(); global.clearTimeout(quiet); quiet = 0; say();
      },
      // now(t): the line for "now" at that moment. now(null): where the pushes are, and none on whole curves.
      now(time) { at = has(time) ? +time : null; ask(); },
      // target(from, to): the band to reach. target(value): a line. target(): none.
      target(from, to) { band = has(from) ? [Math.min(+from, has(to) ? +to : +from), Math.max(+from, has(to) ? +to : +from)] : null; aim.hidden = !band; legend.hidden = !band && !names.some(Boolean); ask(); },
      clear() { times.length = 0; lines.forEach((line) => { line.length = 0; }); whole = false; shown = null; ask(); later(); },
      destroy() { global.cancelAnimationFrame(frame); global.clearTimeout(quiet); sizes.disconnect(); all.delete(looks); root.remove(); made.delete(host); }
    };
    const looks = { dress, words };
    // The size of the box, handed over by the browser when it changes: nothing is measured here.
    const sizes = new global.ResizeObserver((entries) => {
      const box = entries[entries.length - 1].contentRect, r = global.devicePixelRatio || 1;
      if (box.width === wide && box.height === high && r === ratio) return;
      wide = box.width; high = box.height; ratio = r; canvas.width = Math.round(wide * r); canvas.height = Math.round(high * r); shown = null; ask();
    });
    host.append(root); made.set(host, me); all.add(looks);
    if (Array.isArray(o.target)) me.target(o.target[0], o.target[1]); else if (has(o.target)) me.target(o.target);
    dress(); words(); sizes.observe(canvas);
    return me;
  }

  UI.trace = trace;
  doc.addEventListener('ui-strings', () => all.forEach((g) => g.words()));
  // Another theme brings other colours, another language other numerals.
  new global.MutationObserver(() => global.requestAnimationFrame(() => all.forEach((g) => { g.dress(); g.words(); }))).observe(doc.documentElement, { attributes: true, attributeFilter: ['lang', 'data-palette', 'data-text-size', 'data-font', 'data-contrast', 'class', 'style'] });
  global.matchMedia('(forced-colors: active)').addEventListener('change', () => all.forEach((g) => g.dress()));
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => all.forEach((g) => g.dress()));
  UI.part('trace', /*@version*/'3.0.0', true);
})(window);
