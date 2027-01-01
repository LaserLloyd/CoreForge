/* GENERATED part ui-painter.js: CoreForge 3.0.0, drop-in bundle (ui-theme/).
   https://github.com/LaserLloyd/CoreForge . Do not edit this copy: update the whole
   folder (python ui-theme/update.py) and keep app styles in the app.
   body sha256: 8518b87e4c7c1f8b */
/* ui-painter.js: one way to ask any image service for a picture: OpenAI's shape, MiniMax, a workflow server of the ComfyUI kind,
   or an address of your own app (optional part of CoreForge; needs ui-components.js). The part maker builds characters with it.
   Directions: docs/parts/painter.md

     const painter = UIComponents.painter({ kind: 'endpoint', url: '/api/avatar' });
     const picture = await painter.create({ prompt: 'A lighthouse, watercolour' });      // a data: address
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-painter.js needs ui-components.js of the same release before it'); return; }
  if (UI.painter) return;
  const doc = global.document, { node } = UI, { max, min, round, sqrt } = Math;

  /* ---- What went wrong, by the codes of the services ----
     The numbers of four digits are MiniMax's, the words OpenAI's, the rest HTTP's. A service of yours adds its own with the option `codes`.
     The same table is in forgeui/painter.py; tests/painter-cases.json is run through both. */

  const CODES = {
    1004: 'key', 2049: 'key', 1008: 'money', 2053: 'money', 2056: 'plan', 2067: 'plan', 2068: 'plan',
    1026: 'refused', 1027: 'refused', 1002: 'busy',
    invalid_api_key: 'key', insufficient_quota: 'money', billing_hard_limit_reached: 'money', rate_limit_exceeded: 'busy',
    moderation_blocked: 'refused', content_policy_violation: 'refused',
    400: 'input', 401: 'key', 402: 'money', 403: 'key', 404: 'service', 413: 'input', 422: 'refused', 429: 'busy'
  };

  /* The sentence and the code in an answer, in any of the forms services use: { error: { message, code } }, { error: 'text' },
     { base_resp: { status_msg, status_code } }, { detail } (a text, or a list of { msg }), { message, code }. */
  function saidIn(body) {
    const b = body && typeof body === 'object' ? body : {}, error = b.error, base = b.base_resp || {}, inner = error && typeof error === 'object' ? error : {};
    const detail = Array.isArray(b.detail) ? b.detail.map((x) => (x && x.msg) || '').filter(Boolean).join('; ') : b.detail;
    const text = [inner.message, typeof error === 'string' ? error : '', base.status_msg, typeof detail === 'string' ? detail : '', b.message].find((x) => typeof x === 'string' && x) || '';
    const inText = /\((\d{4})\)\s*$/.exec(text);
    return { text: text.slice(0, 300), codes: [base.status_code, inText && inText[1], inner.code, inner.type, b.code].filter(Boolean), kind: b.kind };
  }

  /* ---- What went wrong, as an error with a kind an app can act on ----
     key, money, plan, refused, busy, input, service or unreachable. `text` is the service's own sentence. */

  const SAID = {
    key: 'The key was not accepted', money: 'The account has no money left for this', plan: 'The plan is used up for now, or does not include this',
    refused: 'The service turned the picture or the text down', busy: 'Too many requests: wait a minute', input: 'The service did not understand the request',
    service: 'The service failed', unreachable: 'The service could not be reached from this page: the address is wrong, or it does not take calls from a browser'
  };
  function failure(kind, text) {
    const said = SAID[kind] || SAID.service;
    return Object.assign(new Error(said + (text ? ': ' + text : '')), { kind: SAID[kind] ? kind : 'service', text: text || '' });
  }

  /* What an answer that is no picture means: by the service's own code first, then by the HTTP status. `codes`: more of them, of a service of yours. */
  function explain(status, body, codes = {}) {
    const { text, codes: said, kind } = saidIn(body), all = Object.assign({}, CODES, codes), named = said.find((c) => c in all);
    return failure((named !== undefined && all[named]) || (kind in SAID && kind) || all[status] || 'service', text || (status ? String(status) : ''));
  }

  /* One request, once. JSON comes back read; anything that is no success is thrown as a failure. */
  async function send(o, url, init, signal) {
    let answer;
    try { answer = await (o.fetch || global.fetch.bind(global))(url, Object.assign({ signal }, init)); }
    catch (e) { if (signal && signal.aborted) throw e; throw failure('unreachable'); }
    if (/^image\//.test(answer.headers.get('content-type') || '') && answer.ok) return answer.blob();
    const body = await answer.json().catch(() => null);
    if (!answer.ok || !body || (body.base_resp && body.base_resp.status_code)) throw explain(answer.status, body, o.codes);
    return body;
  }

  /* ---- Pictures between forms: data: address, Blob, bare base64 ---- */

  const blobText = (blob) => new Promise((ok, no) => { const r = new global.FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(failure('service', 'the picture could not be read')); r.readAsDataURL(blob); });
  const typeOf = (b64) => (b64.startsWith('/9j/') ? 'image/jpeg' : b64.startsWith('UklGR') ? 'image/webp' : 'image/png');

  /* toData(value): a picture in any form a service sends, as a data: address. An address is fetched, because most live an hour. */
  async function toData(v, o = {}, signal) {
    const item = v && Array.isArray(v.data) ? v.data[0] : v;
    if (item && item.error) throw explain(200, item, o.codes);
    const b64 = item && (item.b64_json || item.picture), url = typeof item === 'string' ? item : b64 || (item && item.url);
    if (item && typeof item.arrayBuffer === 'function') return blobText(item);
    if (typeof url !== 'string' || !url) throw failure('service', 'no picture came back');
    if (url.startsWith('data:image/')) return url;
    if (b64) return `data:${typeOf(b64)};base64,${b64}`;
    const got = await send(o, url, {}, signal); if (typeof got.arrayBuffer !== 'function') throw failure('service', 'no picture came back'); return blobText(got);
  }
  function toBlob(data) {
    const [head, body] = data.split(','), raw = global.atob(body), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Blob([bytes], { type: /:(.*?);/.exec(head)[1] });
  }
  const loaded = (src) => new Promise((ok, no) => { const i = new global.Image(); i.onload = () => ok(i); i.onerror = () => no(failure('service', 'the picture could not be opened')); i.src = src; });
  /* The mask of a request is a picture that is clear where something may change. Some want the reverse: white there, black elsewhere. */
  async function whiteMask(mask) {
    const i = await loaded(mask), c = doc.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    const m = g.getImageData(0, 0, c.width, c.height); for (let k = 0; k < m.data.length; k += 4) { m.data[k] = m.data[k + 1] = m.data[k + 2] = 255 - m.data[k + 3]; m.data[k + 3] = 255; } g.putImageData(m, 0, 0); return c.toDataURL('image/png');
  }
  async function clearMask(image) { const i = await loaded(image), c = doc.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; return c.toDataURL('image/png'); }

  /* '3:2' and about how many dots: width and height in steps of 16. */
  function sizeOf(aspect = '1:1', dots = 1024 * 1024) { const [a, b] = String(aspect).split(':').map(Number), k = a > 0 && b > 0 ? a / b : 1, step = (v) => max(1, round(v / 16)) * 16; return [step(sqrt(dots * k)), step(sqrt(dots / k))]; }
  const trimmed = (url) => String(url).replace(/\/+$/, '');
  const bearer = (o) => Object.assign({}, o.key ? { Authorization: 'Bearer ' + o.key } : {}, o.headers);

  /* ---- The images endpoints of OpenAI, and of the many services that copied their shape ----
     { base, model, key, mask: false for a service without masks, more: { fields to add, or undefined to leave one out } } */

  function openai(o) {
    const base = trimmed(o.base || 'https://api.openai.com/v1'), model = o.model || 'gpt-image-2.6-sunburst';
    /* Models before gpt-image-2 know three sizes only. */
    const size = (aspect) => { const [w, h] = sizeOf(aspect); return !/^(gpt-image-1|dall-e)/.test(model) || w === h ? w + 'x' + h : w > h ? '1536x1024' : '1024x1536'; };
    const fields = (q) => Object.assign({ model, prompt: q.prompt, n: 1, size: size(q.aspect), output_format: 'png' }, o.more);
    return {
      name: new URL(base, doc.baseURI).hostname, can: { create: true, edit: true, mask: o.mask !== false, references: true },
      async create(q) { return toData(await send(o, base + '/images/generations', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, bearer(o)), body: JSON.stringify(fields(q)) }, q.signal), o, q.signal); },
      async edit(q) {
        const form = new FormData(), all = [q.image].concat(q.references || []); Object.entries(fields(q)).forEach(([k, v]) => { if (v !== undefined && v !== null) form.append(k, String(v)); });
        all.forEach((p, i) => { const file = toBlob(p); form.append(all.length > 1 ? 'image[]' : 'image', file, `picture-${i + 1}.${file.type.split('/')[1]}`); });
        if (q.mask) form.append('mask', toBlob(q.mask), 'mask.png');
        return toData(await send(o, base + '/images/edits', { method: 'POST', headers: bearer(o), body: form }, q.signal), o, q.signal);
      }
    };
  }

  /* ---- MiniMax: the same two addresses, asked in JSON ----
     Its documentation (December 2026): an edit takes 1 to 16 pictures and no mask (400), there is no seed, an answer can take ten
     minutes, and what was sent is paid for even when nobody waits for it. { base, model, key, area: '1K' | '2K' | '4K', more } */

  function minimax(o) {
    const base = trimmed(o.base || 'https://api.minimax.io/v1'), model = o.model || 'MiniMax-H3-Image';
    const ask = async (path, q, more) => toData(await send(o, base + path, {
      method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, bearer(o)),
      body: JSON.stringify(Object.assign({ model, prompt: q.prompt, n: 1, aspect_ratio: q.aspect || '1:1', area: o.area || '1K', output_format: 'png', response_format: 'b64_json' }, more, o.more))
    }, q.signal), o, q.signal);
    return {
      name: 'MiniMax', seconds: 16, can: { create: true, edit: true, references: true },
      create: (q) => ask('/images/generations', q),
      edit: (q) => ask('/images/edits', q, { images: [q.image].concat(q.references || []).map((p) => ({ image_url: p })) })
    };
  }

  /* ---- A workflow server of the ComfyUI kind ----
     { url, create: graph, edit: graph, strength, avoid, wait: ms between looks }. A graph is the file "Export (API)" writes, with
     slots where a request's values go: {{prompt}} {{avoid}} {{seed}} {{strength}} {{width}} {{height}} {{image}} {{mask}}, and
     {{image.base64}} {{mask.base64}} for nodes that take a picture as text. A value that is one slot alone keeps its kind (a number
     stays a number). {{mask}} is clear where it may change, as LoadImage's own mask output wants it; {{mask.base64}} is white there. */

  /* What lies between two pictures, by nodes that ComfyUI brings itself from 0.20 on (docs/BETWEEN.md): the same as forgeui/between/workflow.json. */
  const BETWEEN = {
    1: { class_type: 'LoadImage', inputs: { image: '{{first}}' } }, 2: { class_type: 'LoadImage', inputs: { image: '{{second}}' } }, 3: { class_type: 'ImageBatch', inputs: { image1: ['1', 0], image2: ['2', 0] } },
    4: { class_type: 'FrameInterpolationModelLoader', inputs: { model_name: '{{network}}' } }, 5: { class_type: 'FrameInterpolate', inputs: { interp_model: ['4', 0], images: ['3', 0], multiplier: '{{steps}}' } }, 6: { class_type: 'SaveImage', inputs: { images: ['5', 0], filename_prefix: 'character/between' } }
  };
  const NETWORKS = { film: ['film_net_fp16.safetensors', 'film_net_fp32.safetensors'], rife: ['rife_v4.25.safetensors', 'rife_v4.26.safetensors'] };
  const AVOID = 'text, watermark, frame, extra limbs, cropped head, blurry, low quality';

  function filled(v, slots) {
    if (Array.isArray(v)) return v.map((x) => filled(x, slots));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, filled(x, slots)]));
    if (typeof v !== 'string') return v;
    const whole = /^\{\{([\w.]+)\}\}$/.exec(v); if (whole && whole[1] in slots) return slots[whole[1]];
    return v.replace(/\{\{([\w.]+)\}\}/g, (all, k) => (k in slots ? String(slots[k]) : all));
  }

  function workflow(o) {
    const base = trimmed(o.url || 'http://127.0.0.1:8188'), graphs = { create: read(o.create), edit: read(o.edit), cut: read(o.cut) }, uses = (g, slot) => !!g && JSON.stringify(g).includes('{{' + slot);
    function read(g) { if (!g) return null; try { return typeof g === 'string' ? JSON.parse(g) : g; } catch (e) { throw failure('input', 'the workflow is not JSON'); } }
    const json = (path, body, signal) => send(o, base + path, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, bearer(o)), body: JSON.stringify(body) }, signal);
    const look = (path, signal) => send(o, base + path, { headers: bearer(o) }, signal);
    async function upload(data, name, signal) {
      const form = new FormData(); form.append('image', toBlob(data), name + '.png'); form.append('type', 'input');
      const got = await send(o, base + '/upload/image', { method: 'POST', headers: bearer(o), body: form }, signal); return got.subfolder ? got.subfolder + '/' + got.name : got.name;
    }
    /* Stopped: taken out of the line, or ended when it is the one at work. */
    async function drop(id) {
      try { await fetchPlain('/queue', { delete: [id] }); const q = await look('/queue'); if ((q.queue_running || []).some((x) => x[1] === id)) await fetchPlain('/interrupt', { prompt_id: id }); } catch (e) { /* it ends by itself */ }
    }
    const fetchPlain = (path, body) => (o.fetch || global.fetch.bind(global))(base + path, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, bearer(o)), body: JSON.stringify(body) });

    async function run(graph, q) {
      const { signal } = q, [width, height] = sizeOf(q.aspect), slots = { prompt: q.prompt, avoid: [q.avoid, o.avoid].filter(Boolean).join(', ') || AVOID, seed: Number.isInteger(q.seed) ? q.seed : Math.floor(Math.random() * 2 ** 32), strength: q.strength || o.strength || .75, width, height }, name = 'painter-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if (q.between) { slots.first = await upload(q.first, name + '-a', signal); slots.second = await upload(q.last, name + '-b', signal); slots.network = q.network; slots.steps = q.count + 1; }
      if (q.image) {
        const mask = q.mask || (uses(graph, 'mask') ? await clearMask(q.image) : ''), bare = (d) => d.slice(d.indexOf(',') + 1);
        if (uses(graph, 'image}}')) slots.image = await upload(q.image, name, signal);
        if (uses(graph, 'mask}}')) slots.mask = await upload(mask, name + '-mask', signal);
        if (uses(graph, 'image.base64')) slots['image.base64'] = bare(q.image);
        if (uses(graph, 'mask.base64')) slots['mask.base64'] = bare(await whiteMask(mask));
      }
      const sent = await json('/prompt', { prompt: filled(graph, slots) }, signal), id = sent.prompt_id; if (!id) throw explain(0, sent);
      const stopped = () => { drop(id); }; if (signal) signal.addEventListener('abort', stopped, { once: true });
      try {
        for (;;) {
          const done = (await look('/history/' + encodeURIComponent(id), signal))[id];
          if (done) {
            const bad = done.status && done.status.status_str === 'error' && (done.status.messages || []).find((m) => m[0] === 'execution_error'); if (done.status && done.status.status_str === 'error') throw failure('service', bad ? String(bad[1].exception_message || '').trim() : 'the workflow ended with an error');
            const all = Object.values(done.outputs || {}).flatMap((x) => x.images || []), file = all.find((x) => x.type === 'output') || all[0], fetched = async (f) => toData(await look('/view?' + new URLSearchParams({ filename: f.filename, subfolder: f.subfolder || '', type: f.type || 'output' }), signal));
            if (q.between) { if (all.length < q.count + 2) throw failure('service', `the workflow gave ${all.length} pictures instead of ${q.count + 2}`); return Promise.all(all.slice(1, q.count + 1).map(fetched)); }
            if (file) return await fetched(file);
            if (!done.status || done.status.completed !== false) throw failure('service', 'the workflow saved no picture');
          }
          await new Promise((ok) => global.setTimeout(ok, o.wait || 1000)); if (signal && signal.aborted) throw new DOMException('stopped', 'AbortError');
        }
      } finally { if (signal) signal.removeEventListener('abort', stopped); }
    }
    /* between.nets(): which networks this server has; an error names what is missing. between.pair(…): the pictures between two. */
    let files = null; const inBetween = {
      async nets(signal) {
        const info = (await look('/object_info/FrameInterpolationModelLoader', signal)).FrameInterpolationModelLoader; if (!info) throw failure('input', 'this server lacks the nodes FrameInterpolationModelLoader and FrameInterpolate; they come with ComfyUI 0.20 or newer');
        const [kind, more] = info.input.required.model_name, have = Array.isArray(kind) ? kind : (more || {}).options || []; files = {}; Object.keys(NETWORKS).forEach((k) => { const f = NETWORKS[k].map((n) => have.find((x) => x.split(/[\\/]/).pop() === n)).find(Boolean); if (f) files[k] = f; });
        if (!Object.keys(files).length) throw failure('input', 'this server lacks a network in models/frame_interpolation: ' + NETWORKS.film[0] + ' or ' + NETWORKS.rife[0]); return Object.keys(files);
      },
      async pair({ first, last, count, by, signal }) { if (!files) await inBetween.nets(signal); return run(read(o.between) || BETWEEN, { between: true, first, last, count, network: files[by], signal }); }
    };
    return {
      between: inBetween, name: new URL(base, doc.baseURI).hostname, parallel: 1, says: 'caption', can: Object.assign({ create: !!graphs.create, edit: !!graphs.edit, mask: uses(graphs.edit, 'mask'), seed: uses(graphs.create, 'seed') }, graphs.cut ? { cut: true } : {}),
      create: (q) => run(graphs.create, q), edit: (q) => run(graphs.edit, q), cut: (q) => run(graphs.cut, Object.assign({ prompt: '' }, q))
    };
  }

  /* ---- An address of your own app: the key stays on your server ----
     POST <url>/create and <url>/edit (and <url>/cut, with can: { cut: true }) with the request as JSON; the answer is { picture: a data: address }, { b64_json }, { url } or the
     picture itself, and { error, kind } with a status that is no success. { url, headers, can, name }. docs/AVATARS.md has the server. */

  function endpoint(o) {
    const base = trimmed(o.url || ''), ask = async (path, { signal, ...q }) => {
      const headers = Object.assign({ 'Content-Type': 'application/json' }, typeof o.headers === 'function' ? await o.headers() : o.headers);
      return toData(await send(o, base + path, { method: 'POST', headers, credentials: 'same-origin', body: JSON.stringify(q) }, signal), o, signal);
    };
    return { name: new URL(base || '.', doc.baseURI).hostname, can: { create: true, edit: true }, create: (q) => ask('/create', q), edit: (q) => ask('/edit', q), cut: (q) => ask('/cut', q) };
  }

  /* ---- A card where a person says which service draws ---- */

  const WORDS = {
    title: 'Image service', kind: 'Service', none: 'None', openai: 'OpenAI, or another with its interface', minimax: 'MiniMax', endpoint: 'An address of this app', workflow: 'A workflow server (ComfyUI)',
    base: 'Address', model: 'Model', key: 'Key', url: 'Address', create: 'Workflow that draws from words (JSON)', edit: 'Workflow that changes a picture (JSON)',
    kept: 'The key stays in this page and goes only to the service.', use: 'Use this service', ready: 'Ready', first: 'Give a key first.', firstFlow: 'Choose a workflow file first.'
  };
  const FIELDS = {
    endpoint: [['url', 'url', '/api/avatar']],
    openai: [['key', 'password'], ['base', 'url', 'https://api.openai.com/v1'], ['model', 'text', 'gpt-image-2.6-sunburst']],
    minimax: [['key', 'password'], ['base', 'url', 'https://api.minimax.io/v1'], ['model', 'text', 'MiniMax-H3-Image']],
    workflow: [['url', 'url', 'http://127.0.0.1:8188'], ['create', 'file'], ['edit', 'file']]
  };

  /* card(host, { kinds, value, words, onPainter(painter, settings) }): nothing is stored here; settings, with the key in them, are
     handed to the app, which keeps them or does not. */
  function card(host, options = {}) {
    const o = Object.assign({ kinds: ['openai', 'minimax', 'workflow'], value: {} }, options), W = Object.assign({}, WORDS, o.words), values = Object.assign({}, o.value);
    const box = node('div', { class: 'ui-painter__fields' }), said = node('p', { class: 'ui-painter__said', role: 'status' });
    const pick = node('select', { class: 'ui-select', 'aria-label': W.kind, on: { change: () => { values.kind = pick.value; draw(); } } }, o.kinds.map((k) => node('option', { value: k }, W[k] || k)));
    values.kind = o.kinds.includes(values.kind) ? values.kind : o.kinds[0]; pick.value = values.kind;
    function draw() {
      said.textContent = ''; box.replaceChildren(...FIELDS[values.kind].map(([k, type, usual]) => {
        const input = type === 'file' ? node('input', { type: 'file', class: 'ui-input', accept: '.json,application/json', on: { change: async () => { const f = input.files[0]; if (f) values[k] = await f.text(); } } })
          : node('input', { type: type === 'password' ? 'password' : 'text', class: 'ui-input', autocomplete: 'off', spellcheck: 'false', placeholder: usual || '', inputmode: type === 'url' ? 'url' : null, on: { input: () => { values[k] = input.value.trim(); } } });
        if (type !== 'file') input.value = values[k] || ''; return node('label', { class: 'ui-field' }, node('span', { class: 'ui-label' }, W[k]), input);
      }));
    }
    const kinds = () => FIELDS[values.kind].map(([k]) => k), settings = () => Object.fromEntries([['kind', values.kind]].concat(kinds().filter((k) => values[k]).map((k) => [k, values[k]])));
    function use() {
      const s = settings(); if (kinds().includes('key') && !s.key && !s.base) { said.textContent = W.first; return null; } if (s.kind === 'workflow' && !s.create && !s.edit) { said.textContent = W.firstFlow; return null; }
      let made; try { made = painter(Object.assign({}, o.more, s)); } catch (e) { said.textContent = e.message; return null; }
      said.textContent = W.ready; if (o.onPainter) o.onPainter(made, s); return made;
    }
    const el = node('form', { class: 'ui-painter', 'aria-label': W.title, on: { submit: (e) => { e.preventDefault(); use(); } } }, node('label', { class: 'ui-field' }, node('span', { class: 'ui-label' }, W.kind), pick), box, node('p', { class: 'ui-painter__hint' }, W.kept), node('div', { class: 'ui-painter__end' }, node('button', { type: 'submit', class: 'ui-btn ui-btn--sm ui-btn--primary' }, W.use), said));
    draw(); host.append(el); return { el, use, get settings() { return settings(); }, destroy() { el.remove(); } };
  }

  /* ---- A service by its kind ---- */

  const KINDS = { openai, minimax, workflow, endpoint };

  /* painter({ kind, … }): what every service looks like from here:
     { name, kind, can: { create, edit, cut, mask, seed, references }, parallel, price, plan, says, create(request), edit(request), cut(request) }.
     Each call is one request to the service, never sent again by itself: a picture may have been paid for although no answer came. */
  function painter(options = {}) {
    const make = KINDS[options.kind]; if (!make) throw new Error('painter: no such kind: ' + options.kind);
    const made = make(Object.assign({}, options)), can = Object.assign({ create: false, edit: false, mask: false, seed: false, references: false }, made.can, options.can);
    return Object.assign(made, { kind: options.kind, can, name: options.name || made.name, parallel: options.parallel || made.parallel || 3, price: options.price || 0, seconds: options.seconds || made.seconds || 0, plan: !!options.plan, says: options.says || made.says || 'instruction' });
  }

  UI.painter = Object.assign(painter, { kinds: KINDS, card, failure, explain, toData, words: WORDS });
  UI.part('painter', /*@version*/'3.0.0', true);
})(typeof window !== 'undefined' ? window : globalThis);
