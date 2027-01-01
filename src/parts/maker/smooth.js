  /* ---- The last step: from drawn faces to a mouth that moves without a jump ----
     A source of pictures between, one shape for all: { state(signal) → { ready, minutes, text, command, get(onStep, signal) }, make({ rig, all, onStep, signal }) →
     { strips, images, notes } }. An app may bring its own as the option `between`; a workflow server has one through its painter. */

  /* By the interpolation nodes of a workflow server. */
  const pairsOf = (painter) => ({
    async state(signal) { try { this.nets = await painter.between.nets(signal); return { ready: true, minutes: 0 }; } catch (e) { if (signal && signal.aborted) throw e; return { ready: false, text: e.text || e.message }; } },
    make({ all, onStep, signal }) { return stripsFrom(all, { pair: painter.between.pair, nets: this.nets, onStep, signal }); }
  });

  /* smoother(o): o lends it the tool: { say, btn, source(), all(), changed() }. all() is the character with every face by its own name, and `sign`, which is another as
     soon as a picture or a point is another: strips belong to one sign. */
  function smoother(o) {
    const { say, btn } = o, el = node('div', { class: 'ui-maker__talks', hidden: true }), bar = node('progress', { class: 'ui-progress', max: '1', value: '0' }), line = node('p', { role: 'status' }); let made = null, run = null, over = false;
    const show = (text, more = [], working) => { el.hidden = !text; line.textContent = text || ''; bar.hidden = !working; el.replaceChildren(line, bar, ...more.filter(Boolean)); };
    const reason = (e) => (e && e.uiWord ? say(e.uiWord) : (e && (e.text || e.message)) || String(e));
    async function start() {
      stop(); const mine = run = new AbortController(), { signal } = mine, source = o.source(), all = o.all(), here = () => run === mine && !over; if (!all || !source) { run = null; show(''); return false; }
      try {
        const s = await source.state(signal); if (!here()) return false;
        if (!s.ready) { show(s.text, [s.command && node('code', { class: 'ui-maker__command' }, s.command), s.license && node('p', { class: 'ui-maker__hint' }, s.license), s.get && btn('fetchNets', () => fetchNets(s), { class: 'ui-btn ui-btn--primary' }), s.command && !s.get && btn('lookAgain', () => start(), { class: 'ui-btn ui-btn--sm' })]); return false; }
        /* How long: as the source said, and from the second way on as this computer does it. */
        const began = global.performance.now(), left = (done, count) => max(1, round((global.performance.now() - began) / done * (count - done) / 60000));
        const words = (done, count) => say('smoothing', { done, count: count || '…' }) + (done > 1 ? ' ' + say('takesMore', { minutes: left(done, count) }) : s.minutes ? ' ' + say('takes', { minutes: s.minutes }) : ''), onStep = (done, count) => { if (here()) { bar.max = count || 1; bar.value = done; line.textContent = words(done, count); } };
        show(words(0, 0), [btn('stop', () => { stop(); again(); o.moved(); }, { class: 'ui-btn ui-btn--sm' })], true); const got = await source.make({ rig: all.rig, all, onStep, signal }); if (!here()) return false;
        if (!got) throw fault('smoothNone'); made = Object.assign({ sign: all.sign }, got); show(''); o.changed(); return true;
      } catch (e) { if (here() && !signal.aborted) show(say('smoothFailed', { why: reason(e) }), [btn('smoothAgain', () => start(), { class: 'ui-btn ui-btn--sm' })]); return false; } finally { if (run === mine) { run = null; o.moved(); } }
    }
    async function fetchNets(s) {
      stop(); const mine = run = new AbortController(), here = () => run === mine && !over; show(say('fetching', { done: 0 }), [btn('stop', () => { stop(); start(); }, { class: 'ui-btn ui-btn--sm' })], true);
      try { await s.get((done, count) => { if (here()) { bar.max = count || 1; bar.value = done; line.textContent = say('fetching', { done: round(done / (count || 1) * 100) }); } }, mine.signal); if (here()) { run = null; return start(); } } catch (e) { if (here() && !mine.signal.aborted) show(say('smoothFailed', { why: reason(e) }), [btn('smoothAgain', () => start(), { class: 'ui-btn ui-btn--sm' })]); } finally { if (run === mine) run = null; } return false;
    }
    const again = () => { if (o.source()) show(say('smoothOffer'), [btn('smoothAgain', () => start(), { class: 'ui-btn ui-btn--sm' })]); else show(''); };
    function stop() { if (run) run.abort(); run = null; }
    return {
      el, start, stop, get busy() { return !!run; }, get whole() { return !!made; }, get notes() { return made ? made.notes : []; }, clear() { stop(); made = null; show(''); },
      /* The frames of a character that was there already, or that lie elsewhere now. They stay until its mouth is drawn anew. */
      keep(got) { made = got ? { kept: true, sign: '', strips: got.strips, images: got.images, notes: [] } : null; }, has: (k) => !!made && !!made.strips[k] && (made.kept ? !o.outdated() : true),
      shift(s, dx, dy) { if (!made) return; made = Object.assign({}, made, { kept: true, strips: Object.fromEntries(Object.entries(made.strips).map(([k, t]) => [k, Object.assign({}, t, { at: [t.at[0] * s + dx, t.at[1] * s + dy, t.at[2] * s, t.at[3] * s] })])) }); }, destroy() { over = true; stop(); },
      /* Into the character, when they belong to these very faces. The faces they stand for go. Another face or point: they are offered anew. */
      into(rig, sign) {
        if (!made) return rig; if (made.kept ? o.outdated() : made.sign !== sign) { made = null; if (!run) again(); return rig; } const face = rig.parts[0].art.face, gone = { mouth: 'mouth', lids: 'eyes' };
        face.strips = made.strips; Object.keys(gone).forEach((k) => { if (!made.strips[k] || !face.takes || !face.takes[gone[k]]) return; Object.values(face.takes[gone[k]]).forEach((t) => { delete rig.images[t.image]; }); delete face.takes[gone[k]]; });
        const looks = (face.takes && face.takes.looks) || {}; if (made.strips.happy) ['happy', 'laugh'].forEach((k) => { if (looks[k]) { delete rig.images[looks[k].image]; delete looks[k]; } }); Object.assign(rig.images, made.images); return rig;
      }
    };
  }
