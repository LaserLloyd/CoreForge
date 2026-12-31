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
