  /* ---- The mouth ---- */

  /* The fifteen mouth shapes speech engines name, VRM's five vowels and Azure's numbers. */
  const VISEMES = {
    sil: 'closed', PP: 'closed', FF: 'teeth', TH: 'small', DD: 'small', kk: 'small', CH: 'round', SS: 'teeth', nn: 'small', RR: 'round', aa: 'open', E: 'wide', I: 'wide', O: 'round', U: 'round',
    ih: 'wide', ou: 'round', ee: 'wide', oh: 'round'
  };
  const AZURE = ['sil', 'aa', 'aa', 'O', 'E', 'RR', 'I', 'U', 'O', 'aa', 'O', 'aa', 'kk', 'RR', 'nn', 'SS', 'CH', 'TH', 'FF', 'DD', 'kk', 'PP'];
  const LETTERS = { a: 'aa', e: 'E', i: 'I', o: 'O', u: 'U', y: 'I', w: 'U', q: 'U', m: 'PP', b: 'PP', p: 'PP', f: 'FF', v: 'FF', s: 'SS', z: 'SS', c: 'SS', x: 'SS', r: 'RR' };
  const shapeOf = (v) => { const k = typeof v === 'number' ? AZURE[v] : v; return own(VISEMES, k) ? VISEMES[k] : SHAPES.indexOf(k) >= 0 ? k : 'closed'; };
  /* What a rig without that mouth shows instead. */
  const INSTEAD = { closed: ['smile', 'frown'], smile: ['closed'], frown: ['closed'], small: ['open', 'wide'], open: ['wide', 'small'], wide: ['open', 'small'], round: ['small', 'open'], teeth: ['small', 'closed'] };

  /* plan({ visemes: [[ms, name]], words: [{ text, start, end }] }): the mouths of one utterance, in ms. */
  function plan(given) {
    const out = [];
    if (Array.isArray(given.visemes) && given.visemes.length) given.visemes.forEach((v) => { const at = Array.isArray(v) ? v : [v.at !== undefined ? v.at : v.start, v.viseme !== undefined ? v.viseme : v.id]; if (num(at[0], -1) >= 0) out.push([at[0], shapeOf(at[1])]); });
    else (Array.isArray(given.words) ? given.words : []).forEach((w) => {
      const a = num(w.start), b = max(num(w.end, a), a), letters = String(w.text || '').toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '');
      const seq = []; [...letters].forEach((c, i) => { const s = own(LETTERS, c) ? shapeOf(LETTERS[c]) : c < '\u0250' && !(c >= '0' && c <= '9') ? 'small' : i % 2 ? 'small' : 'open'; if (seq[seq.length - 1] !== s) seq.push(s); });
      seq.forEach((s, i) => out.push([a + ((b - a) * i) / seq.length, s])); out.push([b, 'closed']);
    });
    return out.sort((x, y) => x[0] - y[0]);
  }

  /* Text as it arrives, cut anywhere, to words with times for plan(). A word counts once something ends it; the scripts written
     without spaces give a beat for each character. Stops make pauses. */
  const UNSPACED = /[\p{scx=Han}\p{scx=Hira}\p{scx=Kana}\p{scx=Thai}\p{scx=Laoo}\p{scx=Khmr}\p{scx=Mymr}]/u;
  const CUTS = /[、。，．！？；：｡､។။၊]/, LONG = /[.!?…。．！？｡؟۔।॥។။]/, SHORT = /[,;:，、；：､،؛၊]/;
  /* pacer({ pace, behind }): add(chunk, now, fresh) and end(now, fresh) give the new words. Times are ms on the caller's clock;
     fresh says that what was planned before is no longer being spoken. */
  function pacer(o = {}) {
    const unit = 1000 / (num(o.pace) > 0 ? o.pace : 2.5), behind = o.behind >= 0 ? o.behind : 3000;
    let word = '', half = '', said = 0, free = 0, out = [];
    const pause = (beats) => { free = max(free, said + beats * unit); };
    // What would start too late is left out, so a fast stream is skimmed and the mouth does not trail far behind.
    const put = (text, now, beats, open) => { const start = max(now, free); if (start - now > behind) return; const long = min(1200, beats * unit); out.push({ text, start, end: start + long * open }); said = free = start + long; };
    const close = (now) => {
      if (!word) return; const w = word, n = (w.match(/[\p{L}\p{N}]/gu) || []).length, after = w.match(/[^\p{L}\p{N}\p{M}]*$/u)[0]; word = '';
      if (n) put(w, now, clamp(n / 5, .6, 3), .85);
      if (LONG.test(after)) pause(1.25); else if (SHORT.test(after)) pause(.6);
    };
    const taken = () => { const got = out; out = []; return got; };
    return {
      add(chunk, now = 0, fresh = false) {
        if (fresh) said = free = min(free, now);
        let text = half + chunk; half = /[\ud800-\udbff]$/.test(text) ? text.slice(-1) : ''; if (half) text = text.slice(0, -1);
        for (const c of text) {
          if (/\s/.test(c)) { close(now); if (c === '\n') pause(1.25); }
          else if (CUTS.test(c)) { close(now); word = c; close(now); }
          else if (UNSPACED.test(c) && /[\p{L}\p{N}]/u.test(c)) { close(now); put(c, now, .5, .55); }
          else { word += c; if (word.length > 200) word = word.slice(0, 40) + word.slice(-8); }      // no word lasts longer for being longer
        }
        return taken();
      },
      end(now = 0, fresh = false) { if (fresh) said = free = min(free, now); half = ''; close(now); return taken(); }
    };
  }
