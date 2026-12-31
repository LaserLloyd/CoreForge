    /* ---- A menu while one types: "/" for commands, "@" for people, or any other sign ----
       The cursor stays in the field; the list over it is only pointed at. */
    const signs = Object.keys(o.menus).map((sign) => { const m = o.menus[sign]; return Object.assign({ sign, first: sign === '/' }, Array.isArray(m) || typeof m === 'function' ? { items: m } : m); });
    const menu = (() => {
      let open = null, shown = [], at = 0, found = null, asked = 0, left = '';
      const list = node('div', { class: 'ui-composer__menu', role: 'listbox', id: own + '-menu', on: { mousedown: (e) => e.preventDefault() } });
      if (signs.length) field.setAttribute('aria-autocomplete', 'list');
      const called = (f) => (typeof f.of.label === 'function' ? f.of.label() : f.of.label) || f.sign;
      function close() { asked++; found = null; if (!open) return; const was = open; open = null; field.removeAttribute('aria-activedescendant'); field.removeAttribute('aria-controls'); was.close(); }
      function mark(n) {
        at = n; const rows = [...list.querySelectorAll('[role=option]')];
        rows.forEach((el, i) => el.setAttribute('aria-selected', String(i === n)));
        if (rows[n]) { field.setAttribute('aria-activedescendant', rows[n].id); rows[n].scrollIntoView({ block: 'nearest' }); } else field.removeAttribute('aria-activedescendant');
      }
      function draw(items, waiting) {
        shown = items; let group = '';
        list.setAttribute('aria-label', called(found));
        list.replaceChildren(...items.flatMap((item, n) => {
          const head = item.group && item.group !== group ? node('div', { class: 'ui-menu__label', role: 'presentation', text: item.group }) : null; group = item.group || '';
          return [head, node('div', { class: 'ui-menu__item ui-composer__option', role: 'option', id: own + '-o' + n, 'aria-disabled': item.disabled ? 'true' : null, on: { click: () => take(item), pointermove: () => { if (at !== n) mark(n); } } },
            item.picture ? item.picture() : item.icon && UI.icon(item.icon), node('span', { class: 'ui-menu__text' }, item.label, item.hint && node('span', { class: 'ui-menu__hint', text: item.hint })))];
        }).filter(Boolean));
        if (!items.length) { if (!waiting) { const f = found; close(); found = f; return; } list.append(node('p', { class: 'ui-composer__none', text: t('waitSearching', host) })); }
        if (!open) { open = UI.panel(root, { content: list, className: 'ui-composer__panel', sheet: false, above: true, label: called(found), onClose: () => { if (open) { open = null; left = found ? found.sign + found.from : ''; field.removeAttribute('aria-activedescendant'); } } }); field.setAttribute('aria-controls', list.id); }
        mark(items.findIndex((x) => !x.disabled)); open.place();
      }
      function look2() {
        // An input method has a list of its own, with the same keys: this one is away until the word is written.
        if (!signs.length || word.on || field.selectionStart !== field.selectionEnd || doc.activeElement !== field) { close(); return; }
        const now = typed(field.value.slice(0, field.selectionStart), signs);
        if (!now) { left = ''; close(); return; }
        if (left === now.sign + now.from) return;                 // put away with Escape: not again for the same word
        now.of = signs.find((s) => s.sign === now.sign);
        if (found && found.sign === now.sign && found.query === now.query && found.from === now.from) return;
        found = now; const mine = ++asked, { items } = now.of;
        if (typeof items !== 'function') {
          const words = UI.pick.sums.fold(now.query).split(/\s+/).filter(Boolean);
          const all = items.map((item, i) => [UI.pick.sums.score(item, words, false), i, item]).filter((x) => x[0] >= 0);
          if (words.length) all.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
          draw(all.map((x) => x[2])); return;
        }
        let answer; try { answer = items(now.query); } catch (e) { answer = Promise.reject(e); }
        if (Array.isArray(answer)) { draw(answer); return; }
        if (!open) draw([], true);
        Promise.resolve(answer).then((got) => { if (mine === asked) draw([...(got || [])]); }, (e) => { global.console.error('UIComponents.composer: menu ' + now.sign, e); if (mine === asked) close(); });
      }
      function take(item) {
        if (item.disabled || !found) return;
        const f = found, end = field.selectionStart; close();
        if (item.run) { field.focus({ preventScroll: true }); field.setSelectionRange(f.from, end); insert('', f.from, end); item.run(me); return; }
        const text = item.insert === undefined ? f.sign + item.label : item.insert;
        insert(text + ' ', f.from, end);
        chosen.push({ id: item.id, label: item.label, sign: f.sign, text }); UI.announce(item.label, root);
      }
      function key(e) {
        if (!open || e.ctrlKey || e.metaKey || e.altKey) return false;
        const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (step && shown.length) { let n = at; do n = (n + step + shown.length) % shown.length; while (shown[n].disabled && n !== at); mark(n); return true; }
        if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey && shown[at]) { take(shown[at]); return true; }
        if (e.key === 'Escape') { left = found.sign + found.from; close(); return true; }
        return false;
      }
      field.addEventListener('input', look2);
      field.addEventListener('blur', close);
      field.addEventListener('compositionstart', close); field.addEventListener('compositionend', look2);
      const moved = () => { if (doc.activeElement === field) look2(); };
      doc.addEventListener('selectionchange', moved); stops.push(() => doc.removeEventListener('selectionchange', moved));
      return { close, key };
    })();
