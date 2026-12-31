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
