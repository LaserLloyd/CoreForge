/* ui-painter.js: one way to ask any image service for a picture: OpenAI's shape, MiniMax, a workflow server of the ComfyUI kind,
   or an address of your own app (optional part of ThemeForge; needs ui-components.js). The part maker builds characters with it.
   Directions: docs/parts/painter.md

     const painter = UIComponents.painter({ kind: 'endpoint', url: '/api/avatar' });
     const picture = await painter.create({ prompt: 'A lighthouse, watercolour' });      // a data: address
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.node) { global.console.error('ui-painter.js needs ui-components.js of the same release before it'); return; }
  if (UI.painter) return;
  const doc = global.document, { node } = UI, { max, min, round, sqrt } = Math;

  /*@include codes*/

  /*@include failures*/

  /*@include pictures*/

  /*@include openai*/

  /*@include minimax*/

  /*@include workflow*/

  /*@include endpoint*/

  /*@include card*/

  /* ---- A service by its kind ---- */

  const KINDS = { openai, minimax, workflow, endpoint };

  /* painter({ kind, … }): what every service looks like from here:
     { name, kind, can: { create, edit, cut, mask, seed, references }, parallel, price, plan, says, create(request), edit(request), cut(request) }.
     Each call is one request to the service, never sent again by itself: a picture may have been paid for although no answer came. */
  function painter(options = {}) {
    const make = KINDS[options.kind]; if (!make) throw new Error('painter: no such kind: ' + options.kind);
    const made = make(Object.assign({}, options)), can = Object.assign({ create: false, edit: false, mask: false, seed: false, references: false }, made.can, options.can);
    return Object.assign(made, { kind: options.kind, can, name: options.name || made.name, parallel: options.parallel || made.parallel || 3, price: options.price || 0, seconds: options.seconds || made.seconds || 0, plan: !!options.plan, says: options.says || made.says || 'instruction' });
  }

  UI.painter = Object.assign(painter, { kinds: KINDS, card, failure, explain, toData, words: WORDS });
  UI.part('painter', /*@version*/'', true);
})(typeof window !== 'undefined' ? window : globalThis);
