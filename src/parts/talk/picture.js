  /* ---- The film ---- */

  const colour = (name, or) => { const c = global.UITheme && global.UITheme.color ? global.UITheme.color(name) : ''; return c || or; };
  /* The canvas of a film: the characters in their circles, who speaks, and the words. */
  function painter(actors, [W, H], captions) {
    const canvas = doc.createElement('canvas'); canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'), n = actors.length, foot = captions ? H * .24 : H * .08, side = round(min(W / n * .86, (H - foot) * .86)), top = (H - foot - side) / 2 + H * .02;
    const paint = { ground: colour('--surface-0', 'black'), disc: colour('--surface-3', 'gray'), text: colour('--text-primary', 'white'), quiet: colour('--text-secondary', 'silver'), ring: colour('--border-strong', 'gray'), voice: colour('--accent', 'white') };
    const font = (px, bold) => (bold ? '600 ' : '') + round(px) + 'px ' + (global.getComputedStyle(doc.body).fontFamily || 'sans-serif');
    return { canvas, draw(dt, talking, line, now) {
      g.fillStyle = paint.ground; g.fillRect(0, 0, W, H);
      actors.forEach((a, i) => {
        const x = round(W / n * (i + .5) - side / 2), r = side / 2; g.save(); g.translate(x, top); g.save(); g.beginPath(); g.arc(r, r, r, 0, 7); g.clip(); g.fillStyle = paint.disc; g.fillRect(0, 0, side, side); a.draw(g, side, dt); g.restore();
        g.beginPath(); g.arc(r, r, r + side * .012, 0, 7); g.lineWidth = side * .014; g.strokeStyle = a === talking ? paint.voice : paint.ring; g.stroke(); g.restore();
      });
      if (!captions || !line) return; const size = H * .046, left = (words) => words.reduce((s, w) => s + g.measureText(w.text + ' ').width, 0); g.textBaseline = 'alphabetic'; let y = H - foot * .72;
      if (n > 1) { g.font = font(size * .72, true); g.fillStyle = paint.quiet; g.textAlign = 'center'; g.fillText(line.who, W / 2, y); y += size * 1.35; }
      /* The row that holds the word of the moment. */
      g.font = font(size); g.textAlign = 'left'; const rows = [[]]; line.words.forEach((w) => { const row = rows[rows.length - 1]; if (row.length && left(row.concat(w)) > W * .86) rows.push([w]); else row.push(w); });
      const row = rows.find((q) => q.length && q[q.length - 1].end >= now) || rows[rows.length - 1]; let x = (W - left(row)) / 2; row.forEach((w) => { g.fillStyle = w.start <= now ? paint.text : paint.quiet; g.fillText(w.text, x, y); x += g.measureText(w.text + ' ').width; });
    } };
  }

  /* film(seats, lines, options): the whole script as a video file. seats: { name: stage }; lines: [{ who, words, acts, length, buffer }]. It is recorded
     as it plays. Rejects with an AbortError when the signal says so. */
  async function film(seats, lines, { size, fps = 30, captions = true, signal, onProgress = () => {} } = {}) {
    const names = Object.keys(seats), sounding = lines.some((l) => l.buffer), [W, H] = (size || (names.length > 1 ? [1280, 720] : [1080, 1080])).map((v) => round(v) & ~1), type = UI.stage.sums.filmType(max(W, H), sounding); if (!type) throw new Error('this browser cannot record video');
    const actors = Object.fromEntries(names.map((n) => [n, seats[n].standIn()])), board = painter(Object.values(actors), [W, H], captions), LEAD = 500, GAP = 380; let at = LEAD;
    const cues = lines.flatMap((l) => { const start = at; at += l.length + GAP; return [{ at: start, line: l, start }].concat(l.acts.map((a) => ({ at: start + (l.words[a.at] ? l.words[a.at].end : 0), act: a, line: l }))); }).sort((a, b) => a.at - b.at), length = at + 500;
    let sound = null;
    if (sounding) {
      const ctx = UI.stage.sums.audioContext(); await ctx.resume(); const out = ctx.createMediaStreamDestination(); let zero = 0, sources = [];
      sound = { stream: out.stream, now: () => (ctx.currentTime - zero) * 1000, hold: () => ctx.suspend(), go: () => ctx.resume(), end() { sources.forEach((s) => { try { s.stop(); } catch (e) { /* it is over */ } }); }, start() { zero = ctx.currentTime; sources = cues.filter((c) => c.start !== undefined && c.line.buffer).map((c) => { const s = ctx.createBufferSource(); s.buffer = c.line.buffer; s.connect(out); s.start(zero + c.start / 1000); return s; }); } };
    }
    let next = 0, now = null, was = 0;
    const paint = (ms) => {
      while (next < cues.length && cues[next].at <= ms) {
        const c = cues[next++]; if (c.act) { names.forEach((n) => { if (c.act.who ? n === c.act.who : n !== c.line.who) actors[n].react(c.act.react); }); continue; }
        now = c; names.forEach((n, i) => { const a = actors[n], w = names.indexOf(c.line.who); if (n === c.line.who) { a.state('talking'); a.look(null); a.say({ words: c.line.words }); } else { a.state('listening'); a.look(Math.sign(w - i) * .7, 0); } });
      }
      const line = now && ms < now.start + now.line.length + GAP / 2 ? now : null, speaker = line && actors[line.line.who]; if (now && !line) actors[now.line.who].state('idle');
      if (speaker && line.line.buffer) speaker.level(line.line.loud[floor((ms - line.start) / 1000 * RATE)] || 0);
      board.draw(max(0, ms - was) / 1000, speaker, line && line.line, line ? ms - line.start : 0); was = ms; onProgress(clamp(ms / length), length / 1000);
    };
    const blob = await UI.stage.sums.tape(board.canvas, type[0], fps, length, paint, signal, sound); return { blob, type: blob.type, ext: type[1], seconds: length / 1000, sound: sounding };
  }
