/* ui-hearing.js: mouth shapes heard in a voice by a small network, for speech that comes without times (optional
   part of ThemeForge; needs ui-stage.js, and the folder vendor/viseme-model on your server).
   Directions: docs/parts/hearing.md

     const ears = UIComponents.hearing({ from: '/static/viseme-model/' });
     bot.say({ visemes: await ears.hear(clip) }, () => player.currentTime * 1000);      // a finished clip: best
     bot.lips(ears);                                                                      // or a voice as it comes

   The network is a library of its own (InterviewFlowAI, MIT) and stays in that folder. It runs in a worker: this same file, started again. */
(function (global) {
  'use strict';

  /*@include worker*/

  if (typeof registerProcessor === 'function') { collector(); return; }
  if (typeof document === 'undefined' && typeof global.importScripts === 'function') { serve(global); return; }

  /*@include reader*/

  UI.part('hearing', /*@version*/'', false);
})(typeof window !== 'undefined' ? window : globalThis);
