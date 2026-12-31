  /* ---- Laying one picture of a head over another ----
     A service that is asked for "the same picture, only the mouth open" sends the head a little moved, a little larger and in a
     slightly other light. A move here is [a, b, x, y]: a point (u, v) of the new picture belongs at (a u - b v + x, b u + a v + y). */

  const STILL = [1, 0, 0, 0];
  const moved = ([a, b, x, y], [u, v]) => [a * u - b * v + x, b * u + a * v + y];
  const undone = ([a, b, x, y]) => { const n = a * a + b * b; return [a / n, -b / n, -(a * x + b * y) / n, (b * x - a * y) / n]; };

  /* The move that brings the points `from` closest to the points `to`. */
  function overPoints(from, to) {
    const f = average(from), t = average(to); let n = 0, a = 0, b = 0;
    from.forEach((p, i) => { const u = p[0] - f[0], v = p[1] - f[1], x = to[i][0] - t[0], y = to[i][1] - t[1]; n += u * u + v * v; a += u * x + v * y; b += u * y - v * x; });
    if (!n) return STILL; a /= n; b /= n; return [a, b, t[0] - a * f[0] + b * f[1], t[1] - b * f[0] - a * f[1]];
  }

  /* A grey copy, k times smaller, each point the mean of its square. */
  function greyed(p, k) {
    const w = floor(p.w / k), h = floor(p.h / k), d = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += grey(p.d, ((y * k + j) * p.w + x * k + i) * 4); d[y * w + x] = s / k / k; }
    return { w, h, d };
  }
  const readAt = ({ w, h, d }, x, y) => { const i = floor(x), j = floor(y); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return NaN; const u = x - i, v = y - j, k = j * w + i; return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + w] * (1 - u) + d[k + w + 1] * u) * v; };

  /* A small set of equations, by elimination. Null when it has no one answer. */
  function solved(A, b) {
    const n = b.length; for (let i = 0; i < n; i++) A[i].push(b[i]);
    for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (abs(A[r][i]) > abs(A[p][i])) p = r; if (abs(A[p][i]) < 1e-9) return null; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; } }
    return A.map((r, i) => r[n] / r[i]);
  }

  /* onTo(base, next, start, weigh): the move that makes `next` lie on `base`, from the pictures themselves. It begins with small copies,
     where a large shift is a small one, and lets the light be another (one factor, one amount). weigh(x, y) says how much a point
     counts: nothing where the change was asked for. Points that stay different count less and less. */
  function onTo(base, next, start, weigh) {
    let m = start.slice(), light = [1, 0]; const big = max(base.w, base.h);
    for (const k of [16, 8, 4, 2].filter((v) => big / v >= 24)) {
      const A = greyed(base, k), B = greyed(next, k), step = max(1, round(max(A.w, A.h) / 160)); let off = 30;
      for (let turn = 0; turn < 12; turn++) {
        /* Backwards: for a point of the base, where in the new picture it is. */
        const inv = undone(m), H = Array.from({ length: 6 }, () => new Float64Array(6)), g = new Float64Array(6), left = [];
        for (let y = 1; y < A.h - 1; y += step) for (let x = 1; x < A.w - 1; x += step) {
          const w0 = weigh((x + .5) * k, (y + .5) * k); if (!(w0 > 0)) continue; const [u, v] = moved(inv, [(x + .5) * k, (y + .5) * k]).map((q) => q / k - .5), s = readAt(B, u, v), gx = (readAt(B, u + 1, v) - readAt(B, u - 1, v)) / 2, gy = (readAt(B, u, v + 1) - readAt(B, u, v - 1)) / 2; if (s !== s || gx !== gx || gy !== gy) continue;
          const X = (x + .5) * k / big - .5, Y = (y + .5) * k / big - .5, r = A.d[y * A.w + x] - s * light[0] - light[1], w = w0 / (1 + (r / off) ** 2), J = [gx * X + gy * Y, gy * X - gx * Y, gx, gy].map((v) => v * light[0]).concat(s / 128, 1); left.push(abs(r));
          for (let i = 0; i < 6; i++) { g[i] += w * J[i] * r; for (let j = 0; j < 6; j++) H[i][j] += w * J[i] * J[j]; }
        }
        if (left.length < 40) break; for (let i = 0; i < 6; i++) H[i][i] += 1e-3 * H[i][i] + 1e-6;
        const d = solved(H.map((r) => Array.from(r)), Array.from(g)); if (!d) break; off = clamp(middle(left) * 2.5, 4, 30);
        /* The step is in dots of the small copy, about the middle of the picture. */
        const c = big / 2, a = d[0] * k / big, b = d[1] * k / big; light = [light[0] + d[4] / 128, light[1] + d[5]];
        /* The way back and this step are both moves of the same kind, so their numbers add up. */
        m = undone([inv[0] + a, inv[1] + b, inv[2] + d[2] * k - a * c + b * c, inv[3] + d[3] * k - b * c - a * c]); if (hypot(d[2], d[3]) < .01 && hypot(d[0], d[1]) < .01) break;
      }
    }
    return m;
  }

  /* The new picture as it lies on the base, on a sheet of the same size. Clear where it does not reach. */
  function laid(next, m, w, h) {
    const out = { w, h, d: new Uint8ClampedArray(w * h * 4) }, inv = undone(m), { d } = next;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [u, v] = moved(inv, [x + .5, y + .5]), U = u - .5, V = v - .5; let i = floor(U), j = floor(V), a = U - i, b = V - j; if (i < -1 || j < -1 || i >= next.w || j >= next.h) continue;
      if (i < 0) { i = 0; a = 0; } if (j < 0) { j = 0; b = 0; } const r = i < next.w - 1 ? 4 : 0, n = j < next.h - 1 ? next.w * 4 : 0, k = (j * next.w + i) * 4, o = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) out.d[o + c] = (d[k + c] * (1 - a) + d[k + r + c] * a) * (1 - b) + (d[k + n + c] * (1 - a) + d[k + n + r + c] * a) * b;
    }
    return out;
  }

  /* How a brightness in `next` reads in `base`: for eight steps of each colour the usual difference, over all that was not to change. Not one
     amount for all, because what a service made brighter ends at white: skin that is nearly white has moved less than hair. */
  function curveOf(base, next, mask, c, turned) {
    if (turned) return ranksOf(base, next, mask, c);
    const bins = Array.from({ length: 9 }, () => []); for (let y = 0; y < base.h; y += 3) for (let x = 0; x < base.w; x += 3) { const k = y * base.w + x, i = k * 4; if (mask[k] < .5 && base.d[i + 3] > 200 && next.d[i + 3] > 200) bins[round(next.d[i + c] / 32)].push(base.d[i + c] - next.d[i + c]); }
    const known = bins.map((l) => (l.length > 24 ? middle(l) : null)), near = (i) => { for (let r = 0; r < 9; r++) { if (known[i - r] !== undefined && known[i - r] !== null) return known[i - r]; if (known[i + r] !== undefined && known[i + r] !== null) return known[i + r]; } return 0; }, at = known.map((v, i) => near(i));
    return Float32Array.from({ length: 256 }, (_, v) => { const i = min(7, floor(v / 32)), u = v / 32 - i; return v + at[i] * (1 - u) + at[i + 1] * u; });
  }

  /* A head that has turned has no dot where it was, but it still has the same colours: the darkest tenth of the one is the darkest tenth of the other. */
  function ranksOf(base, next, mask, c) {
    const N = 24, sorted = [base, next].map((p) => { const l = []; for (let i = 0; i < mask.length; i += 5) if (mask[i] > .5 && base.d[i * 4 + 3] > 200 && next.d[i * 4 + 3] > 200) l.push(p.d[i * 4 + c]); return l.sort((a, b) => a - b); }), out = Float32Array.from({ length: 256 }, (_, v) => v); if (sorted[0].length < 200) return out;
    const marks = Array.from({ length: N + 1 }, (_, q) => sorted.map((l) => l[min(l.length - 1, floor(q / N * l.length))])); for (let v = 0; v < 256; v++) { let i = marks.findIndex((m) => m[1] >= v); if (i < 0) i = N; const b = marks[i], a = marks[max(0, i - 1)], u = b[1] > a[1] ? clamp((v - a[1]) / (b[1] - a[1])) : 1, d = (a[0] - a[1]) * (1 - u) + (b[0] - b[1]) * u; out[v] = v + d; } return out;
  }

  /* evened(base, next, mask, turned): the light of `next` made that of `base`: first by that curve, then by what is left on the rim of the patch,
     carried across it as an amount that may slope. Gives back how far the rims still are apart, which is large when it is another head. */
  function evened(base, next, mask, turned) {
    const { w, h } = base, dots = [], curves = [0, 1, 2].map((c) => curveOf(base, next, mask, c, turned)); for (let i = 0; i < next.d.length; i++) if ((i & 3) < 3) next.d[i] = curves[i & 3][next.d[i]];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = y * w + x, i = k * 4; if (mask[k] > .02 && mask[k] < .75 && base.d[i + 3] > 200 && next.d[i + 3] > 200) dots.push([x / w - .5, y / h - .5, i]); }
    if (turned || dots.length < 30) return 0; const plane = [];
    for (let c = 0; c < 3; c++) {
      let q = [0, 0, 0], off = 1e9;
      for (let turn = 0; turn < 4; turn++) {
        const H = [0, 1, 2].map(() => [0, 0, 0]), g = [0, 0, 0], left = [];
        for (const [x, y, i] of dots) { const J = [1, x, y], t = base.d[i + c] - next.d[i + c], r = t - q[0] - q[1] * x - q[2] * y, wt = 1 / (1 + (r / off) ** 2); left.push(abs(r)); for (let a = 0; a < 3; a++) { g[a] += wt * J[a] * t; for (let b = 0; b < 3; b++) H[a][b] += wt * J[a] * J[b]; } }
        H[1][1] += dots.length * .004; H[2][2] += dots.length * .004; q = solved(H, g) || q; off = max(3, middle(left) * 2.5);
      }
      plane.push(q);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (mask[y * w + x]) for (let c = 0; c < 3; c++) next.d[i + c] += plane[c][0] + plane[c][1] * (x / w - .5) + plane[c][2] * (y / h - .5); }
    return dots.reduce((s, [, , i]) => s + abs(base.d[i] - next.d[i]) + abs(base.d[i + 1] - next.d[i + 1]) + abs(base.d[i + 2] - next.d[i + 2]), 0) / dots.length / 3;
  }
