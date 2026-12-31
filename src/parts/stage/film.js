  /* ---- A canvas as a video file, recorded as it plays ---- */

  // H.264 by level: 4.0 holds pictures up to about 1440 by 1440, 5.1 the larger ones. The last names are the codecs for sound beside it.
  const FILMS = [['video/mp4;codecs=avc1.42E028', 'mp4', 1440, 'mp4a.40.2', 'opus'], ['video/mp4;codecs=avc1.42E033', 'mp4', 0, 'mp4a.40.2', 'opus'], ['video/webm;codecs=vp9', 'webm', 0, 'opus'], ['video/webm;codecs=vp8', 'webm', 0, 'opus']];
  const SMALL = 160;
  /* [type, ending] of what this browser records, or null. */
  function filmType(side = 0, sound = false) {
    const R = global.MediaRecorder; if (!R || !global.HTMLCanvasElement.prototype.captureStream) return null;
    // A graphics card's H.264 encoder takes no picture under about 145 dots and then records nothing at all
    // (seen at 128 and 144 on Windows), so a picture that small is WebM where the browser has it.
    const order = side && side < SMALL ? FILMS.filter((f) => f[1] === 'webm').concat(FILMS.filter((f) => f[1] !== 'webm')) : FILMS;
    for (const [type, ext, most, ...voices] of order) for (const t of sound ? voices.map((v) => type + ',' + v) : [type]) if (side <= (most || side) && R.isTypeSupported(t)) return [t, ext];
    return null;
  }
  const stopped = () => Object.assign(new Error('stopped'), { name: 'AbortError' });
  /* paint(ms) draws the moment on the canvas. A page that is put away draws nothing, so the recording waits for it. sound, where there is
     any: { stream, start(), hold(), go(), now() in ms, end() }; then the picture goes by its clock. */
  function tape(canvas, type, fps, length, paint, signal, sound) {
    return new Promise((ok, no) => {
      if (signal && signal.aborted) throw stopped();
      paint(0);
      const stream = canvas.captureStream(fps); if (sound) sound.stream.getAudioTracks().forEach((q) => stream.addTrack(q)); const rec = new global.MediaRecorder(stream, { mimeType: type }), got = []; let frame = 0, last = 0, at = 0, why = null;
      const finish = (e) => { why = why || e || null; global.cancelAnimationFrame(frame); if (rec.state !== 'inactive') rec.stop(); };
      const abort = () => finish(stopped()), away = () => { last = 0; if (doc.hidden) { if (rec.state === 'recording') { rec.pause(); if (sound) sound.hold(); } } else if (rec.state === 'paused') { rec.resume(); if (sound) sound.go(); } };
      const next = (now) => {
        at = sound ? sound.now() : at + (last ? min(now - last, 100) : 0); last = now; if (at >= length + 1000 / fps) { finish(); return; }
        try { paint(min(at, length)); } catch (e) { finish(e); return; } frame = global.requestAnimationFrame(next);
      };
      rec.ondataavailable = (e) => { if (e.data && e.data.size) got.push(e.data); };
      rec.onerror = (e) => finish(e.error || new Error('the video could not be recorded'));
      rec.onstop = () => {
        global.cancelAnimationFrame(frame); stream.getTracks().forEach((q) => q.stop()); if (sound) sound.end(); doc.removeEventListener('visibilitychange', away); if (signal) signal.removeEventListener('abort', abort);
        if (why || !got.length) no(why || new Error('the video could not be recorded')); else ok(new global.Blob(got, { type: type.split(';')[0] }));
      };
      doc.addEventListener('visibilitychange', away); if (signal) signal.addEventListener('abort', abort);
      try { rec.start(); if (sound) sound.start(); } catch (e) { why = e; rec.onstop(); return; }
      away(); frame = global.requestAnimationFrame(next);
    });
  }
