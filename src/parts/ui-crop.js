/* ui-crop.js: cut, turn, straighten and flip a picture, its light and colours, and a mask painted on it (optional part of
   CoreForge; needs ui-components.js, ui-layers.js and ui-crop.css). Directions: docs/parts/crop.md

     <input type="file" accept="image/*" name="face" data-ui-crop="circle" data-width="512">
     const result = await UIComponents.crop.open({ src: file, shapes: ['circle'], width: 512 });   // { blob, edit, mask } or null
     const editor = UIComponents.crop(host, { src: 'photo.jpg', tools: ['crop', 'light', 'mask', 'file'] });

   What is seen is a copy as large as the screen; the result is made from the original, in a worker, which is this same file. */
(function (global) {
  'use strict';
  /*@include sums*/
  /*@include worker*/
  const UI = global.UIComponents;
  if (!UI || !UI.node || !UI.back) { global.console.error('ui-crop.js needs ui-components.js and ui-layers.js of the same release before it'); return; }
  if (UI.crop) return;
  const doc = global.document, { node, t } = UI;
  const all = new WeakMap();
  const TOOLS = { crop: ['cropCrop', 'crop'], light: ['cropLight', 'sun'], mask: ['cropMask', 'pencil'], file: ['cropFile', 'image'] };
  const TYPES = { 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP' };

  /* crop(host, { src, tools, tool, shapes, shape, edit, strokes, width, height, long, type, quality, maskAs, brush, soft, wheel, onChange }) */
  function crop(host, options = {}) {
    if (all.has(host)) return all.get(host);
    const o = Object.assign({ tools: ['crop', 'light'], quality: .92, maskAs: 'white', brush: 40, soft: .3 }, Object.fromEntries(Object.entries(options).filter(([, v]) => v !== undefined)));
    if (!o.shapes) o.shapes = o.shape ? [o.shape] : o.width && o.height ? [`${o.width}:${o.height}`] : ['free', 'original', 'square', '4:3', '16:9'];
    const help = helper(), root = node('div', { class: 'ui-crop', role: 'group', 'aria-label': t('cropLabel', host) });
    let W = 0, H = 0, picture = null, detail = null, S = null, mode = o.tool || o.tools[0] || 'crop', type = o.type, quality = o.quality, size = {};

    /* ---- What has been done, and back again ---- */
    let past = [], ahead = [], last = '', lastAt = 0;
    const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k] || k === 'whole');
    /** Keep the state as a step. Steps with the same `name` close after each other are one: a slider, the arrows, the wheel. */
    function keep(name = '') {
      if (same(S, past[past.length - 1])) { S = past[past.length - 1]; return; }
      if (name && name === last && Date.now() - lastAt < 900) past[past.length - 1] = S; else past.push(S);
      last = name; lastAt = Date.now(); ahead = [];
      told();
    }
    function told() { tell(); if (o.onChange) o.onChange(me.edit); }
    function stepped() { S = past[past.length - 1]; last = ''; glide(); told(); }
    function undo() { if (past.length > 1) { ahead.push(past.pop()); stepped(); } }
    function redo() { if (ahead.length) { past.push(ahead.pop()); stepped(); } }

    /* ---- The steps themselves ---- */
    const ratio = () => ratioOf(S.shape, S, W, H);
    const put = (more) => { S = fit(Object.assign({}, S, more), W, H); };
    /** The largest piece of this shape, or one as large as before where a piece was chosen by hand. */
    function shape(name) {
      S = Object.assign({}, S, { shape: name });
      const r = ratio(), [w, h] = lying(S, W, H), area = S.whole ? w * h * 4 : S.w * S.h;
      if (r) put({ w: Math.sqrt(area * r), h: Math.sqrt(area / r) }); else if (S.whole) put({ w, h, x: 0, y: 0 });
    }
    function turn(way) {
      const flipped = { flipX: S.flipY, flipY: S.flipX, turn: (S.turn + way * 90 + 360) % 360, x: -way * S.y, y: way * S.x, w: S.h, h: S.w };
      S = Object.assign({}, S, flipped);
      if (ratio()) shape(S.shape); else put({});
    }
    const flip = (key) => put({ [key]: !S[key], angle: -S.angle, [key === 'flipX' ? 'x' : 'y']: -S[key === 'flipX' ? 'x' : 'y'] });
    // The piece shrinks as the picture leans over and grows again on the way back: always counted from where it was before.
    let upright = null, leaned = null;
    function straighten(angle) {
      if (leaned !== S) upright = S;
      const { x, y, w, h } = upright, [c, n] = turnOf(angle - upright.angle);
      put({ angle, x: c * x - n * y, y: n * x + c * y, w, h }); leaned = S;
    }
    const act = (name, ...what) => { ({ shape, turn, flip })[name](...what); keep(); glide(); };

  /*@include stage*/
  /*@include brush*/
  /*@include hands*/
  /*@include tools*/

    /* ---- The picture in, the result out ---- */
    let ready = null;
    function load(src) {
      ready = (async () => {
        stage.setAttribute('data-ui-state', 'busy'); wait.replaceChildren(node('span', { class: 'ui-spinner', role: 'status', 'aria-label': t('viewerLoading', host) }));
        const source = await sourceOf(src), side = Math.max(global.innerWidth, global.innerHeight, 800) * (global.devicePixelRatio || 1);
        // What a worker cannot read (an SVG, a format only the page knows) goes through a picture of the page.
        const got = await help.ask('open', { source, side }).catch(async () => help.ask('open', { source: await throughPage(URL.createObjectURL(source)), side }));
        W = got.width; H = got.height; picture = got.small; detail = null;
        type = o.type || (TYPES[source.type] ? source.type : 'image/png');
        S = fromNumbers(o.edit, W, H); S.strokes = o.strokes || [];
        if (!o.edit) shape(o.shape || o.shapes[0] || 'free');
        past = [S]; ahead = []; look = { s: 1, x: 0, y: 0 };
        stage.removeAttribute('data-ui-state'); wait.replaceChildren();
        turnTo(mode); aimed();
      })();
      ready.catch(() => { stage.setAttribute('data-ui-state', 'broken'); wait.replaceChildren(UI.icon('image-off', { size: 'lg' }), node('p', { role: 'alert', text: t('viewerLoadError', host) })); });
      return ready;
    }
    /** How large the result is: as asked for, or as many pixels as the piece has. */
    function outSize(ask = {}) {
      const want = Object.assign({ width: o.width, height: o.height, long: o.long }, size, ask), k = want.long ? Math.min(1, want.long / Math.max(S.w, S.h)) : 1;
      const width = want.width || (want.height ? (want.height * S.w) / S.h : S.w * k), height = want.height || (want.width ? (want.width * S.h) / S.w : S.h * k);
      return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
    }
    const me = {
      node: root,
      get ready() { return ready; },
      get edit() { return S && Object.assign(toNumbers(S, W, H), { size: outSize() }); },
      set edit(e) { const strokes = S.strokes; S = Object.assign(fromNumbers(e, W, H), { strokes }); keep(); glide(); },
      get strokes() { return S ? S.strokes : []; },
      set strokes(list) { S = Object.assign({}, S, { strokes: list }); keep(); draw(); },
      get tool() { return mode; },
      set tool(name) { turnTo(name); },
      get shape() { return S && S.shape; },
      set shape(name) { act('shape', name); },
      get canUndo() { return past.length > 1; },
      get canRedo() { return ahead.length > 0; },
      turn: (way = 1) => act('turn', way), flip: (up) => act('flip', up ? 'flipY' : 'flipX'),
      undo, redo,
      reset() { S = Object.assign(fromNumbers(null, W, H), { strokes: [] }); shape(o.shape || o.shapes[0] || 'free'); keep(); glide(); },
      load,
      async blob(ask = {}) { await ready; return help.ask('render', Object.assign({ s: S, round: S.shape === 'circle', type, quality }, ask, outSize(ask))); },
      /** The mask as a picture, null where nothing is painted. `whole`: for the picture as it came, not for the piece. */
      async mask(ask = {}) {
        await ready;
        if (!S.strokes.length) return null;
        const s = ask.whole ? Object.assign({}, START, { x: 0, y: 0, w: W, h: H }) : S;
        return help.ask('mask', Object.assign({ s, strokes: S.strokes, as: o.maskAs, type: 'image/png' }, ask.whole ? { width: W, height: H } : outSize(ask), ask.as && { as: ask.as }, ask.type && { type: ask.type }));
      },
      /** All of it at once. */
      async result() { const [blob, mask] = await Promise.all([me.blob(), me.mask()]); return { blob, mask, edit: me.edit, strokes: S.strokes }; },
      destroy() { stops.forEach((f) => f()); help.end(); root.remove(); all.delete(host); }
    };
    host.append(root);
    all.set(host, me);
    load(o.src);
    return me;
  }

  async function sourceOf(src) {
    if (src.tagName === 'CANVAS') return global.createImageBitmap(src);
    if (typeof src !== 'string' && src.tagName !== 'IMG') return src;
    const url = typeof src === 'string' ? src : src.currentSrc || src.src;
    // A page may show an address and still not fetch it (data: and blob: under a strict policy): then it comes from a picture.
    if (/^(data|blob):/i.test(url)) return throughPage(url);
    return global.fetch(url).then((answer) => answer.blob()).catch(() => throughPage(url));
  }
  async function throughPage(url) { const img = Object.assign(new global.Image(), { src: url }); await img.decode(); return global.createImageBitmap(img); }

  /*@include open*/
  UI.crop = crop;
  UI.crop.open = open;
  UI.crop.of = (host) => all.get(host);
  UI.crop.sums = { place, back, inside, fit, stretch, ratioOf, matrixOf, toNumbers, fromNumbers };
  UI.part('crop', /*@version*/'', true);
})(typeof window === 'undefined' ? self : window);
