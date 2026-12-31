/* GENERATED part ui-reactions.js: ThemeForge 2.6.2, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 1b11d855aa7c0b4c */
/* ui-reactions.js: the small row under a message with who felt what, and the chooser for one more (optional part of ThemeForge;
   needs ui-components.js, ui-layers.js, ui-menus.js, ui-lists.js, ui-picker.js and ui-reactions.css). Directions: docs/parts/reactions.md

     UIComponents.reactions(host, { items: [{ emoji: '👍', count: 3, mine: true, who: ['Odo', 'Lena'] }], onChange: (emoji, on) => save(emoji, on) });

   The pills are the core's .ui-reaction. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.panel || !UI.picker || !UI.contextMenu) { global.console.error('ui-reactions.js needs ui-components.js, ui-layers.js, ui-menus.js, ui-lists.js and ui-picker.js of the same release before it'); return; }
  if (UI.reactions) return;
  const doc = global.document;
  const { node, t } = UI;
  const rows = new WeakMap();
  const QUICK = ['\u{1F44D}', '\u2764\uFE0F', '\u{1F602}', '\u{1F62E}', '\u{1F622}', '\u{1F64F}'];
  // Without names: a screen reader has its own for each, in the person's language.
  const ALL = '👍 👎 👏 🙌 🙏 💪 🤝 👋 👌 ✌️ 🤞 🤔 🙂 😀 😄 😂 🤣 😊 😉 😍 😘 😎 🥳 🤩 😇 😅 😮 😲 😳 🥺 😢 😭 😞 😤 😡 😱 😴 🤯 🙄 😬 🤷 🤦 ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💯 🔥 ✨ ⭐ 🎉 🎁 🎂 🏆 🚀 💡 👀 ✅ ❌ ❓ ❗ ☕ 🍕 🍀 🌈 ☀️ 🌙'.split(' ');
  const list = (names) => { try { return new Intl.ListFormat(UI.locale(), { type: 'conjunction' }).format(names); } catch (e) { return names.join(', '); } };
  const plain = (x) => { const who = [].concat(x.who || []); return Object.assign({}, x, { who, mine: !!x.mine, count: x.count === undefined ? who.length + (x.mine ? 1 : 0) : Number(x.count) }); };

  // What a press on one makes of the list: the first in, the last out.
  function toggled(items, emoji) {
    const x = items.find((i) => i.emoji === emoji);
    if (!x) return items.concat({ emoji, count: 1, mine: true, who: [] });
    return items.map((i) => (i === x ? Object.assign({}, i, { mine: !i.mine, count: i.count + (i.mine ? -1 : 1) }) : i)).filter((i) => i.count > 0);
  }

  /* reactions(host, { items, quick, all, add, readOnly, onChange }) */
  function reactions(host, options = {}) {
    if (rows.has(host)) return rows.get(host);
    const o = Object.assign({ quick: QUICK, add: true }, options), root = node('div', { class: 'ui-reactions', role: 'group' }), pills = new Map();
    let items = (o.items || []).map(plain), panel = null;
    const plus = o.add && !o.readOnly ? node('button', { class: 'ui-reaction ui-reactions__add', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', on: { click: () => open(plus) } }, UI.icon('plus')) : null;
    const people = (x) => { const names = (x.mine ? [t('reactionsYou', host)] : []).concat(x.who), rest = x.count - names.length; return rest > 0 && names.length ? names.concat(t('reactionsMore', host, { count: UI.formatNumber(rest) })) : names; };

    function draw(fresh) {
      const held = root.contains(doc.activeElement) ? [...root.children].indexOf(doc.activeElement) : -1;
      pills.forEach((el, emoji) => { if (!items.some((x) => x.emoji === emoji)) { el.remove(); pills.delete(emoji); } });
      items.forEach((x, i) => {
        let el = pills.get(x.emoji);
        if (!el) {
          el = node('button', { class: 'ui-reaction', type: 'button', 'data-emoji': x.emoji, on: { click: () => { if (!o.readOnly) toggle(x.emoji); } } }, node('span', { class: 'ui-emoji--color', 'aria-hidden': 'true', text: x.emoji }), node('span', { class: 'ui-reaction__count', 'aria-hidden': 'true' }));
          pills.set(x.emoji, el);
        }
        const names = people(x), who = list(names);
        el.lastChild.textContent = UI.formatNumber(x.count); el.setAttribute('aria-pressed', String(x.mine));
        el.setAttribute('aria-label', `${x.emoji} ${x.count}${who ? ': ' + who : ''}`); if (who) el.setAttribute('data-ui-tooltip', who); else el.removeAttribute('data-ui-tooltip');
        if (root.children[i] !== el) root.insertBefore(el, root.children[i] || null);
      });
      if (plus) { plus.setAttribute('aria-label', t('reactionsAdd', host)); plus.title = t('reactionsAdd', host); if (root.lastChild !== plus) root.append(plus); }
      root.setAttribute('aria-label', t('reactionsLabel', host)); root.hidden = !root.children.length;
      if (held >= 0 && !root.contains(doc.activeElement) && root.children.length) root.children[Math.min(held, root.children.length - 1)].focus({ preventScroll: true });
      const el = fresh && pills.get(fresh); if (el && !UI.still()) el.firstChild.animate([{ scale: '1' }, { scale: '1.35' }, { scale: '1' }], { duration: 240, easing: 'ease-out' });
    }
    function toggle(emoji) {
      const was = items.find((x) => x.emoji === emoji), on = !(was && was.mine);
      items = toggled(items, emoji); draw(on && emoji);
      UI.announce(t(on ? 'reactionsOn' : 'reactionsOff', host, { emoji }), root);
      // Shown at once; taken back when it could not be kept, whatever else came in meanwhile.
      const undo = (e) => { global.console.error('UIComponents.reactions: onChange failed', e); const now = items.find((x) => x.emoji === emoji); if (!!(now && now.mine) === on) { items = toggled(items, emoji); draw(); } UI.toast(t('reactionsFailed', host), { kind: 'warning' }); };
      let kept; try { kept = o.onChange ? o.onChange(emoji, on, me.items) : null; } catch (e) { undo(e); return; }
      if (kept && kept.then) kept.then(null, undo);
    }

    /* open(at): the chooser beside any button, such as one of the message's own. */
    function open(at) {
      if (panel && panel.open) { const same = panel.at === at; panel.close(); if (same) return; }
      const take = (emoji) => { panel.close(); toggle(emoji); };
      const one = (emoji) => { const x = items.find((i) => i.emoji === emoji); return node('button', { class: 'ui-reactions__one', type: 'button', 'aria-label': emoji, 'aria-pressed': String(!!(x && x.mine)), on: { click: () => take(emoji) } }, node('span', { class: 'ui-emoji--color', 'aria-hidden': 'true', text: emoji })); };
      const box = node('div', { class: 'ui-reactions__box' }), more = o.all === false ? null : node('button', { class: 'ui-reactions__one', type: 'button', 'aria-label': t('reactionsAll', host), title: t('reactionsAll', host), on: { click: () => every() } }, UI.icon('chevron-down'));
      const quick = node('div', { class: 'ui-reactions__quick', role: 'toolbar', 'data-ui-roving': true, 'aria-label': t('reactionsAdd', host) }, o.quick.map(one), more);
      box.append(quick); [...quick.children].forEach((n, i) => { n.tabIndex = i ? -1 : 0; });
      function every() {
        const own = Array.isArray(o.all), at2 = node('div', { class: 'ui-reactions__all' });
        box.replaceChildren(at2);
        UI.picker(at2, { label: t('reactionsAdd', host), orientation: 'grid', value: null, search: own, groups: own && o.all.some((x) => x.group), onPick: (item) => take(item.emoji),
          items: (own ? o.all : ALL.map((emoji) => ({ emoji }))).map((x) => Object.assign({ id: x.emoji, name: x.emoji }, x, { ariaLabel: x.name || x.emoji })) });
        panel.place(); const first = at2.querySelector('.ui-picker__item'); if (first) first.focus({ preventScroll: true });
      }
      if (at.hasAttribute('aria-expanded')) at.setAttribute('aria-expanded', 'true');
      panel = UI.panel(at, { content: box, label: t('reactionsAdd', host), className: 'ui-reactions__panel', sheet: false, above: true, focus: quick.firstChild, onClose: () => { if (at.hasAttribute('aria-expanded')) at.setAttribute('aria-expanded', 'false'); } });
      panel.at = at;
    }

    // Who it was: a tooltip for the mouse, a list by a long press, a right click or the menu key.
    const stopMenu = UI.contextMenu(root, (_e, n) => { const el = n.closest('[data-emoji]'), x = el && items.find((i) => i.emoji === el.dataset.emoji), names = x ? people(x) : []; return names.length ? [{ heading: `${x.emoji} ${UI.formatNumber(x.count)}` }].concat(names.map((label) => ({ label }))) : null; }, { label: t('reactionsWho', host) });
    const words = () => draw();
    doc.addEventListener('ui-strings', words);
    const me = {
      node: root,
      get items() { return items.map((x) => Object.assign({}, x, { who: x.who.slice() })); }, set items(next) { items = next.map(plain).filter((x) => x.count > 0); draw(); },
      toggle, open: (at) => open(at || plus || root),
      destroy() { if (panel && panel.open) panel.close(); stopMenu(); doc.removeEventListener('ui-strings', words); root.remove(); rows.delete(host); }
    };
    host.append(root); rows.set(host, me); draw();
    return me;
  }

  UI.reactions = reactions;
  UI.reactions.of = (host) => rows.get(host) || null;
  UI.reactions.sums = { toggled };
  UI.part('reactions', /*@version*/'2.6.2', true);
})(window);
