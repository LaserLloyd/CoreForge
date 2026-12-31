  /* ---- The sound of a line, from an app's own voice (talk and the maker) ---- */

  const RATE = 60;                                                                            // loudness is worked out so many times a second
  /* loudness(buffer): how loud it is, 0 to 1, RATE times a second, on the scale of the stage's own ear. */
  function loudness(buffer) {
    const all = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c)), n = floor(buffer.duration * RATE), step = buffer.sampleRate / RATE, out = new Float32Array(max(1, n));
    for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = floor(i * step); j < (i + 1) * step && j < buffer.length; j += 2) { for (const d of all) s += d[j] * d[j]; k += all.length; } out[i] = min(1, sqrt(s / max(1, k)) * 3.2); }
    return out;
  }
  /* fitted(words, loud): the plan's words laid on the parts of a recording where somebody speaks. Without the real times of the words this
     is close enough for captions; the mouth goes by the sound itself. */
  function fitted(words, loud) {
    const most = max(...loud), on = Array.from(loud, (v) => v > max(.02, most * .12)), gap = RATE * .18; let last = -1e9;
    on.forEach((v, i) => { if (v) { if (i - last > 1 && i - last < gap) for (let j = last + 1; j < i; j++) on[j] = true; last = i; } });
    const spoken = []; on.forEach((v, i) => { if (v) spoken.push(i); }); const all = words.reduce((s, w) => s + w.end - w.start, 0); if (!spoken.length || !all) return words;
    let gone = 0; const at = (k) => spoken[min(spoken.length - 1, floor(k / all * spoken.length))] / RATE * 1000; return words.map((w) => { const start = at(gone); gone += w.end - w.start; return { text: w.text, start, end: max(start + 60, at(gone)) }; });
  }
  /* What an app's voice gives for a line: a Blob, an address, an AudioBuffer, or { audio, words } with the times of the words. */
  async function lineSound(got, signal) {
    const { audio, words = null } = got && got.audio ? got : { audio: got }; if (!audio) return null; if (typeof audio.getChannelData === 'function') return { buffer: audio, words };
    const data = typeof audio === 'string' ? await (await blobOf(audio, signal)).arrayBuffer() : await audio.arrayBuffer(); return { buffer: await audioContext().decodeAudioData(data), words };
  }
