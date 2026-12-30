  /* ---- What went wrong, as an error with a kind an app can act on ----
     key, money, plan, refused, busy, input, service or unreachable. `text` is the service's own sentence. */

  const SAID = {
    key: 'The key was not accepted', money: 'The account has no money left for this', plan: 'The plan is used up for now, or does not include this',
    refused: 'The service turned the picture or the text down', busy: 'Too many requests: wait a minute', input: 'The service did not understand the request',
    service: 'The service failed', unreachable: 'The service could not be reached from this page: the address is wrong, or it does not take calls from a browser'
  };
  /* By the service's own code first, then by the HTTP status. The numbers are MiniMax's, the words OpenAI's. */
  const CODES = {
    1004: 'key', 2049: 'key', 1008: 'money', 2053: 'money', 2056: 'plan', 2067: 'plan', 2068: 'plan', 1026: 'refused', 1027: 'refused', 1002: 'busy',
    invalid_api_key: 'key', insufficient_quota: 'money', billing_hard_limit_reached: 'money', moderation_blocked: 'refused', content_policy_violation: 'refused', rate_limit_exceeded: 'busy',
    400: 'input', 401: 'key', 402: 'money', 403: 'key', 404: 'service', 413: 'input', 422: 'refused', 429: 'busy'
  };

  function failure(kind, text) {
    const said = SAID[kind] || SAID.service;
    return Object.assign(new Error(said + (text ? ': ' + text : '')), { kind: SAID[kind] ? kind : 'service', text: text || '' });
  }

  /* What an answer that is no picture means. */
  function explain(status, body) {
    const error = (body && body.error) || (body && body.code ? body : null), base = body && body.base_resp;
    const text = String((error && error.message) || (typeof error === 'string' ? error : '') || (base && base.status_msg) || '').slice(0, 300);
    const inText = /\((\d{4})\)\s*$/.exec(text), code = (base && base.status_code) || (inText && inText[1]) || (error && error.code);
    return failure(CODES[code] || (body && body.kind) || CODES[status] || 'service', text || (status ? String(status) : ''));
  }

  /* One request, once. JSON comes back read; anything that is no success is thrown as a failure. */
  async function send(o, url, init, signal) {
    let answer;
    try { answer = await (o.fetch || global.fetch.bind(global))(url, Object.assign({ signal }, init)); }
    catch (e) { if (signal && signal.aborted) throw e; throw failure('unreachable'); }
    if (/^image\//.test(answer.headers.get('content-type') || '') && answer.ok) return answer.blob();
    const body = await answer.json().catch(() => null);
    if (!answer.ok || !body || (body.base_resp && body.base_resp.status_code)) throw explain(answer.status, body);
    return body;
  }
