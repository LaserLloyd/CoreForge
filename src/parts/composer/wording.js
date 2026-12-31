  /* A word of an input method (Japanese, Chinese, Korean; on many phones every word) that is still being written in the field.
     then(): at once, or when that word has ended, and then behind it. Text put in meanwhile would take its place. */
  function wording(field) {
    let on = false, last = '', waits = [], look = 0;
    const seen = (e) => { last = field.value; if (e.type === 'compositionstart') on = true; else if (!e.isComposing) over(); };
    function over() {
      if (!on) return;
      on = false; global.clearInterval(look); const now = waits; waits = []; if (!now.length) return;
      // The input method may have marked the word: what comes now goes behind it.
      global.setTimeout(() => { const end = field.selectionEnd; if (end !== field.selectionStart) field.setSelectionRange(end, end); now.forEach((f) => f()); }, 0);
    }
    // An app that puts another text in the field, as for another conversation, ends the word without an event.
    const now = () => { if (on && field.value !== last) over(); return on; };
    const all = [['compositionstart', seen], ['input', seen], ['compositionend', over], ['blur', over]];
    all.forEach(([type, f]) => field.addEventListener(type, f));
    return { get on() { return now(); }, then(f) { if (!now()) { f(); return; } waits.push(f); global.clearInterval(look); look = global.setInterval(now, 100); }, off() { global.clearInterval(look); all.forEach(([type, f]) => field.removeEventListener(type, f)); } };
  }
