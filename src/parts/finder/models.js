  /* ---- A small reader and runner for TensorFlow Lite models ----
     The three models use some fifteen kinds of step between them. Running those few in plain script takes less than a second for
     a picture and saves every app a runtime of fourteen megabytes. */

  const KIND = { 0: 'add', 1: 'averagePool', 2: 'concat', 3: 'conv', 4: 'depthwise', 6: 'half', 14: 'logistic', 17: 'maxPool', 18: 'mul', 19: 'relu', 22: 'reshape', 23: 'resize', 32: 'upconv', 34: 'pad', 54: 'prelu', 117: 'hardSwish' };
  const FLOAT32 = 0, FLOAT16 = 1, INT32 = 2;

  /* The file is a FlatBuffer: tables that point at each other. field() is where a table keeps its field n, or 0. */
  function parse(buffer) {
    const view = new DataView(buffer), u32 = (p) => view.getUint32(p, true), i32 = (p) => view.getInt32(p, true);
    const field = (table, n) => { const v = table - i32(table), at = 4 + n * 2; return at < view.getUint16(v, true) && view.getUint16(v + at, true) ? table + view.getUint16(v + at, true) : 0; };
    const follow = (p) => p + u32(p);
    const list = (table, n) => { const p = field(table, n); if (!p) return []; const v = follow(p); return Array.from({ length: u32(v) }, (_, k) => v + 4 + k * 4); };
    const byte = (table, n) => { const p = table && field(table, n); return p ? view.getInt8(p) : 0; };
    const int = (table, n, or = 0) => { const p = table && field(table, n); return p ? i32(p) : or; };

    const model = follow(0), graph = follow(list(model, 2)[0]);
    const codes = list(model, 1).map(follow).map((t) => max(byte(t, 0), int(t, 3)));
    const buffers = list(model, 4).map(follow).map((t) => { const p = field(t, 0); if (!p) return null; const v = follow(p); return { at: v + 4, size: u32(v) }; });
    const tensors = list(graph, 0).map(follow).map((t) => {
      const kept = buffers[int(t, 2)], type = byte(t, 1), shape = list(t, 0).map(i32);
      if (!kept || !kept.size) return { shape, data: null };
      const bytes = buffer.slice(kept.at, kept.at + kept.size);
      return { shape, data: type === FLOAT16 ? widen(new Uint16Array(bytes)) : type === INT32 ? new Int32Array(bytes) : type === FLOAT32 ? new Float32Array(bytes) : null };
    });
    const steps = list(graph, 3).map(follow).map((op) => {
      const kind = KIND[codes[int(op, 0)]], o = field(op, 4) ? follow(field(op, 4)) : 0;
      if (!kind) throw new Error('a step this finder does not know: ' + codes[int(op, 0)]);
      const pool = /Pool$/.test(kind);
      return { kind, in: list(op, 1).map(i32), out: list(op, 2).map(i32), same: byte(o, 0) === 0, strideX: int(o, 1, 1), strideY: int(o, 2, 1), width: pool ? int(o, 3) : 0, height: pool ? int(o, 4) : 0,
        activation: byte(o, { conv: 3, depthwise: 4, averagePool: 5, maxPool: 5, add: 0, mul: 0, concat: 1 }[kind]), axis: int(o, 0), centres: byte(o, 3) === 1 };
    });
    return { tensors, steps, inputs: list(graph, 1).map(i32), outputs: list(graph, 2).map(i32) };
  }
  /* The other form, for models that did not come as TensorFlow Lite: "FNET", the length of a table, the table as JSON (the same tensors
     and steps as above), then the numbers. Weights are 8-bit, with one scale for each output. */
  function parseNet(buffer) {
    const size = new DataView(buffer).getUint32(4, true), model = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, size))), from = 8 + size;
    model.tensors = model.tensors.map((t) => {
      const n = count(t.shape); if (t.values) return { shape: t.shape, data: t.values }; if (t.at === undefined) return { shape: t.shape, data: null };
      if (t.type === 'f4') return { shape: t.shape, data: new Float32Array(buffer, from + t.at, n) };
      const scale = new Float32Array(buffer, from + t.scale, t.shape[0]), small = new Int8Array(buffer, from + t.at, n), each = n / t.shape[0], data = new Float32Array(n); for (let i = 0; i < n; i++) data[i] = small[i] * scale[floor(i / each)];
      return { shape: t.shape, data };
    });
    /* The filters of a depthwise step are kept filter by filter and used point by point. */
    model.steps.forEach((s) => { if (s.kind !== 'depthwise') return; const w = model.tensors[s.in[1]], [C, h, k] = w.shape, d = new Float32Array(w.data.length); for (let c = 0; c < C; c++) for (let i = 0; i < h * k; i++) d[i * C + c] = w.data[c * h * k + i]; model.tensors[s.in[1]] = { shape: [1, h, k, C], data: d }; });
    return model;
  }
  const read = (buffer) => (new Uint32Array(buffer, 0, 1)[0] === 0x54454e46 ? parseNet : parse)(buffer);
  /* Weights are kept as 16-bit numbers. */
  function widen(half) {
    const out = new Float32Array(half.length);
    for (let i = 0; i < half.length; i++) { const h = half[i], e = (h >> 10) & 31, f = h & 1023, v = e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24; out[i] = h & 0x8000 ? -v : v; }
    return out;
  }

  /* Every tensor is one picture: rows, columns, channels. */
  const count = (shape) => shape.reduce((a, b) => a * b, 1);
  const tensor = (shape) => ({ shape, data: new Float32Array(count(shape)) });
  const activate = (d, kind) => { if (kind === 1) for (let i = 0; i < d.length; i++) { if (d[i] < 0) d[i] = 0; } else if (kind === 3) for (let i = 0; i < d.length; i++) d[i] = d[i] < 0 ? 0 : d[i] > 6 ? 6 : d[i]; };
  /* How far a window hangs over the edge at the top or the left, and how many times it fits. `edge` says it outright. */
  const windows = (size, window, stride, same, edge) => { if (edge !== undefined) return { n: floor((size + 2 * edge - window) / stride) + 1, before: edge }; const n = same ? ceil(size / stride) : floor((size - window) / stride) + 1; return { n, before: same ? floor(max(0, (n - 1) * stride + window - size) / 2) : 0 }; };

  const RUN = {
    half: (s, [a]) => a,
    reshape: (s, [a], shape) => ({ shape, data: a.data }),
    conv(s, [a, w, b]) {
      const [, H, W, C] = a.shape, [N, kh, kw] = w.shape, y = windows(H, kh, s.strideY, s.same, s.edge), x = windows(W, kw, s.strideX, s.same, s.edge), out = tensor([1, y.n, x.n, N]), A = a.data, K = w.data, O = out.data;
      let o = 0;
      /* Most of the work is mixing the channels of one point: four results at a time, because reading the numbers is what costs. */
      if (kh === 1 && kw === 1 && s.strideX === 1 && s.strideY === 1) {
        for (let p = 0; p < A.length; p += C) {
          let n = 0; for (; n + 3 < N; n += 4) {
            let a0 = 0, a1 = 0, a2 = 0, a3 = 0, k = n * C; for (let q = p, end = p + C; q < end; q++, k++) { const v = A[q]; a0 += v * K[k]; a1 += v * K[k + C]; a2 += v * K[k + 2 * C]; a3 += v * K[k + 3 * C]; }
            O[o] = a0; O[o + 1] = a1; O[o + 2] = a2; O[o + 3] = a3; o += 4;
          }
          for (; n < N; n++) { let sum = 0; for (let q = p, k = n * C, end = p + C; q < end; q++, k++) sum += A[q] * K[k]; O[o++] = sum; }
        }
        if (b) for (let i = 0; i < O.length; i++) O[i] += b.data[i % N];
        activate(O, s.activation); return out;
      }
      for (let j = 0; j < y.n; j++) for (let i = 0; i < x.n; i++) {
        const top = j * s.strideY - y.before, left = i * s.strideX - x.before, v0 = max(0, -top), v1 = min(kh, H - top), u0 = max(0, -left), u1 = min(kw, W - left), run = (u1 - u0) * C;
        for (let n = 0; n < N; n++) {
          let sum = b ? b.data[n] : 0;
          for (let v = v0; v < v1; v++) { let p = ((top + v) * W + left + u0) * C, k = ((n * kh + v) * kw + u0) * C; for (const end = p + run; p < end; p++, k++) sum += A[p] * K[k]; }
          O[o++] = sum;
        }
      }
      activate(O, s.activation); return out;
    },
    depthwise(s, [a, w, b]) {
      const [, H, W, C] = a.shape, [, kh, kw] = w.shape, y = windows(H, kh, s.strideY, s.same, s.edge), x = windows(W, kw, s.strideX, s.same, s.edge), out = tensor([1, y.n, x.n, C]), A = a.data, K = w.data, O = out.data;
      for (let j = 0; j < y.n; j++) for (let i = 0; i < x.n; i++) {
        const top = j * s.strideY - y.before, left = i * s.strideX - x.before, o = (j * x.n + i) * C;
        if (b) for (let c = 0; c < C; c++) O[o + c] = b.data[c];
        for (let v = max(0, -top); v < min(kh, H - top); v++) for (let u = max(0, -left); u < min(kw, W - left); u++) { const p = ((top + v) * W + left + u) * C, k = (v * kw + u) * C; for (let c = 0; c < C; c++) O[o + c] += A[p + c] * K[k + c]; }
      }
      activate(O, s.activation); return out;
    },
    pool(s, [a], most) {
      const [, H, W, C] = a.shape, y = windows(H, s.height, s.strideY, s.same, s.edge), x = windows(W, s.width, s.strideX, s.same, s.edge), out = tensor([1, y.n, x.n, C]), A = a.data, O = out.data;
      for (let j = 0; j < y.n; j++) for (let i = 0; i < x.n; i++) for (let c = 0; c < C; c++) {
        let got = most ? -Infinity : 0, n = 0; const top = j * s.strideY - y.before, left = i * s.strideX - x.before;
        for (let v = max(0, top); v < min(H, top + s.height); v++) for (let u = max(0, left); u < min(W, left + s.width); u++) { const q = A[(v * W + u) * C + c]; if (most) got = max(got, q); else got += q; n++; }
        O[(j * x.n + i) * C + c] = most ? got : got / n;
      }
      return out;
    },
    maxPool: (s, a) => RUN.pool(s, a, true),
    averagePool: (s, a) => RUN.pool(s, a, false),
    /* Two of the same size, or the smaller one repeated: one number for each channel, or one alone. */
    pair(s, [a, b], fn) {
      if (b.data.length > a.data.length) [a, b] = [b, a];
      const out = tensor(a.shape), n = b.data.length; for (let i = 0; i < a.data.length; i++) out.data[i] = fn(a.data[i], b.data[i % n]); activate(out.data, s.activation); return out;
    },
    add: (s, a) => RUN.pair(s, a, (x, y) => x + y),
    mul: (s, a) => RUN.pair(s, a, (x, y) => x * y),
    each([a], fn) { const out = tensor(a.shape); for (let i = 0; i < a.data.length; i++) out.data[i] = fn(a.data[i]); return out; },
    relu: (s, a) => RUN.each(a, (v) => (v > 0 ? v : 0)),
    logistic: (s, a) => RUN.each(a, (v) => 1 / (1 + exp(-v))),
    hardSwish: (s, a) => RUN.each(a, (v) => v * min(6, max(0, v + 3)) / 6),
    prelu(s, [a, w]) { const out = tensor(a.shape), n = w.data.length; for (let i = 0; i < a.data.length; i++) { const v = a.data[i]; out.data[i] = v < 0 ? v * w.data[i % n] : v; } return out; },
    pad(s, [a, by]) {
      const [, H, W, C] = a.shape, p = by.data, out = tensor([1, H + p[2] + p[3], W + p[4] + p[5], C + p[6] + p[7]]), [, , W2, C2] = out.shape;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < C; c++) out.data[((y + p[2]) * W2 + x + p[4]) * C2 + c + p[6]] = a.data[(y * W + x) * C + c];
      return out;
    },
    concat(s, list, shape) {
      const out = tensor(shape), axis = s.axis < 0 ? s.axis + shape.length : s.axis, before = count(shape.slice(0, axis)), row = count(shape.slice(axis)); let at = 0;
      list.forEach((a) => { const n = a.data.length / before; for (let k = 0; k < before; k++) out.data.set(a.data.subarray(k * n, (k + 1) * n), k * row + at); at += n; }); return out;
    },
    resize(s, [a], shape) {
      const [, H, W, C] = a.shape, [, h, w] = shape, out = tensor(shape), off = s.centres ? .5 : 0;
      for (let y = 0; y < h; y++) { const v = max(0, (y + off) * H / h - off), y0 = min(H - 1, floor(v)), y1 = min(H - 1, y0 + 1), fy = v - y0;
        for (let x = 0; x < w; x++) { const u = max(0, (x + off) * W / w - off), x0 = min(W - 1, floor(u)), x1 = min(W - 1, x0 + 1), fx = u - x0;
          for (let c = 0; c < C; c++) { const at = (j, i) => a.data[(j * W + i) * C + c]; out.data[(y * w + x) * C + c] = (at(y0, x0) * (1 - fx) + at(y0, x1) * fx) * (1 - fy) + (at(y1, x0) * (1 - fx) + at(y1, x1) * fx) * fy; } } }
      return out;
    },
    /* Twice as large, each point four times. */
    larger(s, [a], shape) { const [, , W, C] = a.shape, [, h, w] = shape, out = tensor(shape); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = ((y >> 1) * W + (x >> 1)) * C, o = (y * w + x) * C; for (let c = 0; c < C; c++) out.data[o + c] = a.data[p + c]; } return out; },
    /* The last step of the background model: each point becomes a small patch. */
    upconv(s, [a, w, b], shape) {
      const [, H, W, C] = a.shape, [N, kh, kw] = w.shape, [, h, wide] = shape, out = tensor(shape), sy = h / H, sx = wide / W, top = floor(max(0, (H - 1) * sy + kh - h) / 2), left = floor(max(0, (W - 1) * sx + kw - wide) / 2);
      for (let i = 0; i < out.data.length; i++) out.data[i] = b ? b.data[i % N] : 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let n = 0; n < N; n++) for (let v = 0; v < kh; v++) for (let u = 0; u < kw; u++) {
        const Y = y * sy + v - top, X = x * sx + u - left; if (Y < 0 || X < 0 || Y >= h || X >= wide) continue;
        let sum = 0; for (let c = 0; c < C; c++) sum += a.data[(y * W + x) * C + c] * w.data[((n * kh + v) * kw + u) * C + c]; out.data[(Y * wide + X) * N + n] += sum;
      }
      return out;
    }
  };
  /* The page stays alive meanwhile: it gets a turn whenever a few steps have taken as long as a drawing. */
  async function run(model, data) {
    const now = model.tensors.map((t) => (t.data ? t : null)), wait = () => new Promise((ok) => { setTimeout(ok); }); let began = global.performance.now();
    now[model.inputs[0]] = { shape: model.tensors[model.inputs[0]].shape, data };
    for (const s of model.steps) {
      now[s.out[0]] = RUN[s.kind](s, s.in.filter((i) => i >= 0).map((i) => now[i]), model.tensors[s.out[0]].shape);
      if (global.performance.now() - began > 14) { await wait(); began = global.performance.now(); }
    }
    return model.outputs.map((i) => now[i].data);
  }
