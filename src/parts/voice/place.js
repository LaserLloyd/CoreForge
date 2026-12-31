  /* ---- Where the button stands and where the words go: the part composer, a text field, or any element ---- */
  /* Typed at the cursor, so that the browser's own step back takes it out again. */
  const coarse = () => global.matchMedia('(pointer: coarse)').matches;
  function type(field, text, been) {
    let from = null, to = null; try { from = field.selectionStart; to = field.selectionEnd; } catch (e) { /* a kind of field without a cursor */ }
    if (to === 0 && !been) field.setSelectionRange(from = to = field.value.length, to);         // nobody put the cursor anywhere yet
    if (from === null) { field.value = glue(field.value, text); field.dispatchEvent(new global.Event('input', { bubbles: true })); return; }
    const was = field.value, all = gap(was.slice(0, from), text) + text + (/^[\p{L}\p{N}]/u.test(was.slice(to)) ? gap(text, was.slice(to)) : '');
    // A finger that spoke does not want the keyboard over the page, and who writes in another field meanwhile is left there.
    const now = doc.activeElement, other = now && now !== field && (now.isContentEditable || now.matches('input, textarea, select'));
    if (now === field || !(other || coarse())) field.focus({ preventScroll: true });
    if (doc.activeElement === field) { try { doc.execCommand('insertText', false, all); } catch (e) { /* not in this browser */ } }
    if (field.value === was) { field.setRangeText(all, from, to, 'end'); field.dispatchEvent(new global.Event('input', { bubbles: true })); }
  }
  function placeOf(to, button, o) {
    if (to.slots && to.insert) {
      to.slots.voice.append(button); const word = wording(to.field);
      return { root: to.node, above: to.slots.above, mark: () => to.chat, off() { word.off(); button.remove(); },
        write: (text, chat) => word.then(() => {
          if (chat === to.chat) { to.insert(gap(to.text.slice(0, to.field.selectionStart), text) + text, { focus: doc.activeElement === to.field || !coarse() }); return; }
          const now = to.chat; to.chat = chat; to.text = glue(to.text, text); to.chat = now;          // said for the conversation that was open then
        }) };
    }
    if (to.matches('input, textarea')) {
      let been = doc.activeElement === to; const seen = () => { been = true; }, mark = () => (o.chat ? o.chat() : null), word = wording(to); to.addEventListener('focus', seen);
      const write = (text, chat) => word.then(() => { if (chat === mark()) type(to, text, been); else o.elsewhere(text, chat); });           // said for the conversation that was open then
      if (o.place) {                                                       // the app's own box: the field stays as and where it is
        const above = o.place.above; let root = above; o.place.button.append(button); while (!root.contains(button)) root = root.parentElement;
        return { root, above, own: true, mark, write, off() { word.off(); to.removeEventListener('focus', seen); button.remove(); } };
      }
      const root = node('div', { class: 'ui-voice' + (to.matches('textarea') ? ' ui-voice--tall' : '') }), line = node('div', { class: 'ui-voice__field' });
      to.replaceWith(root); line.append(to, button); root.append(line);
      return { root, above: root, mark, write, off() { word.off(); to.removeEventListener('focus', seen); root.replaceWith(to); } };
    }
    const root = node('div', { class: 'ui-voice' }, button); to.append(root);
    return { root, above: root, mark: () => null, write() {}, off() { root.remove(); } };
  }
