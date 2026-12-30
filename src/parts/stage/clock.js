  /* ---- One clock for every character on the page ---- */

  const cast = new Set(); let frame = 0, before = 0, later = 0, beating = false;
  /* Each says in how many ms it wants to be asked again; Infinity is a character at rest, which wakes the page itself. When none is
     in a hurry a timer comes straight here: asking for a frame only to find out that it is not yet time costs as much as a drawing. */
  const wish = (n) => (n === Infinity ? n : num(n));
  function beatAll(at) {
    frame = 0; beating = true; const dt = before ? max(0, at - before) / 1000 : 0; before = max(before, at); let soon = Infinity;
    cast.forEach((s) => { try { soon = min(soon, wish(s(dt, at))); } catch (e) { soon = 0; if (!s.said) { s.said = true; global.console.error(e); } } });       // one of them must not stop the others
    beating = false;
    if (!cast.size || doc.hidden || soon === Infinity) before = 0;
    else if (soon > 34) later = global.setTimeout(() => { later = 0; beatAll(global.performance.now()); }, soon - 2);
    else frame = global.requestAnimationFrame(beatAll);
  }
  const wake = () => { if (beating) return; if (later) { global.clearTimeout(later); later = 0; if (cast.size) { frame = global.requestAnimationFrame(beatAll); return; } } if (!frame && cast.size && !doc.hidden) { before = 0; frame = global.requestAnimationFrame(beatAll); } };
  /* A hidden tab does nothing at all, and its time is not made up for. How long it was hidden is kept for those who step by hand. */
  let hiddenAt = doc.hidden ? global.performance.now() : 0, hiddenFor = 0; const hiddenMs = () => hiddenFor + (hiddenAt ? global.performance.now() - hiddenAt : 0);
  doc.addEventListener('visibilitychange', () => {
    if (!doc.hidden) { hiddenFor = hiddenMs(); hiddenAt = 0; wake(); return; }
    hiddenAt = hiddenAt || global.performance.now(); before = 0; if (later) { global.clearTimeout(later); later = 0; } if (frame) { global.cancelAnimationFrame(frame); frame = 0; }
  });
  /* stage.clock(): one time for several characters, which the app can stop and step. While it plays it is one member of the
     page's clock, so they are drawn in the same frame, and a hidden page rests it like any other. */
  const clocks = new WeakMap();
  function sharedClock() {
    const members = new Set(); let now = 0, playing = true, restAt = 0, restHid = 0;
    /* With every character at rest nothing beats, but the time of the clock goes on, as it does while they are drawn. */
    const rested = () => (restAt && playing ? max(0, global.performance.now() - restAt - (hiddenMs() - restHid)) : 0), settle = () => { now += rested(); restAt = 0; }, lie = () => { restAt = global.performance.now(); restHid = hiddenMs(); };
    const each = (fn) => { let soon = Infinity; members.forEach((m) => { try { soon = min(soon, wish(fn(m))); } catch (e) { if (!m.said) { m.said = true; global.console.error(e); } } }); return soon; };
    const beat = (dt, at) => { if (restAt) settle(); else now += clamp(num(dt), 0, .5) * 1000; const soon = each((m) => m.frame(dt, at)); if (soon === Infinity) lie(); return soon; };
    const sync = () => { if (playing && members.size) { cast.add(beat); wake(); } else cast.delete(beat); };
    const clock = {
      get now() { return now + rested(); }, get playing() { return playing; },
      play() { playing = true; sync(); return clock; }, pause() { settle(); playing = false; sync(); return clock; },
      step(ms) { const by = num(ms); if (by > 0) { const rests = restAt && playing; settle(); if (rests) lie(); now += by; each((m) => m.step(by)); } return clock; }
    };
    clocks.set(clock, (frame, step) => { const m = { frame, step }; members.add(m); sync(); return () => { members.delete(m); sync(); }; });
    return clock;
  }
  const lessMotion = () => doc.documentElement.dataset.motion === 'reduce' || (!!global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
