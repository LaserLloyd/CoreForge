  /* Is a word with a sign before the cursor, as in "/su" or "@ma"? { sign, query, from } or null. A sign counts at the start of the
     text (`first`), or anywhere but behind a Latin letter or a digit, so that an address like a@b.c opens nothing. */
  function typed(text, signs) {
    let best = null;
    signs.forEach(({ sign, first }) => {
      const from = text.lastIndexOf(sign);
      if (from < 0 || (best && from < best.from)) return;
      const query = text.slice(from + sign.length), before = text.slice(0, from);
      if (/\s/.test(query) || query.length > 60 || (first ? before.trim() !== '' : /[A-Za-z0-9._%+/-]$/.test(before))) return;
      best = { sign, query, from };
    });
    return best;
  }
  // The words of a Markdown quote, without its marks.
  const unmark = (s) => s.split('\n').map((l) => l.replace(/^\s*> ?/, '')).join('\n').trim();
