  /* ---- The sound: whatever the app has, turned into a loudness ---- */

  /* One audio context for all, asleep while nobody listens. A phone stops it for a call or a locked screen: it is asked to go on
     about once a second, and at every press, because some browsers only allow it then. */
  let shared = null, users = 0, asked = -9;
  const rouse = () => { if (!shared || !users || shared.state === 'running' || shared.state === 'closed') return; const at = global.performance.now(); if (at - asked < 900) return; asked = at; try { Promise.resolve(shared.resume()).catch(() => {}); } catch (e) { /* later */ } };
  const press = () => { asked = -9e9; rouse(); };
  function audioContext() {
    if (!shared || shared.state === 'closed') {
      const A = global.AudioContext || global.webkitAudioContext; if (!A) throw new Error('no Web Audio here'); if (!shared) ['pointerdown', 'keydown', 'visibilitychange'].forEach((k) => doc.addEventListener(k, press, { capture: true, passive: true })); shared = new A();
    }
    return shared;
  }
  const rest = () => { if (shared && !users && shared.state !== 'closed') Promise.resolve(shared.suspend()).catch(() => {}); };
  /* For what plays through it itself: it stays awake until the function that this gives is called. */
  const borrowed = () => { let on = true; audioContext(); users++; asked = -9e9; rouse(); return () => { if (on) { on = false; users--; rest(); } }; };
  const held = (ctx) => ctx.state !== 'running' && ctx.state !== 'closed';
  const resume = (ctx) => { if (held(ctx)) Promise.resolve(ctx.resume()).catch(() => {}); };
  function meter(ctx) {
    const a = ctx.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = 0; const data = new Float32Array(a.fftSize);
    return { in: a, read() { a.getFloatTimeDomainData(data); let s = 0; for (let i = 0; i < data.length; i++) s += data[i] * data[i]; return min(1, Math.sqrt(s / data.length) * 3.2); } };
  }
  /* listen(source): { read() → 0 to 1, or null when it cannot hear it; node() → the sound itself, where there is one; time() in ms; end() }.
     It only listens in: the app's own sound is never re-routed, so it cannot go quiet because of us. */
  /* stir: called when a source that was surely silent may sound again. Without silent() nobody can know, and it has to be asked. */
  function listen(src, stir = () => {}) {
    if (!src) return null;
    if (typeof src === 'function') return { read: () => clamp(num(+src())), end() {} };
    if (typeof src.connect === 'function' && src.context) { const m = meter(src.context), ctx = src.context; src.connect(m.in); if (ctx.addEventListener) ctx.addEventListener('statechange', stir); return { silent: () => ctx.state !== 'running', read: () => (src.context.state === 'running' ? m.read() : 0), node: () => m.in, blocked: () => held(src.context), wake: () => resume(src.context), end() { if (ctx.removeEventListener) ctx.removeEventListener('statechange', stir); try { src.disconnect(m.in); } catch (e) { /* gone already */ } } }; }
    const stream = typeof src.getAudioTracks === 'function';
    if (!stream && typeof src.play !== 'function') return null;
    let m = null, from = null, own = null, track = null, dead = false, tries = 0, begun = 0, known = false;
    const drop = () => { if (m) { users--; rest(); } try { if (from) from.disconnect(); } catch (e) { /* gone already */ } if (own) own.getTracks().forEach((q) => q.stop()); m = from = own = track = null; tries = 0; known = false; begun = 0; };
    /* A call that plays in an element is its stream. mozCaptureStream is left alone: it can take the sound off the speaker. */
    const live = () => (stream ? src : src.srcObject && typeof src.srcObject.getAudioTracks === 'function' ? src.srcObject : null);
    const hook = () => {
      if (m || dead || tries > 4) return; let s = live(), mine = null;
      if (!s && !src.captureStream) { tries = 9; return; }
      try {
        if (!s) { tries++; s = mine = src.captureStream(); }
        const one = s.getAudioTracks().find((q) => q.readyState !== 'ended'); if (!one) return;
        const ctx = audioContext(); from = ctx.createMediaStreamSource(s); const n = meter(ctx); from.connect(n.in); m = n; own = mine; track = one; users++; asked = -9e9; rouse();
      } catch (e) { tries++; m = null; }
    };
    const again = () => { if (!dead) drop(); }, idle = () => setTimeout(() => { if (!sounds()) again(); }, 1000);
    if (!stream && src.addEventListener) { src.addEventListener('emptied', again); src.addEventListener('pause', idle); ['playing', 'volumechange'].forEach((type) => src.addEventListener(type, stir)); }        // another sound in the same element; and silence lets go of the audio hardware, also in a hidden tab
    const sounds = () => !src.paused && !src.ended && !src.muted && src.readyState > 2;
    /* No way in (Safari, Firefox, or a sound from another site): while it plays, a made-up murmur moves the mouth. */
    const murmur = () => { const s = num(src.currentTime); return clamp(.5 + .42 * sin(s * 17.3) + .3 * sin(s * 7.1 + 1) - (sin(s * 1.9) > .82 ? 1 : 0)); };
    return {
      silent: () => !stream && !sounds(),
      read() {
        if (!stream && !sounds()) return 0;
        if (track && track.readyState === 'ended') drop();                                         // played to its end and started again
        hook(); if (m) rouse(); const on = m && shared.state === 'running';
        if (live()) return on ? m.read() : 0;
        if (!on) return murmur();
        const v = m.read(); if (v > .002) known = true; if (known) return v;
        if (!begun) begun = num(src.currentTime) + .001; return num(src.currentTime) - begun > 1.5 ? murmur() : v;                       // never a sound in it: the browser keeps it to itself
      },
      node: () => (m ? m.in : null),
      /* In a tap: a context made now may run at once. An element is heard by itself, so it never counts as blocked. */
      wake: () => { if (!dead && (live() || src.captureStream)) resume(audioContext()); },
      /* The element's own time is the clock of a plan. A stream, or an element still at the end of the last sound, counts from now. */
      time: stream ? null : () => { let from0 = src.ended || src.srcObject || src.duration === Infinity ? num(src.currentTime) : 0; return () => { const at = num(src.currentTime); if (at < from0) from0 = 0; return (at - from0) * 1000; }; },
      end() { if (dead) return; dead = true; if (!stream && src.removeEventListener) { src.removeEventListener('emptied', again); src.removeEventListener('pause', idle); ['playing', 'volumechange'].forEach((type) => src.removeEventListener(type, stir)); } drop(); }
    };
  }
