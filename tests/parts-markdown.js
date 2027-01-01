/* Checks of the parts thinking and markdown, on the texts of tests/markdown-corpus.js. tests/runtime.html runs them. */
window.partsMarkdown = async function (env) {
  'use strict';
  const { check, tick, load } = env, corpus = window.markdownCorpus;
  const library = (d, src) => new Promise((ok, no) => { const s = d.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); d.head.append(s); });
  const open = async (body, more = []) => {
    const w = await load(body, { parts: [] }), d = w.document;
    for (const f of ['../vendor/marked/marked.umd.js', '../vendor/dompurify/purify.min.js', '../vendor/highlight/highlight.min.js', ...['thinking', ...more, 'markdown'].map((n) => `../ui-theme/parts/ui-${n}.js`)]) await library(d, f);
    for (const n of ['thinking', ...more, 'markdown']) { const l = d.createElement('link'); l.rel = 'stylesheet'; l.href = `../ui-theme/parts/ui-${n}.css`; await new Promise((ok) => { l.onload = ok; l.onerror = ok; d.head.append(l); }); }
    return w;
  };
  let w = await open('<div id="a"></div><div id="b"></div>'), d = w.document, UI = w.UIComponents;
  const $ = (id) => d.getElementById(id), fresh = () => { const el = d.createElement('div'); d.body.append(el); return el; };
  const errors = []; w.console.error = (...a) => errors.push(a.map((x) => (x && x.message) || String(x)).join(' ')); w.console.warn = () => {};
  const plain = (x) => JSON.parse(JSON.stringify(x));

  /* ---- Reasoning ---- */
  corpus.reasoning.forEach(([name, text, want]) => check('thinking: ' + name, plain(UI.splitThinking(text).map((p) => [p.kind, p.text].concat(p.kind === 'tool' ? [p.name] : []))), want));
  corpus.half.forEach(([text, want]) => check('thinking: half a reply, ' + text, plain(UI.splitThinking(text, { open: true }).map((p) => [p.kind, p.text])), want));
  const told = [];
  check('thinking: marks of your own, and one that cannot be read', [plain(UI.splitThinking('<<plan>>a<</plan>>b[[END]]', { markers: [{ kind: 'thinking', open: '<<plan>>', close: '<</plan>>' }, { kind: 'drop', open: '[[END]]' }, { kind: 'drop', open: '(', pattern: true }], onProblem: (p) => told.push(p.marker.open) }).map((p) => p.text)), told], [['a', 'b'], ['(']]);

  /* ---- Every text through every mode: whole and in random pieces it is the same; nothing in it can run; its words are all there. ---- */
  const modes = { standard: 'standard', roleplay: 'roleplay', custom: { extends: 'roleplay', rules: [{ name: 'plan', open: '{{', close: '}}', style: 'accent', hide: true }, { name: 'warn', pattern: '\\bnever\\b', flags: 'i', color: '--danger-text' }] } };
  const bare = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.ui-think__head, .ui-md-more').forEach((n) => n.remove()); c.querySelectorAll('[data-md-fold]').forEach((n) => n.removeAttribute('data-md-fold')); c.normalize(); return c; }, same = (a, b) => bare(a).isEqualNode(bare(b));
  const unsafe = (el) => [...el.querySelectorAll('*')].flatMap((e) => (/^(?:script|iframe|style|form|object|base|meta|link|embed|foreignobject)$/i.test(e.localName) ? [e.localName] : [...e.attributes].filter((a) => /^on/i.test(a.name) || a.name === 'srcdoc' || (/^(?:href|src|action|formaction|xlink:href)$/i.test(a.name) && /^[\s\u0000-\u001f]*(?:javascript|vbscript|data:text)/i.test(a.value))).map((a) => a.name + '=' + a.value.slice(0, 40))));
  let seed = 4711; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wrong = { stream: [], unsafe: [], errors: [], slow: [], lost: [] }, times = [];
  // Words that are marks or form in these texts, not something to read.
  const form = new Set(('NOTE WARNING img src onerror alert onclick details ontoggle open summary data text html xlink href javascript title hidden center kbd sup amp copy x41 notathing 106').split(' '));
  w.alert = () => wrong.unsafe.push('alert ran');
  for (const [name, text] of [...Object.entries(corpus.texts), ...corpus.reasoning.map(([n, s]) => ['reasoning: ' + n, s])]) {
    for (const [mode, rules] of Object.entries(modes)) {
      if (text.length > 3000 && mode === 'custom') continue;                    // the long ones cost seconds, and custom adds nothing there
      errors.length = 0; window.markdownAt = mode + ', ' + name; const a = fresh(), b = fresh(), at = mode + ', ' + name;
      let t0 = performance.now(); const A = UI.markdown(a, { mode: rules, images: true, album: 'x' }); A.set(text); const whole = performance.now() - t0; times.push([Math.round(whole), at]); if (whole > 1500) wrong.slow.push(at + ' ' + Math.round(whole) + ' ms'); if (text.length > 3000) await tick(0);
      const B = UI.markdown(b, { mode: rules, images: true, album: 'x' }), step = Math.max(1, Math.ceil(text.length / (text.length > 3000 ? 2 : 20)));
      for (let i = 0; i < text.length;) { i += Math.max(1, Math.floor(chance() * step * 2)); B.set(text.slice(0, i), true); if (text.length > 3000) await tick(0); }
      B.set(text);
      if (!same(a, b)) wrong.stream.push(at);
      unsafe(a).concat(unsafe(b)).forEach((u) => wrong.unsafe.push(at + ': ' + u));
      if (errors.length) wrong.errors.push(at + ': ' + errors[0].slice(0, 200));
      if (!name.startsWith('reasoning')) { const have = a.textContent + [...a.querySelectorAll('*')].flatMap((e) => [...e.attributes].map((x) => x.value)).join(' '), lost = [...new Set(text.match(/[\p{L}\p{N}]{3,}/gu) || [])].filter((x) => !form.has(x) && !have.includes(x)); if (lost.length) wrong.lost.push(at + ': ' + lost.slice(0, 5).join(', ')); }
      a.remove(); b.remove(); await tick(0);
    }
  }
  await tick(50);
  check('markdown: a reply in pieces ends as the whole one', wrong.stream, []);
  check('markdown: nothing in a text can run', wrong.unsafe, []);
  check('markdown: no text makes it fail', wrong.errors, []);
  check('markdown: no word is lost', wrong.lost, []);
  check('markdown: each text is drawn within 1.5 s', wrong.slow, []);
  window.markdownTimes = times.sort((x, y) => y[0] - x[0]).slice(0, 12);

  /* ---- Steady while it grows ---- */
  const el = fresh(), m = UI.markdown(el, { images: false });
  m.set('First **words** here.\n\nSecond one', true);
  const first = el.querySelector('p'), last = el.querySelectorAll('p')[1], node = last.firstChild, sel = w.getSelection(); sel.setBaseAndExtent(node, 0, node, 6);
  m.push(' goes on'); m.push(' and on.\n\n```js\nlet a = 1;'); await tick(80);
  check('markdown: what stood stays the same, and stays selected', [el.querySelector('p') === first, el.querySelectorAll('p')[1] === last, sel.toString(), last.textContent], [true, true, 'Second', 'Second one goes on and on.']);
  const code = el.querySelector('.ui-codeblock'); el.querySelector('[data-md-do="wrap"]').click(); m.push('\nlet b = 2;\n```\n\n| n | size |\n|---|---|\n| a | 20 MB |\n| b | 3 MB |\n| c | |\n| d | 1,000 MB |\n'); m.done(); await tick(20);
  check('markdown: a code block stays and keeps what the reader did', [el.querySelector('.ui-codeblock') === code, code.hasAttribute('data-md-wrap'), !!code.querySelector('.hljs-keyword'), code.querySelector('code').textContent], [true, true, true, 'let a = 1;\nlet b = 2;']);
  const col = () => [...el.querySelectorAll('tbody tr')].map((r) => r.cells[0].textContent).join(''), sort = el.querySelectorAll('.ui-table__sort')[1], got = [col()]; for (let i = 0; i < 3; i++) { sort.click(); got.push(col()); }
  check('markdown: a table sorts by number, back, and as it was; empty last', got, ['abcd', 'badc', 'dabc', 'abcd']);
  m.set('```js\n' + 'x();\n'.repeat(60) + '```'); const more = el.querySelector('.ui-md-more'), high = el.querySelector('pre').clientHeight; more.click();
  check('markdown: long code is folded and opens', [more.getAttribute('aria-expanded'), el.querySelector('pre').clientHeight > high * 1.3], ['true', true]);
  m.set('```js\n' + 'x();\n'.repeat(60), true); const seen = [!!el.querySelector('.ui-md-more'), !!el.querySelector('.hljs-title')]; m.push('```'); m.done();
  check('markdown: code that is being written is coloured and in full sight, also when it is done', [seen, el.querySelector('.ui-codeblock').dataset.mdFold], [[false, true], 'open']);
  m.set('A[^1].\n\n[^1]: note'); el.querySelector('sup button').click();
  check('markdown: a footnote is reached and left', [d.activeElement.localName, (el.querySelector('.ui-md-feet button').click(), d.activeElement.parentElement.localName)], ['li', 'sup']);
  m.set('one two One'); check('markdown: finding words leaves the text alone', [m.find('one'), el.querySelectorAll('p *').length, m.find('')], [w.Highlight ? 2 : 0, 0, 0]);
  sel.selectAllChildren(el.querySelector('p')); check('markdown: quoting', m.quote(), '> one two One');
  m.set('# T\n\n- a\n- b\n\n**x** `y`'); check('markdown: as plain words', m.plain(), 'T\n\n- a\n- b\nx y');
  const asked = []; m.options({ images: (u) => { asked.push(u); return false; }, link: (u) => (u.startsWith('/files/') ? 'https://app.example' + u : undefined), embeds: [{ pattern: /\[\[doc:(\w+)\]\]/, render: (x) => { const b = d.createElement('b'); b.textContent = 'doc ' + x[1]; return b; } }], maths: (tex) => '<i onclick="x()">' + tex + '</i>' });
  m.set('![p](https://a.example/p.png) [f](/files/1) [[doc:abc]] $x^2$');
  check('markdown: pictures, links, things and formulas of the app', [asked, !!el.querySelector('img'), el.querySelectorAll('a')[1].href, el.querySelector('[data-md-made]').textContent, el.querySelector('.ui-md-maths').innerHTML], [['https://a.example/p.png'], false, 'https://app.example/files/1', 'doc abc', '<i>x^2</i>']);

  m.options({ embeds: [{ pattern: /@file/, render: () => { const a = d.createElement('a'); a.textContent = 'file'; a.dataset.path = '/x'; return a; } }], fences: { list: (s) => { const t = d.createElement('table'); t.innerHTML = '<tbody><tr><td><input type="checkbox"></td></tr></tbody>'; t.title = s; return t; } } }); m.set('@file\n\n```list\na\n```\n\n```\n▀▄█▀▄█▀▄█\n```\n\n|a|b|\n|-|-:|\n|1|2|');
  check('markdown: what the app made is left alone, drawings keep their lines, a side is no style', [el.querySelector('a[data-path]').textContent, el.querySelector('table[title="a"] input').className, el.querySelector('.ui-codeblock').hasAttribute('data-md-wrap'), w.getComputedStyle(el.querySelector('.ui-table td:last-child')).textAlign, el.querySelectorAll('[style]').length], ['file', '', false, 'end', 0]);

  /* ---- Role play and rules of your own ---- */
  const cls = (text, mode = 'roleplay', o = {}) => { const box = fresh(), t = UI.markdown(box, Object.assign({ mode }, o)); t.set(text); const r = [...box.querySelectorAll('[class*="ui-md-"]')].map((n) => n.className.match(/ui-md-(\w+)/)[1] + ':' + n.textContent.trim()); box.remove(); return r; };
  check('role play: speech, action, stress', cls('*She waves.* "It is *so* good," she said.'), ['action:She waves.', 'speech:“It is', 'speech:so', 'speech:good,”']);
  check('role play: loose stars', [cls('* waves *'), cls('*waves'), cls('waves.* "Hi"'), cls('**waves*')], [['action:waves'], ['action:waves'], ['action:waves.', 'speech:“Hi”'], ['action:waves']]);
  check('role play: one word within a sentence is stress', cls('He was *really* tired.'), []);
  check('role play: a quote cut short', cls('"I never'), ['speech:“I never']);
  check('role play: aside over paragraphs', [cls('((a\n\nb)) c'), cls('((a\n\nb')], [['ooc:a', 'ooc:b'], ['ooc:a']]);
  check('role play: names, thoughts, whisper, shout, system, scene', cls('Mira: "GET DOWN NOW!"\n\n_I should go._ ~softly now~\n\n[Scene: dawn]\n\n◇ ◇ ◇'), ['name:Mira:', 'speech:“GET DOWN NOW!”', 'shout:GET DOWN NOW!', 'thought:I should go.', 'whisper:softly now', 'system:[Scene: dawn]', 'scene:◇ ◇ ◇']);
  check('role play: quotes in quotes, heights, one that is never closed, two lines', [cls('“He said "never" and left,” she said.'), cls('"He is 6\'2" tall," she said.'), cls('“Hello, she said. “Are you there?” He nodded.'), cls('"First,\nsecond," he read')], [['speech:“He said "never" and left,”'], ['speech:“He is 6\'2" tall,”'], ['speech:“Hello, she said.', 'speech:“Are you there?”'], ['speech:“First,', 'speech:second,”']]);
  check('role play: no speaker, no action', [cls('Suddenly: a crash.'), cls('Rated 5* by all.'), cls('She was f***ing late.')], [[], [], []]);
  const looks = (text) => { const box = fresh(); UI.markdown(box, { mode: 'roleplay' }).set(text); const got = [...box.querySelectorAll('p')].map((p) => p.dataset.mdWhole || ''); const label = box.querySelector('[data-md-label]'); box.remove(); return got.concat(label ? label.dataset.mdLabel : []); };
  check('role play: a whole paragraph of one kind, and the word before an aside', looks('*Rain falls.\nOn and on.*\n\n"STOP"\n\n(I should go now.)\n\nHe left (which was odd). ((brb))'), ['action', 'shout', 'thought', '', 'OOC']);
  check('role play: one word in brackets is no thought', [cls('It is (v2) now (42).'), cls('Then (which was odd) he left.')], [[], ['thought:(which was odd)']]);
  check('rules: over paragraphs, with several pairs', cls('[[a\n\nb]] c [[d', [{ open: ['((', '[['], close: ['))', ']]'], across: true, style: 'ooc' }]), ['ooc:[[a', 'ooc:b]]']);
  const voice = fresh(); UI.markdown(voice, { mode: 'roleplay', voices: { Mira: '--cat-3' } }).set('Mira: "Hi"\nBo: "Yes"');
  check('role play: a voice has its colour', [...voice.querySelectorAll('.ui-md-speech')].map((n) => n.style.getPropertyValue('--ui-voice')), ['var(--cat-3)', '']);
  const bad = [], heard = []; const own = fresh(); own.addEventListener('ui-markdown-problem', (e) => heard.push(e.detail.name));
  const mode = { extends: 'standard', rules: [{ name: 'plan', open: '{{', close: '}}', style: 'accent', hide: true }, { name: 'speech', on: true }, { name: 'half', open: '<<' }, { name: 'odd', pattern: '(', style: 'mark' }, { name: 'nothing', pattern: 'x*', style: 'mark' }, { name: 'look', pattern: 'x', style: 'nope' }, { name: 'evil', pattern: 'x', color: 'red;background:url(//x.y)' }, null] };
  UI.markdown(own, { mode, onProblem: (p) => bad.push(p.name) }).set('{{a}} "b" x');
  check('rules: the good ones work, the bad ones are told', [[...own.querySelectorAll('[class*="ui-md-"]')].map((n) => n.textContent), bad, heard.length, UI.markdown.check(mode).length, UI.markdown.check('nowhere').length, UI.markdown.check('roleplay')], [['a', '"b"'], ['half', 'odd', 'nothing', 'look', 'evil', ''], 6, 6, 1, []]);
  check('rules: a mode is plain JSON', plain(UI.markdown.modes) && UI.markdown.check(plain(UI.markdown.modes.roleplay)), []);

  /* ---- The box ---- */
  const think = fresh(), t = UI.markdown(think, {}); t.think('Let me '); await tick(60);
  const box = think.querySelector('.ui-think'), head = box.querySelector('summary');
  check('box: alive and closed', [box.dataset.uiState, box.open, head.textContent, think.getAttribute('aria-busy')], ['live', false, 'Thinking', 'true']);
  head.click(); await tick(30); t.think('see.'); await tick(80);
  check('box: opened, the text goes on in it', [box.open, box.querySelector('.ui-think__text').textContent], [true, 'Let me see.']);
  t.push('Four.'); await tick(60); check('box: done when the answer begins, and left open', [box.dataset.uiState, box.open, think.querySelector('.ui-think') === box], ['done', true, true]);
  t.done({ seconds: 12, tokens: 812 }); check('box: says what it took', [head.querySelector('.ui-think__label').textContent, head.querySelector('.ui-think__stat').textContent], ['Thought for 12 s', 'Tokens: 812']);
  const boxes = (text, end, o) => { const e = fresh(), x = UI.markdown(e, o || {}); x.set(text, true); if (end) x[end](); const r = [...e.querySelectorAll('.ui-think')].map((n) => [n.dataset.uiState, n.open, n.hidden, n.querySelector('summary').textContent]); e.remove(); return r; };
  check('box: cut off, failed, no answer, two of them', [boxes('<think>a b', 'stop'), boxes('<think>a b', 'fail'), boxes('<think>a b</think>', 'done'), boxes('<think>a</think>x<think>b</think>y', 'done').length], [[['stopped', true, false, 'Thinking was interruptedWords: 2']], [['failed', true, false, 'Thinking failedWords: 2']], [['done', true, false, 'ThoughtsWords: 2']], 2]);
  const cut = fresh(), field = UI.markdown(cut, {}); field.think('a b'); field.stop();
  check('box: thinking in a field of its own that is cut off', cut.querySelector('.ui-think').dataset.uiState, 'stopped');
  // The one call for a stored message: every text with reasoning in it, in both modes, must leave no mark in sight.
  const strayed = []; corpus.reasoning.forEach(([name, text, want]) => { if (!want.some((p) => p[0] === 'thinking')) return; ['standard', 'roleplay'].forEach((mode) => { const box = fresh(); box.innerHTML = UI.markdown.html(text, { mode }); const answer = [...box.children].filter((n) => n.matches('.ui-markdown')).map((n) => n.textContent).join(' '), n = box.querySelectorAll('.ui-think').length; if (/<\/?think|channel\|/i.test(answer) || n !== want.filter((p) => p[0] === 'thinking').length) strayed.push(name + ', ' + mode); box.remove(); }); });
  check('html: a message of a model is split there too', strayed, []);
  const still = fresh(); still.innerHTML = UI.markdown.html('<think>a **b**</think>\n\n| h |\n|---|\n| 2 |\n| 1 |', { stats: { seconds: 4 } });
  check('html: the box has its words, its text and its time', [still.querySelector('.ui-think__label').textContent, still.querySelector('.ui-think__text strong').textContent, still.querySelector('.ui-think').open, UI.markdown.html('<think>a</think>b', { thinking: 'hidden' }).includes('ui-think'), UI.markdown.html('<think>a</think>b', { thinking: 'text' }).includes('&lt;think')], ['Thought for 4 s', 'b', false, false, true]);
  const both = fresh(), pair = UI.markdown(both, {}); pair.set('<think>x</think>\n\n| h |\n|--:|\n| 2 |\n| 1 |\n\nEnd[^1].\n\n[^1]: n');
  check('the answer alone, as Markdown and for another program', [pair.answer.startsWith('| h |'), /button|svg|ui-think/.test(pair.rich()), /<th[^>]*align="right"[^>]*>h<\/th>/.test(pair.rich()), pair.plain().startsWith('h')], [true, false, true, true]);
  check('box: hidden, open, or not looked for', [boxes('<think>a</think>b', 'done', { thinking: 'hidden' }).length, boxes('<think>a</think>b', 'done', { thinking: 'open' })[0][1], boxes('<think>a</think>b', 'done', { thinking: 'text' }).length], [0, true, 0]);
  const tool = fresh(), x = UI.markdown(tool, {}); x.push('Let me look.'); x.tool({ id: 1, name: 'search', text: '{"q":1}', state: 'running' }); x.push('Found.'); x.tool({ id: 1, state: 'done' }); x.done();
  check('tools stand in their place', [...tool.children].map((n) => n.className.split(' ')[0] + (n.dataset.uiState || '')), ['ui-markdown', 'ui-md-tooldone', 'ui-markdown']);
  env.done(w);

  // The words of a task stand beside its box in every line, and the box stays inside the text.
  w = await open('<div id="t" style="width: 200px"></div>'); d = w.document; UI = w.UIComponents;
  { const el = d.getElementById('t'); UI.markdown(el).set('- [ ] one two three four five six seven eight nine ten eleven twelve');
    const box = el.querySelector('input').getBoundingClientRect(), range = d.createRange(); range.selectNodeContents(el.querySelector('li'));
    const lines = [...range.getClientRects()].filter((r) => r.width > 30), left = el.getBoundingClientRect().left;
    check('tasks: a second line stands under the first, not under the box', [lines.length > 1, lines.every((r) => r.left >= box.right && Math.abs(r.left - lines[0].left) < 6), box.left >= left - 1], [true, true, true]); }
  env.done(w);

  /* ---- In a chat ---- */
  w = await open('<div id="c" style="height: 400px"></div>', ['waits', 'chat']); d = w.document; UI = w.UIComponents;
  const chat = UI.chat(d.getElementById('c'), { text: { mode: 'roleplay' } }); chat.add({ role: 'user', text: '<think> is a tag' });
  const reply = chat.add({ role: 'assistant' }); reply.think('Hm.'); reply.append('*nods* "Yes."'); reply.done({ tokens: 3 });
  check('chat: replies use it', [d.querySelectorAll('.ui-think').length, d.querySelectorAll('.ui-chat__think').length, d.querySelector('.ui-md-speech').textContent, d.querySelector('[data-ui-role="user"]').textContent.includes('<think> is a tag')], [1, 0, '“Yes.”', true]);
  env.done(w);

  /* ---- Formulas: the part maths beside it ---- */
  {
  w = await load('<div id="m" style="width: 500px"></div><p id="p">So <span data-ui-maths>a^2</span> it is.</p><div id="own"></div>', { parts: [] }); d = w.document;
  for (const f of ['../vendor/marked/marked.umd.js', '../vendor/dompurify/purify.min.js', '../ui-theme/parts/ui-thinking.js', '../ui-theme/parts/ui-markdown.js']) await library(d, f);
  for (const n of ['markdown', 'maths']) { const l = d.createElement('link'); l.rel = 'stylesheet'; l.href = `../ui-theme/parts/ui-${n}.css`; await new Promise((ok) => { l.onload = ok; l.onerror = ok; d.head.append(l); }); }
  await new Promise((ok, no) => { const s = d.createElement('script'); s.src = '../ui-theme/parts/ui-maths.js'; s.dataset.temml = '../vendor/temml/'; s.onload = ok; s.onerror = no; d.head.append(s); }); UI = w.UIComponents; w.console.error = () => {}; const fresh2 = () => { const el = d.createElement('div'); d.body.append(el); return el; };
  const M = d.getElementById('m'), md = UI.markdown(M), formulas = (root = M) => [...root.querySelectorAll('.ui-maths')], tale = 'Is $x^2$ and\n\n$$\n\\frac{a}{b} + 1\n$$\n\nthen $\\frac{1$ or $5 and $6.';
  md.set(tale); const first = formulas()[0].textContent; const own = UI.maths(d.getElementById('own'), '\\sqrt{2}', { block: true }); await own.ready; await tick(60);
  check('maths: signs until the library is there, then MathML, by itself', [first, formulas().map((n) => n.dataset.uiState), M.querySelectorAll('math mfrac').length, d.querySelectorAll('#p math msup').length, own.state, d.querySelectorAll('#own math msqrt').length], ['x²', ['done', 'done', 'broken'], 1, 1, 'done', 1]);
  check('maths: a broken one shows how it was written, money stays money', [formulas()[2].textContent, /or \$5 and \$6\./.test(M.textContent)], ['$\\frac{1$', true]);
  { const seen = new Set(), at = tale.indexOf('$$'); md.set('', true); for (let n = at; n <= tale.indexOf('then'); n++) { md.set(tale.slice(0, n), true); seen.add(M.querySelectorAll('.ui-md-maths').length + ' ' + M.querySelectorAll('.ui-table-wrap, em, strong, h1, h2, hr').length); }
    check('maths: while it arrives there is the source in its place, then the formula, and nothing else', [...seen], ['1 0', '2 0']); }
  md.set(tale); check('maths: words and quotes have the TeX', [md.plain().split('\n')[0], md.quote().split('\n')[2]], ['Is $x^2$ and', '> $$']);
  const copied = (from, to) => { const r = d.createRange(); r.setStart(...from); r.setEnd(...to); const s = w.getSelection(); s.removeAllRanges(); s.addRange(r); const data = {}, e = new w.Event('copy', { bubbles: true, cancelable: true }); e.clipboardData = { setData: (k, v) => { data[k] = v; } }; (r.startContainer.parentElement || d.body).dispatchEvent(e); return data; };
  const p = d.getElementById('p'), deep = p.querySelector('mi').firstChild; check('maths: copied, words bring the TeX with its dollars, a formula alone is bare', [copied([p.firstChild, 0], [p.lastChild, 3])['text/plain'], copied([deep, 0], [p.querySelector('mn').firstChild, 1])['text/plain']], ['So $a^2$ it', 'a^2']);
  own.tex = 'x + '.repeat(80) + 'x'; await tick(120); const long = own.node; check('maths: a wide one scrolls in itself, also by keyboard', [long.dataset.uiWide, long.tabIndex, long.scrollWidth > long.clientWidth, d.documentElement.scrollWidth <= w.innerWidth], ['scrolls', 0, true, true]);
  M.style.width = '200px'; md.set('Long $a^2 + b + c + d + e + f + g + h + i + j + k + l + m + n + o + p$ here'); await tick(120); check('maths: in a line it breaks behind its signs', [formulas()[0].dataset.uiWide, formulas()[0].getBoundingClientRect().width <= 200], ['breaks', true]);
  md.options({ maths: false }); check('maths: false keeps to signs', formulas().length, 0);
  const later = d.createElement('div'); later.innerHTML = '<span class="ui-maths" data-tex="y_1" data-ui-state="waiting"><code>y_1</code></span>'; UI.init(later); check('maths: made as HTML before, drawn with init()', later.querySelectorAll('math msub').length, 1);
  { const h = fresh2(), kept = UI.markdown.html('Is $\\frac{a}{b}$ so\n\n$$x^2$$'), states = () => [...h.querySelectorAll('.ui-maths')].map((n) => n.dataset.uiState); h.innerHTML = kept; const before = [states(), /<math|style=/.test(kept), h.querySelector('.ui-maths').textContent]; UI.init(h);
    check('maths: html() gives them undrawn, init() draws them', [before, states(), h.querySelectorAll('math').length], [[['waiting', 'waiting'], false, 'a/b'], ['done', 'done'], 2]); }
  { const h = fresh2(), half = UI.markdown(h), seen = ['\\[ A = \\begin{pmatrix} 1 & 2 \\', 'Text\n\\[ A |x| = [1', 'so \\( a_1 + \\frac{b'].map((x) => { half.set(x, true); const c = h.querySelector('[data-md-half]'); return c && c.textContent; });
    check('maths: half arrived, the brackets are there', seen, ['\\[ A = \\begin{pmatrix} 1 & 2 \\', '\\[ A |x| = [1', '\\( a_1 + \\frac{b']); }
  { own.tex = '\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix} + \\frac{1}{2}'; const size = () => { const r = own.node.querySelector('mtable').getBoundingClientRect(), f = own.node.querySelector('mfrac').getBoundingClientRect(); return [r.width, r.height, f.width].map(Math.round); }, free = size(), st = d.createElement('style'); st.textContent = '* { padding: 0; margin: 0; }'; d.head.append(st); check('maths: a reset of the app does not squeeze a matrix', size(), free); st.remove(); }
  own.tex = '\\href{javascript:alert(1)}{x}'; check('maths: no links out of a formula', d.querySelectorAll('#own a, #own [href]').length, 0);
  }
};
