  /* ---- Shapes ------------------------------------------------------------------
     A point is [x, y] in pixels of the picture, a shape a list of points that closes by itself.
     On the screen y goes down, so a positive area runs clockwise and `normal` points outwards. */

  const EPS = 0.01;
  const signed = (q) => q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  const area = (q) => Math.abs(signed(q));
  const forward = (q) => (signed(q) < 0 ? q.slice().reverse() : q);
  const bounds = (list) => { const p = list.flat(); return [Math.min(...p.map((v) => v[0])), Math.min(...p.map((v) => v[1])), Math.max(...p.map((v) => v[0])), Math.max(...p.map((v) => v[1]))]; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const box = (x0, y0, x1, y1) => [[Math.min(x0, x1), Math.min(y0, y1)], [Math.max(x0, x1), Math.min(y0, y1)], [Math.max(x0, x1), Math.max(y0, y1)], [Math.min(x0, x1), Math.max(y0, y1)]];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  function inside(q, p) {
    let odd = false;
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd;
    });
    return odd;
  }
  // The nearest place on a side: { d: distance, at: point, k: 0 to 1 along it }.
  function onSide(a, b, p) {
    const x = b[0] - a[0], y = b[1] - a[1], len = x * x + y * y || 1;
    const k = clamp(((p[0] - a[0]) * x + (p[1] - a[1]) * y) / len, 0, 1);
    const at = [a[0] + k * x, a[1] + k * y];
    return { d: dist(at, p), at, k };
  }
  const isBox = (q) => q.length === 4 && q.every((a, i) => { const b = q[(i + 1) % 4]; return Math.abs(a[0] - b[0]) < 0.5 || Math.abs(a[1] - b[1]) < 0.5; });

  // Do two sides that are not neighbours cross, or does a side turn back over the one before it?
  function tangled(q) {
    const n = q.length;
    for (let i = 0; i < n; i++) {
      const a = q[i], b = q[(i + 1) % n], c = q[(i + 2) % n];
      if (dist(a, b) < 0.5) return true;
      if (Math.abs(cross(a, b, c)) < EPS && (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) return true;
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const e = q[j], f = q[(j + 1) % n];
        const s1 = cross(a, b, e), s2 = cross(a, b, f), s3 = cross(e, f, a), s4 = cross(e, f, b);
        if (((s1 > EPS && s2 < -EPS) || (s1 < -EPS && s2 > EPS)) && ((s3 > EPS && s4 < -EPS) || (s3 < -EPS && s4 > EPS))) return true;
        if (Math.min(onSide(a, b, e).d, onSide(a, b, f).d, onSide(e, f, a).d, onSide(e, f, b).d) < EPS) return true;
      }
    }
    return false;
  }
  // Points that say nothing: doubled, or in the middle of a straight side.
  function tidy(q) {
    let out = q.map((p) => [Math.round(p[0]), Math.round(p[1])]);
    for (let i = 0; i < out.length && out.length > 3;) {
      const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length];
      if (dist(a, b) < 0.5 || (onSide(a, c, b).d < 0.6 && dist(a, c) > 0.5)) { out.splice(i, 1); i = Math.max(0, i - 1); } else i++;
    }
    return out;
  }

  const unitOf = (a, b) => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // Outwards from side k.
  const normal = (q, k) => { const u = unitOf(q[k], q[(k + 1) % q.length]), s = signed(q) < 0 ? -1 : 1; return [u[1] * s, -u[0] * s]; };

  // Side k moved outwards by d. Its ends slide along the sides next to it, so a box stays a box
  // and the slanted sides of a panel keep their slant; where a neighbour runs almost the same way
  // as the side itself, that end moves straight out. Stops at the edge of the picture.
  function moveSide(q, k, d, size) {
    const n = q.length, i = k, j = (k + 1) % n, out = normal(q, k);
    const slide = (from, at) => {
      const u = unitOf(from, at), along = u[0] * out[0] + u[1] * out[1];
      return Math.abs(along) < 0.26 ? [out[0] * d, out[1] * d] : [u[0] * d / along, u[1] * d / along];
    };
    const va = slide(q[(i + n - 1) % n], q[i]), vb = slide(q[(j + 1) % n], q[j]);
    let f = 1;
    [[q[i], va], [q[j], vb]].forEach(([p, v]) => [0, 1].forEach((x) => {
      if (Math.abs(v[x]) < 1e-9) return;
      if (p[x] + v[x] < 0) f = Math.min(f, Math.max(0, -p[x] / v[x]));
      if (p[x] + v[x] > size[x]) f = Math.min(f, Math.max(0, (size[x] - p[x]) / v[x]));
    }));
    return q.map((p, m) => (m === i ? [p[0] + va[0] * f, p[1] + va[1] * f] : m === j ? [p[0] + vb[0] * f, p[1] + vb[1] * f] : p));
  }

  // Which sides look at each other across a gap: [{ a, i, b, j, gap, from, to }], a and b being
  // places in the list, i and j sides, from and to the stretch they share, along side i.
  function facing(shapes, most) {
    const found = [], boxes = shapes.map((q) => bounds([q]));
    const outs = shapes.map((q) => { const s = signed(q) < 0 ? -1 : 1; return q.map((p, i) => { const u = unitOf(p, q[(i + 1) % q.length]); return [u[1] * s, -u[0] * s]; }); });
    for (let a = 0; a < shapes.length; a++) for (let b = a + 1; b < shapes.length; b++) {
      const p = shapes[a], q = shapes[b], x = boxes[a], y = boxes[b];
      if (x[0] - y[2] > most || y[0] - x[2] > most || x[1] - y[3] > most || y[1] - x[3] > most) continue;
      for (let i = 0; i < p.length; i++) {
        const s = p[i], e = p[(i + 1) % p.length], u = unitOf(s, e), out = outs[a][i], len = dist(s, e);
        for (let j = 0; j < q.length; j++) {
          const o = outs[b][j];
          if (out[0] * o[0] + out[1] * o[1] > -0.966) continue;            // within 15 degrees of opposite
          const c = q[j], d = q[(j + 1) % q.length];
          const at = (v) => (v[0] - s[0]) * u[0] + (v[1] - s[1]) * u[1];
          const from = Math.max(0, Math.min(at(c), at(d))), to = Math.min(len, Math.max(at(c), at(d)));
          if (to - from < 0.2 * Math.min(len, dist(c, d))) continue;
          const mid = (from + to) / 2, m = [s[0] + u[0] * mid, s[1] + u[1] * mid];
          const along = clamp((mid - at(c)) / ((at(d) - at(c)) || 1), 0, 1);
          const there = [c[0] + (d[0] - c[0]) * along, c[1] + (d[1] - c[1]) * along];
          const gap = (there[0] - m[0]) * out[0] + (there[1] - m[1]) * out[1];
          if (gap >= -1 && gap <= most) found.push({ a, i, b, j, gap, from, to });
        }
      }
    }
    return found;
  }
  // Every side of the gap that side (a, i) belongs to, with 1 for "moves as it does" and -1 for
  // the ones across.
  function gapSides(pairs, a, i) {
    const seen = new Map([[a + ':' + i, 1]]);
    for (let grew = true; grew;) {
      grew = false;
      pairs.forEach((p) => {
        const x = p.a + ':' + p.i, y = p.b + ':' + p.j;
        if (seen.has(x) && !seen.has(y)) { seen.set(y, -seen.get(x)); grew = true; }
        if (seen.has(y) && !seen.has(x)) { seen.set(x, -seen.get(y)); grew = true; }
      });
    }
    return [...seen].map(([k, way]) => { const [f, s] = k.split(':'); return { f: +f, s: +s, way }; });
  }
  const middle = (list) => { const s = list.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };

  // The outline of two shapes that overlap or touch, without filling anything between them;
  // null when they do not meet.
  function union(p, q) {
    const A = forward(p), B = forward(q), known = [];
    const same = (v) => { const hit = known.findIndex((w) => dist(v, w) < 0.05); if (hit >= 0) return hit; known.push(v); return known.length - 1; };
    const cutUp = (S, O) => S.flatMap((a, i) => {
      const b = S[(i + 1) % S.length], on = [0, 1];
      const x = b[0] - a[0], y = b[1] - a[1];
      O.forEach((c, j) => {
        const d = O[(j + 1) % O.length], w = (d[0] - c[0]) * y - (d[1] - c[1]) * x;
        if (Math.abs(w) > 1e-9) {
          const s = ((d[0] - c[0]) * (c[1] - a[1]) - (d[1] - c[1]) * (c[0] - a[0])) / w, r = (x * (c[1] - a[1]) - y * (c[0] - a[0])) / w;
          if (s > 0 && s < 1 && r >= -1e-9 && r <= 1 + 1e-9) on.push(-0 + s);
        }
        const near = onSide(a, b, c);
        if (near.d < 0.05) on.push(near.k);
      });
      on.sort((m, n) => m - n);
      return on.slice(1).map((s, m) => [[a[0] + x * on[m], a[1] + y * on[m]], [a[0] + x * s, a[1] + y * s]]).filter((e) => dist(e[0], e[1]) > 0.05);
    });
    const keepOf = (edges, O, first) => edges.filter(([a, b]) => {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const k = O.findIndex((c, j) => onSide(c, O[(j + 1) % O.length], m).d < 0.05);
      if (k < 0) return !inside(O, m);
      const u = unitOf(a, b), v = unitOf(O[k], O[(k + 1) % O.length]);
      return first && u[0] * v[0] + u[1] * v[1] > 0;                       // the same way: once; opposite: gone
    });
    const edges = keepOf(cutUp(A, B), B, true).concat(keepOf(cutUp(B, A), A, false)).map(([a, b]) => [same(a), same(b)]);
    const loops = [];
    while (edges.length) {
      const loop = [edges.shift()];
      while (loop[loop.length - 1][1] !== loop[0][0]) {
        const end = loop[loop.length - 1][1], came = unitOf(known[loop[loop.length - 1][0]], known[end]);
        const next = edges.filter((e) => e[0] === end);
        if (!next.length) return null;
        // Where more than one goes on, the sharpest turn outwards keeps to the outline.
        const turn = (e) => { const u = unitOf(known[e[0]], known[e[1]]); return Math.atan2(came[0] * u[1] - came[1] * u[0], came[0] * u[0] + came[1] * u[1]); };
        next.sort((m, n) => turn(m) - turn(n));
        loop.push(next[0]);
        edges.splice(edges.indexOf(next[0]), 1);
      }
      loops.push(loop.map((e) => known[e[0]]));
    }
    const outer = loops.filter((l) => signed(l) > 0.5);
    return outer.length === 1 ? tidy(outer[0]) : null;
  }

  // Several shapes made one. A gap between two that face each other is bridged only where both
  // reach; null when they do not face each other, since joining would swallow what lies between.
  function join(shapes, most) {
    let list = shapes.map(forward);
    for (let again = true; again && list.length > 1;) {
      again = false;
      search: for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
        let one = union(list[a], list[b]);
        if (!one) {
          const p = facing([list[a], list[b]], most).sort((x, y) => x.gap - y.gap)[0];
          if (p) {
            const s = list[a][p.i], u = unitOf(s, list[a][(p.i + 1) % list[a].length]);
            const c = list[b][p.j], v = unitOf(c, list[b][(p.j + 1) % list[b].length]);
            const near = [p.from, p.to].map((k) => [s[0] + u[0] * k, s[1] + u[1] * k]);
            const far = near.map((m) => { const k = (m[0] - c[0]) * v[0] + (m[1] - c[1]) * v[1]; return [c[0] + v[0] * k, c[1] + v[1] * k]; });
            const half = union(list[a], [near[0], near[1], far[1], far[0]]);
            one = half && union(half, list[b]);
          }
        }
        if (one && !tangled(one)) { list = list.filter((_x, n) => n !== a && n !== b).concat([one]); again = true; break search; }
      }
    }
    return list.length === 1 ? tidy(list[0]) : null;
  }

  // The pieces a stroke from a to b leaves of a shape; null when it does not go right across.
  // `slack` lets it start or stop a little inside the outline.
  function cut(q, a, b, slack = 0) {
    const len = dist(a, b);
    if (len < 1) return null;
    const side = (v) => { const s = cross(a, b, v); return s === 0 ? 1e-9 : s; };
    const u = unitOf(a, b), marks = [], ring = [];
    q.forEach((v, i) => {
      const w = q[(i + 1) % q.length], s = side(v), r = side(w);
      ring.push({ p: v });
      if (s > 0 !== r > 0) {
        const k = s / (s - r), p = [v[0] + k * (w[0] - v[0]), v[1] + k * (w[1] - v[1])];
        const m = { p, at: (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1] };
        ring.push(m); marks.push(m);
      }
    });
    marks.sort((x, y) => x.at - y.at);
    let pieces = [ring], done = false;
    for (let i = 0; i + 1 < marks.length; i += 2) {
      const [m, n] = [marks[i], marks[i + 1]];
      if (m.at < -slack || n.at > len + slack) continue;
      const k = pieces.findIndex((r) => r.includes(m) && r.includes(n));
      if (k < 0) continue;
      const r = pieces[k], x = r.indexOf(m), y = r.indexOf(n), lo = Math.min(x, y), hi = Math.max(x, y);
      pieces.splice(k, 1, r.slice(lo, hi + 1), r.slice(hi).concat(r.slice(0, lo + 1)));
      done = true;
    }
    return done ? pieces.map((r) => tidy(r.map((m) => m.p))) : null;
  }

  // The same outline to the whole pixel, corner by corner.
  const same = (p, q) => p.length === q.length && p.every((v, i) => Math.round(v[0]) === Math.round(q[i][0]) && Math.round(v[1]) === Math.round(q[i][1]));

  // A line drawn by hand with only the points that matter (Douglas and Peucker).
  function simplify(points, by) {
    if (points.length < 3) return points;
    const a = points[0], b = points[points.length - 1];
    let far = 0, at = 0;
    for (let i = 1; i < points.length - 1; i++) { const d = dist(a, b) < 1 ? dist(a, points[i]) : onSide(a, b, points[i]).d; if (d > far) { far = d; at = i; } }
    return far <= by ? [a, b] : simplify(points.slice(0, at + 1), by).slice(0, -1).concat(simplify(points.slice(at), by));
  }

  // The reading order: rows from the top, inside a row from the right ('rtl') or left ('ltr').
  function readingOrder(shapes, way) {
    const b = shapes.map((q, i) => ({ i, b: bounds([q]) })).sort((x, y) => x.b[1] - y.b[1]);
    const rows = [];
    b.forEach((x) => {
      const row = rows.find((r) => { const over = Math.min(r.y1, x.b[3]) - Math.max(r.y0, x.b[1]); return over > 0.5 * Math.min(r.y1 - r.y0, x.b[3] - x.b[1]); });
      if (row && way !== 'vertical') { row.list.push(x); row.y1 = Math.max(row.y1, x.b[3]); } else rows.push({ y0: x.b[1], y1: x.b[3], list: [x] });
    });
    return rows.flatMap((r) => r.list.sort((x, y) => (way === 'rtl' ? y.b[2] - x.b[2] : x.b[0] - y.b[0]) || x.b[1] - y.b[1])).map((x) => x.i);
  }

  // What people can switch off, one by one. Every other thing works without any of them.
  const FEATURES = { snapFrames: true, snapEdges: true, snapGaps: true, gaps: true, sketch: true, glass: true, sizes: true, tips: true };

