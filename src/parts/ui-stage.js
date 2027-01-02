/* ui-stage.js: a character in a circle that waits, listens, thinks and talks: from a picture and a
   sound alone, or from a rig drawn in layers (optional part of CoreForge; needs ui-components.js).
   Directions: docs/parts/stage.md. The rig format: docs/RIGS.md

     const bot = UIComponents.stage(host, { avatar: rigOrPicture, audio: player });   // this much is enough
     bot.state('thinking');  bot.mood('happy');  bot.play('nod');                       // more when you have it
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-stage.js needs ui-components.js of the same release before it'); return; }
  if (UI.stage) return;
  const doc = global.document;
  const { node, t } = UI;
  const { PI, abs, min, max, sin, cos, round, floor, exp, sqrt } = Math;
  const clamp = (v, lo = 0, hi = 1) => (v > lo ? (v < hi ? v : hi) : lo);
  const num = (v, or = 0) => (typeof v === 'number' && v - v === 0 ? v : or);
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);

  /* Every number that decides how it moves. Seconds, unless it says otherwise. */
  const FEEL = {
    snap: [.2, .3], softer: 2.3, dip: .05, over: 1.35, hold: [2, 8], head: [3.1, 7.7], body: [5, 7.9], extra: [7, 17], scene: [18, 42],
    blink: { shut: .07, stay: .04, open: .11, every: [2, 6], twice: .15 }, breath: [3.2, 4.8],
    mouthHold: .083, voiceLost: .24, leaveTalking: 2, afterStop: .12, between: 3.5, failed: 4, minMouth: 12, minView: 1 / .45
  };

  /*@include pieces*/
  /*@include package*/

  /*@include acting*/

  /*@include speech*/

  /*@include sense*/

  /*@include mind*/

  /*@include mouths*/

  /*@include timing*/

  /*@include score*/

  /*@include graph*/

  /*@include strip*/

  /*@include laugh*/

  /*@include around*/

  /*@include figure*/

  /*@include bones*/

  /*@include spring*/
  /*@include flesh*/

  /*@include inputs*/

  /*@include events*/

  /*@include presets*/

  /*@include weights*/

  /*@include region*/
  /*@include dents*/
  /*@include warp*/
  /*@include bodies*/
  /*@include life*/
  /*@include contact*/
  /*@include cloth*/

  /*@include deform*/
  /*@include turned*/

  /*@include flesh-mesh*/
  /*@include flesh-worn*/
  /*@include flesh-size*/
  /*@include flesh-skin*/
  /*@include flesh-hard*/
  /*@include flesh-layers*/
  /*@include flesh-figure*/

  /*@include patch*/

  /*@include shut*/

  /*@include seam*/

  /*@include takes*/

  /*@include paint*/

  /*@include bend*/

  /*@include puppet*/

  /*@include sound*/

  /*@include voice*/

  /*@include line*/

  /*@include clock*/

  /*@include film*/

  /*@include view*/

  /*@include hand*/
  /*@include stage*/
  /*@include keeper*/

  /* open(file): a package someone chose or dropped. Only pictures inside it count. */
  async function open(file) {
    if (file.size > MAX.text) throw flaw('large', 'the package is too large');
    return check(JSON.parse(await file.text()), { dataOnly: true }).rig;
  }

  UI.stage = Object.assign(stage, { create: stage, views: (rig) => Object.keys(viewsOf(rig)), clock: sharedClock, prepare, contract: 1, check, open, rigs: {}, scenes: {}, checkScene, states: STATES, follows: FOLLOWS, reactions: Object.keys(REACTIONS), ways: Object.keys(WAYS), senses: SENSES, sense, moods: Object.keys(MOODS), strengths: STRENGTHS, visemes: Object.keys(VISEMES), feel: FEEL, pace: PACE });
  UI.stage.sums = { viewsOf, seenIn, nearestView, viewAt, lineSound, loudness, fitted, blobOf, keeper, tape, filmType, audioContext, borrowed, cleanClip, mind, puppet, plan, pacer, snap, keyed, shapeOf, score, aimAt, shutAt, mouthOf, graphOf, stepsOf, walkerOf, laughAt, moodOf, aroundOf, pulls, springOf, chainOf, fleshOf, swingOf, softsOf, turnedOf, softMesh, softFigure, figureShapes, outOf, carried, eventsOf, EVENTS, touchesOf, TOUCHES, bodyOf, cleanSofts, IN_PICTURES, SOFT_BODIES, COVERS, CLOTHS, LEVELS, LIFE, lifeOf, weightsOf, cleanSpring, SPRINGS, MATERIALS, takes: TAKES, MIGRATE, SHAPES, listen };
  UI.part('stage', /*@version*/'', true);
})(typeof window !== 'undefined' ? window : globalThis);
