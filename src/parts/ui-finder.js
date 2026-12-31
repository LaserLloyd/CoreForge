/* ui-finder.js: finds the face in a picture, in the browser: where the eyes, the brows, the mouth and the chin are, and what is
   background (optional part of ThemeForge; needs ui-components.js and the folder vendor/face-finder/ beside your own files).
   Directions: docs/parts/finder.md

     const finder = UIComponents.finder({ from: '/static/face-finder/', pets: '/static/pet-finder/' });
     const face = await finder.face(picture);          // null when there is none it knows
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-finder.js needs ui-components.js of the same release before it'); return; }
  if (UI.finder) return;
  const { abs, min, max, hypot, atan2, sin, cos, round, ceil, floor, exp } = Math;

  /*@include models*/

  /*@include face*/

  /*@include find*/

  function finder(options = {}) {
    if (!options.from) throw new Error('finder needs `from`: the address of your copy of vendor/face-finder/');
    const kept = {}, folder = (at) => new URL(at.replace(/\/?$/, '/'), global.document.baseURI), home = folder(options.from), pets = options.pets ? folder(options.pets) : null;
    /* Loaded when first asked for, and again if that failed. */
    const model = (name) => { if (!kept[name]) { kept[name] = global.fetch(new URL(FILES[name], name.startsWith('pet') ? pets : home)).then((r) => { if (!r.ok) throw new Error('the face finder could not be loaded (' + r.status + ')'); return r.arrayBuffer(); }).then(read); kept[name].catch(() => { delete kept[name]; }); } return kept[name]; };
    const sizeOf = (i) => [i.naturalWidth || i.width, i.naturalHeight || i.height];

    const flippedOf = (picture, w, h) => { const g = canvasOf(w, h); g.translate(w, 0); g.scale(-1, 1); g.drawImage(picture, 0, 0, w, h); return g.canvas; };

    /* The whole picture first, then with room around it for a face that fills it, then parts of it for a small one. */
    const views = (w, h) => { const big = max(w, h), small = min(w, h), all = [{ x: w / 2, y: h / 2, size: big, turn: 0 }, { x: w / 2, y: h / 2, size: big * 1.6, turn: 0 }]; [.3, .5, .7].forEach((v) => [.3, .5, .7].forEach((u) => all.push({ x: w * u, y: h * v, size: small * .6, turn: 0 }))); return all.concat([-.6, .6].map((turn) => ({ x: w / 2, y: h / 2, size: big * 1.2, turn }))); };
    const boxOf = ({ box: { middle, size }, points: [a, b] }) => ({ x: middle[0], y: middle[1], size: size * 1.5, turn: atan2(b[1] - a[1], b[0] - a[0]) });
    const pointsOf = (g) => [g.eyeL.iris, g.eyeR.iris, g.nose, half(g.mouth.from, g.mouth.to)];
    /* Two models say where a part is: the further apart they are, the less sure. */
    const surely = (score, off) => score * max(0, 1 - off * 2);
    /* Every face of a person in the picture. A closer look at its parts only when the whole shows no clear one, or several small ones. */
    async function everyone(picture, over) {
      const [w, h] = sizeOf(picture), detector = await model('detector'); let list = [];
      for (const view of [1, 1.3, 1.7, 2.4].map((k) => ({ x: w / 2, y: h / 2, size: max(w, h) * k, turn: 0 }))) { over(); list = list.concat(await detect(detector, picture, view, .3)); }
      const clear = () => apart(list).filter((f) => f.score > CLEAR && f.unit > max(w, h) * .09).length; if (!clear()) for (const view of parts(w, h, .62)) { over(); list = list.concat(await detect(detector, picture, view, .3)); }
      if (!clear()) for (const view of parts(w, h, .4)) { over(); list = list.concat(await detect(detector, picture, view, .4)); }
      if (!list.some((f) => f.score > .4)) for (const view of views(w, h).slice(-2)) { over(); list = list.concat(await detect(detector, picture, view, MAYBE)); }
      list = apart(list); const most = max(0, ...list.map((f) => f.score)); return ranked(list.filter((f) => f.score > min(.45, most * .7)), w, h);
    }
    /* The surest of some places that looked like a person's face: { score, angle, points of the features }. */
    async function landmarksAt(picture, boxes) {
      const landmarks = await model('landmarks'); let best = null;
      for (let box of boxes) {
        let score = 0, points = null;
        for (let pass = 0; pass < 3; pass++) {                                                       // each look is taken from where the one before found the face
          const [flat, sure] = await run(landmarks, crop(picture, box, 256, 0)), size = box.size; score = 1 / (1 + exp(-sure[0]));
          points = Array.from({ length: 478 }, (_, i) => back(box, 256, flat[i * 3], flat[i * 3 + 1]).concat(flat[i * 3 + 2] / 256 * size)); box = roi(points); if (pass && score > .99) break;
        }
        if (!best || score > best.score) best = { score, points }; if (score > .99) break;
      }
      return best && Object.assign({ score: best.score, angle: held(best.points) }, describe(best.points.map((p) => p.slice(0, 2))));
    }

    return {
      /* The main face of a person: what face() says, or, straight from the side, only { side, eyes: [one], mouth, nose }. With it: `hidden` ('left' or 'right': the eye that cannot be seen, or ''),
         `sure` { eyes, mouth }, and `all`: every face there is, as { at, size, score, main }. `at`, a point, asks for the face there
         instead of the main one. Null when there is none it knows. */
      async find(picture, { at, signal } = {}) {
        const over = () => { if (signal && signal.aborted) throw signal.reason; }, [w, h] = sizeOf(picture), list = await everyone(picture, over); if (at) list.sort((a, b) => gap(a.middle, at) - gap(b.middle, at));
        const most = list[0] && list[0].score;
        /* The others of a picture: what the first model only half believes in has to be a face for the second one too, else clothes and hands are offered as faces. */
        const real = async (l, f) => { const out = []; for (const x of l) { if (x !== f && x.score < CLEAR) { over(); const y = x.score > f.score * .7 && await landmarksAt(picture, [boxOf(x)]); if (!y || y.score < SURE || gap(pointsOf(y)[MOUTH], x.points[MOUTH]) > x.unit * .8) continue; } out.push({ at: x.middle, size: x.unit, score: x.score, main: x === f }); } return out; };
        for (const f of list.slice(0, at ? 1 : 8)) {
          over(); const got = await landmarksAt(picture, [boxOf(f)]), mine = got && pointsOf(got), all = () => real(list, f);
          const off = (k) => (mine ? gap(mine[k], f.points[k]) / f.unit : 9), far = max(off(EYE1), off(EYE2), off(MOUTH));
          if (got && got.score >= (f.score > CLEAR ? SHOWN : .95) && far < 2) {
            const own = turned(mine), gone = own >= 0 || got.score > .9 ? own : turned(f.points);
            return Object.assign(got, { seen: f.score, hidden: gone < 0 ? '' : gone === EYE1 ? 'left' : 'right', sure: { eyes: [EYE1, EYE2].map((k) => surely(got.score, off(k))), mouth: surely(got.score, off(MOUTH)) }, all: await all() });
          }
          /* From the side the second model often knows nothing; the first still says where the eye and the mouth are. */
          const way = f.score > CLEAR ? sideways(f.points) : 0;
          if (way) { const eye = f.points[way < 0 ? EYE2 : EYE1], mouth = f.points[MOUTH]; return { score: f.score * .7, seen: f.score, side: way < 0 ? 'left' : 'right', eyes: [eye], mouth, nose: f.points[NOSE], hidden: way < 0 ? 'left' : 'right', angle: { turn: way * 80, nod: null, tilt: null }, sure: { eyes: [f.score * .7], mouth: f.score * .6 }, all: await all() }; }
          if (f.score < most * .6) break;
        }
        return null;
      },
      /* { score, points of the features }, in dots of the picture, or null when there is no face it knows. `hint` says where to
         look when a person has shown it: { eyes: [[x, y], [x, y]], mouth: [x, y] }. */
      async face(picture, hint) {
        let boxes, seen = 1;                       // seen: how much it looked like a face at first sight
        if (hint) { const [a, b] = hint.eyes, m = hint.mouth, x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; boxes = [{ x: x + (m[0] - x) * .45, y: y + (m[1] - y) * .45, size: max(hypot(m[0] - x, m[1] - y) * 3.3, hypot(b[0] - a[0], b[1] - a[1]) * 3), turn: atan2(b[1] - a[1], b[0] - a[0]) }]; }
        else {
          const [w, h] = sizeOf(picture), detector = await model('detector'), all = [];
          for (const view of views(w, h)) { const got = (await detect(detector, picture, view, MAYBE))[0]; if (got) all.push(got); if (got && got.score > .8) break; }
          seen = max(0, ...all.map((x) => x.score)); boxes = all.sort((x, y) => y.score - x.score).slice(0, 3).map(boxOf);
        }
        const best = await landmarksAt(picture, boxes); return best && best.score >= (hint ? SHOWN : SURE) ? Object.assign(best, { seen }) : null;
      },
      /* A cat's face, or one that is built like it (many foxes, rabbits, monsters): { eyes, mouth, ears, agree }, or null. The model
         always answers, so it is asked twice, the second time with the picture the other way round: where it knows what it sees, both
         answers are the same. `agree` is how far they are apart, in eye distances. */
      async pet(picture) {
        if (!pets) return null; const [w, h] = sizeOf(picture), boxes = await model('petBox'), points = await model('petPoints'), side = max(w, h);
        const ask = async (image) => {
          const [b] = await run(boxes, crop(image, { x: w / 2, y: h / 2, size: side, turn: 0 }, 224, -1)), k = side / 224, at = (x, y) => [(x - 112) * k + w / 2, (y - 112) * k + h / 2], [x1, y1] = at(b[0], b[1]), [x2, y2] = at(b[2], b[3]);
          const box = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, size: max(x2 - x1, y2 - y1) * 1.2, turn: 0 }, [q] = await run(points, crop(image, box, 224, -1)); return [0, 1, 2, 3, 4].map((i) => back(box, 224, q[i * 2], q[i * 2 + 1]));
        };
        const one = await ask(picture), other = (await ask(flippedOf(picture, w, h))).map(([x, y]) => [w - x, y]), two = [other[1], other[0], other[2], other[4], other[3]], apart = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
        const agree = max(...[0, 1, 2].map((i) => apart(one[i], two[i]))) / apart(one[0], one[1]), mid = one.map((a, i) => [(a[0] + two[i][0]) / 2, (a[1] + two[i][1]) / 2]);
        if (agree >= ALIKE) return null;
        /* What it calls the mouth lies just under the nose; the lips are a little further down. */
        const wide = apart(mid[0], mid[1]), down = [-(mid[1][1] - mid[0][1]) / wide, (mid[1][0] - mid[0][0]) / wide]; return { eyes: [mid[0], mid[1]], mouth: mid[2].map((v, k) => v + down[k] * wide * .16), nose: mid[2], ears: [mid[3], mid[4]], agree };
      },
      /* The arms of someone whose face is known: [{ elbow, hand }] in dots of the picture, for each that can be seen. Two looks: the
         first where a body with that face should be, the second where the first one found it. Then the same with the picture the other way round: an arm that is
         hidden is guessed, and guessed elsewhere there. Only what both see, at the same place, is an arm. */
      async body(picture, face) {
        const [w, h] = sizeOf(picture), body = await model('body'), high = hypot(face.chin[0] - face.top[0], face.chin[1] - face.top[1]), dx = (face.chin[0] - face.top[0]) / high, dy = (face.chin[1] - face.top[1]) / high;
        const look = async (image, x, way) => {
          let points = null, sure = 0, box = { x: x + way * dx * high * 2.6, y: face.nose[1] + dy * high * 2.6, size: high * 9, turn: atan2(-way * dx, dy) };
          for (let pass = 0; pass < 2; pass++) {
            const [flat, there] = await run(body, crop(image, box, 256, 0)); sure = there[0]; points = Array.from({ length: 39 }, (_, i) => ({ at: back(box, 256, flat[i * 5], flat[i * 5 + 1]), seen: 1 / (1 + exp(-flat[i * 5 + 3])) }));
            const hip = points[33].at, far = points[34].at; box = { x: hip[0], y: hip[1], size: hypot(far[0] - hip[0], far[1] - hip[1]) * 2.5, turn: box.turn };
          }
          return sure < SURE ? null : points;
        };
        const one = await look(picture, face.nose[0], 1), two = one && await look(flippedOf(picture, w, h), w - face.nose[0], -1); if (!two) return [];
        /* left and right change places in the other picture */
        const both = (i) => { const a = one[i], b = two[i % 2 ? i + 1 : i - 1], x = w - b.at[0], at = [(a.at[0] + x) / 2, (a.at[1] + b.at[1]) / 2]; return min(a.seen, b.seen) > .75 && hypot(a.at[0] - x, a.at[1] - b.at[1]) < high * .25 && at[0] > 0 && at[1] > 0 && at[0] < w && at[1] < h ? at : null; };
        return [[14, 16, 20], [13, 15, 19]].map(([a, b, c]) => { const hand = both(b); return { elbow: both(a), hand: hand && (both(c) || hand) }; }).filter((x) => x.elbow && x.hand);
      },
      /* { size, data }: for each point of a square laid over the whole picture, how surely it is a person, 0 to 1. */
      async person(picture) {
        const [w, h] = sizeOf(picture), n = 256, model256 = await model('background'), look = async (x, y, wide, high) => { const g = canvasOf(n, n); g.imageSmoothingQuality = 'high'; g.drawImage(picture, x, y, wide, high, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, data = new Float32Array(n * n * 3); for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) data[i * 3 + c] = d[i * 4 + c] / 255; return (await run(model256, data))[0]; };
        const all = await look(0, 0, w, h), side = min(w, h), long = max(w, h); if (long < side * 1.25) return { size: n, data: all };
        /* The model knows squares: a tall picture pressed into one loses hands and hair. So squares along it are looked at too, and each point has the surest answer. */
        const N = n * 2, out = new Float32Array(N * N), at = (a, u, v) => { const x = min(n - 1.001, max(0, u * n - .5)), y = min(n - 1.001, max(0, v * n - .5)), i = floor(x), j = floor(y), p = x - i, q = y - j, k = j * n + i; return (a[k] * (1 - p) + a[k + 1] * p) * (1 - q) + (a[k + n] * (1 - p) + a[k + n + 1] * p) * q; };
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) out[y * N + x] = at(all, (x + .5) / N, (y + .5) / N);
        const many = ceil((long - side * .4) / (side * .6)); for (let i = 0; i < many; i++) {
          const off = i * (long - side) / (many - 1), x0 = w > h ? off : 0, y0 = h > w ? off : 0, a = await look(x0, y0, side, side);
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = ((x + .5) / N * w - x0) / side, v = ((y + .5) / N * h - y0) / side; if (u < 0 || v < 0 || u > 1 || v > 1) continue; const s = at(a, u, v), k = y * N + x; if (s > out[k]) out[k] = s; }
        }
        return { size: N, data: out };
      }
    };
  }

  UI.finder = Object.assign(finder, { create: finder });
  UI.finder.sums = { parse, read, run, widen, RUN };
  UI.part('finder', /*@version*/'', false);
})(typeof window !== 'undefined' ? window : globalThis);
