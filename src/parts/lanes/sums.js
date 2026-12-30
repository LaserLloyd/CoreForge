  const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

  // The lanes with one card somewhere else; the very same list when that is where it is. Lanes that did not change stay the same objects.
  function placed(all, id, to, index) {
    const from = all.find((l) => l.cards.some((c) => c.id === id)), card = from.cards.find((c) => c.id === id), was = from.cards.indexOf(card);
    const rest = all.find((l) => l.id === to).cards.filter((c) => c !== card), n = index === undefined ? rest.length : Math.max(0, Math.min(index, rest.length));
    if (from.id === to && was === n) return all;
    return all.map((l) => {
      if (l.id === to) return Object.assign({}, l, { cards: rest.slice(0, n).concat(card, rest.slice(n)) });
      return l === from ? Object.assign({}, l, { cards: l.cards.filter((c) => c !== card) }) : l;
    });
  }

  const initials = (name) => String(name || '').trim().split(/\s+/).map((w) => [...w][0] || '').slice(0, 2).join('').toUpperCase();
  const tone = (n) => (n ? { '--ui-lanes-tone': `var(--cat-${Number(n)})` } : {});
