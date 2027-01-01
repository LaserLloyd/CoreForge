/* Checks of the parts maker and finder, and of the bent picture the stage draws: the sums on a made-up drawing, the models on
   a real one, then the tool with a stand-in for the finder and the services. tests/runtime.html runs them after
   tests/parts-stage.js, with the same env. */
window.partsMaker = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  const N = 300, SKIN = [242, 192, 158], BACK = [120, 170, 210], RED = [150, 50, 60], DARK = [40, 30, 40];
  let w, d, UI, M;
  const open = async (body, before) => { if (w && env.done) env.done(w); w = await load(body, { parts: ['stage', 'maker', 'finder', 'faces'], css: ['stage', 'maker'], before }); d = w.document; UI = w.UIComponents; M = UI.maker.sums; };
  const oval = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
  const paint = (p, test, c) => { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (test(x + .5, y + .5)) { const i = (y * p.w + x) * 4; p.d.set([c[0], c[1], c[2], 255], i); } return p; };
  /* A face in flat colours: eyes at (110, 120) and (190, 120), a mouth line at y 200. */
  const drawing = () => { const p = { w: N, h: N, d: new Uint8ClampedArray(N * N * 4) }; paint(p, () => true, BACK); paint(p, oval(150, 150, 95, 115), SKIN); [110, 190].forEach((x) => { paint(p, oval(x, 120, 20, 16), DARK); paint(p, oval(x, 120, 17, 13), [255, 255, 255]); paint(p, oval(x, 120, 8, 9), DARK); }); return paint(p, (x, y) => x > 115 && x < 185 && Math.abs(y - 200) < 2, RED); };
  /* The same face with a grin from cheek to cheek, teeth and all. */
  const grinning = () => { const q = drawing(); paint(q, (x, y) => Math.abs(x - 150) < 55 && y > 178 && y < 226 - ((x - 150) / 55) ** 2 * 30, DARK); return paint(q, (x, y) => Math.abs(x - 150) < 46 && y > 182 && y < 194, [255, 255, 255]); };
  const url = (p) => { const c = d.createElement('canvas'); c.width = p.w; c.height = p.h; const g = c.getContext('2d'), m = g.createImageData(p.w, p.h); m.data.set(p.d); g.putImageData(m, 0, 0); return c.toDataURL(); };
  const TAPS = { eyes: [[112, 121], [188, 119]], mouth: [150, 201] }, near = (a, b, by) => a.every((v, i) => Math.abs(v - b[i]) <= by);

  /* ---- The sums ---- */
  await open('<div id="host"></div>');
  const p = drawing(), face = M.faceFrom(p, TAPS);
  check('maker: three taps find the size of the eyes', face.eyes.map((e) => [near(e.from, [e.iris[0] - 21, 120], 5), near(e.up, [e.iris[0], 104], 5)].join()), ['true,true', 'true,true']);
  check('maker: ... and both corners of the mouth', [near(face.mouth.from, [116, 200], 6), near(face.mouth.to, [184, 200], 6)], [true, true]);
  check('maker: one eye, or none, is enough', [M.faceFrom(p, { eyes: [[110, 120]], mouth: null }).mouth, M.faceFrom(p, { eyes: [], mouth: [150, 200] }).eyes.length], [null, 0]);
  {
    const q = grinning(), half = Object.assign({}, face, { mouth: Object.assign({}, face.mouth, { from: [124, 200], to: [176, 200], top: [150, 190], bottom: [150, 206] }) }), m = M.wholeMouth(q, half), r = M.withRooms(q, half).mouth.room, hole = M.regionOf('mouth', M.withRooms(q, half)), seen = M.maskOf(hole, N, .1), out = []; for (let y = 176; y < 230; y += 3) for (let x = 90; x < 210; x += 3) if (q.d[(y * N + x) * 4] < 60 && seen[y * N + x] < .9) out.push([x, y]);
    check('maker: a drawn grin is found from end to end, though only its middle was seen', [near(m.from, [95, 188], 9), near(m.to, [205, 188], 9), near([r.x, r.w], [150, 55], 4), out.length], [true, true, true, 0]);
    const rests = (q1, f1) => !!M.bentRig(url(q1), q1, f1, { drawn: true }).parts[0].art.face.mouth.room; check('maker: only a wide grin is kept with its outline', [rests(q, half), rests(p, face)], [true, false]);
    const fanged = drawing(); paint(fanged, (x, y) => Math.abs(x - 150) < 34 && y > 196 && y < 216 - ((x - 150) / 34) ** 2 * 14, [190, 90, 90]); [130, 170].forEach((c) => paint(fanged, (x, y) => Math.abs(x - c) < 3 && y > 197 && y < 205, [245, 235, 230]));
    check('maker: the teeth of a drawn mouth are read from it', [q, fanged, p].map((o) => M.biteOf(o, M.withRooms(o, face))), ['teeth', 'fangs', '']); const wants = (bite, words) => M.promptFor('open', { bite, drawn: true, words, masked: words === 'caption' }).includes('pointed fangs');
    check('maker: ... and named with every mouth that opens', [wants('fangs', 'instruction'), wants('fangs', 'caption'), wants('', 'instruction')], [true, true, false]);
    { const shoulders = (way) => { const q9 = drawing(); return paint(q9, (x, y) => y > 262 && (way ? x < 150 : x >= 150), [60, 160, 70]); }, h9 = { y: 120, h: 130 }, one9 = shoulders(0); check('maker: a turned head on a body that turned too, as in a mirrored picture, is told', [M.bodyMoved(one9, shoulders(0), h9), M.bodyMoved(one9, shoulders(1), h9)], [false, true]); }
    check('maker: a face that is turned already is asked to look to the front, on the side where that is', [['left', .2], ['right', .2], ['right', -.2], ['left', 0]].map(([k, yaw]) => M.promptFor(k, { yaw }).includes('exactly from the front')), [true, false, true, false]);
    check('maker: a woman with cat ears is a person, a cat is not', ['a woman with silver hair and cat ears', 'a catgirl in a white suit', 'a cat with a red scarf', 'a man with his dog', 'a small robot'].map(M.natureOf), ['person', 'person', 'animal', 'person', 'robot']);
    check('maker: a mouth that was found whole stays as it was', M.wholeMouth(p, face), face.mouth);
  }
  const alpha = M.backOf(p); check('maker: a plain background goes, the character stays', [alpha[5 * N + 5], alpha[150 * N + 150], alpha[120 * N + 110]], [0, 1, 1]);
  const noisy = drawing(); for (let i = 0; i < noisy.d.length; i += 4) if ((i / 4) % 7 < 3) noisy.d.fill(20, i, i + 3); check('maker: a busy one is left alone', M.backOf(noisy), null);
  /* In layers: a striped place with somebody in it, and a tail that comes in from the side. */
  const stripes = (x) => (x % 40 < 20 ? [60, 90, 120] : [150, 120, 90]), place = (more) => { const q = { w: N, h: N, d: new Uint8ClampedArray(N * N * 4) }; for (let x = 0; x < N; x += 20) paint(q, (u) => u >= x && u < x + 20, stripes(x).map((v) => v + more)); return q; };
  const here = place(0), body = (x, y) => oval(150, 150, 95, 115)(x, y) || (y > 200 && Math.abs(x - 150) < 60), tail = (x, y) => x < 24 && y > 180; paint(here, body, SKIN); paint(here, tail, DARK); const cover = Float32Array.from({ length: N * N }, (_, k) => (body(k % N + .5, (k / N | 0) + .5) || tail(k % N + .5, (k / N | 0) + .5) ? 1 : 0));
  const room = M.roomOf(here, place(12), cover), px = (q, x, y) => [...q.d.slice((y * q.w + x) * 4, (y * q.w + x) * 4 + 3)]; check('maker: the place behind is the picture where it shows and what was painted elsewhere, in the light of the picture', [px(room, 290, 10), near(px(room, 150, 150), stripes(150), 3), near(px(room, 105, 260), stripes(105), 3)], [stripes(290), true, true]);
  check('maker: behind a plain one its own colour goes on', near(px(M.roomOf(p, { d: null }, alpha), 150, 150), BACK, 3), true);
  const loose = M.looseOf(cover, N, N, [150, 100]); check('maker: a tail beside the character is a part of its own, held where the picture cuts it off', [loose.parts.length, loose.parts[0].box[0], loose.parts[0].at[1] > 290, loose.parts[0].tip[1] < 190, loose.main[250 * N + 10], loose.main[150 * N + 150]], [1, 0, true, true, 0, 1]);
  const rim = { w: 2, h: 1, d: new Uint8ClampedArray([130, 130, 130, 255, 60, 60, 60, 255]) }; check('maker: a hair at the edge keeps its own colour, not the wall', px(M.liftedFrom(rim, [.5, 1], { d: new Uint8ClampedArray(8).fill(200) }), 0, 0), [60, 60, 60]);
  check('maker: an answer in thousandths, wrapped in words, is read', M.read('<think>x</think>Here: ```{"eyes": [[400, 300], [600, 300]], "mouth": [500, 700]}```', 200, 100), { eyes: [[80, 30], [120, 30]], mouth: [100, 70] });
  let said = ''; try { M.read('I cannot help with that.', 9, 9); } catch (e) { said = e.uiWord; } check('maker: an answer without a face is an error with a reason', said, 'notRead');

  /* ---- The picture, bent ---- */
  const picture = await new Promise((ok) => { const i = new w.Image(); i.onload = () => ok(i); i.src = url(p); });
  const bentWay = (r) => { r.parts[0].art.face.speaks = 'bent'; return r; }, { rig, notes } = UI.stage.check(bentWay(M.bentRig(picture.src, p, Object.assign({}, face, { bones: [{ at: [60, 150], tip: [20, 60], how: 'waves' }] }), { name: 'Flat' }))), doll = UI.stage.sums.puppet(rig, { picture });
  check('stage: a face on a picture is understood', [notes, doll.lips, ['lids', 'head.turn', 'wave', 'voice'].every(doll.has)], [[], true, true]);
  const sheet = d.createElement('canvas'); sheet.width = sheet.height = N; const g = sheet.getContext('2d', { willReadFrequently: true }), F = rig.focus, at = (x, y) => Array.from(g.getImageData(Math.round((x - F.x) / F.w * N + N / 2), Math.round((y - F.y) / F.w * N + N / 2), 1, 1).data).slice(0, 3);
  const pose = (ch, mouth = 'closed') => { doll.reset(); return doll.draw(g, N, { ch, art: {}, hide: {}, order: {}, mask: {}, mouth }, 0, true); };
  pose({}); check('stage: at rest it is the picture itself', [near(at(110, 120), DARK, 12), near(at(150, 60), SKIN, 12)], [true, true]);
  pose({ lids: 1 }); check('stage: the eyes close', near(at(110, 116), SKIN, 14), true);
  pose({ wink: 1 }); check('stage: a wink closes one', [near(at(110, 120), DARK, 12), near(at(190, 116), SKIN, 14)], [true, true]);
  pose({}, 'open'); const inMouth = at(150, 206); check('stage: the mouth opens and is dark or red inside', [inMouth[1] < 130, near(at(110, 120), DARK, 12)], [true, true]);
  check('stage: the same moment is not drawn twice', doll.draw(g, N, { ch: {}, art: {}, hide: {}, order: {}, mask: {}, mouth: 'open' }, 0), false);
  const wrong = M.bentRig(picture.src, p, face, {}); wrong.parts[0].art.face = { head: 7, eyes: 'no' }; const flat = UI.stage.check(wrong);
  check('stage: a face that makes no sense leaves a still picture and a note', [flat.notes.length, !!flat.rig.parts[0].arts.rest.face], [1, false]);
  const wild = M.bentRig(picture.src, p, face, {}); Object.assign(wild.parts[0].art.face, { head: { x: NaN, y: 1e9, w: -5, h: 'x' }, bones: [{ at: [0, 0], tip: [0, 0] }, { at: [1, 1], tip: [50, 50], how: 'constructor' }] }); const tame = UI.stage.check(wild).rig.parts[0].arts.rest.face;
  check('stage: wild numbers are brought back', [tame.head.w > 0 && tame.head.x === tame.head.x, tame.bones.length, tame.bones[0].how], [true, 1, 'sways']);

  /* ---- The finder: the real models on a picture ---- */
  const finder = UI.finder({ from: '../vendor/face-finder/' }), pip = await new Promise((ok) => { const i = new w.Image(); i.onload = () => ok(i); i.src = UI.stage.rigs.pip.images.picture; }), got = await finder.face(pip), known = UI.stage.rigs.pip.parts[0].art.face;
  check('finder: it finds the eyes and the mouth of a drawn man', got && [near(got.eyeL.iris, known.eyes[0].iris, 8), near(got.mouth.from, known.mouth.from, 10), near(got.chin, known.mouth.chin, 12)], [true, true, true]);
  check('finder: a plain field is no face', await finder.face((() => { const c = d.createElement('canvas'); c.width = c.height = 64; c.getContext('2d').fillRect(0, 0, 64, 64); return c; })()), null);
  /* Success must not drop: the ready people are found by themselves, where their maker set the points; two in one picture are two. */
  const cast = ['tomas', 'amara', 'mira', 'pip'], shots = {}, lost = []; for (const name of cast) {
    const rig = UI.stage.rigs[name], art = rig.parts[0].art, [x0, y0, wide] = art.at, i = shots[name] = new w.Image(); i.src = rig.images.picture; await i.decode(); const k = i.width / wide, at = (q) => [(q[0] - x0) * k, (q[1] - y0) * k], one = await finder.find(i), unit = Math.hypot(...[0, 1].map((n) => (art.face.eyes[1].iris[n] - art.face.eyes[0].iris[n]) * k)) * .18;
    if (!one || one.hidden || !near(one.eyeL.iris, at(art.face.eyes[0].iris), unit) || !near(one.eyeR.iris, at(art.face.eyes[1].iris), unit) || !near(one.mouth.from, at(art.face.mouth.from), unit * 1.3) || Math.abs(one.angle.tilt) > 8 || Math.min(...one.sure.eyes, one.sure.mouth) < .4) lost.push(name);
  }
  check('finder: every ready person is found without a tap, upright and sure', lost, []);
  const pairOf = d.createElement('canvas'), pg = pairOf.getContext('2d'); pairOf.width = 1200; pairOf.height = 600; pg.drawImage(shots.tomas, 0, 0, 600, 600); pg.drawImage(shots.amara, 600, 0, 600, 600);
  const both = await finder.find(pairOf), onRight = await finder.find(pairOf, { at: [900, 300] }), onLeft = await finder.find(pairOf, { at: [300, 300] });
  check('finder: two people are two faces, and each can be asked for', [both.all.length, onLeft.nose[0] < 600, onRight.nose[0] > 600], [2, true, true]);
  let missing = ''; try { await UI.finder({ from: 'nowhere/' }).face(pip); } catch (e) { missing = e.message; } check('finder: models that are not there are an error with a reason', /could not be loaded/.test(missing), true);

  /* ---- A chest in layers ---- */
  /* Somebody made of plain shapes: a head, a chest of two halves and a dark fold, a blue top over its lower part (worn: how high it comes, null for none). */
  const figure = (worn) => {
    const c = d.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 512; g.fillStyle = '#dfe6ea'; g.fillRect(0, 0, 512, 512); const skin = (x, y, r) => { const s = g.createRadialGradient(x - r * .2, y - r * .3, r * .1, x, y, r); s.addColorStop(0, '#e6b294'); s.addColorStop(1, '#cf9476'); return s; };
    g.fillStyle = '#d8a284'; g.fillRect(228, 170, 56, 90); g.beginPath(); g.moveTo(120, 512); g.quadraticCurveTo(110, 260, 230, 236); g.lineTo(282, 236); g.quadraticCurveTo(402, 260, 392, 512); g.fill(); g.fillStyle = skin(256, 120, 80); g.beginPath(); g.ellipse(256, 120, 66, 82, 0, 0, 7); g.fill();
    [[200, 390], [312, 390]].forEach(([x, y]) => { g.fillStyle = skin(x, y, 60); g.beginPath(); g.ellipse(x, y, 56, 62, 0, 0, 7); g.fill(); }); g.strokeStyle = '#8a4f3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(256, 360); g.lineTo(256, 430); g.stroke();
    if (worn) { g.fillStyle = '#2f5fae'; g.beginPath(); g.moveTo(120, 512); g.quadraticCurveTo(116, 420, 128, 330); g.lineTo(150, 330); g.quadraticCurveTo(256, worn, 362, 330); g.lineTo(384, 330); g.quadraticCurveTo(396, 420, 392, 512); g.fill(); }
    return M.pixelsOf(c, 512);
  };
  const front = { head: { x: 256, y: 120, w: 132, h: 164, turn: 0 }, neck: [256, 205] }, halves = [{ at: [200, 390], size: [58, 64] }, { at: [312, 390], size: [58, 64] }], coverOf = (q) => Float32Array.from({ length: 512 * 512 }, (_, k) => (hypot3(q.d, k * 4) > 14 ? 1 : 0)), hypot3 = (l, i) => Math.hypot(l[i] - 223, l[i + 1] - 230, l[i + 2] - 234);
  /* All layers on each other, at rest. */
  const stacked = (q, got) => { const out = Float32Array.from(got.d); got.parts.forEach(({ sheet, at }) => { for (let y = 0; y < sheet.h; y++) for (let x = 0; x < sheet.w; x++) { const i = (y * sheet.w + x) * 4, o = ((y + at[1]) * 512 + x + at[0]) * 4, a3 = sheet.d[i + 3] / 255; for (let k = 0; k < 3; k++) out[o + k] = out[o + k] * (1 - a3) + sheet.d[i + k] * a3; } }); let off = 0; for (let k = 0; k < 512 * 512; k++) if (Math.abs(out[k * 4] - q.d[k * 4]) + Math.abs(out[k * 4 + 1] - q.d[k * 4 + 1]) + Math.abs(out[k * 4 + 2] - q.d[k * 4 + 2]) > 60) off++; return off; };
  const dressed = figure(470), chest = M.bustOf(dressed, coverOf(dressed), front, halves), plain = figure(0), without = M.bustOf(plain, coverOf(plain), front, halves);
  check('maker: a chest is taken apart: two halves, and the top over them', [chest.parts.map((x) => x.name), chest.soft.map((x) => x.kind), chest.soft[1].lines.length > 0], [['chest-1', 'chest-2', 'top'], ['bust', 'cloth'], true]);
  check('maker: ... laid on each other they are the picture it was', [stacked(dressed, chest) < 512 * 512 * .002, stacked(plain, without) < 512 * 512 * .002], [true, true]);
  check('maker: ... bare skin has no cloth over it', [without.parts.map((x) => x.name), without.cover], [['chest-1', 'chest-2'], null]);
  const fold = chest.parts[1], blue = chest.parts[2]; check('maker: ... the halves hold skin alone, the top cloth alone', [fold, blue].map(({ sheet }) => { let r = 0, b = 0; for (let i = 0; i < sheet.d.length; i += 4) if (sheet.d[i + 3] > 200) { if (sheet.d[i] > sheet.d[i + 2]) r++; else b++; } return b > r; }), [false, true]);

  /* ---- The tool ---- */
  const host = d.getElementById('host'), $ = (s) => host.querySelector(s), phase = () => $('.ui-maker').dataset.uiPhase, until = async (test) => { for (let i = 0; i < 200 && !test(); i++) await tick(20); return !!test(); };
  const marked = Object.fromEntries(Object.keys(UI.maker.words).map((k) => [k, '«' + k + (UI.maker.words[k].match(/\{\w+\}/g) || []).map((x) => ':' + x).join('') + '»'])), press = (k) => [...host.querySelectorAll('button')].find((b) => b.textContent.startsWith('«' + k)).click();
  const field = () => $('.ui-maker__field'), tap = (x, y) => { const b = field().getBoundingClientRect(); field().dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: b.left + x / N * b.width, clientY: b.top + y / N * b.height })); };
  let accepted = null, asked = null, reply = () => { throw new Error('busy'); };
  const tool = UI.maker(host, { words: marked, name: '../Rob in', provider: 'P', price: .5, finder: { face: async (i, hint) => null }, look: async () => ({ eyes: [[.36, .4], [.63, .4]], mouth: [.5, .67] }), edit: async (q) => { asked = q; return reply(); }, create: async (q) => { asked = q; return url(p); }, onAccept: (made) => { accepted = made; } });
  check('maker: it starts by saying what to do', [phase(), $('.ui-maker__start strong').textContent], ['empty', '«drop»']);
  await tool.picture(url(p)); check('maker: no face found asks for taps, and says so', [phase(), $('.ui-maker__task').textContent, $('.ui-maker__taps p').textContent], ['tap', '«tapEye»', '«tapHelp»']);
  tap(112, 121); check('maker: ... one after the other', $('.ui-maker__task').textContent, '«tapEye2»'); tap(188, 119); tap(150, 201);
  check('maker: after the third there is a character', [await until(() => tool.made && phase() === 'ready'), tool.face.eyes.length, await until(() => tool.stage && tool.stage.supports().rig), tool.stage.supports().lips], [true, 2, true, false]);
  await until(() => $('.ui-maker__says').textContent); check('maker: and it says hello by itself', $('.ui-maker__says').textContent.includes('«helloStill»'), true);

  const dot = $('.ui-maker__dot[data-ui-kind=main]'), was = tool.face.eyes[0].iris[0]; dot.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); check('maker: an arrow key moves the chosen dot', tool.face.eyes[0].iris[0] > was, true);
  press('addPiece'); tap(60, 150); tap(20, 60); await until(() => tool.made.rig.parts[0].arts.rest.face.bones.length);
  check('maker: two taps add a piece that moves', [tool.made.rig.parts[0].arts.rest.face.bones[0].how, $('.ui-maker__extras select').value], ['sways', 'sways']);
  const how = $('.ui-maker__extras select'); how.value = 'wags'; how.dispatchEvent(new w.Event('change')); await until(() => tool.made.rig.parts[0].arts.rest.face.bones[0].how === 'wags'); check('maker: how it moves is a choice', tool.made.rig.parts[0].arts.rest.face.bones[0].how, 'wags');
  tool.extras.list = tool.extras.list.concat({ at: [150, 50], wide: 40, ratio: 2, url: url(p), how: 'goes' }); how.dispatchEvent(new w.Event('change')); await until(() => tool.made.rig.parts.length === 3); check('maker: a picture on top is a part of its own that goes with the head', tool.made.rig.parts.map((x) => x.id), ['face', 'on-1', 'top-1']);
  const cut = [...host.querySelectorAll('.ui-maker__set input[type=checkbox]')][3]; cut.checked = true; cut.dispatchEvent(new w.Event('change')); await until(() => /^data:image\/(webp|png)/.test(tool.made.rig.images.picture)); check('maker: the background can go', /^data:image\/(webp|png)/.test(tool.made.rig.images.picture), true);
  press('addChest'); tap(120, 250); tap(180, 250); await until(() => tool.made.rig.parts.some((x) => x.id === 'chest-1')); const soft1 = tool.made.rig.parts[0].arts.rest.face.soft; check('maker: two taps give the chest a weight of its own, as parts of the file', [soft1[0].group, tool.made.rig.parts.filter((x) => x.arts.rest && x.arts.rest.with === 'face').map((x) => x.arts.rest.of).slice(0, 2)], ['chest', ['chest-1', 'chest-2']]);
  const much = host.querySelector(`.ui-maker__extras select[aria-label="${marked.howMuch}"]`), lively1 = () => tool.made.rig.parts[0].arts.rest.face.soft.filter((x) => x.kind === 'bust').map((x) => x.lively), first1 = lively1(); much.value = 'lively'; much.dispatchEvent(new w.Event('change')); await until(() => lively1()[0] !== first1[0]); check('maker: how much a chest moves is a choice of three, natural at first', [much.options.length, first1, lively1()], [3, [1, 1], [1.7, 1.7]]);
  /* Its name: said by the bar, kept in the file. */
  const called = $('.ui-maker__name input'), typed = (v) => { called.value = v; called.dispatchEvent(new w.Event('input', { bubbles: true })); }, barSays = () => $('.ui-savebar__text').textContent; const at4 = called.value; typed('  Mira  '); await until(() => barSays().includes('Mira'));
  check('maker: the name in the field is the one in the bar and in the file', [at4, barSays(), tool.made.rig.name], ['../Rob in', '«unsaved:«named:Mira»» «willShut»', 'Mira']);
  let fileAs = ''; const click4 = w.HTMLAnchorElement.prototype.click; w.HTMLAnchorElement.prototype.click = function () { fileAs = this.download; }; press('save'); typed(''); await until(() => barSays().includes('unnamed')); press('save'); w.HTMLAnchorElement.prototype.click = click4; check('maker: ... an empty one is no name, and the file is called after what there is', [barSays().includes('«unnamed»'), tool.made.rig.name, fileAs], [true, '', '-fileName-.json']);
  typed('Mira'); called.dispatchEvent(new w.Event('change', { bubbles: true })); await tick(100); check('maker: ... and it stays when the character is built again', tool.made.rig.name, 'Mira');
  press('use'); check('maker: what is handed over is whole and clean', [accepted.rig.format, UI.stage.check(accepted.rig, { dataOnly: true }).notes], ['forge-rig', []]);

  press('front'); const bill = $('.ui-maker__bill p').textContent; check('maker: nothing is sent before it was said', [asked, bill], [null, '«cost:0.50» «goesTo:P»']); press('go');
  await until(() => $('.ui-maker__note').hasAttribute('data-ui-bad')); check('maker: a failed drawing says why and keeps the character', [$('.ui-maker__note').textContent, phase(), asked.pictures.length], ['«failed:busy»', 'ready', 1]);
  check('maker: a service can do the taps', [await tool.ask(), await until(() => phase() === 'ready')], [true, true]);
  for (const [bad, word] of [['javascript:alert(1)', '«notPicture»'], ['data:image/png;base64,bad!', '«cantOpen»']]) { await tool.picture(bad); check('maker: a bad picture is told apart: ' + word, $('.ui-maker__note').textContent, word); }
  const left = []; host.querySelectorAll('button, label, p, strong, option, [aria-label]').forEach((n) => { if (n.closest('.ui-maker__stage')) return; [n.childElementCount ? '' : n.textContent, n.getAttribute('aria-label') || ''].forEach((t) => { if (/[a-z]/i.test(t) && !t.includes('«')) left.push(t); }); }); check('maker: every text is the app\'s', left, []);
  await tool.picture(url(p)); tap(112, 121); await tool.picture(url(p)); check('maker: a new picture starts the questions over', [$('.ui-maker__task').textContent, host.querySelectorAll('.ui-maker__dot').length], ['«tapEye»', 0]);
  field().dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); check('maker: Enter taps too', $('.ui-maker__task').textContent, '«tapEye2»');
  /* What was found is a person, but it is a cat: the button looks for an animal, and only then for a finger. */
  const people = await finder.face(pip), animal = { eyes: [[110, 120], [190, 120]], mouth: [150, 200], ears: [[80, 40], [220, 40]], agree: .03 }; let pets = 0;
  tool.destroy(); const cat = UI.maker(host, { finder: { face: async () => people, pet: async () => { pets++; return animal; } } }); await cat.picture(url(p)); check('maker: a clear face is not taken for an animal', [pets, cat.extras.list.length], [0, 0]);
  [...host.querySelectorAll('button')].find((b) => b.textContent === UI.maker.words.wrong).click(); await until(() => cat.extras.list.length); check('maker: "not right" finds the animal, and its ears twitch', [pets, cat.extras.list.map((x) => x.how)], [1, ['twitches', 'twitches']]);
  [...host.querySelectorAll('button')].find((b) => b.textContent === UI.maker.words.wrong).click(); await until(() => phase() === 'tap'); check('maker: ... and pressed again it asks for taps', phase(), 'tap');
  /* A picture shared from an app: the bar with its name is no part of it, a plain background is no bar. */
  /* What the finder is not sure of: a coat in the colour of the part it knows is filled, a fence in another colour is not. */
  const cloth = drawing(); paint(cloth, () => true, [120, 170, 220]); paint(cloth, (x, y) => x > 60 && x < 200 && y > 60, [30, 100, 75]); paint(cloth, (x, y) => x >= 200 && y > 200, [235, 235, 230]);
  const half = { size: 64, data: Float32Array.from({ length: 4096 }, (_, k) => { const x = (k % 64) / 64 * cloth.w, y = (k >> 6) / 64 * cloth.h; return x > 66 && x < 194 && y > 66 ? (x > 150 ? .4 : 1) : .02; }) }, whole = M.spread(cloth, M.filled(cloth, half)), of = (x, y) => Math.round(whole[y * cloth.w + x] * 10) / 10;
  check('maker: a coat the finder is not sure of is filled, a fence beside it is not', [of(100, 150), of(180, 150), of(225, 230), of(20, 20)], [1, 1, 0, 0]);
  /* A round head with two pointed ears, and one with two round buns lower down. */
  const headOf = (more) => Float32Array.from({ length: 200 * 200 }, (_, k) => { const x = k % 200, y = (k / 200) | 0; return Math.hypot(x - 100, (y - 110) * .9) < 60 || more(Math.abs(x - 100), y) ? 1 : 0; }), who = { head: { x: 100, y: 110, w: 120, h: 130 }, eyes: [{ iris: [78, 115] }, { iris: [122, 115] }] }, box = { w: 200, h: 200 };
  const eared = M.earsOn(box, headOf((x, y) => y > 20 && y < 90 && Math.abs(x - 45) < (y - 20) * .3), who); check('maker: pointed ears on a head are found, buns are not', [eared.map((e) => [e.how, Math.abs(e.tip[0] - 100) > 40 && e.tip[1] < 26]), M.earsOn(box, headOf((x, y) => Math.hypot(x - 52, y - 60) < 22), who)], [[['perks', true], ['perks', true]], []]);
  check('maker: all of a tall picture', M.bentRig('', { w: 100, h: 300, d: new Uint8ClampedArray(120000).fill(200) }, { head: { x: 50, y: 40, w: 40, h: 50 }, neck: [50, 70], eyes: [], mouth: null }, { full: true }).focus, { x: 50, y: 150, w: 300, face: 0 });
  const barred = drawing(); paint(barred, (x, y) => y > 262, [36, 36, 36]); paint(barred, (x, y) => y > 272 && y < 288 && x > 30 && x < 120 && x % 9 < 5, [240, 240, 240]); check('maker: a bar under the picture is seen, a plain background is not one', [M.barsOf(barred), M.barsOf(drawing())], [[0, 38], [0, 0]]);
  /* A service shows where the face is: by numbers, or by dots it paints on the picture, which comes back a little larger and moved. */
  cat.destroy(); const truth = { eyes: [[110, 120], [190, 120]], mouth: [[115, 200], [185, 200]] }, sent = [], painted = async (q) => {
    sent.push(q.name); const i = new w.Image(); i.src = q.image; await i.decode(); const c = d.createElement('canvas'), g = c.getContext('2d'), [A, B] = q.prompt.match(/#[0-9A-F]{6}/g); c.width = c.height = 320; g.translate(3, -2); g.scale(320 / N * 1.01, 320 / N * 1.01); g.drawImage(i, 0, 0); [[truth.eyes, A], [truth.mouth, B]].forEach(([l, colour]) => l.forEach(([x, y]) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); })); return c.toDataURL();
  };
  const right = (t) => t.face && [near(t.face.eyes[0].iris, truth.eyes[0], 4), near(t.face.eyes[1].iris, truth.eyes[1], 4), near(t.face.mouth.from, truth.mouth[0], 6), near(t.face.mouth.to, truth.mouth[1], 6)];
  const blind = { face: async () => null, find: async () => null }, artist = { name: 'P', can: { edit: true }, parallel: 1, price: .04, edit: painted, create: painted };
  let asks = UI.maker(host, { finder: blind, painter: artist }); await asks.picture(url(p)); check('maker: a service is offered beside the taps, and nothing is sent before a press', [sent.length, phase(), !$('.ui-maker__bill').hidden], [0, 'tap', true]);
  $('.ui-maker__bill button').click(); await until(() => asks.face); check('maker: dots on the picture show the face', [sent, right(asks)], [['dots'], [true, true, true, true]]); asks.destroy();
  const vision = (answer) => async () => { sent.push('look'); return answer; }, share = (l) => l.map((q) => q.map((v) => v / N)), good = { kind: 'animal', eyes: share(truth.eyes), mouth: share(truth.mouth), chin: [.5, .85], line: true };
  sent.length = 0; asks = UI.maker(host, { finder: blind, painter: artist, point: 'auto', look: vision(good) }); await asks.picture(url(p)); check('maker: asked by itself, a vision model shows the face and its chin, and nothing is drawn for it', [sent, right(asks), near(asks.face.mouth.chin, [150, 255], 1)], [['look'], [true, true, true, true], true]); asks.destroy();
  sent.length = 0; asks = UI.maker(host, { finder: blind, painter: artist, point: 'auto', look: vision({ eyes: [[.4, .1], [.6, .1]], mouth: [[.45, .02], [.55, .02]] }) }); await asks.picture(url(p));
  check('maker: a mouth above the eyes is refused, and the taps come', [sent, asks.face, phase()], [['look'], null, 'tap']); asks.destroy();
  /* By default nothing is asked while the finder is unsure, until the picture is sent for its mouth. */
  const doubtful = Object.assign({}, await finder.find(pip), { seen: .6 }); sent.length = 0; asks = UI.maker(host, { styles: false, finder: { find: async () => doubtful, face: async () => null }, painter: Object.assign({}, artist, { edit: async (q) => { sent.push(q.name); throw Object.assign(new Error('spent'), { kind: 'plan' }); } }), look: vision(good) }); await asks.picture(url(p));
  const before = sent.slice(), talkOn = $('.ui-maker__talks button'); talkOn.click(); await until(() => sent.length > 1); check('maker: before the mouth of a doubtful face is drawn, its place is asked for', [before, sent.slice(0, 2)], [[], ['look', 'round']]); asks.destroy();
  sent.length = 0; asks = UI.maker(host, { finder: blind, painter: artist, point: 'auto', look: async () => { sent.push('look'); throw Object.assign(new Error('spent'), { kind: 'plan' }); } }); await asks.picture(url(p)); check('maker: when the plan is spent nothing more is asked, and the taps come', [sent, phase()], [['look'], 'tap']); asks.destroy();
  /* A search that takes long: the taps are there meanwhile, the face still counts when it comes, and a tap ends the search. */
  let come; const slowly = { find: () => new Promise((ok) => { come = ok; }), face: async () => null }; asks = UI.maker(host, { finder: slowly }); let brought = asks.picture(url(p)); await until(() => come); check('maker: it says at once what it does', [phase(), $('.ui-maker__note').textContent], ['busy', UI.maker.words.finding]);
  await tick(3100); check('maker: after three seconds the taps are offered while it looks on', [phase(), asks.busy, $('.ui-maker__taps p').textContent], ['tap', true, UI.maker.words.tapEarly]); come(Object.assign({}, await finder.find(pip))); await brought; await until(() => asks.face); check('maker: ... and the face it finds is taken', phase(), 'ready');
  come = null; brought = asks.picture(url(p)); await until(() => come); await tick(3100); tap(112, 121); check('maker: ... unless a finger was first', [asks.busy, $('.ui-maker__task').textContent], [false, UI.maker.words.tapEye2]); come(null); await brought; check('maker: ... then the search says nothing more', $('.ui-maker__task').textContent, UI.maker.words.tapEye2); asks.destroy();
  /* Several faces: the main one is taken, the others are small pictures to press. */
  const crowd = UI.maker(host, { finder }); await crowd.picture(pairOf.toDataURL()); await until(() => crowd.made); const heads = [...host.querySelectorAll('.ui-maker__head')], centre = () => crowd.from[0] + crowd.face.head.x * crowd.from[2], was2 = centre(); heads.find((b) => b.getAttribute('aria-pressed') === 'false').click(); await until(() => crowd.face && phase() === 'ready' && (centre() > 600) !== (was2 > 600));
  check('maker: with several faces another one can be pressed', [heads.length, (centre() > 600) !== (was2 > 600), host.querySelectorAll('.ui-maker__head[aria-pressed=true]').length], [2, true, 1]);
  const clip = new w.DataTransfer(); clip.items.add(new w.File([await (await w.fetch(url(p))).blob()], 'x.png', { type: 'image/png' })); const pasted = new w.ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: clip }); d.body.dispatchEvent(pasted); check('maker: a picture pasted anywhere on the page is taken', [pasted.defaultPrevented, await until(() => phase() === 'ready')], [true, true]);
  crowd.destroy();
  /* A picture with a place in it: the place is painted and the character cut out along with its faces, without being asked for. */
  const asked2 = [], layered = { name: 'P', parallel: 1, can: { edit: true, cut: true }, edit: async (q) => { asked2.push(q.name); return q.name === 'scene' ? url(place(0)) : url(here); }, cut: async (q) => { asked2.push('cut'); const q2 = { w: N, h: N, d: here.d.slice() }; for (let k = 0; k < cover.length; k++) q2.d[k * 4 + 3] = 255 * cover[k]; return url(q2); } };
  const inPlace = UI.maker(host, { finder: { find: async () => null, face: async () => null }, painter: layered }); await inPlace.picture(url(here)); inPlace.mark({ eyes: TAPS.eyes, mouth: TAPS.mouth }); await until(() => inPlace.made && $('.ui-maker__talks button')); check('maker: nothing is cut or painted before a press', asked2, []);
  $('.ui-maker__talks button').click(); await until(() => inPlace.made && inPlace.made.rig.images['loose-0']); const partsNow = inPlace.made.rig.parts.map((x) => [x.id, x.parent || '', x.z]);
  check('maker: the place, the character and its tail are parts of the character', [partsNow, asked2.filter((x) => x === 'scene' || x === 'cut')], [[['face', '', 0], ['scene', '', -20], ['by-0', 'face', -1], ['loose-0', 'by-0', -1]], ['scene', 'cut']]); inPlace.destroy();
  const slow = UI.maker(host, { finder: { face: () => new Promise(() => {}) } }); slow.picture(url(p)); await until(() => slow.busy && slow.el.hasAttribute('data-ui-picture')); [...host.querySelectorAll('button')].find((b) => b.textContent === 'Stop').click();
  check('maker: stopped while it looks for the face, it asks for taps', [phase(), $('.ui-maker__task').textContent], ['tap', 'Tap the middle of an eye']); slow.destroy();
  /* ---- A chest widens the view ---- */
  {
    const t6 = UI.maker(host, { words: { hello: ' ', helloStill: ' ' }, onAccept: (made) => { accepted = made; } }), click6 = (k) => [...host.querySelectorAll('button')].find((b) => b.textContent === UI.maker.words[k]).click(), slider = () => host.querySelector('.ui-maker__open:last-child input'), frame = () => t6.stage.el.dataset.uiShape || 'circle', wide = () => t6.made.rig.focus.w, still6 = () => host.querySelectorAll('.ui-stage').length === 1, has = () => t6.made.rig.parts.some((x) => x.id === 'chest-1');
    const tap6 = ([x, y]) => { const b = field().querySelector('.ui-maker__over').getBoundingClientRect(); field().dispatchEvent(new w.MouseEvent('click', { bubbles: true, clientX: b.left + x / 512 * b.width, clientY: b.top + y / 512 * b.height })); }, add6 = () => { click6('addChest'); halves.forEach((q) => tap6(q.at)); }, drop6 = () => host.querySelector('.ui-maker__extras li button').click();
    /* Every corner of the halves and of the top lies in what is seen, a circle or the whole frame. */
    const seen6 = () => { const { rig } = t6.made, f = rig.focus, boxes = rig.parts.filter((x) => /^(chest-|top$)/.test(x.id)).map((x) => x.arts.rest.at); return boxes.length === 3 && boxes.every(([x, y, a, b]) => [[x, y], [x + a, y], [x, y + b], [x + a, y + b]].every(([u, v]) => (frame() === 'full' ? u >= 0 && v >= 0 && u <= rig.size[0] && v <= rig.size[1] : Math.hypot(u - f.x, v - f.y) <= f.w / 2))); };
    await t6.picture(url(dressed)); await t6.mark({ eyes: [[230, 110], [282, 110]], mouth: [256, 150] }); await until(() => t6.made && t6.stage); const near6 = wide(); add6(); await until(() => has() && frame() === 'full' && still6());
    check('maker: a chest that was added is in view by itself, both halves and the top', [near6 < 400, seen6(), wide(), slider().value, frame()], [true, true, 512, '1', 'full']);
    click6('use'); check('maker: ... and the app is told which frame that is', accepted.shape, 'full');
    /* Where two characters first differ: a path, or nothing. */
    const apartAt = (a, b, at = 'rig') => { if (a === b) return ''; if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return at; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const no = apartAt(a[k], b[k], at + '.' + k); if (no) return no; } return ''; };
    /* The file that Save writes, read again by a stage that is told nothing but the file. */
    {
      t6.el.querySelector('.ui-maker__name input').value = 'Robin'; t6.el.querySelector('.ui-maker__name input').dispatchEvent(new w.Event('input', { bubbles: true })); await until(() => t6.made.rig.name === 'Robin'); const make = w.URL.createObjectURL; let blob = null; w.URL.createObjectURL = (b) => { blob = b; return make.call(w.URL, b); }; click6('save'); w.URL.createObjectURL = make;
      const file = JSON.parse(await blob.text()), home = d.createElement('div'); d.body.append(home); const opened = UI.stage(home, { avatar: JSON.parse(JSON.stringify(file)), name: null }); await opened.ready; const shown = () => [opened.el.dataset.uiShape || 'circle', opened.el.style.aspectRatio]; const first = shown();
      check('maker: a whole picture that was saved as a file opens from it as a whole picture', [file.shape, first, file.name], ['full', ['full', '512 / 512'], 'Robin']);
      const again = UI.stage.check(file), face = again.rig.parts[0].arts.rest.face; check('maker: ... and nothing that was set is lost on the way: view, face, soft parts, layers', [apartAt(again.rig, t6.made.rig), again.notes, face.soft.length > 1, again.rig.parts.length > 2], ['', [], true, true]);
      const near = Object.assign({}, file); delete near.shape; await opened.avatar(near); const then = shown(); await opened.avatar(file); const back = shown(); check('stage: the frame goes with the character, where the app names none', [then, back], [['circle', ''], ['full', '512 / 512']]); opened.destroy();
      const told = UI.stage(home, { avatar: file, shape: 'circle' }); await told.ready; check('stage: ... and what the app names comes first', told.el.dataset.uiShape || 'circle', 'circle'); told.destroy(); home.remove();
    }
    drop6(); await until(() => !has() && frame() === 'circle' && still6()); check('maker: taken away again, the view goes back to what it was', [wide(), slider().value, frame()], [near6, '0', 'circle']);
    add6(); await until(() => has() && frame() === 'full' && still6()); slider().value = '.5'; slider().dispatchEvent(new w.Event('input', { bubbles: true })); await until(() => frame() === 'circle' && still6() && wide() < 512); const own6 = wide(); drop6(); await until(() => !has()); await tick(100);
    check('maker: ... but a view that somebody has set since stays', [own6 > near6 && own6 < 512, wide(), slider().value], [true, own6, '0.5']); t6.destroy();
    /* A tall picture with the chest in its middle: there a circle holds it, and stays. */
    const tall = { head: { x: 250, y: 160, w: 130, h: 160 } }, held = M.viewHolding({ w: 500, h: 800 }, tall, [[180, 300, 140, 120]]); check('maker: a circle is kept where one holds the head and the chest, no wider than it has to be', [[[180, 300], [320, 300], [180, 420], [320, 420]].every(([x, y]) => Math.hypot(x - held.x, y - held.y) <= held.w / 2), held.shows > 0 && held.shows < 1, M.viewHolding({ w: 500, h: 500 }, tall, [[60, 380, 380, 120]])], [true, true, null]);
  }
  /* A line in a voice: the app's own, the device's, or no button at all. */
  {
    const voices = Object.getOwnPropertyDescriptor(w, 'speechSynthesis'), device = (list) => { const e = new w.EventTarget(); e.getVoices = () => list; e.cancel = () => {}; e.speak = () => {}; Object.defineProperty(w, 'speechSynthesis', { value: e, configurable: true }); return e; }, ear = () => $('.ui-maker__hear'), flat = { hello: ' ', helloStill: ' ' };
    const none = device([]); let t5 = UI.maker(host, { bends: true, words: flat }); await t5.picture(url(p)); await t5.mark(TAPS); await until(() => t5.made && t5.stage); const without5 = ear(); none.getVoices = () => [{ lang: 'en', name: 'a' }]; none.dispatchEvent(new w.Event('voiceschanged')); check('maker: with no voice there is no button to hear one, and it comes with the voice', [without5, !!ear() && ear().textContent], [null, UI.maker.words.hear]); t5.destroy();
    device([]); let line = null, give = null; t5 = UI.maker(host, { bends: true, words: flat, name: 'Ada', voice: (q) => { line = q; return new Promise((ok) => { give = ok; }); } }); await t5.picture(url(p)); await t5.mark(TAPS); await until(() => t5.made && t5.stage);
    await t5.stage.ready; await tick(100);          // it has said its first hello
    const tone = new w.AudioBuffer({ length: 240000, sampleRate: 48000 }), wave = tone.getChannelData(0); for (let i = 0; i < wave.length; i++) wave[i] = Math.sin(i / 20) * .3; ear().click(); await until(() => give); const waits = [ear().getAttribute('aria-busy'), ear().textContent]; give({ audio: tone }); await until(() => !ear().hasAttribute('aria-busy'));
    check('maker: the app\'s voice is asked for the line, and the button stops it', [line.name, line.text, waits, ear().dataset.uiHear], ['Ada', UI.maker.words.hearLine, ['true', UI.maker.words.hearStop], 'speaking']); { const s5 = t5.stage, speak = s5.speak, stop = s5.stop, order = []; s5.speak = (...a) => { order.push('speak'); return speak.apply(s5, a); }; s5.stop = (...a) => { order.push('stop'); return stop.apply(s5, a); }; [...host.querySelectorAll('button')].find((b) => b.textContent === UI.maker.words.talk).click(); await tick(60); check('maker: another line that is asked for while the app\'s voice speaks is not stopped with it', order[order.length - 1], 'speak'); s5.speak = speak; s5.stop = stop; give = null; ear().click(); await until(() => give); give({ audio: tone }); await until(() => ear().dataset.uiHear === 'speaking'); }
    ear().click(); check('maker: ... stopped at once', [line.signal.aborted, ear().dataset.uiHear, ear().textContent], [true, '', UI.maker.words.hear]);
    give = null; ear().click(); await until(() => give); give(Promise.reject(new Error('it is hoarse'))); await until(() => ear().dataset.uiHear === ''); check('maker: a voice that fails says why', $('.ui-maker__note').textContent.includes('it is hoarse'), true); t5.destroy(); if (voices) Object.defineProperty(w, 'speechSynthesis', voices); else delete w.speechSynthesis;
    await UI.loadLocale('de'); const de = UI.maker(host, {}); check('maker: the name field speaks the language of the page', [$('.ui-maker__name span').textContent, $('.ui-maker__name input').placeholder], [UI.t('makerName', host), 'Gib ihr einen Namen']); de.destroy(); await UI.loadLocale('en');
  }
  /* ---- Two ways to draw the faces, and a face that did not come ---- */
  {
    const went = []; let most = 0, now1 = 0, bad = true; const one = (name, mask, price) => ({ name, can: { edit: true, mask }, parallel: 1, price, seconds: 9, edit: async (q) => { went.push(name + ' ' + q.name + (q.mask ? ' masked' : '')); most = Math.max(most, ++now1); await tick(5); now1--; if (q.name === 'wide' && bad) throw new Error('one at a time'); return url(grinning()); } }), near = one('Near', true, .02), far = one('Far', false, .04);
    const begin9 = async (more, picture) => { const t = UI.maker(host, Object.assign({ finder: blind, style: 'drawn', styles: false }, more)); await t.picture(url(picture)); await t.mark(TAPS); await until(() => t.made); return t; }, way9 = () => $('.ui-maker__way'), is9 = () => (!way9() || way9().hidden ? '' : way9().querySelector(':checked').value), says9 = () => $('.ui-maker__talks p').textContent;
    let t9 = await begin9({ painter: far }, grinning()); const alone9 = is9(); t9.destroy(); t9 = await begin9({ painter: far, faces: near }, drawing()); const small9 = [is9(), says9().includes('Near')]; t9.destroy();
    t9 = await begin9({ painter: far, faces: near }, grinning()); check('maker: with two painters there are two ways to draw the faces; a wide grin starts with the whole picture', [alone9, small9, is9(), says9().includes('Far'), went.length], ['', ['part', true], 'whole', true, 0]);
    way9().querySelector('[value=part]').click(); check('maker: ... and the person has the last word, with the price before anything is sent', [is9(), says9().includes('Near'), went.length], ['part', true, 0]);
    await t9.build(['open', 'wide', 'smile']); const row9 = () => $('[data-ui-off=wide]'); check('maker: that one draws them, one request at a time where it says so', [went, most], [['Near wide masked', 'Near open masked', 'Near smile masked'], 1]);
    check('maker: a face that did not come stays in the panel with the reason and what another try costs', [!!row9() && row9().textContent.includes('one at a time'), !!row9() && row9().textContent.includes('0.02')], [true, true]);
    bad = false; went.length = 0; way9().querySelector('[value=whole]').click(); [...row9().querySelectorAll('button')][0].click(); const busy9 = [!!row9() && !!row9().querySelector('progress'), !!row9() && [...row9().querySelectorAll('button')].map((b) => b.textContent)]; check('maker: while it is drawn again how far it is and Stop stand where the button was', busy9, [true, ['Stop']]); await until(() => went.length && !t9.pieces.busy); check('maker: ... and its own button asks for that one alone, the way that is chosen now', went, ['Far wide']); t9.destroy();
  }

  /* ---- Saving, on a phone ---- */
  {
    const w8 = await load('<div style="height:300px"></div><div id="host"></div><div style="height:1500px"></div>', { parts: ['stage', 'maker'], css: ['stage', 'maker'], phone: true }), h8 = w8.document.getElementById('host'), q8 = (s) => h8.querySelector(s), log = w8.console.warn; w8.console.warn = () => {};
    let answer = null; const t8 = w8.UIComponents.maker(h8, { name: 'Robin', app: 'Desk', words: { hello: ' ', helloStill: ' ' }, onAccept: () => new Promise((yes, no) => { answer = [yes, no]; }) }), bar8 = q8('.ui-savebar'), state8 = () => (bar8.hidden ? '' : bar8.dataset.state), press8 = (text) => [...h8.querySelectorAll('button')].find((b) => b.textContent === text && b.offsetParent).click(), said8 = () => bar8.firstChild.textContent;
    const seen8 = () => { const r = bar8.getBoundingClientRect(); return r.top >= 0 && r.bottom <= w8.innerHeight && r.height < 180 && r.width > 300; }, points = { eyes: [[112, 121], [188, 119]], mouth: [150, 201] };
    check('maker: with nothing to save there is no bar', [state8(), t8.unsaved], ['', false]);
    await t8.picture(url(p)); check('maker: ... also not while it asks for the face', state8(), ''); await t8.mark(points); await until(() => t8.made && q8('.ui-maker').dataset.uiPhase === 'ready' && t8.stage); await tick(50);
    w8.scrollTo(0, 0); const first8 = bar8.getBoundingClientRect().bottom <= q8('.ui-maker__stage').getBoundingClientRect().top; q8('.ui-maker__fix').scrollIntoView({ block: 'end' }); await tick(50);
    check('maker: as soon as there is a character Save is in view on a phone, however far one scrolls, and nothing lies under it at the start', [state8(), seen8(), first8, bar8.lastChild.textContent, bar8.scrollWidth <= bar8.clientWidth], ['ready', true, true, 'Save to Desk', true]);
    press8('Save to Desk'); const busy8 = [state8(), bar8.lastChild.getAttribute('aria-busy')]; answer[1](new Error('the disk is full.')); await tick(20);
    check('maker: the bar says that it saves, and why it could not', [busy8, state8(), said8().includes('the disk is full. '), !!t8.made, bar8.lastChild.hasAttribute('aria-busy')], [['saving', 'true'], 'error', true, true, false]);
    press8('Save to Desk'); answer[0](false); await tick(20); check('maker: false is not saved', [state8(), t8.unsaved], ['ready', true]);
    press8('Save to Desk'); t8.extras.list = [{ at: [150, 50], wide: 40, ratio: 2, url: url(p), how: 'goes' }]; await t8.mark(points); await until(() => t8.made.rig.parts.length > 1 || t8.made.rig.parts[0]); answer[0](); await tick(20);
    if (t8.unsaved) press8('Save to Desk'), answer[0](), await tick(20); check('maker: saved is said, in the bar and under the character', [state8(), t8.unsaved, q8('.ui-maker__result .ui-maker__end p').textContent], ['saved', false, said8()]);
    await until(() => !state8()); for (let i = 0; i < 40 && state8(); i++) await tick(100); check('maker: then the bar goes', [state8(), q8('.ui-maker').hasAttribute('data-ui-savebar')], ['', false]);
    press8('Start again'); const aside8 = [state8(), q8('.ui-maker').dataset.uiPhase, !!t8.made]; await t8.picture('data:image/png;base64,bad!'); const still8 = state8(); press8('Bring it back'); check('maker: Start again puts it aside, a bad picture takes nothing, and it comes back', [aside8, still8, state8(), q8('.ui-maker').dataset.uiPhase], [['aside', 'empty', true], 'aside', '', 'ready']);
    press8('Start again'); await t8.picture(url(p)); check('maker: another picture takes its place', [state8(), t8.made], ['', null]);
    w8.console.warn = log; t8.destroy(); check('maker: a bar leaves nothing behind', h8.childElementCount, 0); if (env.done) env.done(w8);
  }

  check('maker: it leaves nothing behind', host.childElementCount, 0);
  if (w && env.done) env.done(w);
};
