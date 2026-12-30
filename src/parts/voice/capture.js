  /* ---- The microphone ----
     capture({ device, format, onPiece, onGone }): called inside the press, because some browsers wake the sound only there.
     { stream, ready, wake(), use(device), end() → the recording in the browser's own form or null, drop() } */
  const FILE = doc.currentScript && doc.currentScript.src;
  const FORMS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'];
  const media = () => global.navigator.mediaDevices;
  /* The audio thread runs this same file; where the page does not know its address, a copy of what it needs. */
  const ownCode = () => (FILE ? FILE : URL.createObjectURL(new Blob(['(function (global) { const RATE = ' + RATE + ', FRAME = ' + FRAME + ', STEPS = ' + STEPS + ';' + ear + thread + 'thread(); })(globalThis);'], { type: 'text/javascript' })));

  function capture({ device, format, onPiece, onGone }) {
    const wanted = (id) => Object.assign({ channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true }, id && { deviceId: { exact: id } });
    // One that was chosen and is not plugged in today gives way to the device's own choice.
    const ask = (id) => media().getUserMedia({ audio: wanted(id) }).catch((e) => { if (id && /^(Overconstrained|NotFound)Error$/.test(e.name)) return media().getUserMedia({ audio: wanted('') }); throw e; });
    const Context = global.AudioContext || global.webkitAudioContext, ctx = new Context(), wake = () => { if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); };
    const session = global.navigator.audioSession, was = session && session.type;      // Safari: play and listen at once
    let over = false, from = null, mouthpiece = null, tape = null, bits = [], ended = null;
    if (session) try { session.type = 'play-and-record'; } catch (e) { /* not this one */ }
    wake(); ctx.addEventListener('statechange', wake);
    const letGo = (s) => { if (s) s.getTracks().forEach((q) => { q.onended = null; q.stop(); }); };
    function join(stream) {
      const old = me.stream; if (from) from.disconnect(); letGo(old);
      me.stream = stream; from = ctx.createMediaStreamSource(stream); from.connect(mouthpiece); if (tape) from.connect(tape.to);
      stream.getAudioTracks()[0].onended = onGone;
    }
    const me = {
      stream: null, wake,
      ready: (async () => {
        const code = ctx.audioWorklet.addModule(ownCode()); code.catch(() => {});
        const stream = await ask(device); if (over) { letGo(stream); return; }
        me.stream = stream; await code; if (over) return;
        mouthpiece = new global.AudioWorkletNode(ctx, 'ui-voice', { channelCount: 1, channelCountMode: 'explicit' });
        mouthpiece.port.onmessage = ({ data }) => { if (data) onPiece(data); else if (ended) ended(); };
        if (format === 'browser') {
          const to = ctx.createMediaStreamDestination(), type = FORMS.find((f) => global.MediaRecorder.isTypeSupported(f));
          tape = { to, rec: new global.MediaRecorder(to.stream, Object.assign({ audioBitsPerSecond: 32000 }, type && { mimeType: type })) };
          tape.rec.ondataavailable = (e) => bits.push(e.data); tape.rec.start();
        }
        const first = me.stream; me.stream = null; join(first);
      })(),
      async use(id) { const next = await ask(id); if (over) letGo(next); else join(next); },
      async end() {
        const last = mouthpiece && ctx.state === 'running' ? new Promise((ok) => { ended = ok; mouthpiece.port.postMessage('end'); global.setTimeout(ok, 300); }) : null;
        await last;
        let blob = null;
        if (tape && tape.rec.state !== 'inactive') { const stopped = new Promise((ok) => { tape.rec.onstop = ok; }); tape.rec.stop(); await stopped; blob = new Blob(bits, { type: tape.rec.mimeType }); }
        me.drop(); return blob;
      },
      drop() {
        if (over) return; over = true;
        letGo(me.stream); me.stream = null; ctx.removeEventListener('statechange', wake); if (from) from.disconnect();
        ctx.close().catch(() => {}); if (session) try { session.type = was; } catch (e) { /* as above */ }
      }
    };
    me.ready.catch(() => me.drop());
    return me;
  }
