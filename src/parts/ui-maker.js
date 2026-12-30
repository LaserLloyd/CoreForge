/* ui-maker.js: from one picture to a character that talks (optional part of ThemeForge; needs
   ui-stage.js). Your app lends it two functions: look at a picture, and draw from a picture.
   Without them it still works: a person marks the eyes and the mouth. Directions: docs/parts/maker.md

     UIComponents.maker(host, { picture: url, look, edit, price: .043, onAccept: ({ rig }) => save(rig) });
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.stage) { global.console.error('ui-maker.js needs ui-stage.js of the same release before it'); return; }
  if (UI.maker) return;
  const doc = global.document, { node } = UI, { abs, min, max, round, floor, hypot } = Math;
  const clamp = (v, lo = 0, hi = 1) => (v > lo ? (v < hi ? v : hi) : lo);
  const num = (v, or = 0) => (typeof v === 'number' && v - v === 0 ? v : or);
  const fill = (words, v = {}) => String(words).replace(/\{(\w+)\}/g, (a, n) => (n in v ? String(v[n]) : a));
  /* An error a person will read: `uiWord` names its text, so the tool can say it in the app's words. */
  const fault = (k) => Object.assign(new Error(WORDS[k]), { uiWord: k });

  /*@piece faces*/

  /*@piece cutting*/

  /*@piece sheets*/

  /*@piece marks*/

  /*@piece build*/

  /*@piece pictures*/

  /*@piece words*/

  /*@piece tool*/

  UI.maker = Object.assign(maker, { templates: TEMPLATES, sheets: Object.keys(SHEETS), words: WORDS });
  maker.sums = { build, read, keyed, fit, laid, survey, smooth, snug, cut, reach, cells, pieces, onlyLids, lipsOf, peel, keyColour, rim, fresh, lookPrompt, SHEETS, blank, copy };
  UI.part('maker', /*@version*/'', true);
})(typeof window !== 'undefined' ? window : globalThis);
