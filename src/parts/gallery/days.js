  /* ---- Groups by day or month ---- */
  function dayOf(date, by = 'day') {
    const d = new Date(date);
    if (date === undefined || date === null || date === '' || Number.isNaN(d.getTime())) return '';
    const two = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}` + (by === 'month' ? '' : `-${two(d.getDate())}`);
  }
  /** "Today", "Yesterday", "Sunday, 27 December", with the year when it is another one. */
  function dayName(key, by) {
    if (!key) return '';
    const [y, m, d = 1] = key.split('-').map(Number), date = new Date(y, m - 1, d), now = new Date();
    const year = y === now.getFullYear() && by !== 'month' ? undefined : 'numeric';
    if (by === 'month') return UI.formatDate(date, { month: 'long', year });
    const ago = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - date) / 864e5);
    if (ago === 0 || ago === 1) {
      const word = new Intl.RelativeTimeFormat(UI.locale(), { numeric: 'auto' }).format(-ago, 'day');
      return word.charAt(0).toLocaleUpperCase(UI.locale()) + word.slice(1);
    }
    return UI.formatDate(date, { weekday: 'long', day: 'numeric', month: 'long', year });
  }
