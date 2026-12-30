  /* ---- A canvas as a video file, recorded as it plays ---- */

  // H.264 by level: 4.0 holds pictures up to about 1440 by 1440, 5.1 the larger ones.
  const FILMS = [['video/mp4;codecs=avc1.42E028', 'mp4', 1440], ['video/mp4;codecs=avc1.42E033', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm;codecs=vp8', 'webm']];
  const filmType = (side = 0) => { const R = global.MediaRecorder; return R && global.HTMLCanvasElement.prototype.captureStream ? FILMS.find((f) => side <= (f[2] || side) && R.isTypeSupported(f[0])) || null : null; };
  const stopped = () => Object.assign(new Error('stopped'), { name: 'AbortError' });
  /* paint(ms) draws the moment on the canvas. A page that is put away draws nothing, so the recording waits for it. */
  function tape(canvas, type, fps, length, paint, signal) {
    return new Promise((ok, no) => {
      if (signal && signal.aborted) throw stopped();
      paint(0);
      const stream = canvas.captureStream(fps), rec = new global.MediaRecorder(stream, { mimeType: type }), got = []; let frame = 0, last = 0, at = 0, why = null;
      const finish = (e) => { why = why || e || null; global.cancelAnimationFrame(frame); if (rec.state !== 'inactive') rec.stop(); };
      const abort = () => finish(stopped()), away = () => { last = 0; if (doc.hidden) { if (rec.state === 'recording') rec.pause(); } else if (rec.state === 'paused') rec.resume(); };
      const next = (now) => {
        at += last ? min(now - last, 100) : 0; last = now; if (at >= length + 1000 / fps) { finish(); return; }
        try { paint(min(at, length)); } catch (e) { finish(e); return; } frame = global.requestAnimationFrame(next);
      };
      rec.ondataavailable = (e) => { if (e.data && e.data.size) got.push(e.data); };
      rec.onerror = (e) => finish(e.error || new Error('the video could not be recorded'));
      rec.onstop = () => {
        global.cancelAnimationFrame(frame); stream.getTracks().forEach((q) => q.stop()); doc.removeEventListener('visibilitychange', away); if (signal) signal.removeEventListener('abort', abort);
        if (why || !got.length) no(why || new Error('the video could not be recorded')); else ok(new global.Blob(got, { type: type.split(';')[0] }));
      };
      doc.addEventListener('visibilitychange', away); if (signal) signal.addEventListener('abort', abort);
      try { rec.start(); } catch (e) { why = e; rec.onstop(); return; }
      away(); frame = global.requestAnimationFrame(next);
    });
  }
