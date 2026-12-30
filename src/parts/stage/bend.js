  /* ---- A picture that moves: the face on it is bent, and nothing is cut out or drawn over ----
     An `art` with a `face` says where the eyes, the mouth and the chin are on its picture. For every dot of the screen the program
     below asks where on the picture that dot comes from, now that the head has turned, the lids are down and the jaw has dropped.
     It works backwards on purpose: there are no triangles and no seams, and any style of picture will do. Only what the picture
     does not have, the inside of a mouth, is painted. */

  /* How far each mouth opens (1 is the most this jaw drops), how much wider or narrower it gets, how far its corners go up, and
     how much of the upper teeth shows. */
  const LIPS = {
    closed: [0, 0, 0, 0], smile: [0, .08, .3, 0], frown: [0, -.03, -.26, 0], small: [.3, -.03, 0, .25], open: [1, -.03, 0, .8], wide: [.45, .13, .1, 1], round: [.55, -.27, 0, 0], teeth: [.17, .04, 0, 1]
  };
  /* A bone: a piece of the picture that turns about the place where it is attached, softer towards there: an ear, a tail, a lock of
     hair, a hand. Each way of moving gives its turn in radians and how much longer it gets, from what is going on:
     c the channels, t the time, up which way is up, s a small memory of its own, dt. */
  const WAYS = {
    sways(c, t, up, s, dt) { const pull = c('head.turn') * .22 + c('head.tilt') * .25 + c('body.lean') * .2; s.v = num(s.v) + ((pull - num(s.x)) * 90 - num(s.v) * 5) * dt; s.x = num(s.x) + s.v * dt; return [(s.x - pull) * 1.5 + .045 * sin(t * 1.4 + s.n * 2), 0]; },
    twitches(c, t, up, s) { if (!(s.due >= 0)) s.due = t + 1 + s.n * 1.3; const k = (t - s.due) / .4; if (k > 1) s.due = t + 2.5 + 5 * abs(sin(t * 7.3 + s.n * 3)); return [k > 0 && k < 1 ? .2 * sin(PI * 2 * k) * (1 - k * .4) : 0, 0]; },
    bounces: (c, t, up, s) => [up * .16 * c('voice') + .02 * sin(t * 1.1 + s.n), .07 * c('voice')],
    wags(c, t, up, s, dt) { const glad = clamp(c('brows.lift') * 1.6 + c('voice')); s.x = num(s.x) + (glad - num(s.x)) * min(1, dt * 3); s.p = num(s.p) + dt * (3 + 11 * s.x); return [(.06 + .2 * s.x) * sin(s.p), 0]; },
    feels: (c, t, up) => { const mood = clamp(c('brows.lift') * .9 + min(0, c('brows.tilt')) * 1.5, -1, 1); return [up * .32 * mood, .1 * mood]; },
    waves: (c) => [.27 * c('wave'), 0],
    stays: () => [0, 0]
  };
  const BONES = 12;
  const SPEAKS = ['small', 'open', 'wide', 'round', 'teeth'];
  const EYES = 4;                          // as many as the program has room for

  const BEND_PLACE = `#version 300 es
in vec2 at; out vec2 spot; uniform mat3 view;
void main() { spot = (view * vec3(at, 1.0)).xy; gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0); }`;

  const BEND_PAINT = `#version 300 es
precision highp float;
in vec2 spot; out vec4 ink;
uniform sampler2D picture; uniform vec2 size; uniform float dot1, fine, alpha;
uniform vec4 head; uniform vec2 level; uniform vec2 neck; uniform vec4 pose; uniform vec3 body;
uniform int eyes; uniform vec4 eyeAt[${EYES}], eyeLid[${EYES}], eyeLook[${EYES}], brow[${EYES}], lid[${EYES}], lashes[${EYES}];
uniform int bones; uniform vec4 bone[${BONES}], boneNow[${BONES}];
uniform int lips; uniform vec4 mouthAt, mouthRest, mouthNow; uniform vec4 mouthMore; uniform vec3 inside, tongue; uniform vec4 teeth;

vec2 into(vec2 p, vec4 f) { vec2 d = p - f.xy; float w = dot(f.zw, f.zw); return vec2(dot(d, f.zw), dot(d, vec2(-f.w, f.z))) / w; }
vec2 outOf(vec2 q, vec4 f) { return f.xy + q.x * f.zw + q.y * vec2(-f.w, f.z); }
float fades(float from, float to, float v) { return 1.0 - smoothstep(from, to, v); }

/* How much of a point belongs to a bone: nothing at its root, all of it further out, and a soft edge around it. */
float held(vec2 q, float wide) { return smoothstep(-.1, .4, q.x) * fades(wide, wide * 1.9 + .1, abs(q.y)) * fades(1.05, 1.5, q.x); }
vec2 boneBack(vec2 p, int i) {
  vec2 q = into(p, bone[i]); vec4 b = boneNow[i]; float w = held(q, b.w), a = -b.x * w, c = cos(a), s = sin(a); q.x /= 1.0 + b.y * w; return outOf(vec2(q.x * c - q.y * s, q.x * s + q.y * c), bone[i]);
}

/* The head turns as something round does: what is near moves more than its outline, and the neck lets go of it slowly. */
vec2 headBack(vec2 p) {
  float low = smoothstep(0.0, head.w * 1.5, p.y - neck.y + head.w * .2);
  p.x -= body.x * (1.0 - p.y / size.y); p.y += body.y * low + body.z * low;
  vec2 d = p - head.xy, e = vec2(d.x * level.x + d.y * level.y, -d.x * level.y + d.y * level.x) / head.zw;
  float far = length(e), holds = fades(.75, 2.3, far) * (1.0 - low), loose = 1.0;
  for (int i = 0; i < bones; i++) loose *= 1.0 - boneNow[i].z * held(into(p, bone[i]), boneNow[i].w); holds *= loose;
  float a = -pose.z * holds, c = cos(a), s = sin(a); vec2 r = p - neck; p = neck + vec2(r.x * c - r.y * s, r.x * s + r.y * c);
  float near = sqrt(max(0.0, 1.0 - min(1.0, far * far * .72)));
  return p - pose.xy * (holds * .55 + near * near * loose);
}

vec4 over = vec4(0.0);                    // what is laid on the picture: the lid of a drawn eye

/* The skin above an eye comes down over it, and takes the lashes with it. A drawn eye gets a lid in the colour of its skin. */
vec2 eyeBack(vec2 p, int i) {
  vec4 f = eyeAt[i], cut = eyeLid[i], look = eyeLook[i], b = brow[i]; vec2 q = into(p, f); if (abs(q.x) > 2.4 || q.y < -3.4 || q.y > 2.4) return p;
  vec2 o = q - b.xy; float on = fades(.7, 2.0, abs(o.x)) * fades(.15, max(.5, abs(b.y) * .8), abs(o.y));
  q.y += (b.z + b.w * clamp(o.x, -1.3, 1.3)) * on;
  float t = clamp(q.x, -1.0, 1.0), arch = pow(1.0 - t * t, .7), up = -cut.x * arch, down = cut.y * arch, lash = .1 + cut.x * .1;
  float edge = mix(up, down * .92 + .02, cut.w), top = up - lash - cut.z * (.35 + .65 * arch), go = edge - up;
  if (lid[i].a > 0.0) {
    float soft = dot1 / length(f.zw), wide = .09 * smoothstep(0.0, .25, 1.0 - abs(q.x)) + .02, shown = smoothstep(.02, .12, cut.w) * step(abs(q.x), 1.0);
    float skin = shown * smoothstep(up - soft, up + soft, q.y) * fades(edge - soft, edge + soft, q.y), line = shown * fades(wide - soft, wide + soft, abs(q.y - edge));
    vec4 now = mix(vec4(lid[i].rgb * skin, skin), vec4(lashes[i].rgb, 1.0), line); over = now + over * (1.0 - now.a);
  } else if (abs(q.x) < 1.0 && go > 0.0) {
    /* With little skin above the eye there is nothing to pull down: then the skin below it is laid over it, the other way up. */
    bool thin = cut.z < (cut.x + cut.y) * .4;
    if (q.y > (thin ? up - lash : top) && q.y <= edge - lash) q.y = thin ? down + lash * 1.6 + (edge - lash - q.y) * .8 : top + (q.y - top) * (up - lash - top) / (edge - lash - top);
    else if (q.y > edge - lash && q.y < edge + lash * .35) q.y -= go;
  }
  if (abs(q.x) < 1.0 && q.y > up && q.y < down) { vec2 r = q - look.xy; float m = fades(.25, .95, length(r)) * arch; q -= look.zw * m; }
  return outOf(q, f);
}

void main() {
  vec2 p = headBack(spot); for (int i = 0; i < bones; i++) p = boneBack(p, i); for (int i = 0; i < eyes; i++) p = eyeBack(p, i);
  float gap = 0.0; vec3 hole = inside;
  if (lips > 0) {
    vec2 q = into(p, mouthAt); float soft = dot1 / length(mouthAt.zw);
    if (abs(q.x) < 3.2 && q.y > -2.6 && q.y < 5.5) {
      /* mouthRest: the opening on the picture itself (its upper and lower edge), the chin, the nose. mouthNow: drop, wider, corners, lift. */
      float near = fades(.9, 2.3, length(q * vec2(1.0, .8))) * fades(mouthRest.z * .3, mouthRest.z * .95, q.y); q.x /= 1.0 + mouthNow.y * near;
      q.y += mouthNow.z * near * smoothstep(.25, 1.05, abs(q.x)) * fades(1.0, 2.0, abs(q.x));
      float t = clamp(q.x, -1.0, 1.0), arch = sqrt(1.0 - t * t), bow = 1.0 - t * t, up0 = mouthRest.x * bow, down0 = mouthRest.y * bow, meet = mix(up0, down0, .4);
      float up = mix(up0, meet, mouthMore.x) - mouthNow.w * arch, down = mix(down0, meet, mouthMore.x) + mouthNow.x * arch, chin = mouthRest.z;
      if (q.y <= up) q.y += (up0 - up) * fades(0.0, mouthRest.w, up - q.y);
      else if (q.y >= down || abs(q.x) >= 1.0) {
        float under = max(0.0, q.y - down), wide = exp(-q.x * q.x / 3.4), jaw = mix(arch, wide, smoothstep(0.0, chin * .7, under));
        float go = mouthNow.x * jaw + (mix(down0, meet, mouthMore.x) - down0) * fades(0.0, chin, under);
        q.y -= go * fades(chin * .75, chin * 2.1 + mouthNow.x, under);
      } else {
        float room = down - up, own = down0 - up0, y = q.y - up;
        gap = smoothstep(0.0, soft * 1.5, y) * smoothstep(0.0, soft * 1.5, down - q.y) * smoothstep(0.0, soft * 2.0, 1.0 - abs(q.x));
        float shade = smoothstep(0.0, .16, y) * smoothstep(0.0, .12, down - q.y), lick = mouthMore.z * bow, curl = length(vec2(q.x / .72, (down - q.y) / max(.05, lick)));
        hole = inside * (.55 + .45 * shade); hole = mix(hole, tongue * (.72 + .28 * smoothstep(0.0, .5, 1.0 - curl)), fades(1.0 - soft * 4.0, 1.0, curl) * step(.02, lick));
        float bite = mouthMore.y * (.75 + .25 * bow); hole = mix(hole, teeth.rgb * (.74 + .26 * smoothstep(0.0, .14, y)) * (1.0 - .35 * t * t), teeth.a * fades(bite - soft * 2.0, bite + soft, y) * fades(.8, .98, abs(q.x)) * step(.02, bite));
        q.y = y < own ? up0 + y : y;
        if (own > .05 && mouthMore.w > 0.0) gap *= smoothstep(own * .8, own, y);                    // teeth and tongue the picture has itself
      }
    }
    p = outOf(q, mouthAt);
  }
  vec4 got = textureLod(picture, p / size, fine); got.rgb = over.rgb * got.a + got.rgb * (1.0 - over.a); ink = vec4(mix(got.rgb, hole * got.a, gap), got.a) * alpha;
}`;

  /* One hidden canvas draws every face on the page; a browser gives only a few of these. */
  let bench = null;
  function bender() {
    if (bench && !bench.gl.isContextLost()) return bench; if (bench && bench.waits) return null;
    const canvas = canvasOf(16, 16), gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) throw flaw('canvas', 'this browser cannot move a picture');
    const compile = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw flaw('canvas', 'the face program: ' + gl.getShaderInfoLog(s)); return s; };
    const program = gl.createProgram(); gl.attachShader(program, compile(gl.VERTEX_SHADER, BEND_PLACE)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, BEND_PAINT)); gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const at = gl.getAttribLocation(program, 'at'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const places = new Map(), place = (name) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name)); return places.get(name); };
    const mine = bench = { canvas, gl, place, skins: new WeakMap(), waits: false };
    /* The browser may take the graphics card away for a while: then faces stand still, and go on when it is back. */
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); mine.waits = true; }); canvas.addEventListener('webglcontextrestored', () => { if (bench === mine) bench = null; });
    return mine;
  }
  function skinOf({ gl, skins }, image) {
    let skin = skins.get(image); if (skin) { gl.bindTexture(gl.TEXTURE_2D, skin); return; }
    skin = gl.createTexture(); skins.set(image, skin); gl.bindTexture(gl.TEXTURE_2D, skin); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  }

  /* The card keeps a copy of each picture. It is given back when a character goes; if it is drawn again, it is copied again. */
  function forget(image) { const skin = bench && bench.skins.get(image); if (skin) { bench.gl.deleteTexture(skin); bench.skins.delete(image); } }

  /* What a bent face can do, by the names of the channels. */
  const bends = (f) => ['head.turn', 'head.tilt', 'head.nod', 'body.lean', 'body.rise', 'breath'].concat(f.bones.length ? ['wave', 'voice'] : [], f.eyes.length ? ['eyes.x', 'eyes.y', 'lids', 'wink', 'brows.lift', 'brows.tilt'] : [], f.mouth ? ['voice'] : []);

  /* bend(art, size): one face. pose(moment, dt) works out its numbers and gives a word for them, so that nothing is drawn twice;
     paint(ctx, image, W, base, alpha) draws it. Mouths flow into each other here: one picture, one mouth, no swapping. */
  function bend(art, size) {
    const f = art.face, long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), h = f.head, set = {}, shares = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
    /* The frame of a feature: its middle, and half its width as an arrow. Measured in it, 1 is half an eye or half a mouth. */
    const frame = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / 2, (b[1] - a[1]) / 2];
    const inFrame = (p, r) => { const w = r[2] * r[2] + r[3] * r[3], x = p[0] - r[0], y = p[1] - r[1]; return [(x * r[2] + y * r[3]) / w, (y * r[2] - x * r[3]) / w]; };
    const eyes = f.eyes.map((e) => { const at = frame(e.from, e.to), up = max(.06, -inFrame(e.up, at)[1]), down = max(.06, inFrame(e.down, at)[1]), brow = e.brow ? inFrame(e.brow, at) : [0, -up - 1]; return { at, up, down, brow, iris: e.iris ? inFrame(e.iris, at) : [0, 0], reach: clamp(-brow[1] - up - .25, .08, 1.1), side: at[0] < h.x ? -1 : 1, lid: e.lid ? shares(e.lid).concat(1) : [0, 0, 0, 0], lash: shares(e.lash).concat(1) }; });
    const m = f.mouth, at = m && frame(m.from, m.to), wide = m && long(m.from, m.to) / 2, chin = m && max(.35, inFrame(m.chin, at)[1] - inFrame(m.bottom, at)[1]), rest = m && [inFrame(m.top, at)[1], max(inFrame(m.top, at)[1], inFrame(m.bottom, at)[1])], open = m && rest[1] - rest[0] > .06;
    const most = m && min(.82, chin * .5) * m.open, turn = h.turn * PI / 180;
    /* A mouth from ear to ear has nowhere to go: it gets little wider or rounder. */
    const narrow = m ? clamp((.8 - wide * 2 / h.w) / .4, .12, 1) : 1;
    const bones = f.bones.map((b, n) => ({ at: [b.at[0], b.at[1], b.tip[0] - b.at[0], b.tip[1] - b.at[1]], wide: b.wide / long(b.at, b.tip), way: WAYS[b.how], pin: b.how === 'stays' ? 1 : 0, mind: { n }, now: [0, 0],
      up: abs(b.tip[0] - b.at[0]) > long(b.at, b.tip) * .25 ? (b.tip[0] > b.at[0] ? -1 : 1) : b.at[0] < h.x ? 1 : -1 }));
    let now = null, spoke = 0, time = 0;

    return {
      reset() { now = null; spoke = 0; },
      pose(moment, dt) {
        const c = moment.ch, v = (k) => num(c[k]), to = (own(LIPS, moment.mouth) ? LIPS[moment.mouth] : LIPS.closed).slice(), loud = moment.mouth === 'open' || moment.mouth === 'wide' ? .72 + .4 * v('voice') : 1; to[0] *= loud;
        /* A mouth that is open on the picture stays so while it is quiet, and has to close now and then to speak. */
        spoke = SPEAKS.indexOf(moment.mouth) >= 0 ? 1 : max(0, spoke - max(0, dt) * 2); to.push(open && to[0] < .3 ? (1 - to[0] / .3) * .85 * spoke : 0);
        to[1] *= narrow; to[2] *= .35 + .65 * narrow;
        const quick = now && dt > 0 ? 1 - exp(-dt / .038) : now ? 0 : 1; now = now ? now.map((a, i) => a + (to[i] - a) * quick) : to;
        set.pose = [v('head.turn') * h.w * .085, v('head.nod') * h.h * .06, v('head.tilt') * .1, 0]; set.body = [v('body.lean') * h.w * .05, v('body.rise') * h.h * .025, v('breath') * h.h * .013];
        set.lids = v('lids'); set.wink = max(set.lids, v('wink')); set.look = [v('eyes.x'), v('eyes.y')]; set.brow = [v('brows.lift'), v('brows.tilt')];
        time += max(0, dt); bones.forEach((b) => { if (!moment.still || b.way === WAYS.feels) b.now = b.way(v, time, b.up, b.mind, clamp(dt, 0, .05)); });
        return JSON.stringify([bones.map((b) => b.now), now, set.pose, set.body, set.lids, set.wink, set.look, set.brow].flat(2).map((n) => round(n * 400)));
      },
      paint(ctx, image, W, base, alpha) {
        const b = bender(); if (!b) return;
        const { gl, canvas, place } = b, det = base[0] * base[3] - base[1] * base[2], i = [base[3] / det, -base[1] / det, -base[2] / det, base[0] / det], back = (x, y) => [i[0] * (x - base[4]) + i[2] * (y - base[5]), i[1] * (x - base[4]) + i[3] * (y - base[5])];
        const o = back(0, 0), x = back(W, 0), y = back(0, W), dot = long(o, x) / W, put = (kind, name, ...value) => gl['uniform' + kind](place(name), ...value), all = (name, list, most = EYES) => gl.uniform4fv(place(name), new Float32Array(most * 4).map((_, k) => list[floor(k / 4)] ? list[floor(k / 4)][k % 4] : 0));
        if (canvas.width < W) canvas.width = canvas.height = W;
        gl.viewport(0, canvas.height - W, W, W); gl.disable(gl.BLEND); skinOf(b, image);
        gl.uniformMatrix3fv(place('view'), false, [x[0] - o[0], x[1] - o[1], 0, y[0] - o[0], y[1] - o[1], 0, o[0], o[1], 1]);
        put('2f', 'size', size[0], size[1]); put('1f', 'dot1', dot); put('1f', 'fine', max(0, Math.log2(dot * image.naturalWidth / size[0]))); put('1f', 'alpha', alpha);
        put('4f', 'head', h.x, h.y, h.w / 2, h.h / 2); put('2f', 'level', cos(turn), sin(turn)); put('2f', 'neck', f.neck[0], f.neck[1]); put('4f', 'pose', ...set.pose); put('3f', 'body', ...set.body);
        put('1i', 'bones', bones.length); all('bone', bones.map((b) => b.at), BONES); all('boneNow', bones.map((b) => [b.now[0], b.now[1], b.pin, b.wide]), BONES);
        put('1i', 'eyes', eyes.length); all('eyeAt', eyes.map((e) => e.at)); all('eyeLid', eyes.map((e) => [e.up, e.down, e.reach, e.side > 0 && eyes.length > 1 ? set.wink : set.lids])); all('eyeLook', eyes.map((e) => [e.iris[0], e.iris[1], set.look[0] * .24, set.look[1] * min(.16, (e.up + e.down) * .2)]));
        all('brow', eyes.map((e) => [e.brow[0], e.brow[1], set.brow[0] * .22, set.brow[1] * .16 * e.side]));
        all('lid', eyes.map((e) => e.lid)); all('lashes', eyes.map((e) => e.lash));
        put('1i', 'lips', m ? 1 : 0);
        if (m) {
          const drop = now[0] * most, room = drop + (rest[1] - rest[0]);
          put('4f', 'mouthAt', ...at); put('4f', 'mouthRest', rest[0], rest[1], chin, clamp(m.nose, .25, 1.4)); put('4f', 'mouthNow', drop * .82, now[1], now[2], drop * .18);
          put('4f', 'mouthMore', now[4], min(.19, room * .3) * now[3], min(.5, room * .42), open ? 1 : 0);
          put('3f', 'inside', ...shares(m.inside)); put('3f', 'tongue', ...shares(m.tongue)); put('4f', 'teeth', ...shares(m.teeth || m.inside), m.teeth ? 1 : 0);
        }
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(canvas, 0, 0, W, W, 0, 0, W, W); ctx.restore();
      }
    };
  }
