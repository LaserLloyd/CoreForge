/* ui-approvals.js: what an agent wants to do, for a person to allow or not (optional part of ThemeForge; needs ui-components.js
   and ui-approvals.css; a change of a file is drawn by ui-diff.js when that is there). Directions: docs/parts/approvals.md

     const asks = UIComponents.approvals(host, { onAnswer: (request, answer) => post(request.id, answer) });
     asks.add({ id: 'r1', tool: 'shell', title: 'Run the tests', command: 'npm test' });

   Everything a request holds is shown as text. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-approvals.js needs ui-components.js of the same release before it'); return; }
  if (UI.approvals) return;
  const doc = global.document;
  const { node, t } = UI;
  const boxes = new WeakMap();
  let count = 0;
  const DONE = { allowed: ['check', 'approvalDidAllow'], denied: ['x', 'approvalDidDeny'], expired: ['clock', 'approvalDidExpire'] };

  /* approvals(host, { items, scopes, all, label, onAnswer, onExpire }) */
  function approvals(host, options = {}) {
    if (boxes.has(host)) return boxes.get(host);
    const o = Object.assign({ scopes: ['once', 'always'], all: true }, options), cards = new Map(), own = 'ui-approval-' + (++count) + '-';
    const bar = node('div', { class: 'ui-approvals__bar' }), list = node('div', { class: 'ui-approvals__list' }), root = node('section', { class: 'ui-approvals' }, bar, list);
    let clock = 0;
    const waiting = () => [...cards.values()].filter((c) => c.r.state === 'waiting');

    const mine = () => waiting().filter((c) => c.r.answer !== false);          // those this person can answer

  /*@include show*/
  /*@include answer*/

    function put(request) {
      const id = String(request.id), had = cards.get(id), r = Object.assign({ state: 'waiting' }, had && had.r, request, { id });
      const c = had || { el: node('article', { class: 'ui-approval', tabindex: '-1', id: own + id, 'aria-labelledby': own + id + '-t' }), id };
      const fresh = !had, was = had && had.r.state; c.r = r; if (fresh) { cards.set(id, c); list.append(c.el); }
      if (r.state !== 'waiting') { c.asking = false; c.busy = ''; c.error = ''; }
      const held = c.el.contains(doc.activeElement);
      paint(c); drawBar(); tick();
      if (held && was === 'waiting' && r.state !== 'waiting') onward(c);
      return fresh;
    }
    const me = {
      node: root,
      get items() { return [...cards.values()].map((c) => Object.assign({}, c.r)); },
      set items(next) { const ids = next.map((r) => String(r.id)); cards.forEach((c, id) => { if (!ids.includes(id)) me.remove(id); }); next.forEach(put); list.append(...ids.map((id) => cards.get(id).el).filter((n, i) => list.children[i] !== n)); },
      get waiting() { return mine().length; },
      add(request) { if (put(request) && cards.get(String(request.id)).r.state === 'waiting' && request.answer !== false) UI.announce(t('approvalNew', host, { name: nameOf(request) }), root); },
      update(id, more) { if (cards.has(String(id))) put(Object.assign({}, more, { id })); },
      remove(id) { const c = cards.get(String(id)); if (!c) return; if (c.diff) c.diff.destroy(); c.el.remove(); cards.delete(c.id); drawBar(); tick(); },
      focus(id) { const c = id === undefined ? mine()[0] : cards.get(String(id)); if (c) c.el.focus(); },
      destroy() { global.clearTimeout(clock); doc.removeEventListener('ui-strings', words); cards.forEach((c) => { if (c.diff) c.diff.destroy(); }); root.remove(); boxes.delete(host); }
    };
    const words = () => { root.setAttribute('aria-label', o.label || t('approvalsLabel', host)); cards.forEach(paint); drawBar(); };
    doc.addEventListener('ui-strings', words);
    host.append(root); boxes.set(host, me);
    words(); (o.items || []).forEach(put);
    return me;
  }

  UI.approvals = approvals;
  UI.approvals.of = (host) => boxes.get(host) || null;
  UI.part('approvals', /*@version*/'', true);
})(window);
