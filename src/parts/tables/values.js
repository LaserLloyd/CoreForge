  /* ---- What a value is, and how it reads ------------------------------------------ */

  // The day of a date, here: '2026-12-30' stays what it is, a moment becomes the day it falls on.
  function dayOf(v) {
    if (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) return v;
    const d = new Date(v), two = (n) => String(n).padStart(2, '0');
    return Number.isNaN(d.getTime()) ? '' : d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }
  // As UI.formatNumber and formatDate, with the formatter kept: a search reads every cell of every row.
  const makers = new Map();
  function format(Kind, v, options) {
    const key = UI.locale() + Kind.name + JSON.stringify(options || null);
    if (!makers.has(key)) { try { makers.set(key, new Kind(UI.locale(), options)); } catch (e) { makers.set(key, { format: String }); } }
    try { return makers.get(key).format(v); } catch (e) { return String(v); }
  }
  const choicesOf = (col) => (col.choices || []).map((c) => (typeof c === 'object' ? c : { value: c, label: String(c) }));
  function words(col, v) {
    if (nothing(v)) return '';
    if (col.type === 'number') return Number.isNaN(Number(v)) ? String(v) : format(Intl.NumberFormat, Number(v), col.format);
    if (col.type === 'date') { const day = typeof v === 'string' && v.length === 10; return format(Intl.DateTimeFormat, new Date(day ? v + 'T12:00' : v), col.format || (day ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' })); }
    if (col.type === 'switch') return t(v && v !== 'false' ? 'tableYes' : 'tableNo');
    if (col.type === 'choice') { const c = choicesOf(col).find((x) => String(x.value) === String(v)); return c ? String(c.label) : String(v); }
    return String(v);
  }
  // A choice stands where the app's list has it: easy, medium, hard. Without a list, by its name.
  const placeOf = (col, v) => { const i = choicesOf(col).findIndex((x) => String(x.value) === String(v)); return i < 0 ? words(col, v) : i; };
  const sorted = (col, v) => (nothing(v) ? null : col.type === 'number' ? Number(v) : col.type === 'date' ? new Date(v).getTime() : col.type === 'switch' ? Number(!!v && v !== 'false') : col.type === 'choice' ? placeOf(col, v) : String(v));

  // filters: { text } | { min, max } | { from, to } | { in: [values] }
  function fits(col, f, v) {
    if (f.in) return f.in.map(String).includes(col.type === 'switch' ? String(!!v && v !== 'false') : nothing(v) ? '' : String(v));
    if (f.text !== undefined) return lower(words(col, v)).includes(lower(f.text).trim());
    if (nothing(v)) return false;
    if (f.from !== undefined || f.to !== undefined) { const day = dayOf(v); return !!day && (!f.from || day >= f.from) && (!f.to || day <= f.to); }
    return (nothing(f.min) || Number(v) >= Number(f.min)) && (nothing(f.max) || Number(v) <= Number(f.max));
  }
  const idle = (f) => !f || (f.in ? !f.in.length : ['text', 'min', 'max', 'from', 'to'].every((k) => nothing(f[k])));
  function told(col, f) {
    if (f.in) return f.in.map((v) => (v === '' ? t('tableBlank') : words(col, col.type === 'switch' ? v === 'true' || v === true : v))).join(', ');
    if (f.text !== undefined) return '“' + f.text + '”';
    const w = (v) => words(col, v);
    const low = f.min === undefined ? f.from : f.min, high = f.max === undefined ? f.to : f.max;
    return nothing(high) ? '≥ ' + w(low) : nothing(low) ? '≤ ' + w(high) : w(low) + ' – ' + w(high);
  }
  const SUMS = {
    sum: (n) => n.reduce((a, b) => a + b, 0), mean: (n) => (n.length ? SUMS.sum(n) / n.length : null), min: (n) => (n.length ? n.reduce((a, b) => Math.min(a, b)) : null),
    max: (n) => (n.length ? n.reduce((a, b) => Math.max(a, b)) : null), count: (n, all) => all.length
  };
  const line = (cells) => cells.map((c) => (/[",\n\r]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c)).join(',');

