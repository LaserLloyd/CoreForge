/* ui-maker.js: any picture with a face becomes a character that talks, blinks and moves (optional part of CoreForge; needs
   ui-stage.js). The picture stays in the browser. With the part finder it finds the face; without, three taps show it.
   With an image service (the part painter) it draws the character from words, and the pictures that make it talk well.
   Directions: docs/parts/maker.md

     UIComponents.maker(host, { finder: UIComponents.finder({ from: '/static/face-finder/' }), onAccept: ({ rig }) => save(rig) });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-maker.js needs ui-stage.js of the same release before it'); return; }
  if (UI.maker) return;
  const doc = global.document, { node } = UI, { abs, min, max, round, floor, ceil, hypot } = Math;
  const clamp = (v, lo = 0, hi = 1) => (v > lo ? (v < hi ? v : hi) : lo);
  const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (v, or = 0) => (typeof v === 'number' && v - v === 0 ? v : or);
  const fill = (words, v = {}) => String(words).replace(/\{(\w+)\}/g, (a, n) => (n in v ? String(v[n]) : a));
  /* An error a person will read: `uiWord` names its text, so the tool can say it in the app's words. */
  const fault = (k) => Object.assign(new Error(WORDS[k]), { uiWord: k });

  /*@include colours*/

  /*@include layers*/

  /*@include face*/

  /*@include marks*/

  /*@include prompts*/
  /*@include styles*/

  /*@include align*/

  /*@include lips*/

  /*@include elastic*/
  /*@include cut-seam*/

  /*@include make-takes*/

  /*@include pictures*/

  /*@include words*/

  /*@include strips*/

  /*@include fold*/
  /*@include bust*/

  /*@include smooth*/

  /*@include extras*/

  /*@include whole*/

  /*@include lids*/

  /*@include build*/

  /*@include zoom*/

  /*@include swing*/

  /*@include open*/

  /*@include framing*/

  /*@include preview*/

  /*@include tool*/

  UI.maker = Object.assign(maker, { words: WORDS });
  maker.sums = { biteOf, shutHere, wideOf, grinOf, inkLips, bodyMoved, natureOf, spoken, underWords, wornAs, zoomedAt, keptIn, pinchedTo, framedTo, viewHolding, bustOf, meetOf, anchorsOf, paintedUnder, roomOf, liftedFrom, looseOf, onTop, faceOf, faceFrom, wholeMouth, withRooms, bentRig, pixelsOf, backOf, spread, outline, filled, snug, barsOf, earsOn, flatSkin, irisOf, rimOf, lineOf, read, LOOK, DOTS, paintsFor, dotted, plausible, pointers, pointed, onTo, overPoints, moved, laid, evened, maskOf, regionOf, takeOf, lipMask, meanOf, sameLips, jawOver, seamMask, movedBy, repainted, marksOf, wrongWith, muchOf, sizesOf, viewOf, promptFor, levelOf, stripsFrom, waysOf, PIECES, SETS, setOf, STYLES, drawnIn, elastic, keepSpots, justChanged, turnedTo };
  UI.part('maker', /*@version*/'', true);
})(typeof window !== 'undefined' ? window : globalThis);
