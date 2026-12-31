/* GENERATED part ui-charts.js: ThemeForge 2.6.3, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: ad7e92d63298a6a4 */
/* ui-charts.js: charts drawn as SVG in the colours of the theme (optional part of ThemeForge; needs ui-components.js).
   Directions: docs/parts/charts.md

     UIComponents.chart(host, { type: 'bar', title: 'Visits', data: { Mon: 12, Tue: 19, Wed: 7 } });
     <div data-ui-chart="line" data-title="Load" data-values="3, 5, , 8" data-labels="Mon, Tue, Wed, Thu"></div>
     <table data-ui-chart="bar" data-stacked> … </table>

   How it is built: read() turns every form of data into one model, a painter for each type (PAINT) draws that model at the
   width there is and says where its values are (spots), and chart() does the rest once for all types: size, colours,
   pointer and keys, legend, table, downloads, states. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-charts.js needs ui-components.js of the same release before it'); return; }
  if (UI.chart) return;
  const doc = global.document;
  const { node, t } = UI;
  const charts = new WeakMap();
  let made = 0, openTip = null;       // openTip puts away the tooltip that is open; there is one at a time

  /* ---- Small things ------------------------------------------------------------ */

  // An SVG element. `c` is its colour: the stylesheet decides whether that fills or strokes.
  function draw(tag, attrs, ...kids) {
    const n = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'c') n.style.setProperty('--ui-c', v); else n.setAttribute(k, typeof v === 'number' ? Math.round(v * 100) / 100 : v);
    });
    n.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
    return n;
  }
  const number = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(+v) ? null : +v);
  const has = (v) => v !== null && v !== undefined;
  const between = (a, b, part) => a + (b - a) * part;
  const sum = (list) => list.reduce((a, v) => a + (v || 0), 0);
  const calm = () => { const asked = doc.documentElement.dataset.motion; return asked === 'reduce' || (asked !== 'full' && global.matchMedia('(prefers-reduced-motion: reduce)').matches); };

  // A colour: a place in the theme's series (1, 2, …), a status ('success', 'danger', …), 'muted', a token ('--accent') or any CSS colour.
  const STATUS = /^(success|warning|danger|info|live|idle|offline|heartbeat|accent)$/;
  function paint(c) {
    if (/^\d+$/.test(c)) c = +c;
    if (typeof c === 'number') {
      const round = Math.floor((c - 1) / 8), one = `var(--chart-${((c - 1) % 8) + 1})`;       // after eight the same ones, mixed with the text colour
      return round ? `color-mix(in srgb, ${one} ${Math.round(100 / (round + 1))}%, var(--text-primary))` : one;
    }
    if (c === 'muted') return 'var(--chart-axis)';
    return STATUS.test(c) ? `var(--${c})` : c.startsWith('--') ? `var(${c})` : c;
  }

  // Any CSS colour as red, green, blue and alpha, for files that leave the page and for choosing the ink on a cell.
  let dot = null;
  function bytes(color) {
    if (!dot) { const c = doc.createElement('canvas'); c.width = c.height = 1; dot = c.getContext('2d', { willReadFrequently: true }); }
    dot.clearRect(0, 0, 1, 1); dot.fillStyle = 'transparent'; dot.fillStyle = color; dot.fillRect(0, 0, 1, 1);
    return [...dot.getImageData(0, 0, 1, 1).data];
  }
  const css = ([r, g, b, a]) => (a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${Math.round(a / 2.55) / 100})`);       // theme-lint: allow
  const light = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

  /* ---- Data ---------------------------------------------------------------------- */

  const DATE = /^(\d{4})-(\d\d)(?:-(\d\d))?(?:[T ]\d\d:\d\d.*)?$/;
  // A day without a time is that day here, not in Greenwich.
  function asDate(v) {
    if (v instanceof Date) return v;
    const m = typeof v === 'string' && DATE.exec(v.trim());
    return !m ? null : v.trim().length > 10 ? new Date(v.trim().replace(' ', 'T')) : new Date(+m[1], m[2] - 1, +(m[3] || 1));
  }
  const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  /* Every form of data as { labels, times, grain, series: [{ name, values, bonus, range, target, second, colors, … }] }:
       [3, 5, null, 8]                              { Mon: 3, Tue: 5 }
       [['Mon', 3, 1], ['Tue', 5, 2]]               [{ label: 'Mon', value: 3, bonus: 1, color: 'danger' }]
       { labels: [...], series: [{ name, values }] } */
  function read(data, o) {
    let labels, series;
    if (!has(data)) return null;
    if (data instanceof Map) data = Object.fromEntries(data);
    if (Array.isArray(data)) {
      const first = data.find(has);
      if (Array.isArray(first)) {
        labels = data.map((r) => r[0]);
        series = first.slice(1).map((_v, i) => ({ values: data.map((r) => r[i + 1]) }));
      } else if (first && typeof first === 'object' && !(first instanceof Date)) {
        const all = (key) => (data.some((d) => has(d[key])) ? data.map((d) => d[key]) : undefined);
        labels = data.map((d, i) => d.label ?? d.x ?? i + 1);
        series = [{ values: data.map((d) => d.value ?? d.y), bonus: all('bonus'), range: all('range'), target: all('target'), second: all('second'), colors: all('color') }];
      } else { labels = o.labels || data.map((_v, i) => i + 1); series = [{ values: data }]; }
    } else if (data.series || data.values) {
      series = (data.series || [data]).map((s) => (Array.isArray(s) ? { values: s } : s));
      labels = data.labels || o.labels || (series[0] ? series[0].values.map((_v, i) => i + 1) : []);
    } else { labels = Object.keys(data); series = [{ values: Object.values(data) }]; }
    const times = labels.length && labels.every(asDate) ? labels.map(asDate) : null;
    const each = (v) => (!has(v) ? null : Array.isArray(v) ? v : labels.map(() => v));       // one number stands for all
    const names = o.names || [];
    return {
      labels, times,
      grain: !times ? '' : labels.some((l) => (l instanceof Date ? l.getHours() || l.getMinutes() : l.length > 10)) ? 'time' : labels.every((l) => l.length === 7) ? 'month' : 'day',
      series: series.map((s, i) => ({
        ...s, name: s.name ?? names[i] ?? (series.length > 1 ? String(i + 1) : ''), color: paint(s.color ?? (series.length === 1 ? o.color : null) ?? i + 1),
        values: labels.map((_l, n) => number(s.values[n])), bonus: s.bonus ? labels.map((_l, n) => number(s.bonus[n])) : null,
        range: s.range && (Array.isArray(s.range[0]) || !has(s.range[0]) ? s.range : labels.map(() => s.range)), target: each(s.target),
      })),
    };
  }

  // The first column of a table names the values, every other column is a series.
  function fromTable(table) {
    const rows = [...table.rows].map((r) => [...r.cells]), head = table.tHead || rows[0].every((c) => c.tagName === 'TH') ? rows.shift() : [];
    const value = (c) => (!c ? null : c.dataset.value !== undefined ? c.dataset.value : c.textContent.replace(/[^\d.eE+-]/g, ''));
    const body = rows.filter((r) => !r[0].closest('tfoot'));
    return { labels: body.map((r) => r[0].dataset.value || r[0].textContent.trim()),
      series: head.slice(1).map((h, i) => ({ name: h.textContent.trim(), color: h.dataset.color, type: h.dataset.type, values: body.map((r) => value(r[i + 1])) })) };
  }

  /* ---- Scales and ticks ------------------------------------------------------------ */

  // Round numbers from below lo to above hi, about `want` of them. whole: counts have no halves.
  function ticks(lo, hi, want, o, whole) {
    if (lo === hi) hi = lo + 1;
    const raw = (hi - lo) / want, power = 10 ** Math.floor(Math.log10(raw));
    let step = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= raw * .999);
    if (whole) step = Math.max(1, Math.round(step));
    const from = has(o.min) ? +o.min : Math.floor(lo / step + 1e-9) * step, to = has(o.max) ? +o.max : Math.ceil(hi / step - 1e-9) * step, list = [];
    for (let i = Math.ceil(from / step - 1e-9); i * step <= to + step * 1e-6; i++) list.push(+(i * step).toPrecision(12));
    return { lo: from, hi: to, list };
  }

  const MINUTE = 6e4, HOUR = 36e5, DAY = 864e5;
  const STEPS = [['minute', 1], ['minute', 5], ['minute', 15], ['minute', 30], ['hour', 1], ['hour', 3], ['hour', 6], ['hour', 12], ['day', 1], ['day', 2], ['week', 1], ['week', 2],
    ['month', 1], ['month', 3], ['month', 6], ['year', 1], ['year', 2], ['year', 5], ['year', 10], ['year', 50]];
  const LONG = { minute: MINUTE, hour: HOUR, day: DAY, week: 7 * DAY, month: 30 * DAY, year: 365 * DAY };
  function weekStart() {
    try { const l = new Intl.Locale(UI.locale()); return (l.getWeekInfo ? l.getWeekInfo() : l.weekInfo).firstDay % 7; } catch (e) { return 1; }
  }
  const dayNumber = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  // The beginning of the hours, days, weeks, months or years a date lies in.
  function begin(date, [unit, n]) {
    const d = new Date(date);
    if (unit === 'minute') d.setMinutes(Math.floor(d.getMinutes() / n) * n, 0, 0);
    else if (unit === 'hour') d.setHours(Math.floor(d.getHours() / n) * n, 0, 0, 0);
    else {
      d.setHours(0, 0, 0, 0);
      if (unit === 'day') d.setDate(d.getDate() - (dayNumber(d) % n));
      if (unit === 'week') { d.setDate(d.getDate() - ((d.getDay() - weekStart() + 7) % 7)); if (Math.floor(dayNumber(d) / 7) % n) d.setDate(d.getDate() - 7); }
      if (unit === 'month') d.setMonth(Math.floor(d.getMonth() / n) * n, 1);
      if (unit === 'year') d.setFullYear(Math.floor(d.getFullYear() / n) * n, 0, 1);
    }
    return d;
  }
  // The round moments from one date to another: full hours, first days of a week, of a month, of a year.
  function moments(from, to, [unit, n]) {
    const d = begin(from, [unit, n]), list = [];
    while (d <= to) {
      if (d >= from) list.push(new Date(d));
      if (unit === 'minute') d.setMinutes(d.getMinutes() + n); else if (unit === 'hour') d.setHours(d.getHours() + n);
      else if (unit === 'month') d.setMonth(d.getMonth() + n); else if (unit === 'year') d.setFullYear(d.getFullYear() + n);
      else d.setDate(d.getDate() + n * (unit === 'week' ? 7 : 1));
    }
    return list;
  }
  function momentText(d, unit) {
    if ((unit === 'minute' || unit === 'hour') && (d.getHours() || d.getMinutes())) return UI.formatDate(d, { hour: 'numeric', minute: '2-digit' });
    if (unit === 'year' || (unit === 'month' && !d.getMonth())) return UI.formatDate(d, { year: 'numeric' });
    return UI.formatDate(d, unit === 'month' ? { month: 'short' } : { day: 'numeric', month: 'short' });
  }

  /* ---- What every painter gets -------------------------------------------------------- */

  /* A sheet of paper of one width: text that knows its size, and x counted from the side where reading begins, so
     that a page from right to left has its charts mirrored. */
  function sheet(me, width, id = me.id) {
    const style = global.getComputedStyle(me.plot), rtl = style.direction === 'rtl', pen = doc.createElement('canvas').getContext('2d');
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const defs = draw('defs'), hashed = new Map();
    const X = (x) => (rtl ? width - x : x);
    const s = {
      width, rtl, X, defs, em: parseFloat(style.fontSize) / 12,       // how much larger than usual the person reads: heights follow it
      size: (text) => pen.measureText(text).width * 1.04,       // a little more: numbers on bars are bolder
      cut(text, room) {
        text = String(text);
        if (s.size(text) <= room) return text;
        while (text && s.size(text + '…') > room) text = text.slice(0, -1).trimEnd();
        return text && text + '…';
      },
      // On two lines before it is cut: broken at a space, a stroke or a point, or anywhere; `words`: between words only.
      wrap(text, room, words) {
        text = String(text);
        if (s.size(text) <= room) return [text];
        let n = text.length;
        while (n > 1 && s.size(text.slice(0, n).trimEnd()) > room) n--;
        const at = Math.max(text.lastIndexOf(' ', n), ...(words ? '-' : '-/_.').split('').map((c) => text.lastIndexOf(c, n - 1))) + 1, from = words ? at || text.indexOf(' ') + 1 : at > n * .4 ? at : n;
        return from ? [s.cut(text.slice(0, from).trim(), room), s.cut(text.slice(from).trim(), room)] : [s.cut(text, room)];
      },
      // Several short texts in a row, each in its own colour.
      pieces(x, y, list, at) {
        const n = s.text(x, y, '', at);
        n.append(...list.flatMap((p, i) => [i ? ' · ' : null, draw('tspan', { class: p.ink ? 'ui-chart__ink' : null, c: p.ink }, p.text)]).filter(Boolean));
        return n;
      },
      text(x, y, text, at = 'start', kind = '') {
        if (rtl && at !== 'middle') at = at === 'start' ? 'end' : 'start';
        return draw('text', { x: X(x), y, 'text-anchor': at, class: 'ui-chart__text' + (kind && ` ui-chart__text--${kind}`) }, String(text));
      },
      line: (x1, y1, x2, y2, kind, c) => draw('line', { x1: X(x1), y1, x2: X(x2), y2, class: `ui-chart__${kind}`, c }),
      rect: (x, y, w, h, kind, more) => draw('rect', { x: rtl ? width - x - w : x, y, width: Math.max(0, w), height: Math.max(0, h), class: `ui-chart__${kind}`, ...more }),
      // Slanted lines in a colour, for what comes on top of a value.
      hash(color) {
        if (!hashed.has(color)) {
          const name = `${id}-h${hashed.size}`;
          hashed.set(color, `url(#${name})`);
          defs.append(draw('pattern', { id: name, width: 5, height: 5, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, draw('rect', { width: 2, height: 5, class: 'ui-chart__fill', c: color })));
        }
        return hashed.get(color);
      },
    };
    return s;
  }
  // Texts in a row: does each have room beside the next?
  const roomy = (places) => places.every((p, i) => !i || p.x - p.w / 2 - (places[i - 1].x + places[i - 1].w / 2) >= 10);

  /* Labels under an axis: round moments for dates, all of them where they fit, else every second, third, …
     at(date) is the place of a moment. Bars have no place between them (at is null): under the first bar of each hour, day,
     month stands that bar's own time. */
  function under(s, me, M, at, places) {
    const middle = (x, text) => { const w = s.size(text); return { text, w, x: Math.min(s.width - w / 2, Math.max(w / 2, x)) }; };
    if (M.times && M.times.length > 1) {
      const T = M.times.map(Number), from = Math.min(...T), to = Math.max(...T);
      for (const step of STEPS) {
        if (at && (to - from) / (LONG[step[0]] * step[1]) > s.width / 24) continue;
        if (M.grain !== 'time' && LONG[step[0]] < DAY) continue;
        if (M.grain === 'month' && LONG[step[0]] < LONG.month) continue;
        if (!at) {
          const starts = M.times.map((d) => +begin(d, step)), list = M.times.map((d, i) => ({ i, ...middle(places[i], momentText(d, step[0])) })).filter((p) => !p.i || starts[p.i] !== starts[p.i - 1]);
          if (list.length > 1 && !roomy(list.slice(0, 2))) list.shift();       // the first one can be late in its month
          if (list.length > 1 && roomy(list)) return list;
          if (list.length < 2) break;
          continue;
        }
        const list = moments(M.times[0], new Date(to), step).map((d) => ({ d, x: at(d) })).filter((p) => has(p.x)).map((p) => middle(p.x, momentText(p.d, step[0])));
        if (list.length > 1 && roomy(list)) return list;
        if (list.length < 2) break;
      }
    }
    const texts = M.labels.map((_l, i) => me.label(i, true));
    for (let by = 1; by <= texts.length; by++) {
      const list = texts.map((text, i) => ({ text, i })).filter((p) => p.i % by === 0).map((p) => middle(places[p.i], p.text));
      if (roomy(list)) return list;
    }
    return [];
  }

  /* ---- Bars, lines and areas ------------------------------------------------------------- */

  /* Bars stand on a category axis `a` and grow along a value axis `v`. at(a, v) puts a point on the sheet for bars that
     stand or lie, from the left or from the right, so everything below is written once. */
  function axes(s, me, M, was) {
    const o = me.options, n = M.labels.length, W = s.width, em = s.em, small = o.type === 'spark';
    const shown = M.series.filter((x) => !me.off.has(x.name)), kind = (x) => x.type || (small ? o.spark || 'line' : o.type);
    const bars = shown.filter((x) => kind(x) === 'bar'), lines = shown.filter((x) => kind(x) !== 'bar');
    const stacked = o.stacked === true, names = M.labels.map((_l, i) => me.label(i, true));
    const longest = Math.max(0, ...names.map(s.size));
    const ordered = M.times || M.labels.every((l) => typeof l === 'number' || /^[\d+-]/.test(l)) || names.every((l) => /^\d/.test(l));
    const marks = (o.marks || []).map((m) => (typeof m === 'number' ? { value: m } : m));
    const tagged = small ? [] : marks.filter((m) => m.label), markRoom = tagged.length ? Math.max(...tagged.map((m) => Math.min(W * .3, s.size(m.label)))) + 8 : 0;
    const flat = !small && !lines.length && bars.length > 0 && (o.horizontal ?? (!ordered && longest > (W - 40 * em - markRoom) / n - 2));

    // Where each value starts and ends. In a stack everything on top (bonus) comes after all of the values.
    const layers = [];
    const pile = (list, key, end, start) => list.forEach((x) => { if (x[key]) layers.push({ x, key, spans: x[key].map((v, i) => { if (v === null) return null; const from = v < 0 ? start[i] : end[i]; if (v < 0) start[i] += v; else end[i] += v; return [from, from + v]; }) }); });
    const zeros = () => M.labels.map(() => 0);
    if (stacked) { const e = zeros(), b = zeros(); pile(bars, 'at', e, b); pile(bars, 'bonusAt', e, b); } else bars.forEach((x) => { const e = zeros(), b = zeros(); pile([x], 'at', e, b); pile([x], 'bonusAt', e, b); });
    const areas = [], up = zeros();
    lines.forEach((x) => { const under = stacked && kind(x) === 'area'; areas.push({ x, base: under ? up.slice() : null, top: x.at.map((v, i) => { if (v === null) return null; if (under) up[i] += v; return under ? up[i] : v; }) }); });

    // The value scale, from zero unless told otherwise.
    const goal = (x, key) => (x[key] || []).filter(has);
    const all = [...layers.flatMap((l) => l.spans.filter(Boolean).flat()), ...areas.flatMap((l) => l.top.filter(has)), ...shown.flatMap((x) => [...goal(x, 'target'), ...goal(x, 'range').flat()]), ...marks.map((m) => m.value)];
    if (o.zero !== false || bars.length) all.push(0);
    if (!all.length) all.push(0);
    const whole = shown.every((x) => x.values.every((v) => v === null || Number.isInteger(v)));
    const caption = !small && o.unit, valued = o.values !== false && !(small && o.values === undefined) && (flat || o.values === true || typeof o.values === 'function' || bars.length || lines.length === 1);
    const topMarks = flat && marks.some((m) => m.label), named = !flat && (o.bands || []).some((b) => b.label);
    const top = small ? 3 : (caption ? 26 * em : 6) + (named ? 14 * em : 0) + (valued && !flat ? 12 * em : 0) + (topMarks ? 16 * em : 0);

    // How tall it is, and how much room the words beside it take.
    const each = stacked ? 1 : Math.max(1, bars.length);
    const totals = M.labels.map((_l, i) => sum(bars.map((x) => (x.values[i] || 0) + ((x.bonus && x.bonus[i]) || 0))));
    const figure = (x, i) => me.format(stacked ? totals[i] : (x.values[i] || 0) + ((x.bonus && x.bonus[i]) || 0));
    const figures = flat && valued ? Math.max(...bars.flatMap((x) => M.labels.map((_l, i) => s.size(figure(x, i))))) + 8 : 0;
    // The second figure of lying bars: at the far side of its bar, or of the name above it, or under that name where it is long.
    const seconds = M.labels.map((_l, i) => { const list = flat ? bars.map((x) => me.second(x, i)) : []; return stacked ? [list.flat()] : list; });
    const wideOf = (list) => (list.length ? s.size(list.map((p) => p.text).join(' · ')) : 0), second = Math.max(0, ...seconds.flat().map(wideOf));
    const above = flat && (longest > W * .4 || (second > 0 && W - longest - figures - second < W * .3));
    const byName = above && each === 1 && second > 0, ownLine = byName && second > W * .55, aside = second && !byName ? second + 14 : 0;
    const nameLines = names.map((name, i) => (above ? s.wrap(name, W - (byName && !ownLine && seconds[i][0].length ? wideOf(seconds[i][0]) + 12 : 0)) : [name]));
    const more = nameLines.map((l) => (l.length - 1 + (ownLine ? 1 : 0)) * 14 * em);       // what a row needs beyond one line for its name
    const row = flat ? (o.height ? (o.height - top - sum(more)) / n : (each > 1 ? each * Math.max(16, 14 * em) + 10 : Math.max(28, 18 * em)) + (above ? 18 * em : 0)) : 0;
    const starts = [top]; more.forEach((m, i) => starts.push(starts[i] + row + m));       // where each row begins, and the end of the last
    // Names under standing bars: whole where they have room beside each other, else on two lines, else cut.
    const besideOther = (room) => names.every((name, i) => !i || (s.size(name) + s.size(names[i - 1])) / 2 + 4 <= room), namesAt = (room) => names.map((name) => (besideOther(room) ? [name] : s.wrap(name, room - 4, true)));
    const upright = !flat && !small && !ordered && bars.length > 0, two = upright && namesAt((W - 40 * em - markRoom) / n).some((l) => l.length > 1);
    const rulers = !small && !(flat && valued), H = flat ? starts[n] + (rulers ? 22 * em : 4) : o.height || (small ? 32 : W < 420 ? 200 : 240);
    const bottom = flat ? starts[n] : H - (small ? 3 : (two ? 37 : 24) * em);
    const scale = small ? { lo: o.min ?? Math.min(...all), hi: o.max ?? Math.max(...all), list: [] } : ticks(Math.min(...all), Math.max(...all), Math.max(2, Math.round(flat ? W / 90 : (bottom - top) / 46)), o, whole);
    if (scale.hi === scale.lo) scale.hi = scale.lo + 1;
    const lo = was ? between(was.lo, scale.lo, me.part) : scale.lo, hi = was ? between(was.hi, scale.hi, me.part) : scale.hi;
    me.scale = { lo, hi };
    const tickText = scale.list.map((v) => me.short(v, scale.hi));
    const beside = flat ? (above ? 0 : longest ? Math.min(longest, W * .4) + 10 : 0) : small ? 4 : Math.max(...tickText.map(s.size)) + 8;
    const ends = !small && !flat && !stacked && !bars.length && shown.length > 1 && shown.length < 5 && W >= 440 && shown.every((x) => x.values[n - 1] !== null) ? Math.max(...shown.map((x) => Math.min(120, s.size(x.name)))) + 12 : 0;
    const after = flat && (valued || aside) ? figures + aside : small ? 4 : 8 + Math.max(ends, markRoom);
    const left = beside, right = W - after, len = right - left;
    const v = (value) => (flat ? left + ((value - lo) / (hi - lo)) * len : bottom - ((value - lo) / (hi - lo)) * (bottom - top));
    const band = flat ? row : len / n;
    // Dates on a line keep their distance; bars, and all else, stand evenly.
    const T = M.times && !bars.length && n > 1 ? M.times.map(Number) : null, inset = bars.length || n < 2 ? 0 : small ? 0 : 5;
    const span = T ? Math.max(...T) - Math.min(...T) || 1 : 0;
    const a = (i) => (flat ? starts[i] + more[i] + row / 2 + (above ? 8 * em : 0) : T ? left + inset + ((T[i] - Math.min(...T)) / span) * (len - 2 * inset) : bars.length || n < 2 ? left + band * (i + .5) : left + inset + (i / (n - 1)) * (len - 2 * inset));
    const at = (p, q) => (flat ? [s.X(q), p] : [s.X(p), q]);
    const str = (p, q) => at(p, q).map((z) => Math.round(z * 100) / 100).join(' ');

    const back = draw('g'), front = draw('g'), over = draw('g'), words = draw('g');
    // Shaded stretches of the category axis. Their names stand over the numbers of the highest values.
    const lift = named && valued ? 12 * em : 0;
    (o.bands || []).forEach((b) => {
      const find = (l, other) => { const i = M.labels.findIndex((x) => String(x) === String(l)); return i >= 0 ? i : typeof l === 'number' ? l : other; };
      const i = find(b.from, 0), j = find(b.to, n - 1), half = T ? 0 : band / 2;
      const from = flat ? starts[i] : Math.max(left, a(i) - half), to = flat ? starts[j + 1] : Math.min(right, a(j) + half);
      back.append(flat ? s.rect(0, from, W, to - from, 'band') : s.rect(from, top - 8 - lift, to - from, bottom - top + 8 + lift, 'band'));
      if (b.label && !flat) words.append(s.text(Math.min(to, right), top - 12 - lift, s.cut(b.label, right - left), 'end'));
    });
    if (rulers) scale.list.forEach((value, i) => {
      if (flat) back.append(s.line(v(value), top, v(value), bottom, 'grid'), s.text(v(value), H - 6, tickText[i], 'middle'));
      else back.append(s.line(left, v(value), right, v(value), 'grid'), s.text(left - 8, v(value) + 4 * em, tickText[i], 'end'));
    });
    if (caption) words.append(s.text(0, 11 * em, s.cut(o.unit, W * .6)));

    // The usual range and the aim, behind and over each value.
    shown.forEach((x) => {
      const own = bars.includes(x), k = stacked ? 0 : bars.indexOf(x), wide = own ? Math.min((above ? band - 18 * em : band) * .9, flat ? band : 64) / each : 0;       // beside its bar, not over the name above it
      const mid = (i) => a(i) + (own ? (k - (each - 1) / 2) * wide : 0);
      if (x.range && own) x.range.forEach((r, i) => { if (r) back.append(draw('path', { class: 'ui-chart__range', c: x.color, d: block(mid(i) - wide / 2, mid(i) + wide / 2, v(r[0]), v(r[1]), 0) })); });
      if (x.range && !own) runs(x.range).forEach((ids) => back.append(draw('path', { class: 'ui-chart__range', c: x.color, d: 'M' + ids.map((i) => str(a(i), v(x.range[i][1]))).join('L') + 'L' + ids.slice().reverse().map((i) => str(a(i), v(x.range[i][0]))).join('L') + 'Z' })));
      if (x.target && own) x.target.forEach((r, i) => { if (has(r)) ['ui-chart__edge', 'ui-chart__target'].forEach((name) => over.append(draw('path', { class: name, d: `M${str(mid(i) - wide / 2, v(r))}L${str(mid(i) + wide / 2, v(r))}` }))); });
      if (x.target && !own) runs(x.target).forEach((ids) => back.append(draw('path', { class: 'ui-chart__target ui-chart__target--line', d: 'M' + ids.map((i) => str(a(i), v(x.target[i]))).join('L') })));
    });

    // A bar: square where it starts, round where it ends.
    function block(a0, a1, v0, v1, r) {
      const way = Math.sign(v1 - v0) || 1; r = Math.min(r, Math.abs(v1 - v0), (a1 - a0) / 2);
      return `M${str(a0, v0)}L${str(a0, v1 - way * r)}Q${str(a0, v1)} ${str(a0 + r, v1)}L${str(a1 - r, v1)}Q${str(a1, v1)} ${str(a1, v1 - way * r)}L${str(a1, v0)}Z`;
    }
    const thick = Math.max(1, Math.min(flat ? (each > 1 ? 14 : 18) : 36, (band * (flat && above ? .5 : small ? .8 : .7)) / each - (each > 1 ? 2 : 0)));
    layers.forEach((l) => l.spans.forEach((p, i) => {
      if (!p || p[0] === p[1]) return;
      const k = stacked ? 0 : bars.indexOf(l.x), mid = a(i) + (k - (each - 1) / 2) * (thick + 2), extra = l.key === 'bonusAt', color = (l.x.colors && l.x.colors[i] && paint(l.x.colors[i])) || l.x.color;
      const last = !layers.some((m) => m !== l && (stacked || m.x === l.x) && m.spans[i] && m.spans[i][0] === p[1] && m.spans[i][0] !== m.spans[i][1]);
      const way = Math.sign(v(p[1]) - v(p[0])), gap = p[0] !== 0 && Math.abs(v(p[1]) - v(p[0])) > 3 ? 2 * way : 0;       // two pixels of air between the pieces of a stack
      front.append(draw('path', { class: extra ? 'ui-chart__extra' : 'ui-chart__bar', c: color, fill: extra ? s.hash(color) : null, d: block(mid - thick / 2, mid + thick / 2, v(p[0]) + gap, v(p[1]), last ? (small ? 1 : 4) : 0) }));
    }));
    const zero = v(Math.max(lo, 0));
    if (!small && bars.length && !above) front.append(flat ? s.line(zero, top + 2, zero, bottom, 'axis') : s.line(left, zero, right, zero, 'axis'));

    // Lines, broken where there is no value; a value alone is a point.
    areas.forEach((l) => {
      const fill = kind(l.x) === 'area', points = o.points === true || (Array.isArray(o.points) && o.points);
      const way = (ids, list) => (o.smooth ? curve(ids.map((i) => [a(i), v(list[i])]), str) : ids.map((i) => str(a(i), v(list[i]))).join('L'));
      runs(l.top).forEach((ids) => {
        if (fill && ids.length > 1) back.append(draw('path', { class: 'ui-chart__area' + (l.base ? ' ui-chart__area--full' : ''), c: l.x.color, d: `M${way(ids, l.top)}L${l.base ? ids.slice().reverse().map((i) => str(a(i), v(l.base[i]))).join('L') : `${str(a(ids[ids.length - 1]), v(Math.max(lo, 0)))}L${str(a(ids[0]), v(Math.max(lo, 0)))}`}Z` }));
        if (ids.length > 1) front.append(draw('path', { class: 'ui-chart__line' + (l.x.dash ? ' ui-chart__line--dash' : ''), c: l.x.color, d: 'M' + way(ids, l.top) }));
      });
      const lastOne = l.top.reduce((b, value, i) => (value === null ? b : i), -1);
      l.top.forEach((value, i) => {
        const alone = value !== null && !has(l.top[i - 1]) && !has(l.top[i + 1]);
        if (value !== null && (points === true || (points && points.includes(i)) || alone || (i === lastOne && !fill && o.points !== false))) front.append(dotAt(a(i), v(value), small ? 2.5 : points && band < 14 ? 2.5 : 4, l.x.color));
      });
    });
    function dotAt(p, q, r, c) { const [cx, cy] = at(p, q); return draw('circle', { cx, cy, r, class: 'ui-chart__dot' + (small ? ' ui-chart__dot--plain' : ''), c }); }

    // Lines across, with their name.
    marks.forEach((m) => {
      front.append(flat ? s.line(v(m.value), top - 2, v(m.value), bottom, 'mark', m.color && paint(m.color)) : s.line(left, v(m.value), right, v(m.value), 'mark', m.color && paint(m.color)));
      if (!m.label) return;
      if (flat) { const text = s.cut(m.label, W), w = s.size(text); words.append(s.text(Math.min(W - w / 2, Math.max(w / 2, v(m.value))), top - 7, text, 'middle', 'strong')); }
    });

    // The names along the axis.
    if (flat) {
      nameLines.forEach((l, i) => words.append(...(above ? l.map((text, j) => s.text(0, starts[i] + (13 + 14 * j) * em, text)) : [s.text(left - 10, a(i) + 4 * em, s.cut(l[0], left - 9), 'end')])));
      seconds.forEach((row2, i) => row2.forEach((list, k) => {
        if (!list.length) return;
        if (ownLine) words.append(s.pieces(0, starts[i] + (13 + 14 * nameLines[i].length) * em, list, 'start'));
        else words.append(s.pieces(W, byName ? starts[i] + 13 * em : a(i) + (k - (each - 1) / 2) * (thick + 2) + 4 * em, list, 'end'));
      }));
    }
    else if (!small) {
      const centres = M.labels.map((_l, i) => a(i));
      const when = T && ((d) => left + inset + ((d - Math.min(...T)) / span) * (len - 2 * inset));
      if (upright) namesAt(band).forEach((l, i) => l.forEach((text, j) => words.append(s.text(a(i), H - 7 - (two ? 13 * em : 0) + j * 13 * em, text, 'middle'))));
      else under(s, me, M, when, centres).forEach((p) => words.append(s.text(p.x, H - 7, p.text, 'middle')));
    }

    // The numbers: on every bar where they fit, on a line only the last one.
    if (valued) {
      const wanted = (i, value, x) => (typeof o.values === 'function' ? o.values(i, value, x.name) : true), used = [];
      const put = (x, y, text, anchor = 'middle') => {
        const w = s.size(text), from = anchor === 'middle' ? x - w / 2 : x;
        if (used.some((u) => Math.abs(u.y - y) < 13 * em && from < u.to + 3 && from + w > u.from - 3)) return;
        used.push({ y, from, to: from + w }); words.append(s.text(x, y, text, anchor, 'value'));
      };
      (stacked ? bars.slice(0, 1) : bars).forEach((x) => {
        const mine = stacked ? layers : layers.filter((l) => l.x === x), k = stacked ? 0 : bars.indexOf(x);
        const texts = M.labels.map((_l, i) => figure(x, i));
        if (!flat && o.values !== true && typeof o.values !== 'function' && texts.some((w) => s.size(w) > (each > 1 ? thick + 2 : band - 4))) return;
        M.labels.forEach((_l, i) => {
          const tops = mine.filter((l) => l.spans[i]).flatMap((l) => l.spans[i]); if (!tops.length || !wanted(i, x.values[i], x)) return;
          const minus = Math.max(...tops) <= 0 && Math.min(...tops) < 0, end = minus ? Math.min(...tops) : Math.max(...tops), mid = a(i) + (k - (each - 1) / 2) * (thick + 2);
          if (flat) { const goal = x.target && has(x.target[i]) ? v(x.target[i]) : 0, tip = v(Math.max(end, 0)); put((goal > tip - 3 && goal < tip + s.size(texts[i]) + 6 ? goal : tip) + 6, mid + 4 * em, texts[i], 'start'); return; }
          let y = v(end) - 5; const goal = x.target && has(x.target[i]) ? v(x.target[i]) : null;
          if (goal !== null && goal < v(end) + 3 && goal > y - 13 * em) y = goal - 5;                      // clear of the line of the aim
          put(Math.min(W - s.size(texts[i]) / 2, mid), minus ? v(end) + 11 * em + 3 : y, texts[i]);
        });
      });
      areas.forEach((l) => l.top.forEach((value, i) => {
        const lastOne = l.top.slice(i + 1).every((z) => z === null);
        if (value === null || !(typeof o.values === 'function' ? wanted(i, l.x.values[i], l.x) : o.values === true || (lastOne && !bars.length))) return;
        const text = me.format(l.x.values[i]), w = s.size(text);
        put(Math.min(W - w / 2, Math.max(left + w / 2, a(i))), v(value) - 8, text);
      }));
    }
    // Beside the plot: the name of each line across, and of each series at its end where the ends lie apart.
    const besides = (flat ? [] : tagged).map((m) => ({ y: v(m.value), text: m.label, kind: 'strong' })).sort((p, q) => p.y - q.y);
    besides.forEach((p, i) => { if (i) p.y = Math.max(p.y, besides[i - 1].y + 14 * em); });
    if (ends) {
      const tips = areas.filter((l) => l.top[n - 1] !== null).map((l) => ({ y: v(l.top[n - 1]), text: l.x.name })), all2 = [...besides, ...tips].sort((p, q) => p.y - q.y);
      if (all2.every((p, i) => !i || p.y - all2[i - 1].y >= 14 * em)) besides.push(...tips);
    }
    // Beside the plot, and clear of the number over the last bar, which can be wider than its bar.
    const lastWide = valued && bars.length && !flat ? s.size(figure(bars[0], n - 1)) / 2 + a(n - 1) + 4 : 0, side = Math.max(right + 8, lastWide);
    besides.forEach((p) => words.append(s.text(side, p.y + 4 * em, s.cut(p.text, W - side), 'start', p.kind)));

    const spots = M.labels.map((_l, i) => {
      const heights = [...layers.map((l) => l.spans[i] && l.spans[i][1]), ...areas.map((l) => l.top[i])].filter(has), peak = heights.length ? Math.max(...heights) : lo;
      const [x, y] = at(a(i), v(peak));
      return {
        x, y, title: me.label(i), index: i, rows: me.rows(M, shown, i, stacked && shown.length > 1),
        glow: () => [
          bars.length ? (flat ? s.rect(0, starts[i], W, starts[i + 1] - starts[i], 'glow') : s.rect(a(i) - band / 2, top - 4, band, bottom - top + 4, 'glow')) : s.line(a(i), top - 4, a(i), bottom, 'cross'),
          ...areas.filter((l) => l.top[i] !== null).map((l) => dotAt(a(i), v(l.top[i]), small ? 3.5 : 5.5, l.x.color)),
        ],
      };
    });
    const centres = spots.map((_s, i) => (flat ? a(i) : s.X(a(i))));
    return { height: H, nodes: [back, front, over, words], spots, upright: flat,
      find: (x, y) => centres.reduce((best, c, i) => (Math.abs(c - (flat ? y : x)) < Math.abs(centres[best] - (flat ? y : x)) ? i : best), 0) };
  }

  // The unbroken stretches of a list, as lists of places.
  function runs(list) {
    const out = []; let run = null;
    list.forEach((v, i) => { if (!has(v)) run = null; else if (run) run.push(i); else out.push(run = [i]); });
    return out;
  }
  // A soft line that never swings above or below its values (Fritsch and Carlson's monotone cubic).
  function curve(p, str) {
    if (p.length < 3) return p.map((q) => str(...q)).join('L');
    const slope = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0] || 1));
    const lean = p.map((_q, i) => (!i ? slope[0] : i === p.length - 1 ? slope[i - 1] : slope[i - 1] * slope[i] <= 0 ? 0 : 2 / (1 / slope[i - 1] + 1 / slope[i])));
    return str(...p[0]) + p.slice(1).map((q, i) => { const h = (q[0] - p[i][0]) / 3; return `C${str(p[i][0] + h, p[i][1] + lean[i] * h)} ${str(q[0] - h, q[1] - lean[i + 1] * h)} ${str(...q)}`; }).join('');
  }

  /* ---- Rings ------------------------------------------------------------------------------- */

  const TURN = 2 * Math.PI;
  const polar = (cx, cy, r, angle) => `${(cx + r * Math.sin(angle)).toFixed(2)} ${(cy - r * Math.cos(angle)).toFixed(2)}`;
  // A piece of a ring between two angles, from the top and with the clock.
  function ring(cx, cy, r, wide, from, to) {
    if (to - from > TURN - .001) return `${ring(cx, cy, r, wide, from, from + Math.PI)}${ring(cx, cy, r, wide, from + Math.PI, from + TURN - .0011)}`;
    const big = to - from > Math.PI ? 1 : 0, inner = r - wide;
    return `M${polar(cx, cy, r, from)}A${r} ${r} 0 ${big} 1 ${polar(cx, cy, r, to)}L${polar(cx, cy, inner, to)}A${inner} ${inner} 0 ${big} 0 ${polar(cx, cy, inner, from)}Z`;
  }

  function donut(s, me, M) {
    const o = me.options, size = Math.min(s.width, o.height || 200), c = size / 2, cx = s.width / 2, r = c - 4, wide = Math.max(14, r * .3), one = M.series[0];
    const on = M.labels.map((l, i) => (me.off.has(String(l)) ? null : i)).filter((i) => i !== null && one.values[i] > 0);
    const whole = sum(on.map((i) => one.at[i])) || 1, total = sum(on.map((i) => one.values[i])), ringed = draw('g'), spots = [], gap = on.length > 1 ? 1.2 / r : 0;
    let angle = 0;
    on.forEach((i) => {
      const from = angle, to = angle += (one.at[i] / whole) * TURN, mid = (from + to) / 2, way = s.rtl ? -1 : 1;
      const arc = (grow) => { const a = from + gap, b = Math.max(to - gap, from + gap + .002); return ring(cx, c, r + grow, wide + grow, way > 0 ? a : TURN - b, way > 0 ? b : TURN - a); };
      ringed.append(draw('path', { class: 'ui-chart__bar', c: me.slice(M, i), d: arc(0) }));
      spots.push({ x: cx + way * Math.sin(mid) * (r - wide / 2), y: c - Math.cos(mid) * (r - wide / 2), index: i, title: me.label(i), to,
        rows: [{ color: me.slice(M, i), value: me.format(one.values[i]), name: UI.formatNumber(one.values[i] / total, { style: 'percent', maximumFractionDigits: 1 }) }],
        glow: () => [draw('path', { class: 'ui-chart__bar', c: me.slice(M, i), d: arc(3) })] });
    });
    const centre = o.center === undefined ? t('chartTotal', me.host) : o.center;
    return { height: size, spots, nodes: [draw('path', { class: 'ui-chart__track', d: ring(cx, c, r, wide, 0, TURN), opacity: on.length ? 0 : 1 }), ringed,
      s.text(cx, c + (centre ? 2 : 9), me.format(total), 'middle', 'big'), centre && s.text(cx, c + 20 * s.em, s.cut(centre, 2 * (r - wide) - 8), 'middle')],
    find(x, y) {
      const far = Math.hypot(x - cx, y - c); if (far > r + 8 || far < r - wide - 8) return -1;
      const angle2 = (Math.atan2((s.rtl ? -1 : 1) * (x - cx), c - y) + TURN) % TURN; return spots.findIndex((p) => angle2 <= p.to);
    } };
  }

  // The colour and word of the highest level a value has reached: levels: [{ from: 80, color: 'warning', label: 'Nearly full' }].
  const levelOf = (o, value) => (o.levels || []).filter((l) => value >= l.from).sort((a, b) => b.from - a.from)[0];
  function gauge(s, me, M) {
    const o = me.options, lo = +(o.min ?? 0), hi = +(o.max ?? 100), W = Math.min(s.width, o.height ? o.height * 1.7 : 240), r = W / 2 - 6, cx = s.width / 2, cy = r + 8, wide = Math.max(10, r * .16);
    const value = M.series[0].values[0], now = M.series[0].at[0], level = levelOf(o, value), color = level ? paint(level.color) : M.series[0].color;
    const part = (v) => Math.min(1, Math.max(0, (v - lo) / (hi - lo))), arc = (a, b) => (s.rtl ? ring(cx, cy, r, wide, Math.PI / 2 - Math.PI * b, Math.PI / 2 - Math.PI * a) : ring(cx, cy, r, wide, Math.PI * a - Math.PI / 2, Math.PI * b - Math.PI / 2));
    const tickAt = (v) => { const g = (part(v) - .5) * Math.PI * (s.rtl ? -1 : 1); return draw('path', { class: 'ui-chart__notch', d: `M${polar(cx, cy, r + 1, g)}L${polar(cx, cy, r - wide - 1, g)}` }); };
    const said = level && level.label;
    return { height: cy + 24 * s.em, nodes: [draw('path', { class: 'ui-chart__track', d: arc(0, 1) }), now !== null && part(now) > 0 && draw('path', { class: 'ui-chart__bar', c: color, d: arc(0, part(now)) }),
      (o.levels || []).map((l) => tickAt(l.from)), s.text(cx, cy - (said ? 14 * s.em : 4), value === null ? '–' : me.format(value), 'middle', 'big'), said && s.text(cx, cy + 2 * s.em, s.cut(said, 2 * (r - wide) - 8), 'middle', 'strong'),
      s.text(cx - r + wide / 2, cy + 18 * s.em, me.short(lo, hi), 'middle'), s.text(cx + r - wide / 2, cy + 18 * s.em, me.short(hi, hi), 'middle'), o.label && s.text(cx, cy + 18 * s.em, s.cut(o.label, 2 * (r - wide) - 20), 'middle')],
    spots: [{ x: cx, y: cy - r, index: 0, title: o.title || o.label || '', rows: [{ color, value: value === null ? '–' : me.format(value), name: said || '' }], glow: () => [] }], find: () => 0 };
  }

  /* ---- Maps of heat -------------------------------------------------------------------------- */

  // Which of the five steps a value is on. steps: [1, 5, 10, 20, 50] says where each begins.
  function heat(me, values) {
    const o = me.options, real = values.filter(has), hi = o.max ?? Math.max(0, ...real), lo = o.min ?? Math.min(0, ...real), kind = o.diverging ? 'div' : 'seq';
    const step = (v) => (o.steps ? o.steps.filter((x) => v >= x).length : o.diverging ? Math.min(5, 1 + Math.floor(((v / (2 * Math.max(-lo, hi) || 1)) + .5) * 5)) : v <= lo ? 0 : Math.max(1, Math.ceil(((v - lo) / (hi - lo || 1)) * 5 - 1e-9)));
    const inks = {}, look = global.getComputedStyle(me.plot);
    const ink = (n) => {        // what reads best on that step
      if (!inks[n]) { const probe = node('i', { style: { color: fill(n) } }); me.plot.append(probe); const on = bytes(global.getComputedStyle(probe).color); probe.remove(); inks[n] = ['--text-primary', '--on-selected', '--on-media', '--surface-void'].sort((a, b) => contrast(bytes(look.getPropertyValue(b)), on) - contrast(bytes(look.getPropertyValue(a)), on))[0]; }
      return `var(${inks[n]})`;
    };
    const fill = (n) => (n ? `var(--${kind}-${Math.min(5, n)})` : 'var(--surface-3)');
    me.key = { lo: o.diverging ? -Math.max(-lo, hi) : o.steps ? o.steps[0] : lo, hi: o.diverging ? Math.max(-lo, hi) : o.steps ? o.steps[o.steps.length - 1] : hi, steps: (o.diverging ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5]).map(fill), more: !!o.steps };
    return { step, fill, ink };
  }

  // Cells with their spots, and the arrow keys in two directions.
  function cells(s, me, list, tone) {
    const o = me.options;
    const nodes = list.map((c) => s.rect(c.x, c.y, c.w, c.h, 'cell' + (has(c.value) ? '' : ' ui-chart__cell--none'), { c: has(c.value) ? tone.fill(tone.step(c.value)) : null, rx: Math.min(4, c.w / 4, c.h / 4) }));
    const words = o.values !== true ? [] : list.filter((c) => has(c.value) && s.size(me.format(c.value)) <= c.w - 2 && c.h >= 14).map((c) => { const n = s.text(c.x + c.w / 2, c.y + c.h / 2 + 4 * s.em, me.format(c.value), 'middle', 'cell'); n.style.setProperty('--ui-c', tone.ink(tone.step(c.value))); return n; });
    return { nodes: [draw('g', {}, nodes), draw('g', {}, words)],
      spots: list.map((c, i) => ({ x: s.X(c.x + c.w / 2), y: c.y, index: i, title: c.title, rows: [{ color: has(c.value) && tone.step(c.value) ? tone.fill(tone.step(c.value)) : null, value: has(c.value) ? me.format(c.value) : t('chartNone', me.host), name: o.unit || '' }], glow: () => [s.rect(c.x - 1, c.y - 1, c.w + 2, c.h + 2, 'ring', { rx: 4 })] })),
      find: (x, y) => list.findIndex((c) => { const l = s.rtl ? s.width - c.x - c.w : c.x; return x >= l - 1 && x < l + c.w + 2 && y >= c.y - 1 && y < c.y + c.h + 2; }) };
  }

  // Rows and columns: labels are the columns, each series is a row.
  function heatmap(s, me, M) {
    const o = me.options, rows = M.series.map((x) => x.name), left = Math.min(s.width * .35, Math.max(...rows.map(s.size))) + 10, n = M.labels.length;
    const w = (s.width - left) / n, h = o.height ? (o.height - 22 * s.em) / rows.length : Math.max(16 * s.em, Math.min(30, Math.max(18, w))), tone = heat(me, M.series.flatMap((x) => x.values));
    const list = M.series.flatMap((x, j) => x.values.map((value, i) => ({ value, x: left + i * w, y: j * h, w: w - 2, h: h - 2, title: `${x.name}, ${me.label(i)}` })));
    const drawn = cells(s, me, list, tone);
    drawn.nodes.push(...rows.map((name, j) => s.text(left - 8, j * h + h / 2 + 3 * s.em, s.cut(name, left - 8), 'end')), ...under(s, me, M, () => null, M.labels.map((_l, i) => left + i * w + w / 2 - 1)).map((p) => s.text(p.x, rows.length * h + 14 * s.em, p.text, 'middle')));
    return { ...drawn, height: rows.length * h + 22 * s.em, move: { ArrowDown: n, ArrowUp: -n, ArrowRight: 1, ArrowLeft: -1 } };
  }

  // Every day of a year as a square, week beside week. Where the year is wider than the page it goes on below.
  function calendar(s, me, M) {
    const o = me.options, day = new Map(M.labels.map((l, i) => [M.times ? dayKey(M.times[i]) : String(l), M.series[0].values[i]]));
    const last = o.year ? new Date(+o.year, 11, 31) : asDate(o.to) || (M.times && new Date(Math.max(...M.times))) || new Date();
    const first = o.year ? new Date(+o.year, 0, 1) : asDate(o.from) || new Date(last.getFullYear() - 1, last.getMonth(), last.getDate() + 1);
    const start = weekStart(), lead = (first.getDay() - start + 7) % 7, days = dayNumber(last) - dayNumber(first) + 1, weeks = Math.ceil((lead + days) / 7);
    const dayName = (i) => UI.formatDate(new Date(2023, 0, 1 + ((start + i) % 7)), { weekday: 'short' }), left = Math.max(...[0, 2, 4].map((i) => s.size(dayName(i)))) + 8;
    const blocks = Math.ceil((weeks * 13) / (s.width - left)), across = Math.ceil(weeks / blocks), size = Math.min(o.cell || 18, (s.width - left) / across), top = 18 * s.em, tall = 7 * size + top + 4;
    const words = [], list = [], tone = heat(me, [...day.values()]);
    let month = -1, edge = 0;
    for (let i = 0; i < days; i++) {
      const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i), week = Math.floor((lead + i) / 7), block = Math.floor(week / across), x = left + (week % across) * size, y = block * tall + top;
      if (week % across === 0 && (lead + i) % 7 === 0) edge = 0;
      if (d.getMonth() !== month && d.getDate() < 15) {
        const text = UI.formatDate(d, { month: 'short' }), at = d.getDate() === 1 && (lead + i) % 7 && week % across < across - 1 ? x + size : x;
        if (at >= edge && at + s.size(text) <= s.width) {
          month = d.getMonth(); words.push(s.text(at, y - 7, text)); edge = at + s.size(text) + 6; }
      }
      list.push({ value: day.get(dayKey(d)) ?? (o.gaps ? null : 0), x, y: y + ((lead + i) % 7) * size, w: size - 2, h: size - 2, title: UI.formatDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), date: dayKey(d) });
    }
    for (let b = 0; b < blocks; b++) [0, 2, 4].forEach((i) => words.push(s.text(left - 8, b * tall + top + i * size + size / 2 + 3 * s.em, dayName(i), 'end')));
    const drawn = cells(s, me, list, tone);
    drawn.spots.forEach((p, i) => { p.date = list[i].date; });
    return { ...drawn, nodes: [...drawn.nodes, ...words], height: blocks * tall, move: { ArrowDown: 1, ArrowUp: -1, ArrowRight: 7, ArrowLeft: -7 } };
  }

  const PAINT = { bar: axes, line: axes, area: axes, spark: axes, donut, gauge, heatmap, calendar };
  const PLAIN = ['spark', 'gauge', 'meter', 'stat'];       // small ones: no buttons, no legend

  /* ---- The chart ------------------------------------------------------------------------------- */

  /* chart(host, options): draws into an element, or in the place of a table. The options are listed in docs/parts/charts.md. */
  function chart(host, options) {
    if (charts.has(host)) { const old = charts.get(host); if (options) old.set(options); return old; }
    const table = host.matches('table') ? host : null, outer = table ? node('div') : host;
    if (table) { table.before(outer); table.hidden = true; }
    const o = { type: 'bar', ...fromMarkup(host), ...options };
    const me = { host: outer, options: o, id: `ui-chart-${++made}`, off: new Set(o.hidden || []), part: 1, plot: node('div', { class: 'ui-chart__plot' }) };
    let model = null, before = null, picture = null, svg = null, glow = null, active = -1, frame = 0, width = 0, state = '', asked = 0, tableOn = false, source = o.data !== undefined ? o.data : table ? fromTable(table) : o.value;

    /* -- words and numbers -- */
    const numeric = (v, more) => UI.formatNumber(v, { maximumFractionDigits: 2, ...(typeof o.format === 'object' ? o.format : null), ...more });
    me.format = (v) => (!has(v) ? '–' : typeof o.format === 'function' ? o.format(v) : numeric(v));
    me.short = (v, top) => (typeof o.format === 'function' ? o.format(v) : numeric(v, Math.abs(top) >= 1e4 ? { notation: 'compact' } : null));
    me.label = (i, short) => {
      const l = model.labels[i], d = model.times && model.times[i];
      if (o.labelFormat) return String(o.labelFormat(l, i, !!short));
      if (!d) return typeof l === 'number' ? String(l) : l;
      if (model.grain === 'month') return UI.formatDate(d, { month: short ? 'short' : 'long', year: 'numeric' });
      const day = short ? { day: 'numeric', month: 'short' } : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
      return UI.formatDate(d, model.grain === 'time' ? { ...(short ? null : day), hour: 'numeric', minute: '2-digit' } : day);
    };
    me.slice = (M, i) => paint((M.series[0].colors && M.series[0].colors[i]) || i + 1);
    /* The second figure at a place, as pieces { text, said, ink }. Each is a number (a change, as a part: 0.12 is 12% up), a text, or
       { text, way: 'up' | 'down', color }. The arrow is drawn, `said` has the word for it. */
    me.second = (x, i) => [x.second && x.second[i]].flat().filter((p) => has(p) && p !== '').map((p) => {
      const real = typeof p === 'number', way = real ? (p > 0 ? 'up' : p < 0 ? 'down' : '') : p.way, good = x.good || o.good;
      const text = real ? UI.formatNumber(Math.abs(p), { style: 'percent', maximumFractionDigits: 1 }) : String(p.text ?? p), color = p.color || (way && good !== 'none' ? ((way === 'up') === (good !== 'down') ? 'success' : 'danger') : '');
      return { text: way ? `${way === 'up' ? '▲' : '▼'} ${text}` : text, said: way ? t(way === 'up' ? 'chartUp' : 'chartDown', outer, { value: text }) : text, ink: !color ? null : /^(success|warning|danger|info)$/.test(color) ? `var(--${color}-text)` : paint(color) };
    });
    const said = (x, i) => me.second(x, i).map((p) => p.said).join(' · ');
    const word = (x, key, fallback) => x[key] || o[key] || t(fallback, outer);
    // What the tooltip says about one place: a line for each series and for what belongs to it.
    me.rows = (M, series, i, total) => {
      const list = [], some = series.some((x) => x.values[i] !== null), first = series.filter((x) => x.values[i] !== null);
      [...first, ...series.filter((x) => !first.includes(x))].forEach((x) => {       // what is usual counts where its series has no value, too
        const extra = x.bonus && x.bonus[i], second = me.second(x, i);
        if (!some || x.values[i] !== null) list.push({ color: (x.colors && x.colors[i] && paint(x.colors[i])) || x.color, value: x.values[i] === null ? t('chartNone', outer) : me.format(x.values[i]), name: x.name || (series.length === 1 && o.unit) || '', line: x.type ? x.type !== 'bar' : o.type !== 'bar' });
        if (second.length) list.push({ value: said(x, i), pieces: second, name: word(x, 'secondName', 'chartSecond') });
        if (extra) list.push({ color: x.color, hashed: true, value: `+${me.format(extra)}`, name: word(x, 'bonusName', 'chartBonus') });
        if (x.target && has(x.target[i])) list.push({ value: me.format(x.target[i]), name: word(x, 'targetName', 'chartTarget') });
        if (x.range && x.range[i]) list.push({ value: x.range[i].map(me.format).join(' – '), name: word(x, 'rangeName', 'chartUsual') });
      });
      if (total || (series.length === 1 && series[0].bonus && series[0].bonus[i])) list.push({ value: me.format(sum(series.map((x) => (x.values[i] || 0) + ((x.bonus && x.bonus[i]) || 0)))), name: t('chartTotal', outer), total: true });
      return list;
    };
    // The same numbers as rows and columns, for the table and for CSV.
    function grid(show, name) {
      const cols = model.series.flatMap((x) => [[x.name || o.unit || t('value', outer), x.values], x.bonus && [word(x, 'bonusName', 'chartBonus'), x.bonus], x.target && [word(x, 'targetName', 'chartTarget'), x.target], x.range && [word(x, 'rangeName', 'chartUsual'), x.range], x.second && [word(x, 'secondName', 'chartSecond'), model.labels.map((_l, i) => said(x, i) || null)]].filter(Boolean));
      return [[o.labelName || '', ...cols.map((c) => c[0])], ...model.labels.map((_l, i) => [name(i), ...cols.map((c) => (Array.isArray(c[1][i]) ? c[1][i].map(show).join(' – ') : typeof c[1][i] === 'string' ? c[1][i] : show(c[1][i])))])];
    }
    function summary() {
      const list = model.series.flatMap((x) => x.values.map((v, i) => ({ v, at: (model.series.length > 1 && x.name ? x.name + ', ' : '') + me.label(i) }))).filter((p) => p.v !== null).sort((a, b) => a.v - b.v);
      const first = list[0], last = list[list.length - 1], names = model.series.map((x) => x.name).filter(Boolean);
      return [o.title || o.label, o.note, names.length > 1 && names.join(', '), list.length > 1 && t('chartRange', outer, { count: list.length, low: me.format(first.v), lowAt: first.at, high: me.format(last.v), highAt: last.at }), list.length === 1 && me.format(first.v)].filter(Boolean).join('. ');
    }

    /* -- the frame around the drawing -- */
    const plain = PLAIN.includes(o.type), head = node('div', { class: 'ui-chart__head' }), legend = node('ul', { class: 'ui-chart__legend' }), sheetBox = node('div', { class: 'ui-chart__table', tabindex: '0', role: 'region' });
    const tip = node('div', { class: 'ui-chart__tip', popover: 'manual', 'aria-hidden': 'true' });
    const button = (icon, key, on) => { const b = node('button', { type: 'button', class: 'ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm', 'data-ui-tooltip-align': 'end', on }, UI.icon(icon)); b.word = key; return b; };
    const swap = button('list', 'chartTable', { click: () => { me.table = !tableOn; } });
    const save = button('download', 'chartDownload'), menu = node('div', { class: 'ui-menu', popover: '', id: `${me.id}-menu` });
    save.setAttribute('popovertarget', menu.id);
    const kinds = [['png', 'chartPng'], ['svg', 'chartSvg'], ['csv', 'chartCsv']].map(([kind, key]) => { const b = node('button', { type: 'button', class: 'ui-menu__item', on: { click: () => { menu.hidePopover(); me.download(kind); } } }); b.word = key; menu.append(b); return b; });
    const title = node('div', { class: 'ui-chart__title' }), note = node('div', { class: 'ui-chart__note' });
    const tools = node('div', { class: 'ui-chart__tools' }, swap, save, menu);
    head.append(node('div', { class: 'ui-chart__words' }, title, note), tools);

    function dress() {
      title.textContent = o.title || ''; note.textContent = o.note || ''; title.hidden = !o.title; note.hidden = !o.note || o.type === 'stat';
      tools.hidden = o.actions === false || state === 'empty' || state === 'failed'; head.hidden = plain ? !o.title && note.hidden : !o.title && !o.note && tools.hidden;
      if (plain) tools.hidden = o.actions !== true;
      [swap, save].forEach((b) => { const text = t(b === swap && tableOn ? 'chartPicture' : b.word, outer); b.setAttribute('aria-label', text); b.setAttribute('data-ui-tooltip', text); });
      kinds.forEach((b) => { b.textContent = t(b.word, outer); });
      outer.dataset.type = o.type; outer.setAttribute('role', 'group'); if (o.title || o.label) outer.setAttribute('aria-label', o.title || o.label);
    }

    // What each colour is. A press on a series takes it out and puts it back; its colour stays its own.
    function drawLegend() {
      const list = [], donutLike = o.type === 'donut', whole = donutLike && sum(model.series[0].values.filter((_v, i) => !me.off.has(String(model.labels[i]))));
      const key = (color, look) => node('i', { class: `ui-chart__key${look ? ` ui-chart__key--${look}` : ''}`, style: color ? { '--ui-c': color } : null });
      const entry = (name, color, look, value) => {
        const off = me.off.has(name);
        return node('li', {}, node('button', { type: 'button', class: 'ui-chart__entry', 'aria-pressed': String(!off), on: { click: () => { if (off) me.off.delete(name); else me.off.add(name); glide(); const again = [...legend.querySelectorAll('button')].find((b) => b.dataset.name === name); if (again) again.focus(); if (o.onHide) o.onHide([...me.off]); } }, 'data-name': name },
          key(color, look), node('span', { class: 'ui-chart__name', text: name }), value && node('span', { class: 'ui-chart__part', text: value })));
      };
      if (donutLike) model.labels.forEach((l, i) => list.push(entry(String(l), me.slice(model, i), '', me.format(model.series[0].values[i]) + (me.off.has(String(l)) ? '' : ` · ${UI.formatNumber((model.series[0].values[i] || 0) / (whole || 1), { style: 'percent' })}`))));
      else if (me.key) {
        list.push(node('li', { class: 'ui-chart__heat' }, node('span', { text: me.format(me.key.lo) }), me.key.steps.map((c) => key(c, 'cell')), node('span', { text: me.format(me.key.hi) + (me.key.more ? '+' : '') })));
      } else {
        const look = (x) => { const k = x.type || o.type; return k === 'bar' || k === 'area' ? '' : x.dash ? 'dash' : 'line'; };
        if (model.series.length > 1) model.series.forEach((x) => list.push(entry(x.name, x.color, look(x))));
        const once = (key2, key3, fallback, how) => { const x = model.series.find((y) => y[key2]); if (x) list.push(node('li', { class: 'ui-chart__said' }, key(how.startsWith('target') ? null : x.color, how), node('span', { text: word(x, key3, fallback) }))); };
        once('bonus', 'bonusName', 'chartBonus', 'hash'); once('range', 'rangeName', 'chartUsual', 'range'); once('target', 'targetName', 'chartTarget', o.type === 'bar' ? 'target ui-chart__key--solid' : 'target');
      }
      legend.replaceChildren(...list); legend.hidden = o.legend === false || !list.length || (plain && o.legend !== true);
    }

    function drawTable() {
      const [top, ...rows] = grid(me.format, (i) => me.label(i));
      sheetBox.setAttribute('aria-label', o.title || o.label || t('table', outer));
      sheetBox.replaceChildren(node('table', { class: 'ui-table' }, node('thead', {}, node('tr', {}, top.map((c, i) => node('th', { scope: 'col', class: i ? 'ui-chart__num' : null, text: c })))),
        node('tbody', {}, rows.map((r) => node('tr', {}, r.map((c, i) => node(i ? 'td' : 'th', { scope: i ? null : 'row', class: i ? 'ui-chart__num' : null, text: c })))))));
    }

    /* -- drawing -- */
    // The colour the chart stands on, for the thin edge around what lies over something else.
    function ground() {
      let n = outer; while (n && !bytes(global.getComputedStyle(n).backgroundColor)[3]) n = n.parentElement;
      return n ? global.getComputedStyle(n).backgroundColor : 'white';
    }
    // The model with the numbers on their way from the last drawing to this one.
    function onTheWay() {
      const at = before && new Map(before.labels.map((l, i) => [String(l), i])), grows = o.type === 'bar' || o.type === 'donut' || o.type === 'gauge';
      const go = (old, now) => now && now.map((v, i) => { if (v === null || !before) return v; const j = at.get(String(model.labels[i])), from = old && j !== undefined ? old[j] : null; return has(from) ? between(from, v, me.part) : grows ? v * me.part : v; });
      return { ...model, series: model.series.map((x) => { const old = before && before.series.find((y) => y.name === x.name); return { ...x, at: go(old && old.at, x.values), bonusAt: go(old && old.bonusAt, x.bonus) }; }) };
    }
    let drawn = null, scaleBefore = null;
    function render() {
      if (state !== 'ready' || !PAINT[o.type]) return;
      const w = Math.floor(me.plot.clientWidth); if (!w) return;
      width = w; me.key = null; me.plot.style.setProperty('--ui-ground', ground());
      const s = sheet(me, w); drawn = onTheWay();
      picture = PAINT[o.type](s, me, drawn, me.part < 1 ? scaleBefore : null);
      const had = svg && svg === doc.activeElement;
      if (!svg) {
        svg = draw('svg', { class: 'ui-chart__svg', role: o.type === 'gauge' ? 'meter' : 'img', tabindex: o.keys === false ? null : 0 });
        listen(svg);
      }
      if (svg.parentNode !== me.plot) me.plot.replaceChildren(svg, tip);
      svg.setAttribute('viewBox', `0 0 ${w} ${Math.ceil(picture.height)}`); svg.setAttribute('width', w); svg.setAttribute('height', Math.ceil(picture.height));
      glow = draw('g', { class: 'ui-chart__over' });
      svg.replaceChildren(s.defs, ...picture.nodes.flat().filter(Boolean), glow);
      svg.setAttribute('aria-label', summary());
      if (o.type === 'gauge') Object.entries({ 'aria-valuemin': o.min ?? 0, 'aria-valuemax': o.max ?? 100, 'aria-valuenow': model.series[0].values[0] ?? 0, 'aria-valuetext': picture.spots[0].rows.map((r) => `${r.value} ${r.name}`.trim()).join() }).forEach(([k, v]) => svg.setAttribute(k, v));
      else if (o.keys !== false) svg.setAttribute('aria-description', t('chartKeys', outer));
      if (active >= picture.spots.length) active = -1;
      if (active >= 0 && (had || tip.matches(':popover-open'))) show(active);
    }
    // From the last drawing to the new numbers, or there at once where motion is not wanted.
    function glide() {
      global.cancelAnimationFrame(frame);
      if (!drawn || state !== 'ready' || calm() || doc.hidden || !PAINT[o.type] || !me.plot.clientWidth) { me.part = 1; before = null; render(); finish(); return; }
      before = { ...drawn }; scaleBefore = me.scale;
      const begin = global.performance.now(), step = (now) => {
        const x = Math.min(1, Math.max(0, now - begin) / 420); me.part = 1 - (1 - x) ** 3;
        if (x === 1) before = null;
        render(); if (x < 1) frame = global.requestAnimationFrame(step);
      };
      me.part = 0; render(); finish(); frame = global.requestAnimationFrame(step);
    }
    const finish = () => { if (state !== 'ready') return; if (HTML[o.type]) HTML[o.type](me, model); if (PAINT[o.type]) drawLegend(); if (tableOn) drawTable(); };

    // Other things in the place of the drawing: waiting, nothing there, did not work.
    let problem = null;
    function say(now, error) {
      state = now; problem = error; outer.dataset.state = now; outer.setAttribute('aria-busy', String(now === 'loading'));
      const big = PAINT[o.type] && !plain;
      if (now === 'ready' || (now === 'loading' && model && svg)) return;       // while it loads again the old drawing stays, dimmed
      hide(); svg = null; drawn = null; legend.hidden = true;
      const box = now === 'loading' ? node('div', { class: 'ui-chart__wait', role: 'status', 'aria-label': t('chartLoading', outer) }, [55, 80, 40, 95, 65, 75, 50].map((h) => node('i', { class: 'ui-skeleton', style: { height: (big ? h : 100) + '%' } })))
        : now === 'empty' ? (big ? UI.empty({ icon: 'chart-column', text: o.empty || t('chartEmpty', outer) }) : node('span', { class: 'ui-chart__none', text: o.empty || t('chartEmpty', outer) }))
          : UI.fault({ text: o.failed || t('chartFailed', outer), details: error && (error.message || error), retry: typeof source === 'function' ? () => load() : null });
      if (big) box.style.minHeight = (o.height || 200) + 'px';
      me.plot.replaceChildren(box);
    }
    function take(data) {
      model = read(typeof data === 'number' || typeof data === 'string' ? [number(data)] : data, o);
      const none = !model || !model.labels.length || !model.series.some((x) => x.values.some(has));
      say(none && o.type !== 'stat' ? 'empty' : 'ready');
      if (none && o.type === 'stat') model = read([null], o);
      if (state === 'ready') { dress(); glide(); } else me.table = false;
    }
    // Data can be there, be promised, or be fetched by a function, which Try again calls once more.
    function load() {
      const turn = ++asked; let got = source;
      if (typeof source === 'function') { try { got = source(); } catch (e) { got = Promise.reject(e); } }
      if (!got || !got.then) { take(got); return Promise.resolve(); }
      say('loading');
      return got.then((data) => { if (turn === asked) take(data); }, (e) => { if (turn === asked) { say('failed', e); me.table = false; } });
    }

    /* -- pointer, touch and keys -- */
    function show(i, speak) {
      const p = picture && picture.spots[i]; if (!p) { hide(); return; }
      active = i; glow.replaceChildren(...p.glow());
      tip.replaceChildren(p.title && node('div', { class: 'ui-chart__when', text: p.title }), ...p.rows.map((r) => node('div', { class: 'ui-chart__row' + (r.total ? ' ui-chart__row--total' : '') }, node('i', { class: `ui-chart__key${r.hashed ? ' ui-chart__key--hash' : r.line ? ' ui-chart__key--line' : ''}`, style: r.color ? { '--ui-c': r.color } : { visibility: 'hidden' } }), node('b', {}, r.pieces ? r.pieces.flatMap((p, j) => [j ? ' · ' : '', node('span', { style: p.ink ? { '--ui-c': p.ink } : null, text: p.said })]) : r.value), node('span', { text: r.name }))));
      if (!tip.isConnected) return;
      if (openTip && openTip !== hide) openTip();
      openTip = hide;
      if (!tip.matches(':popover-open')) { tip.showPopover(); doc.addEventListener('scroll', moved, true); doc.addEventListener('pointerdown', away, true); }
      const box = svg.getBoundingClientRect(), own = tip.getBoundingClientRect(), k = box.width / width, x = box.left + p.x * k, y = box.top + p.y * k, wide = doc.documentElement.clientWidth;
      tip.style.left = Math.max(8, Math.min(wide - own.width - 8, x - own.width / 2)) + 'px';
      tip.style.top = (y - own.height - 12 >= 8 ? y - own.height - 12 : Math.min(global.innerHeight - own.height - 8, y + 16)) + 'px';
      if (speak) UI.announce([p.title, ...p.rows.map((r) => `${r.name} ${r.value}`.trim())].filter(Boolean).join(', '), svg);
    }
    function hide() {
      if (glow) glow.replaceChildren();
      if (tip.isConnected && tip.matches(':popover-open')) tip.hidePopover();
      doc.removeEventListener('scroll', moved, true); doc.removeEventListener('pointerdown', away, true);
    }
    // By keyboard the tooltip goes along with the chart as the page scrolls to it; under a pointer it goes away.
    const moved = () => { if (svg && svg === doc.activeElement && svg.matches(':focus-visible')) show(active); else hide(); };
    const away = (e) => { if (!svg || !svg.contains(e.target)) hide(); };
    const placeAt = (e) => { const r = svg.getBoundingClientRect(), k = width / (r.width || width); return picture.find((e.clientX - r.left) * k, (e.clientY - r.top) * k); };
    function pick(i) {
      const p = picture.spots[i]; if (!p) return;
      const detail = { index: p.index, label: p.date || model.labels[p.index] || p.title, title: p.title, rows: p.rows };
      if (o.onPick) o.onPick(detail);
      outer.dispatchEvent(new CustomEvent('ui-chart-pick', { bubbles: true, detail }));
    }
    function listen(el) {
      const point = (e) => { const i = placeAt(e); if (i !== active || !tip.matches(':popover-open')) show(i); };
      el.addEventListener('pointermove', point); el.addEventListener('pointerdown', point);
      el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { hide(); if (doc.activeElement !== el) active = -1; } });
      el.addEventListener('click', (e) => { const i = placeAt(e); if (i >= 0) pick(i); });
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) show(active >= 0 ? active : picture.spots.length - 1, true); });
      el.addEventListener('blur', hide);
      el.addEventListener('keydown', (e) => {
        const last = picture.spots.length - 1, at = active < 0 ? last : active, back = global.getComputedStyle(el.parentNode).direction === 'rtl' ? -1 : 1;
        const by = { ...(picture.move || { ArrowRight: 1, ArrowLeft: -1, ArrowDown: picture.upright ? 1 : -1, ArrowUp: picture.upright ? -1 : 1 }) };
        if (picture.upright) { by.ArrowRight = by.ArrowLeft = undefined; } else { by.ArrowRight *= back; by.ArrowLeft *= back; }
        if (e.key === 'Escape' && tip.matches(':popover-open')) { hide(); e.stopPropagation(); return; }
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (active >= 0) pick(active); return; }
        const to = e.key === 'Home' ? 0 : e.key === 'End' ? last : by[e.key] ? at + by[e.key] : null;
        if (to === null || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault(); if (to >= 0 && to <= last) show(to, true);
      });
    }

    /* -- out of the page -- */
    // The drawing as a file of its own: title and legend on it, every colour written out.
    me.svg = () => {
      const own = svg || me.plot.querySelector('svg'); if (!own) return null;
      const copy = own.cloneNode(true), from = [own, ...own.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
      const KEEP = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'font-size', 'font-weight', 'font-family', 'paint-order'];
      from.forEach((n, i) => {
        const look = global.getComputedStyle(n);
        KEEP.forEach((k) => { const v = look.getPropertyValue(k); if (v && !(n.localName === 'svg' && /^(fill|stroke)/.test(k))) to[i].setAttribute(k, /^(fill|stroke)$/.test(k) && v !== 'none' && !v.startsWith('url') ? css(bytes(v)) : v.replace(/"/g, "'")); });
        ['class', 'style', 'tabindex', 'role', 'aria-label', 'aria-description'].forEach((k) => to[i].removeAttribute(k));
      });
      copy.lastChild.remove();       // what is marked right now
      const look = global.getComputedStyle(me.plot), s = sheet(me, width, me.id + '-file'), all = [], strong = css(bytes(look.getPropertyValue('--text-primary'))), ink = css(bytes(look.color)), family = look.fontFamily.replace(/"/g, "'"), size = parseFloat(look.fontSize), pad = 16;
      const write = (x, y, text, more) => { const n = s.text(x, y, text); n.removeAttribute('class'); Object.entries({ fill: ink, 'font-family': family, 'font-size': size, ...more }).forEach(([k, v]) => n.setAttribute(k, v)); return n; };
      let y = 0, x = 0;
      if (o.title) all.push(write(0, y += 16, o.title, { fill: strong, 'font-size': size + 3, 'font-weight': 600 }));
      if (o.note) all.push(write(0, y += 18, o.note));
      const entries = legend.hidden ? [] : [...legend.querySelectorAll('li')].filter((l) => !l.querySelector('[aria-pressed="false"]') && !l.matches('.ui-chart__heat'));
      if (entries.length) y += 20;
      entries.forEach((l) => {
        const text = [...l.querySelectorAll('span')].map((n) => n.textContent).join(' '), w = s.size(text) + 34, key = global.getComputedStyle(l.querySelector('.ui-chart__key'));
        if (x + w > width && x) { x = 0; y += 18; }
        const color = css(bytes(key.getPropertyValue('--ui-c') ? key.color : look.color)), hashed = l.querySelector('.ui-chart__key--hash');
        all.push(draw('rect', { x: s.rtl ? width - x - 10 : x, y: y - 9, width: 10, height: 10, rx: 2, fill: hashed ? s.hash(color) : color, stroke: hashed && color, opacity: key.opacity }), write(x + 16, y, text)); x += w;
      });
      s.defs.querySelectorAll('rect').forEach((n) => { n.setAttribute('fill', n.style.getPropertyValue('--ui-c')); n.removeAttribute('style'); n.removeAttribute('class'); });
      if (y) y += 12;
      const H = Math.ceil(picture ? picture.height : own.clientHeight), W = width + 2 * pad, full = y + H + 2 * pad;
      const file = draw('svg', { xmlns: 'http://www.w3.org/2000/svg', width: W, height: full, viewBox: `0 0 ${W} ${full}` }, draw('title', {}, own.getAttribute('aria-label') || ''), draw('rect', { width: W, height: full, fill: css(bytes(ground())) }), s.defs, draw('g', { transform: `translate(${pad} ${pad})` }, all), draw('g', { transform: `translate(${pad} ${pad + y})` }, [...copy.childNodes]));
      return new global.XMLSerializer().serializeToString(file);
    };
    me.csv = () => { const cell = (v) => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v); return grid((v) => (has(v) ? v : ''), (i) => { const d = model.times && model.times[i]; return d && model.labels[i] instanceof Date ? d.toISOString() : String(model.labels[i]); }).map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n'; };
    me.png = (scale = 2) => new Promise((resolve, reject) => {
      const image = new global.Image(), text = me.svg();
      image.onload = () => { const c = doc.createElement('canvas'); c.width = image.width * scale; c.height = image.height * scale; const x = c.getContext('2d'); x.scale(scale, scale); x.drawImage(image, 0, 0); c.toBlob(resolve, 'image/png'); };
      image.onerror = () => reject(new Error('The picture could not be drawn.'));
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
    });
    me.download = async (kind) => {
      const blob = kind === 'png' ? await me.png() : new global.Blob([kind === 'svg' ? me.svg() : '\ufeff' + me.csv()], { type: kind === 'svg' ? 'image/svg+xml' : 'text/csv;charset=utf-8' });
      const a = doc.createElement('a'), url = global.URL.createObjectURL(blob);
      a.href = url; a.download = `${(o.file || o.title || o.label || 'chart').replace(/[\\/:*?"<>|\s]+/g, '-')}.${kind}`; a.click();
      global.setTimeout(() => global.URL.revokeObjectURL(url), 1e4);
    };

    /* -- from outside -- */
    Object.defineProperties(me, {
      data: { get: () => source, set: (v) => { me.update(v); } },
      state: { get: () => state },
      hidden: { get: () => [...me.off], set: (names) => { me.off = new Set(names); if (state === 'ready') glide(); } },
      table: { get: () => tableOn, set: (on) => { tableOn = !!on && state === 'ready'; hide(); me.plot.hidden = tableOn; sheetBox.hidden = !tableOn; swap.setAttribute('aria-pressed', String(tableOn)); if (tableOn) drawTable(); else render(); dress(); } },
    });
    me.update = (data, more) => { if (more) Object.assign(o, more); if (data !== undefined) source = data; else if (table) source = fromTable(table); else if (!options || options.data === undefined) { Object.assign(o, fromMarkup(host)); if (o.data !== undefined) source = o.data; } dress(); return load(); };
    me.set = (more) => { Object.assign(o, more); if ('data' in more) source = more.data; else if ('value' in more && o.type !== 'stat') source = more.value; if (more.hidden) me.off = new Set(more.hidden); dress(); return load(); };
    me.redraw = () => { dress(); if (state === 'ready') { me.part = 1; before = null; global.cancelAnimationFrame(frame); render(); finish(); } else if (state) say(state, problem); };
    me.destroy = () => { hide(); global.cancelAnimationFrame(frame); watch.disconnect(); charts.delete(host); charts.delete(outer); if (table) { outer.remove(); table.hidden = false; } else { outer.replaceChildren(); outer.classList.remove('ui-chart'); ['data-type', 'data-state', 'role', 'aria-label', 'aria-busy'].forEach((k) => outer.removeAttribute(k)); } };

    const watch = new global.ResizeObserver(() => { if (Math.floor(me.plot.clientWidth) !== width) me.redraw(); });
    charts.set(host, me); charts.set(outer, me);
    outer.classList.add('ui-chart'); sheetBox.hidden = true; swap.setAttribute('aria-pressed', 'false');
    outer.replaceChildren(head, node('div', { class: 'ui-chart__body' }, me.plot, sheetBox, legend));
    dress(); watch.observe(me.plot); load();
    return me;
  }

  /* ---- A number, a bar that fills ------------------------------------------------------------------ */

  const HTML = {
    // A figure with its change and its course: { label, value, delta, good: 'up' | 'down' | 'none', note, data }.
    stat(me, M) {
      const o = me.options, up = typeof o.delta === 'number' ? Math.sign(o.delta) : /^\s*[-−]/.test(o.delta || '') ? -1 : o.delta ? 1 : 0;
      const change = has(o.delta) && o.delta !== '' && node('span', { class: 'ui-stat__delta', 'data-way': !up || o.good === 'none' ? null : (up > 0) === (o.good !== 'down') ? 'good' : 'bad' },
        up ? UI.icon(up > 0 ? 'arrow-up' : 'arrow-down') : null, typeof o.delta === 'number' ? UI.formatNumber(o.delta, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero', ...o.deltaFormat }) : o.delta);
      const course = M.labels.length > 1 && (me.course = me.course || node('div', { class: 'ui-stat__course' }));
      me.plot.replaceChildren(node('div', { class: 'ui-stat' }, o.label && node('span', { class: 'ui-stat__label', text: o.label }),
        node('span', { class: 'ui-stat__line' }, node('span', { class: 'ui-stat__value', text: typeof o.value === 'string' && number(o.value) === null ? o.value : me.format(number(o.value)) }), change), o.note && node('span', { class: 'ui-stat__note', text: o.note }), course));
      if (course) chart(course, { type: 'spark', spark: o.spark || 'area', label: o.label, data: M, format: o.format, labelFormat: o.labelFormat, zero: o.zero, height: o.height || 36, keys: o.keys });
    },
    // One value on its way to a limit: { label, value, max, levels, target, text }.
    meter(me, M) {
      const o = me.options, value = M.series[0].values[0], lo = +(o.min ?? 0), hi = +(o.max ?? 100), part = (v) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100)) + '%', level = levelOf(o, value);
      const text = o.text || (has(o.max) ? `${me.format(value)} / ${me.format(hi)}` : o.format ? me.format(value) : UI.formatNumber(value / 100, { style: 'percent' })), said = level && level.label ? `${text} · ${level.label}` : text;
      let fill = me.plot.querySelector('.ui-meter__fill');
      if (!fill) { me.plot.replaceChildren(node('div', { class: 'ui-meter', role: 'meter' }, node('span', { class: 'ui-meter__label' }), node('span', { class: 'ui-meter__value' }), node('span', { class: 'ui-meter__track' }, node('span', { class: 'ui-meter__fill' })))); fill = me.plot.querySelector('.ui-meter__fill'); }
      const box = me.plot.firstChild, track = fill.parentNode;
      box.children[0].textContent = o.label || ''; box.children[1].textContent = said;
      Object.entries({ 'aria-label': o.label || o.title || '', 'aria-valuemin': lo, 'aria-valuemax': hi, 'aria-valuenow': value, 'aria-valuetext': said }).forEach(([k, v]) => box.setAttribute(k, v));
      fill.style.inlineSize = part(value); fill.style.setProperty('--ui-c', level ? paint(level.color) : M.series[0].color);
      track.replaceChildren(fill, ...(has(o.target) ? [node('span', { class: 'ui-meter__target', style: { insetInlineStart: part(o.target) } })] : []));
    },
  };

  /* ---- In the page's own HTML ------------------------------------------------------------------------- */

  // data-ui-chart="bar" data-values="3, 5, , 8" data-labels="…", and every option by its name: data-title, data-stacked, data-max="100", data-levels='[…]'.
  function fromMarkup(el) {
    const o = {}, list = (text) => (/^\s*[[{]/.test(text) ? JSON.parse(text) : text.split(',').map((v) => v.trim()));
    Object.entries(el.dataset).forEach(([k, v]) => {
      if (k === 'uiChart') { if (v) o.type = v; } else if (k === 'values') o.data = list(v); else if (k === 'labels' || k === 'names' || k === 'hidden') o[k] = list(v);
      else if (k !== 'type' && k !== 'state') { let value = v; if (v === '') value = true; else if (/^(true|false|null|-?[\d.]+|[[{].*)$/s.test(v) && !/^(title|label|note|text|unit)$/.test(k)) { try { value = JSON.parse(v); } catch (e) { value = v; } } o[k] = value; }
    });
    return o;
  }

  UI.chart = chart;
  UI.chart.sums = { read, ticks, moments, runs };
  UI.wire('[data-ui-chart]', (el) => { if (!charts.has(el)) chart(el); });
  const again = () => doc.querySelectorAll('.ui-chart').forEach((n) => { const c = charts.get(n); if (c) c.redraw(); });
  doc.addEventListener('ui-strings', again);
  // Another theme can bring other letters and sizes, another language other words and another direction.
  new global.MutationObserver(() => global.requestAnimationFrame(again)).observe(doc.documentElement, { attributes: true, attributeFilter: ['lang', 'dir', 'data-palette', 'data-density', 'data-text-size', 'data-spacing', 'data-font', 'data-contrast', 'class'] });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(again);
  UI.part('charts', /*@version*/'2.6.3', true);
})(window);
