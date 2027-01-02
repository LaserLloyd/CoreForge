  /* ---- The program on the graphics card that bends a picture ----
     For every dot of the screen it asks where on the picture that dot comes from, now that the head has turned, the lids are down and
     the jaw has dropped. It works backwards on purpose: there are no triangles and no seams, and any style of picture will do.

     main() goes through the layers, bottom first: the picture itself, a whole other face (a look, or the head turned), a picture of the mouth.
     All of them go the same way, each from its own geometry to the one of the moment, so their eyes and lips lie on each other while one
     fades into the next. A take was drawn to lie on the picture as it rests. So under a take the picture is laid once more and moves with it, as
     if they were one picture; layers that belong together so are a group, and one whole group fades into the next. Names: `own` is where something is on the layer's picture, `to` where it is now.

       spot → headBack() → glide() → boneBack() → eyeBack() → mouthBack() → a colour of the picture
              the pose     from face  ears, tails   brows,      lips, jaw;
                           to face                  lids, gaze  paints the inside of a mouth where the picture has none

     Most pictures need little of this, and what a program could do costs time even where it does nothing. So the text is translated in kinds (MODES), and each
     drawing takes the smallest that will do: one picture that is bent; a played frame, a turned head or a flat picture that lies over what is there already,
     each only within its own box; and all of it in one, for takes and for pieces.

     A feature is measured in its own frame: 0 is its middle, 1 is half an eye or half a mouth to the right, y goes down. */

  const EYES = 4, LAYERS = 8, MARKS = 24;                          // as many as the program has room for

  /* How much light and shade show on a soft part where it comes forward or is pressed in (bodies.js). 0: none. */
  const RELIEF = .3;

  const BEND_PLACE = `#version 300 es
in vec2 at; out vec2 spot; uniform mat3 view; uniform vec2 push;
void main() { spot = (view * vec3(at, 1.0)).xy - push; gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0); }`;

  const MODES = { all: 0, one: 1, frame: 2, side: 3, flat: 4 };
  const BEND_PAINT = `precision highp float;
in vec2 spot; out vec4 ink; uniform vec2 push;
uniform float dot1, alpha;                                          // one dot of the screen, in the units of the picture
uniform int layers; uniform sampler2D picture0, picture1, picture2, picture3, shut, figure; uniform float still;            // figure: white where the person is; still: 1 when there is such a sheet
uniform ivec4 kind[${LAYERS}]; uniform vec4 part;                   // kind: 0 the picture, 1 a face, 2 a mouth; which of the pictures; its group; 1 goes with the face, 2 lies under a mouth. part: how much of a group is seen
uniform sampler2D sheet0, sheet1, sheet2; uniform vec4 cells[6], mixes[3], eyes1, eyes2; uniform vec2 eyesMix, border; uniform float between;      // frames: the mouth (0), the lids (1), a mood (2), two cells of each sheet, how much of each; between: where one eye ends and the other begins
uniform vec4 box[${LAYERS}], how[${LAYERS}];      // where it lies; how: opacity, detail, soft edge, 1 for a head on a cut-out
uniform vec4 head; uniform vec2 level, neck; uniform vec4 pose; uniform vec4 body; uniform vec2 size;
uniform int marks; uniform float reach; uniform vec4 mark[${MARKS}], markGo[${MARKS}];
uniform sampler2D sides; uniform vec4 turnCell, lies; uniform vec2 liesAt;      // the whole figure from another side; and where its soft parts are on the picture (turned.js)
uniform int bones, cut; uniform sampler2D pieces; uniform vec4 pieceAt[${BONES}], pieceFrom[${BONES}];      // from cut on a bone moves a piece that is cut out of the picture and lies on it: where on the picture, and where on the sheet
uniform vec4 bone[${BONES}], boneNow[${BONES}]; uniform vec4 boneMore[${BONES}];      // more: how much further the tip has turned; how wide it is to the other side; where the soft edge ends on either
uniform int softs; uniform highp sampler2D shifts, heights; uniform float relief; uniform highp sampler2D layered; uniform float parted; uniform int dents; uniform vec4 dentAt[${MARKED}], dentIn[${MARKED}], dentWay[${MARKED}]; uniform int rides; uniform vec4 rideNow[${RIDES}], rideGo[${RIDES}];      // where soft regions are now (deform.js), and how much lighter each place of them is for that; relief: 0 when there is none
uniform int eyes; uniform vec4 eyeAt[${EYES * 2}], eyeLid[${EYES * 2}], eyeLook[${EYES * 2}], brow[${EYES * 2}], shutLine[${EYES}], shutSpan[${EYES}];
uniform int lips; uniform vec4 mouthAt[${LAYERS}], ownPlace[${LAYERS}], ownEdge[${LAYERS}], toPlace, toEdge, mouthMore, paint; uniform float seam[${SEAMS}]; uniform vec2 ends; uniform vec4 ownAll[${LAYERS * 4}]; uniform vec3 inside, tongue; uniform vec4 teeth;

vec2 into(vec2 p, vec4 f) { vec2 d = p - f.xy; float w = dot(f.zw, f.zw); return vec2(dot(d, f.zw), dot(d, vec2(-f.w, f.z))) / w; }
vec2 outOf(vec2 q, vec4 f) { return f.xy + q.x * f.zw + q.y * vec2(-f.w, f.z); }
vec2 turned(vec2 q, float a) { float c = cos(a), s = sin(a); return vec2(q.x * c - q.y * s, q.x * s + q.y * c); }
float fades(float from, float to, float v) { return 1.0 - smoothstep(from, to, v); }
/* A frame of a sheet. q: 0 to 1 over the frame. */
vec4 frameOf(int s, vec4 c, vec2 q, float d) { vec2 uv = c.xy + clamp(q, .002, .998) * c.zw; return s == 0 ? textureLod(sheet0, uv, d) : s == 1 ? textureLod(sheet1, uv, d) : textureLod(sheet2, uv, d); }
float grey(vec3 c) { return dot(c, vec3(.3, .59, .11)); }

vec4 seen(int l, vec2 p) {
  vec2 uv = (p - box[l].xy) / box[l].zw; float d = how[l].y;
#if MODE == 1
  const int n = 0;
#else
  int n = kind[l].y;
#endif
  vec4 c = n == 0 ? textureLod(picture0, uv, d) : n == 1 ? textureLod(picture1, uv, d) : n == 2 ? textureLod(picture2, uv, d) : textureLod(picture3, uv, d);
  /* A picture that lies on another one ends where its box does, except where that is the rim of the whole: small it is seen so coarsely that its last row is not clear, and would be drawn on and on.
     That goes only as far as the picture itself: a view that reaches past it shows nothing there. */
  if (n == 0) { vec2 lo = box[l].xy, hi = lo + box[l].zw, at = spot + push; return any(lessThan(p, lo - 1e6 * step(lo, vec2(.5)) * step(0.0, at))) || any(greaterThan(p, hi + 1e6 * step(size - .5, hi) * step(at, size))) ? vec4(0.0) : c; }
  vec2 rim = smoothstep(vec2(0.0), vec2(how[l].z), min(uv, 1.0 - uv)); return c * rim.x * rim.y;
}

/* How much of a point belongs to a bone: nothing at its root, all of it further out, and a soft edge around it. */
float held(vec2 q, float wide, vec4 m) { return smoothstep(-.1, .4, q.x) * (q.y < 0.0 ? fades(wide, m.z, -q.y) : fades(m.y, m.w, q.y)) * fades(1.05, 1.5, q.x); }
vec2 boneBack(vec2 p, int i) {
  vec2 q = into(p, bone[i]); vec4 b = boneNow[i]; float w = held(q, b.w, boneMore[i]); q.x /= 1.0 + b.y * w; return outOf(turned(q, -(b.x + boneMore[i].x * q.x) * w), bone[i]);
}

float lift = 0.0;                                                   // how much lighter the dot is because it has come forward or leans to the light
/* Between the places of the two small sheets it goes on without a kink (cubic B-spline from four looks; Sigg and Hadwiger, GPU Gems 2, 2005), else a line bends at every one of them. */
vec4 layer(vec2 p) { return textureLod(layered, p / size, 0.0); }
vec2 rise(vec2 p, int n) { vec2 e = vec2(3.0, 0.0); return normalize(vec2(layer(p + e.xy)[n] - layer(p - e.xy)[n], layer(p + e.yx)[n] - layer(p - e.yx)[n]) + 1e-5); }
/* What does not bend: stiff pieces lie on top, then what is before the soft parts, then these, then what is behind them. go: where the soft part would be looked
   up. A place whose source lies under something else takes the nearest that does not, so an arm or a waistband is never drawn out; but the outline of the soft part (the 7 dots along what is
   behind it) stays its own where a hand touches it. */
vec2 parts(vec2 p, vec2 go) {
  for (int i = 0; i < rides; i++) { vec4 r = rideNow[i]; vec2 q = r.xy + turned(p - r.xy - rideGo[i].xy, -r.z); if (layer(q).z < 0.0 && int(texelFetch(layered, ivec2(clamp(q / size, 0.0, .9999) * vec2(textureSize(layered, 0))), 0).w + .5) == i + 1) { lift = 0.0; return q; } }
  vec4 here = layer(p); if (here.x < 0.0) { lift = 0.0; return here.z < 3.0 ? p + rise(p, 2) * (3.0 - here.z) : p; }
  vec4 there = layer(go); if (there.y < 0.0) { lift = 0.0; return here.y < 0.0 ? p : p - rise(p, 1) * (here.y + 3.0); }
  for (int i = 0; i < 2; i++) { if (there.x < 0.0 && there.y > 7.0) { go += rise(go, 0) * (3.0 - there.x); there = layer(go); } if (there.z < 0.0) { go += rise(go, 2) * (3.0 - there.z); there = layer(go); } }
  return go;
}
/* The shade of a touch: one soft shade where the surface is pressed in, a little to the side the light comes from (above), as deep as the dent is now and gone with
   it. The dent itself is in the shifts. It stays in the part, and on what it was laid on: from cloth to skin it does not go. */
float shade(int l, vec2 p, vec4 got) {
  float all = 0.0; vec3 c = got.rgb / max(dot(got.rgb, vec3(1.0)), .02);
  for (int i = 0; i < dents; i++) {
    vec2 d = p - dentAt[i].xy + vec2(.1, .28) * dentAt[i].z, o = p - dentIn[i].xy; float r = dentAt[i].z, a = min(dentAt[i].w, 1.0) * (1.0 - smoothstep(.2, 1.7, length(d) / r)) * (1.0 - smoothstep(.8, 1.0, length(vec2(dot(o, dentWay[i].xy), dot(o, dentWay[i].zw))))); if (a < .01) continue;
    vec3 m = seen(l, dentAt[i].xy).rgb; float lit = dot(m, vec3(1.0)); all += a * mix(1.0, 1.0 - smoothstep(.05, .12, distance(c, m / max(lit, .02))), smoothstep(.25, .6, lit));
  }
  return min(all, 1.0);
}
vec2 softBack(vec2 p) {
  lift = 0.0; if (softs == 0) return p; vec2 uv = clamp(p / size, 0.0, 1.0); if (relief == 0.0) return p - textureLod(shifts, uv, 0.0).rg;
  vec2 all = vec2(textureSize(shifts, 0)), q = uv * all - .5, f = fract(q), i = q - f, g = 1.0 - f, a = g * g * g / 6.0, b = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, d = f * f * f / 6.0, c = 1.0 - a - b - d, s = a + b, t = c + d;
  vec4 o = vec4(i - .5 + b / s, i + 1.5 + d / t) / all.xyxy; vec2 go = (textureLod(shifts, o.xy, 0.0).rg * s.x + textureLod(shifts, o.zy, 0.0).rg * t.x) * s.y + (textureLod(shifts, o.xw, 0.0).rg * s.x + textureLod(shifts, o.zw, 0.0).rg * t.x) * t.y;
  lift = clamp(((textureLod(heights, o.xy, 0.0).r * s.x + textureLod(heights, o.zy, 0.0).r * t.x) * s.y + (textureLod(heights, o.xw, 0.0).r * s.x + textureLod(heights, o.zw, 0.0).r * t.x) * t.y) * relief, -.5, .5); return parted > .5 ? parts(p, p - go) : p - go;
}

/* The head turns as something round does: what is near moves more than its outline, and the neck lets go of it slowly. */
vec2 headBack(vec2 p) {
  float low = smoothstep(0.0, head.w * 1.5, p.y - neck.y + head.w * .2);
  p.x -= body.x * (1.0 - p.y / size.y) + body.w * low; p.y += body.y * low + body.z * low + pose.w * smoothstep(0.0, head.w * .35, p.y - neck.y + head.w * .25);      // pose.w: all that is below the chin, in a laugh
  vec2 d = p - head.xy, e = vec2(d.x * level.x + d.y * level.y, -d.x * level.y + d.y * level.x) / head.zw;
  float far = length(e), holds = fades(.75, 2.3, far) * (1.0 - low), loose = 1.0;
  for (int i = 0; i < cut; i++) loose *= 1.0 - boneNow[i].z * held(into(p, bone[i]), boneNow[i].w, boneMore[i]);
  holds *= loose; p = neck + turned(p - neck, -pose.z * holds);
  float near = sqrt(max(0.0, 1.0 - min(1.0, far * far * .72)));
  return p - pose.xy * (holds * vec2(.55, .85) + near * near * loose * vec2(1.0, .4));      // a nod takes the hair along, a turn shows that the face is nearer
}

/* From one face to another: each mark (an eye corner, the nose, the chin) lies where it is now, and pulls its surroundings to where it
   is on the layer's picture. How hard each has to pull is worked out before (pulls, in takes.js). */
uniform float drawn;                                                // how much of a picture of the mouth is seen: under it no other inside is painted
uniform vec4 grin;                                                  // the box of all that is drawn of the resting mouth, when that is more than its lips
uniform float words;                                                // 1 while the words have the mouth and the chin, and a mood only the rest
float bare, lipsOnly, moves;                                                        // how much of a dot belongs to the person: the room behind stands still
vec2 glide(vec2 p, int l) { vec2 go = vec2(0.0); for (int i = 0; i < marks; i++) { vec2 d = (p - mark[i].xy) / reach; go += (l == 1 ? markGo[i].zw : markGo[i].xy) * exp(-dot(d, d)); } return p + go * moves; }

/* The lid is a picture of the shut eye (shut.js), uncovered from above as far as the lid is down, and from below a little. The lash line of
   that picture goes along with the edge. */
vec4 lidOf(int i, vec2 q) { vec2 uv = q / ${SHUT_REACH.toFixed(2)} * .5 + .5; return textureLod(shut, (vec2(i % 2, i / 2) + clamp(uv, .01, .99)) * .5, 0.0); }
vec4 over;                                                          // what is laid on the picture
vec2 eyeBack(vec2 p, int l, int i) {
  int k = l * ${EYES} + i; vec4 f = eyeAt[k], cut = eyeLid[k], b = brow[k]; if (f.z == 0.0 && f.w == 0.0) return p;
  vec2 q = into(p, f); if (abs(q.x) > 2.4 || q.y < -3.4 || q.y > 2.4) return p;
  vec2 o = q - b.xy; float on = fades(.7, 2.0, abs(o.x)) * fades(.15, max(.5, abs(b.y) * .8), abs(o.y));
  float c = cut.w, soft = dot1 / length(f.zw);
  if (c > .004) {
    vec4 span = shutSpan[i]; float t = clamp((q.x - span.x) / span.y, -1.0, 1.0), bow = 1.0 - t * t, arch = pow(bow, .6), line = shutLine[i].x * bow + shutLine[i].y + shutLine[i].z * t, up = -span.z * arch - .06, down = span.w * arch + .1;
    float edge = mix(up, line, c), low = mix(down + .1, line, c * c * c), s = edge - q.y, r = q.y - low, on = lidOf(i, q).a * smoothstep(0.0, .35, c) * max(fades(1.0, 1.15, abs(q.x - span.x) / span.y), smoothstep(.6, 1.0, c));      // beside the corners it comes last
    float above = smoothstep(-soft, soft, s), below = smoothstep(-soft, soft, r) * smoothstep(.5, .95, c), away = above > 0.0 ? s : r;
    /* Near the edge the lid moves as one piece; further off it stays where it is, so that it meets the skin around it. */
    float y = above > 0.0 ? mix(line - s, q.y, smoothstep(0.0, .3 + (edge - up), s)) : mix(line + .16 * fades(.85, 1.0, c) + r, q.y, smoothstep(0.0, .3, r));
    vec4 lid = lidOf(i, vec2(q.x, y)); float cover = max(above, below) * on;
    vec4 lash = lidOf(i, vec2(q.x, line - s)); float dark = (1.0 - clamp(grey(lash.rgb) / max(.04, shutLine[i].w), 0.0, 1.0)) * (1.0 - above) * fades(.0, .3, -s) * on;
    float all = max(cover, dark); over = vec4(mix(over.rgb, mix(lid.rgb, lash.rgb, dark * (1.0 - cover)), all / max(.001, max(all, over.a))), max(all, over.a));
  }
  q.y += (b.z + b.w * clamp(o.x, -1.3, 1.3)) * on;
  float t = clamp(q.x, -1.0, 1.0), arch = pow(1.0 - t * t, .7);
  if (abs(q.x) < 1.0 && q.y > -cut.x * arch && q.y < cut.y * arch) { vec4 look = eyeLook[k]; float edge = min(q.y + cut.x * arch, cut.y * arch - q.y) / (cut.x + cut.y), m = fades(.35, .9, length(q - look.xy)) * smoothstep(0.0, .26, edge) * fades(.4, .78, abs(q.x)); q -= look.zw * m; }
  return outOf(q, f);
}

float seamAt(float x) { float s = (x * .5 + .5) * ${SEAMS - 1}.0; int i = int(clamp(floor(s), 0.0, ${SEAMS - 2}.0)); return mix(seam[i], seam[i + 1], s - float(i)); }

/* The upper and the lower edge of all that is drawn of a layer's mouth, at x from corner to corner. */
vec2 edgeAt(int l, float x) { float s = acos(clamp(-x, -1.0, 1.0)) / 3.14159265 * 7.0; int i = int(clamp(floor(s), 0.0, 6.0)), a = l * 4; float x0 = -cos(float(i) * .44879895), x1 = -cos(float(i + 1) * .44879895); return mix(vec2(ownAll[a + i / 4][i % 4], ownAll[a + 2 + i / 4][i % 4]), vec2(ownAll[a + (i + 1) / 4][(i + 1) % 4], ownAll[a + 2 + (i + 1) / 4][(i + 1) % 4]), clamp((x - x0) / (x1 - x0), 0.0, 1.0)); }

/* The inside of a mouth the picture does not show. x from corner to corner, y from the upper lip down, in a hole as high as room here and
   and as high as deep in the middle. The upper teeth hang from the head, the lower ones and the tongue go with the jaw. */
vec3 mouthful(float x, float y, float room, float deep) {
  float bow = 1.0 - x * x, up = y / max(deep, .02), low = room - y;
  vec3 c = inside * (.35 + .65 * smoothstep(0.0, .5, abs(up - .35) + .25 * bow));
  float lie = paint.z * deep * bow, hump = smoothstep(0.0, .05 + deep * .08, lie - low); if (paint.z > .02) c = mix(c, tongue * (.55 + .45 * smoothstep(-.1, .9, low / max(.05, lie))) * (1.0 - .16 * exp(-x * x * 90.0)), hump);
  /* Teeth: a row that bends away at the sides and goes into the shade there; a hint of the gaps, narrower the further round they are. */
  float round1 = asin(clamp(x * .93, -1.0, 1.0)), gaps = abs(fract(round1 * 3.6 + .5) - .5) * 2.0, split = 1.0 - .08 * exp(-gaps * gaps * 60.0) * fades(.5, .95, abs(x)), side = 1.0 - .62 * x * x * x * x - .12 * x * x, soft = .012 + dot1 / length(mouthAt[0].zw);
  float biteU = paint.x * (.62 + .38 * bow) - .012 * exp(-gaps * gaps * 30.0), biteL = paint.y * (.55 + .45 * bow) - .01 * exp(-gaps * gaps * 30.0);
  if (paint.y > .01) c = mix(c, teeth.rgb * split * side * .82 * (.8 + .2 * smoothstep(0.0, .1, low)), teeth.a * fades(biteL - soft, biteL + soft, low) * fades(.72, .95, abs(x)));
  if (paint.x > .01) c = mix(c, teeth.rgb * vec3(1.0, .97, .91) * split * side * (.78 + .22 * smoothstep(0.0, .14, y)), teeth.a * fades(biteU - soft, biteU + soft, y) * fades(.82, .99, abs(x)));
  c = mix(c, max(c, tongue * .9), .5 * clamp(paint.w, 0.0, 1.0));                          // at the size of a thumbnail a dark mouth on dark fur would be lost
  return c * (.4 + .52 * smoothstep(0.0, .15, y)) * (.7 + .3 * smoothstep(0.0, .1, low));                       // the lips throw a shade
}

/* Place: the middle of the mouth, how far its corners are up, how it is turned, half its width. Edge: how far its line hangs in the middle,
   how far the upper lip is above and the lower below that line, and where the chin is.
   Everything is done as a difference between own and to: where they are the same, a dot stays where it is, so a take that is all there
   looks as it was drawn. */
vec2 drawnOn;                                                        // not zero where one row of skin is shown over a whole strip: the step to the next row that would do as well
vec2 mouthBack(vec2 p, int l, out float gap, out vec4 hole) {
  drawnOn = vec2(0.0); gap = 0.0; lipsOnly = 0.0; hole = vec4(inside, 0.0); float rows = 0.0; vec2 q = into(p, mouthAt[l]); if (abs(q.x) > 3.4 || q.y < -2.6 || q.y > 5.5) return p;
  vec4 own = ownEdge[l], oP = ownPlace[l]; float nose = mouthMore.y, chin = max(.3, own.w - own.x - own.z), soft = dot1 / length(mouthAt[l].zw);
  float wide = max(mouthMore.w, max(oP.w, toPlace.w) + .3), low = fades(chin * .3, chin * .95, q.y) * fades(.15, max(.4, nose * .6), -q.y), near = fades(1.0, wide, abs(q.x)) * low;
  vec2 u = turned(q - vec2(toPlace.x, 0.0), -toPlace.z); float side = abs(u.x), x = u.x / toPlace.w;
  float tips = near * smoothstep(.25, 1.05, abs(x)) * fades(1.0, 2.0, abs(x)); u.y += toPlace.y * tips;
  /* The cheeks give the width: all of it at the corners, less and less towards the outline of the head, which stays; it comes nearer below the mouth. */
  float jaw = mix(1.0, fades(0.0, chin * .55, q.y), smoothstep(toPlace.w, toPlace.w + .6, side));
  u.x += sign(u.x) * (oP.w - toPlace.w) * min(side / toPlace.w, clamp((wide - side) / (wide - toPlace.w), 0.0, 1.0)) * low * jaw;
  float t = clamp(x, -1.0, 1.0), bow = 1.0 - t * t, v = clamp((2.0 * t + ends.x - ends.y) / (ends.x + ends.y), -1.0, 1.0), arch = pow(1.0 - v * v, .56);
  float s = seamAt(t) * fades(1.0, 1.5, abs(x)), mine = own.x * bow + ((kind[l].x == 0 && kind[l].w == 0) || (kind[l].x == 2 && how[l].w > 0.0) ? s : 0.0), now = toEdge.x * bow + s * mouthMore.x, up0 = mine - own.y * arch, down0 = mine + own.z * arch, up = now - toEdge.y * arch, down = now + toEdge.z * arch, tipAt = 1.0;
  /* All that is drawn of a mouth, known from top to bottom, closes as one piece along its own outline: under a plain curve its deep corners would stay, as a second mouth. */
  float part = (toEdge.y + toEdge.z) / max(.02, own.y + own.z); bool whole1 = ownAll[l * 4 + 2].x != 0.0 && own.y + own.z > .06 && (kind[l].x > 1 || part < 1.0);
  if (whole1) { x = u.x / oP.w; vec2 e = edgeAt(l, x) + oP.y * tips; float tall = e.y - e.x; part = max(part, .1 / max(.1, tall)); tipAt = 1.05; arch = fades(1.0, tipAt, abs(x)); up0 = mine + (e.x - mine) * arch; down0 = mine + (e.y - mine) * arch; up = now + (e.x - mine) * part * arch; down = now + (e.y - mine) * part * arch; }
  /* The lips and a little around them, up to the smile lines: all that a picture of the mouth may show. */
  lipsOnly = how[l].w < 0.0 ? 1.0 : fades(.3, .95, max(max(how[l].w > 0.0 ? (side - toPlace.w * .9) / .16 : (side - toPlace.w) / .4, (up - u.y) / .48), (u.y - down) / .55));
  /* Around such a mouth the face stays: what it uncovers is the skin right beside it. Between the lip and the chin all of the skin gives alike, so that a mole there keeps its shape. */
  if (whole1 && u.y <= up) { float to = up0 - (up - u.y) * .03; if (u.y > to) { u.y = to; rows = -.02; } }
  else if (whole1 && (u.y >= down || abs(x) >= tipAt)) { float under = max(0.0, u.y - down); float to = down0 + under * .03; u.y = u.y - (toEdge.w - own.w) * exp(-x * x / (3.4 * clamp(mouthMore.w - 1.0, .4, 1.0))) * clamp(under / chin, 0.0, 1.0) * fades(chin * .75, chin * 2.1 + abs(toEdge.w - own.w), under); if (u.y < to) { u.y = to; rows = .05 * (how[l].w < 0.0 ? -how[l].w : 1.0); } }
  else if (u.y <= up) { float d = up - u.y; d -= d * .3 * mouthMore.z * fades(.05, .6, d) * arch; u.y = min(up - d + (up0 - up) * fades(0.0, nose * .8, d), up0 - d * .03); }          // never back into the mouth: a wide one that closes far would show its lips a second time
  else if (u.y >= down || abs(x) >= tipAt) {
    float under = max(0.0, u.y - down), go = mix(down - down0, (toEdge.w - own.w) * exp(-x * x / (3.4 * clamp(mouthMore.w - 1.0, .4, 1.0))), clamp((under - min(.1, chin * .15)) / (chin * .8), 0.0, 1.0)) * fades(chin * .75, chin * 2.1 + abs(toEdge.w - own.w), under);
    under -= under * .3 * mouthMore.z * fades(.05, .6, under) * arch; u.y = max(down + under - go, down0 + under * .03);
  } else {
    float room = down - up, real = down0 - up0, y = u.y - up, deep = toEdge.y + toEdge.z;
    gap = smoothstep(0.0, soft * 1.5, min(y, room - y)) * smoothstep(0.0, soft * 2.0, 1.0 - abs(v));
    if (whole1) { u.y = up0 + y * real / max(room, .001); gap = 0.0; }
    else if (own.y + own.z > .06) {
      /* The picture shows this mouth open: its upper half goes with the upper lip, its lower half with the lower one. */
      if (room < .07 && real > .1) u.y = y < room * .5 ? up0 - soft : down0 + soft;
      else if (kind[l].x > 0 || kind[l].w > 0 || room <= real) { u.y = room > real ? up0 + y * real / room : mix(up0 + y, down0 - (room - y), smoothstep(.3, .8, y / max(room, .001))); gap = 0.0; }
      else { u.y = min(up0 + y, down0); gap *= smoothstep(real * .8, real, y); hole.rgb = mouthful(v, y, room, deep); }
    } else if (kind[l].x > 1 || kind[l].w > 1) { u.y = up0 + y * real / max(room, .001); gap = 0.0; }
    else { u.y = y < room * .5 ? up0 - soft : down0 + soft; hole = vec4(mouthful(v, y, room, deep), .75 * fades(0.0, .055, min(y, room - y))); }        // a: the lip rolls in here
  }
  u.y -= oP.y * tips; float turn1 = mix(toPlace.z, oP.z, near); vec2 mid1 = vec2(mix(toPlace.x, oP.x, near), 0.0), at1 = outOf(turned(u, turn1) + mid1, mouthAt[l]); if (rows != 0.0) drawnOn = outOf(turned(u + vec2(0.0, rows), turn1) + mid1, mouthAt[l]) - at1; return at1;
}

#if MODE == 0 || MODE == 3
/* The figure as it is drawn from another side, whole. What is soft on it is looked up where it lies on the picture, and goes as far as it goes there. */
vec4 sided(vec2 p, int l) {
#if SOFT
  if (softs == 1) { mat2 to = mat2(lies.xy, lies.zw); vec2 q = to * p + liesAt; p += inverse(to) * (softBack(q) - q); }
#endif
  vec2 uv = (p - box[l].xy) / box[l].zw, at = (spot + push) / size; if (any(lessThan(max(uv, at), vec2(0.0))) || any(greaterThan(min(uv, at), vec2(1.0)))) return vec4(0.0);
  vec4 got = textureLod(sides, turnCell.xy + clamp(uv, .002, .998) * turnCell.zw, how[l].y);
#if SOFT
  if (lift != 0.0) got.rgb = pow(clamp(got.rgb / max(got.a, .001), 0.0, 1.0), vec3(1.0 - lift)) * got.a;
#endif
  return got;
}
#endif
#if MODE == 4
void main() {
  vec2 q = (spot - box[0].xy) / box[0].zw, d = min(q, 1.0 - q) * box[0].zw / dot1;
  ink = textureLod(picture0, turnCell.xy + clamp(q, how[0].zw, 1.0 - how[0].zw) * turnCell.zw, how[0].y) * clamp(min(d.x, d.y) + .5, 0.0, 1.0) * alpha;
}
#elif MODE == 3
void main() { ink = sided(headBack(spot), 0) * alpha; }
#else
void main() {
  moves = mix(1.0, textureLod(figure, spot / size, 0.0).r, still); vec2 posed = mix(spot, headBack(spot), moves); vec4 whole = vec4(0.0); ink = vec4(0.0); float share = 1.0;
#if MODE == 0
  for (int l = 0; l < layers; l++) {
    ivec4 k = kind[l]; int g = k.w == 1 ? 1 : 0;
#elif MODE == 1
  for (int l = 0; l < 1; l++) {
    const ivec4 k = ivec4(0); const int g = 0;
#else
  for (int l = 0; l < 1; l++) {
    ivec4 k = kind[0]; const int g = 0;
#endif
#if MODE == 0
    if (l > 0 && k.z != kind[l - 1].z) { whole = mix(whole, ink, share); ink = vec4(0.0); share = part[k.z]; }
    vec2 p = glide(posed, g);
#else
    vec2 p = posed;
#endif
    float gap; vec4 hole; over = vec4(0.0); if (l == 0) bare = 0.0;
    if (g == 1) { vec2 was = glide(posed, 0), b = was; for (int i = 0; i < cut; i++) b = boneBack(b, i); p += b - was; } else for (int i = 0; i < cut; i++) p = boneBack(p, i);
#if SOFT
    p = softBack(p);
#endif
#if MODE == 0
    if (k.x == 7) { ink = sided(glide(headBack(spot), 0), l); continue; }
    if (k.x == 6) {
      for (int i = cut; i < bones; i++) {
        vec2 q = into(glide(headBack(spot), 0), bone[i]); vec4 b = boneNow[i], m = boneMore[i]; float w = smoothstep(-.02, .4, q.x); q.x /= 1.0 + b.y * w; q = turned(q, -(b.x + m.x * min(q.x, 1.3)) * w); vec4 on = pieceAt[i]; vec2 s = (outOf(q, bone[i]) - on.xy) / on.zw;
        /* What the edge of the picture cuts off goes on as it is there, down to that edge. */
        if (on.y + on.w > size.y - 1.5 && spot.y + push.y <= size.y && s.y > .985 && s.y < 1.4) s.y = .985; if (min(s.x, s.y) < 0.0 || max(s.x, s.y) > 1.0) continue; vec4 f = textureLod(pieces, pieceFrom[i].xy + s * pieceFrom[i].zw, how[l].y); ink = ink * (1.0 - f.a) + f;
      }
      continue;
    }
#endif
#if MODE != 1
    if (k.x > 2) {
      /* Pictures that are played: they go with the head and its brows, and are not bent beyond that. */
      int s = k.x - 3; if (s != 0) for (int i = 0; i < eyes; i++) p = eyeBack(p, 0, i);
      vec2 q = (p - box[l].xy) / box[l].zw; if (q.x < 0.0 || q.y < 0.0 || q.x > 1.0 || q.y > 1.0) continue;
      vec4 a = frameOf(s, cells[s * 2], q, how[l].y) * mixes[s].x, b = frameOf(s, cells[s * 2 + 1], q, how[l].y) * mixes[s].y, f = s != 1 ? a + b : p.x < between ? a : b;
      vec2 m = into(posed, mouthAt[0]); if (s == 2) f = mix(f, frameOf(s, eyes1, q, how[l].y) * eyesMix.x + frameOf(s, eyes2, q, how[l].y) * eyesMix.y, smoothstep(border.x, border.y, -m.y));
      if (s == 2 && words > 0.0) { f *= 1.0 - words * smoothstep(-.85, -.4, m.y) * fades(1.25, 1.9, abs(m.x)); } ink = ink * (1.0 - f.a) + f; continue;
    }
#endif
#if MODE != 2
    if (k.x < 2) for (int i = 0; i < eyes; i++) p = eyeBack(p, g, i);
    if (lips > 0) p = mouthBack(p, l, gap, hole); else gap = 0.0;
#if MODE == 0
    /* Where the picture below shows a part of a wide drawn grin, a picture of another mouth shows its skin there, or the ends of the grin would stand beside it. */
    if (k.x == 0 && grin.z > 0.0) { vec2 out1 = max(grin.xy - p, p - grin.xy - grin.zw) / grin.z; bare = fades(.02, .08, max(out1.x, out1.y)); }
#endif
    vec4 got = seen(l, p);
    /* A mole or a short line that lies in that row would run down as a drip: of four rows close by, the second lightest. */
    if (lips > 0 && drawnOn != vec2(0.0)) { vec4 a = got, b = seen(l, p + drawnOn), c = seen(l, p + drawnOn * 2.0), d = seen(l, p + drawnOn * 3.0), t; if (grey(a.rgb) < grey(b.rgb)) { t = a; a = b; b = t; } if (grey(c.rgb) < grey(d.rgb)) { t = c; c = d; d = t; } if (grey(a.rgb) < grey(c.rgb)) { t = a; a = c; c = t; t = b; b = d; d = t; } got = grey(b.rgb) > grey(c.rgb) ? b : c; }
    if (k.x < 2 && lift != 0.0) got.rgb = pow(clamp(got.rgb / max(got.a, .001), 0.0, 1.0), vec3(1.0 - lift)) * got.a;          // as a gamma, so shade on skin stays warm
#if SOFT
    if (k.x < 2 && dents > 0) got.rgb *= mix(vec3(1.0), .72 + .17 * got.rgb, shade(l, p, got));          // the shade a colour has in drawings: what it has least of goes first
#endif
    if (k.x == 2) got *= max(lipsOnly, bare); float mood = 1.0;
    if (g == 1 && words > 0.0) { vec2 m = into(posed, mouthAt[0]); mood = 1.0 - words * smoothstep(-.85, -.4, m.y) * fades(1.25, 1.9, abs(m.x)); got *= mood; } got = vec4(over.rgb * over.a, over.a) + got * (1.0 - over.a);
    if (k.x == 0) gap *= 1.0 - drawn; got.rgb = mix(got.rgb, mix(hole.rgb * got.a, got.rgb * .5, hole.a), gap);
    float cover = k.x == 0 ? mood : got.a; if (k.x == 1 && how[l].w > 0.0) { vec2 uv = (p - box[l].xy) / box[l].zw, r = smoothstep(vec2(-.25), vec2(-.15), min(uv, 1.0 - uv)); cover = max(cover, r.x * r.y * fades(neck.y - head.w * .5, neck.y, p.y)); }
    ink = ink * (1.0 - cover * how[l].x) + got * how[l].x;
#endif
  }
  ink = mix(whole, ink, share) * alpha;
}
#endif`;
