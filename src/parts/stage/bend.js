  /* ---- A picture that moves: the face on it is bent, and nothing is cut out or drawn over ----
     An `art` with a `face` says where the eyes, the mouth and the chin are on its picture. This file works out the numbers of a moment
     and hands them to the program in paint.js. */

  /* One hidden canvas draws every face on the page; a browser gives only a few of these. */
  let bench = null;
  /* side: as large as the first who asks needs it. Making it larger later waits for the card, with the whole page. */
  function bender(side = 16) {
    if (bench && !bench.gl.isContextLost()) return bench; if (bench && bench.waits) return null;
    const canvas = canvasOf(side, side), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) throw flaw('canvas', 'this browser cannot move a picture');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const mine = bench = { canvas, gl, programs: new Map(), used: null, skins: new WeakMap(), waits: false };
    /* The browser may take the graphics card away for a while: then faces stand still, and go on when it is back. */
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); mine.waits = true; }); canvas.addEventListener('webglcontextrestored', () => { if (bench === mine) bench = null; });
    return mine;
  }
  const UNITS = ['picture0', 'picture1', 'picture2', 'picture3', 'shut', 'figure', 'sheet0', 'sheet1', 'sheet2', 'pieces', 'sides', 'shifts', 'heights', 'layered'];
  /* One kind of the program (MODES in paint.js), with soft parts or without. Asking for it starts its translation; it is waited for when it is first used. */
  function programOf(b, mode, soft) {
    const key = mode + (soft ? 's' : ''); let p = b.programs.get(key); if (p) return p; const { gl } = b, head = '#version 300 es\n#define MODE ' + MODES[mode] + '\n#define SOFT ' + (soft ? 1 : 0) + '\n';
    const compile = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p.program, s); return s; };
    p = { program: gl.createProgram(), fields: null, tried: false }; p.both = [compile(gl.VERTEX_SHADER, BEND_PLACE), compile(gl.FRAGMENT_SHADER, head + BEND_PAINT)]; gl.bindAttribLocation(p.program, 0, 'at'); gl.linkProgram(p.program); b.programs.set(key, p); return p;
  }
  /* Its settings, each with what it was given last: only what is new goes to the card. */
  function takeUp(b, p) {
    const { gl } = b; if (!p.fields) {
      if (!gl.getProgramParameter(p.program, gl.LINK_STATUS) && !gl.isContextLost()) throw flaw('canvas', 'the face program: ' + (p.both.map((s) => gl.getShaderInfoLog(s)).find(Boolean) || gl.getProgramInfoLog(p.program))); gl.useProgram(p.program); b.used = p; p.fields = [];
      const kinds = { [gl.FLOAT]: [1, '1fv'], [gl.FLOAT_VEC2]: [2, '2fv'], [gl.FLOAT_VEC3]: [3, '3fv'], [gl.FLOAT_VEC4]: [4, '4fv'], [gl.INT]: [1, '1iv'], [gl.INT_VEC4]: [4, '4iv'], [gl.FLOAT_MAT3]: [9, 'Matrix3fv'] };
      for (let i = 0, n = gl.getProgramParameter(p.program, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) {
        const info = gl.getActiveUniform(p.program, i), name = info.name.replace('[0]', ''), at = gl.getUniformLocation(p.program, info.name), kind = kinds[info.type]; if (!kind) { gl.uniform1i(at, UNITS.indexOf(name)); continue; }
        const room = () => new (kind[1].endsWith('iv') ? Int32Array : Float32Array)(kind[0] * info.size); p.fields.push({ name, at, wide: kind[0], rows: info.name !== name ? info.size : 0, how: 'uniform' + kind[1], now: room(), next: room(), given: false });
      }
    }
    if (b.used !== p) { gl.useProgram(p.program); b.used = p; } return p;
  }
  function tell(b, p, values) {
    const { gl } = b; takeUp(b, p).fields.forEach((f) => {
      const v = values[f.name], to = f.next; if (v === undefined) return; if (f.rows && f.wide > 1) for (let r = 0, k = 0; r < f.rows; r++) for (let c = 0, row = v[r]; c < f.wide; c++) to[k++] = (row && row[c]) || 0; else for (let k = 0; k < to.length; k++) to[k] = v[k] || 0;
      let same = f.given; for (let k = 0; same && k < to.length; k++) same = to[k] === f.now[k]; if (same) return; f.given = true; f.next = f.now; f.now = to; if (f.wide === 9) gl[f.how](f.at, false, to); else gl[f.how](f.at, to);
    });
  }
  /* The kinds a package will need: the small ones for what it has, and all in one for takes and pieces. */
  const kindsFor = (rig) => rig.parts.flatMap((p) => Object.values(p.arts)).flatMap((a) => { const f = a.face, s = f && !!(f.soft && f.soft.length), T = f && f.takes; return f ? [['one', s]].concat(f.strips && Object.keys(f.strips).some((k) => k !== 'turn') ? [['frame', s]] : [], f.strips && f.strips.turn ? [['side', s]] : [], f.pieces || [T.mouth, T.looks, T.turns].some((x) => Object.keys(x).length) ? [['all', s]] : []) : a.image ? [['flat', false]] : []; });
  /* Until the card has done what it was given: asked now and then, never waited for with the page. */
  async function taken(b, until = global.performance.now() + 15000) {
    const { gl } = b, done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    while (done && b === bench && !gl.isContextLost() && global.performance.now() < until && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise((ok) => global.setTimeout(ok, 4)); gl.deleteSync(done);
  }
  /* The first ordinary canvas of a page has the browser ask the card for a place of its own, and behind a program that is being translated that takes as long as the
     program does. So one is drawn on and read before any program is handed over. */
  let firstCanvas = null;
  async function canvasFirst() {
    try { const from = canvasOf(8, 8); from.getContext('2d').fillRect(0, 0, 8, 8); const g = canvasOf(8, 8).getContext('2d', { willReadFrequently: true }), bit = await global.createImageBitmap(from); g.drawImage(bit, 0, 0); g.getImageData(0, 0, 1, 1); bit.close(); } catch (e) { /* then it is asked for later */ }
  }
  /* The program is long, and a graphics card may take seconds to translate it, once. Whoever asks for it before it is done waits with the whole page; so
     it is asked for when it is done, and drawn with once where nobody sees it, which is when some cards do the rest. */
  async function benched(kinds = [], side = 16) {
    await (firstCanvas = firstCanvas || canvasFirst());
    const b = bender(side); if (!b) return; const { gl } = b, wait = () => new Promise((ok) => global.setTimeout(ok, 8)), until = global.performance.now() + 15000, on = () => b === bench && !gl.isContextLost() && global.performance.now() < until, far = gl.getExtension('KHR_parallel_shader_compile');
    kinds.forEach(([mode, soft]) => programOf(b, mode, soft)); const due = [...b.programs.values()].filter((p) => !p.tried); if (!due.length) return;
    for (const p of due) { while (far && on() && !gl.getProgramParameter(p.program, far.COMPLETION_STATUS_KHR)) await wait(); if (b !== bench || gl.isContextLost()) return; if (p.tried) continue; p.tried = true; takeUp(b, p); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
await taken(b, until);
  }

  /* An empty sheet on the card, W dots wide, on which pictures are laid, bottom first; show() brings it to the page in one go, and only as much of it as was
     drawn on. null while the card is away. */
  function easel(W) {
    const b = bender(); if (!b) return null; const { gl, canvas } = b, seen = [W, W, 0, 0]; if (canvas.width < W) canvas.width = canvas.height = W;
    gl.viewport(0, canvas.height - W, W, W); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, canvas.height - W, W, W); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    const sheet = {
      b, W, empty: true,
      /* One layer within box: a rectangle in the units of its picture, which base puts on the sheet, with this much room around it. */
      lay(p, values, base, box, room) {
        const xs = [], ys = []; [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j]) => { const x = box[0] - room + i * (box[2] + 2 * room), y = box[1] - room + j * (box[3] + 2 * room); xs.push(base[0] * x + base[2] * y + base[4]); ys.push(base[1] * x + base[3] * y + base[5]); });
        const x0 = max(0, floor(min(...xs)) - 1), y0 = max(0, floor(min(...ys)) - 1), x1 = min(W, Math.ceil(max(...xs)) + 1), y1 = min(W, Math.ceil(max(...ys)) + 1); if (!(x1 > x0 && y1 > y0)) return;
        sheet.empty = false; [seen[0], seen[1], seen[2], seen[3]] = [min(seen[0], x0), min(seen[1], y0), max(seen[2], x1), max(seen[3], y1)]; tell(b, p, values); gl.scissor(x0, canvas.height - y1, x1 - x0, y1 - y0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      /* A picture as it is, or a piece of it (crop), at a place of the package. */
      flat(image, at, crop, base, alpha) {
        const w = image.naturalWidth || image.width, high = image.naturalHeight || image.height, c = crop || [0, 0, w, high], dot = 1 / sqrt(abs(base[0] * base[3] - base[1] * base[2]) || 1), deep = max(0, Math.log2(dot * c[2] / at[2])), half = .5 * 2 ** deep; skinOf(b, 0, image);
        sheet.lay(programOf(b, 'flat', false), { view: viewOf(base, W), push: [0, 0], box: [at], dot1: [dot], alpha: [alpha], turnCell: [c[0] / w, c[1] / high, c[2] / w, c[3] / high], how: [[1, deep, min(.5, half / c[2]), min(.5, half / c[3])]] }, base, at, 0);
      },
      show(ctx, alpha) { if (sheet.empty) return; const [x, y, x1, y1] = seen; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.drawImage(canvas, x, y, x1 - x, y1 - y, x, y, x1 - x, y1 - y); ctx.restore(); }
    };
    return sheet;
  }
  /* Where on a picture the corners of the sheet are, when base puts the picture on it. */
  function viewOf(base, W) { const det = base[0] * base[3] - base[1] * base[2], i = [base[3] / det, -base[1] / det, -base[2] / det, base[0] / det], back = (x, y) => [i[0] * (x - base[4]) + i[2] * (y - base[5]), i[1] * (x - base[4]) + i[3] * (y - base[5])], o = back(0, 0), x = back(W, 0), y = back(0, W); return [x[0] - o[0], x[1] - o[1], 0, y[0] - o[0], y[1] - o[1], 0, o[0], o[1], 1]; }
  /* About how far a map of shifts goes at most: it is smooth, so every eighth place of every eighth row says it. */
  const farthest = ({ width, height, data }) => { let most = 0; for (let y = 4; y < height; y += 8) for (let x = 4, i = (y * width + x) * 2; x < width; x += 8, i += 16) most = max(most, abs(data[i]), abs(data[i + 1])); return most; };
  /* The part of a cut-out where there is anything, as shares of it. */
  function filled(image) {
    const n = 64, g = canvasOf(n, n).getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = 0, y1 = 0; for (let i = 0; i < n * n; i++) if (d[i * 4 + 3]) { const x = i % n, y = floor(i / n); x0 = min(x0, x); y0 = min(y0, y); x1 = max(x1, x + 1); y1 = max(y1, y + 1); }
    return x1 ? [max(0, x0 - 1) / n, max(0, y0 - 1) / n, min(n, x1 + 1) / n, min(n, y1 + 1) / n] : [0, 0, 1, 1];
  }
  /* A picture is unpacked by the first who reads its dots, with the whole page waiting: up to a second for a large one. So it is unpacked beside the page while a
     character opens, and read from there until its first blink is ready. What does not work here is read from the picture itself. */
  const UNPACKED = new WeakMap(), openedAs = (image) => UNPACKED.get(image) || image;
  async function unpackFirst(image) {
    if (UNPACKED.has(image) || !global.createImageBitmap) return;
    try { const url = new URL(image.src); if (url.protocol !== 'data:' && url.origin !== global.location.origin) return; const map = await global.createImageBitmap(await blobOf(image.src), { premultiplyAlpha: 'premultiply' }); if (map.width === image.naturalWidth && map.height === image.naturalHeight) UNPACKED.set(image, map); else map.close(); } catch (e) { /* the old way */ }
  }
  /* A picture on the card, in one of the program's places. A sheet of shut eyes hangs on its picture (whose), so both go together. */
  function skinOf({ gl, skins }, unit, image, whose) {
    gl.activeTexture(gl.TEXTURE0 + unit); let skin = skins.get(image); if (skin) { gl.bindTexture(gl.TEXTURE_2D, skin.on); return; }
    skin = { on: gl.createTexture(), with: [] }; skins.set(image, skin); if (whose && skins.has(whose)) skins.get(whose).with.push(image);
    gl.bindTexture(gl.TEXTURE_2D, skin.on); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !whose);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, whose ? image : openedAs(image)); if (!whose) gl.generateMipmap(gl.TEXTURE_2D);
    smoothly(gl, whose ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
  }

  /* For an app, before the first character is opened. The browser wakes the graphics card for a page once, and everything stands still for as long as that takes. side: of the canvas, in dots. */
  const prepare = async (side = 640) => { try { await benched([], clamp(round(num(side, 640)), 16, 1024)); return !!bench; } catch (e) { return false; } };
  /* The pictures a character is drawn with first, one after the other, with time for the page between them: all at once they are the longest part of opening one. */
  async function uploaded(rig, pictures, on) {
    const b = bender(), rest = () => new Promise((ok) => global.setTimeout(ok)); await rest();
    for (const name of new Set(rig.parts.flatMap((p) => Object.values(p.arts)).filter((a) => a.face || a.with).map((a) => a.image))) { if (!on() || !b || b !== bench || b.gl.isContextLost()) return; const i = pictures[name]; if (i) { await unpackFirst(i); if (!on() || b !== bench || b.gl.isContextLost()) return; } if (i && !b.skins.has(i)) { skinOf(b, 0, i); await rest(); } }
  }

  /* A sheet of frames is large: unpacked and copied at the moment it is first needed it holds the page up for a quarter of a second, in the middle of a
     turn. So it is unpacked beside the page and copied in slices, before the character knows of it. What does not work here is done the old way later. */
  /* What an address holds. One that carries it as text (data:) is read here and never fetched: a page with a strict Content Security Policy forbids that, and says so each time. */
  async function blobOf(url, signal) {
    if (!/^data:/i.test(url)) { const res = await global.fetch(url, { signal }); if (!res.ok) throw flaw('load', 'the file could not be loaded (' + res.status + ')'); return res.blob(); }
    const at = url.indexOf(','), head = url.slice(5, at), type = head.replace(/;base64$/i, ''), body = url.slice(at + 1); if (head === type) return new Blob([decodeURIComponent(body)], { type });
    const parts = [], text = /%/.test(body) ? decodeURIComponent(body) : body, size = 1 << 18; for (let i = 0; i < text.length; i += size) { if (i) await new Promise((ok) => global.setTimeout(ok)); const raw = global.atob(text.slice(i, i + size)), bytes = new Uint8Array(raw.length); for (let k = 0; k < raw.length; k++) bytes[k] = raw.charCodeAt(k); parts.push(bytes); }
    return new Blob(parts, { type });
  }
  /* A sheet at COPIED_AS of its size. The browser makes one smaller on the page's own time, a tenth of a second for a whole sheet: so a strip at a time. */
  async function smaller(map, gone) {
    const part = round(1 / COPIED_AS), strip = part * 64, c = canvasOf(max(1, round(map.width / part)), max(1, round(map.height / part))), g = c.getContext('2d', { willReadFrequently: true });
    for (let y = 0; y < map.height && !gone(); y += strip) { const long = min(strip, map.height - y), less = max(1, round(long / part)), piece = await global.createImageBitmap(map, 0, y, map.width, long, { resizeWidth: c.width, resizeHeight: less, resizeQuality: 'medium' }); g.drawImage(piece, 0, y / part); piece.close(); await new Promise((ok) => global.setTimeout(ok)); }
    return c;
  }
  async function warm(image, read = false, gone = () => false) {
    let map = null; try {
      await benched(); const b = bender(); if (!b || gone() || (b.skins.has(image) && !read) || !global.createImageBitmap) return;
      const how = { premultiplyAlpha: 'premultiply' }; try { const url = new URL(image.src), ours = url.protocol === 'data:' || url.origin === global.location.origin; map = await global.createImageBitmap(ours ? await blobOf(image.src) : image, how); } catch (e) { map = await global.createImageBitmap(image, how); }
      const { gl, skins } = b, w = image.naturalWidth, high = image.naturalHeight; if (map.width !== w || map.height !== high) return; if (read) COPIES.set(image, await smaller(map, gone)); if (b.skins.has(image)) return; const on = gl.createTexture(), rows = max(16, floor(5e5 / w));
      for (let y = 0; y < high; y += rows) {
        if (b !== bench || gl.isContextLost() || skins.has(image) || gone()) { gl.deleteTexture(on); return; }
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, on); if (!y) gl.texStorage2D(gl.TEXTURE_2D, floor(Math.log2(max(w, high))) + 1, gl.RGBA8, w, high);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, min(rows, high - y), gl.RGBA, gl.UNSIGNED_BYTE, map); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
        await taken(b);          // one after the other: when they pile up before the card, the page waits for it after all
      }
      if (b !== bench || skins.has(image) || gone()) { gl.deleteTexture(on); return; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, on); gl.generateMipmap(gl.TEXTURE_2D); smoothly(gl, gl.LINEAR_MIPMAP_LINEAR); skins.set(image, { on, with: [] }); await taken(b);
    } catch (e) { /* the old way */ } finally { if (map) map.close(); }
  }
  /* The same of a picture. It is unpacked beside the page too, and what does not work here is read from the picture itself. */
  async function copied(image) {
    if (!image || COPIES.has(image) || !global.createImageBitmap) return;
    try { const w = image.naturalWidth, high = image.naturalHeight, k = min(1, 512 / max(w, high)); COPIES.set(image, await global.createImageBitmap(await blobOf(image.src), { resizeWidth: max(1, round(w * k)), resizeHeight: max(1, round(high * k)), resizeQuality: 'medium' })); } catch (e) { /* the old way */ }
  }
  const smoothly = (gl, small) => [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));

  /* A map of shifts (deform.js): sent again when it has changed. */
  function mapOf({ gl, skins }, unit, map, whose, kind = ['RG16F', 'RG']) {
    gl.activeTexture(gl.TEXTURE0 + unit); let skin = skins.get(map); if (!skin) { skin = { on: gl.createTexture(), with: [] }; skins.set(map, skin); if (skins.has(whose)) skins.get(whose).with.push(map); gl.bindTexture(gl.TEXTURE_2D, skin.on); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); } else gl.bindTexture(gl.TEXTURE_2D, skin.on);
    if (map.turn && skin.turn === map.turn) return; skin.turn = map.turn;          // the same as before: the card still has it
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl[kind[0]], map.width, map.height, 0, gl[kind[1]], gl.FLOAT, map.data);
  }

  /* A sheet of numbers that stays as it is (layersOf in deform.js). */
  function sheetAt(b, unit, sheet, whose) { if (b.skins.has(sheet)) { b.gl.activeTexture(b.gl.TEXTURE0 + unit); b.gl.bindTexture(b.gl.TEXTURE_2D, b.skins.get(sheet).on); } else mapOf(b, unit, sheet, whose, ['RGBA16F', 'RGBA']); }

  /* The card keeps a copy of each picture. It is given back when a character goes; if it is drawn again, it is copied again. */
  function forget(image) { const skin = bench && bench.skins.get(image); if (skin) { bench.gl.deleteTexture(skin.on); bench.skins.delete(image); skin.with.forEach(forget); } }

  /* The maps that lie on the card for these pictures now; they go when the one that drew with them goes, also where its pictures stay. */
  const mapsOn = (images) => images.map((i) => [i, bench && bench.skins.get(i)]).filter((x) => x[1]).map(([, skin]) => [skin, skin.with.slice()]);
  const forgetMaps = (list) => list.forEach(([skin, maps]) => { skin.with = skin.with.filter((m) => !maps.includes(m)); maps.forEach(forget); });

  /* What a bent face can do, by the names of the channels. */
  const bends = (f) => ['head.turn', 'head.tilt', 'head.nod', 'body.lean', 'body.rise', 'breath'].concat(f.bones.length ? ['wave', 'voice'] : [], f.eyes.length ? ['eyes.x', 'eyes.y', 'lids', 'wink', 'brows.lift', 'brows.tilt'] : [], f.mouth ? ['voice'] : [], f.strips && f.strips.turn ? ['head.around'].concat(plain(f.strips.turn.lids) ? ['lids.around'] : []) : []);
  const QUIET = ['closed', 'sil', 'smile', 'frown'];
  /* Which look a mood takes, where the character has no picture of the mood itself, and how much of it. */
  const LIKE = { relaxed: ['happy', .5], concerned: ['sad', .6] };

  const SLIPS = .25;          // a picture of the mouth is often drawn a little to one side: so much of that is left
  /* bend(art, size): one face. pose(moment, dt) works out its numbers and gives a word for them, so that nothing is drawn twice;
     paint(ctx, pictures, W, base, alpha) draws it. pictures may still be growing: sheets of frames come last. */
  function bend(art, size, pictures, apart = []) {
    const f = art.face, h = f.head, set = {}, shares = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), T = f.takes;
    const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), headTurn = h.turn * PI / 180;
    const eyeIn = (e) => { const at = frameOf(e.from, e.to), up = max(.06, -inFrame(e.up, at)[1]), down = max(.06, inFrame(e.down, at)[1]), brow = e.brow ? inFrame(e.brow, at) : [0, -up - 1]; return { at, up, down, brow, iris: e.iris ? inFrame(e.iris, at) : [0, 0], reach: clamp(-brow[1] - up - .25, .08, 1.1), side: at[0] < h.x ? -1 : 1, lid: e.lid ? shares(e.lid).concat(1) : [0, 0, 0, 0], lash: shares(e.lash) }; };
    const eyes = f.eyes.map(eyeIn);

    /* The mouth of the picture, and how far it can go. A mouth from ear to ear has nowhere to go: it gets little wider or rounder. */
    const m = f.mouth, at = m && frameOf(m.from, m.to), rest = m && mouthIn(m, at), open = m && rest[5] + rest[6] > .06, chin = m && rest[7] - rest[4] - rest[6], most = m && max(min(.82, chin * .6), min(1.4, chin * .28)) * m.open;
    const edge = m ? clamp((h.w / 2 - abs(at[0] - h.x)) / long(m.from, m.to) * 1.5, 1.35, 2.4) : 2.3;          // its pull ends before the outline of the head
    const narrow = m ? clamp((.8 - long(m.from, m.to) / h.w) / .4, .12, 1) : 1, wider = (n) => max(1 / (1 + .45 * (edge - 1)), 1 + n * narrow);
    /* Pictures of the mouth, by the names of the mouths, each measured in the frame of the picture's own. */
    const shots = m ? Object.keys(T.mouth).map((name) => ({ name, take: T.mouth[name], own: mouthIn(T.mouth[name].mouth, at), all: drawnIn(T.mouth[name].mouth, at), under: underOf(T.mouth[name].mouth, at), on: 0 })) : [];
    /* Whole other faces: the looks, and the head turned. */
    const other = (take, side) => { const mm = take.mouth, own = m && (mm ? frameOf(mm.from, mm.to) : at); return { take, side, marks: marksOf(f, take, side), at: own, own: m && (mm ? mouthIn(Object.assign({ chin: null }, mm), own) : rest), shows: !!mm, eyes: (take.eyes.length === eyes.length ? take.eyes : f.eyes).map((e, i) => Object.assign(eyeIn(e), { side: eyes[i].side })) }; };
    const looks = Object.fromEntries(Object.keys(T.looks).map((k) => [k, other(T.looks[k], 0)])), turns = Object.fromEntries(Object.keys(T.turns).map((k) => [k, other(T.turns[k], k === 'left' ? -1 : 1)]));

    const lifts = .35 + .65 * narrow;
    const same = (q) => abs(q[0] - rest[0]) + abs(q[1] - rest[1]) + abs(q[3] - rest[3]) < .01;
    /* Which picture a sound uses: its own or the nearest there is, so that drawn mouths and painted ones do not take turns. */
    const homes = {}, home = (k) => { if (!own(homes, k)) { const shape = VISEMES[k], near = shape && [shape].concat(INSTEAD[shape] || [], 'open', 'wide').find((n) => !QUIET.includes(n) && shots.some((s) => s.name === n)); homes[k] = QUIET.includes(k) || k === 'PP' ? '' : near || shape; } return homes[k]; };
    /* What a mouth is spoken with: its strip ('strip'), else its pictures ('drawn'), else what the file says: 'still' keeps it shut, 'bent', which is
       also what a file means that says nothing, pulls the one picture open. */
    const plainly = shots.some((s) => !QUIET.includes(s.name)) ? 'drawn' : f.speaks === 'still' ? 'still' : 'bent';
    /* 'strip': the mouth plays pictures, as soon as its sheet is there and whole. */
    /* How far the eyes are above the mouth, in half mouths: between them a mood is parted into the eyes' picture and the mouth's. */
    const high = m && eyes.length ? max(.8, ...eyes.map((e) => -inFrame([e.at[0], e.at[1]], at)[1])) : 1.7;
    const strips = f.strips || {}, there = (name) => { const s = strips[name], i = s && pictures && pictures[s.sheet]; return !!i && floor(num(i.naturalWidth) / s.cell[0]) * floor(num(i.naturalHeight) / s.cell[1]) >= s.count; }, graph = m && strips.mouth && graphOf(strips.mouth), walker = graph && walkerOf(graph), lidWay = strips.lids && (() => { const g = graphOf(strips.lids); return g.way(g.key('up'), g.key('down')); })();
    /* Moods that are played, by their names. */
    const moods = Object.fromEntries(Object.keys(strips).filter((k) => TAKES.looks.includes(k)).map((k) => [k, moodOf(strips[k], k)])); let glad = null; const around = strips.turn && aroundOf(strips.turn);
    const speaks = () => (graph && there('mouth') ? 'strip' : plainly);
    const pieced = !!f.pieces && !!pictures && !!pictures[f.pieces], bones = f.bones.slice().sort((a, b) => (pieced ? !!a.piece - !!b.piece : 0)).map((b, n) => ({ piece: pieced && b.piece, from: b.from, at: [b.at[0], b.at[1], b.tip[0] - b.at[0], b.tip[1] - b.at[1]], wide: b.wide / long(b.at, b.tip), more: ((l, r, end) => [r, end(l), end(r)])(b.wide / long(b.at, b.tip), (b.wide2 || b.wide) / long(b.at, b.tip), (w) => (b.soft ? w + b.soft / long(b.at, b.tip) : w * 1.9 + .1)), reach: clamp(h.h / long(b.at, b.tip), .3, 1.5), way: WAYS[b.how], swing: b.spring && swingOf(b, f, size), pin: b.how === 'stays' ? 1 : 0, mind: { n }, now: [0, 0],
      up: abs(b.tip[0] - b.at[0]) > long(b.at, b.tip) * .25 ? (b.tip[0] > b.at[0] ? -1 : 1) : b.at[0] < h.x ? 1 : -1 }));
    const soft = f.soft && f.soft.length ? softsOf(f.soft, f, size, new Set(apart.map((a) => a.of).filter(Boolean)), (text) => global.console.warn('stage: ' + text)) : null;
    /* Where the soft parts are in a frame of a turn, looked up from the frame before it. That takes some ms for each, so it is done while the page has time, in pieces and one
       after the other from the front, as soon as the sheet has come. On a stage (patient) the head turns when all are known; who draws by hand has a frame looked up when it is shown. */
    const lieOf = (n, pictures, how = 'lies') => { const s = strips.turn, i = pictures[s.sheet], [w1, h1] = s.cell, row = floor(i.naturalWidth / w1), of = (k) => [i, k % row * w1, floor(k / row) * h1, w1, h1, s.at]; return aside[how](n, pictures[art.image], [{ image: pictures[art.image], at: [0, 0, ...size] }, ...apart.map((a) => ({ image: pictures[a.image], at: a.at })).filter((a) => a.image)], of, around.before); };
    let soon = null, patient = false, met = false;
    function ahead(pictures) {
      if (!aside || soon || !soft.ready || !there('turn')) return; soon = [...around.before.keys()]; const wait = global.requestIdleCallback ? (f) => global.requestIdleCallback(f, { timeout: 200 }) : (f) => global.setTimeout(f, 60); let work = null;
      const next = () => { const until = global.performance.now() + PIECE; do { if (!work) { const n = soon.find((k) => !aside.has(k)); if (pictures.signal && pictures.signal.aborted) return; if (n === undefined) { met = true; if (patient && pictures.tell) pictures.tell(); return; } work = lieOf(n, pictures, 'seek'); } if (work.next().done) work = null; } while (global.performance.now() < until); wait(next); }; wait(next);
    }
    /* The soft parts go one step. A laugh shakes five times a second: at 30 pictures a second the top of a shake would fall between two of them, so a long step
       is taken in two, with the body in between where the laugh has it then. */
    let carrier = null;
    function swung(dt, { laugh, still }, breath, world) {
      const { pose, body, push } = set, was = carrier, go = (long, a, b) => soft.step(long, a, b, breath, !!still, push, world); carrier = [pose, body];
      if (laugh && was && dt > 1 / 50 && dt < .2 && !world.figure) { const then = laughAt(laugh.t - dt / 2), less = then ? then.shake - (laugh.shake + num(was[2])) / 2 : 0, mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), a = mid(pose, was[0]), b = mid(body, was[1]); a[3] += less * h.h * PACE.laugh.body; const more1 = less * PACE.laugh.shake * .5 * h.h * .025; a[4] += more1; b[1] += more1; go(dt / 2, a, b); carrier.push(laugh.shake); return go(dt / 2, pose, body); }
      carrier.push(laugh ? laugh.shake : 0); return go(dt, pose, body);
    }
    const life = lifeOf(), stirs = stirsOf(), aside = soft && around ? turnedOf(soft, size) : null;
    let held1 = null, stays = 0, kept = null, whole = false, mouth = null, words = 0, veil = 0, fronts = 1, spoke = 0, time = 0, face = null, near = 0, heads = 0, on = 0, shut = null, lidsDue = false, known = false, clear = false, figure = null, bright = 1, hued = 1, seam = null, more = 1;
    /* From here to there in about `long` seconds; at once when no time goes by. */
    const toward = (from, to, dt, span) => (dt > 0 ? from + (to - from) * (1 - exp(-dt / span)) : to);

    /* Which other face is due, how far it is on the way there (near) and how much of its picture is seen (on). The way is as slow as the
       movement; the picture changes in a moment, in the middle of the way, and never stands half and half. One face goes before the next comes. */
    /* Which mood is played from a sheet now: its name and how much of it. */
    const played = (moment) => { const l = moment.look, name = !l ? '' : moods[l.name] ? l.name : LIKE[l.name] && moods[LIKE[l.name][0]] ? LIKE[l.name][0] : ''; return name && there(name) ? [name, (name === l.name ? 1 : LIKE[l.name][1]) * num(l.much, 1)] : null; };
    function playMood(moment, dt) {
      const now = played(moment); if (now) { stays = moment.talks ? 0 : PACE.looks.linger; if (!glad || (glad[0] !== now[0] && !(set.mood && set.mood[3] > .05))) glad = now; else if (glad[0] === now[0]) glad = now; } else stays = moment.talks ? 0 : max(0, stays - max(0, dt));
      if (!glad) { set.mood = null; veil = words; return; } const on1 = now && now[0] === glad[0] ? now[1] : !now && stays > 0 && dt > 0 ? glad[1] : 0; const before = set.mood ? set.mood[3] : 0; set.mood = moods[glad[0]].step(max(0, num(dt)), { much: on1, laugh: now ? moment.laugh : null, words: !!moment.talks, free: !(dt > 0) || !walker || walker.open < .3, lids: num(moment.ch && moment.ch.lids) }).concat(glad[0]); veil = moment.talks ? words : min(before, set.mood[3]) < .5 ? 0 : min(veil, words); if (!on1 && set.mood[3] < .01 && set.mood[7] < .01) glad = null;
    }
    function otherFace(moment, v, dt) {
      const go = clamp(abs(v('head.turn')) * 1.25 - .08), turn = go > .03 && !(moment.talks && speaks() === 'strip') ? turns[v('head.turn') < 0 ? 'left' : 'right'] : null, like = moment.look && !(played(moment)) && (looks[moment.look.name] ? [moment.look.name, 1] : LIKE[moment.look.name]), look = like && looks[like[0]];
      if (!glad) stays = moment.talks ? 0 : look ? PACE.looks.linger : max(0, stays - max(0, dt)); if (look) kept = [look, like[1] * moment.look.much]; const lasts = !look && !glad && stays > 0 && dt > 0 && !moment.talks && kept, want = turn || look || (lasts ? kept[0] : null), far = turn ? go : look ? like[1] * moment.look.much : lasts ? kept[1] : 0; if (!(dt > 0) || !face) { if (face !== want) near = heads = on = 0; face = want; }
      const due = face === want ? far : 0; whole = !moment.talks && (due > .3 || on > .02); heads = face && face.side ? toward(heads, due, dt, .09) : due; near = toward(near, heads, dt, face && face.side ? .07 : PACE.looks.go);          // a head gathers way and comes to rest: it is seen going through the middle
      const seen = near > (on > .5 ? .42 : .56) ? 1 : 0; on = dt > 0 ? clamp(on + clamp(seen - on, -dt / (face && face.side ? .05 : PACE.looks.change), dt / (face && face.side ? .05 : PACE.looks.change))) : seen; if (face !== want && near < .03 && on === 0) { face = want; near = heads = 0; }
    }

    /* Which picture of the mouth is seen. All of them are bent to the shape of the moment, so one fades into the next while the mouth
       moves, and each stays for a moment (timing.js). What lies on top fades in or out; what lies below it is there at once. */
    let leads = null, since = 9;
    /* A grin drawn from cheek to cheek makes no small mouth of its own: while it speaks, one of the other pictures is always seen, shut lips too, and one is cut to the
       next instead of faded, as two outlines so unlike would both be seen. */
    const grins = !!m && !!m.room && open && shots.length > 0, tall = (s) => s.own[5] + s.own[6], least = grins && shots.slice().sort((a, b) => tall(a) - tall(b) || (b.name === 'smile') - (a.name === 'smile'))[0];
    const LOW = .6, lower = (deep) => grins && leads && leads !== least && deep < tall(leads) * LOW && tall(least) < tall(leads) * .7;          // a tall mouth pressed nearly shut drags the skin and every line beside it along: the lowest picture is right then
    function turnsOver(seen, total, dt, fits, deep) {
      const best = seen.slice().sort((a, b) => b.n - a.n)[0], mine = seen.find((x) => x.s === leads);
      const Q = PACE.takes, was = leads; since += max(0, dt); if (grins && words > .5 && total < (leads ? Q.until : Q.from)) leads = leads || least; else if (total < (leads ? Q.until : Q.from)) { if (since > Q.stay || !(dt > 0)) leads = null; } else if (!mine || (best.n > mine.n + .12 && (since > Q.stay || fits(leads) < .9 || !(dt > 0)))) leads = best.s; if (words > .5 && lower(deep) && (was === leads || was === least)) leads = least; if (leads !== was) { since = 0; if (leads && was && fits(was) < .9) leads.on = max(leads.on, was.on); }          // the one that no longer fits hands over at once, or there would be a gap
      const step = dt > 0 ? dt / Q.change : 1, first = shots.indexOf(leads), above = shots.some((s, i) => s.on >= 1 && i > first);
      if (leads) leads.on = above ? 1 : min(1, leads.on + step);
      shots.forEach((s) => { if (s !== leads && (!leads || leads.on >= 1)) s.on = max(0, s.on - (first > shots.indexOf(s) ? 1 : step)); });
      const lit = shots.filter((s) => s.on > 0 && s !== leads).sort((a, b) => b.on - a.on); lit.slice(leads ? 1 : 2).forEach((s) => { s.on = 0; });
    }

    /* The mouth of the moment: a mixture of sounds becomes one shape, and says how much of each picture of the mouth is seen. */
    function lipsNow(moment, v, dt) {
      const mute = speaks() === 'still', calm = QUIET.includes(moment.mouth) ? moment.mouth : moment.look && moment.look.name === 'happy' ? 'smile' : moment.mien || 'closed', to = mute ? { [moment.talks ? moment.mien || 'closed' : calm]: 1 } : moment.lips || { [own(LOOKS, moment.mouth) ? moment.mouth : 'closed']: 1 }, span = mute ? .12 : !moment.lips ? .038 : .004, all = {};
      new Set(Object.keys(to).concat(mouth ? Object.keys(mouth) : [])).forEach((k) => { const n = toward(mouth ? mouth[k] || 0 : 0, to[k] || 0, mouth ? dt : 0, span); if (n > .003 && own(LOOKS, k)) all[k] = n; }); mouth = all;
      const names = Object.keys(all), sum = names.reduce((n, k) => n + all[k], 0) || 1, look = LOOKS.closed.map((_, i) => names.reduce((n, k) => n + LOOKS[k][i] * all[k], 0) / sum), quiet = names.reduce((n, k) => n + (QUIET.includes(k) ? all[k] : 0), 0) / sum;
      const mien = !mute && moment.mien && moment.lips && LOOKS[moment.mien]; if (mien) look[2] += mien[2] * .55 * (1 - (all[moment.mien] || 0) / sum);
      const heavy = !mute && moment.jaw !== null && moment.jaw !== undefined && !!moment.lips, loud = .72 + .4 * v('voice'), jaw = (heavy ? moment.jaw : look[0] * (look[0] > .4 ? loud : 1)) * more, shut = heavy ? num(moment.shut) : 0;
      /* A mouth that is open on the picture stays so while it is quiet, and has to close now and then to speak. */
      spoke = quiet < .9 ? 1 : max(0, spoke - max(0, dt) * 2); const close = open && jaw < .3 ? (1 - jaw / .3) * .96 * spoke : 0;
      /* A mouth that is open already need not open that much more. A round one hangs less in the middle. */
      const dropOf = (n) => max(0, n * most - (rest[5] + rest[6]) * (.6 + .4 * clamp((rest[5] + rest[6] - .4) * 4)) * (1 - close)), flat = (n) => clamp(rest[4] * .9 * max(0, n), -.14, .14) * narrow, bent = (own1) => { const drop = dropOf(jaw); return [0, look[2] * lifts, 0, wider(look[1]), own1[4] - flat(look[7]), own1[5] * (1 - close) + drop * look[3], own1[6] * (1 - close) + drop * (1 - look[3]), own1[7] + drop * .9 - own1[6] * close * .7]; };
      let shape = bent(rest); const layers = [], share = (s) => names.reduce((n, k) => n + (k === s.name || (home(k) === s.name && !QUIET.includes(k)) ? all[k] : 0), 0) / sum;
      if (face && face.shows && !face.side && quiet > 0) { const late = near * smooth(clamp((near - .4) / .6)); shape = mixed(shape, face.own, near * quiet * (1 - words)).map((v, i) => (i === 5 || i === 6 ? shape[i] + (face.own[i] - shape[i]) * late * quiet * (1 - words) : v)); }          // the lips part only once the other picture shows them so
      if (face && face.shows && face.side && quiet > 0) shape = mixed(shape, face.own, on * quiet * (1 - words));          // a turned head at rest has the mouth it was drawn with, be the other open or shut
      const seen = shots.map((s) => ({ s, n: share(s) })).filter((x) => x.n > .02).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => shots.indexOf(a.s) - shots.indexOf(b.s)), total = seen.reduce((n, x) => n + x.n, 0);
      if (total) {
        /* A picture of a wide mouth is often a shout. A quick "ee" takes only as much of its opening as the sound needs; asked for by its
           own name (wide), or for an "ah", a mouth is as it was drawn. */
        const needs = (s) => { let n = 0, all1 = 0; names.forEach((k) => { if (k !== s.name && home(k) !== s.name) return; const tall = s.own[5] + s.own[6]; n += all[k] * (heavy ? clamp(jaw / max(.05, LOOKS[k][0]) * (k === 'aa' ? 1 : clamp(LOOKS[k][0] * most * 1.2 / max(.05, tall), .4, 1)), .05, 1) : k === s.name ? 1 : k === 'aa' ? min(1, loud / .96) : clamp(LOOKS[k][0] * most * 1.2 / max(.05, tall), .4, 1)); all1 += all[k]; }); return all1 ? n / all1 : 1; };
        const goal = LOOKS.closed.map(() => 0); seen.forEach((x) => { const f = needs(x.s); x.s.own.forEach((v, i) => { goal[i] += (i === 0 ? v * SLIPS : i === 5 || i === 6 ? v * f : i === 3 && x.s.name === 'wide' ? v * f + max(v, 1.08) * (1 - f) : i === 7 ? rest[7] + (v - rest[7]) * f : v) * x.n / total; }); });
        /* What the sounds without a picture ask for, and what those with one show, by their shares. */
        const rests = names.filter((k) => !seen.some((x) => k === x.s.name || home(k) === x.s.name)), left = rests.reduce((n, k) => n + all[k], 0), without = left > .001 ? LOOKS.closed.map((_, i) => rests.reduce((n, k) => n + LOOKS[k][i] * all[k], 0) / left) : LOOKS.closed, drop = dropOf(without[0] * more);
        shape = mixed([0, without[2] * lifts, 0, wider(without[1]), rest[4], rest[5] * (1 - close) + drop * without[3], rest[6] * (1 - close) + drop * (1 - without[3]), rest[7] + drop * .9 - rest[6] * close * .7], goal, min(1, total));
        look[7] *= 1 - total;
      }
      /* A picture of the mouth shows only while the mouth is about as open as in it: teeth that are drawn shut are not pulled over a yawn. */
      const fits = (s) => 1 - smooth(clamp(((shape[5] + shape[6]) / max(.14, s.own[5] + s.own[6]) - PACE.takes.wide[0]) / (PACE.takes.wide[1] - PACE.takes.wide[0]))); seen.forEach((x) => { x.n *= fits(x.s); });
      turnsOver(seen, seen.reduce((n, x) => n + x.n, 0), dt, fits, shape[5] + shape[6]);
      if (grins && leads) { const k = (leads.own[5] + leads.own[6]) * 1.2 / max(.01, shape[5] + shape[6]); if (k < 1) { shape[7] -= shape[6] * (1 - k); shape[5] *= k; shape[6] *= k; } }          // no wider than the picture of it bears
      const only = grins && (leads && leads.on >= .5 ? leads : shots.filter((s) => s.on >= .5).pop());
      /* Each of these pictures stays close to how it was drawn, as the corners of a grin sit high in the cheeks and those of a small mouth do not: half way from the one to the other
         the teeth would be bars, and the eyes and the jaw would be pulled along. What speaks is the opening, and the change from one picture to the next. */
      const drawn1 = grins && !(face && near > .02 && words < .5) ? (only ? only.own : rest) : null;
      if (drawn1) { const near1 = (i, by) => drawn1[i] + clamp(shape[i] - drawn1[i], -by, by), all1 = max(.01, drawn1[5] + drawn1[6]), above = only && only.all[2].some(Boolean) ? drawn1[4] - (only.all[0][3] + only.all[1][0]) / 2 : drawn1[5],
        /* A mouth that is open down to the chin has little skin under it: drawn up further than that bears, it would be bars and take the line of the chin along. */
        most1 = only ? max(LOW, 1 - only.under * .4 / max(.01, above + drawn1[6])) : .85, much = clamp((shape[5] + shape[6]) / all1, min(1, most1), only ? 1.2 : 1.05); shape = [near1(0, .03), near1(1, .04), near1(2, .02), drawn1[3] * clamp(shape[3] / drawn1[3], .94, 1.06), drawn1[4] - above * (1 - much), drawn1[5] * much, drawn1[6] * much, drawn1[7]]; if (only && only.under < .12) shape = drawn1.slice(); }          // the upper lip stays where it is, as it does in speech: what it uncovered would be the nose, pulled long; and the jaw is the picture's
      shots.filter((s) => (grins ? s === only : s.on > 0)).forEach((s) => layers.push({ shot: s, on: grins ? 1 : smooth(s.on) * (1 - smooth(clamp((shut - .55) / .45))) * fits(s) }));          // shut lips are those of the picture itself
      /* p, b, m: the lips meet while the jaw stays where it is, and press. */
      if (shut && drawn1) { if (!(only && only.under < .12)) { shape[5] *= 1 - .2 * shut; shape[6] *= 1 - .2 * shut; } look[7] = look[7] * (1 - shut) - num(moment.press); }
      else if (shut) { shape = shape.map((n, i) => (i === 5 || i === 6 ? n * (1 - shut) : i === 7 ? n - (n - rest[7]) * .55 * shut : n + (rest[i] - n) * .75 * shut)); look[7] = look[7] * (1 - shut) - num(moment.press); }
      const deep = shape[5] + shape[6]; set.lips = shape; set.shots = layers;
      /* tight: a grin from ear to ear says "oo" with its middle alone. */
      set.drawn = max(0, ...layers.map((l) => l.on)); set.more = [drawn1 && only ? 0 : max(shut, 1 - (layers.length && layers.every((l) => same(l.shot.own)) ? 0 : min(1, total))) * (face && face.shows ? 1 - near * (face.side ? 1 : quiet * (1 - words)) : 1), clamp(m.nose, .25, 1.4), look[7] * narrow, edge]; set.tight = 1 - .62 * max(0, look[7]) * (1 - narrow); set.paint = [min(.24, deep * .46) * look[4], min(.16, deep * .24) * look[5] * clamp(deep * 3), .2 + .5 * look[6] + .25 * (more - 1), more - 1];
    }

    /* A picture of its own that lies on this one and goes along with it: `of` names the soft part that carries it, else it goes as the figure does. The numbers are those the
       picture below was drawn with. While a turn is played the turned picture shows all of it. */
    let last1 = null;
    /* The picture with all that lies on it, at rest: what is a person is seen from that. */
    /* What is to be known of the picture before it is drawn. */
    function* learned(picture) {
      const image = openedAs(picture);
      const cut = isCutOut(image); let whole1 = null, back = null, light = null, lie = null; yield; if (cut) { const [x0, y0, x1, y1] = filled(image); whole1 = [x0 * size[0], y0 * size[1], (x1 - x0) * size[0], (y1 - y0) * size[1]]; } else { const all = laid(image); yield; back = yield* figureOf(all, size, h); } yield; if (m) { light = lightOn(image, size, h); yield; lie = seamOf(image, size, at, rest); }
      known = true; clear = cut; if (whole1) held1 = whole1; figure = back; if (m) { [bright, hued] = light; seam = lie; }
    }
    const shutWork = (pictures) => { const t = T.eyes.shut, image = openedAs(pictures[art.image]); return shutEyes(eyes, image, size, t && { image: openedAs(pictures[t.image]), at: t.at, lines: eyes.map((e, n) => { const s = t.eyes[n]; if (!s) return null; const q = [s.from, s.to, s.up, s.down].map((p) => inFrame(p, e.at)[1]); return [(q[2] + q[3] - q[0] - q[1]) / 2, (q[0] + q[1]) / 2, (q[1] - q[0]) / 2]; }) }, m); };
    function laid(image) { if (!apart.length) return image; const c = canvasOf(image.naturalWidth || image.width, image.naturalHeight || image.height), g = c.getContext('2d'), k = c.width / size[0]; g.drawImage(image, 0, 0); apart.forEach((a) => { const i = pictures[a.image]; if (i) g.drawImage(openedAs(i), ...a.at.map((n) => n * k)); }); return c; }
    function overlay(sheet, pictures, { image: name, at: box1, of }) {
      const image = pictures[name]; if (!last1 || !image || set.turned >= 0) return; const { b } = sheet, { U, moved1, room, dot } = last1, map = soft && soft.ready && of ? soft.mapFor(of) : null, dot1 = dot * image.naturalWidth / box1[2];
      skinOf(b, 0, image); if (map) { mapOf(b, 11, map, image); mapOf(b, 12, map.deep, image, ['R16F', 'RED']); }
      const V = Object.assign({}, U, { kind: [[0, 0, 0, 0]], box: [box1], how: [[1, max(0, Math.log2(dot1)), 0, 0]], softs: [map ? 1 : 0], relief: [map ? RELIEF : 0], parted: [0], rides: [0], eyes: [0], lips: [0], layers: [1] });
      sheet.lay(programOf(b, 'one', !!soft), V, moved1, box1, room + (map ? farthest(map) * 1.5 : 0));
    }

    return {
      /* A blow or a hand on its soft parts (deform.js), at a place of its picture. */
      touch: (what, o) => (soft ? soft[what](o) : null), get swings() { return soft ? soft.swings : []; },
      get speaks() { return speaks(); },
      /* Something is still on its way, whatever the head does: a drawn turn, a spring, a soft part, a mouth or a mood that changes. */
      get moves() { return !!around && !around.rests || !!soft && (soft.ripples || life.busy) || stirs.on; }, reset() { stirs.reset(); life.reset(); stays = 0; mouth = leads = null; if (walker) walker.reset(); Object.values(moods).forEach((x) => x.reset()); if (around) around.reset(); if (soft) soft.reset(); bones.forEach((q) => { if (q.swing) q.swing.reset(); }); glad = null; set.mood = null; shots.forEach((s) => { s.on = 0; }); spoke = 0; face = null; near = heads = on = 0; },
      /* dots: how many of the screen's to one of the picture's units. A mouth of a few dots opens more, or nobody would see it. */
      /* Its soft parts, worked out before the first drawing asks for them. */
      load: () => !!soft && soft.load(pictures || {}),
      /* All that the first drawing asks for, in pieces (pieces.js). */
      *readied() { patient = true; if (soft) yield* soft.loading(pictures || {}); if (pictures && pictures[art.image] && !known) yield* learned(pictures[art.image]); },
      /* And what the first blink asks for, which can wait until the character is there; its eyes stay open that long. */
      *shuts() { if (!eyes.length || shut || lidWay || !pictures || !pictures[art.image]) return; lidsDue = true; try { const got = yield* shutWork(pictures); shut = shut || got; } finally { lidsDue = false; } },
      pose(moment, dt, dots = 9, placed = null) {
        more = m ? 1 + 1.3 * clamp((26 - long(m.from, m.to) * dots) / 20) : 1;
        const c = moment.ch, v = (k) => num(c[k]); words = clamp(dt > 0 ? words + clamp((moment.talks ? 1 : 0) - words, -dt / PACE.talk.out, dt / PACE.talk.in) : moment.talks ? 1 : 0); playMood(moment, dt); otherFace(moment, v, dt); set.strip = null; /* Before the picture of a laugh the lips part, and after it they close: so it is no change from shut to open. */ if (m && speaks() === 'strip') { set.strip = walker.step(max(0, num(dt)), set.turned >= 0 ? { sound: 'closed', size: 0 } : moment.say || (whole && face && !face.side && face.shows && face.own[5] + face.own[6] > .12 ? { sound: 'wide', size: 1.2 } : null) || { sound: (moment.talks || !moment.still) && !(set.mood && !moment.talks) ? moment.mouth : 'closed', size: 1.2 }); set.lips = rest; set.shots = []; set.drawn = 0; set.more = [1, 1, 0, edge]; set.tight = 1; set.paint = [0, 0, 0, 0]; } else if (m) lipsNow(moment, v, dt);
        set.turned = around && there('turn') && (met || !patient || !aside) ? around.step(max(0, num(dt)), v('head.around'), moment.talks ? moment.mouth !== 'closed' || (moment.say && moment.say.score) ? 'now' : 'back' : '') : -1; if (set.turned >= 0) set.turned = around.lidded(set.turned, v('lids')); else set.beside = -1;
        fronts = set.turned >= 0 ? 0 : toward(fronts, 1, dt, .15); const turn = fronts * v('head.turn') * (face && face.side ? 1 - near : 1), brows = set.mood ? 1 - .6 * min(1, set.mood[7] / 4) : face && !face.side ? 1 - .8 * near : 1;
        set.pose = [turn * h.w * .085, v('head.nod') * h.h * .06, v('head.tilt') * .1, moment.laugh ? num(moment.laugh.shake) * h.h * PACE.laugh.body : 0, moment.laugh ? num(moment.laugh.shake) * PACE.laugh.shake * .5 * h.h * .025 : 0]; set.body = [v('body.lean') * h.w * .05, v('body.rise') * h.h * .025, v('breath') * h.h * .013, num(moment.shoulders) * h.w * .085 * PACE.body.side]; set.push = moment.push && !moment.still ? moment.push.map((n) => num(n) * h.h) : [0, 0];
        set.lids = v('lids'); if (moment.laugh && !set.mood && T.eyes.shut) set.lids = max(set.lids, smooth(clamp((moment.laugh.size - .2) * 5))); /* with no picture of a laugh, it laughs with its eyes shut, as they were drawn */ set.wink = max(set.lids, v('wink')); set.look = [v('eyes.x'), v('eyes.y')]; set.brow = [v('brows.lift') * brows, v('brows.tilt') * brows];
        time += max(0, dt); bones.forEach((b) => {
          if (moment.still) { if (b.swing) { b.swing.reset(); b.now = [0, 0]; } if (b.way === WAYS.feels) b.now = b.way(v, time, b.up, b.mind, clamp(dt, 0, .05), b); return; }
          /* With a spring, what only swings is left to it; an ear still perks up, and trembles after that. */
          const own1 = b.swing && (b.way === WAYS.sways || b.way === WAYS.hangs) ? [0, 0] : b.way(v, time, b.up, b.mind, clamp(dt, 0, .05), b); if (!b.swing) { b.now = own1; return; } const s = b.swing.step(max(0, num(dt)), set.pose, set.body, set.push); b.now = [0, 1, 2].map((i) => num(own1[i]) + s[i]);
        }); if (soft) soft.load(pictures || {}); set.soft = soft ? swung(max(0, num(dt)), moment, v('breath'), Object.assign({}, moment.world, { placed, offset: art.at, life: life.step(max(0, num(dt)), moment), dots: dots / num(moment.dense, 1) })) : [];
        /* What sways without a spring does so for ever, and may be a little quicker. */
        stirs.step(num(dt), bones.flatMap((b) => [0, 1, 2].map((i) => num(b.now[i]) * (b.swing ? 1 : .5))).concat(set.soft.flatMap((o) => o.flat().slice(0, 3).map((n) => n / h.h)), near, on, veil, shots.map((s) => s.on), m && !set.strip ? set.lips : [], walker ? walker.open * .03 : 0, set.mood ? [set.mood[3] * .03, set.mood[7] * .03] : [0, 0]));
        /* What the picture depends on, each in dots of the screen or in shares that are seen as much, so that 1 is about one dot; and what is there or not, as a word. */
        const D = dots, eye = eyes[0] ? long([0, 0], [eyes[0].at[2], eyes[0].at[3]]) * D : 0, lip = m ? long(m.from, m.to) / 2 * D : 0, arm = h.w * D, tilts = h.h * D;
        return { word: [lidsDue ? 1 : 0, set.turned, set.strip ? set.strip.slice(0, 2) : '', set.mood ? [set.mood[0], set.mood[1], set.mood[4], set.mood[5], set.mood[8], strips[set.mood[8]].count] : '', lidWay && there('lids') ? 1 : 0, face ? face.take.image : '', m ? set.shots.map((l) => shots.indexOf(l.shot)) : ''].join(), nums: [
          set.pose[0] * D, set.pose[1] * D, set.pose[2] * tilts, set.pose[3] * D, ...set.body.map((n) => n * D), ...set.push.map((n) => n * D), ...bones.flatMap((b) => [0, 1, 2].map((i) => num(b.now[i]) * long([0, 0], [b.at[2], b.at[3]]) * D)), ...set.soft.flatMap((o) => o.flat().map((n) => n * D)),
          ...(m ? set.lips.map((n) => n * lip).concat(set.more.map((n) => n * lip), set.tight * lip, set.paint.map((n) => n * lip), set.shots.map((l) => l.on * 50)) : []), set.lids * eye, set.wink * eye, set.look[0] * .24 * eye, set.look[1] * .24 * eye, set.brow[0] * .17 * eye, set.brow[1] * .13 * eye, near * arm * .1, on * 50, words * 50, veil * 50, set.strip ? set.strip[2] * 50 : 0, set.mood ? set.mood[2] * 50 : 0, set.mood ? set.mood[3] * 50 : 0, set.mood ? set.mood[6] * 50 : 0, set.mood ? set.mood[7] * 50 : 0] };
      },
      paint(ctx, pictures, W, base, alpha) { const sheet = easel(W); if (sheet) { this.put(sheet, pictures, base); sheet.show(ctx, alpha); } },
      /* The same onto a sheet that is being laid. */
      put(sheet, pictures, base, layer) {
        if (layer) { overlay(sheet, pictures, layer); return; }
        const lies1 = (n) => { if (!aside || !soft.ready) return; const l = lieOf(n, pictures); put('lies', ...l.slice(0, 4)); put('liesAt', l[4], l[5]); }; ahead(pictures);
        const { b, W } = sheet, image = pictures[art.image], view = viewOf(base, W), dot = Math.hypot(view[0], view[1]) / W, U = {}, put = (name, ...value) => { U[name] = value; }, all = (name, list) => { U[name] = list; };
        skinOf(b, 0, image);
        if (!known) atOnce(learned(image));
        const lidded = !!lidWay && there('lids'), soon = lidsDue || !!lidWay && !lidded && !!pictures.coming && pictures.coming.has(strips.lids.sheet);          // the lids are on their way: a blink waits for them, and no shut eye is painted for a moment
        if (eyes.length && !lidded && !soon && (set.lids > .004 || set.wink > .004)) {
          if (!shut) shut = atOnce(shutWork(pictures));
          skinOf(b, 4, shut.sheet, image);
        }
        /* The layers, bottom first, in groups (see paint.js): the picture with what lies on it. Without a take there is one layer in one group. */
        /* A picture of the mouth gives the lips and what is between them, no more: the jaw always comes from the picture below, so there is one jaw. */
        /* Where a take has just the corners of the picture (they were tapped, not found), the picture's own ends of the line stay: two that lie
           a little apart would fade through skin. */
        const fine = (img, wide) => max(0, Math.log2(dot * img.naturalWidth / wide)), layers = [], shown = m ? set.shots : [], groups = [null], full = [0, 0, ...size];
        /* A grin gives way to a picture as a whole: that one has the place of all of the old mouth, and was drawn on a face that is not bent. So the face under it stays as it is. */
        const bare1 = grins && shown.length && shown[0].shot.take.at[0] <= m.room[0] + 1 && shown[0].shot.take.at[0] + shown[0].shot.take.at[2] >= m.room[0] + m.room[2] - 1 ? shown[0].shot.own : null;
        groups.forEach((_, g) => {
          const add = (role, unit, take, on, at1, own1, goes) => { if (take) skinOf(b, unit, pictures[take.image]); layers.push({ kind: [role, unit, g, goes], box: take ? take.at : full, how: [on, take ? fine(pictures[take.image], take.at[2]) : fine(image, size[0]), role > 1 ? .04 : .02, role === 1 && face.side && clear ? 1 : role > 1 && bare1 ? -clamp(shown.find((s) => s.shot.take === take).shot.under / .35, .02, 1) : role > 1 && same(own1) ? 1 : 0], at: at1, own: own1, all: bare1 && !role ? drawnIn(null) : role > 1 ? shown.find((s) => s.shot.take === take).shot.all : role || at1 !== at ? drawnIn(null) : drawnIn(m, at) }); };
          const seen = face ? smooth(on) : 0, lent = face && !face.side ? smooth(words) : 0; if (seen < 1 || lent > 0) add(0, 0, null, 1, at, bare1 || rest, 0);
          if (seen > 0) { add(0, 0, null, seen, face.at, face.own, 1); add(1, 1, face.take, seen, face.at, face.own, 1); }
          shown.forEach((s, i) => add(2, 2 + i, s.shot.take, s.on, at, s.shot.own, 0));
        });
        if (pieced) { const s = pictures[f.pieces], W1 = s.naturalWidth, H1 = s.naturalHeight; skinOf(b, 9, s); all('pieceAt', bones.map((b) => b.piece)); all('pieceFrom', bones.map((b) => b.piece && [b.from[0] / W1, b.from[1] / H1, b.from[2] / W1, b.from[3] / H1])); layers.push({ kind: [6, 0, 0, 0], box: full, how: [1, max(0, Math.log2(dot * max(0, ...bones.map((b) => (b.piece ? b.from[2] / b.piece[2] : 0))))), 0, 0], at, own: rest }); }
        put('drawn', m ? set.drawn : 0); /* What is played from sheets lies on top: the mouth, two neighbours mixed; the lids, one frame for each eye. The mouth of a mood or of a
           turned head goes before it, unless it speaks. Frame 0 is the picture itself, so nothing is laid there. */
        const cells = [[], [], [], [], [], []], mixes = [[], [], []], cell = (s, n) => { const i = pictures[s.sheet], row = floor(i.naturalWidth / s.cell[0]); return [n % row * s.cell[0] / i.naturalWidth, floor(n / row) * s.cell[1] / i.naturalHeight, s.cell[0] / i.naturalWidth, s.cell[1] / i.naturalHeight]; }, play = (role, s, one, two, a1, b1) => { skinOf(b, 3 + role, pictures[s.sheet]); cells[(role - 3) * 2] = cell(s, one); cells[(role - 3) * 2 + 1] = cell(s, two); mixes[role - 3] = [a1, b1]; layers.push({ kind: [role, 0, 0, 0], box: s.at, how: [1, max(0, Math.log2(dot * s.cell[0] / s.at[2])), 0, 0], at, own: rest }); };
        const cuts = (n) => (n ? set.mood && moods[set.mood[8]].cuts : graph && graph.pace > 2), firm = (u, n) => (cuts(n) ? (u < .5 ? 0 : 1) : smooth(clamp((u - PACE.strip.mix[n]) / (1 - 2 * PACE.strip.mix[n])))), gone = set.mood ? clamp(set.mood[3]) : 0, other1 = max(gone * (1 - smooth(veil)), face ? smooth(on) * (face.side ? 1 : 1 - smooth(words)) : 0);
        if (set.mood && set.mood[3] + set.mood[7] > .002) { const [one, two, u, , e1, e2, eu] = set.mood, s = strips[set.mood[8]], none = s.keys.rest, of = (f, much) => (f === none ? 0 : much); play(5, s, one, two, of(one, 1 - firm(u, 1)), of(two, firm(u, 1))); put('eyes1', ...cell(s, e1)); put('eyes2', ...cell(s, e2)); put('border', high * .45, high * .7); put('eyesMix', of(e1, 1 - firm(eu, 1)), of(e2, firm(eu, 1))); }
        if (set.strip) { const [one, two, u0] = set.strip, u = firm(u0, 0), shut1 = graph.key('shut'), a1 = one === shut1 ? 0 : (1 - u) * (1 - other1), b1 = two === shut1 ? 0 : u * (1 - other1); if (a1 + b1 > .002) play(3, strips.mouth, one, two, a1, b1); }
        if (lidded) { const n = lidWay.length - 1, [w0, w1] = PACE.looks.wake, awake = set.mood ? 1 - clamp((moods[set.mood[8]].narrow - w0) / (w1 - w0)) : 1, of = (v) => (face && on > .5 ? (v > .6 ? n : 0) : round(clamp(v) * awake * n)), l1 = of(set.lids), r1 = of(eyes.length > 1 ? set.wink : set.lids); if (l1 || r1) play(4, strips.lids, lidWay[l1], lidWay[r1], l1 ? 1 : 0, r1 ? 1 : 0); const [p0, p1] = [eyes[0], eyes[eyes.length - 1]].map((e) => e.at[0]); put('between', p0 === p1 ? 1e9 : (p0 + p1) / 2); }
        if (set.turned >= 0) { const s = strips.turn; skinOf(b, 10, pictures[s.sheet]); put('turnCell', ...cell(s, set.turned)); lies1(set.turned); layers.length = 0; layers.push({ kind: [7, 0, 0, 0], box: s.at, how: [1, max(0, Math.log2(dot * s.cell[0] / s.at[2])), 0, 0], at, own: rest }); }
        all('cells', cells); all('mixes', mixes);
        put('words', face && !face.side ? smooth(words) : gone > 0 ? smooth(veil) : 0); if (figure) skinOf(b, 5, figure, image); put('still', figure ? 1 : 0);
        put('layers', layers.length); all('kind', layers.map((l) => l.kind)); put('part', 1, 0, 0, 0);
        ['box', 'how'].forEach((name) => all(name, layers.map((l) => l[name])));
        if (face && face.side && !face.lined) { face.lined = true; face.marks = face.marks.concat(outlinesOf(h, size, image, pictures[face.take.image], face.take.at)); }
        const pull = face && near > .001 ? pulls(face.marks, near, h.w * .36, smooth(words)) : null; put('marks', pull ? face.marks.length : 0); if (pull) { put('reach', h.w * .36); all('mark', pull.at); all('markGo', pull.go); }
        U.view = view;
        put('size', size[0], size[1]); put('dot1', dot); put('alpha', 1);
        put('head', h.x, h.y, h.w / 2, h.h / 2); put('level', cos(headTurn), sin(headTurn)); put('neck', f.neck[0], f.neck[1]); put('pose', ...set.pose); put('body', ...set.body); put('push', ...set.push);
        put('bones', bones.length); put('cut', pieced ? bones.filter((b) => !b.piece).length : bones.length); all('bone', bones.map((b) => b.at)); all('boneNow', bones.map((b) => [b.now[0], b.now[1], b.pin, b.wide])); all('boneMore', bones.map((b) => [b.now[2] || 0].concat(b.more)));
        const both = [0, 1, 2, 3].map((n) => eyes[n]).concat(face ? face.eyes : []); put('eyes', eyes.length); all('eyeAt', both.map((e) => e && e.at)); all('eyeLid', both.map((e) => e && [e.up, e.down, e.reach, lidded || soon ? 0 : e.side > 0 && eyes.length > 1 ? set.wink : set.lids]));
        all('eyeLook', both.map((e) => e && [e.iris[0], e.iris[1], set.look[0] * .24, set.look[1] * min(.16, (e.up + e.down) * .2)])); all('brow', both.map((e) => e && [e.brow[0], e.brow[1], set.brow[0] * .17, set.brow[1] * .13 * e.side])); if (shut) { all('shutLine', shut.lines); all('shutSpan', shut.lines.map((l) => l.slice(4))); }
        put('softs', soft && soft.load(pictures) ? 1 : 0); put('dents', 0); put('rides', 0); put('parted', 0); put('relief', soft && (set.turned >= 0 && aside || soft.map.deep) ? RELIEF : 0);
        if (set.turned >= 0 && !aside) put('softs', 0);
        else if (soft && soft.ready) {
          const map = set.turned >= 0 ? aside.map() : soft.draw(); mapOf(b, 11, map, image);
          if (map.deep) { mapOf(b, 12, map.deep, image, ['R16F', 'RED']); const marks = soft.marks; put('dents', marks.length); if (marks.length) ['dentAt', 'dentIn', 'dentWay'].forEach((name, n) => all(name, marks.map((m) => m[n]))); }
          if (soft.layers) { sheetAt(b, 13, soft.layers, image); all('rideNow', soft.rides.map((r) => r.slice(0, 3))); all('rideGo', soft.rides.map((r) => r.slice(3))); put('rides', soft.rides.length); put('parted', 1); }
        }
        put('lips', m && !set.strip ? 1 : 0); put('grin', ...(m && m.room || [0, 0, 0, 0]));
        if (m) {
          const owns = layers.map((l) => l.own); all('mouthAt', layers.map((l) => l.at)); all('ownPlace', owns.map((q) => q.slice(0, 4))); all('ownEdge', owns.map((q) => q.slice(4))); all('ownAll', layers.flatMap((l) => l.all || drawnIn(null)));
          put('toPlace', ...set.lips.slice(0, 4)); put('toEdge', ...set.lips.slice(4)); put('mouthMore', ...set.more); put('paint', ...set.paint); U.seam = seam; put('ends', seam[SEAMS] * set.tight, seam[SEAMS + 1] * set.tight);
          const tint = (c) => { const v = shares(c), l = lightOf(v, 0); return v.map((x) => l + (x - l) * hued); }; put('inside', ...tint(m.inside)); put('tongue', ...tint(m.tongue)); put('teeth', ...tint(m.teeth || m.inside).map((v) => v * bright), m.teeth ? 1 : 0);
        }
        /* As far as anything can have gone from where it is on the picture. */
        const [px, py, turn, sink] = set.pose, B = set.body, room = abs(px) * 1.6 + abs(py) * 1.3 + abs(sink) + abs(B[0]) + abs(B[1]) + abs(B[2]) + abs(B[3]) + abs(turn) * long([0, 0], size) + (h.w + h.h) * .08 + bones.reduce((n, q) => n + long([0, 0], [q.at[2], q.at[3]]) * 1.6 * (abs(num(q.now[0])) + abs(num(q.now[1])) + 1.5 * abs(num(q.now[2]))), 0) + (soft && soft.ready ? farthest(set.turned >= 0 && aside ? aside.map() : soft.map) * 1.5 : 0);
        const moved1 = [base[0], base[1], base[2], base[3], base[4] + base[0] * set.push[0] + base[2] * set.push[1], base[5] + base[1] * set.push[0] + base[3] * set.push[1]], softly = !!soft, whole1 = clear ? held1 : full;
        last1 = { U, moved1, room, dot };
        if (face || pieced && set.turned < 0 || shown.length) { sheet.lay(programOf(b, 'all', softly), U, moved1, clear && !face && !pieced ? whole1 : full, face || pieced ? size[0] : room); return; }
        layers.forEach((l) => { const role = l.kind[0]; Object.assign(U, { kind: [l.kind], box: [l.box], how: [l.how], ownPlace: [l.own ? l.own.slice(0, 4) : null], ownEdge: [l.own ? l.own.slice(4) : null], ownAll: l.all || drawnIn(null) }); sheet.lay(programOf(b, role === 7 ? 'side' : role ? 'frame' : 'one', softly), U, moved1, role ? l.box : whole1, room); });
      }
    };
  }
