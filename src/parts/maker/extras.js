  /* ---- What else moves: a piece of the picture (an ear, a tail, hair, a hand), or a picture laid on it (a hat, glasses, a prop) ---- */

  const PIECE_WAYS = ['sways', 'twitches', 'bounces', 'wags', 'feels', 'waves', 'hangs', 'perks', 'stays'], ON_TOP_WAYS = ['goes', 'sways', 'bounces', 'stays'];

  /* A picture on top is two parts of the rig: one that goes where the head goes, and the picture itself, which hangs on it. */
  function onTop(x, n, face, p) {
    const h = face.head, off = hypot((x.at[0] - h.x) / (h.w / 2), (x.at[1] - h.y) / (h.h / 2)), near = max(0, 1 - min(1, off * off * .72)), share = .55 * clamp((2.3 - off) / 1.5) + near, w = x.wide * 2, high = w / x.ratio, free = x.how === 'stays';
    return [
      { id: 'on-' + n, tags: ['extra'], pivot: face.neck, z: 20 + n, arts: {}, moves: free ? {} : { 'head.turn': { x: h.w * .085 * share }, 'head.nod': { y: h.h * .06 * share }, 'head.tilt': { rotate: 5.7 }, 'body.lean': { x: h.w * .05 * (1 - x.at[1] / p.h) } } },
      Object.assign({ id: 'top-' + n, tags: ['extra'], parent: 'on-' + n, pivot: [x.at[0], x.at[1] - high / 2], z: 20 + n, moves: x.how === 'bounces' ? { voice: { y: -h.h * .05, scaleY: .06 } } : {}, art: { image: 'top-' + n, at: [x.at[0] - w / 2, x.at[1] - high / 2, w, high] } }, x.how === 'sways' ? { lag: { hz: 2, damp: .22, turn: 1.4, shift: .9, most: 16 } } : {})
    ];
  }

  /* What hung loose beside the character is two parts as well, behind it: one that turns with each breath and with the body where the thing is held, and the picture, which hangs on that one and comes to rest late. */
  function besideIt(x, n) {
    const free = x.how === 'stays', pivot = x.at.map(round);
    return [
      { id: 'by-' + n, tags: ['extra'], parent: 'face', pivot, z: -1 - n, arts: {}, moves: free ? {} : { breath: { rotate: 1.8 }, 'body.lean': { rotate: 2.5 }, 'head.turn': { rotate: 1.2 }, 'head.tilt': { rotate: 1.5 }, voice: { rotate: .8 } } },
      Object.assign({ id: 'loose-' + n, tags: ['extra'], parent: 'by-' + n, pivot, z: -1 - n, moves: {}, art: { image: 'loose-' + n, at: x.lies } }, free ? {} : { lag: { hz: .9, damp: .3, turn: 1.2, shift: .4, most: 7 } })
    ];
  }

  /* A chest that was taken apart, as parts of the file: each lies on the face's picture, goes along with it, and is carried by the soft part it is named after. */
  function chestInto(rig, { parts, soft, mask }) {
    const face = rig.parts[0]; face.art.face.soft = (face.art.face.soft || []).concat(soft); if (mask) rig.images['top-mask'] = mask;
    parts.forEach(({ name, at, url }, n) => { rig.images[name] = url; rig.parts.push({ id: name, tags: ['body'], pivot: face.pivot, z: .1 * (n + 1), moves: {}, art: { image: name, at, with: face.id, of: name } }); });
  }

  /* extras(o): the list of them with its buttons. o lends it the tool: { say, btn, tap(steps, done), changed(), face(), size(), during, find }. */
  function extras(o) {
    const { say, btn } = o; let list = []; const small = { class: 'ui-btn ui-btn--sm' };
    const file = node('input', { type: 'file', accept: 'image/png,image/webp,image/*', hidden: true }), rows = node('ul', { class: 'ui-maker__extras' });
    const add = (x) => { list.push(x); show(); o.changed(); };
    const piece = btn('addPiece', () => o.tap([['tapRoot', 'cancel'], ['tapTip', 'cancel']], ([at, tip]) => { if (at && tip && span(at, tip) > 3) add({ at, tip, wide: span(at, tip) * .4, how: 'sways' }); else o.changed(); }), small);
    /* A chest: two halves, the left one of the picture first. It is taken apart when the character is built (bust.js). */
    const chest = btn('addChest', () => o.tap([['tapChest1', 'cancel'], ['tapChest2', 'cancel']], (two) => { if (two[0] && two[1] && span(...two) > 8) { const far = span(...two); add({ pair: two.sort((a, b) => a[0] - b[0]).map((at) => ({ at, size: [far * .52, far * .56] })), how: 'chest' }); } else o.changed(); }), small);
    const top = btn('addTop', () => file.click(), small), arms = o.find && btn('addArms', async () => {
      const got = await o.find(); if (!got) return; const mid = o.face().head.x;
      /* An arm across the body would take the body along. */
      got.filter((a) => abs(a.hand[0] - mid) > abs(a.elbow[0] - mid) * .8).forEach((a) => list.push({ at: a.elbow, tip: a.hand, wide: span(a.elbow, a.hand) * .5, how: a.hand[1] < a.elbow[1] ? 'waves' : 'sways' })); show(); o.changed(list.some((x) => x.tip) ? '' : say('noArms'));
    }, small);
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = ''; if (!f) return; const got = await o.during(say('loading'), async () => pixelsOf(await image(await text(f)), 512)); if (!got) return;
      const h = o.face().head, alpha = clear(got) ? null : backOf(got); add({ at: [h.x, h.y - h.h * .42], wide: h.w * .45, ratio: got.w / got.h, url: packed(got, alpha), how: 'goes' });
    });
    function show() {
      rows.replaceChildren(...list.map((x, n) => {
        const how = node('select', { class: 'ui-select', 'aria-label': say('how'), on: { change: () => { x.how = how.value; o.changed(); } } }, ...(x.pair ? ['chest', 'stays'] : x.loose ? ['sways', 'stays'] : x.url ? ON_TOP_WAYS : PIECE_WAYS).map((k) => node('option', { value: k }, say(k)))); how.value = x.how;
        const drop = node('button', { type: 'button', class: 'ui-btn ui-btn--icon ui-btn--ghost', 'aria-label': say('remove'), title: say('remove'), on: { click: () => { list = list.filter((q) => q !== x); show(); o.changed(); (rows.querySelector('button') || piece).focus(); } } }, UI.icon('trash'));
        return node('li', {}, node('span', { class: 'ui-maker__nr' }, String(n + 1)), how, drop);
      }));
      piece.disabled = list.filter((x) => !x.url && !x.pair).length > 11; chest.hidden = list.some((x) => x.pair); if (arms) (arms.hidden = list.some((x) => x.how === 'waves'));
    }
    return {
      el: node('div', { class: 'ui-maker__more' }, node('strong', {}, say('more')), rows, node('div', { class: 'ui-maker__row' }, piece, chest, top, arms, file)),
      clear() { list = []; show(); },
      get list() { return list; }, set list(v) { list = v; show(); },
      get chest() { return list.find((x) => x.pair && x.how === 'chest') || null; },
      bones: () => list.filter((x) => !x.url && !x.loose && !x.pair).map(({ at, tip, wide, how }) => ({ at, tip, wide, how })),
      /* The pictures on top, as parts and images of the rig. */
      put(rig, face, p) { list.forEach((x, n) => { if (x.loose) { rig.images['loose-' + n] = x.sheet; rig.parts.push(...besideIt(x, n)); } if (x.pair && x.how === 'chest' && x.apart) chestInto(rig, x.apart); if (!x.url) return; rig.images['top-' + n] = x.url; rig.parts.push(...onTop(x, n, face, p)); }); return rig; },
      handles: () => list.flatMap((x, n) => (x.pair ? x.pair.flatMap((q, m) => [{ k: 'half', n: n * 2 + m, at: q.at, main: true, nr: n + 1, drag: (to) => { q.at = to; } }, { k: 'halfSize', n: n * 2 + m, at: [q.at[0] + (m ? .7 : -.7) * q.size[0], q.at[1] + .7 * q.size[1]], drag: (to) => { q.size = [max(8, abs(to[0] - q.at[0]) / .7), max(8, abs(to[1] - q.at[1]) / .7)]; } }]) : x.url ? [{ k: 'extra', n, at: x.at, main: true, nr: n + 1, drag: (to) => { x.at = to; } }, { k: 'extraSize', n, at: [x.at[0] + x.wide, x.at[1]], drag: (to) => { x.wide = max(4, to[0] - x.at[0]); } }]
        : [{ k: 'root', n, at: x.at, main: true, nr: n + 1, drag: (to) => { const d = [to[0] - x.at[0], to[1] - x.at[1]]; x.at = to; x.tip = [x.tip[0] + d[0], x.tip[1] + d[1]]; } }, { k: 'tip', n, at: x.tip, drag: (to) => { if (span(x.at, to) > 4) { x.wide *= span(x.at, to) / span(x.at, x.tip); x.tip = to; } } }])),
      lines: () => list.filter((x) => !x.url && !x.pair).map((x) => [x.at, x.tip])
    };
  }
