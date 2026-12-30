  /* ---- A patch ----
     As git, diff -u or a model writes them: several files, with or without line numbers behind the @@. */
  function parse(text) {
    const src = String(text).split('\n'), files = []; let f = null, hunk = null, i = 0;
    if (src[src.length - 1] === '') src.pop();
    const file = (more) => { f = Object.assign({ from: '', to: '', A: [], B: [], numA: [], numB: [], blocks: [], added: 0, removed: 0, whole: false, end: [false, false], notes: [] }, more); files.push(f); hunk = null; };
    const name = (s) => { const n = s.replace(/\t.*$/, '').trim().replace(/^"(.*)"$/, '$1'); return n === '/dev/null' ? '' : n.replace(/^[ab]\//, ''); };
    const same = () => { const b = f.blocks[f.blocks.length - 1]; if (b && b.same) return b; const n = { same: true, a: f.A.length, b: f.B.length, n: 0 }; f.blocks.push(n); return n; };
    const change = () => { const b = f.blocks[f.blocks.length - 1]; if (b && !b.same && b.head === undefined) return b; const n = { a: f.A.length, na: 0, b: f.B.length, nb: 0 }; f.blocks.push(n); return n; };
    const headed = (n) => /^--- /.test(src[n] || '') && /^\+\+\+ /.test(src[n + 1] || '');
    for (; i < src.length; i++) {
      const l = src[i], m = /^@@+(?: -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@+)?(.*)$/.exec(l);
      const inside = hunk && (hunk.counted ? hunk.a > 0 || hunk.b > 0 : true);
      // Inside a stretch that says how long it is, a line like "--- x" is a line that was taken out.
      if (!inside || !hunk.counted) {
        const g = /^diff --git (?:"?a\/)?(.*?)"? "?(?:b\/)?(.*?)"?$/.exec(l);
        if (g) { file({ from: g[1], to: g[2] }); continue; }
        if (headed(i)) { const from = name(l.slice(4)), to = name(src[++i].slice(4)); if (!f || f.blocks.length || f.named) file(); Object.assign(f, { from, to, named: true }); if (!from) f.notes.push('new'); if (!to) f.notes.push('gone'); f.notes = [...new Set(f.notes)]; continue; }
        if (m) {
          if (!f) file();
          const counted = m[1] !== undefined;
          hunk = { counted, a: counted ? Number(m[2] === undefined ? 1 : m[2]) : 0, b: counted ? Number(m[4] === undefined ? 1 : m[4]) : 0, na: counted ? Number(m[1]) : NaN, nb: counted ? Number(m[3]) : NaN };
          f.blocks.push({ head: m[5].replace(/@@+$/, '').trim(), na: hunk.na, nb: hunk.nb }); continue;
        }
        if (f && !hunk) {
          const r = /^(?:rename|copy) (from|to) (.*)$/.exec(l); if (r) f[r[1]] = r[2]; else if (/^new file/.test(l)) f.notes.push('new'); else if (/^deleted file/.test(l)) f.notes.push('gone'); else if (/^(?:Binary files|GIT binary patch)/.test(l)) f.notes.push('binary');
          continue;
        }
        if (!hunk && /^[-+ ]/.test(l) && !f) { file(); hunk = { counted: false, na: NaN, nb: NaN }; }          // only the changed lines, nothing around them
        if (!hunk) continue;
      }
      const c = l[0], rest = l.slice(1);
      if (c === '\\') { const b = f.blocks[f.blocks.length - 1]; if (b && b.same) f.end = [true, true]; else if (b) f.end[b.nb ? 1 : 0] = true; continue; }
      if (c === '-') { const b = change(); b.na++; f.A.push(rest); f.numA.push(hunk.na++); hunk.a--; f.removed++; } else if (c === '+') { const b = change(); b.nb++; f.B.push(rest); f.numB.push(hunk.nb++); hunk.b--; f.added++; } else { const b = same(); b.n++; const s = c === ' ' ? rest : l; f.A.push(s); f.B.push(s); f.numA.push(hunk.na++); f.numB.push(hunk.nb++); hunk.a--; hunk.b--; }
    }
    return files;
  }

  /* The other way: a patch from what is shown, three lines around each change. */
  function patchOf(files, o = {}) {
    if (o.patch !== undefined) return String(o.patch);
    return files.filter((f) => f.added || f.removed).map((f) => {
      const out = ['--- a/' + (f.from || 'text'), '+++ b/' + (f.to || 'text')], CTX = 3; let group = null;
      const put = (g) => { const na = g.l.filter((x) => x[0] !== '+').length, nb = g.l.filter((x) => x[0] !== '-').length; out.push(`@@ -${na ? g.a + 1 : g.a},${na} +${nb ? g.b + 1 : g.b},${nb} @@`, ...g.l.flatMap((x) => (x.end ? [x.s, '\\ No newline at end of file'] : [x.s || x]))); };
      const line = (sign, s, last) => (last ? { 0: sign, s: sign + s, end: true } : sign + s), la = (i) => f.end[0] && i === f.A.length - 1, lb = (j) => f.end[1] && j === f.B.length - 1;
      f.blocks.forEach((b, k) => {
        if (b.same) {
          const more = k < f.blocks.length - 1, take = (from, to) => { for (let q = from; q < to; q++) { const s = f.A[b.a + q], x = la(b.a + q), y = lb(b.b + q); if (x === y) group.l.push(line(' ', s, x)); else group.l.push(line('-', s, x), line('+', s, y)); } };
          if (group && more && b.n <= 2 * CTX) { take(0, b.n); return; }
          if (group) { take(0, Math.min(CTX, b.n)); put(group); group = null; }
          if (more) { const s = Math.max(0, b.n - CTX); group = { a: b.a + s, b: b.b + s, l: [] }; take(s, b.n); }
          return;
        }
        if (!group) group = { a: b.a, b: b.b, l: [] };
        for (let q = 0; q < b.na; q++) group.l.push(line('-', f.A[b.a + q], la(b.a + q)));
        for (let q = 0; q < b.nb; q++) group.l.push(line('+', f.B[b.b + q], lb(b.b + q)));
      });
      if (group) put(group);
      return out.join('\n') + '\n';
    }).join('');
  }
