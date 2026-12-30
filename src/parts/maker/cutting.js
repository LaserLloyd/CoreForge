  /* ---- Pictures as numbers: { w, h, d } with d as in ImageData. No page in here, so tests run it alone. ---- */

  const blank = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });
  const copy = (p) => ({ w: p.w, h: p.h, d: new Uint8ClampedArray(p.d) });
  const far = (d, i, c) => hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);
  const ramp = (v, a, b) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
  const middle = (list) => { const l = list.slice().sort((a, b) => a - b); return l[l.length >> 1] || 0; };
  const hex = (c) => '#' + c.map((v) => clamp(round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  /* The usual colour of the picture's rim, and how much of the rim has it. */
  function rim(p) {
    const at = []; for (let k = 0; k < 200; k++) { const q = k / 199; [[q, 0], [q, 1], [0, q], [1, q]].forEach(([x, y]) => at.push((round(y * (p.h - 1)) * p.w + round(x * (p.w - 1))) * 4)); }
    const c = [0, 1, 2].map((n) => middle(at.map((i) => p.d[i + n]))); return { c, share: at.filter((i) => far(p.d, i, c) < 40).length / at.length };
  }
  const pixels = (b, p) => ({ x: b[0] * p.w, y: b[1] * p.h, w: b[2] * p.w, h: b[3] * p.h });
  /* How far a point is from the middle of a box: 1 on its sides, 1.19 in its corners. */
  const away = (b, x, y) => { const u = (x - b.x - b.w / 2) / (b.w / 2), v = (y - b.y - b.h / 2) / (b.h / 2); return Math.sqrt(Math.sqrt(u * u * u * u + v * v * v * v)); };
  const GROW = 1.35;                                                                          // how much more than the box belongs to a feature
  /* 1 in and around a box, fading to 0 at `grow` times its size. */
  const inside = (b, x, y, grow) => 1 - ramp(away(b, x, y), grow * .9, grow);
  const around = (b, p, grow, fn) => { const cx = b.x + b.w / 2, cy = b.y + b.h / 2, x1 = max(1, floor(cx - b.w / 2 * grow)), x2 = min(p.w - 2, cx + b.w / 2 * grow), y1 = max(1, floor(cy - b.h / 2 * grow)), y2 = min(p.h - 2, cy + b.h / 2 * grow); for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) fn(x, y, (y * p.w + x) * 4); };

  /* A key colour the character does not have. */
  const KEYS = [[255, 0, 255], [0, 255, 0], [0, 0, 255], [0, 255, 255], [255, 128, 0]];
  function keyColour(p) {
    let best = KEYS[0], most = -1;
    KEYS.forEach((k) => { const near = []; for (let i = 0; i < p.d.length; i += 4 * 37) if (p.d[i + 3] > 128) near.push(far(p.d, i, k)); near.sort((a, b) => a - b); const v = near[floor(near.length * .01)] || 0; if (v > most) { most = v; best = k; } });
    return best;
  }
  /* The flat colour becomes see-through, and its shine leaves the edges. Null when the back is not flat. */
  function keyed(p, key) {
    const r = rim(p); if (r.share < .8 || hypot(r.c[0] - key[0], r.c[1] - key[1], r.c[2] - key[2]) > 150) return null;
    const out = copy(p), d = out.d, k = r.c, W = p.w, off = new Uint8Array(p.w * p.h); for (let q = 0; q < off.length; q++) off[q] = far(p.d, q * 4, k) < 48 ? 1 : 0;
    /* The shine of the back is only at its edge. A tongue that is a little like the key colour, in the middle of a mouth, is none. */
    const edge = (q) => { const x = q % W, y = (q - x) / W; for (let v = max(0, y - 3); v <= min(p.h - 1, y + 3); v++) for (let u = max(0, x - 3); u <= min(W - 1, x + 3); u++) if (off[v * W + u]) return true; return false; };
    for (let i = 0; i < d.length; i += 4) {
      let a = ramp(far(d, i, k), 48, 150); if (a > 0 && a < 1 && !edge(i / 4)) a = 1; d[i + 3] = d[i + 3] * a;
      if (a > 0 && a < 1) for (let n = 0; n < 3; n++) d[i + n] = clamp((d[i + n] - k[n] * (1 - a)) / a, 0, 255);
    }
    return out;
  }
  const grey = (d, i) => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;

  /* fit(a, b, skip): where picture b lies on a: { s, x, y, off }: b's point q is a's point q * s + (x, y). off: how far apart they still are, 0 to 1. */
  function fit(a, b, skip) {
    const n = 72, small = (p) => { const o = new Float32Array(n * n * 2); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (floor((y + .5) / n * p.h) * p.w + floor((x + .5) / n * p.w)) * 4; o[(y * n + x) * 2] = grey(p.d, i); o[(y * n + x) * 2 + 1] = p.d[i + 3] / 255; } return o; };
    const A = small(a), B = small(b), cost = (s, dx, dy) => {
      let sum = 0, all = 0;
      for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) {
        const w = B[(y * n + x) * 2 + 1]; if (w < .5) continue; const u = round((x + .5) * s + dx - .5), v = round((y + .5) * s + dy - .5); if (u < 0 || v < 0 || u >= n || v >= n) { sum += .25; all++; continue; }
        if (skip && skip((u + .5) / n, (v + .5) / n)) continue; sum += min(1, abs(A[(v * n + u) * 2] - B[(y * n + x) * 2]) / 128); all++;
      }
      return all > 40 ? sum / all : 1;
    };
    let best = { s: 1, x: 0, y: 0, off: cost(1, 0, 0) };
    [[.05, 3, 2], [.02, 1, 2], [.008, .5, 2]].forEach(([ds, dm, r]) => { const c = best; for (let i = -r; i <= r; i++) for (let j = -r - 1; j <= r + 1; j++) for (let k = -r - 1; k <= r + 1; k++) { const s = c.s + i * ds, x = c.x + j * dm + (c.s - s) * n / 2, y = c.y + k * dm + (c.s - s) * n / 2, off = cost(s, x, y); if (off < best.off - 1e-4) best = { s, x, y, off }; } });
    return { s: best.s, x: best.x / n, y: best.y / n, off: best.off };
  }
  /* b laid on a picture of a's size, by what fit() found. */
  function laid(a, b, f) {
    const out = blank(a.w, a.h);
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
      const u = (x / a.w - f.x) / f.s * b.w, v = (y / a.h - f.y) / f.s * b.h, u0 = floor(u), v0 = floor(v); if (u0 < 0 || v0 < 0 || u0 >= b.w - 1 || v0 >= b.h - 1) continue;
      const fu = u - u0, fv = v - v0, i = (y * a.w + x) * 4, at = [[0, (1 - fu) * (1 - fv)], [4, fu * (1 - fv)], [b.w * 4, (1 - fu) * fv], [b.w * 4 + 4, fu * fv]], j = (v0 * b.w + u0) * 4; let al = 0, r = 0, g = 0, bl = 0;
      at.forEach(([o, w]) => { const q = b.d[j + o + 3] * w; al += q; r += b.d[j + o] * q; g += b.d[j + o + 1] * q; bl += b.d[j + o + 2] * q; });
      if (al > 0) { out.d[i] = r / al; out.d[i + 1] = g / al; out.d[i + 2] = bl / al; out.d[i + 3] = al; }
    }
    return out;
  }

  /* survey(p, b): what is skin around a box, and what stands out from it, in one piece each: hair that comes in from outside, or the feature itself. */
  function survey(p, b) {
    const pad = max(b.h * .7, b.w * .5), X = max(1, floor(b.x - b.w * .5)), Y = max(1, floor(b.y - pad)), w = min(p.w - 1 - X, round(b.w * 2)), h = min(p.h - 1 - Y, round(b.h + pad * 2)), ring = [[], [], []], mark = new Uint8Array(max(0, w * h)), found = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = away(b, x + X, y + Y); if (r < 1.2 || r > 1.65) continue; const i = ((y + Y) * p.w + x + X) * 4; if (p.d[i + 3] > 128) for (let c = 0; c < 3; c++) ring[c].push(p.d[i + c]); }
    const s = { X, Y, w, h, mark, found, pad, skin: ring[0].length > 20 ? ring.map(middle) : null, outer: () => false, tied: 0 }; if (!s.skin) return s;
    const out = (k) => { const x = k % w; return far(p.d, (((k - x) / w + Y) * p.w + x + X) * 4, s.skin) > 40; }; let hidden = 0, inBox = 0, odd = 0; for (let i = 0; i < ring[0].length; i++) if (hypot(ring[0][i] - s.skin[0], ring[1][i] - s.skin[1], ring[2][i] - s.skin[2]) > 40) odd++;
    if (odd > ring[0].length * .35) { s.skin = null; return s; }                             // feathers and patterns have no one colour
    for (let k = 0; k < w * h; k++) {
      if (mark[k] || !out(k)) continue; const heap = [k], all = []; mark[k] = 1; let a = 1e9, c = 1e9, e = -1, f = -1;
      while (heap.length) { const q = heap.pop(), x = q % w, y = (q - x) / w; all.push(q); a = min(a, x); e = max(e, x); c = min(c, y); f = max(f, y); [x > 0 && q - 1, x < w - 1 && q + 1, y > 0 && q - w, y < h - 1 && q + w].forEach((z) => { if (z !== false && !mark[z] && out(z)) { mark[z] = 1; heap.push(z); } }); }
      if (a === 0 || c === 0 || e === w - 1 || f === h - 1) all.forEach((q) => { mark[q] = 2; if (away(b, q % w + X, floor(q / w) + Y) < .8) hidden++; }); else if (all.length > 5) found.push([a, c, e, f, all.length]);
    }
    around(b, p, .8, (x, y) => { if (away(b, x, y) < .8) inBox++; });
    s.tied = hidden / max(1, inBox); if (hidden < inBox * .35) s.outer = (x, y) => away(b, x, y) > 1.08 && x >= X && y >= Y && x < X + w && y < Y + h && mark[(y - Y) * w + x - X] === 2;   // hair right across an eye: then there is no telling them apart
    return s;
  }
  /* snug(p, b): the same box drawn tight around what it is about. A box that finds nothing sensible stays. In shares. */
  function snug(p, share) {
    const b = pixels(share, p), s = survey(p, b), away = (f) => abs(s.Y + (f[1] + f[3]) / 2 - b.y - b.h / 2);
    const near = s.found.filter((f) => abs(s.X + (f[0] + f[2]) / 2 - b.x - b.w / 2) <= b.w * .6 && away(f) <= b.h * .5 + s.pad * .7), worth = (f) => f[4] / (1 + 2 * away(f) / b.h), first = near.sort((f, g) => worth(g) - worth(f))[0]; if (!first) return share;
    /* The main piece, and what belongs to it: a brow above an eye does not. */
    let [x1, y1, x2, y2] = first; const gap = max((y2 - y1) * .35, (x2 - x1) * .15);
    near.forEach(([a, c, e, f, n]) => { if (n < first[4] * .12 || c - y2 > gap || y1 - f > gap || a - x2 > b.w * .4 || x1 - e > b.w * .4) return; x1 = min(x1, a); y1 = min(y1, c); x2 = max(x2, e); y2 = max(y2, f); });
    const W = x2 - x1 + 1, H = y2 - y1 + 1; return W > b.w * .4 && W < b.w * 1.6 && H > b.h * .25 && H < max(b.h * 1.8, b.w * .6) ? tidy([(s.X + x1) / p.w, (s.Y + y1) / p.h, W / p.w, H / p.h]) : share;
  }
  /* A thin ring around the box is a pair of glasses, not the eye: it stays on the face. */
  const ringed = (b, [l, t, r, u, n]) => l < b.x && t < b.y && r > b.x + b.w && u > b.y + b.h && n < (r - l) * (u - t) * .34;
  /* wider(p, b): the survey of a box that may have been drawn too small: inside an eye all around is the white of the eye, not skin. */
  function wider(p, b) { const s = survey(p, b), t = survey(p, { x: b.x - b.w * .6, y: b.y - b.h * .6, w: b.w * 2.2, h: b.h * 2.2 }); return t.skin && (!s.skin || hypot(...t.skin.map((v, c) => v - s.skin[c])) > 40) ? t : s; }
  /* reach(p, b, not): a box with all of what it cuts through, such as the lashes of an eye; `not` is a box whose things stay out. */
  function reach(p, b, not) {
    const s = wider(p, b); if (!s.skin) return b; let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
    s.found.forEach(([a, c, e, f, n]) => { const l = s.X + a, t = s.Y + c, r = s.X + e + 1, u = s.Y + f + 1; if (n < 12 || r < b.x || l > b.x + b.w || u < b.y || t > b.y + b.h || r - l > b.w * 1.8 || u - t > b.h * 2.2 || ringed(b, [l, t, r, u, n]) || (not && away(not, (l + r) / 2, (t + u) / 2) < 1)) return; x1 = min(x1, l); y1 = min(y1, t); x2 = max(x2, r); y2 = max(y2, u); });
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  /* smooth(p, b, s): what lies around a box, drawn across it: a face without that feature. Hair is left alone and lends no colour. */
  function smooth(p, b, s = survey(p, b), grow = GROW) {
    const list = []; around(b, p, grow, (x, y, i) => { if (inside(b, x, y, grow) > 0 && !s.outer(x, y)) list.push(i); }); if (!list.length) return;
    const d = p.d, W = p.w * 4, at = new Map(list.map((i, n) => [i, n])), v = new Float32Array(list.length * 3), skin = s.skin || [0, 1, 2].map((c) => d[list[0] - 4 + c]);
    for (let k = 0; k < list.length; k++) for (let c = 0; c < 3; c++) v[k * 3 + c] = skin[c];
    const near = list.map((i) => [i - 4, i + 4, i - W, i + W].map((j) => (at.has(j) ? at.get(j) : s.skin && far(d, j, skin) > 40 ? null : -1 - j)).filter((j) => j !== null));
    for (let pass = 0; pass < 120; pass++) for (let q = 0; q < list.length; q++) { const k = pass & 1 ? list.length - 1 - q : q, o = near[k]; if (!o.length) continue; for (let c = 0; c < 3; c++) { let sum = 0; for (let m = 0; m < o.length; m++) sum += o[m] >= 0 ? v[o[m] * 3 + c] : d[-1 - o[m] + c]; v[k * 3 + c] += (sum / o.length - v[k * 3 + c]) * 1.7; } }
    list.forEach((i, k) => { const q = i / 4, a = inside(b, q % p.w, floor(q / p.w), grow); for (let c = 0; c < 3; c++) d[i + c] += (v[k * 3 + c] - d[i + c]) * a; });
  }
  /* cut(p, bare, b): only what makes the feature, as a small picture: where the two differ. */
  function cut(p, bare, b, s = survey(p, b), grow = GROW, not = () => false) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, x0 = max(0, floor(cx - b.w / 2 * grow)), y0 = max(0, floor(cy - b.h / 2 * grow)), w = min(p.w - x0, round(b.w * grow)), h = min(p.h - y0, round(b.h * grow)), out = blank(max(1, w), max(1, h)); let sum = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y + y0) * p.w + x + x0) * 4, j = (y * w + x) * 4, a = s.outer(x + x0, y + y0) || not(x + x0, y + y0) ? 0 : ramp(far(p.d, i, [bare.d[i], bare.d[i + 1], bare.d[i + 2]]), 10, 34); for (let c = 0; c < 3; c++) out.d[j + c] = p.d[i + c]; out.d[j + 3] = a * p.d[i + 3]; sum += a; }
    return { img: out, at: [x0, y0, out.w, out.h], full: sum / (out.w * out.h) };
  }
  /* The darkest fifth and the middle colour of a box: for lines and lids of our own. */
  function shades(p, b) { const l = []; around(b, p, 1, (x, y, i) => { if (p.d[i + 3] > 200) l.push([p.d[i], p.d[i + 1], p.d[i + 2], grey(p.d, i)]); }); l.sort((a, z) => a[3] - z[3]); const mean = (q) => [0, 1, 2].map((c) => q.reduce((s, v) => s + v[c], 0) / max(1, q.length)); return l.length ? { dark: mean(l.slice(0, max(1, floor(l.length * .12)))), mid: mean(l) } : { dark: [40, 30, 35], mid: [200, 160, 140] }; }

  /* pieces(w, h, is): what hangs together of the points where is(k) is true, largest first: { all: the points, box }. */
  function pieces(w, h, is) {
    const seen = new Uint8Array(w * h), out = [];
    for (let k = 0; k < w * h; k++) {
      if (seen[k] || !is(k)) continue; const heap = [k], all = []; seen[k] = 1; let a = w, c = h, e = 0, f = 0;
      while (heap.length) { const q = heap.pop(), x = q % w, y = (q - x) / w; all.push(q); a = min(a, x); e = max(e, x); c = min(c, y); f = max(f, y); for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const X = x + u, Y = y + v, z = Y * w + X; if (X >= 0 && Y >= 0 && X < w && Y < h && !seen[z] && is(z)) { seen[z] = 1; heap.push(z); } } }
      out.push({ all, box: [a, c, e, f] });
    }
    return out.sort((x, y) => y.all.length - x.all.length);
  }
  /* The boxes of an eye and its brow can lie over each other. What hangs together goes to one of them, or a closed eye keeps
     the lash that went with the brow. Gives not(feature) for cut(): is this point the other one's? */
  function shareOut(p, bare, eye, brow) {
    const x0 = max(0, floor(min(eye.x - eye.w * .3, brow.x - brow.w * .3))), y0 = max(0, floor(min(eye.y - eye.h * .3, brow.y - brow.h * .5))), w = min(p.w - x0, round(max(eye.x + eye.w * 1.3, brow.x + brow.w * 1.3)) - x0), h = min(p.h - y0, round(max(eye.y + eye.h * 1.3, brow.y + brow.h * 1.5)) - y0), whose = new Uint8Array(w * h);
    const at = (k) => (floor(k / w) + y0) * p.w + k % w + x0;
    pieces(w, h, (k) => { const i = at(k) * 4; return far(p.d, i, [bare.d[i], bare.d[i + 1], bare.d[i + 2]]) > 24; }).forEach(({ all }) => {
      let e = 0, b = 0; all.forEach((k) => { const x = k % w + x0, y = floor(k / w) + y0, E = away(eye, x, y), O = away(brow, x, y); if (E < 1.1 && E < O) e++; else if (O < 1.1) b++; });
      const n = e >= b ? 1 : 2; all.forEach((k) => { const x = k % w, y = floor(k / w); for (let v = max(0, y - 2); v <= min(h - 1, y + 2); v++) for (let u = max(0, x - 2); u <= min(w - 1, x + 2); u++) { const z = v * w + u; if (!whose[z] || (u === x && v === y)) whose[z] = n; } });
    });
    return (mine) => (x, y) => { const u = x - x0, v = y - y0, n = u >= 0 && v >= 0 && u < w && v < h ? whose[v * w + u] : 0; return n > 0 && n !== mine && away(n === 1 ? eye : brow, x, y) < GROW * .9; };        // only where the other one's cut takes it
  }
  /* A drawn pair of eyes, cleaned: the two lids and what belongs to them. A crease, loose lashes and strokes beside them look
     like the open eye that was not taken away. False when there is no pair. */
  function onlyLids(k, row) {
    const Y = floor(row * k.h / 2), h = floor((row + 1) * k.h / 2) - Y, all = pieces(k.w, h, (q) => k.d[(q + Y * k.w) * 4 + 3] > 60); if (!all.length) return false;
    const main = all.filter((q) => q.all.length >= all[0].all.length * .25), x1 = min(...main.map((q) => q.box[0])), x2 = max(...main.map((q) => q.box[2])), half = [[0, 0], [0, 0]], W = x2 - x1 + 1; let mid = 0;
    main.forEach((q) => q.all.forEach((z) => { const s = half[z % k.w < (x1 + x2) / 2 ? 0 : 1]; s[0]++; s[1] += floor(z / k.w); if (abs(z % k.w - (x1 + x2) / 2) < W * .08) mid++; }));               // by halves: a bridge may join them, a line may have a gap
    if (mid / .16 > (half[0][0] + half[1][0]) * .75 || min(half[0][0], half[1][0]) < max(half[0][0], half[1][0]) * .5 || abs(half[0][1] / half[0][0] - half[1][1] / half[1][0]) > h * .2) return false;
    all.forEach((q) => { if (main.indexOf(q) < 0) q.all.forEach((z) => { const x = z % k.w, y = floor(z / k.w); for (let v = max(0, y - 2); v <= min(h - 1, y + 2); v++) for (let u = max(0, x - 2); u <= min(k.w - 1, x + 2); u++) { const i = ((v + Y) * k.w + u) * 4 + 3; if (k.d[i] <= 60 || (u === x && v === y)) k.d[i] = 0; } }); });
    return true;
  }
  /* Services like to draw full lips with an outline. On a face whose own mouth is a line that is a ring around the mouth, of
     another skin. lipsOf() finds their colour, or null when what is drawn has none; peel() leaves the opening and its line. */
  function depth(k, [X, Y, w, h]) {                                                            // how far each point is from the outside, counted in points
    const d = new Uint16Array(w * h).fill(65535), heap = [], full = (q) => k.d[((floor(q / w) + Y) * k.w + q % w + X) * 4 + 3] > 90;
    for (let q = 0; q < w * h; q++) { const x = q % w, y = floor(q / w); if ((x === 0 || y === 0 || x === w - 1 || y === h - 1) && !full(q)) { d[q] = 0; heap.push(q); } }
    for (let n = 0; n < heap.length; n++) { const q = heap[n], x = q % w, y = floor(q / w); [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].forEach(([u, v]) => { const z = v * w + u; if (u < 0 || v < 0 || u >= w || v >= h) return; const to = full(z) ? d[q] + 1 : d[q]; if (d[z] === 65535 && (full(z) || d[q] === 0)) { d[z] = to; heap.push(z); } }); }
    return d;
  }
  /* Is this colour only skin on its way to a dark line? */
  const faded = (d, i, skin) => { let t = 0, all = 0; for (let c = 0; c < 3; c++) { t += d[i + c] * skin[i + c]; all += skin[i + c] * skin[i + c]; } t = clamp(t / (all || 1)); return hypot(d[i] - skin[i] * t, d[i + 1] - skin[i + 1] * t, d[i + 2] - skin[i + 2] * t) < 28; };
  /* The marks move many times over the same sheet: what does not depend on them is worked out once. */
  const known = new WeakMap();
  function once(sheet, key, work) { const had = known.get(sheet); if (had && had.key === key.join()) return had.got; const got = work(keyed(sheet, key)); known.set(sheet, { key: key.join(), got }); return got; }
  function lipsOf(k, crop) {
    const [X, Y, w, h] = crop, d = depth(k, crop), band = max(3, h * .16), bins = new Map(); let all = 0;
    for (let q = 0; q < w * h; q++) { if (!d[q] || d[q] === 65535) continue; all++; if (d[q] > band) continue; const i = ((floor(q / w) + Y) * k.w + q % w + X) * 4; if (grey(k.d, i) < 70) continue; const key = [0, 1, 2].map((c) => k.d[i + c] >> 5).join(), b = bins.get(key) || [0, 0, 0, 0]; b[0]++; for (let c = 0; c < 3; c++) b[c + 1] += k.d[i + c]; bins.set(key, b); }
    const best = [...bins.values()].sort((a, b) => b[0] - a[0])[0]; if (!best) return null; const colour = [1, 2, 3].map((c) => best[c] / best[0]), light = grey(colour, 0), i4 = (q) => ((floor(q / w) + Y) * k.w + q % w + X) * 4; let n = 0, rimN = 0, dark = 0;
    for (let q = 0; q < w * h; q++) { if (!d[q] || d[q] === 65535) continue; const i = i4(q); if (far(k.d, i, colour) < 50) n++; if (d[q] === 2) { rimN++; if (grey(k.d, i) < light - 60) dark++; } }
    // Lips are a ring: a dark line outside, their colour, and an opening in it. The inside of a mouth or its teeth are none.
    const hole = pieces(w, h, (q) => d[q] > band * .6 && d[q] !== 65535 && far(k.d, i4(q), colour) >= 60)[0];
    return { colour, d, light, ring: n > all * .2 && dark > rimN * .6 && !!hole && hole.all.length > all * .04 };
  }
  function peel(k, crop, { colour, d }) {
    const [X, Y, w, h] = crop, i4 = (q) => ((floor(q / w) + Y) * k.w + q % w + X) * 4, lip = (q) => far(k.d, i4(q), colour) < 60;
    // The outline is as thick as it takes, from outside, to reach the lip.
    const reach = []; for (let q = 0; q < w * h; q++) if (d[q] && d[q] !== 65535 && lip(q)) { const x = q % w, y = floor(q / w); if ((y > 0 && d[q - w] < d[q] && !lip(q - w)) || (y < h - 1 && d[q + w] < d[q] && !lip(q + w))) reach.push(d[q]); }
    const line = min(max(2, middle(reach) + 1), h * .2), keep = new Uint8Array(w * h), inner = pieces(w, h, (q) => d[q] > line && d[q] !== 65535 && !lip(q)); if (!inner.length) return null;
    const need = max(12, inner[0].all.length * .08); inner.forEach(({ all }) => { if (all.length >= need) all.forEach((q) => { keep[q] = 1; }); });
    // Strokes that stick out of the opening were the folds of the lips: what is no thicker than a line goes.
    const thick = new Uint8Array(w * h), solid = (x, y) => { for (let v = y - 2; v <= y + 2; v++) for (let u = x - 2; u <= x + 2; u++) if (u < 0 || v < 0 || u >= w || v >= h || !keep[v * w + u]) return false; return true; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (keep[y * w + x] && solid(x, y)) for (let v = y - 2; v <= y + 2; v++) for (let u = x - 2; u <= x + 2; u++) thick[v * w + u] = 1;
    const back = new Uint8Array(w * h); for (let q = 0; q < w * h; q++) if (keep[q]) { const x = q % w, y = floor(q / w); for (let v = max(0, y - 3); v <= min(h - 1, y + 3) && !back[q]; v++) for (let u = max(0, x - 3); u <= min(w - 1, x + 3); u++) if (thick[v * w + u]) { back[q] = 1; break; } }
    keep.set(back);                                                                          // with its whole line
    let x1 = w, y1 = h, x2 = 0, y2 = 0, n = 0;
    for (let q = 0; q < w * h; q++) {
      const x = q % w, y = floor(q / w); if (keep[q]) { n++; x1 = min(x1, x); x2 = max(x2, x); y1 = min(y1, y); y2 = max(y2, y); continue; }
      let near = 0; for (let v = max(0, y - 1); v <= min(h - 1, y + 1); v++) for (let u = max(0, x - 1); u <= min(w - 1, x + 1); u++) near += keep[v * w + u];
      const i = i4(q); if (near && !lip(q)) k.d[i + 3] = k.d[i + 3] * min(1, near / 3); else k.d[i + 3] = 0;                // a soft edge, one point wide
    }
    return n > w * h * .02 && x2 - x1 > w * .15 ? { crop: [X + max(0, x1 - 1), Y + max(0, y1 - 1), min(w, x2 - x1 + 3), min(h, y2 - y1 + 3)] } : null;
  }

  /* cells(sheet, columns, rows): the drawing in each cell of a keyed sheet, or null with a reason. */
  function cells(p, cols, rows) {
    const cw = p.w / cols, chh = p.h / rows, out = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let x1 = 1e9, y1 = 1e9, x2 = -1, y2 = -1, n = 0; const X = floor(c * cw), Y = floor(r * chh), X2 = floor((c + 1) * cw), Y2 = floor((r + 1) * chh);
      for (let y = Y; y < Y2; y++) for (let x = X; x < X2; x++) if (p.d[(y * p.w + x) * 4 + 3] > 90) { n++; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; }
      const share = n / (cw * chh), why = share < .002 ? 'empty' : share > .8 ? 'full' : x1 <= X || x2 >= X2 - 1 || y1 <= Y || y2 >= Y2 - 1 ? 'over the edge' : '';
      out.push(why ? { why } : { crop: [max(0, x1 - 1), max(0, y1 - 1), x2 - x1 + 3, y2 - y1 + 3] });
    }
    return out;
  }
