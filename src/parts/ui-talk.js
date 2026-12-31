/* ui-talk.js: characters say a script: one alone or several in conversation, with captions, and saved as a video (optional part of
   CoreForge; needs ui-stage.js). Everything is made in the browser. Directions: docs/parts/talk.md

     UIComponents.talk(host, { characters: { Mira: rig, Tomas: rig }, script: 'Mira: Tea?\nTomas: Always.' });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-talk.js needs ui-stage.js of the same release before it'); return; }
  if (UI.talk) return;
  const { node } = UI, doc = global.document, { min, max, round, floor, sqrt } = Math;
  const clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v)), fill = (words, v = {}) => String(words).replace(/\{(\w+)\}/g, (a, n) => (n in v ? String(v[n]) : a));

  /*@include script*/

  /* What an app's voice gives, and its words laid on it. */
  const { loudness, fitted, lineSound: heard } = UI.stage.sums;

  /*@include picture*/

  /*@include words*/

  /*@include player*/

  UI.talk = Object.assign(talk, { create: talk, parse, words: WORDS, answers: ANSWERS });
  talk.sums = { parse, planOf, loudness, fitted };
  UI.part('talk', /*@version*/'', true);
})(typeof window !== 'undefined' ? window : globalThis);
