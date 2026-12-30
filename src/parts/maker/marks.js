  /* ---- Marks ---- */

  const box = (v) => (Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === 'number' && n - n === 0) ? v : null);
  const word = (v) => (v === 'covered' || v === 'none' ? v : 'present');
  function fresh(name, templates = TEMPLATES) { const T = templates[name], none = T.none || []; return { template: name, confidence: 0, boxes: JSON.parse(JSON.stringify(T.boxes)), neck: T.boxes.head[1] + T.boxes.head[3], eyes: 'present', brows: none.indexOf('browL') >= 0 ? 'none' : 'present', mouth: 'present', open: false }; }
  /* read(answer): marks from whatever a vision model wrote. What it left out or got wrong keeps the template's place. */
  function read(answer, templates = TEMPLATES) {
    let a = answer; if (typeof a === 'string') { const s = a.replace(/<think>[\s\S]*?<\/think>/g, ''), i = s.indexOf('{'), j = s.lastIndexOf('}'); try { a = JSON.parse(s.slice(i, j + 1)); } catch (e) { a = null; } }
    if (!a || typeof a !== 'object') throw fault('notRead');
    const m = fresh(Object.prototype.hasOwnProperty.call(templates, a.template) ? a.template : Object.keys(templates)[0], templates), notes = [], part = (o) => (o && typeof o === 'object' ? o : {});
    const E = part(a.eyes), B = part(a.brows), M = part(a.mouth), given = { head: box(a.head), eyeL: box(E.left), eyeR: box(E.right), browL: box(B.left), browR: box(B.right), mouth: box(M.box) };
    const top = max(0, ...Object.values(given).filter(Boolean).map((b) => max(...b))), scale = top > 100 ? 1000 : top > 1.5 ? 100 : 1;
    m.confidence = clamp(num(a.confidence)); m.eyes = word(E.state); m.brows = B.state === undefined && !given.browL ? 'none' : word(B.state); m.mouth = word(M.state); m.open = M.open === true;
    Object.keys(given).forEach((k) => { if (given[k]) m.boxes[k] = tidy(given[k].map((n) => n / scale)); });
    if (m.boxes.eyeL[0] > m.boxes.eyeR[0]) [m.boxes.eyeL, m.boxes.eyeR, m.boxes.browL, m.boxes.browR] = [m.boxes.eyeR, m.boxes.eyeL, m.boxes.browR, m.boxes.browL];
    const H = m.boxes.head; m.neck = clamp(num(a.neck, 0) / scale || H[1] + H[3], H[1] + H[3] * .5, 1);
    ['eyeL', 'eyeR', 'mouth'].forEach((k) => { const b = m.boxes[k], x = b[0] + b[2] / 2, y = b[1] + b[3] / 2; if (x < H[0] || x > H[0] + H[2] || y < H[1] - .1 || y > H[1] + H[3] + .1) notes.push(k); });
    if (m.mouth === 'present' && m.eyes === 'present' && m.boxes.mouth[1] + m.boxes.mouth[3] / 2 < m.boxes.eyeL[1]) notes.push('mouth');
    if (m.confidence < .5) notes.push('confidence');
    return { marks: m, notes };
  }
  const tidy = (b) => { const w = clamp(b[2], .015, 1), h = clamp(b[3], .01, 1); return [clamp(b[0], 0, 1 - w), clamp(b[1], 0, 1 - h), w, h]; };
