/* Checks of the takes: further pictures of the same head, which a bent picture fades into. Flat colours stand for the takes, so that
   one dot tells which picture is seen, and how much of it. tests/runtime.html runs them after tests/parts-maker.js, with the same env. */
window.partsTakes = async function (env) {
  'use strict';
  const { check, load } = env, N = 240, SKIN = '#f0c09c', BACK = '#78aad2', RED = '#96323c', GREEN = '#20c040', BLUE = '#2040e0', GOLD = '#e0c020', PINK = '#ff40c0';
  const w = await load('<div id="host"></div>', { parts: ['stage'], css: ['stage'] }), d = w.document, S = w.UIComponents.stage, sums = S.sums;

  /* ---- Sounds that flow into each other ---- */
  const heard = [[0, 'aa'], [120, 'PP'], [200, 'E'], [260, 'nn'], [320, 'I'], [380, 'DD'], [440, 'aa'], [560, 'sil'], [1100, 'O'], [1260, 'sil']], said = sums.score(sums.plan({ visemes: heard }));
  check('takes: few movements: weak sounds between strong ones are left out', [said.moves.map((m) => m.sound), said.moves.every((m, i) => !i || m.at - said.moves[i - 1].at >= 119)], [['aa', 'E', 'aa', 'O'], true]);
  check('takes: lips meet for p for 60 to 90 ms, and only then', [said.shuts.length, said.shuts[0].to - said.shuts[0].from >= 60 && said.shuts[0].to - said.shuts[0].from <= 90, sums.shutAt(said, (said.shuts[0].from + said.shuts[0].to) / 2)[0], sums.shutAt(said, 400)[0]], [1, true, 1, 0]);
  check('takes: a mouth is on its way before the sound', [sums.aimAt(said, 1040) && sums.aimAt(said, 1040).sound, sums.aimAt(said, 800)], ['O', null]);
  const strong = sums.score(sums.plan({ words: [{ text: 'the', start: 0, end: 150 }, { text: 'parcel', start: 150, end: 650 }] })); check('takes: a word that counts opens wider and is underlined', [strong.moves[strong.moves.length - 1].size > .6, strong.accents.length, strong.phrases.length], [true, 1, 1]);
  const jaw = sums.mouthOf(); let widest = 0, most1 = 0; for (let i = 0; i < 30; i++) { const now = jaw.step(1 / 60, { sound: 'aa', size: 1 }).jaw; most1 = Math.max(most1, now - widest); widest = now; } check('takes: the jaw is heavy: no step of a sixtieth is a jump', [widest > .9, most1 < widest * .2], [true, true]);
  check('takes: f and s are not the same mouth', sums.plan({ words: [{ text: 'fs', start: 0, end: 200 }] }).map((k) => k[2]), ['FF', 'SS', 'sil']);
  const pull = sums.pulls([[[0, 0], [10, 0]], [[50, 0], [60, 5]]], .5, 40), moved = (i, j) => pull.at.reduce((sum, p, n) => sum + pull.go[n][j] * Math.exp(-((p[0] - pull.at[i][0]) ** 2 + (p[1] - pull.at[i][1]) ** 2) / 1600), 0);
  check('takes: every mark is brought to its place on both pictures', [Math.abs(moved(0, 0) + 5) < .3, Math.abs(moved(1, 2) - 5) < .3, Math.abs(moved(1, 3) - 2.5) < .3], [true, true, true]);

  /* ---- A flat face, and takes in one colour each ---- */
  const draw = (fn, W = N, H = N) => { const c = d.createElement('canvas'); c.width = W; c.height = H; fn(c.getContext('2d')); return c.toDataURL(); }, plain = (colour) => draw((g) => { g.fillStyle = colour; g.fillRect(0, 0, 64, 64); }, 64, 64);
  const oval = (g, x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
  const picture = draw((g) => { g.fillStyle = BACK; g.fillRect(0, 0, N, N); oval(g, 120, 120, 70, 90, SKIN); [90, 150].forEach((x) => oval(g, x, 100, 14, 9, '#222222')); g.fillStyle = RED; g.fillRect(95, 158, 50, 3); });
  const eyes = [90, 150].map((x) => ({ from: [x - 14, 100], to: [x + 14, 100], up: [x, 91], down: [x, 109], iris: [x, 100], brow: [x, 78] })), lips = (o = 0) => ({ from: [95, 160], to: [145, 160], top: [120, 160 - o * .3], bottom: [120, 160 + o], chin: [120, 200 + o] });
  const T = (image, box, more) => Object.assign({ image, at: box }, more), shut = eyes.map((e) => Object.assign({}, e, { up: [e.up[0], 104], down: [e.up[0], 105] }));
  const takes = {
    mouth: { open: T('green', [80, 130, 80, 80], { mouth: lips(24) }), round: T('nothing', [0, 0, 9, 9], { mouth: lips(9) }) }, eyes: { shut: T('blue', [60, 80, 120, 40], { eyes: shut }) },
    looks: { happy: T('gold', [40, 60, 160, 140], { eyes, mouth: lips() }) }, turns: { left: T('pink', [30, 20, 180, 200], { amount: .2, nose: [92, 130], head: { x: 110, y: 120, w: 130, h: 180 }, eyes: eyes.map((e) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, [v[0] - 20, v[1]]]))), mouth: lips() }) }
  };
  const raw = (more) => ({ format: 'forge-rig', version: 1, size: [N, N], focus: { x: 120, y: 120, w: N, face: 0 }, images: { picture, green: plain(GREEN), blue: plain(BLUE), gold: plain(GOLD), pink: plain(PINK) }, parts: [{ id: 'face', art: { image: 'picture', at: [0, 0, N, N], face: { head: { x: 120, y: 120, w: 140, h: 180, turn: 0 }, neck: [120, 215], eyes, mouth: lips(), takes: more } } }] });
  const { rig, notes } = S.check(raw(takes)), got = rig.parts[0].arts.rest.face.takes, pictures = {};
  check('takes: the format is read; one without its picture is left out and said', [Object.keys(got).map((k) => Object.keys(got[k]).join()), notes.length, /mouth\.round/.test(notes[0])], [['open', 'shut', 'happy', 'left'], 1, true]);
  check('takes: nonsense leaves the picture as it was', [S.check(raw({ mouth: 7, eyes: { shut: T('blue', [0, 0, 9, 9], { eyes: [] }) }, looks: { odd: takes.looks.happy }, turns: { left: { image: 'pink', at: [0, 0, -5, NaN] } } })).notes.length, S.check(raw(undefined)).notes], [3, []]);
  for (const k of Object.keys(rig.images)) { const i = new w.Image(); i.src = rig.images[k]; await i.decode(); pictures[k] = i; }

  const sheet = d.createElement('canvas'); sheet.width = sheet.height = N; const g = sheet.getContext('2d', { willReadFrequently: true }), dot = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data).slice(0, 3), rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), like = (x, y, c, by = 34) => dot(x, y).every((v, i) => Math.abs(v - rgb(c)[i]) <= by);
  const doll = sums.puppet(rig, pictures), moment = (ch, more = {}) => Object.assign({ ch, art: {}, hide: {}, order: {}, mask: {}, mouth: 'closed' }, more), pose = (ch, more, dt = 0) => { if (!dt) doll.reset(); return doll.draw(g, N, moment(ch, more), dt, true); }, all4 = () => Array.from(g.getImageData(0, 0, N, N).data), apart = (a, b) => a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length;
  pose({}); const rest = all4(); check('takes: at rest it is the picture itself', [like(120, 145, SKIN), like(90, 100, '#222222'), like(120, 60, SKIN)], [true, true, true]);
  pose({ voice: .6 }, { lips: { aa: 1 } }); check('takes: a whole ah is the picture of an open mouth', [like(120, 168, GREEN), like(90, 100, '#222222')], [true, true]);
  const greens = [0, .1, .2, .3, .4, .5, .6, .8, 1].map((k) => { pose({ voice: .6 }, { lips: { aa: k, closed: 1 - k } }); return dot(105, 148)[0]; }); check('takes: ... and it comes and goes without a step back', [greens[0] > 200, greens[8] < 90, greens.every((v, i) => !i || v <= greens[i - 1] + 3)], [true, true, true]);
pose({ voice: .6 }, { lips: { I: 1 } }); check('takes: a sound without a picture uses the nearest there is', like(120, 164, GREEN), true);
  pose({ lids: 1 }); check('takes: shut eyes are the picture of them', [like(90, 97, BLUE), like(150, 97, BLUE), like(120, 160, RED, 60)], [true, true, true]);
  pose({ lids: .5 }); check('takes: half shut, the lid is half way down', [like(90, 93, BLUE), like(90, 106, '#222222')], [true, true]);
  pose({ wink: 1 }); check('takes: a wink shuts one', [like(90, 100, '#222222'), like(150, 97, BLUE)], [true, true]);
  pose({}, { look: { name: 'happy', much: 1 } }); check('takes: a mood is its picture', like(120, 120, GOLD), true);
  pose({ lids: 1, voice: .6 }, { look: { name: 'happy', much: 1 }, lips: { aa: 1 } }); check('takes: a mood, an open mouth and a blink at once', [like(120, 120, GOLD), like(120, 168, GREEN), like(90, 97, BLUE)], [true, true, true]);
  pose({}, { look: { name: 'sad', much: 1 } }); check('takes: a mood without a picture stays with the picture there is', like(120, 120, SKIN), true);
  pose({ 'head.turn': -1 }); check('takes: turned to the left it is the picture of that', like(110, 120, PINK), true);
  { /* The resting mouth stands open, the turned one is drawn shut: it stays as it is drawn. And the head passes through the middle, it is not there at once. */
    const ajar = raw(takes); Object.assign(ajar.parts[0].art.face.mouth, lips(24)); const own1 = sums.puppet(S.check(ajar).rig, pictures), turn1 = (dt) => own1.draw(g, N, moment({ 'head.turn': -1 }), dt, true); own1.reset(); own1.draw(g, N, moment({}), 0, true); turn1(0); const calm1 = [158, 164, 172].map((y) => like(120, y, PINK, 20));
    own1.reset(); own1.draw(g, N, moment({}), 0, true); let first = -1; for (let i = 0; i < 40 && first < 0; i++) { turn1(1 / 60); if (like(110, 120, PINK)) first = i; } check('takes: a turned head keeps the mouth it was drawn with, and takes its time to get there', [calm1, first > 5 && first < 24], [[true, true, true], true]);
  }
  pose({ 'head.turn': 1 }); check('takes: ... to the right, where there is none, it is bent', like(125, 125, SKIN), true);
  pose({ 'head.turn': -1 }, { look: { name: 'happy', much: 1 } }); check('takes: turned goes before the mood', like(110, 120, PINK), true);

  /* A large drawn mouth that closes stays one mouth: its lower half is not seen again under the lip. */
  {
    const large = draw((c) => { c.fillStyle = SKIN; c.fillRect(0, 0, 160, 180); oval(c, 80, 78, 48, 62, GREEN); }, 160, 180), at = [80, 130, 80, 90], turn = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => Math.cos(Math.PI * n / 7)), edge = (way) => turn.map((v) => [120 - 24 * v, 169 + way * (31 * Math.sqrt(Math.max(0, 1 - v * v)) + 1)]), m = { from: [96, 169], to: [144, 169], top: [120, 138], bottom: [120, 200], chin: [120, 208], above: edge(-1), below: edge(1) };
    const file5 = raw({ mouth: { open: T('large', at, { mouth: m }) } }); file5.images.large = large; const rig5 = S.check(file5).rig, i5 = new w.Image(); i5.src = large; await i5.decode(); const wide = sums.puppet(rig5, Object.assign({}, pictures, { large: i5 }));
    const runs = (x) => { let n = 0, was = false; for (let y = 125; y < 225; y++) { const now = like(x, y, GREEN, 60); if (now && !was) n++; was = now; } return n; }, many = [0, .15, .3, .5, .7, 1].map((jaw) => { wide.reset(); wide.draw(g, N, moment({ voice: .6 }, { talks: true, lips: { aa: 1 }, jaw, mouth: 'open' }), 0, true); return Math.max(runs(104), runs(112), runs(120), runs(130), runs(137)); });
    check('takes: a large drawn mouth that closes stays one mouth', [many.every((n) => n <= 1), many[5]], [true, 1]);
    /* The picture itself grins from cheek to cheek, in gold: of that nothing is seen while it speaks, and nothing half. */
    const broad = raw({ mouth: { open: T('large', at, { mouth: m }) } }), grinned = draw((c) => { c.drawImage(pictures.picture, 0, 0); oval(c, 120, 168, 42, 30, GOLD); }), f6 = broad.parts[0].art.face, wide6 = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => Math.cos(Math.PI * n / 7)), edge6 = (way) => wide6.map((v) => [120 - 42 * v, 168 + way * (30 * Math.sqrt(Math.max(0, 1 - v * v)) + 1)]);
    Object.assign(f6.mouth, { from: [78, 168], to: [162, 168], top: [120, 138], bottom: [120, 198], chin: [120, 208], room: [78, 138, 84, 60], above: edge6(-1), below: edge6(1) }); broad.images.large = large; broad.images.picture = grinned; const g6 = new w.Image(); g6.src = grinned; await g6.decode(); const pup = sums.puppet(S.check(broad).rig, Object.assign({}, pictures, { large: i5, picture: g6 }));
    const gold = () => { let n = 0; for (let y = 125; y < 225; y += 2) for (let x = 70; x < 170; x += 2) { const [r1, g1, b1] = dot(x, y); if (r1 > 190 && g1 > 150 && b1 < 90) n++; } return n; }, talk6 = (lips) => { for (let i = 0; i < 20; i++) pup.draw(g, N, moment({ voice: .6 }, { talks: true, lips, jaw: lips.aa ? .8 : 0, mouth: lips.aa ? 'open' : 'closed' }), 1 / 30, true); return gold(); };
    pup.reset(); pup.draw(g, N, moment({}), 0, true); const calm6 = gold(); check('takes: a grin from cheek to cheek is there at rest and gone while it speaks, shut lips too', [calm6 > 300, talk6({ aa: 1 }), talk6({ closed: 1 })], [true, 0, 0]);
  }

  /* All there, a face is what was drawn: the same as the take laid flat on the picture, all over. Of a mouth that is so for the lips. */
  const flat = d.createElement('canvas'); flat.width = flat.height = N; const h = flat.getContext('2d', { willReadFrequently: true }), off = (t) => { h.drawImage(pictures.picture, 0, 0); h.drawImage(pictures[t.image], ...t.at); return apart(all4(), Array.from(h.getImageData(0, 0, N, N).data)); };
  pose({ voice: .6 }, { mouth: 'open' }); const said1 = like(120, 168, GREEN, 3) && like(112, 160, GREEN, 3) && like(120, 205, SKIN) ? 0 : 9; pose({}, { look: { name: 'happy', much: 1 } }); const mood1 = off(takes.looks.happy); pose({ 'head.turn': -1 }); const turn1 = off(takes.turns.left);
  check('takes: all there, a take looks as it was drawn', [said1 < 2, mood1 < 2, turn1 < 2], [true, true, true]);

  /* While it talks, a mood has the eyes and the cheeks, and the words have the mouth and the chin. */
  pose({}, { look: { name: 'happy', much: 1 }, talks: true, lips: { closed: 1 }, jaw: 0 }); check('takes: a mood lends no mouth and no chin to words', [like(120, 110, GOLD), like(120, 190, GOLD), like(120, 175, SKIN)], [true, false, true]);
  const silent = raw({ eyes: takes.eyes }); silent.parts[0].art.face.speaks = 'still'; const mute = S.check(silent).rig, quiet = sums.puppet(mute, pictures), still = () => { quiet.reset(); quiet.draw(g, N, moment({ voice: 1 }, { talks: true, lips: { aa: 1 }, jaw: 1, mouth: 'open' }), 0, true); return apart(all4(), rest); };
  check('takes: a face whose file says so keeps its mouth shut', [quiet.lips, still() < .5], [false, true]);
  const file = raw({ eyes: takes.eyes }), asks = sums.puppet(S.check(file).rig, pictures); asks.draw(g, N, moment({ voice: 1 }, { mouth: 'open' }), 0, true); check('takes: ... and one that says nothing, as every character made before, speaks as it always did', [asks.lips, apart(all4(), rest) > .5], [true, true]);

  /* From the picture to a take and back, sixty times a second: the pictures change over in a few drawings, never in one, and it ends where it began. */
  for (const [what, ch, more] of [['mood', () => ({}), (on) => ({ look: { name: 'happy', much: on } })], ['turn', (on) => ({ 'head.turn': -on }), () => ({})]]) {
    pose(ch(0), more(0)); const start = all4(); let last = start, most = 0, sum = 0;
    for (let i = 1; i <= 120; i++) { if (i % 4 === 0) await env.tick(0); const k = i <= 24 ? i / 24 : i < 60 ? 1 : Math.max(0, 1 - (i - 60) / 24); doll.draw(g, N, moment(ch(k), more(k)), 1 / 60, true); const now = all4(), step = apart(now, last); most = Math.max(most, step); sum += step; last = now; }
    check('takes: there and back, and no single step is the whole change: ' + what, [most < sum * .35, apart(last, start) < .5], [true, true]);
  }

  /* ---- On the page: given back, and in a film's stand-in ---- */
  const s = S(d.getElementById('host'), { clock: 'manual', seed: 3, avatar: raw(takes) }); check('takes: a character with takes starts', await s.ready, true); s.mood('happy', 1); s.step(1500);
  const extra = s.standIn(); extra.draw(g, N, .1); check('takes: a stand-in has them too', dot(120, 120).some((v) => v > 0), true);
  check('takes: a character without them takes its place', await s.avatar(raw(undefined)), true); s.step(100); pose({ lids: 1 }); check('takes: ... and what was given back is there again when it is needed', like(90, 97, BLUE), true); s.destroy();
  pose({}); check('takes: at the end it is the same picture', apart(all4(), rest) < .5, true);
  if (env.done) env.done(w);
};
