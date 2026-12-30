  /* ---- Days as text ------------------------------------------------------------
     A day is '2026-12-30', a time '14:30': the way the browser's fields write them. They compare as they
     read, and no time zone can move them. Weekdays are 1 (Monday) to 7. */

  const two = (n, width = 2) => String(n).padStart(width, '0');
  const whole = (n, by) => ((n % by) + by) % by;
  const utc = (day) => { const [y, m, d] = day.split('-').map(Number), x = new Date(0); x.setUTCFullYear(y, m - 1, d || 1); return x; };
  const iso = (x) => two(x.getUTCFullYear(), 4) + '-' + two(x.getUTCMonth() + 1) + '-' + two(x.getUTCDate());
  const plus = (day, n) => { const x = utc(day); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  const lastOf = (day) => { const x = utc(day.slice(0, 7) + '-01'); x.setUTCMonth(x.getUTCMonth() + 1, 0); return iso(x); };
  // The 31st and a month on is the last of that month.
  const plusMonths = (day, n) => { const x = utc(day.slice(0, 7) + '-01'); x.setUTCMonth(x.getUTCMonth() + n); const first = iso(x), last = lastOf(first), same = first.slice(0, 8) + day.slice(8, 10); return same > last ? last : same; };
  const today = () => { const n = new Date(); return two(n.getFullYear(), 4) + '-' + two(n.getMonth() + 1) + '-' + two(n.getDate()); };
  const weekday = (day) => utc(day).getUTCDay() || 7;
  const weekStart = (day, first) => plus(day, -whole(weekday(day) - first, 7));
  const weekOf = (day) => { const thursday = plus(day, 4 - weekday(day)), year = thursday.slice(0, 4); return year + '-W' + two(Math.floor((utc(thursday) - utc(year + '-01-01')) / 6048e5) + 1); };
  const dayOfWeek = (week) => { const [y, n] = week.split('-W'); return plus(weekStart(y + '-01-04', 1), (n - 1) * 7); };
  const isDay = (y, m, d) => { const day = two(y, 4) + '-' + two(m) + '-' + two(d); return y > 0 && m >= 1 && m <= 12 && d >= 1 && day <= lastOf(day.slice(0, 7) + '-01') ? day : ''; };
  const minutes = (time) => { const [h, m] = time.split(':').map(Number); return h * 60 + (m || 0); };
  const clockText = (n) => two(Math.floor(n / 60)) + ':' + two(n % 60);

  /* ---- How a place writes them --------------------------------------------------- */

  const SUNDAY = 'AG AS AU BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'.split(' ');
  const SATURDAY = 'AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' ');
  const known = new Map();
  const fold = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const capital = (s) => s.slice(0, 1).toLocaleUpperCase() + s.slice(1);
  // Digits of any script as 0 to 9; the ten of a script stand in a row.
  const latin = (s) => String(s).normalize('NFKC').replace(/[\u200e\u200f\u061c]/g, '').replace(/\p{Nd}/gu, (c) => { let at = c.codePointAt(0), n = 0; while (n < 9 && /\p{Nd}/u.test(String.fromCodePoint(at - 1))) { at--; n++; } return n; });

  // The page says the language; which country's way of writing it, where the page does not say, the browser knows.
  function placeOf(given) {
    const page = given || UI.locale();
    if (/-[a-z]{2}$|-\d{3}$/i.test(page)) return page;
    return (global.navigator.languages || []).find((l) => l.toLowerCase().startsWith(page.toLowerCase() + '-')) || page;
  }
  function local(given) {
    const place = placeOf(given);
    if (known.has(place)) return known.get(place);
    const format = (o) => new Intl.DateTimeFormat(place, Object.assign({ calendar: 'gregory', timeZone: 'UTC' }, o));
    const day = format({ year: 'numeric', month: '2-digit', day: '2-digit' }), hour12 = !!format({ hour: 'numeric' }).resolvedOptions().hour12;
    const time = { hour: hour12 ? 'numeric' : '2-digit', minute: '2-digit', hour12 }, short = format(time), long = format(Object.assign({ second: '2-digit' }, time));
    const month = format({ month: 'long', year: 'numeric' }), full = format({ dateStyle: 'full' }), number = new Intl.NumberFormat(place, { useGrouping: false });
    const names = (style) => Array.from({ length: 12 }, (_, i) => format({ month: style }).format(utc('2026-' + two(i + 1) + '-01')));
    const days = (style) => Array.from({ length: 7 }, (_, i) => format({ weekday: style }).format(utc('2026-06-0' + (i + 1))));          // 1 June 2026 is a Monday
    const parts = day.formatToParts(utc('2026-12-30')), words = new Intl.DisplayNames(place, { type: 'dateTimeField' });
    let week = null, region = '';
    try { const l = new Intl.Locale(place); week = l.getWeekInfo ? l.getWeekInfo() : l.weekInfo; region = l.maximize().region; } catch (e) { /* the lists below */ }
    const at = (h, m = 0, s = 0) => new Date(Date.UTC(2026, 0, 1, h, m, s));
    const period = (h) => (format({ hour: 'numeric', hour12: true }).formatToParts(at(h)).find((p) => p.type === 'dayPeriod') || { value: h < 12 ? 'AM' : 'PM' }).value;
    const me = {
      place, hour12, months: names('long'), short: names('short'), days: days('long'), dayShort: days('short'), dayTiny: days('narrow'),
      first: week ? week.firstDay : SUNDAY.includes(region) ? 7 : SATURDAY.includes(region) ? 6 : 1,
      weekend: week ? week.weekend : [6, 7],
      order: parts.map((p) => p.type).filter((x) => /^(year|month|day)$/.test(x)),
      hint: parts.map((p) => (p.type === 'literal' ? p.value : words.of(p.type))).join('').trim(),
      noTime: short.formatToParts(at(0)).map((p) => (p.type === 'literal' ? p.value : '--')).join(''),
      near: new Intl.RelativeTimeFormat(place, { numeric: 'auto' }), am: period(9), pm: period(15),
      n: (x) => number.format(x), day: (x) => day.format(utc(x)), full: (x) => full.format(utc(x)), month: (x) => month.format(utc(x)),
      time: (x) => { const [h, m, s] = x.split(':').map(Number); return (s ? long : short).format(at(h, m, s || 0)); },
      // The half of the day by itself, to be left out where there is no room.
      timeParts: (x) => { const [h, m] = x.split(':').map(Number); return node('span', {}, short.formatToParts(at(h, m)).map((p) => (p.type === 'dayPeriod' ? node('span', { class: 'ui-week__half', text: p.value }) : p.value))); },
      hour: (h) => format({ hour: 'numeric', hour12 }).format(at(h))
    };
    known.set(place, me);
    return me;
  }

