  /* ---- Reading what was typed; '' is not understood --------------------------------- */

  function readDay(text, L) {
    const s = fold(latin(text)).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (m) return isDay(+m[1], +m[2], +m[3]);
    if (/^[+-]\d{1,5}$/.test(s)) return plus(today(), Number(s));
    for (let n = -2; n <= 2; n++) if (fold(L.near.format(n, 'day')) === s) return plus(today(), n);
    const nums = (s.match(/\d+/g) || []).map(Number), raw = s.match(/\d+/g) || [];
    const wd = L.days.findIndex((x, i) => [x, L.dayShort[i]].some((y) => fold(y).replace(/\.$/, '') === s));
    if (wd >= 0) return plus(today(), whole(wd + 1 - weekday(today()), 7));                                                      // that weekday, from today on
    // A month by its name, the longest that fits; a name with a digit in it (12月) is read as a number.
    const named = L.months.concat(L.short).map((x, i) => [fold(x).replace(/\.$/, ''), i % 12 + 1]).filter((x) => !/\d/.test(x[0]) && s.includes(x[0])).sort((a, b) => b[0].length - a[0].length)[0];
    let order = L.order.filter((x) => !(named && x === 'month'));
    if (raw.length === 1 && !named) {
      const one = raw[0];
      if (one.length === 8 || one.length === 6) { let at = 0; raw.length = 0; order.forEach((x) => { const w = x === 'year' ? one.length - 4 : 2; raw.push(one.slice(at, at + w)); at += w; }); nums.splice(0, 1, ...raw.map(Number)); }
      else if (one.length <= 2) return isDay(+today().slice(0, 4), +today().slice(5, 7), nums[0]);
      else return '';
    }
    if (!nums.length) return '';
    if (nums.length < order.length) order = order.filter((x) => x !== 'year');
    if (nums.length !== order.length) return '';
    // Four digits are the year, wherever they stand.
    const long = raw.findIndex((x) => x.length === 4);
    if (long >= 0 && order[long] !== 'year' && order.includes('year')) { order = order.filter((x) => x !== 'year'); order.splice(long, 0, 'year'); }
    const got = { year: +today().slice(0, 4), month: named ? named[1] : 0 };
    order.forEach((x, i) => { got[x] = nums[i]; });
    if (got.year < 100) { got.year += 2000; if (got.year > +today().slice(0, 4) + 50) got.year -= 100; }
    return isDay(got.year, got.month, got.day);
  }

  // The time in a text and what is left of the text. `alone`: nothing but a time is there, so "9" and "1430" are one too.
  function readTime(text, L, alone = true) {
    let s = fold(latin(text)).trim(), half = '';
    const bare = (x) => fold(x).replace(/[\s.]/g, ''), marks = [[bare(L.am), 'am'], [bare(L.pm), 'pm'], ['am', 'am'], ['pm', 'pm']];
    // "p. m.", "PM", "午後": before the time or after it.
    s = s.replace(/([^\d:,/-]+)/g, (word) => { const hit = marks.find((x) => bare(word) === x[0]); if (!hit) return word; half = hit[1]; return ' '; });
    if (alone && !half) { const m = /\d\s*([ap])$/.exec(s); if (m) { half = m[1] + 'm'; s = s.slice(0, -1); } }
    const m = (alone ? /^\D*(\d{1,2})\s*(?:[:.h時点]\s*(\d{1,2})?(?:\s*[:.m分]\s*(\d{1,2}))?)?\D*$/ : half ? /(\d{1,2})(?::(\d{2})(?::(\d{2}))?)?\s*$/ : /(\d{1,2})[:h時](\d{2})(?::(\d{2}))?/).exec(s)
      || (alone && /^\s*(\d{1,2})(\d{2})(\d{2})?\s*$/.exec(s));
    if (!m) return { time: '', rest: text };
    let h = Number(m[1]);
    if (half === 'pm' && h < 12) h += 12;
    if (half === 'am' && h === 12) h = 0;
    if (h === 24) h = 0;
    const min = Number(m[2] || 0), sec = Number(m[3] || 0), good = h < 24 && min < 60 && sec < 60;
    return { time: good ? two(h) + ':' + two(min) + (sec ? ':' + two(sec) : '') : '', rest: s.replace(m[0], ' ').replace(/[\s,]+$/, '').trim() };
  }

  const read = {
    date: readDay,
    time: (text, L) => readTime(text, L).time,
    moment(text, L) {
      const got = readTime(text, L, false), day = got.time && !got.rest ? today() : readDay(got.rest, L);
      return day ? day + 'T' + (got.time || '00:00') : '';
    },
    month(text, L) {
      const s = fold(latin(text)).trim(), nums = s.match(/\d+/g) || [];
      const at = L.months.concat(L.short).map((x, i) => [fold(x).replace(/\.$/, ''), i % 12 + 1]).filter((x) => !/\d/.test(x[0]) && s.includes(x[0])).sort((a, b) => b[0].length - a[0].length)[0];
      const year = nums.find((x) => x.length === 4) || today().slice(0, 4), month = at ? at[1] : Number(nums.find((x) => x.length < 3));
      return month >= 1 && month <= 12 ? year + '-' + two(month) : '';
    },
    week(text) {
      const nums = latin(text).match(/\d+/g) || [], year = nums.find((x) => x.length === 4) || weekOf(today()).slice(0, 4), n = Number(nums.find((x) => x.length < 3));
      const week = year + '-W' + two(n || 0);
      return n >= 1 && weekOf(dayOfWeek(week)) === week ? week : '';
    }
  };
  const write = {
    date: (v, L) => L.day(v), time: (v, L) => L.time(v),
    moment: (v, L) => L.day(v.slice(0, 10)) + ' ' + L.time(v.slice(11)),
    month: (v, L) => L.month(v + '-01'),
    week: (v, L, at) => t('dateWeek', at, { n: L.n(Number(v.slice(6))), year: L.n(Number(v.slice(0, 4))) })
  };
  const KINDS = { date: 'date', time: 'time', 'datetime-local': 'moment', month: 'month', week: 'week' };

  /* ---- Ready-made spans: 'today', 'day+1', 'week', 'month-1', 'year', 'last7', 'next30' ---- */

  function span(name, L) {
    const now = today(), m = /^(day|week|month|year)([+-]\d+)?$/.exec(name === 'today' ? 'day' : name), near = /^(last|next)(\d+)$/.exec(name);
    if (near) { const n = Number(near[2]); return { label: t(near[1] === 'last' ? 'dateLast' : 'dateNext', null, { n: L.n(n) }), value: near[1] === 'last' ? [plus(now, 1 - n), now] : [now, plus(now, n - 1)] }; }
    if (!m) return null;
    const n = Number(m[2] || 0), label = capital(L.near.format(n, m[1]));
    if (m[1] === 'day') return { label, value: [plus(now, n), plus(now, n)] };
    if (m[1] === 'week') { const from = weekStart(plus(now, 7 * n), L.first); return { label, value: [from, plus(from, 6)] }; }
    if (m[1] === 'month') { const from = plusMonths(now.slice(0, 7) + '-01', n); return { label, value: [from, lastOf(from)] }; }
    const year = two(Number(now.slice(0, 4)) + n, 4);
    return { label, value: [year + '-01-01', year + '-12-31'] };
  }
  const spans = (list, L) => list.map((x) => (typeof x === 'string' ? span(x, L) : { label: x.label, value: [].concat(typeof x.value === 'function' ? x.value() : x.value) })).filter(Boolean);

  /* ---- Drawings ------------------------------------------------------------------------ */

  const SVG = 'http://www.w3.org/2000/svg';
  function sheetIcon() {
    const svg = doc.createElementNS(SVG, 'svg'), path = doc.createElementNS(SVG, 'path');
    Object.entries({ class: 'ui-icon', viewBox: '0 0 24 24', width: 20, height: 20, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }).forEach(([k, v]) => svg.setAttribute(k, v));
    path.setAttribute('d', 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2');
    svg.append(path);
    return svg;
  }
  const button = (word, run, look = '') => node('button', { class: 'ui-btn ui-btn--sm' + look, type: 'button', on: { click: run } }, word);
  const isRtl = (el) => global.getComputedStyle(el).direction === 'rtl';

