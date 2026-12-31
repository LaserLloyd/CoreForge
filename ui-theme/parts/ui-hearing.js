/* GENERATED part ui-hearing.js: ThemeForge 2.6.2, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/ThemeForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: fa3eef08766b5cea */
/* ui-hearing.js: mouth shapes heard in a voice by a small network, for speech that comes without times (optional
   part of ThemeForge; needs ui-stage.js, and the folder vendor/viseme-model on your server).
   Directions: docs/parts/hearing.md

     const ears = UIComponents.hearing({ from: '/static/viseme-model/' });
     bot.say({ visemes: await ears.hear(clip) }, () => player.currentTime * 1000);      // a finished clip: best
     bot.lips(ears);                                                                      // or a voice as it comes

   The network was trained by InterviewFlowAI (MIT). It runs in a worker of its own: this same file, started again. */
(function (global) {
  'use strict';

  /* ---- The network ----
     Rewritten from talking-avatar (https://github.com/interviewflowai/talking-avatar, commit 489c0b8), src/visemeModel.ts, resampler.ts and
     visemeDetector.ts. MIT License, Copyright (c) 2026 InterviewFlowAI; its text is in vendor/viseme-model/LICENSE. The sums are theirs; the
     buffers are rings here, and only the part of a filter that is not zero is multiplied. */

  /* The file: how long its head is, the head as JSON, the numbers. */
  function modelOf(buffer) {
    const long = new DataView(buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long))), t = {};
    head.tensors.forEach(({ name, shape, offset }) => { t[name] = new Float32Array(buffer, 4 + long + offset * 4, shape.reduce((a, b) => a * b, 1)); }); return Object.assign({}, head, { t });
  }

  /* Any rate to that of the model, as the sound comes: push(samples) → the new samples. */
  function resamplerOf(from, to) {
    const PHASES = 128, step = from / to, cut = .9 * Math.min(from, to) / 2 / from, half = Math.ceil(12 / (2 * cut));
    const kernels = Array.from({ length: PHASES }, (_, p) => Float32Array.from({ length: 2 * half }, (_, i) => { const d = i - half + 1 - p / PHASES, x = 2 * cut * d; return 2 * cut * (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * (.42 + .5 * Math.cos(Math.PI * d / half) + .08 * Math.cos(2 * Math.PI * d / half)); }));
    let kept = new Float32Array(half - 1), at = half - 1;
    return (samples) => {
      const all = new Float32Array(kept.length + samples.length), out = []; all.set(kept); all.set(samples, kept.length);
      for (;;) { let base = Math.floor(at), phase = Math.round((at - base) * PHASES); if (phase === PHASES) { base++; phase = 0; } if (base + half >= all.length) break; const k = kernels[phase], first = base - half + 1; let sum = 0; for (let i = 0; i < k.length; i++) sum += k[i] * all[first + i]; out.push(sum); at += step; }
      const keep = Math.max(0, Math.floor(at) - half + 1); kept = all.slice(keep); at -= keep; return Float32Array.from(out);
    };
  }

  /* Which numbers of a spectrum each of the model's bands is made of. */
  function bandsOf({ SR, NFFT, N_MELS, FMIN, FMAX }) {
    const mel = (f) => 2595 * Math.log10(1 + f / 700), hz = (m) => 700 * (10 ** (m / 2595) - 1), step = (mel(FMAX) - mel(FMIN)) / (N_MELS + 1), edge = (i) => hz(mel(FMIN) + step * i);
    return Array.from({ length: N_MELS }, (_, m) => { const a = edge(m), b = edge(m + 1), c = edge(m + 2), w = []; let from = -1; for (let k = 0; k <= NFFT / 2; k++) { const f = k * SR / NFFT, v = Math.max(0, Math.min((f - a) / (b - a), (c - f) / (c - b))); if (v > 0) { if (from < 0) from = k; w.push(v); } } return { from: Math.max(0, from), w: Float32Array.from(w) }; });
  }

  function fourierOf(n) {
    const co = new Float64Array(n / 2), si = new Float64Array(n / 2), turn = new Uint16Array(n); for (let k = 0; k < n / 2; k++) { co[k] = Math.cos(2 * Math.PI * k / n); si[k] = -Math.sin(2 * Math.PI * k / n); } for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; turn[i] = j; }
    return (re, im) => {
      for (let i = 1; i < n; i++) { const j = turn[i]; if (i < j) { const r = re[i], m = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = r; im[j] = m; } }
      for (let len = 2; len <= n; len <<= 1) for (let i = 0, half = len / 2, jump = n / len; i < n; i += len) for (let k = 0; k < half; k++) { const a = i + k, b = a + half, c = co[k * jump], s = si[k * jump], r = re[b] * c - im[b] * s, m = re[b] * s + im[b] * c; re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m; }
    };
  }

  /* streamOf(model): push(samples at the model's rate, tell): tell(number of the mouth) for each hundredth of a second. */
  function streamOf(m) {
    const { WIN, HOP, NFFT, N_MELS, LOG_FLOOR, channels: C, kernel: K, dilations, classes, t } = m, window = Float32Array.from({ length: WIN }, (_, n) => .5 - .5 * Math.cos(2 * Math.PI * n / WIN)), bands = bandsOf(m), fourier = fourierOf(NFFT), ring = new Float32Array(WIN), re = new Float64Array(NFFT), im = new Float64Array(NFFT), mel = new Float32Array(N_MELS), out = new Float32Array(classes);
    const past = dilations.map((d) => ({ long: (K - 1) * d + 1, at: 0, x: new Float32Array(((K - 1) * d + 1) * C) })); let x = new Float32Array(C), y = new Float32Array(C), end = 0, filled = 0, since = 0;
    /* y += W x, for the inputs that are K - 1 - tap steps back. */
    const add = (y, W, x, from, outs, ins, taps, tap) => { for (let o = 0; o < outs; o++) { let sum = 0; for (let i = 0, w = o * ins * taps + tap; i < ins; i++, w += taps) sum += W[w] * x[from + i]; y[o] += sum; } };
    const step = () => {
      re.fill(0); im.fill(0); for (let n = 0; n < WIN; n++) re[n] = ring[(end + n) % WIN] * window[n]; fourier(re, im);
      for (let b = 0; b < N_MELS; b++) { const { from, w } = bands[b]; let sum = 0; for (let k = 0; k < w.length; k++) sum += w[k] * (re[from + k] ** 2 + im[from + k] ** 2); mel[b] = (Math.log(sum + LOG_FLOOR) - t.mean[b]) / t.std[b]; }
      x.set(t['inp.bias']); add(x, t['inp.weight'], mel, 0, C, N_MELS, 1, 0);
      dilations.forEach((d, l) => { const h = past[l], W = t[`blocks.${l}.weight`]; h.at = (h.at + 1) % h.long; h.x.set(x, h.at * C); y.set(t[`blocks.${l}.bias`]); for (let k = 0; k < K; k++) add(y, W, h.x, (h.at - (K - 1 - k) * d + h.long) % h.long * C, C, C, K, k); for (let c = 0; c < C; c++) y[c] = x[c] + Math.max(0, y[c]); const z = x; x = y; y = z; });
      out.set(t['out.bias']); add(out, t['out.weight'], x, 0, classes, C, 1, 0); let best = 0; for (let c = 1; c < classes; c++) if (out[c] > out[best]) best = c; return best;
    };
    return (samples, tell) => { for (let i = 0; i < samples.length; i++) { ring[end] = samples[i]; end = (end + 1) % WIN; filled = Math.min(WIN, filled + 1); since++; if (filled === WIN && since >= HOP) { since = 0; tell(step()); } } };
  }

  /* earOf(model, rate, tell): push(samples) and flush(); tell(number, ms since the first sample) when the mouth changes. One frame alone is taken for
     a slip, except lips that open after silence: of those only the opening can be heard. */
  function earOf(m, rate, tell) {
    const LEAST = 2, SILENT = 0, LIPS = 21, to = resamplerOf(rate, m.SR), stream = streamOf(m); let frames = 0, last = -1, next = -1, run = 0;
    const frame = (v) => {
      if (++frames <= m.lookahead) return; run = v === next ? run + 1 : 1; next = v; if (v === last || (run < LEAST && !(v === LIPS && last === SILENT))) return; last = v;
      tell(v, ((frames - run - m.lookahead) * m.HOP + m.WIN / 2) / m.SR * 1000);
    };
    const push = (samples) => stream(to(samples), frame); return { push, frame, flush: () => push(new Float32Array(Math.ceil(((m.lookahead + LEAST) * m.HOP + m.WIN) * rate / m.SR) + 64)) };
  }

  /* ---- Away from the page ----
     In the audio thread this file only collects the sound, a hundredth of a second at a time, and hands it to the worker, where the network runs.
     So the page never waits for it, and a slow device drops mouths and not sound. */

  function collector() {
    registerProcessor('ui-hearing', class extends AudioWorkletProcessor {
      constructor() { super(); this.to = null; this.have = []; this.count = 0; this.port.onmessage = (e) => { if (e.data.port) this.to = e.data.port; if (e.data.end) { this.over = true; if (this.to) this.to.close(); } }; }
      process([input]) {
        if (this.over) return false; const n = input[0] ? input[0].length : 128, block = new Float32Array(n); input.forEach((c) => { for (let i = 0; i < n; i++) block[i] += c[i] / input.length; });
        if (!this.count) this.from = currentTime; this.have.push(block); this.count += n;
        if (this.count >= sampleRate / 100 && this.to) { const all = new Float32Array(this.count); let at = 0; this.have.forEach((b) => { all.set(b, at); at += b.length; }); this.to.postMessage({ sound: all, at: this.from }, [all.buffer]); this.have = []; this.count = 0; } return true;
      }
    });
  }

  /* The worker: { model } once, then { clip, rate, id } for a finished one, { port, rate } for a voice as it comes. */
  function serve(self) {
    let model = null; const waits = [];
    const quiet = (sound, rate) => {
      /* Where nothing is heard for a while the mouth is shut, whatever the network makes of the noise. */
      const n = Math.round(rate / 100), loud = []; for (let i = 0; i + n <= sound.length; i += n) { let sum = 0; for (let j = 0; j < n; j++) sum += sound[i + j] ** 2; loud.push(Math.sqrt(sum / n)); }
      const top = loud.slice().sort((a, b) => a - b)[Math.floor(loud.length * .95)] || 0, out = []; let from = -1; loud.concat(1).forEach((v, i) => { if (v < top * .03 + 1e-5) { if (from < 0) from = i; } else { if (from >= 0 && i - from >= 16) out.push([from * 10 + 20, i * 10 - 30]); from = -1; } }); return out;
    };
    const work = ({ clip, rate, id, port }) => {
      if (clip) {
        const got = [], ear = earOf(model, rate, (v, ms) => got.push([Math.round(ms), v])); for (let i = 0; i < clip.length; i += 4096) ear.push(clip.subarray(i, i + 4096)); ear.flush();
        const gaps = quiet(clip, rate), out = got.filter(([t]) => !gaps.some(([a, b]) => t >= a && t < b)); gaps.forEach(([a, b]) => { const after = got.filter(([t]) => t <= b).pop(); out.push([a, 0]); if (after && !out.some(([t]) => t >= b && t < b + 40)) out.push([b, after[1]]); }); out.sort((a, b) => a[0] - b[0]);
        out.push([Math.round(clip.length / rate * 1000), 0]); self.postMessage({ id, visemes: out }); return;
      }
      let ear = null, from = 0, expected = 0; port.onmessage = ({ data: { sound, at } }) => {
        if (!ear || Math.abs(at - expected) > .05) { from = at; ear = earOf(model, rate, (v, ms) => self.postMessage({ id, viseme: v, at: from + ms / 1000 })); } expected = at + sound.length / rate; ear.push(sound);
      };
    };
    self.onmessage = ({ data }) => { if (data.model) { try { model = modelOf(data.model); } catch (e) { self.postMessage({ fault: String(e.message) }); return; } self.postMessage({ ready: true }); waits.splice(0).forEach(work); } else if (model) work(data); else waits.push(data); };
  }

  if (typeof registerProcessor === 'function') { collector(); return; }
  if (typeof document === 'undefined' && typeof global.importScripts === 'function') { serve(global); return; }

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

  UI.part('hearing', /*@version*/'2.6.2', false);
})(typeof window !== 'undefined' ? window : globalThis);
