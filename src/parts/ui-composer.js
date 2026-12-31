/* ui-composer.js: the box a message is written in (optional part of ThemeForge; needs ui-components.js, ui-layers.js,
   ui-menus.js, ui-files.js and ui-composer.css). Directions: docs/parts/composer.md

     const composer = UIComponents.composer(host, { chat: 'room-7', files: { send: upload }, onSend: ({ markdown, files }) => ask(markdown, files) });
     UIComponents.markdown(reply, { onQuote: composer.quote });
     composer.busy = true;          // Send is Stop until it is false again

   The look is that of .ui-composer in the core. */
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.pick || !UI.panel || !UI.attachments) { global.console.error('ui-composer.js needs ui-components.js, ui-layers.js, ui-menus.js and ui-files.js of the same release before it'); return; }
  if (UI.composer) return;
  const doc = global.document;
  const { node, t } = UI;
  const composers = new WeakMap();
  let count = 0;

  /*@include sums*/
  /*@include wording*/

  /* composer(host, options): see docs/parts/composer.md. */
  function composer(host, options = {}) {
    if (composers.has(host)) return composers.get(host);
    const o = Object.assign({ enter: 'auto', modEnter: 'send', files: true, menus: {} }, options), own = 'ui-composer-' + (++count), stops = [];
    const list = (x) => [].concat(x || []).filter(Boolean);
    // Elements the page has already (`use`) take their part here as they are: with their id, their picture and what listens to them.
    const use = o.use || {}, faces = { send: use.send && [...use.send.childNodes], square: use.stop && [...use.stop.childNodes] };
    const part = (el, tag, props, ...inside) => {
      if (!el) return node(tag, props, ...inside);
      Object.keys(props).forEach((k) => { if (k === 'class') el.classList.add(...props.class.split(' ')); else if (props[k] === true) el.setAttribute(k, ''); else el.setAttribute(k, props[k]); });
      return el;
    };
    const field = part(use.field, 'textarea', { class: 'ui-composer__input', rows: '1', dir: 'auto' });
    const attach = o.files ? part(use.attach, 'button', { class: 'ui-btn ui-btn--ghost ui-btn--icon ui-composer__attach', type: 'button', 'data-ui-choose': true }, UI.icon('paperclip')) : null;
    const button = part(use.send, 'button', { class: 'ui-btn ui-btn--primary ui-btn--icon ui-composer__send' });
    // With `queue` people can send while an answer comes: Stop stands in the place of Send while there is nothing to send, else beside it.
    // Without it, a Stop of the page (`use.stop`) stands in the place of Send for as long as the answer comes.
    const halt = o.queue || use.stop ? part(use.stop, 'button', { class: 'ui-btn ui-btn--icon ui-composer__send ui-composer__stop', type: 'button', hidden: true }, UI.icon('square')) : null;
    // Where an app puts its own: beside the field, over it, and one place that is kept for speaking instead of typing.
    const slots = { above: node('div', { class: 'ui-composer__above' }, list(o.above)), start: node('div', { class: 'ui-composer__slot' }, attach, list(o.start)), end: node('div', { class: 'ui-composer__slot' }, list(o.end)), voice: node('div', { class: 'ui-composer__slot ui-composer__voice' }, list(o.voice)), below: node('div', { class: 'ui-composer__below' }, list(o.below)) };
    const quotesBox = node('div', { class: 'ui-composer__quotes', role: 'list' }), trays = node('div', { class: 'ui-composer__trays' });
    const root = node('form', { class: 'ui-composer', 'data-layout': o.layout, novalidate: true }, slots.above, quotesBox, trays, node('div', { class: 'ui-composer__row' }, slots.start, field, slots.end, slots.voice, halt, button), slots.below);
    const word = wording(field);
    let busy = false, ending = false, off = false, waits = false, chosen = [], enter = o.enter;

  /*@include drafts*/
  /*@include quotes*/

    const empty = () => !field.value.trim() && !quotes.length && !(tray && tray.items.length);
    const may = () => !o.canSend || !!o.canSend({ text: field.value, files: tray ? tray.items : [] });      // an app's own reason why it cannot go yet
    const says = (el, word, own) => { el.setAttribute('aria-label', word); el.title = own || word; }, titles = o.titles || {};
    function look() {
      const stops = busy && !halt, end = t(ending ? 'composerStopping' : 'composerStop', host);
      const word = stops ? end : t(waits ? 'composerWaits' : 'chatSend', host), sign = stops ? 'square' : 'send';
      if (button.dataset.sign !== sign) { button.dataset.sign = sign; button.replaceChildren(...(faces[sign] || [UI.icon(sign)])); button.type = stops ? 'button' : 'submit'; }
      says(button, word, !waits && (stops ? !ending && titles.stop : titles.send));
      button.disabled = off || (stops ? ending : empty() || !may());
      if (halt) { halt.hidden = !busy; halt.disabled = off || ending; says(halt, end, !ending && titles.stop); button.hidden = busy && (!o.queue || empty()); }
      if (waits) button.setAttribute('aria-busy', 'true'); else button.removeAttribute('aria-busy');
      root.toggleAttribute('data-ui-empty', empty()); root.toggleAttribute('data-ui-busy', busy);
    }
    function words() {
      field.setAttribute('aria-label', o.label || t('composerText', host)); field.placeholder = o.placeholder === undefined ? t('composerText', host) : o.placeholder;
      field.setAttribute('enterkeyhint', sends() ? 'send' : 'enter');
      if (attach) says(attach, t('composerFiles', host), titles.attach);
      look();
    }
    const changed = () => { UI.autosize(field).update(); grow(); look(); if (o.onInput) o.onInput(field.value); };
    function write(text) { field.value = text; changed(); later(); }

    // Typed at the place of the cursor, with a blank before it where it would run into a word. The browser's own step back takes it out again.
    function insert(text, from = field.selectionStart, to = field.selectionEnd, focus = true) {
      const was = field.value, before = was.slice(0, from), gap = before && !/\s$/.test(before) && from === to && /^[A-Za-z0-9@/]/.test(text) && /[A-Za-z0-9.,!?:;)]$/.test(before) ? ' ' : '';
      if (focus) { field.focus({ preventScroll: true }); field.setSelectionRange(from, to); }
      let done = false; if (focus) try { done = text ? doc.execCommand('insertText', false, gap + text) : doc.execCommand('delete'); } catch (e) { /* not in this browser */ }
      if (!done || field.value === was) { field.setRangeText(gap + text, from, to, 'end'); field.dispatchEvent(new global.Event('input', { bubbles: true })); }
    }

    /* ---- Sending ----
       With files still on their way it goes out by itself once they are there. What onSend could not send comes back. */
    function send() {
      if ((busy && !o.queue) || off || empty() || !may()) return false;
      if (tray && tray.busy) { waits = !waits; look(); if (waits) UI.announce(t('composerWaits', host), root); return false; }
      waits = false; look();
      const items = tray ? tray.items : [];
      if (items.some((x) => x.state === 'failed')) { UI.toast(t('composerFailed', host), { kind: 'warning' }); return false; }
      const text = field.value.trim(), kept = quotes.slice(), at = place, to = tray, who = people;
      const message = { text, quotes: kept, markdown: kept.map((q) => q.markdown).concat(text || []).join('\n\n'), files: items.map((x) => ({ file: x.file, result: x.result })), mentions: chosen.filter((m) => field.value.includes(m.text)).map((m) => ({ id: m.id, label: m.label, sign: m.sign })), chat: place };
      let answer; try { answer = o.onSend ? o.onSend(message) : undefined; } catch (e) { answer = Promise.reject(e); }
      if (answer === false) return false;
      if (at === place) { quotes = []; showQuotes(); chosen = []; menu.close(); write(''); }
      forget(at); if (to) to.clear();
      if (answer && answer.then) answer.then((ok) => { if (ok === false && who === people) back(message, at, items); }, (e) => { global.console.error('UIComponents.composer: onSend failed', e); if (who === people) back(message, at, items); });
      return true;
    }
    function back(message, at, items) {
      const join = (now) => [message.text, now].filter((x) => x && x.trim()).join('\n\n');
      if (at === place) { quotes = message.quotes.concat(quotes); showQuotes(); write(join(field.value)); save(); } else Promise.resolve(read(at)).then((now) => store(at, join(now.text), message.quotes.concat(now.quotes)));
      const again = trayOf(at); items.forEach((x) => { if (x.result === undefined) again.add([x.file]); else again.have([{ name: x.file.name, size: x.file.size, type: x.file.type, result: x.result, url: x.file instanceof global.Blob ? URL.createObjectURL(x.file) : x.file.url }]); });
      look(); UI.toast(t('composerBack', host), { kind: 'warning' });
    }

    /* ---- Keys ---- */
    // A device that is only touched has no Shift to hold: there Enter breaks the line, and the button sends.
    const touched = () => global.matchMedia('(pointer: coarse)').matches && !global.matchMedia('(any-pointer: fine)').matches;
    const sends = () => (enter === 'auto' ? !touched() : enter === true || enter === 'send');
    const composing = (e) => e.isComposing || e.keyCode === 229;       // the Enter that ends a word of an input method
    field.addEventListener('keydown', (e) => {
      if (composing(e)) return;
      if (menu.key(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (e.key === 'Enter' && (!e.shiftKey || (o.modEnter === 'line' && (e.ctrlKey || e.metaKey))) && !e.altKey && (e.ctrlKey || e.metaKey || sends())) {
        e.preventDefault();
        if ((e.ctrlKey || e.metaKey) && sends() && o.modEnter === 'line') insert('\n'); else if (busy && !o.queue && o.onBusy) o.onBusy(); else send();
        return;
      }
      if (e.key === 'ArrowUp' && o.onUp && !field.value && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) { if (o.onUp() !== false) e.preventDefault(); return; }
      if (e.key === 'Backspace' && quotes.length && field.selectionEnd === 0) { e.preventDefault(); unquote(quotes.length - 1); }
    });
    field.addEventListener('input', () => { changed(); later(); });
    root.addEventListener('submit', (e) => { e.preventDefault(); if (send() && !sends()) field.focus({ preventScroll: true }); });
    // The second press of a double click must not stop what the first one sent.
    const stop = (e) => { e.preventDefault(); if (e.detail < 2 && !ending && o.onStop) o.onStop(); };
    button.addEventListener('click', (e) => { if (busy && !halt) stop(e); });
    if (halt) halt.addEventListener('click', stop);
    // The keyboard of a phone stays up, and the cursor where it was.
    root.addEventListener('pointerdown', (e) => { if (doc.activeElement === field && e.target.closest('.ui-composer__row button')) e.preventDefault(); });
    root.addEventListener('mousedown', (e) => { if (doc.activeElement === field && e.target.closest('.ui-composer__row button')) e.preventDefault(); });

  /*@include menu*/
  /*@include keyboard*/
  /*@include longer*/

    const zone = o.files ? UI.dropZone(o.files.zone || root, Object.assign({ paste: field }, o.files === true ? {} : o.files, { button: attach, onFiles: (files) => {
      // Those over `maxFiles` together with what is there already are refused like any other.
      const room = o.files.onRefused && o.files.maxFiles ? Math.max(0, o.files.maxFiles - tray.items.length) : Infinity;
      if (files.length > room) o.files.onRefused(files.slice(room).map((file) => ({ file, why: 'count' })));
      tray.add(files.slice(0, room));
      if (!touched() || doc.activeElement === field) field.focus({ preventScroll: true });        // a finger that chose a picture does not want the keyboard
    } })) : null;
    const me = {
      node: root, field, slots, buttons: { attach, send: button, stop: halt || button },
      get text() { return field.value; }, set text(v) { write(String(v)); },
      get quotes() { return quotes.map((q) => Object.assign({}, q)); }, quote,
      get files() { return tray; }, choose() { if (zone) zone.choose(); }, take(files) { if (zone) zone.take(files); },
      insert: (text, how) => word.then(() => insert(String(text), undefined, undefined, !(how && how.focus === false))), send, focus: () => field.focus(),
      get busy() { return busy; }, set busy(v) { busy = !!v; if (!busy) ending = false; look(); },
      get stopping() { return ending; }, set stopping(v) { ending = busy && !!v; look(); },
      get placeholder() { return field.placeholder; }, set placeholder(v) { o.placeholder = v === null ? undefined : v; words(); if (!field.value) UI.autosize(field).update(); },
      get disabled() { return off; }, set disabled(v) { off = !!v; field.disabled = off; root.querySelectorAll('.ui-composer__row button').forEach((b) => { b.disabled = off; }); if (zone) zone.disabled = off; look(); },
      get enter() { return enter; }, set enter(v) { enter = v; words(); },
      // Another conversation: what was typed and attached stays with the one it was for.
      get chat() { return place; }, set chat(id) { go(id); },
      clear() { quotes = []; showQuotes(); chosen = []; if (tray) tray.clear(); write(''); forget(place); }, reset, refresh() { boxes.forEach((b) => b.tray.refresh()); look(); },
      destroy() { save(); stops.forEach((f) => f()); menu.close(); if (zone) zone.destroy(); boxes.forEach((b) => b.tray.destroy()); root.remove(); host.classList.remove('ui-composer-host'); composers.delete(host); }
    };
    host.classList.add('ui-composer-host'); host.append(root); lines();
    composers.set(host, me);
    doc.addEventListener('ui-strings', words); stops.push(() => doc.removeEventListener('ui-strings', words));
    words(); go(o.chat === undefined ? '' : o.chat, true);
    return me;
  }

  UI.composer = composer;
  UI.composer.of = (host) => composers.get(host) || null;
  UI.composer.sums = { typed, unmark };
  UI.part('composer', /*@version*/'', true);
})(window);
