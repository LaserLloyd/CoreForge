  /* ---- The score of a sentence: which of its sounds the mouth plays ----
     Nobody shapes every sound. score(keys, words) reads the sounds of a sentence once and writes down the few movements there are, in ms:
       moves    [{ from, at, long, sound, size }]   the vowels that count, larger where the word is stressed, and a few consonants that show
       shuts    [{ from, to }]                p, b and m
       accents  [{ at, size, brows }]         the words the head and the brows underline
       phrases  [{ from, to }]                from silence to silence */
  const VOWEL = { aa: 1, E: .78, I: .6, O: .85, U: .62, ih: .6, ee: .6, oh: .85, ou: .62, open: 1, wide: .75, round: .8 };
  const LIGHT = new Set('a an the of to and or but is are was were be been am it its i you he she we they me my your his her our their in on at for with from by as that this these so do did does have has had will would can could if then than there'.split(' '));
  function score(keys, words = null) {
    const P = PACE.speech, H = PACE.shut.hold.map((v) => v * 1000), moves = [], ready = [], shuts = [], accents = [], phrases = [], named = (k) => k[2] || k[1], sounds = keys.map((k, i) => ({ at: k[0], long: i + 1 < keys.length ? keys[i + 1][0] - k[0] : 0, sound: named(k), quiet: k[1] === 'closed' && !/^(PP|closed)$/.test(named(k)) })).filter((s) => s.long > 0 || s.quiet);
    let phrase = null; sounds.forEach((s, i) => { if (s.quiet && (s.long >= P.pause * 1000 || i === sounds.length - 1)) { if (phrase) phrase.to = s.at; phrase = null; } else if (!phrase && !s.quiet) { phrase = { from: s.at, to: s.at + s.long }; phrases.push(phrase); } else if (phrase && !s.quiet) phrase.to = s.at + s.long; });
    /* How much a word counts. Without words every vowel counts by its length. */
    const list = (words || []).filter((w) => plain(w) && num(w.end) > num(w.start)).map((w) => { const t = String(w.text || ''), bare = t.toLowerCase().replace(/[^\p{L}\p{N}']/gu, ''); return { from: num(w.start), to: num(w.end), count: bare ? (LIGHT.has(bare) ? .35 : clamp(.72 + bare.length * .03 + (/!/.test(t) ? .15 : 0), 0, 1.1)) : 0, best: null }; });
    const wordAt = (t) => list.find((w) => t >= w.from - 20 && t < w.to + 20), vowels = [];
    sounds.forEach((s, i) => {
      if (s.sound === 'PP' || s.sound === 'closed') { if (s.quiet) return; const hold = clamp(s.long * .8, H[0], H[1]), from = s.at, last = shuts[shuts.length - 1]; if (last && from - last.to < 50) last.to = from + hold; else shuts.push({ from, to: from + hold }); return; }
      if (!own(VOWEL, s.sound)) { const near = [sounds[i - 1], sounds[i + 1]].some((o) => o && own(VOWEL, o.sound) && o.long > 60); if ((s.sound === 'FF' && s.long > 45) || (/^(CH|SS)$/.test(s.sound) && s.long > (near ? 105 : 80))) moves.push({ from: s.at, at: s.at + s.long * .4, long: s.long, sound: s.sound, size: .8, count: s.sound === 'FF' ? 1.2 : .4 }); return; }
      const before = sounds[i - 1], after = sounds[i + 1]; if (/^[UI]$/.test(s.sound) && s.long < 90 && after && own(VOWEL, after.sound) && !(before && own(VOWEL, before.sound))) { s.glide = true; if (s.sound === 'U' && phrases.some((f) => f.from === s.at)) ready.push({ from: s.at - 105, at: s.at - 30, long: s.long + 60, sound: 'U', size: .9, count: .5 }); return; }        // the w of "was", the y of "you": the vowel after it counts; a sentence that begins with a w has the lips ready before it
      if (before && own(VOWEL, before.sound) && !before.glide && s.long < 95) { if (vowels.length) vowels[vowels.length - 1].long += s.long * .5; return; }        // the end of "ay", "ow"
      const w = wordAt(s.at + s.long * .4), first = phrases.some((f) => s.at >= f.from && s.at < f.from + 260) ? 1.25 : 1, v = { from: s.at, at: s.at + s.long * .4, long: s.long, sound: s.sound, count: VOWEL[s.sound] ** .5 * clamp(s.long / 105, .7, 1.2) * (w ? w.count : .75) * first, w };          // the beginning of a phrase is never mumbled
      vowels.push(v); if (w && (!w.best || v.count > w.best.count)) w.best = v;
    });
    vowels.forEach((v) => { if (v.w && v.w.best !== v) v.count *= .55; v.size = P.small + P.stress * clamp(v.count, 0, 1.1); if (/^(U|O|ou|oh)$/.test(v.sound) && v.count < .22) { v.sound = 'E'; v.size *= .75; } moves.push(v); });          // a weak "was" or "to" is no pucker
    /* The strongest first; what comes too close to one that is there already is left out, unless the lips shut between them. */
    const kept = []; moves.sort((a, b) => b.count - a.count).forEach((m) => { if (kept.every((o) => { const gap = abs(o.at - m.at), split = shuts.some((s) => s.from > min(o.at, m.at) && s.to < max(o.at, m.at)); return gap >= P.apart * 1000 * (split || m.sound === 'FF' || o.sound === 'FF' ? .55 : 1); })) kept.push(m); });
    kept.push(...ready); kept.sort((a, b) => a.at - b.at);
    /* Underlined words: the first strong one of a phrase, then no more than one a second. */
    phrases.forEach((f) => { let last = -1e9; const here = kept.filter((m) => own(VOWEL, m.sound) && m.at >= f.from && m.at <= f.to), top = max(0, ...here.map((m) => m.count)); here.forEach((m) => { if (m.count >= max(.62, top * .8) && m.at - last >= PACE.accent.apart * 1000) { accents.push({ at: m.at, size: clamp(m.count) }); last = m.at; } }); });
    return { moves: kept.map(({ from, at, long, sound, size }) => ({ from, at, long, sound, size })), shuts, accents, phrases };
  }

  /* The mouth as something with weight. aim is where it should be: { sound, size }, or nothing for a closed one. Lips and jaw go there on springs of
     their own, so one movement flows into the next. step(dt, aim, volume) → { lips: { sound: share }, jaw }. */
  function mouthOf() {
    const share = {}, jaw = { x: 0, v: 0 }, spring = (s, to, dt, span) => { const w = 3.9 / span; s.v += (w * w * (to - s.x) - 2 * w * s.v) * dt; s.x += s.v * dt; };
    return {
      step(dt, aim, volume = 1, span = 0) {
        const P = PACE.speech, sound = aim ? aim.sound : 'closed'; if (!share[sound]) share[sound] = { x: 0, v: 0 }; const lips = {}; let all = 0;
        for (const k of Object.keys(share)) { spring(share[k], k === sound ? 1 : 0, dt, span || P.lips); if (k !== sound && share[k].x < .004 && abs(share[k].v) < .1) { delete share[k]; continue; } lips[k] = max(0, share[k].x); all += lips[k]; }
        for (const k in lips) lips[k] /= all || 1;
        spring(jaw, aim ? num((LOOKS[aim.sound] || LOOKS.DD)[0]) * aim.size * (P.quiet + P.loud * volume) : 0, dt, span || P.jaw); return { lips, jaw: max(0, jaw.x) };
      },
      reset() { Object.keys(share).forEach((k) => delete share[k]); jaw.x = jaw.v = 0; }
    };
  }
  /* What the mouth aims at, and how far the lips are shut, at a moment of a score. The aim is ahead of the sound, the shutting is with it. */
  function aimAt({ moves, phrases }, at) {
    const P = PACE.speech, t = at + P.lead * 1000, f = phrases.find((x) => t >= x.from - 40 && at < x.to + 30); if (!f) return phrases.some((x) => at >= x.to && at < x.to + P.wait * 1000) ? { sound: 'DD', size: .3 } : null; let m = null; for (const x of moves) { if (x.at - x.long * .4 > t) break; m = x; } if (!m || m.at < f.from - 200) return { sound: 'DD', size: .5 };
    const over = clamp((t - m.at - m.long * .55 - 40) / (P.fall * 1000)); const next = moves[moves.indexOf(m) + 1], near = next && next.at - m.at < 420 ? next : null, dip = near && t > m.at ? P.dip * sin(PI * clamp((t - m.at) / (near.at - near.long * .4 - m.at))) : 0;        // between two sounds the mouth gives way a little, also when they are the same
    return { sound: m.sound, size: m.size * (1 - (1 - P.relax) * over) * (1 - dip) };
  }
  function shutAt({ shuts }, at) {
    const S = PACE.shut; let most = 0, press = 0; for (let i = 0; i < shuts.length; i++) { const s = shuts[i], way = (o, ms) => ms * (o && min(abs(o.from - s.to), abs(s.from - o.to)) < S.near * 1000 ? 850 : 1000), close = way(shuts[i - 1], S.close), open = way(shuts[i + 1], S.open); if (at < s.from - S.close * 1000) break; if (at > s.to + open) continue; most = max(most, at < s.from ? smooth(clamp(1 - (s.from - at) / close)) : at <= s.to ? 1 : 1 - smooth(clamp((at - s.to) / open))); if (at >= s.from && at <= s.to) press = S.press * sin(PI * clamp((at - s.from) / (s.to - s.from))); } return [most, press];
  }
  /* A dip of the head and a lift of the brows around the stressed words, and the sinking at the end of a phrase. Both 0 to about .5. */
  function underline({ accents, phrases }, at, brow) {
    const A = PACE.accent, bump = (t, up, high, down) => (t < -up || t > high + down ? 0 : t < 0 ? eased(1 + t / up) : t < high ? 1 : 1 - eased((t - high) / down)); let nod = 0, lift = 0;
    accents.forEach((a, i) => { const t = (at - a.at) / 1000; if (abs(t) > 1.2) return; nod = max(nod, (A.nod[0] + (A.nod[1] - A.nod[0]) * a.size) * bump(t, A.down, .04, A.up)); if (brow(i) < A.brows) lift = max(lift, A.lift * bump(t + A.before - A.rise, A.rise, A.high + A.before - A.rise, A.fall)); });
    phrases.forEach((f) => { nod = max(nod, PACE.phrase.settle * bump((at - f.to) / 1000 - .12, .3, .12, .7)); }); return [nod, lift];
  }
