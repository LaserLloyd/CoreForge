  /* ---- A chest that moves while its dots are set ----
     The picture itself, bent by the same sums that move it on the stage (deform.js), in a small even bounce. It is laid over the working picture, only where
     something moves, and goes still a moment after the last change. The layers of the finished character are not needed for it, so it follows a drag at once. */
  function swinger(canvas) {
    const g = canvas.getContext('2d'), BEAT = 8, STEP = 1 / 60, SOON = .6, LASTS = 1900; let want = null, live = null, next = null, t = 0, amp = 0, raf = 0, last = 0, ends = 0, made = 0, sheet = null, spare = 0;
    /* The same bounce for every one of them, so one that is made in the middle of it can be brought to the same moment before it is seen. */
    const push = (at, big) => [amp * big * .1 * Math.sin(at * BEAT / 2), amp * big * .34 * Math.sin(at * BEAT)];
    function softOf({ sign, pair, face, p }) {
      const { cleanSofts, softsOf } = UI.stage.sums, size = [p.w, p.h], soft = softsOf(cleanSofts([{ kind: 'bust', name: 'chest', pair }], (v) => v, {}, () => {}), { head: face.head, neck: face.neck }, size); soft.load({});
      const xs = pair.flatMap(({ at, size: s }) => [at[0] - s[0] * 1.9, at[0] + s[0] * 1.9]), ys = pair.flatMap(({ at, size: s }) => [at[1] - s[1] * 1.9, at[1] + s[1] * 1.9]), x = max(0, floor(min(...xs))), y = max(0, floor(min(...ys))), box = [x, y, max(1, min(p.w, ceil(max(...xs))) - x), max(1, min(p.h, ceil(max(...ys))) - y)];
      return { sign, soft, p, box, big: (pair[0].size[1] + pair[1].size[1]) / 2, t: t - SOON };
    }
    const move = (one) => { one.soft.step(STEP, [0, 0, 0, 0], [0, 0, 0, 0], 0, false, push(one.t, one.big), {}); one.t += STEP; };
    /* Each dot of the sheet from where the map says it has come. Gives how far the furthest has. */
    function paint({ soft, p, box: [bx, by, bw, bh] }) {
      const map = soft.draw(), m = map.data, W = map.width, H = map.height, k = min(1, Math.sqrt(150000 / (bw * bh))), w = max(1, round(bw * k)), h = max(1, round(bh * k)), d = p.d; if (canvas.width !== w || canvas.height !== h || !sheet) { canvas.width = w; canvas.height = h; sheet = g.createImageData(w, h); } const out = sheet.data; let most = 0;
      Object.assign(canvas.style, { left: bx / p.w * 100 + '%', top: by / p.h * 100 + '%', inlineSize: bw / p.w * 100 + '%', blockSize: bh / p.h * 100 + '%' });
      for (let j = 0, o = 0; j < h; j++) {
        const y = by + (j + .5) / h * bh, v = clamp(y / p.h * H - .5, 0, H - 1.001), v0 = v | 0, b = v - v0;
        for (let i = 0; i < w; i++, o += 4) {
          const x = bx + (i + .5) / w * bw, u = clamp(x / p.w * W - .5, 0, W - 1.001), u0 = u | 0, a = u - u0, q = (v0 * W + u0) * 2, r = q + W * 2, dx = (m[q] * (1 - a) + m[q + 2] * a) * (1 - b) + (m[r] * (1 - a) + m[r + 2] * a) * b, dy = (m[q + 1] * (1 - a) + m[q + 3] * a) * (1 - b) + (m[r + 1] * (1 - a) + m[r + 3] * a) * b, far = abs(dx) + abs(dy);
          if (far < .15) { out[o + 3] = 0; continue; } if (far > most) most = far;
          const X = clamp(x - dx - .5, 0, p.w - 1.001), Y = clamp(y - dy - .5, 0, p.h - 1.001), x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, s = (y0 * p.w + x0) * 4, z = s + (y0 < p.h - 1 ? p.w * 4 : 0), n = x0 < p.w - 1 ? 4 : 0; for (let c = 0; c < 4; c++) out[o + c] = (d[s + c] * (1 - fx) + d[s + n + c] * fx) * (1 - fy) + (d[z + c] * (1 - fx) + d[z + n + c] * fx) * fy; if (far < .9) out[o + 3] *= (far - .15) / .75;
        }
      }
      g.putImageData(sheet, 0, 0); return most;
    }
    function frame(now) {
      raf = requestAnimationFrame(frame); spare = min(.1, spare + (now - last) / 1000); last = now; const n = floor(spare / STEP); if (!n) return; spare -= n * STEP; const on = now < ends; amp = clamp(amp + (on ? 1 : -1) * n * STEP / (on ? .25 : .5));
      for (let i = 0; i < n; i++) { if (live) move(live); t += STEP; }
      if (on && want && !next && (!live || live.sign !== want.sign) && now - made > 110) { made = now; next = softOf(want); }
      if (next) { for (let i = 0; i < n + 6 && next.t < t - STEP / 2; i++) move(next); if (next.t >= t - STEP / 2) { live = next; next = null; } }
      if (!live) return; const most = paint(live); canvas.hidden = false; if (!on && !amp && most < .5) stop();
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; live = next = null; amp = 0; canvas.hidden = true; }
    return {
      /* The dots are there now: it moves, and for a moment longer. Whoever wants no motion sees none. */
      play(pair, face, p) { if (UI.still()) return; want = { sign: JSON.stringify(pair), pair: JSON.parse(JSON.stringify(pair)), face, p }; const now = performance.now(); ends = now + LASTS; if (!raf) { last = now; spare = 0; made = 0; raf = requestAnimationFrame(frame); } },
      stop, get on() { return !!raf; }
    };
  }
