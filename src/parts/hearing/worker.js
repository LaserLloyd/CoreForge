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

  /* The worker: { model, code } once, then { clip, rate, id } for a finished one, { port, rate } for a voice as it comes. */
  function serve(self) {
    let model = null; const waits = [];
    const quiet = (sound, rate) => {
      /* Where nothing is heard for a while the mouth is shut, whatever the network makes of the noise. */
      const n = Math.round(rate / 100), loud = []; for (let i = 0; i + n <= sound.length; i += n) { let sum = 0; for (let j = 0; j < n; j++) sum += sound[i + j] ** 2; loud.push(Math.sqrt(sum / n)); }
      const top = loud.slice().sort((a, b) => a - b)[Math.floor(loud.length * .95)] || 0, out = []; let from = -1; loud.concat(1).forEach((v, i) => { if (v < top * .03 + 1e-5) { if (from < 0) from = i; } else { if (from >= 0 && i - from >= 16) out.push([from * 10 + 20, i * 10 - 30]); from = -1; } }); return out;
    };
    const work = ({ clip, rate, id, port }) => {
      if (clip) {
        const got = [], ear = self.visemeNetwork.earOf(model, rate, (v, ms) => got.push([Math.round(ms), v])); for (let i = 0; i < clip.length; i += 4096) ear.push(clip.subarray(i, i + 4096)); ear.flush();
        const gaps = quiet(clip, rate), out = got.filter(([t]) => !gaps.some(([a, b]) => t >= a && t < b)); gaps.forEach(([a, b]) => { const after = got.filter(([t]) => t <= b).pop(); out.push([a, 0]); if (after && !out.some(([t]) => t >= b && t < b + 40)) out.push([b, after[1]]); }); out.sort((a, b) => a[0] - b[0]);
        out.push([Math.round(clip.length / rate * 1000), 0]); self.postMessage({ id, visemes: out }); return;
      }
      let ear = null, from = 0, expected = 0; port.onmessage = ({ data: { sound, at } }) => {
        if (!ear || Math.abs(at - expected) > .05) { from = at; ear = self.visemeNetwork.earOf(model, rate, (v, ms) => self.postMessage({ id, viseme: v, at: from + ms / 1000 })); } expected = at + sound.length / rate; ear.push(sound);
      };
    };
    self.onmessage = ({ data }) => { if (data.model) { try { self.importScripts(data.code); model = self.visemeNetwork.modelOf(data.model); } catch (e) { self.postMessage({ fault: String(e.message) }); return; } self.postMessage({ ready: true }); waits.splice(0).forEach(work); } else if (model) work(data); else waits.push(data); };
  }
