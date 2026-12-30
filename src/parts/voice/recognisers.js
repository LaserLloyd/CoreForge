  /* ---- Recognisers: what makes words of the sound ----
     The app's own: transcribe(file, { signal, language, seconds }) gives the text, or one text after another, each being all words so
     far. With fn.live it is called when listening begins and gets the pieces as they come. With fn.own it has the microphone itself. */

  /* A row that is filled at one end and read at the other, as often as one likes. */
  function row() {
    const parts = []; let over = false, bad = null, waiting = [];
    const stir = () => { const w = waiting; waiting = []; w.forEach((f) => f()); };
    return { parts, add(p) { parts.push(p); stir(); }, end() { over = true; stir(); }, fail(e) { bad = e; stir(); },
      async *[Symbol.asyncIterator]() { for (let i = 0; ; i++) { while (i >= parts.length) { if (bad) throw bad; if (over) return; await new Promise((ok) => waiting.push(ok)); } yield parts[i]; } } };
  }

  /* Scripts without blanks between words, and signs that stand close to what is before or after them. */
  const CLOSE = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Thai}\\p{Script=Lao}\\p{Script=Khmer}\\p{Script=Myanmar}\\u3000-\\u303f\\uff00-\\uffef';
  const AFTER = new RegExp('[\\s(\\[{«“‘"\'/@#¿¡' + CLOSE + ']$', 'u'), BEFORE = new RegExp('^[\\s.,;:!?…)\\]}»”’%،؛؟' + CLOSE + ']', 'u');
  const gap = (before, text) => (before && text && !AFTER.test(before) && !BEFORE.test(text) ? ' ' : '');
  const glue = (a, b) => a + gap(a, b) + b;

  /* post(address, options): sends the recording to a server as a form, the way most speech servers take it. */
  function post(address, options = {}) {
    const o = Object.assign({ field: 'file', fields: {}, method: 'POST', credentials: 'same-origin' }, options);
    return async (file, { signal, language }) => {
      const body = new FormData(); body.append(o.field, file, file.name);
      Object.entries(Object.assign({ language: language.split('-')[0] }, o.fields)).forEach(([k, v]) => { if (v !== null && v !== undefined) body.append(k, v); });
      const answer = await global.fetch(address, { method: o.method, credentials: o.credentials, headers: typeof o.headers === 'function' ? await o.headers() : o.headers, body, signal });
      if (!answer.ok) throw Object.assign(new Error('The server answered ' + answer.status), { status: answer.status, answer });
      if (o.read) return o.read(answer);
      return /json/.test(answer.headers.get('content-type')) ? (await answer.json()).text : answer.text();
    };
  }

  /* browser(): the browser's own speech recognition, or null where it has none. It listens by itself and ends whenever it likes, so it is
     started again until the person is done. */
  const WRONG = { 'not-allowed': 'NotAllowedError', 'audio-capture': 'NotFoundError' };
  function browser({ local = false } = {}) {
    const R = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!R || (local && !('processLocally' in R.prototype))) return null;
    const listen = (sound, { signal, language, opened, heard }) => {
      const out = row(); let rec = null, had = '', got = '', over = false, bad = null;
      const quit = (how) => { over = true; if (rec) rec[how](); else out.end(); };
      const go = () => {
        if (over) { out.end(); return; }
        rec = new R(); rec.lang = language; rec.continuous = true; rec.interimResults = true; if (local) rec.processLocally = true;
        rec.onstart = opened; rec.onspeechstart = heard;
        rec.onresult = (e) => { got = [...e.results].map((r) => r[0].transcript).join('').trim(); heard(); out.add(glue(had, got)); };
        rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') bad = Object.assign(new Error('Speech recognition: ' + e.error), { name: WRONG[e.error] || 'Error' }); };
        rec.onend = () => { rec = null; had = glue(had, got); got = ''; if (bad) out.fail(bad); else if (over) out.end(); else global.setTimeout(go, 120); };
        rec.start();
      };
      try { go(); } catch (e) { out.fail(e); }
      (async () => { for await (const piece of sound) void piece; quit('stop'); })();
      signal.addEventListener('abort', () => quit('abort'), { once: true });
      return out;
    };
    return Object.assign(listen, { live: true, own: true });
  }
