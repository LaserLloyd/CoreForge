  /* ---- The script ---- */

  /* A line begins with who speaks: `Mira: …`, `**Mira:** …`, `Mira (quietly): …`, the forms of role play. One without a name goes on with
     the one before. What stands in *stars* or (brackets) is done, not said. */
  const NAME = /^\s*[*_]{0,3}\[?([\p{L}\p{N}][\p{L}\p{N} .'’-]{0,30}?)\]?[*_]{0,3}\s*(?:\(([^)\n]{1,80})\))?\s*[:：][*_]{0,3}\s*(.*)$/u;
  const DONE = /\*+([^*\n]+)\*+|\(([^()\n]+)\)/g;
  /* parse(script, names): [{ who, text, does: [{ who, what, at }] }]; `at` counts the words before it. With names, only those begin a line; the
     first name speaks where nobody is named. */
  function parse(script, names = null) {
    const known = names && new Map(names.map((n) => [n.toLowerCase(), n])), lines = []; let who = names ? names[0] : '';
    String(script).split(/\r?\n/).forEach((raw) => {
      if (!raw.trim()) return; const m = raw.match(NAME), named = m && (!known || known.has(m[1].toLowerCase())); let rest = raw;
      if (named) { who = known ? known.get(m[1].toLowerCase()) : m[1]; rest = m[3]; }
      const does = [], text = []; let from = 0; const words = (s) => (s.match(/\S+/g) || []).length;
      /* "*Tomas nods*": somebody else does it, when it begins with a name. */
      const act = (what, count) => { const other = known && [...known.keys()].find((n) => what.toLowerCase().startsWith(n + ' ')); does.push({ who: other ? known.get(other) : who, what, at: count }); };
      if (named && m[2]) act(m[2], 0);
      for (const d of rest.matchAll(DONE)) { text.push(rest.slice(from, d.index)); from = d.index + d[0].length; act(d[1] || d[2], words(text.join(' '))); }
      text.push(rest.slice(from)); const say = text.join(' ').replace(/[*_`#]+/g, '').replace(/\s+/g, ' ').trim(), last = lines[lines.length - 1];
      if (!named && last && last.who === who) { does.forEach((x) => { x.at += words(last.text); }); last.text = (last.text + ' ' + say).trim(); last.does.push(...does); } else lines.push({ who, text: say, does });
    });
    return lines;
  }
  /* Everyone who speaks, in order. A word and a colon in the middle of a text ("Note: …") is a name too, unless names are given. */
  const speakers = (script) => [...new Set(parse(script).map((l) => l.who).filter(Boolean))];

  /* What a listener does when the one who speaks shows this. */
  const ANSWERS = { laugh: 'laugh', wink: 'laugh', celebrate: 'celebrate', surprise: 'surprise', sympathy: 'sympathy', greet: 'greet', agree: 'agree' };

  /* planOf(line, sense): the words with their times at a reading pace, and what is done at which word: [{ at, who, react }]. */
  function planOf(line, sense) {
    const pace = UI.stage.sums.pacer({ pace: 2.75, behind: Infinity }), words = pace.add(line.text, 0).concat(pace.end(0)), acts = []; let begun = 0;
    line.does.forEach((d) => { const react = sense(d.what); if (react) acts.push({ at: min(d.at, max(0, words.length - 1)), who: d.who, react }); });
    const told = acts.length;                                                                 // what the script says goes before what the words suggest
    words.forEach((w, i) => { if (!/[.!?…。！？]["'”’)]*$/.test(w.text) && i < words.length - 1) return; const react = sense(words.slice(begun, i + 1).map((x) => x.text).join(' ')); if (react && !told) acts.push({ at: max(begun, i - 1), who: line.who, react }, { at: i, who: null, react: ANSWERS[react] || '' }); begun = i + 1; });
    return { words, acts: acts.filter((a) => a.react), length: words.length ? words[words.length - 1].end : 900 };
  }
