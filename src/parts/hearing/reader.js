  /* ---- On the page ---- */
  const UI = global.UIComponents, doc = global.document;
  if (!UI || !UI.stage) { global.console.error('ui-hearing.js needs ui-stage.js of the same release before it'); return; }
  if (UI.hearing) return;

  const FILE = 'viseme-model.bin', here = doc.currentScript && doc.currentScript.src;
  /* early: s a mouth is shown before its sound leaves the speaker. pause: s after which a mouth that was heard no longer counts. */
  const FEEL = { early: .06, pause: .6 };

  /* hearing({ from, late, script }): from is the address of the folder vendor/viseme-model; late: s by which your speakers are behind the voice
     you hand over (a DelayNode of 0.06 makes the live mouth right far more often); script: the address of this file, when a bundler hides it. */
  function hearing(options = {}) {
    if (!options.from) throw new Error('hearing needs from: the address of the folder vendor/viseme-model on your server');
    const base = new URL(String(options.from).replace(/\/*$/, '/'), doc.baseURI).href, script = options.script || here, late = Number(options.late) || 0; let worker = null, count = 0, node = null, ctx = null, tap = null, turn = 0, heard = [], now = null; const asks = new Map();
    const me = { on: false, why: '', ready: null, hear, open, read, close, destroy };

    /* The worker and the model, once, at the first use. What fails is forgotten, so that a later call tries again. */
    let started = null;
    const start = () => started || (started = (async () => {
      const file = await global.fetch(base + FILE); if (!file.ok) throw new Error(FILE + ' could not be loaded (' + file.status + ')'); const model = await file.arrayBuffer(); if (!script) throw new Error('hearing needs script: the address of ui-hearing.js');
      const w = worker = new global.Worker(script); await new Promise((ok, no) => {
        w.onerror = (e) => { no(new Error(e.message || 'the worker could not start')); lost(new Error('the worker stopped')); };
        w.onmessage = ({ data }) => { if (data.ready) ok(); else if (data.fault) no(new Error(data.fault)); else if (data.visemes) { const a = asks.get(data.id); asks.delete(data.id); if (a) a[0](data.visemes); } else if (data.id === turn) heard.push(data); }; w.postMessage({ model }, [model]);
      });
    })().catch((e) => { started = null; if (worker) worker.terminate(); worker = null; throw e; }));
    const lost = (e) => { asks.forEach(([, no]) => no(e)); asks.clear(); me.on = false; me.why = e.message; started = null; worker = null; };

    /* A finished clip, an AudioBuffer or the bytes of a file, heard through before it plays → [[ms, number]], for say({ visemes }). */
    async function hear(clip) {
      let buffer = clip; if (clip instanceof global.Blob) buffer = await clip.arrayBuffer(); if (buffer instanceof ArrayBuffer) buffer = await new global.OfflineAudioContext(1, 1, 16000).decodeAudioData(buffer.slice(0));
      const all = new Float32Array(buffer.length); for (let c = 0; c < buffer.numberOfChannels; c++) { const from = buffer.getChannelData(c); for (let i = 0; i < all.length; i++) all[i] += from[i] / buffer.numberOfChannels; }
      await start(); return new Promise((ok, no) => { const id = 'clip' + ++count; asks.set(id, [ok, no]); worker.postMessage({ clip: all, rate: buffer.sampleRate, id }, [all.buffer]); });
    }

    /* The three calls of a reader for bot.lips(). Without worklets, or without the file, read() knows nothing and the mouth follows loudness. */
    function open(next) {
      close(); node = next; ctx = next.context; const mine = turn, c = ctx; me.why = '';
      me.ready = (async () => {
        if (!c.audioWorklet) throw new Error('it needs https or localhost, and a browser with audio worklets'); if (!loaded.has(c)) loaded.set(c, c.audioWorklet.addModule(script).catch((e) => { loaded.delete(c); throw e; })); await Promise.all([start(), loaded.get(c)]); if (mine !== turn) return false;
        const pipe = new global.MessageChannel(); tap = new global.AudioWorkletNode(c, 'ui-hearing', { numberOfOutputs: 0 }); tap.port.postMessage({ port: pipe.port1 }, [pipe.port1]); worker.postMessage({ port: pipe.port2, rate: c.sampleRate, id: mine }, [pipe.port2]); node.connect(tap); me.on = true; return true;
      })().catch((e) => { if (mine === turn) { me.why = String((e && e.message) || e); global.console.warn('hearing: ' + me.why + '. The mouth follows loudness.'); } return false; });
    }
    function read() {
      if (!me.on || /suspended|interrupted/.test(ctx.state)) return null; const t = ctx.currentTime; while (heard.length && heard[0].at + late - FEEL.early <= t) now = heard.shift();
      return now && t - now.at - late < FEEL.pause ? now.viseme : null;
    }
    function close() { turn++; if (tap) { try { node.disconnect(tap); } catch (e) { /* gone already */ } tap.port.postMessage({ end: true }); } tap = node = null; heard = []; now = null; me.on = false; }
    function destroy() { close(); if (worker) worker.terminate(); lost(new Error('hearing was ended')); }
    return me;
  }
  const loaded = new WeakMap();

  UI.hearing = Object.assign(hearing, { create: hearing, files: [FILE], feel: FEEL, sums: { modelOf, earOf, streamOf, resamplerOf } });
