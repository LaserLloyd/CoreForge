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
