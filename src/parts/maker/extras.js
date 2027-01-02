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

  /* What a chest was made of: as long as this is the same it is not taken apart again. One from before its halves could meet in more than one way stays as it is until somebody changes it. */
  const shapesOf = (pair) => pair.map(({ at, size }) => ({ at, size })), chestSign = (x) => (x.meet ? JSON.stringify([shapesOf(x.pair), x.meet, x.wear, round(x.middle || 0), x.under ? x.under.url.length : 0]) : JSON.stringify(shapesOf(x.pair))), meets = (x) => (x.meet && x.meet !== 'auto' ? x.meet : x.meet ? met(x) || meetOf(x.pair) : 'line');
  /* How they were found to meet in the picture, as long as the dots are where they were then. */
  const met = (x) => (x.met && x.met.of === JSON.stringify(shapesOf(x.pair)) ? x.met.as : '');
  /* What is worn there, in words: what was typed, else the guess. */
  const wornOf = (x) => (x.worn === undefined ? wornAs(x.bare && x.bare.look) : String(x.worn)).trim();
  const renew = (x) => { if (!x.meet) { x.meet = 'auto'; x.wear = 'auto'; } };
  /* Where each half hangs from, in degrees round it: 0 is straight up, 90 the right side of the picture. What somebody set counts; else, for a chest made since this can be
     set, it follows the body: how far the line through both halves and the way up to the neck lean, and which half is the far one in a view from the side, the
     narrower or the one behind: that one is turned further. An older one hangs from straight above, as it did. */
  function anchorsOf(x, face) {
    const [a, b] = x.pair, deg = 180 / Math.PI, set = (q, v) => (q.anchor !== undefined ? q.anchor : x.hangs === 'auto' ? v : 0), up = (a.at[1] + b.at[1]) / 2 - face.neck[1];
    const line = Math.atan2(b.at[1] - a.at[1], b.at[0] - a.at[0]) * deg, neck = up > min(a.size[1], b.size[1]) * .5 ? Math.atan2(face.neck[0] - (a.at[0] + b.at[0]) / 2, up) * deg : line, less = 1 - min(a.size[0], b.size[0]) / max(a.size[0], b.size[0]), as = meets(x), near = as === 'left' ? a : as === 'right' ? b : less > .1 ? (a.size[0] > b.size[0] ? a : b) : null, side = near ? max(less, as === 'line' ? 0 : .25) * (near === a ? -60 : 60) : 0;
    return [a, b].map((q) => { const v = (line + neck) / 2 + side * (q === near ? .75 : 1.5); return set(q, abs(v) < 6 ? 0 : round(clamp(v, -60, 60))); });
  }
  /* The halves with that said in them, for what moves them: nothing is said of one that hangs from straight above. */
  const hungOf = (x, face) => { const turns = anchorsOf(x, face); return shapesOf(x.pair).map((q, m) => (turns[m] ? Object.assign(q, { anchor: turns[m] }) : q)); };
  const hungInto = (soft, hung) => soft.map((s) => { if (s.kind !== 'bust') return s; const { anchor, ...rest } = s; return s.pair ? Object.assign(rest, { pair: s.pair.map((q, m) => (hung[m].anchor ? Object.assign({}, q, { anchor: hung[m].anchor }) : q)) }) : s.half && hung[s.half - 1].anchor ? Object.assign(rest, { anchor: hung[s.half - 1].anchor }) : rest; });
  /* Where the outline is, seen from the middle that way; and how far round the oval that is. */
  const wayOf = (turn) => [Math.sin(turn * Math.PI / 180), -Math.cos(turn * Math.PI / 180)], edgeAt = ({ at, size }, turn) => { const [x, y] = wayOf(turn), r = 1 / hypot(x / size[0], y / size[1]); return [at[0] + x * r, at[1] + y * r]; }, roundOf = ({ size }, turn) => { const [x, y] = wayOf(turn); return Math.atan2(x / size[0], -y / size[1]); };
  /* Where they meet: a tap puts the next one before the other, or a line between them; a drag moves the line. */
  function meetHandle(x, n, [w, h]) {
    const [a, b] = x.pair, mid = (a.at[0] + b.at[0]) / 2, most = min(a.size[0], b.size[0]) * .5, line = meets(x) === 'line', at = [clamp(mid + (line ? x.middle || 0 : 0), 0, w), clamp(max(a.at[1] - a.size[1] * .5, b.at[1] - b.size[1] * .5), 0, h)];
    return { k: 'chestMeet', n, shape: 'meet', at, chest: true, tap: () => { renew(x); x.meet = { line: 'left', left: 'right', right: 'line' }[meets(x)]; }, drag: (to) => { if (meets(x) !== 'line') return; renew(x); x.meet = 'line'; x.middle = clamp(to[0] - mid, -most, most); } };
  }
  /* What sets a half of a chest lies on its outline: what it hangs from, which goes round it, its lowest edge, its outer side, and the middle to move it. An edge goes by itself
     and the one across from it stays; where the first one is in the way, it is the edge across that is offered. One that is beyond the picture is shown at its rim (`is`: where it really is). `named`: on which side its name stands at first, for one half. */
  function chestHandles(q, m, n, [w, h], dot, turn) {
    const { at: [x, y], size: [a, b] } = q, near = (v) => abs(((turn - v) % 360 + 540) % 360 - 180) < 32, way = (m ? 1 : -1) * (near(m ? 90 : -90) ? -1 : 1), low = near(180) ? -1 : 1, rim = 16 * dot, shown = ([u, v]) => [clamp(u, rim, w - rim), clamp(v, rim, h - rim)], one = (k, shape, is, named, drag, more) => Object.assign({ k, shape, n: n * 2 + m, is, at: shown(is), free: true, chest: true, named: m && named, drag }, more);
    const edge = (c, sign, to) => { const other = q.at[c] - sign * q.size[c], half = max(8, (to - other) * sign / 2), at = q.at.slice(), size = q.size.slice(); at[c] = other + sign * half; size[c] = half; q.at = at; q.size = size; };
    const hang = (v) => { q.anchor = round(((v + 180) % 360 + 360) % 360 - 180); };
    return [one('halfTop', 'hang', edgeAt(q, turn), 'up', (to) => { const u = to[0] - x, v = to[1] - y; if (hypot(u / a, v / b) < .12) return; const t = Math.atan2(u, -v) * 180 / Math.PI; hang(abs(t) < 3 ? 0 : t); }, { turn: (by) => hang(turn + by * 180 / Math.PI), keeps: true }), one('halfLow', 'low', [x, y + low * b], 'down', (to) => edge(1, low, to[1])), one('halfWide', 'wide', [x + way * a, y], 'down', (to) => edge(0, way, to[0])), one('half', 'move', [x, y], 'down', (to) => { q.at = [clamp(to[0], 0, w), clamp(to[1], 0, h)]; }, { main: true })];
  }
  /* The outline of each half, the edge it hangs from with a line from there through its middle, and the neckline as it was found, as long as it is the one of these halves. */
  function chestLines(x, turns) {
    const at = (q, t) => `${round((q.at[0] + Math.sin(t) * q.size[0]) * 10) / 10} ${round((q.at[1] - Math.cos(t) * q.size[1]) * 10) / 10}`, bow = (q, a, b) => `M${at(q, a)}A${q.size.map(round).join(' ')} 0 ${b - a > Math.PI ? 1 : 0} 1 ${at(q, b)}`, now = x.apart && x.sign === chestSign(x), front = { left: 0, right: 1 }[meets(x)], path = (l) => 'M' + l.map((v) => v.join(' ')).join('L'), neck = now ? x.apart.soft.flatMap((s) => s.lines || []) : [];
    return x.pair.flatMap((q, m) => [{ kind: front === undefined ? 'half' : m === front ? 'front' : 'behind', d: bow(q, roundOf(q, turns[m]) + .75, roundOf(q, turns[m]) + Math.PI * 2 - .75) }, { kind: 'hang', d: bow(q, roundOf(q, turns[m]) - .75, roundOf(q, turns[m]) + .75) }, { kind: 'axis', d: path([turns[m], turns[m] + 180].map((t) => edgeAt(q, t).map((v) => round(v * 10) / 10))) }]).concat(neck.map((l) => ({ kind: 'neck', d: path(l) })), now && front === undefined && x.apart.between ? [{ kind: 'between', d: path(x.apart.between) }] : []);
  }

  /* extras(o): the list of them with its buttons. o lends it the tool: { say, btn, tap(steps, done), changed(), face(), size(), during, find, under }. under: { can(), price(), paint(x), stop() }, a service that paints what lies under a chest. */
  function extras(o) {
    const { say, btn } = o; let list = []; const small = { class: 'ui-btn ui-btn--sm' };
    const file = node('input', { type: 'file', accept: 'image/png,image/webp,image/*', hidden: true }), rows = node('ul', { class: 'ui-maker__extras' });
    const add = (x) => { if (x.pair) x.first = JSON.stringify(x.pair); list.push(x); show(); o.changed(); if (o.added) o.added(x); };
    const piece = btn('addPiece', () => o.tap([['tapRoot', 'cancel'], ['tapTip', 'cancel']], ([at, tip]) => { if (at && tip && span(at, tip) > 3) add({ at, tip, wide: span(at, tip) * .4, how: 'sways' }); else o.changed(); }), small);
    /* A chest: two halves, the left one of the picture first. It is taken apart when the character is built (bust.js). */
    const chest = btn('addChest', () => o.tap([['tapChest1', 'cancel'], ['tapChest2', 'cancel']], (two) => { if (two[0] && two[1] && span(...two) > 8) { const far = span(...two); add({ pair: two.sort((a, b) => a[0] - b[0]).map((at) => ({ at, size: [far * .52, far * .56] })), how: 'chest', meet: 'auto', wear: 'auto', hangs: 'auto' }); } else o.changed(); }), small);
    const top = btn('addTop', () => file.click(), small), arms = o.find && btn('addArms', async () => {
      const got = await o.find(); if (!got) return; const mid = o.face().head.x;
      /* An arm across the body would take the body along. */
      got.filter((a) => abs(a.hand[0] - mid) > abs(a.elbow[0] - mid) * .8).forEach((a) => list.push({ at: a.elbow, tip: a.hand, wide: span(a.elbow, a.hand) * .5, how: a.hand[1] < a.elbow[1] ? 'waves' : 'sways' })); show(); o.changed(list.some((x) => x.tip) ? '' : say('noArms'));
    }, small);
    file.addEventListener('change', async () => {
      const f = file.files[0]; file.value = ''; if (!f) return; const got = await o.during(say('loading'), async () => pixelsOf(await image(await text(f)), 512)); if (!got) return;
      const h = o.face().head, alpha = clear(got) ? null : backOf(got); add({ at: [h.x, h.y - h.h * .42], wide: h.w * .45, ratio: got.w / got.h, url: packed(got, alpha), how: 'goes' });
    });
    /* How the halves meet, what is worn over them, and what lies under them: each as it was guessed until somebody says otherwise. */
    let seen = () => {}, clock = 0; const below = node('section', { class: 'ui-maker__group ui-maker__below', hidden: true });
    function chestRows(x) {
      const pick = (word, k, all, put) => { const box = node('select', { class: 'ui-select', on: { change: () => { renew(x); put(box.value); seen(); o.changed(); } } }, ...all.map((v) => node('option', { value: v }, say(k + v)))); return { box, row: node('label', { class: 'ui-maker__pick' }, node('span', {}, say(word)), box) }; };
      const meet = pick('chestMeets', 'meet_', ['line', 'left', 'right'], (v) => { x.meet = v; }), wear = pick('chestWears', 'wear_', Object.keys(WORN), (v) => { x.wear = v; }), cost = node('span', { class: 'ui-maker__hint' }), paint = btn('under', () => o.under.paint(x), small), free = btn('underFree', () => { delete x.under; seen(); o.changed(); }, small), lasts = node('progress', { class: 'ui-progress', max: '1' }), stop = btn('stop', () => o.under.stop(), small), under = node('div', { class: 'ui-maker__under' }, paint, free, stop, cost, lasts);
      /* While it is painted the way stands here, where the button was pressed: how long it has been, and the bar slows down as it nears its end, for nobody knows when that is. */
      const going = () => !!x.painting && !x.painting.signal.aborted, working = () => { const q = x.painting; stop.hidden = lasts.hidden = !going(); if (!going()) { if (q && seen === mine) { delete x.painting; seen(); } return; } const t = (performance.now() - q.since) / 1000; lasts.value = 1 - Math.exp(-t / (q.seconds || 30) * 1.4); cost.textContent = say('underWorks', { seconds: round(t) }); if (below.isConnected && seen === mine) { clearTimeout(clock); clock = global.setTimeout(working, 1000); } };
      /* What is worn there, as it is called: for who paints what lies under it. Guessed from its colours until somebody types. */
      const named = node('input', { class: 'ui-input', type: 'text', placeholder: say('wornHint'), on: { input: () => { x.worn = named.value; }, change: () => o.changed() } }), called = node('label', { class: 'ui-maker__pick' }, node('span', {}, say('chestWorn')), named);
      const mine = seen = () => { meet.box.value = meets(x); const worn = !!x.apart && x.apart.soft.some((s) => s.kind === 'cloth' || s.cloth); wear.row.hidden = !worn; wear.box.value = x.wear && x.wear !== 'auto' ? x.wear : x.as || 'follows'; const can = o.under && o.under.can(); under.hidden = !x.apart || !(can || x.under); called.hidden = !x.apart || !can; below.hidden = under.hidden && called.hidden; if (doc.activeElement !== named) named.value = wornOf(x); paint.hidden = !can || going(); free.hidden = !x.under || going(); cost.textContent = can ? o.under.price() : ''; working(); }; seen();
      below.replaceChildren(node('strong', {}, say('belowIt')), called, under); return node('div', { class: 'ui-maker__chest' }, meet.row, wear.row);
    }
    function show() {
      seen = () => {}; below.hidden = true; below.replaceChildren();
      rows.replaceChildren(...list.map((x, n) => {
        const how = node('select', { class: 'ui-select', 'aria-label': say('how'), on: { change: () => { x.how = how.value; if (x.pair) show(); o.changed(); } } }, ...(x.pair ? ['chest', 'stays'] : x.loose ? ['sways', 'stays'] : x.url ? ON_TOP_WAYS : PIECE_WAYS).map((k) => node('option', { value: k }, say(k)))); how.value = x.how;
        const drop = node('button', { type: 'button', class: 'ui-btn ui-btn--icon ui-btn--ghost', 'aria-label': say('remove'), title: say('remove'), on: { click: () => { list = list.filter((q) => q !== x); show(); o.changed(); (rows.querySelector('button') || piece).focus(); } } }, UI.icon('trash'));
        const much = x.pair && x.how === 'chest' && node('select', { class: 'ui-select', 'aria-label': say('howMuch'), on: { change: () => { x.lively = much.value; o.changed(); } } }, ...UI.stage.strengths.map((k) => node('option', { value: k }, say('much_' + k)))); if (much) much.value = x.lively || 'natural';
        return node('li', {}, node('span', { class: 'ui-maker__nr' }, String(n + 1)), how, much || '', drop, x.pair && x.how === 'chest' ? chestRows(x) : '');
      }));
      piece.disabled = list.filter((x) => !x.url && !x.pair).length > 11; chest.hidden = list.some((x) => x.pair); if (arms) (arms.hidden = list.some((x) => x.how === 'waves'));
    }
    return {
      el: node('div', { class: 'ui-maker__more' }, node('strong', {}, say('more')), rows, node('div', { class: 'ui-maker__row' }, piece, chest, top, arms, file)),
      /* What lies under a chest is painted, so it stands where the picture is refined. */ below,
      clear() { list = []; show(); },
      get list() { return list; }, set list(v) { list = v; show(); },
      /* The halves as they hang, for what moves them. */
      hung: (x) => hungOf(x, o.face()),
      get chest() { return list.find((x) => x.pair && x.how === 'chest') || null; },
      bones: () => list.filter((x) => !x.url && !x.loose && !x.pair).map(({ at, tip, wide, how, more }) => Object.assign({ at, tip, wide, how }, more)),
      /* As it goes into the file: without what the rig has in other places. */
      noted: () => list.map(({ at, tip, wide, ratio, how, pair, first, lively, meet, wear, hangs, middle, as, under, worn, bare }) => JSON.parse(JSON.stringify({ at, tip, wide, ratio, how, pair, first, lively, meet, wear, hangs, middle, as, under, worn: worn === undefined ? wornOf({ bare }) || undefined : worn }))),
      /* The chest was taken apart anew, or what can be asked for has changed. */
      told: () => seen(),
      /* The pictures on top, as parts and images of the rig. */
      put(rig, face, p) { list.forEach((x, n) => { if (x.loose) { rig.images['loose-' + n] = x.sheet; rig.parts.push(...besideIt(x, n)); } if (x.pair && x.how === 'chest' && x.apart) chestInto(rig, Object.assign({}, x.apart, { soft: hungInto(x.apart.soft, hungOf(x, face)).map((s) => (s.kind === 'bust' && x.lively ? Object.assign({}, s, { lively: x.lively }) : s)) })); if (!x.url) return; rig.images['top-' + n] = x.url; rig.parts.push(...onTop(x, n, face, p)); }); return rig; },
      /* size: of the picture; dot: how many of its dots one of the screen is. */
      handles: (size, dot) => list.flatMap((x, n) => (x.pair ? x.pair.flatMap((q, m) => chestHandles(q, m, n, size, dot, anchorsOf(x, o.face())[m])).concat(x.how === 'chest' ? meetHandle(x, n, size) : []) : x.url ? [{ k: 'extra', n, at: x.at, main: true, nr: n + 1, drag: (to) => { x.at = to; } }, { k: 'extraSize', n, at: [x.at[0] + x.wide, x.at[1]], drag: (to) => { x.wide = max(4, to[0] - x.at[0]); } }]
        : [{ k: 'root', n, at: x.at, main: true, nr: n + 1, drag: (to) => { const d = [to[0] - x.at[0], to[1] - x.at[1]]; x.at = to; x.tip = [x.tip[0] + d[0], x.tip[1] + d[1]]; } }, { k: 'tip', n, at: x.tip, drag: (to) => { if (span(x.at, to) > 4) { x.wide *= span(x.at, to) / span(x.at, x.tip); x.tip = to; } } }])),
      lines: () => list.flatMap((x) => (x.pair ? chestLines(x, anchorsOf(x, o.face())) : x.url ? [] : [`M${x.at.map(round).join(' ')}L${x.tip.map(round).join(' ')}`]))
    };
  }
