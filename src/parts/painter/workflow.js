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
