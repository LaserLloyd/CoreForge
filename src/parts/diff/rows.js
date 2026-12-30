    /* ---- From blocks to rows ----
       A row: { k: 'same' | 'del' | 'add' | 'both' | 'gap' | 'head' | 'end', a, b, p }. a and b are places in the lines of the file; p the partner whose words it is compared with. */
    function rowsOf(f) {
      const out = [], last = f.blocks.length - 1, ctx = o.context;
      f.changes = [];
      f.blocks.forEach((b, i) => {
        if (b.head !== undefined) { out.push({ k: 'head', block: b }); return; }
        if (b.same) {
          const put = (from, to) => { for (let q = from; q < to; q++) out.push({ k: 'same', a: b.a + q, b: b.b + q }); };
          if (!f.whole) { put(0, b.n); return; }
          // Folded in the middle: `first` and `rest` lines show at its two ends.
          if (b.first === undefined) { b.first = i === 0 ? 0 : ctx; b.rest = i === last ? 0 : ctx; }
          if (b.first + b.rest + 2 >= b.n) { put(0, b.n); return; }
          put(0, b.first); if (b.first + b.rest < b.n) out.push({ k: 'gap', block: b, n: b.n - b.first - b.rest }); put(b.n - b.rest, b.n);
          return;
        }
        f.changes.push(out.length);
        if (!b.pairs) b.pairs = pairs(f.A.slice(b.a, b.a + b.na), f.B.slice(b.b, b.b + b.nb));
        if (side()) b.pairs.forEach(([x, y]) => out.push({ k: 'both', a: x < 0 ? -1 : b.a + x, b: y < 0 ? -1 : b.b + y, paired: x >= 0 && y >= 0 }));
        else {
          b.pairs.forEach(([x, y]) => { if (x >= 0) out.push({ k: 'del', a: b.a + x, p: y < 0 ? -1 : b.b + y }); });
          b.pairs.forEach(([x, y]) => { if (y >= 0) out.push({ k: 'add', b: b.b + y, p: x < 0 ? -1 : b.a + x }); });
        }
      });
      if (f.end[0] !== f.end[1] && (f.added || f.removed)) out.push({ k: 'end', side: f.end[0] ? 0 : 1 });
      return out;
    }

    const wordCache = new Map();
    function marksOf(f, a, b) {
      if (!o.words || a < 0 || b < 0) return null;
      const key = f.A[a] + '\n' + f.B[b]; if (!wordCache.has(key)) { if (wordCache.size > 2000) wordCache.clear(); wordCache.set(key, wordsOf(f.A[a], f.B[b])); }
      return wordCache.get(key);
    }
