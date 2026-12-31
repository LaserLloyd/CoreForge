  /* ---- The face ---- */

  const canvasOf = (w, h) => { const c = global.document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); };
  /* A turned square of the picture as numbers from `low` to 1. box: { x, y, size, turn } with x, y its middle. */
  function crop(picture, box, n, low) {
    const g = canvasOf(n, n), s = n / box.size; g.imageSmoothingQuality = 'high'; g.translate(n / 2, n / 2); g.scale(s, s); g.rotate(-box.turn); g.translate(-box.x, -box.y); g.drawImage(picture, 0, 0);
    const d = g.getImageData(0, 0, n, n).data, out = new Float32Array(n * n * 3); for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = low + d[i * 4 + c] / 255 * (1 - low); return out;
  }
  const back = (box, n, x, y) => { const u = (x / n - .5) * box.size, v = (y / n - .5) * box.size, c = cos(box.turn), s = sin(box.turn); return [box.x + u * c - v * s, box.y + u * s + v * c]; };

  const ANCHORS = []; [[16, 2], [8, 6]].forEach(([n, each]) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let k = 0; k < each; k++) ANCHORS.push([(x + .5) / n, (y + .5) / n]); });
  /* The faces in one view of the picture that are surer than `least`. */
  async function detect(model, picture, view, least) {
    const [boxes, scores] = await run(model, crop(picture, view, 128, -1)), list = [];
    for (let i = 0; i < 896; i++) { const score = 1 / (1 + exp(-scores[i])); if (score > least) { const a = ANCHORS[i], at = (k) => back(view, 128, boxes[i * 16 + k] + a[0] * 128, boxes[i * 16 + k + 1] + a[1] * 128); list.push(Object.assign(faceAt(score, [at(4), at(6), at(8), at(10)]), { box: { middle: at(0), size: boxes[i * 16 + 2] / 128 * view.size } })); } }
    return apart(list);
  }
  /* The numbers of the points that matter here, of the 478 the model gives. */
  const POINTS = {
    eyeL: { from: 33, to: 133, up: [160, 159, 158], down: [144, 145, 153], iris: 468 }, eyeR: { from: 362, to: 263, up: [385, 386, 387], down: [380, 374, 373], iris: 473 },
    browL: [70, 63, 105, 66, 107], browR: [336, 296, 334, 293, 300], mouth: { from: 61, to: 291, inFrom: 78, inTo: 308, top: 13, bottom: 14, above: 0, below: 17 }, chin: 152, top: 10, nose: 4, left: 234, right: 454
  };
  function describe(points) {
    const p = (i) => points[i], mean = (l) => [0, 1].map((k) => l.reduce((s, i) => s + points[i][k], 0) / l.length), eye = (e) => ({ from: p(e.from), to: p(e.to), up: mean(e.up), down: mean(e.down), iris: p(e.iris) }), m = POINTS.mouth;
    return { eyeL: eye(POINTS.eyeL), eyeR: eye(POINTS.eyeR), browL: POINTS.browL.map(p), browR: POINTS.browR.map(p), mouth: { from: p(m.from), to: p(m.to), top: p(m.top), bottom: p(m.bottom), above: p(m.above), below: p(m.below) }, chin: p(POINTS.chin), top: p(POINTS.top), nose: p(POINTS.nose), left: p(POINTS.left), right: p(POINTS.right) };
  }
  const roi = (points) => { const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]), a = points[33], b = points[263]; return { x: (min(...xs) + max(...xs)) / 2, y: (min(...ys) + max(...ys)) / 2, size: max(max(...xs) - min(...xs), max(...ys) - min(...ys)) * 1.5, turn: atan2(b[1] - a[1], b[0] - a[0]) }; };

  /* How the head is held, from the depth the model gives with each point: across the face from cheek to cheek, down it from brow to chin. */
  function held(p) {
    const deg = 180 / Math.PI, a = p[POINTS.left], b = p[POINTS.right], c = p[POINTS.top], d = p[POINTS.chin];
    return { turn: atan2(b[2] - a[2], hypot(b[0] - a[0], b[1] - a[1])) * -deg, nod: atan2(d[2] - c[2], hypot(d[0] - c[0], d[1] - c[1])) * deg, tilt: atan2(p[263][1] - p[33][1], p[263][0] - p[33][0]) * deg };
  }

  const FILES = { detector: 'face_detector.tflite', landmarks: 'face_landmarks_detector.tflite', background: 'selfie_segmenter.tflite', body: 'pose_landmarks_detector.tflite', petBox: 'pet_box.bin', petPoints: 'pet_points.bin' };
  /* The first model only has to have an idea; whether it is a face the second one says. A person who points at it is half of that. */
  const MAYBE = .12, SURE = .5, SHOWN = .4;
  /* Two answers about an animal are the same when they are less than this apart, in eye distances. */
  const ALIKE = .1;
  /* The first model is this sure of nearly every person, and of few animals. */
  const CLEAR = .8;
