/* ui-diff.js: what changed between two texts, or in a patch (optional part of ThemeForge; needs ui-components.js, ui-menus.js
   and ui-diff.css; vendor/highlight colours the code when it is there). Directions: docs/parts/diff.md

     UIComponents.diff(host, { title: 'roof.py', before, after });
     UIComponents.diff(host, { patch, view: 'side' });
     <pre data-ui-diff>--- a/roof.py …</pre>

   The lines are compared once. What is drawn are blocks of lines near the window; the others only keep their height. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.menu) { global.console.error('ui-diff.js needs ui-components.js and ui-menus.js of the same release before it'); return; }
  if (UI.diff) return;
  const doc = global.document;
  const { node, t } = UI;
  const views = new WeakMap();
  const BLOCK = 60;                  // lines drawn at a time

  /*@include sums*/
  /*@include patch*/
  /*@include line*/

  /* diff(host, { before, after | patch, title, language, view, context, wrap, words, highlight, height, tools, name, label }) */
  function diff(host, options = {}) {
    if (views.has(host)) { const had = views.get(host); had.set(options); return had; }
    let o = Object.assign({ context: 3, words: true, tools: true }, options);
    const store = o.name ? UI.keep('ui-diff:' + o.name) : null, saved = (store && store.get()) || {};
    let view = saved.view || o.view || 'one', wrap = saved.wrap === undefined ? o.wrap !== false : saved.wrap, narrow = false, files = [], at = -1;
    const root = node('div', { class: 'ui-diff', role: 'group' }), bar = node('div', { class: 'ui-diff__bar' }), body = node('div', { class: 'ui-diff__body' });
    root.append(bar, body);
    const side = () => view === 'side' && !narrow;

  /*@include rows*/
  /*@include draw*/
  /*@include tools*/

    function load() {
      files = (o.patch !== undefined ? parse(o.patch) : [compare(o.before, o.after, o)]).map((f) => Object.assign(f, { open: true, changes: [] }));
      at = -1; layout(); drawBar();
    }
    const me = {
      node: root,
      get added() { return sum('added'); }, get removed() { return sum('removed'); }, get files() { return files.map((f) => ({ from: f.from, to: f.to, added: f.added, removed: f.removed })); },
      get view() { return view; }, set view(v) { view = v; keep(); layout(); drawBar(); },
      get wrap() { return wrap; }, set wrap(v) { wrap = !!v; keep(); layout(); drawBar(); },
      set(next) { if ('patch' in next || 'before' in next || 'after' in next) { delete o.patch; delete o.before; delete o.after; } o = Object.assign(o, next); load(); },
      next: () => go(1), previous: () => go(-1), openAll() { files.forEach((f) => { f.open = true; f.blocks.forEach((b) => { if (b.same) b.first = b.n; }); }); layout(); },
      patch: () => patchOf(files, o),
      destroy() { stops.forEach((f) => f()); root.remove(); views.delete(host); }
    };
    function keep() { if (store) store.set({ view, wrap }); }
    host.append(root); views.set(host, me);
    narrow = root.clientWidth > 0 && root.clientWidth < 640;
    load();
    return me;
  }

  UI.diff = diff;
  UI.diff.of = (host) => views.get(host) || null;
  UI.diff.sums = { lines, wordsOf, parse, compare, patchOf };
  // A patch that is in the page: without this script it is plain text.
  UI.wire('pre[data-ui-diff]', (pre) => {
    if (pre.hidden) return;
    const host = node('div'); pre.after(host); pre.hidden = true;
    diff(host, { patch: pre.textContent, view: pre.dataset.uiDiff || 'one', language: pre.dataset.language, title: pre.dataset.title, name: pre.dataset.name });
  });
  UI.part('diff', /*@version*/'', true);
})(window);
