  /* ---- The browser's own voice ---- */

  /* So long, in ms, a voice may take to begin. One on the device begins within half a second, one that is fetched within about one; on a device without a place for
     sound it may never begin and never say so, and a face that is still for longer than this looks broken. */
  const BEGIN = 2000;

  /* aloud(text, options): the device reads the text out. It tells nobody what it sounds like, only (with most voices) which word it
     has reached; so the mouth follows a plan of the words, and each word it reaches sets the plan right.
     { words, clock() in ms, started, done, stop() }. `started` says no when there is no voice to be had. */
  function aloud(text, o = {}) {
    const speech = global.speechSynthesis, pace = 2.75 * clamp(num(o.rate, 1), .3, 3), p = pacer({ pace, behind: Infinity }), words = p.add(text, 0).concat(p.end(0)); let from = 0; words.forEach((w) => { const i = text.indexOf(w.text, from); w.char = i < 0 ? from : i; from = w.char + w.text.length; });
    let late = 0, at = 0, since = 0, speed = 1, begun = false, over = false, limit = Infinity, onBegin, onOver; const started = new Promise((ok) => { onBegin = ok; }), done = new Promise((ok) => { onOver = ok; }), now = () => global.performance.now();
    const end = (why) => { if (over) return; over = true; global.clearTimeout(late); onBegin(begun); onOver(why); };
    /* Without a word from the voice for a while the plan goes on, but not far ahead of what is known. */
    const clock = () => (begun ? min(at + (now() - since) * speed, limit) : -1);
    if (!speech || !global.SpeechSynthesisUtterance) { end('none'); return { words, clock, started, done, stop() {} }; }
    const u = new global.SpeechSynthesisUtterance(text); ['voice', 'rate', 'pitch', 'volume', 'lang'].forEach((k) => { if (o[k] !== undefined && o[k] !== null) u[k] = o[k]; }); if (!u.lang && doc.documentElement.lang) u.lang = doc.documentElement.lang;
    u.onstart = () => { if (over) return; global.clearTimeout(late); begun = true; since = now(); onBegin(true); };
    u.onboundary = (e) => {
      if (e.name && e.name !== 'word') return; const n = words.findIndex((w, i) => e.charIndex >= w.char && (i + 1 === words.length || e.charIndex < words[i + 1].char)); if (n < 0) return; if (!begun) u.onstart();
      const t = now(), was = at, to = words[n].start; if (to > was && t - since > 60) speed = clamp(speed * .6 + (to - was) / (t - since) * .4, .5, 2); at = to; since = t; limit = words[min(n + 2, words.length - 1)].end;
    };
    u.onend = () => end('end'); u.onerror = (e) => end(e.error === 'canceled' || e.error === 'interrupted' ? 'stopped' : e.error || 'failed');
    speech.cancel(); speech.speak(u); late = global.setTimeout(() => { end('late'); speech.cancel(); }, BEGIN);          // cancelled, or it would begin over the silent reading
    return { words, clock, started, done, stop() { if (over) return; end('stopped'); speech.cancel(); }, keep: u };            // some browsers drop an utterance nobody holds, and its events with it
  }
