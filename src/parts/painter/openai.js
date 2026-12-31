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
