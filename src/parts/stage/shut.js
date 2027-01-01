  /* ---- The shut eye of a picture that has none ----
     A square around each eye is read off the picture. The eye and its lashes become a hole, and the hole is mended (patch.js) with skin,
     fur or paper from near by. Across it goes the line of the lashes, in the colour the lashes have. What lies in front of the eye, such as
     a fringe, stays. With a take of shut eyes the square shows that instead. It is the longest work of opening a character, so it is done in
     pieces (pieces.js). */

  const SHUT_REACH = 2.5, SHUT_SIDE = 160;                          // the square: this many half eyes to each side; its dots

  /* shutEyes(eyes, image, size, take, mouth): one sheet with up to four shut eyes, and for each where its line runs, how light its skin is and how large
     the eye is on the picture. mouth, when there is one, is not copied from. take, when there is one: { image, at, lines: [[hang, height, slope] | null] }. */
  function* shutEyes(eyes, image, size, take, mouth) {
    const N = SHUT_SIDE, sheet = canvasOf(N * 2, N * 2), g = sheet.getContext('2d', { willReadFrequently: true }), k = N / (SHUT_REACH * 2);
    /* A picture drawn so that the middle of the eye e is at (x, y) and half the eye is k dots. */
    const look = (g, e, i, at, x, y) => { const [cx, cy, ax, ay] = e.at, w = ax * ax + ay * ay; g.imageSmoothingQuality = 'high'; g.setTransform(k * ax / w, -k * ay / w, k * ay / w, k * ax / w, x - k * (cx * ax + cy * ay) / w, y - k * (cy * ax - cx * ay) / w); g.drawImage(i, ...at); g.setTransform(1, 0, 0, 1, 0, 0); };
    const lines = []; for (const [n, e] of eyes.entries()) {
      yield; const X = n % 2 * N, Y = floor(n / 2) * N, line = take && take.lines[n];
      if (!line) { const made = yield* shutEye(eyes, e, (g, x, y) => look(g, e, image, [0, 0, ...size], x, y), N, k, mouth); g.putImageData(made.picture, X, Y); lines.push(made.line); continue; }
      g.save(); g.beginPath(); g.rect(X, Y, N, N); g.clip(); look(g, e, image, [0, 0, ...size], X + N / 2, Y + N / 2); const was = g.getImageData(X, Y, N, N).data; look(g, e, take.image, take.at, X + N / 2, Y + N / 2); g.restore();
      const got = g.getImageData(X, Y, N, N), t = got.data, q = (i) => (i + .5 - N / 2) / k, other = new Float32Array(N * N); let light = 0, seen = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; if (abs(q(x)) < .6 && q(y) < line[0] - .3 && q(y) > line[0] - .7) { light += lightOf(t, i); seen++; } other[y * N + x] = abs(t[i] - was[i]) + abs(t[i + 1] - was[i + 1]) + abs(t[i + 2] - was[i + 2]) > 60 ? 1 : 0; }
      /* Round the eye, and further to both sides, to the ends of long lashes, where the take shows something else than the picture. */
      const spread = (o, by) => o.map((v, i) => (v + (o[i - 1] || 0) + (o[i + 1] || 0) + (o[i - N] || 0) + (o[i + N] || 0)) / by), firm = (o, least) => o.map((v) => (v > least ? 1 : 0)); let near = firm(spread(spread(other, 5), 5), .5); for (let r = 0; r < 4; r++) near = firm(spread(near, 1), .5); for (let r = 0; r < 4; r++) near = spread(near, 5);          // single dots are no lash
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) t[(y * N + x) * 4 + 3] = 255 * max(clamp(3.6 - 2 * Math.hypot(q(x), q(y) * 1.1)), clamp(near[y * N + x] * 1.4) * clamp((SHUT_REACH - abs(q(x))) * 6 - .5) * clamp((1.4 - abs(q(y))) * 5));
      g.putImageData(got, X, Y); lines.push(line.concat(light / max(1, seen) / 255, 0, 1, e.up, e.down));
    }
    return { sheet, lines };
  }

  function* shutEye(eyes, e, draw, N, k, mouth) {
    /* The picture around it, twice as far as the lid can reach. In here q() and p() are places in half eyes, i is a dot of the inner square, at(i) the same dot in the outer one. */
    const B = N * 2, off = N / 2, c2 = canvasOf(B, B), g = c2.getContext('2d', { willReadFrequently: true }); draw(g, N, N); const big = g.getImageData(0, 0, B, B).data; yield;
    const q = (v) => (v + .5 - N / 2) / k, p = (v) => (v + .5 - N) / k, at = (i) => (floor(i / N) + off) * B + i % N + off, all = Array.from({ length: N * N }, (_, i) => i);
    const arch = (x) => (abs(x) < 1 ? (1 - x * x) ** .7 : 0), inEye = (x, y, up, down, more, wide = 1) => { const a = arch(x / (wide + more)); return a > 0 && y > -(up + more) * a && y < (down + more) * a; };
    const apart = (s, c) => abs(big[s * 4] - c[0]) + abs(big[s * 4 + 1] - c[1]) + abs(big[s * 4 + 2] - c[2]);

    /* The skin is what lies below the eye: hair, brows and shades come from above and from the sides. Anything of quite another colour, and
       what is much darker, is not skin. A flat drawing says its colour itself. */
    const under = []; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) if (abs(p(x)) < .8 && p(y) > e.down + .2 && p(y) < e.down + .75 && big[(y * B + x) * 4 + 3] > 200) under.push((y * B + x) * 4);
    const paint = e.lid[3] > 0, usual = (l) => [0, 1, 2].map((c) => middle(l.map((s) => big[s + c]))), wider = []; for (let s = 0; s < B * B; s += 7) if (Math.hypot(p(s % B), p(floor(s / B))) > 1.4 && Math.hypot(p(s % B), p(floor(s / B))) < 2.6 && big[s * 4 + 3] > 200) wider.push(s * 4);
    let skin = paint ? e.lid.slice(0, 3).map((v) => v * 255) : usual(under); if (!paint && lightOf(skin, 0) < lightOf(usual(wider), 0) * .6) skin = usual(wider); const bright = max(1, lightOf(skin, 0));
    yield; const hue = (s) => { const l = max(.05, lightOf(big, s * 4) / bright); return skin.reduce((n, v, c) => n + abs(big[s * 4 + c] / l - v), 0) / bright; }, strange = new Uint8Array(B * B); for (let s = 0; s < B * B; s++) { strange[s] = big[s * 4 + 3] < 128 || (lightOf(big, s * 4) < bright * .36 && (hue(s) > .4 || lightOf(big, s * 4) < bright * .15)) || hue(s) > .8 || (paint && apart(s, skin) > 60) ? 1 : 0; }
    yield; const roughly = (l) => middle(l.map((s) => abs(lightOf(big, s) - lightOf(big, max(0, s - B * 4))))), grainy = max(roughly(under), roughly(wider));

    /* The eye: inside a generous ring, whatever is not skin; beside its corners only the white of it. Hair is told by its colour: what is no skin further out and comes in from there is in
       front of the eye. */
    yield; const top = paint ? .7 : min(.45, max(.28, e.reach * .8)), ring = all.map((i) => { const x = q(i % N), y = q(floor(i / N)); return inEye(x, y > 0 ? y : y * (e.up + .5) / (e.up + top), e.up, e.down, .5) ? 1 : 0; }), core = all.map((i) => (inEye(q(i % N), q(floor(i / N)), e.up, e.down, .1) ? 1 : 0));
    const other = []; if (paint) for (let s = 0; s < B * B; s += 3) if (strange[s] && big[s * 4 + 3] > 200 && lightOf(big, s * 4) > bright * .5 && Math.hypot(p(s % B), p(floor(s / B))) > 1.5) other.push(s * 4);
    yield; const hair = usual(other), front = new Uint8Array(N * N), list = [], hairs = (i) => big[at(i) * 4 + 3] > 127 && lightOf(big, at(i) * 4) > bright * .5 && (paint ? apart(at(i), hair) < 48 : hue(at(i)) > .8), hairy = (i) => hairs(i) && [i - 1, i + 1, i - N, i + N, i - 2, i + 2, i - N * 2, i + N * 2].filter((j) => j >= 0 && j < N * N && hairs(j)).length > 4;
    /* In flat colours the other colour there is most of tells it, elsewhere only another hue (a beak). The dark outline of a strand goes with it. */
    {
      const put = (i) => { if (ring[i] && !core[i] && !front[i] && hairy(i)) { front[i] = 1; list.push(i); } }; all.forEach((i) => { if (i > N && i < N * N - N && !ring[i] && hairy(i)) [i - 1, i + 1, i - N, i + N].forEach(put); }); while (list.length) { const i = list.pop(); [i - 1, i + 1, i - N, i + N].forEach(put); }
      for (let r = 0; r < (paint ? 2 : 0); r++) { const was = front.slice(); all.forEach((i) => { if (!was[i] && ring[i] && !core[i] && i > N && i < N * N - N && around4(was, i, N) && lightOf(big, at(i) * 4) < bright * .75) front[i] = 1; }); }
    }
    yield; const out = new Uint8Array(N * N); { const l = []; for (let i = 0; i < N; i++) l.push(i, N * N - 1 - i, i * N, i * N + N - 1); while (l.length) { const i = l.pop(); if (i < 0 || i >= N * N || out[i] || big[at(i) * 4 + 3] > 127) continue; out[i] = 1; l.push(i - 1, i + 1, i - N, i + N); } }
    yield; const eyeish = all.map((i) => (ring[i] && !front[i] && !out[i] && (strange[at(i)] || apart(at(i), skin) > 50 + 7 * grainy) && (abs(q(i % N)) < 1.12 || (!paint && lightOf(big, at(i) * 4) > bright * .75 && hue(at(i)) > .2)) ? 1 : 0));
    /* Its middle, half its width, how high and how low it really is. */
    yield; const span = [[-1, 1, 1], [1, 1, 1], [-1, 0, e.up], [1, 0, e.down]].map(([way, flat, given]) => { let far = 0; eyeish.forEach((v, i) => { if (!v) return; const a = q(flat ? i % N : floor(i / N)) * way, b = q(flat ? floor(i / N) : i % N); if (abs(b) < .3) far = max(far, a); }); return clamp(far, given * .6, given + .3); }), half = (span[0] + span[1]) / 2, mid = (span[1] - span[0]) / 2;
    yield; let hole = all.map((i) => (!out[i] && !front[i] && (eyeish[i] || inEye(q(i % N) - mid, q(floor(i / N)), span[2], span[3], .08, half)) ? 1 : 0));
    for (let r = 0; r < 4; r++) { yield; const was = hole; hole = was.map((v, i) => (v || (i > N && i < N * N - N && !front[i] && !out[i] && around4(was, i, N) && !(paint && abs(q(i % N)) > 1.05 && lightOf(big, at(i) * 4) < bright * .8)) ? 1 : 0)); }

    /* Skin over it, and none of it from an eye. */
    yield; const bad = strange.slice(); eyes.forEach((o) => { const dx = [o.at[0] - e.at[0], o.at[1] - e.at[1]], w = e.at[2] ** 2 + e.at[3] ** 2, x0 = (dx[0] * e.at[2] + dx[1] * e.at[3]) / w, y0 = (dx[1] * e.at[2] - dx[0] * e.at[3]) / w, s = Math.hypot(o.at[2], o.at[3]) / sqrt(w); for (let i = 0; i < B * B; i++) if (Math.hypot((p(i % B) - x0) / (1.35 * s), (p(floor(i / B)) - y0) / ((max(o.up, o.down) + .35) * s)) < 1) bad[i] = 1; });
    if (mouth) { const l = ['from', 'to', 'top', 'bottom'].map((n) => inFrame(mouth[n], e.at)), side = (c, f, more) => f(...l.map((v) => v[c])) + more, x0 = side(0, min, -.3), x1 = side(0, max, .3), y0 = side(1, min, -.3), y1 = side(1, max, .5); for (let i = 0; i < B * B; i++) { const x = p(i % B), y = p(floor(i / B)); if (x > x0 && x < x1 && y > y0 && y < y1) bad[i] = 1; } }
    for (let r = 0; r < 3; r++) { yield; const was = bad.slice(); for (let i = B; i < B * B - B; i++) if (!was[i] && p(floor(i / B)) < -e.up - .2 && around4(was, i, B)) bad[i] = 1; }       // the soft edge of a brow is brow
    yield; const lid = yield* mend(big, B, bad, hole, N, grainy), picture = g.createImageData(N, N), d = picture.data; all.forEach((i) => { for (let c = 0; c < 3; c++) d[i * 4 + c] = !hole[i] ? big[at(i) * 4 + c] : paint ? skin[c] : lid[i * 3 + c]; });

    /* The lashes: the darkest of what lies along the upper edge of the eye. */
    yield; const edge = all.filter((i) => { const x = q(i % N), y = q(floor(i / N)) + e.up * arch(x); return eyeish[i] && abs(x) < .85 && y > -.22 && y < .12; }).sort((i, j) => lightOf(big, at(i) * 4) - lightOf(big, at(j) * 4)).slice(0, 60), light = all.reduce((n, i) => (hole[i] ? [n[0] + lightOf(d, i * 4), n[1] + 1] : n), [0, 0]), tone = light[0] / max(1, light[1]);
    let lash = [0, 1, 2].map((c) => (edge.length > 20 ? edge.reduce((n, i) => n + big[at(i) * 4 + c], 0) / edge.length : 999)); if (paint) lash = e.lash.map((v) => v * 255); else if (lightOf(lash, 0) > tone * .5) lash = skin.map((v) => v * .36 * tone / bright);
    /* The line lies low in the eye and is flatter than its lower edge; a little shade below it, a little light on the lid above. */
    const tall = span[2] + span[3], hang = max(.12, -span[2] + tall * .74), thick = (paint ? .07 : .034) + tall * .012;
    yield; all.forEach((i) => {
      const x = (q(i % N) - mid) / half; if (abs(x) > 1.1 || !hole[i]) return; const y = q(floor(i / N)) - hang * (1 - min(1, x * x)), end = clamp((1.02 - abs(x)) * 4), shade = paint ? 1 : 1 + .05 * exp(-(((y + tall * .4) / (tall * .22)) ** 2)) - .2 * end * exp(-(((y - .03) / .1) ** 2)), ink = end * clamp((thick * (.3 + .7 * end * (1 - x * x * .6)) - abs(y)) * k * .7 + .5);
      for (let c = 0; c < 3; c++) d[i * 4 + c] = d[i * 4 + c] * shade * (1 - ink) + lash[c] * ink;
    });
    yield; let near = Float32Array.from(hole); for (let r = 0; r < (paint ? 3 : 6); r++) { const was = near.slice(); for (let i = N; i < N * N - N; i++) near[i] = (was[i] * 2 + was[i - 1] + was[i + 1] + was[i - N] + was[i + N]) / 6; }
    all.forEach((i) => { d[i * 4 + 3] = out[i] || front[i] ? 0 : 255 * clamp(near[i] * 1.4) * clamp((SHUT_REACH - max(abs(q(i % N)), abs(q(floor(i / N))))) * 6 - .5); });
    return { picture, line: [hang, 0, 0, tone / 255, mid, half, span[2], span[3]] };
  }
