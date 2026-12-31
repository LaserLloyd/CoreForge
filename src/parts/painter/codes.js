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
