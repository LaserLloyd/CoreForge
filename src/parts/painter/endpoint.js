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
