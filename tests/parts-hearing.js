/* Checks of hearing: the network in its worker, with its real file. tests/runtime.html runs them after tests/parts-strips.js, with the same env. */
window.partsHearing = async function (env) {
  'use strict';
  const { check, load } = env, w = await load('<div id="host"></div>', { parts: ['stage', 'hearing'], css: ['stage'] }), H = w.UIComponents.hearing, warn = w.console.warn; let warned = 0; w.console.warn = () => { warned++; };
  let said = ''; try { H(); } catch (e) { said = e.message; } check('hearing: it asks for the address of its file', /from/.test(said), true);

  /* A made-up "ah" of half a second between two silences. */
  const rate = 24000, off = new w.OfflineAudioContext(1, rate * 1.5, rate), src = off.createOscillator(), loud = off.createGain(); src.type = 'sawtooth'; src.frequency.setValueAtTime(135, .5); src.frequency.linearRampToValueAtTime(105, 1);
  [[750, 8, 1], [1200, 10, .6], [2600, 14, .2]].forEach(([f, q, much]) => { const p = off.createBiquadFilter(), g = off.createGain(); p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; g.gain.value = much; src.connect(p).connect(g).connect(loud); });
  loud.gain.value = 0; loud.gain.setValueAtTime(0, .5); loud.gain.linearRampToValueAtTime(.8, .56); loud.gain.setValueAtTime(.8, .94); loud.gain.linearRampToValueAtTime(0, 1); loud.connect(off.destination); src.start(); const clip = await off.startRendering();
  const from = new URL('../vendor/viseme-model/', location.href).href, ears = H({ from }); let got = []; try { got = await ears.hear(clip); } catch (e) { got = [[0, String(e)]]; }
  const at = (ms) => got.filter(([t]) => t <= ms).pop(), shut = (ms) => !at(ms) || at(ms)[1] === 0;
  check('hearing: shut in the silence, open in the ah, shut again, in order' + ` (${JSON.stringify(got).slice(0, 120)})`, [shut(300), at(750) && at(750)[1] > 0 && at(750)[1] < 12, shut(1300), got.every(([t], i) => !i || t >= got[i - 1][0])], [true, true, true, true]);
  const two = await Promise.all([ears.hear(clip), ears.hear(clip)]); check('hearing: two clips at once are heard each for itself', two.map((x) => JSON.stringify(x) === JSON.stringify(got)), [true, true]); ears.destroy();
  const none = H({ from: from + 'nowhere/' }); said = ''; try { await none.hear(clip); } catch (e) { said = e.message; } check('hearing: without its file it says so', /404/.test(said), true);
  w.console.warn = warn; none.destroy(); if (env.done) env.done(w);
};
