  /* ---- The hours of a week -----------------------------------------------------------------------------
     { mon: [['09:00', '17:00']], … }: ranges of each day in order, '24:00' for its end. Inside they are minutes. A range
     that ends before it begins goes on into the next day. */

  const KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'], DAY = 1440;
  const join = (list) => list.slice().sort((a, b) => a[0] - b[0]).reduce((out, [a, b]) => { const last = out[out.length - 1]; if (last && a <= last[1]) last[1] = Math.max(last[1], b); else if (b > a) out.push([a, b]); return out; }, []);
  const without = (list, [a, b]) => list.flatMap(([x, y]) => [[x, Math.min(y, a)], [Math.max(x, b), y]].filter((r) => r[1] > r[0]));
  function readWeek(value) {
    const days = KEYS.map(() => []);
    KEYS.forEach((k, i) => ((value && value[k]) || []).forEach(([from, to]) => {
      const a = minutes(from), b = minutes(to);
      if (b > a) days[i].push([a, b]); else { days[i].push([a, DAY]); if (b) days[(i + 1) % 7].push([0, b]); }
    }));
    return days.map(join);
  }
  const writeWeek = (days) => Object.fromEntries(KEYS.map((k, i) => [k, days[i].map((r) => r.map(clockText))]));

  // The week in a line: "Mon – Fri 09:00 – 17:00, Sat 10:00 – 14:00". A night stays one range.
  function weekText(value, locale) {
    const L = local(locale), days = readWeek(value), order = Array.from({ length: 7 }, (_, i) => whole(L.first - 1 + i, 7));
    if (days.every((d) => !d.length)) return t('weekNever');
    if (days.every((d) => d.length === 1 && d[0][1] - d[0][0] === DAY)) return t('weekAlways');
    const late = (i) => days[i].length && days[i][days[i].length - 1][1] === DAY && days[i][days[i].length - 1][0] > 0, early = (i) => days[i].length && days[i][0][0] === 0 && days[i][0][1] <= 720;
    const say = order.map((i) => days[i].filter((r) => !(r[0] === 0 && early(i) && late((i + 6) % 7))).map(([a, b]) => (a === 0 && b === DAY ? t('weekAllDay') : L.time(clockText(a)) + ' – ' + L.time(clockText(b === DAY ? (late(i) && early((i + 1) % 7) ? days[(i + 1) % 7][0][1] : 0) : b)))).join(', '));
    const groups = [];
    say.forEach((s, n) => { const last = groups[groups.length - 1]; if (last && last.say === s) last.to = n; else groups.push({ say: s, from: n, to: n }); });
    const name = (n) => L.dayShort[order[n]];
    return groups.filter((g) => g.say).map((g) => (g.from === 0 && g.to === 6 ? t('weekEvery') : name(g.from) + (g.to > g.from ? (g.to === g.from + 1 ? ', ' : ' – ') + name(g.to) : '')) + ' ' + g.say).join('; ');
  }
  function inWeek(value, when = new Date()) { const n = when.getHours() * 60 + when.getMinutes(); return readWeek(value)[(when.getDay() + 6) % 7].some(([a, b]) => n >= a && n < b); }

  /* week(where, { value, step, from, to, quick, readOnly, first, locale, label, onChange }): where is an element to draw in, or an
     <input> that holds the JSON. */
  function week(where, options = {}) {
    if (fields.has(where)) return fields.get(where);
    const input = where.tagName === 'INPUT' ? where : null, d = where.dataset, L = local(options.locale || d.locale);
    const step = Number(options.step || d.step || 30), open0 = minutes(options.from || d.from || '00:00'), close0 = minutes(options.to || d.to || '24:00');
    const fixed = options.readOnly || d.readonly !== undefined, first = options.first || L.first, order = Array.from({ length: 7 }, (_, i) => whole(first - 1 + i, 7));
    const parse = (v) => { try { return JSON.parse(v || '{}'); } catch (e) { global.console.error('UIComponents.week: the value is no JSON', e); return {}; } };
    let days = readWeek(options.value || (input ? parse(input.value) : null)), past = [], ahead = [];
    const root = node('div', { class: 'ui-week', role: 'group', 'aria-label': options.label || d.label || t('weekLabel', where), style: { '--ui-hours': String((close0 - open0) / 60) } });
    const snap = (n) => Math.round(n / step) * step, inside = (n) => Math.max(0, Math.min(DAY, n));
    const range = (r) => L.time(clockText(r[0])) + ' – ' + L.time(clockText(r[1] % DAY));

    /* ---- Drawing ---- */
    const columns = order.map((i) => node('div', { class: 'ui-week__day', 'data-day': i, role: 'group', 'aria-label': L.days[i] }));
    const heads = order.map((i) => (fixed ? node('div', { class: 'ui-week__head', text: L.dayShort[i] })
      : node('button', { class: 'ui-week__head', type: 'button', 'aria-label': t('weekAdd', where, { day: L.days[i] }), title: t('weekAdd', where, { day: L.days[i] }), on: { click: () => addTo(i) } }, node('span', { text: L.dayShort[i] }), UI.icon('plus'))));
    const hours = []; for (let n = Math.ceil(open0 / 60); n * 60 <= close0; n++) hours.push(n);
    const axis = node('div', { class: 'ui-week__axis', 'aria-hidden': 'true' }, hours.map((h) => node('span', { text: L.hour(h % 24), style: { insetBlockStart: (h * 60 - open0) / (close0 - open0) * 100 + '%' } })));
    const grid = node('div', { class: 'ui-week__grid' }, node('div', { class: 'ui-week__corner' }), heads, axis, columns);
    const line = node('p', { class: 'ui-week__text', role: 'status' });
    const pct = (n) => (Math.max(open0, Math.min(close0, n)) - open0) / (close0 - open0) * 100 + '%';
    function block(i, r, ghost) {
      const tall = r[1] - r[0], el = node(fixed ? 'div' : 'button', { class: 'ui-week__block', type: fixed ? null : 'button', 'data-from': r[0], 'data-to': r[1], 'data-ui-ghost': ghost || null, 'data-ui-small': tall < 90 || null, 'aria-label': L.days[i] + ' ' + range(r), title: range(r),
        style: { insetBlockStart: pct(r[0]), blockSize: `calc(${pct(r[1])} - ${pct(r[0])})` } },
      !fixed && node('i', { class: 'ui-week__grip', 'data-edge': 'from' }), node('span', { class: 'ui-week__time' }, L.timeParts(clockText(r[0])), L.timeParts(clockText(r[1] % DAY))), !fixed && node('i', { class: 'ui-week__grip', 'data-edge': 'to' }));
      return el;
    }
    // While something is dragged, `shown` is what it would become, and `held` the piece in the hand.
    function draw(shown = days, held = null) {
      columns.forEach((c) => { const i = Number(c.dataset.day); c.replaceChildren(...shown[i].filter((r) => r[1] > open0 && r[0] < close0).map((r) => block(i, r, !!held && held.some((h) => h.i === i && r[0] <= h.r[0] && r[1] >= h.r[1])))); });
      line.textContent = weekText(writeWeek(shown), options.locale || d.locale);
      if (undo) undo.disabled = !past.length;
    }
    const find = (i, n) => { const c = columns.find((x) => Number(x.dataset.day) === i); return c && [...c.children].find((b) => Number(b.dataset.from) <= n && Number(b.dataset.to) > n); };
    function focusOn(i, n) { const b = find(i, n); if (b) b.focus({ preventScroll: true }); }
    function change(next) {
      const text = JSON.stringify(writeWeek(next));
      if (text === JSON.stringify(writeWeek(days))) { draw(); return; }
      past.push(days); ahead = []; days = next.map(join);
      told();
    }
    function told() {
      draw();
      const value = writeWeek(days);
      if (input) { telling = true; input.value = JSON.stringify(value); ['input', 'change'].forEach((type) => input.dispatchEvent(new Event(type, { bubbles: true }))); telling = false; }
      if (options.onChange) options.onChange(value);
      root.dispatchEvent(new CustomEvent('ui-week', { bubbles: true, detail: { value } }));
    }
    let telling = false;
    const back = (from, to) => { if (!from.length) return; to.push(days); days = from.pop(); told(); };
    // days with one range taken out and others put in
    const swap = (out, put) => days.map((list, i) => join((out && out.i === i ? without(list, out.r) : list.map((r) => r.slice())).concat(put.filter((p) => p.i === i).map((p) => p.r.slice()))));

    // The first free place of a day for one from nine to five, or whatever is free.
    function addTo(i) {
      const free = [[540, 1020]].concat(without([[0, DAY]], [-1, -1])).map((want) => days[i].reduce((list, r) => without(list, r), [want]).sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0]).find(Boolean);
      if (!free) return;
      change(swap(null, [{ i, r: free }])); focusOn(i, free[0]); edit(i, free);
    }

    /* ---- The times of one range, to the minute ---- */
    let box = null;
    function edit(i, r) {
      const at = find(i, r[0]);
      if (!at) return;
      if (box) box.close();
      let now = { i, r: [Number(at.dataset.from), Number(at.dataset.to)] };
      const field = (word, n) => { const native = node('input', { class: 'ui-input', type: 'time', value: clockText(n % DAY) }); return node('label', { class: 'ui-field' }, node('span', { class: 'ui-label', text: t(word, where) }), native); };
      const a = field('dateFrom', now.r[0]), b = field('dateTo', now.r[1]), val = (x) => x.querySelector('input[type="time"]').value;
      const also = (list) => { change(days.map((x, n) => (list.includes(n) ? join(x.concat([now.r.slice()])) : x))); };
      const anchor = columns.find((c) => Number(c.dataset.day) === i);
      const body = node('div', { class: 'ui-week__edit' }, node('strong', { text: L.days[i] }), node('div', { class: 'ui-week__pair' }, a, b),
        node('div', { class: 'ui-week__more' }, button(t('weekAlsoAll', where), () => also([0, 1, 2, 3, 4, 5, 6])), button(t('weekAlsoWork', where), () => also(work))),
        node('div', { class: 'ui-week__more' }, button([UI.icon('trash'), t('weekRemove', where)], () => { box.close(); change(swap(now, [])); }, ' ui-btn--danger'), node('span', { class: 'ui-date__room' }), button(t('selectDone', where), () => box.close(), ' ui-btn--primary')));
      const mark = node('span', { class: 'ui-week__at', style: { insetBlockStart: pct(now.r[0]), blockSize: `calc(${pct(now.r[1])} - ${pct(now.r[0])})` } });
      anchor.append(mark);
      body.addEventListener('change', () => {
        const x = val(a), y = val(b);
        if (!x || !y) return;
        const from = minutes(x), to = minutes(y) || DAY, next = to > from ? [{ i, r: [from, to] }] : [{ i, r: [from, DAY] }, { i: (i + 1) % 7, r: [0, to] }];
        change(swap(now, next)); now = next[0];
        anchor.append(mark);
      });
      box = UI.panel(mark, { content: body, label: L.days[i] + ' ' + range(now.r), title: L.days[i], className: 'ui-week__panel', back: root, onClose: () => { box = null; mark.remove(); focusOn(i, now.r[0]); } });
      date(a.querySelector('input')); date(b.querySelector('input'));
      if (!box.sheet) body.querySelector('.ui-date__text').focus();
    }

    /* ---- Pointer: paint on what is free, move a range, pull its ends. A finger rests a moment first, or it scrolls. ---- */
    let act = null, rest = 0;
    const place = (e) => {
      const boxes = columns.map((c) => c.getBoundingClientRect()), n = boxes.reduce((best, r, k) => (Math.abs(e.clientX - r.left - r.width / 2) < Math.abs(e.clientX - boxes[best].left - boxes[best].width / 2) ? k : best), 0);
      return { n, i: order[n], at: inside(open0 + (e.clientY - boxes[n].top) / boxes[n].height * (close0 - open0)) };
    };
    function begin(e) {
      act.on = true;
      root.setAttribute('data-ui-busy', act.kind);
      try { grid.setPointerCapture(act.id); } catch (err) { /* a made-up event */ }
      if (act.touch && global.navigator.vibrate) global.navigator.vibrate(10);
      move(e);
    }
    function pieces(p) {
      if (act.kind === 'paint') {
        const low = Math.floor(Math.min(act.at, p.at) / step) * step, high = Math.min(DAY, Math.max(low + step, Math.ceil(Math.max(act.at, p.at) / step) * step));
        return order.slice(Math.min(act.n, p.n), Math.max(act.n, p.n) + 1).map((i) => ({ i, r: [low, high] }));
      }
      const by = snap(p.at - act.at), [a, b] = act.r;
      if (act.kind === 'from') return [{ i: act.i, r: [inside(Math.min(a + by, b - step)), b] }];
      if (act.kind === 'to') return [{ i: act.i, r: [a, inside(Math.max(b + by, a + step))] }];
      const go = Math.max(-a, Math.min(DAY - b, by));
      return [{ i: p.i, r: [a + go, b + go] }];
    }
    function move(e) { act.now = pieces(place(e)); draw(swap(act.r ? act : null, act.now), act.now); }
    function finish(keep) {
      if (!act) return;
      const was = act;
      global.clearTimeout(rest); act = null; root.removeAttribute('data-ui-busy');
      if (!was.on) return;
      if (keep) { change(swap(was.r ? was : null, was.now)); focusOn(was.now[0].i, was.now[0].r[0]); } else draw();
    }
    if (!fixed) {
      grid.addEventListener('pointerdown', (e) => {
        const c = e.target.closest('.ui-week__day'), b = e.target.closest('.ui-week__block'), grip = e.target.closest('.ui-week__grip');
        if (!c || act || (e.pointerType === 'mouse' && e.button)) return;
        const p = place(e), touchy = e.pointerType === 'touch';
        act = { id: e.pointerId, x: e.clientX, y: e.clientY, kind: grip ? grip.dataset.edge : b ? 'move' : 'paint', i: Number(c.dataset.day), n: p.n, at: p.at, r: b ? [Number(b.dataset.from), Number(b.dataset.to)] : null, touch: touchy, wait: touchy && !grip };
        if (act.wait) rest = global.setTimeout(() => begin(e), 280);
      });
      grid.addEventListener('pointermove', (e) => {
        if (!act || e.pointerId !== act.id) return;
        if (act.on) { move(e); return; }
        if (Math.hypot(e.clientX - act.x, e.clientY - act.y) < 5) return;
        if (act.wait) finish(false); else begin(e);
      });
      grid.addEventListener('pointerup', (e) => { if (act && e.pointerId === act.id) { const tap = !act.on && act; finish(true); if (tap) tapped(tap); } });
      grid.addEventListener('pointercancel', () => finish(false));
      // Once the finger holds something, the page stays where it is.
      grid.addEventListener('touchmove', (e) => { if (act && act.on) e.preventDefault(); }, { passive: false });
      grid.addEventListener('contextmenu', (e) => { if (act && act.touch) e.preventDefault(); });
    }
    let skip = false;
    function tapped(a) {
      skip = true; global.setTimeout(() => { skip = false; }, 0);
      if (a.r) { edit(a.i, a.r); return; }
      const from = Math.min(DAY - 60, Math.floor(a.at / 60) * 60), r = days[a.i].reduce((list, x) => without(list, x), [[from, from + 60]])[0];
      if (r) { change(swap(null, [{ i: a.i, r }])); focusOn(a.i, r[0]); }
    }
    grid.addEventListener('click', (e) => { const b = e.target.closest('.ui-week__block'); if (b && !fixed && !skip && e.detail === 0) edit(Number(b.parentElement.dataset.day), [Number(b.dataset.from), Number(b.dataset.to)]); });

    /* ---- Keys ---- */
    root.addEventListener('keydown', (e) => {
      if (fixed || (e.target.closest && e.target.closest('input'))) return;
      if (e.key === 'Escape' && act) { e.preventDefault(); e.stopPropagation(); finish(false); return; }
      if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); if (e.key.toLowerCase() === 'y' || e.shiftKey) back(ahead, past); else back(past, ahead); return; }
      const b = e.target.closest('.ui-week__block');
      if (!b || e.ctrlKey || e.metaKey) return;
      const i = Number(b.parentElement.dataset.day), r = [Number(b.dataset.from), Number(b.dataset.to)], n = order.indexOf(i), side = isRtl(root) ? -1 : 1;
      const by = { ArrowDown: step, ArrowUp: -step }[e.key], across = { ArrowRight: side, ArrowLeft: -side }[e.key];
      let next = null;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); change(swap({ i, r }, [])); heads[n].focus(); return; }
      if (by && e.altKey) next = { i, r: [inside(Math.min(r[0] + by, r[1] - step)), r[1]] };
      else if (by && e.shiftKey) next = { i, r: [r[0], inside(Math.max(r[1] + by, r[0] + step))] };
      else if (by) { const go = Math.max(-r[0], Math.min(DAY - r[1], by)); next = { i, r: [r[0] + go, r[1] + go] }; }
      else if (across && order[n + across] !== undefined) next = { i: order[n + across], r };
      if (!next) return;
      e.preventDefault(); e.stopPropagation();
      change(swap({ i, r }, [next])); focusOn(next.i, next.r[0]);
      UI.announce(L.days[next.i] + ' ' + range(next.r), root);
    });

    /* ---- The same hours for many days at once ---- */
    const rest1 = L.weekend.map((x) => x - 1), work = [0, 1, 2, 3, 4, 5, 6].filter((i) => !rest1.includes(i));
    let undo = null, quick = null;
    if (!fixed && options.quick !== false && d.quick !== 'false') {
      const from = node('input', { class: 'ui-input', type: 'time', value: '09:00' }), to = node('input', { class: 'ui-input', type: 'time', value: '17:00' });
      const hidden = (word, x) => node('label', {}, node('span', { class: 'ui-label ui-visually-hidden', text: t(word, where) }), x);
      const put = (list) => () => {
        if (!from.value || !to.value) return;
        const a = minutes(from.value), b = minutes(to.value), next = days.map((x, i) => (list.includes(i) ? [] : x.map((r) => r.slice())));
        list.forEach((i) => { if ((b || DAY) > a) next[i].push([a, b || DAY]); else { next[i].push([a, DAY]); next[(i + 1) % 7].push([0, b]); } });
        change(next.map(join));
      };
      undo = node('button', { class: 'ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon', type: 'button', 'aria-label': t('undo', where), title: t('undo', where), on: { click: () => back(past, ahead) } }, UI.icon('undo-2'));
      quick = node('div', { class: 'ui-week__quick' }, node('span', { class: 'ui-week__span' }, hidden('dateFrom', from), node('span', { 'aria-hidden': 'true', text: '–' }), hidden('dateTo', to)),
        button(t('weekEvery', where), put([0, 1, 2, 3, 4, 5, 6])), button(t('weekWork', where), put(work)), button(t('weekEnd', where), put(rest1)),
        node('span', { class: 'ui-date__room' }), undo, button(t('clear', where), () => change(days.map(() => [])), ' ui-btn--ghost'));
      root.append(quick);
    }
    root.append(grid, line);
    if (input) input.after(root); else where.append(root);
    if (quick) quick.querySelectorAll('input[type="time"]').forEach((x) => date(x));
    draw();
    const deaf = input ? UI.standIn.hear(input, ['value'], () => { if (telling) return; const next = readWeek(parse(input.value)); if (JSON.stringify(next) !== JSON.stringify(days)) { days = next; draw(); } }) : null;

    const me = {
      node: root, get value() { return writeWeek(days); }, set value(v) { days = readWeek(v); past = []; ahead = []; if (input) { telling = true; input.value = JSON.stringify(writeWeek(days)); telling = false; } draw(); },
      get text() { return line.textContent; }, undo: () => back(past, ahead), redo: () => back(ahead, past),
      destroy() { if (box) box.close(); if (deaf) deaf(); doc.removeEventListener('ui-strings', words); root.remove(); fields.delete(where); }
    };
    // Another language is another order of the days and other words everywhere: drawn anew under the same handle.
    const words = () => {
      const value = writeWeek(days);
      me.destroy();
      Object.defineProperties(me, Object.getOwnPropertyDescriptors(week(where, Object.assign({}, options, { value }))));
      fields.set(where, me);
    };
    doc.addEventListener('ui-strings', words);
    fields.set(where, me);
    return me;
  }
  week.text = weekText;
  week.now = inWeek;
  week.sums = { read: readWeek, write: writeWeek };

