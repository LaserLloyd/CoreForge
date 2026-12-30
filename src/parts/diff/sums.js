  /* ---- Which lines are the same ----
     Lines that stand once in each text hold the two together (patience); between them the shortest way from one to the
     other is looked for (Myers). Where that would be longer than MOST steps the stretch counts as written anew. */
  const MOST = 1200;

  // The shortest way through a[a0..a1) and b[b0..b1): calls hit(i, j) for what stays. false: it is longer than `most`.
  function walk(a, a0, a1, b, b0, b1, most, hit) {
    const n = a1 - a0, m = b1 - b0, max = Math.min(n + m, most), off = max + 1, v = new Int32Array(2 * max + 3), trace = [];
    for (let d = 0; d <= max; d++) {
      trace.push(v.slice(off - d - 1, off + d + 2));
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1, y = x - k;
        while (x < n && y < m && a[a0 + x] === b[b0 + y]) { x++; y++; }
        v[off + k] = x;
        if (x < n || y < m) continue;
        for (let e = d; e >= 0; e--) {
          const was = trace[e], g = (q) => was[q + e + 1], kk = x - y, from = kk === -e || (kk !== e && g(kk - 1) < g(kk + 1)) ? kk + 1 : kk - 1, px = e ? g(from) : 0, py = e ? px - from : 0;
          while (x > px && y > py) { x--; y--; hit(a0 + x, b0 + y); }
          x = px; y = py;
        }
        return true;
      }
    }
    return false;
  }

  // For each line of a: the line of b it is, or -1.
  function lines(aText, bText) {
    const ids = new Map(), num = (list) => Int32Array.from(list, (s) => { let i = ids.get(s); if (i === undefined) { i = ids.size; ids.set(s, i); } return i; });
    const a = num(aText), b = num(bText), to = new Int32Array(a.length).fill(-1), work = [[0, a.length, 0, b.length]];
    const inA = new Int32Array(ids.size), inB = new Int32Array(ids.size), whereB = new Int32Array(ids.size);
    while (work.length) {
      let [a0, a1, b0, b1] = work.pop();
      while (a0 < a1 && b0 < b1 && a[a0] === b[b0]) to[a0++] = b0++;
      while (a0 < a1 && b0 < b1 && a[a1 - 1] === b[b1 - 1]) to[--a1] = --b1;
      if (a0 === a1 || b0 === b1) continue;
      for (let i = a0; i < a1; i++) { inA[a[i]] = 0; inB[a[i]] = 0; }
      for (let j = b0; j < b1; j++) { inA[b[j]] = 0; inB[b[j]] = 0; }
      for (let i = a0; i < a1; i++) inA[a[i]]++;
      for (let j = b0; j < b1; j++) { inB[b[j]]++; whereB[b[j]] = j; }
      // The longest run of such lines that keeps its order in both.
      const ends = [], back = new Map();
      for (let i = a0; i < a1; i++) {
        if (inA[a[i]] !== 1 || inB[a[i]] !== 1) continue;
        const j = whereB[a[i]]; let lo = 0, hi = ends.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (ends[mid][1] < j) lo = mid + 1; else hi = mid; }
        const p = [i, j]; back.set(p, lo ? ends[lo - 1] : null); ends[lo] = p;
      }
      if (!ends.length) { walk(a, a0, a1, b, b0, b1, MOST, (i, j) => { to[i] = j; }); continue; }
      let ea = a1, eb = b1;
      for (let p = ends[ends.length - 1]; p; p = back.get(p)) { to[p[0]] = p[1]; work.push([p[0] + 1, ea, p[1] + 1, eb]); ea = p[0]; eb = p[1]; }
      work.push([a0, ea, b0, eb]);
    }
    return to;
  }

  /* ---- Which words ----
     Words, blanks and signs; of scripts written without blanks, each letter. */
  const WORDS = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]|\p{N}+(?:[.,]\p{N}+)*(?![\p{L}_])|[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu;
  const cut = (s) => s.match(WORDS) || [];
  // [[from, to], ...] in each of the two lines; null when they have too little in common for marks to help.
  function wordsOf(one, two) {
    if (one.length + two.length > 6000) return null;
    const a = cut(one), b = cut(two), ka = new Uint8Array(a.length), kb = new Uint8Array(b.length); let same = 0;
    if (!walk(a, 0, a.length, b, 0, b.length, 400, (i, j) => { ka[i] = 1; kb[j] = 1; if (a[i].trim()) same += a[i].length; })) return null;
    if (same < .3 * Math.max(one.replace(/\s/g, '').length, two.replace(/\s/g, '').length)) return null;
    const spans = (list, kept) => {
      const out = []; let p = 0;
      list.forEach((w, i) => {
        const end = p + w.length, last = out[out.length - 1];
        // A blank between two changed words is changed with them.
        if (!kept[i] || (!w.trim() && i > 0 && !kept[i - 1] && i + 1 < list.length && !kept[i + 1])) { if (last && last[1] === p) last[1] = end; else out.push([p, end]); }
        p = end;
      });
      return out;
    };
    return [spans(a, ka), spans(b, kb)];
  }

  // In a changed stretch: which old line became which new one. [[i or -1, j or -1], ...] in the order to show them side by side.
  function pairs(a, b) {
    const n = a.length, m = b.length, out = [];
    if (n * m > 1600 || (n === 1 && m === 1)) { for (let i = 0; i < Math.max(n, m); i++) out.push([i < n ? i : -1, i < m ? i : -1]); return out; }
    const bag = (s) => cut(s).filter((w) => w.trim()), A = a.map(bag), B = b.map(bag);
    const like = (x, y) => { if (!x.length || !y.length) return x.length === y.length ? .5 : 0; const left = new Map(); x.forEach((w) => left.set(w, (left.get(w) || 0) + 1)); let k = 0; y.forEach((w) => { const c = left.get(w); if (c) { k++; left.set(w, c - 1); } }); return 2 * k / (x.length + y.length); };
    const w = m + 1, best = new Float64Array((n + 1) * w), sim = new Float64Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) { const s = like(A[i], B[j]); sim[i * w + j] = s; best[i * w + j] = Math.max(best[(i + 1) * w + j], best[i * w + j + 1], s > .35 ? s + best[(i + 1) * w + j + 1] : 0); }
    for (let i = 0, j = 0; i < n || j < m;) {
      if (i < n && j < m && sim[i * w + j] > .35 && best[i * w + j] === sim[i * w + j] + best[(i + 1) * w + j + 1]) { out.push([i++, j++]); continue; }
      if (i < n && (j >= m || best[(i + 1) * w + j] >= best[i * w + j + 1])) out.push([i++, -1]); else out.push([-1, j++]);
    }
    return out;
  }

  const split = (s) => { const l = String(s === undefined || s === null ? '' : s).split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  /* One file: the lines A and B, and blocks { same, a, b, n } or { a, na, b, nb }, one after the other. `end`: a last line without its line break. */
  function compare(before, after, o = {}) {
    const A = split(before), B = split(after), to = lines(A, B), blocks = []; let i = 0, j = 0, added = 0, removed = 0;
    while (i < A.length || j < B.length) {
      const a = i, b = j;
      if (i < A.length && to[i] === j) { while (i < A.length && to[i] === j) { i++; j++; } blocks.push({ same: true, a, b, n: i - a }); continue; }
      while (i < A.length && to[i] < 0) i++;
      const stop = i < A.length ? to[i] : B.length; j = stop;
      blocks.push({ a, na: i - a, b, nb: j - b }); added += j - b; removed += i - a;
    }
    const open = (s) => !!s && !String(s).endsWith('\n');
    return { from: o.from || o.title || '', to: o.to || o.title || '', A, B, numA: null, numB: null, blocks, added, removed, whole: true, end: [open(before), open(after)] };
  }
