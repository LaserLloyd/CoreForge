/* A picture service that costs nothing, for the tests and for trying the maker by hand: it draws a variant by bending the picture it was
   sent, and gives it back the way a real "same picture, one change" comes back: a little moved, a little larger, in slightly other
   light, with something small changed elsewhere. `failing` names variants that come back wrong: { open: 'still' | 'other' | 'error' }. */
window.standIn = function (w, { finder, first, other, failing = {}, can, delay = 0, drift = {} }) {
  const UI = w.UIComponents, d = w.document, M = UI.maker.sums, D = Object.assign({ x: .02, y: -.013, scale: 1.015, turn: .006, light: [1.05, 1, .95], more: [4, 2, -3] }, drift), asked = [];
  const image = (src) => new Promise((ok, no) => { const i = new w.Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const POSE = { open: ['open'], wide: ['wide'], round: ['round'], teeth: ['teeth'], small: ['small'], ajar: ['small'], soft: ['round'], half: ['closed', { lids: .5 }], smile: ['smile'], frown: ['frown'], shut: ['closed', { lids: 1 }], happy: ['smile', { 'brows.lift': .6, lids: .25 }], sad: ['frown', { 'brows.tilt': -1, lids: .3 }], surprised: ['round', { 'brows.lift': 1 }], angry: ['frown', { 'brows.tilt': 1 }], left: ['closed', { 'head.turn': -1 }], right: ['closed', { 'head.turn': 1 }] };
  const which = (prompt) => Object.keys(M.PIECES).find((k) => Object.values(M.PIECES[k].ask).some((t) => prompt.includes(t)) || M.PIECES[k].short.some((t) => prompt.includes(t)));
  /* The picture n dots wide, drifted. */
  function drifted(from, n) {
    const c = d.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = 'white'; g.fillRect(0, 0, n, n); g.translate(n / 2 + D.x * n, n / 2 + D.y * n); g.rotate(D.turn); g.scale(D.scale, D.scale); g.drawImage(from, -n / 2, -n / 2, n, n); g.resetTransform();
    const m = g.getImageData(0, 0, n, n); for (let i = 0; i < m.data.length; i += 4) for (let k = 0; k < 3; k++) m.data[i + k] = m.data[i + k] * D.light[k] + D.more[k]; g.putImageData(m, 0, 0); g.fillStyle = 'rgba(90,60,40,.8)'; g.beginPath(); g.arc(n * .12, n * .9, n * .03, 0, 7); g.fill(); return c.toDataURL('image/png');
  }
  async function draw(src, k) {
    const i = await image(src), n = 1024; if (failing[k] === 'error') throw Object.assign(new Error('Too many requests: wait a minute'), { kind: 'busy' }); if (failing[k] === 'money') throw Object.assign(new Error('The account has no money left for this'), { kind: 'money' });
    if (failing[k] === 'still') return drifted(i, n); if (failing[k] === 'other') return drifted(await image(other), n);
<<<<<<< HEAD
    const p = M.pixelsOf(i, n), found = await finder.face(i), animal = found ? null : await finder.pet(i), raw = M.bentRig(src, p, found ? M.faceOf(found, p) : M.faceFrom(p, animal), { shows: 1 }), rig = (raw.parts[0].art.face.speaks = 'bent', UI.stage.check(raw)).rig, doll = UI.stage.sums.puppet(rig, { picture: i }), c = d.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); doll.reset(); doll.draw(g, n, { ch: POSE[k][1] || {}, art: {}, hide: {}, order: {}, mask: {}, mouth: POSE[k][0] }, 0, true); return drifted(c, n);
=======
    const p = M.pixelsOf(i, n), found = await finder.face(i), animal = found ? null : await finder.pet(i), raw = M.bentRig(src, p, found ? M.faceOf(found, p) : M.faceFrom(p, animal), { shows: 1 }), rig = (raw.parts[0].art.face.speaks = 'bent', UI.stage.check(raw).rig), doll = UI.stage.sums.puppet(rig, { picture: i }), c = d.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); doll.reset(); doll.draw(g, n, { ch: POSE[k][1] || {}, art: {}, hide: {}, order: {}, mask: {}, mouth: POSE[k][0] }, 0, true); return drifted(c, n);
>>>>>>> ch-morph
  }
  const later = (signal) => new Promise((ok, no) => { const t = setTimeout(ok, delay); if (signal) signal.addEventListener('abort', () => { clearTimeout(t); no(new w.DOMException('stopped', 'AbortError')); }); });
  return { name: 'Stand-in', can: Object.assign({ create: true, edit: true }, can), parallel: 3, price: .043, asked,
    async create(q) { asked.push(Object.assign({ call: 'create' }, q)); await later(q.signal); const k = which(q.prompt); return k ? draw(first, k) : first; },
    async edit(q) { const k = which(q.prompt); asked.push(Object.assign({ call: 'edit', k }, q)); await later(q.signal); return draw(q.image, k); } };
};
