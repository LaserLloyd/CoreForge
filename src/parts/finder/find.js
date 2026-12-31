  /* ---- Which face of a picture, and how it is held ----
     A face here is { score, middle, unit, points: [eye, eye, nose, mouth] }; `unit` is its size: from eye to eye, or from the eyes to
     the mouth, whichever is more. */

  const EYE1 = 0, EYE2 = 1, NOSE = 2, MOUTH = 3;
  const gap = (a, b) => hypot(a[0] - b[0], a[1] - b[1]), half = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const faceAt = (score, points) => { const eyes = half(points[EYE1], points[EYE2]); return { score, points, middle: half(eyes, points[MOUTH]), unit: max(gap(points[EYE1], points[EYE2]), gap(eyes, points[MOUTH]) * .9) }; };
  /* The same face twice is one: the surer answer stays. */
  function apart(list) { const kept = []; list.sort((a, b) => b.score - a.score).forEach((f) => { if (!kept.some((k) => gap(k.middle, f.middle) < max(k.unit, f.unit) * .8)) kept.push(f); }); return kept; }
  /* From the side only one eye can be seen: the nose then lies beyond the other one, and both are close together. Which one is gone, or -1. */
  function turned(p) {
    const ax = [p[EYE2][0] - p[EYE1][0], p[EYE2][1] - p[EYE1][1]], wide = hypot(...ax), high = gap(half(p[EYE1], p[EYE2]), p[MOUTH]); if (!wide || wide > high * .62) return -1;
    const t = ((p[NOSE][0] - p[EYE1][0]) * ax[0] + (p[NOSE][1] - p[EYE1][1]) * ax[1]) / wide / wide; return t < -.12 ? EYE1 : t > 1.12 ? EYE2 : -1;
  }
  /* A head seen straight from the side: -1 when it looks to the left, 1 to the right, else 0. Both eyes are in one place, the nose well beyond them. */
  function sideways(p) { const eyes = half(p[EYE1], p[EYE2]), high = gap(eyes, p[MOUTH]), wide = gap(p[EYE1], p[EYE2]), ahead = (p[NOSE][0] - eyes[0]) / (high || 1); return wide < high * .55 && abs(ahead) > .22 ? (ahead < 0 ? -1 : 1) : 0; }
  /* The places of a picture where a smaller face can be, as square views that lap over each other. */
  function parts(w, h, share) { const size = max(min(w, h) * .6, max(w, h) * share), row = (n) => { const k = n > size ? ceil((n - size * .3) / (size * .7)) : 1; return Array.from({ length: k }, (_, i) => (k > 1 ? size / 2 + i * (n - size) / (k - 1) : n / 2)); }; return row(h).flatMap((y) => row(w).map((x) => ({ x, y, size, turn: 0 }))); }
  /* The main one first: large, near the middle, and sure. */
  function ranked(list, w, h) { const far = hypot(w, h) / 2, worth = (f) => f.score * f.unit ** .8 * (1 - .4 * gap(f.middle, [w / 2, h / 2]) / far); return list.sort((x, y) => worth(y) - worth(x)); }
