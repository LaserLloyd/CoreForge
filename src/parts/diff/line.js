  /* ---- One line as an element: coloured as code, its changed words marked ---- */
  const KNOWN = { py: 'python', js: 'javascript', mjs: 'javascript', ts: 'typescript', sh: 'bash', yml: 'yaml', md: 'markdown', htm: 'xml', html: 'xml', svg: 'xml', rs: 'rust', rb: 'ruby', kt: 'kotlin', cs: 'csharp', h: 'c', hpp: 'cpp', cc: 'cpp', toml: 'ini', ps1: 'powershell' };
  function languageOf(o, f) {
    const lib = global.hljs; if (!lib || o.highlight === false) return '';
    const end = (/\.([\w+#]+)$/.exec(f.to || f.from || '') || [])[1], lang = o.language || (end && (KNOWN[end.toLowerCase()] || end.toLowerCase())) || '';
    return lang && lib.getLanguage(lang) ? lang : '';
  }
  // Only the text and the classes of the colours are taken over from what the library gives.
  function coloured(text, lang) {
    const out = doc.createDocumentFragment();
    if (!lang || text.length > 2000) { out.append(text); return out; }
    let html; try { html = global.hljs.highlight(text, { language: lang, ignoreIllegals: true }).value; } catch (e) { out.append(text); return out; }
    const from = new global.DOMParser().parseFromString('<pre>\n' + html + '</pre>', 'text/html').querySelector('pre');
    (function take(a, b) { a.childNodes.forEach((n) => { if (n.nodeType === 3) b.append(n.data); else if (n.nodeType === 1) { const s = node('span', { class: [...n.classList].filter((c) => /^(?:hljs-[\w-]+|\w+_)$/.test(c)).join(' ') }); b.append(s); take(n, s); } }); })(from, out);
    return out.textContent === text ? out : (() => { const f = doc.createDocumentFragment(); f.append(text); return f; })();
  }
  // Puts <del> or <ins> around [from, to] of the text in `el`, across the colours.
  function mark(el, spans, tag) {
    const texts = [], walk = doc.createTreeWalker(el, 4); while (walk.nextNode()) texts.push(walk.currentNode);
    let p = 0;
    texts.forEach((n) => {
      const start = p, end = p + n.length; p = end;
      spans.filter(([a, b]) => a < end && b > start).reverse().forEach(([a, b]) => {
        const s = Math.max(a, start) - start, e = Math.min(b, end) - start; let m = n; if (e < m.length) m.splitText(e); if (s > 0) m = m.splitText(s);
        const w = node(tag, { class: 'ui-diff__word' }); m.replaceWith(w); w.append(m);
      });
    });
  }
