  /* ---- The sound: whatever rate the microphone has, made into 16 000 samples a second, 16 bit, in pieces of 20 ms ----
     A page that asks for 16 kHz itself fails in some browsers, and a headset by radio gives 8 or 16 kHz, so it is worked out here: each
     sample is a weighted mean of its neighbours that leaves out what is too high to be kept. This file runs in the audio thread as well. */
  const RATE = 16000, FRAME = 320, STEPS = 32;
  function ear(rate, give) {
    const ratio = rate / RATE, cut = .46 * Math.min(rate, RATE) / rate, half = Math.ceil(4 / cut), size = 2 * half;
    const table = Array.from({ length: STEPS + 1 }, (_, p) => {
      const row = new Float32Array(size); let sum = 0;
      for (let k = 0; k < size; k++) {
        const x = k - half + 1 - p / STEPS, w = Math.abs(x) >= half ? 0 : .42 + .5 * Math.cos(Math.PI * x / half) + .08 * Math.cos(2 * Math.PI * x / half);
        row[k] = w * (x ? Math.sin(2 * Math.PI * cut * x) / (Math.PI * x) : 2 * cut); sum += row[k];
      }
      return row.map((v) => v / sum);
    });
    const ring = new Float32Array(size);
    let count = 0, at = 0, piece = new Int16Array(FRAME), used = 0;
    function push(samples) {
      for (let i = 0; i < samples.length; i++) {
        ring[count++ % size] = samples[i];
        while (Math.floor(at) + half < count) {
          const from = Math.floor(at), row = table[Math.round((at - from) * STEPS)]; let sum = 0;
          for (let k = 0; k < size; k++) { const n = from - half + 1 + k; if (n >= 0) sum += row[k] * ring[n % size]; }
          piece[used++] = Math.max(-1, Math.min(1, sum)) * 32767; at += ratio;
          if (used === FRAME) { give(piece); piece = new Int16Array(FRAME); used = 0; }
        }
      }
    }
    return { push, end() { push(new Float32Array(half)); if (used) give(piece.slice(0, used)); used = 0; } };
  }
  function thread() {
    global.registerProcessor('ui-voice', class extends global.AudioWorkletProcessor {
      constructor() {
        super(); this.on = true;
        this.ear = ear(global.sampleRate, (piece) => this.port.postMessage(piece, [piece.buffer]));
        this.port.onmessage = () => { this.on = false; this.ear.end(); this.port.postMessage(null); };
      }
      process(inputs) { if (this.on && inputs[0][0]) this.ear.push(inputs[0][0]); return this.on; }
    });
  }

  /* wav(pieces): a file every recogniser reads. */
  function wav(pieces) {
    const n = pieces.reduce((s, p) => s + p.length, 0), out = new DataView(new ArrayBuffer(44 + 2 * n)), word = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
    word(0, 'RIFF'); out.setUint32(4, 36 + 2 * n, true); word(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, RATE, true); out.setUint32(28, 2 * RATE, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); word(36, 'data'); out.setUint32(40, 2 * n, true);
    let at = 44; pieces.forEach((p) => { for (let i = 0; i < p.length; i++, at += 2) out.setInt16(at, p[i], true); });
    return out.buffer;
  }

  /* hearing(): is somebody speaking? Measured against the noise of the room, which it goes on learning. Give it one piece after another:
     { db, speech, still }, still being the ms of quiet so far. It begins 9 dB over the noise for 60 ms and ends under 6 dB for 200 ms. */
  function hearing() {
    let first = [], floor = null, loud = 0, quiet = 0, speech = false, since = 0, recent = [];
    return (piece) => {
      let sum = 0; for (let i = 0; i < piece.length; i++) sum += piece[i] * piece[i];
      const db = 10 * Math.log10(sum / piece.length / 1073741824 + 1e-12);
      if (floor === null) {                                              // who speaks at once must not count as the noise
        first.push(db); if (first.length < 15 && db < -38) return { db, speech, still: 0 };
        floor = Math.max(-70, Math.min(-38, ...first)); first = null;
      }
      loud = db > floor + 9 ? loud + 1 : 0; quiet = db < floor + 6 ? quiet + 1 : 0;
      if (!speech && loud > 2) speech = true; else if (speech && quiet > 9) speech = false;
      recent.push(db); if (recent.length > 150) recent.shift();
      if (db < floor + 6) { since = 0; floor = Math.max(-70, floor + (db < floor ? .05 : .01) * (db - floor)); }
      else if (++since > 250) floor += .01 * Math.max(0, Math.min(...recent) - floor);          // the room itself got louder
      return { db, speech, still: quiet * 20 };
    };
  }
