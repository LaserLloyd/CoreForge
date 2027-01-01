  /* ---- Under a chest: where each half ends below, and what comes to be seen there when it lifts. Of the picture's own dots alone; no page in here. ----
     All lists are of one box, w by h; dots three numbers a dot, body 0 to 1. */
  const FOLD = { around: .3, steep: .55, least: .045, clearer: 1.5, deep: .42, darkest: .3, mirror: 1.1 };

  /* The brightness of a dot, 0 to 1. */
  const greyOf = (dots) => Float32Array.from({ length: dots.length / 3 }, (_, k) => (dots[k * 3] * .3 + dots[k * 3 + 1] * .59 + dots[k * 3 + 2] * .11) / 255);
  /* How much like a drawn fold each place is: darker than what is above and below it, or an edge, looked at across it. along: 1 for a line that runs across, `w` ... its step. */
  function creases(grey, w, h, step, d) {
    const out = new Float32Array(w * h), n = grey.length; for (let k = 0; k < n; k++) { const a = k - step * d, b = k + step * d; if (a < 0 || b >= n || (step === 1 && floor(a / w) !== floor(b / w))) continue; out[k] = max(0, (grey[a] + grey[b]) / 2 - grey[k]) * 1.4 + abs(grey[a] - grey[b]) * .6; } return out;
  }
  /* The cheapest way through a field from one side to the other, near `first` and never steeper than three. cost(line, place): what a place costs. Gives the place for each line. */
  function pathOf(lines, places, first, reach, cost) {
    const wide = reach * 2 + 1, sum = new Float32Array(lines * wide), from = new Int8Array(lines * wide), out = new Float32Array(lines), at = (l, s) => round(first[l]) + s - reach;
    for (let l = 0; l < lines; l++) for (let s = 0; s < wide; s++) {
      const p = at(l, s); let best = l ? 1e9 : 0; if (l) for (let q = -3; q < 4; q++) { const t = p + q - at(l - 1, 0); if (t >= 0 && t < wide && sum[(l - 1) * wide + t] + abs(q) * .012 < best) { best = sum[(l - 1) * wide + t] + abs(q) * .012; from[l * wide + s] = q; } }
      sum[l * wide + s] = best + (p < 0 || p >= places ? 3 : cost(l, p)) + .22 * ((s - reach) / reach) ** 2;
    }
    let s1 = 0; for (let s = 1; s < wide; s++) if (sum[(lines - 1) * wide + s] < sum[(lines - 1) * wide + s1]) s1 = s;
    for (let l = lines - 1, p = at(l, s1); l >= 0; l--) { out[l] = p; if (l) p = p + from[l * wide + clamp(p - at(l, 0), 0, wide - 1)]; } return out;
  }
  /* endsOf(dots, w, h, body, same, halves): where below the halves something else begins, a belt or trousers: for each column its first row, h where nothing does. Nothing of that belongs to the fold, to its shadow or to what
     comes to be seen above it. same: what is of one kind with what lies over the halves, 0 to 1. Told by the colours that are there from the shoulders to the middle of the halves, in any light; what is only darker
     counts when it runs on past the halves, for a shadow does not. */
  function endsOf(dots, w, h, body, same, halves) {
    const tall = halves.reduce((a, q) => a + q.size[1], 0) / halves.length, ends = new Float32Array(w).fill(h), bins = new Map(); let all = 0;
    const top = max(0, floor(min(...halves.map((q) => q.at[1] - q.size[1] * 1.5)))), low = min(h, ceil(max(...halves.map((q) => q.at[1] + q.size[1] * .3)))), left = min(...halves.map((q) => q.at[0] - q.size[0])), right = max(...halves.map((q) => q.at[0] + q.size[0]));
    for (let y = top; y < low; y += 2) for (let x = 0; x < w; x += 2) { const k = y * w + x; if (same[k] < .97) continue; const c = [dots[k * 3], dots[k * 3 + 1], dots[k * 3 + 2]], key = c.map((v) => v >> 5).join(), b = bins.get(key) || [0, 0, 0, 0]; c.forEach((v, n) => { b[n] += v; }); b[3]++; bins.set(key, b); all++; }
    const seen = [...bins.values()].filter((b) => b[3] > all * .02).map((b) => [b[0] / b[3], b[1] / b[3], b[2] / b[3]]); if (!seen.length || all < 60) return ends;
    const unlike = (k, least) => min(...seen.map((c) => { const t = clamp((c[0] * dots[k * 3] + c[1] * dots[k * 3 + 1] + c[2] * dots[k * 3 + 2]) / (c[0] ** 2 + c[1] ** 2 + c[2] ** 2 + 1), least, 1.35); return hypot(dots[k * 3] - t * c[0], dots[k * 3 + 1] - t * c[1], dots[k * 3 + 2] - t * c[2]); }));
    const long = max(3, round(tall * .05)), from = halves.map((q) => q.at[1] + q.size[1] * .6), start = floor(min(...from)), last = min(h, ceil(max(...halves.map((q) => q.at[1] + q.size[1] * 2.4)))), dark = new Float32Array(w).fill(h);
    for (let x = 0; x < w; x++) { let a = 0, b = 0; for (let y = start; y < last && ends[x] === h; y++) { const k = y * w + x; if (body[k] < .5) { a = b = 0; continue; } a = same[k] < .5 || unlike(k, .1) > 30 ? a + 1 : 0; b = unlike(k, .4) > 34 ? b + 1 : 0; if (a >= long) { let e = y - a + 1; for (let i = 0; i < long * 1.5 && e > start && unlike((e - 1) * w + x, .4) > 34; i++) e--; ends[x] = e; } if (b >= long && dark[x] === h) dark[x] = y - b + 1; } }
    /* Only darker: as one run of columns that goes on past them on both sides. */
    for (let x = 0; x < w; x++) { if (dark[x] === h) continue; let to = x; while (to + 1 < w && dark[to + 1] < h && abs(dark[to + 1] - dark[to]) < long) to++; if (x < left && to > right) for (let i = x; i <= to; i++) ends[i] = min(ends[i], dark[i]); x = to; }
    /* In the shadow of a half its colour cannot be told. What is found on both sides of such a place, at about one height, goes on through it. */
    for (let x = 0, was = -1; x < w; x++) { if (ends[x] === h) continue; const gap = x - was - 1; if (was >= 0 && gap > 0 && gap < (right - left) * .6 && abs(ends[x] - ends[was]) < tall * .3) for (let i = was + 1; i < x; i++) ends[i] = ends[was] + (ends[x] - ends[was]) * (i - was) / (gap + 1); was = x; }
    /* Its soft edge is part of it, and so is a gap as narrow as the edge of a buckle. */
    const r = max(1, round(tall * .05)), rim = 1 + ceil(tall * .012); return ends.map((_, x) => { let v = h; for (let i = max(0, x - r); i <= min(w - 1, x + r); i++) v = min(v, ends[i]); return v < h ? v - rim : h; });
  }
  /* foldOf(grey, w, h, halves, bridge, ends): the lowest line of one half, or of two under one cloth: for each column where it is. halves: [{ at, size }] in the dots of the box. bridge: between two
     halves it goes straight on. sure: how much clearer the line that was found is than what is around it, and how deep it is drawn. */
  function foldOf(grey, w, h, halves, bridge, ends) {
    const tall = halves.reduce((a, q) => a + q.size[1], 0) / halves.length, reach = max(3, round(tall * FOLD.around)), d = max(1, round(tall * .035)), soft = blurred(grey, w, h, max(.8, tall * .012)), crease = creases(soft, w, h, w, d), first = new Float32Array(w);
    const low = (q, x) => { const u = (x - q.at[0]) / q.size[0]; return q.at[1] + q.size[1] * max(FOLD.steep, abs(u) < 1 ? Math.sqrt(1 - u * u) : 0); };
    for (let x = 0; x < w; x++) { const on = halves.map((q) => low(q, x)), between = halves.length > 1 && x > halves[0].at[0] && x < halves[1].at[0]; first[x] = between && bridge ? max(...on, (halves[0].at[1] + halves[0].size[1] * .9) * (1 - (x - halves[0].at[0]) / (halves[1].at[0] - halves[0].at[0])) + (halves[1].at[1] + halves[1].size[1] * .9) * (x - halves[0].at[0]) / (halves[1].at[0] - halves[0].at[0])) : max(...on); }
    const line = pathOf(w, h, first, reach, (x, y) => y >= ends[x] - d ? 3 : -min(.3, crease[y * w + x]) * 3.2), on = [], around = [];
    halves.forEach((q) => { for (let x = max(0, round(q.at[0] - q.size[0] * .7)); x < min(w, q.at[0] + q.size[0] * .7); x++) { const y = clamp(line[x], 0, h - 1); if (y > h - 3) continue; on.push(crease[y * w + x]); for (let j = -reach; j <= reach; j += 3) { const k = clamp(round(first[x]) + j, 0, h - 1) * w + x; around.push(crease[k]); } } });
    const mean = (l) => (l.length ? l.reduce((a, v) => a + v, 0) / l.length : 0), deep = mean(on), rough = mean(around), even = line.map((v, x) => { let sum = 0, many = 0; const r = max(1, round(tall * .025)); for (let i = -r; i <= r; i++) { sum += line[clamp(x + i, 0, w - 1)]; many++; } return sum / many; });
    /* The dark line itself belongs to the half: it ends below it, and not with the shadow after it, which gets lighter much more slowly. */
    const past = Float32Array.from(even, (y, x) => { const top = clamp(round(y), 0, h - 1), most = tall * .09; let on = 0, dark = soft[top * w + x], steep = 0; while (on < most && top + on + 2 < ends[x]) { const now = soft[(top + on + 1) * w + x], up = now - dark; if (on > 1 && up < max(.006, steep * .6)) break; steep = max(steep, up); dark = now; on++; } return on; }), lower = evenly(past, w, 1, max(2, round(tall * .06)));
    return { line: even.map((y, x) => y + lower[x] + 1 + tall * .02), d, sure: deep > FOLD.least && deep > rough * FOLD.clearer, deep, clear: deep / (rough + .001) };
  }
  /* againOf(list, wide, w, h, body, line, from, look, most): how far down what is drawn below the line comes again, such as the next stripe; 0 when nothing does. list: `wide` numbers a dot; from, look: where it begins to look, below the line. */
  function againOf(list, wide, w, h, body, line, from, look, most) {
    const at = (a, b) => { let d = 0; for (let c = 0; c < wide; c++) d += abs(list[a * wide + c] - list[b * wide + c]); return d; }, far = (t) => { let sum = 0, n = 0; for (let x = 0; x < w; x += 2) { const y0 = floor(line[x]) + 1 + from; for (let y = y0; y < y0 + look && y + t < h; y += 2) { const a = y * w + x, b = a + t * w; if (body[a] < .9 || body[b] < .9) continue; sum += at(a, b); n++; } } return n > 40 ? sum / n : 1e9; };
    const all = []; for (let t = 1; t < most; t++) all.push(far(t)); const some = all.filter((v) => v < 1e9); if (some.length < 8) return 0;
    const rough = some.reduce((a, v) => a + v, 0) / some.length; let best = 0; for (let t = 4; t < all.length - 1; t++) if (all[t] <= all[t - 1] && all[t] <= all[t + 1] && all[t] < rough * .5 && (!best || all[t] < all[best - 1] * .85)) best = t + 1; return best;
  }
  /* asideOf(grey, w, h, body, line, tall, ends, deep, raw): the same where a belt begins right below the fold. There is no more of it further down to hold it against, and the shadow lies on the belt too: so each
     place is held against the lighter ones at its own height over or under that edge, to both sides. */
  function asideOf(grey, w, h, body, line, tall, ends, deep, raw) {
    const reach = round(tall * 1.3), step = 4, top = new Map();
    for (let x0 = 0; x0 < w; x0 += step) { if (ends[x0] >= h) continue; const from = floor(line[x0]) + 1 - round(ends[x0]); for (let j = from - step; j <= from + deep + step; j++) { const some = []; for (let x = max(0, x0 - reach); x < min(w, x0 + reach); x += 3) { const y = round(ends[x]) + j; if (ends[x] < h && y > line[x] && y < h && y >= 0 && body[y * w + x] > .9) some.push(grey[y * w + x]); } if (some.length > 8) top.set(x0 + ',' + j, some.sort((a, b) => a - b)[floor(some.length * (j < 0 ? .88 : .75))]); }
      /* A cloth is lit alike at every height over the edge, but near it all may be shadow: there it is held against what most of its rows are. A stripe is lighter than that and is none. */
      const rows = []; for (let j = -deep; j < 0; j++) if (top.has(x0 + ',' + j)) rows.push(top.get(x0 + ',' + j)); const usual = rows.sort((a, b) => a - b)[floor(rows.length * .65)]; for (let j = from - step; j < 0; j++) if (top.get(x0 + ',' + j) < usual) top.set(x0 + ',' + j, usual); }
    for (let x = 0; x < w; x++) { if (ends[x] >= h) continue; const y0 = floor(line[x]) + 1, x0 = x - x % step; for (let j = 0; j <= deep && y0 + j < h; j++) { const light = top.get(x0 + ',' + (y0 + j - round(ends[x]))); raw[j * w + x] = light === undefined ? 1 : clamp((grey[(y0 + j) * w + x] + .02) / (light + .02), 0, 1.15); } }
  }
  /* How dark the shadow is where it begins over such an edge. Where the half reaches down to the belt nothing of the cloth is seen between: there it is as beside it, so that it stays one shadow. */
  function beginsOf(even, w, line, ends) {
    const out = new Float32Array(w), seen = (x) => ends[x] - 1 - floor(line[x]) > 4; let was = -1;
    for (let x = 0; x < w; x++) { if (!seen(x)) continue; out[x] = min(1, even[2 * w + x]); for (let i = was + 1; i < x; i++) out[i] = was < 0 ? 0 : out[was] + (out[x] - out[was]) * (i - was) / (x - was); was = x; }
    return out;
  }
  /* shadeOf(grey, w, h, body, line, tall): the shadow that lies under the fold: what is left of the light for each place below the line, 1 where there is none. Each place is held against the same place of the
     pattern further down, or without one against what is there; on the way down it only gets lighter. */
  function shadeOf(grey, w, h, body, line, tall, ends) {
    const deep = max(4, round(tall * FOLD.deep)), out = new Float32Array(w * h).fill(1), raw = new Float32Array(w * (deep + 1)).fill(1), again = againOf(grey, 1, w, h, body, line, deep, round(tall * .5), round(tall * .9));
    for (let x = 0; x < w; x++) { const y0 = floor(line[x]) + 1; if (ends[x] < h || y0 + deep + 3 >= h) continue; const some = []; if (!again) for (let y = y0 + deep; y < min(h, y0 + deep * 1.5); y++) some.push(grey[y * w + x]); const light = some.sort((a, b) => a - b)[some.length >> 1];
      for (let j = 0; j <= deep; j++) { const y = y0 + j, y1 = again ? y + again * ceil((deep - j + 1) / again) : 0; raw[j * w + x] = again ? (y1 < h ? clamp((grey[y * w + x] + .02) / (grey[y1 * w + x] + .02), 0, 1.15) : 1) : clamp((grey[y * w + x] + .02) / (light + .02), 0, 1.15); } }
    asideOf(grey, w, h, body, line, tall, ends, deep, raw); const even = evenly(raw, w, deep + 1, max(1, round(tall * .025))), begins = beginsOf(even, w, line, ends);
    for (let x = 0; x < w; x++) { const y0 = floor(line[x]) + 1; let most = max(FOLD.darkest, begins[x]); for (let j = 0; j <= deep && y0 + j < h; j++) { most = max(most, min(1, even[j * w + x])); const v = most > .975 ? 1 : most, t = j / deep; out[(y0 + j) * w + x] = v + (1 - v) * eased(clamp((t - .7) / .3)); } } return out;
  }
  /* weaveOf(source, w, h, body, line, tall): what is drawn on what lies below the fold, apart from its colours: again, how far apart it comes again, 0 when it does not; wide, the colours without it. */
  function weaveOf(source, w, h, body, line, tall) { const again = againOf(source, 3, w, h, body, line, round(tall * .06), round(tall * .5), round(tall * .9)); return { again, wide: evenly4(source, w, h, max(2, round(max(tall * .09, again * .55))), line, body) }; }
  /* turnedOver(under, source, weave, body, w, h, line, tall, much): what a lifted half shows is what is worn or seen below its fold. Its colours flow in first (`under` has them), then what is drawn there is laid over
     them and runs out upwards: a pattern that comes again goes on by itself, so stripes stay straight and meet; anything else is turned over at the fold, where it meets itself. under: four numbers a dot, changed in
     place. source: the dots with their shadow taken off. */
  function turnedOver(under, source, { again, wide }, body, w, h, line, tall, much, ends) {
    const far = tall * FOLD.mirror, skip = round(tall * .06);
    for (let x = 0; x < w; x++) { const y0 = floor(line[x]) + 1, end = min(h, ends[x]), room = end - 1 - y0; if (room < 3) continue; for (let y = max(0, floor(y0 - far)); y < y0; y++) {
      const up = y0 - y, turn = up % (2 * room), next = again ? y + again * ceil((up + skip) / again) : h, y1 = next < end ? next : y0 + (turn > room ? 2 * room - turn : turn); const a = y1 * w + x, k = y * w + x, on = (1 - eased(clamp(up / far))) * body[a] * much[k]; if (on <= 0) continue; for (let c = 0; c < 3; c++) under[k * 4 + c] = clamp(under[k * 4 + c] + (source[a * 3 + c] - wide[a * 3 + c]) * on, 0, 255);
    } }
  }
  /* The colours without what is drawn on them, of what lies below the line alone. body: what counts, 0 to 1. */
  function evenly4(source, w, h, r, line, body) {
    const from = new Int32Array(w * h), out = new Float32Array(w * h * 3); for (let x = 0; x < w; x++) { const y0 = min(h - 1, floor(line[x]) + 1); for (let y = 0; y < h; y++) from[y * w + x] = max(y, min(h - 1, 2 * y0 - y)) * w + x; }
    const has = evenly(Float32Array.from(from, (q) => body[q]), w, h, r); for (let c = 0; c < 3; c++) { const b = evenly(Float32Array.from(from, (q) => source[q * 3 + c] * body[q]), w, h, r); for (let k = 0; k < b.length; k++) out[k * 3 + c] = has[k] > .02 ? b[k] / has[k] : source[from[k] * 3 + c]; } return out;
  }
