  /* ---- The shut eye of a picture that has none ----
     A square around each eye is read off the picture. What is not skin in it (the eye, its lashes) becomes a hole, and the hole is filled
     from its rim inwards, as a soap film would: so the lid has the colours of just this face and no seam. The eye's own lash line,
     turned over as lashes hang down when an eye is shut, is laid across. With a take of shut eyes the square shows that instead. */

  const SHUT_REACH = 2, SHUT_SIDE = 128;                            // the square: this many half eyes to each side; its dots
  const lightOf = (d, i) => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;

  /* Fill the hole (1) of the three colours in d from around it. */
  function fill(d, hole, N) {
    let sum = [0, 0, 0], n = 0; for (let i = 0; i < N * N; i++) if (!hole[i]) { n++; for (let c = 0; c < 3; c++) sum[c] += d[i * 4 + c]; }
    const f = new Float32Array(N * N * 3), todo = []; for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = hole[i] ? sum[c] / max(1, n) : d[i * 4 + c];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (hole[y * N + x]) todo.push((y * N + x) * 3);
    for (let go = 0; go < 90; go++) for (const i of todo) for (let c = i; c < i + 3; c++) f[c] += 1.9 * ((f[c - 3] + f[c + 3] + f[c - N * 3] + f[c + N * 3]) / 4 - f[c]);
    todo.forEach((i) => { for (let c = 0; c < 3; c++) d[i / 3 * 4 + c] = clamp(f[i + c], 0, 255); });
  }

  /* Skin has a grain, and a coat has hairs: what is finer than the filling comes from the strip above and below the hole, mirrored inwards. */
  function grain(d, own, hole, N, strip, most) {
    const fine = (x, y, c) => { let sum = 0, n = 0; for (let v = max(0, y - 3); v <= min(N - 1, y + 3); v++) for (let u = max(0, x - 3); u <= min(N - 1, x + 3); u++) if (!hole[v * N + u]) { sum += own[(v * N + u) * 4 + c]; n++; } return own[(y * N + x) * 4 + c] - sum / max(1, n); };
    for (let x = 0; x < N; x++) {
      let top = 0, low = N - 1; while (top < N && !hole[top * N + x]) top++; if (top === N) continue; while (!hole[low * N + x]) low--;
      for (let y = top; y <= low; y++) {
        if (!hole[y * N + x]) continue; const part = [y - top, low - y].map((far, i) => { const t = far % (2 * strip), at = round((i ? low + 1 : top - 1) + (i ? 1 : -1) * (t > strip ? 2 * strip - t : t)); return at >= 0 && at < N && !hole[at * N + x] ? at : -1; }), k = smooth(clamp((y - top) / max(1, low - top) * 2 - .5));
        for (let c = 0; c < 3; c++) { const a = part[0] < 0 ? 0 : fine(x, part[0], c), b = part[1] < 0 ? 0 : fine(x, part[1], c); d[(y * N + x) * 4 + c] += clamp(a + (b - a) * k, -most, most); }
      }
    }
  }

  /* shutEyes(eyes, image, size, take): one sheet with up to four shut eyes, and for each where its line runs, how light its skin is and how large
     the eye is on the picture.
     take, when there is one: { image, at, lines: [[hang, height, slope] | null] }. */
  function shutEyes(eyes, image, size, take) {
    const N = SHUT_SIDE, sheet = canvasOf(N * 2, N * 2), g = sheet.getContext('2d', { willReadFrequently: true }), k = N / (SHUT_REACH * 2);
    const lines = eyes.map((e, n) => {
      const X = n % 2 * N, Y = floor(n / 2) * N, [cx, cy, ax, ay] = e.at, w = ax * ax + ay * ay, look = (i, at) => {
        g.save(); g.beginPath(); g.rect(X, Y, N, N); g.clip(); g.imageSmoothingQuality = 'high'; g.setTransform(k * ax / w, -k * ay / w, k * ay / w, k * ax / w, X + N / 2 - k * (cx * ax + cy * ay) / w, Y + N / 2 - k * (cy * ax - cx * ay) / w); g.drawImage(i, ...at); g.restore();
      };
      look(image, [0, 0, ...size]); const m = g.getImageData(X, Y, N, N), d = m.data, own = new Uint8ClampedArray(d), q = (i) => (i + .5 - N / 2) / k, line = take && take.lines[n];
      if (line) {
        look(take.image, take.at); const got = g.getImageData(X, Y, N, N), t = got.data; let light = 0, seen = 0;
        /* It counts where the take lies, with a soft edge of its own on top, so that a little less light on it does not show. */
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, o = clamp(3.6 - 2 * Math.hypot(q(x), q(y) * 1.1)); if (abs(q(x)) < .6 && q(y) < line[0] - .3 && q(y) > line[0] - .7) { light += lightOf(t, i); seen++; } t[i + 3] = 255 * o; }
        g.putImageData(got, X, Y); return line.concat(light / max(1, seen) / 255, 0, 1, e.up, e.down);
      }
      const arch = (x) => (abs(x) < 1 ? (1 - x * x) ** .7 : 0), eye = (x, y, more) => { const a = arch(x / (1 + more)); return a > 0 && y > -(e.up + more) * a && y < (e.down + more) * a; };
      const wide = new Uint8Array(N * N), core = new Uint8Array(N * N), top = min(.45, max(.28, e.reach * .8));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, qx = q(x), qy = q(y); wide[i] = eye(qx, qy > 0 ? qy : qy * (e.up + .6) / (e.up + top), .5) || d[i * 4 + 3] < 128 ? 1 : 0; core[i] = eye(qx, qy, .1) ? 1 : 0; }
      /* Outside of a cut-out: what is clear from the edge of the square inwards. Clear dots in the eye are part of the eye. */
      const out = new Uint8Array(N * N), list = [], around4 = (m, i) => m[i - 1] || m[i + 1] || m[i - N] || m[i + N], far = (i) => abs(own[i * 4] - d[i * 4]) + abs(own[i * 4 + 1] - d[i * 4 + 1]) + abs(own[i * 4 + 2] - d[i * 4 + 2]);
      for (let i = 0; i < N; i++) list.push(i, N * N - 1 - i, i * N, i * N + N - 1); while (list.length) { const i = list.pop(); if (i < 0 || i >= N * N || out[i] || own[i * 4 + 3] > 127) continue; out[i] = 1; list.push(i - 1, i + 1, i - N, i + N); }
      /* Only skin may colour the lid, in light or in shade: hair, a brow or a beak at the rim is as good as not there. */
      const middle = (l) => l.sort((p, q) => p - q)[l.length >> 1] || 0, skinny = [0, 1, 2].map((c) => middle(Array.from({ length: N * N / 4 }, (_, i) => i * 4).filter((i) => !wide[i]).map((i) => own[i * 4 + c]))), rough = [];
      for (let i = N; i < N * N - N; i++) if (!wide[i] && around4(wide, i)) rough.push(abs(lightOf(own, i * 4) - lightOf(own, (i - N) * 4)));
      const grainy = middle(rough), bright = max(1, lightOf(skinny, 0)), strange = wide.map((_, i) => { const l = lightOf(own, i * 4) / bright; return l < .33 || skinny.reduce((n, v, c) => n + abs(own[i * 4 + c] / l - v), 0) > .9 * bright ? 1 : 0; });
      fill(d, wide.map((v, i) => v | strange[i]), N);
      /* First a generous hole; what differs from its filling is the eye, its lashes and its lights. Dark strands beside the eye stay. */
      const unlike = 40 + 6 * grainy, other = wide.map((v, i) => (v && !out[i] && far(i) > unlike ? 1 : 0)), eyeish = other.map((v, i) => (v && !(abs(q(i % N)) > 1.08 && lightOf(own, i * 4) < lightOf(d, i * 4)) ? 1 : 0)), hole = core.map((v, i) => (!out[i] && (v || eyeish[i]) ? 1 : 0));
      /* The eye as it is on the picture: its middle, half its width, how high and how low, all in the frame of the points that were given. */
      const span = [[-1, 1, 1], [1, 1, 1], [-1, 0, e.up], [1, 0, e.down]].map(([way, flat, given]) => { let most = 0; eyeish.forEach((v, i) => { if (!v) return; const a = q(flat ? i % N : floor(i / N)) * way, b = q(flat ? floor(i / N) : i % N); if (abs(b) < .3) most = max(most, a); }); return clamp(most, given * .6, given + .3); }), half = (span[0] + span[1]) / 2, mid = (span[1] - span[0]) / 2;
      for (let r = 0; r < 3; r++) { const was = hole.slice(); for (let i = N; i < N * N - N; i++) if (!was[i] && !out[i] && around4(was, i)) hole[i] = 1; }
      const gone = hole.map((v, i) => v | strange[i] | out[i] | other[i]); d.set(own); fill(d, gone, N); if (!(e.lid[3] > 0)) grain(d, own, gone, N, max(4, top * k * .8), 3 + 5 * grainy);
      const paint = e.lid[3] > 0; if (paint) for (let i = 0; i < N * N; i++) if (hole[i]) for (let c = 0; c < 3; c++) d[i * 4 + c] = e.lid[c] * 255;

      /* The line: low in the eye and flatter than its lower edge. Around it the lashes, as they are on the picture. */
      const tall = span[2] + span[3], hang = max(.12, -span[2] + tall * .74), got = [hang, 0, 0], skin = [0, 0, 0]; let light = 0, seen = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (hole[y * N + x] && abs(q(x)) < .6) { light += lightOf(d, (y * N + x) * 4); seen++; for (let c = 0; c < 3; c++) skin[c] += d[(y * N + x) * 4 + c]; }
      light /= max(1, seen); const lash = paint ? e.lash.map((v) => v * 255) : skin.map((v) => v / max(1, seen) * .28), thick = (paint ? .075 : .035) + tall * .012, lidOnly = new Uint8ClampedArray(d);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const i = (y * N + x) * 4, at = q(x), qx = (at - mid) / half, off = q(y) - hang * (1 - min(1, qx * qx)), end = clamp((1.04 - abs(qx)) * 5); if (abs(qx) > 1.2) continue;
        if (!paint) { const shade = 1 + .05 * exp(-(((off + tall * .4) / (tall * .22)) ** 2)) - .16 * exp(-((off / .1) ** 2)) * end; for (let c = 0; c < 3; c++) d[i + c] *= hole[i / 4] ? shade : 1; }
        const from = round((-e.up * arch(at) - off * .9 + SHUT_REACH) * k - .5); let dark = 0;
        if (!paint && off > -.07 && off < .3 && from > 0 && from < N) { const j = (from * N + x) * 4; dark = clamp(1 - lightOf(own, j) / max(1, lightOf(lidOnly, j)) - .12) * 1.1 * end * clamp((.3 - off) * 8); }
        const ink = max(dark, end * clamp((thick * (.35 + .65 * end * (1 - qx * qx * .6)) - abs(off)) * k * .8 + .5)); for (let c = 0; c < 3; c++) d[i + c] += (lash[c] - d[i + c]) * clamp(ink);
      }
      const near = Float32Array.from(hole); for (let r = 0; r < 3; r++) { const was = near.slice(); for (let i = N; i < N * N - N; i++) near[i] = (was[i] * 2 + was[i - 1] + was[i + 1] + was[i - N] + was[i + N]) / 6; }
      for (let i = 0; i < N * N; i++) d[i * 4 + 3] = out[i] ? 0 : 255 * clamp(near[i] * 1.4) * clamp((SHUT_REACH - max(abs(q(i % N)), abs(q(floor(i / N))))) * 6 - .5);
      g.putImageData(m, X, Y); return got.concat(light / 255, mid, half, span[2], span[3]);
    });
    return { sheet, lines };
  }
