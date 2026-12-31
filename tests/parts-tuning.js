/* Checks of the parts numbers and trace. tests/runtime.html runs them with the same env as tests/parts-kit.js. */
window.partsTuning = async function (env) {
  'use strict';
  const { check, tick, load } = env;
  let w, d, UI;
  const open = async (body, parts, more) => { if (w && env.done) env.done(w); w = await load(body, Object.assign({ parts }, more)); d = w.document; UI = w.UIComponents; };
  const $$ = (q, from = d) => [...from.querySelectorAll(q)], $ = (q, from) => $$(q, from)[0] || null;
  const until = async (fn, ms = 3000) => { for (let n = 0; n < ms / 20 && !fn(); n++) await tick(20); return !!fn(); };
  const frames = async (n = 2) => { for (let i = 0; i < n; i++) await new Promise((r) => w.requestAnimationFrame(r)); };
  const fire = (el, kind, value) => { if (value !== undefined) el.value = value; el.dispatchEvent(new w.Event(kind, { bubbles: true })); };

  /* ---- Numbers ---- */
  const ROWS = () => [
    { name: 'pull', label: 'Pull', min: 0, max: 400, step: 5, value: 120, unit: 'N/m', hint: 'How hard it pulls.' },
    { name: 'brake', min: 0, max: 4, step: .1, value: 1.4, default: 1.2 },
    { group: 'Start', rows: [{ name: 'from', label: 'Let go at', min: -1, max: 1, step: .05, value: 0 }] },
    { group: 'Finer', open: false, rows: [{ name: 'near', label: 'Near', min: 1, max: 10, value: 2, unit: '%' }, { name: 'air', label: 'Air', max: 1, step: .01, value: 0, disabled: true }] }];
  await open('<button id="b">b</button><div id="h" style="width: 640px"></div>', ['numbers']);
  let told = [];
  const nb = UI.numbers($('#h'), { label: 'Tuning', rows: ROWS(), onChange: (...a) => told.push(a),
    presets: [{ label: 'Soft', values: { pull: 40, brake: .4 } }, { label: 'Hard', values: { pull: 300, brake: 3, air: 1, nobody: 2 } }] });
  const row = (n) => $$('.ui-numbers__row')[n], slider = (n) => $('.ui-numbers__slider', row(n)), field = (n) => $('.ui-numbers__field', row(n)), reset = (n) => $('.ui-numbers__reset', row(n)), chip = (n) => $$('.ui-numbers__presets .ui-chip')[n];
  const named = (el) => (el.getAttribute('aria-labelledby') || '').split(' ').map((id) => d.getElementById(id).textContent).join(' ');
  check('numbers: a row is a name, a slider and a field that say the same', [$$('.ui-numbers__row').length, $('label', row(0)).textContent, $('label', row(0)).htmlFor === slider(0).id, slider(0).value, field(0).value, $('.ui-numbers__unit', row(0)).textContent, field(1).value, $('.ui-numbers__label', row(1)).textContent],
    [5, 'Pull', true, '120', '120', 'N/m', '1.4', 'brake']);
  check('numbers: named and explained for screen readers', [$('.ui-numbers').getAttribute('role'), $('.ui-numbers').getAttribute('aria-label'), named(field(0)), d.getElementById(slider(0).getAttribute('aria-describedby')).textContent, d.getElementById(field(0).getAttribute('aria-describedby')).textContent, slider(0).getAttribute('aria-valuetext'), $('.ui-numbers__presets').getAttribute('aria-label')],
    ['group', 'Tuning', 'Pull N/m', 'How hard it pulls.', 'How hard it pulls.', '120 N/m', 'Presets']);
  check('numbers: a value that is not its default is marked, and only that', [row(0).hasAttribute('data-ui-changed'), row(1).hasAttribute('data-ui-changed'), $('label', row(1)).textContent, reset(0).disabled, reset(1).disabled, reset(1).getAttribute('aria-label'), w.getComputedStyle(reset(0)).visibility],
    [false, true, 'brakechanged', true, false, 'Reset brake to 1.2', 'hidden']);
  check('numbers: where the value and the default lie on the slider', [row(1).style.getPropertyValue('--ui-numbers-at'), row(1).style.getPropertyValue('--ui-numbers-usual')].map((v) => Math.round(v * 100)), [35, 30]);
  fire(slider(0), 'input', 200); fire(slider(0), 'input', 205); const during = JSON.stringify(told); fire(slider(0), 'change', 205);
  check('numbers: every value while dragging, and the end apart', [during, told, field(0).value, row(0).hasAttribute('data-ui-changed')], ['[["pull",200,false],["pull",205,false]]', [['pull', 200, false], ['pull', 205, false], ['pull', 205, true]], '205', true]);
  told = []; fire(slider(0), 'change', 205); check('numbers: an end without a change is not told twice', told, []);
  field(1).focus(); fire(field(1), 'input', '2'); fire(field(1), 'input', '2.26'); const typed = [JSON.stringify(told), field(1).value, slider(1).value]; fire(field(1), 'change');
  check('numbers: a number typed moves the slider, and is a step at the end', [typed, told[told.length - 1], field(1).value], [['[["brake",2,false],["brake",2.3,false]]', '2.26', '2.3'], ['brake', 2.3, true], '2.3']);
  told = []; fire(field(1), 'input', '9'); const far = [told.length, slider(1).value]; fire(field(1), 'change'); const kept = [told, field(1).value];
  fire(field(1), 'input', ''); fire(field(1), 'change'); check('numbers: outside the range it waits for the end and takes the nearest; an empty field keeps the value', [far, kept, field(1).value, told.length], [[0, '2.3'], [[['brake', 4, true]], '4.0'], '4.0', 1]);
  told = []; reset(1).click(); check('numbers: back to the default, told as an end, the slider has the focus', [told, field(1).value, row(1).hasAttribute('data-ui-changed'), reset(1).disabled, d.activeElement === slider(1)], [[['brake', 1.2, true]], '1.2', false, true, true]);
  const groups = $$('.ui-numbers__group'); check('numbers: groups fold, open unless told', [groups.map((g) => g.open), groups.map((g) => $('summary', g).textContent), groups[1].hasAttribute('data-ui-changed')], [[true, false], ['Start', 'Finer'], false]);
  nb.values({ near: 5 }); check('numbers: a folded group shows that something in it was changed', [groups[1].hasAttribute('data-ui-changed'), $('summary', groups[1]).textContent, groups[0].hasAttribute('data-ui-changed')], [true, 'Finerchanged', false]);
  told = []; chip(1).click(); check('numbers: a preset fills all it names, each told once; a row that is off stays', [told, nb.values(), chip(1).getAttribute('aria-pressed'), chip(0).getAttribute('aria-pressed')],
    [[['pull', 300, true], ['brake', 3, true]], { pull: 300, brake: 3, from: 0, near: 5, air: 0 }, 'true', 'false']);
  told = []; chip(1).click(); fire(slider(1), 'input', 2.9); check('numbers: a preset already there tells nothing, and is no longer pressed after a change', [told, chip(1).getAttribute('aria-pressed')], [[['brake', 2.9, false]], 'false']); fire(slider(1), 'change');
  told = []; const all = nb.values({ pull: 1000, brake: 0.44, from: -0.33, nobody: 1, near: 'x' }); check('numbers: values(v) sets inside the range and on a step, and tells nobody', [all, told, field(0).value, field(2).value, slider(2).getAttribute('aria-valuetext')], [{ pull: 400, brake: .4, from: -.35, near: 5, air: 0 }, [], '400', '-0.35', '-0.35']);
  check('numbers: a row that is off', [slider(4).disabled, field(4).disabled, row(4).hasAttribute('data-ui-disabled'), reset(4).disabled], [true, true, true, true]);
  nb.disable(true); const off = [slider(0).disabled, field(1).disabled, reset(0).disabled, chip(0).disabled]; nb.disable(false); nb.disable('pull'); check('numbers: all off, on again, one off', [off, slider(0).disabled, slider(1).disabled, slider(4).disabled, chip(0).disabled], [[true, true, true, true], true, false, false, false]); nb.disable('pull', false);
  const top = (el) => Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2), left = (el) => el.getBoundingClientRect().left;
  check('numbers: on a wide box name, slider, field and way back are one line', [Math.abs(top(slider(0)) - top(field(0))) < 3, Math.abs(top($('label', row(0))) - top(field(0))) < 3, left($('label', row(0))) < left(slider(0)), left(slider(0)) < left(field(0)), left(field(0)) < left(reset(0))], [true, true, true, true, true]);
  check('numbers: the fields of all rows end on one line, in a group too', new Set([0, 1, 2, 3].map((n) => Math.round(field(n).getBoundingClientRect().right))).size, 1);
  $('#h').style.width = '340px'; await tick(60);
  check('numbers: on a narrow box the slider is under the name, as wide as the row', [top(slider(0)) > top(field(0)) + 20, slider(0).getBoundingClientRect().width > 300, $('#h').scrollWidth <= 340], [true, true, true]);
  $('#h').style.width = '640px'; d.documentElement.dir = 'rtl'; await tick(60);
  check('numbers: right to left', [left($('label', row(0))) > left(slider(0)), left(slider(0)) > left(field(0)), w.getComputedStyle(field(0)).direction], [true, true, 'ltr']); d.documentElement.dir = 'ltr';
  check('numbers: one for a host', UI.numbers($('#h')) === nb, true);
  nb.destroy(); check('numbers: taken off', [$('#h').childNodes.length, UI.numbers($('#h'), {}) !== nb], [0, true]);

  await open('<div id="h" style="width: 640px"></div>', ['numbers'], { before: (win) => { win.document.documentElement.lang = 'de'; } });
  const de = UI.numbers($('#h'), { rows: [{ name: 'a', label: 'Zug', max: 4, step: .1, value: 1.5, default: 1, unit: 'kg' }] });
  await until(() => $('.ui-numbers__reset').getAttribute('aria-label') !== 'Reset Zug to 1.0 kg');
  check('numbers: in the page\'s language', [$('.ui-numbers__reset').getAttribute('aria-label'), $('.ui-numbers__name').textContent, $('.ui-numbers__slider').getAttribute('aria-valuetext')], ['Zug auf 1,0 kg zurücksetzen', 'Zuggeändert', '1,5 kg']); de.destroy();

  /* ---- Trace ---- */
  await open('<div id="h" style="width: 400px"></div><div id="g" style="width: 300px"></div>', ['charts', 'numbers', 'trace'], { before: (win) => { win.document.documentElement.dataset.motion = 'reduce'; } });
  const tr = UI.trace($('#h'), { label: 'The weight', curves: ['Place', 'Speed'], span: 2, target: [.9, 1.1] }), cv = $('#h canvas'), pen = cv.getContext('2d');
  await until(() => cv.width > 0 && cv.width !== 300); await frames();
  // How many drawn points lie in a part of the picture, given as shares of its width and height.
  const inked = (x0, y0, x1, y1, c = cv, faint = 40) => { const a = c.getContext('2d').getImageData(Math.floor(x0 * c.width), Math.floor(y0 * c.height), Math.max(1, Math.ceil((x1 - x0) * c.width)), Math.max(1, Math.ceil((y1 - y0) * c.height))).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] > faint) n++; return n; };
  check('trace: a picture with a name, its curves and the target named beside it', [cv.getAttribute('role'), cv.getAttribute('aria-label'), $$('#h .ui-chart__said').map((n) => n.textContent), $$('#h .ui-chart__key').map((k) => k.style.getPropertyValue('--ui-c')).slice(0, 2), cv.width === Math.round(400 * w.devicePixelRatio), cv.getBoundingClientRect().height > 100],
    ['img', 'The weight', ['Place', 'Speed', 'Target'], ['var(--chart-1)', 'var(--chart-2)'], true, true]);
  check('trace: the scale and the target are there before any value', inked(0, 0, 1, 1) > 200, true);
  // Sixty pushes a second: the page is not changed and nothing is measured.
  let changes = 0, asked = 0; const seen = new w.MutationObserver((list) => { changes += list.length; }); seen.observe(d.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
  const style = w.getComputedStyle, rect = w.Element.prototype.getBoundingClientRect; w.getComputedStyle = function (...a) { asked++; return style.apply(w, a); }; w.Element.prototype.getBoundingClientRect = function () { asked++; return rect.call(this); };
  const before = pen.getImageData(0, 0, cv.width, cv.height).data.join().length;
  for (let i = 0; i < 90; i++) { tr.push(i / 60, [Math.min(1, i / 30), i < 30 ? .5 : null]); tr.push(i / 60 + .008, [Math.min(1, i / 30), i < 30 ? .5 : null]); await frames(1); }
  await frames(); changes += seen.takeRecords().length; seen.disconnect(); w.getComputedStyle = style; w.Element.prototype.getBoundingClientRect = rect;
  check('trace: pushes change nothing on the page and measure nothing', [changes, asked, cv.width === Math.round(400 * w.devicePixelRatio)], [0, 0, true]);
  check('trace: and yet the curves are drawn', pen.getImageData(0, 0, cv.width, cv.height).data.join().length !== before, true);
  check('trace: now is at the last push, a line from top to bottom', [inked(.6, .02, .8, .05) > 0, inked(.85, .02, .97, .05)], [true, 0]);
  await until(() => cv.getAttribute('aria-label') !== 'The weight', 2500); check('trace: what the curves are at, said when the pushes pause', cv.getAttribute('aria-label'), 'The weight. Place: 1, Speed: 0.5');
  tr.now(.2); await frames(); check('trace: now where it is put', [inked(.6, .02, .8, .05), inked(.08, .02, .3, .05) > 0], [0, true]); tr.now(null);
  for (let i = 90; i < 400; i++) tr.push(i / 60, [1, 0]); await frames();
  check('trace: only the last span is in view, and the range follows it', [inked(.15, .3, .9, .4) > 0, inked(.15, .45, .9, .6)], [true, 0]);
  tr.target(); await frames(); const bare = inked(.3, .12, .6, .3, cv, 12); tr.target(.5, 1); await frames(); check('trace: a target band is filled, and can be taken away', [bare < 600, inked(.3, .12, .6, .3, cv, 12) > bare + 1500, $$('#h .ui-chart__said')[2].hidden], [true, true, false]); tr.target();
  tr.set([0, 1, 2, 3], [[0, 10, 20, 30], [30, 20, 10, 0]]); await frames();
  check('trace: whole curves at once fill the picture, whatever their size', [inked(.12, .75, .2, 1) > 0, inked(.9, 0, 1, .2) > 0, inked(.45, .35, .6, .65) > 0, inked(.3, .02, .6, .1), cv.getAttribute('aria-label')], [true, true, true, 0, 'The weight. Place: 30, Speed: 0']);
  tr.set([0, 1, 2, 3], [[0, 1000, 2000, 3000], [3000, 2000, 1000, 0]]); await frames(); check('trace: the range by itself', [inked(.12, .75, .2, 1) > 0, inked(.9, 0, 1, .2) > 0], [true, true]);
  tr.now(1.5); await frames(); check('trace: a line for now on whole curves', inked(.45, .02, .62, .05) > 0, true);
  tr.push(10, [1, 2]); tr.push(11, [2, 1]); tr.now(null); await frames(); await until(() => /Place: 2/.test(cv.getAttribute('aria-label')), 2500); check('trace: a push after whole curves starts anew', cv.getAttribute('aria-label'), 'The weight. Place: 2, Speed: 1');
  tr.clear(); await frames(); check('trace: emptied', inked(.2, .1, .95, .9) < 4000, true);
  $('#h').style.width = '250px'; await until(() => cv.width === Math.round(250 * w.devicePixelRatio)); check('trace: drawn anew on another width', cv.width, Math.round(250 * w.devicePixelRatio));
  const one = UI.trace($('#g'), {}), c1 = $('#g canvas'); await until(() => c1.width > 0 && c1.width !== 300); one.set([0, 1, 2, 3, 4], [3, 3, null, 3, 3]); await frames();
  check('trace: one curve without a name has no legend; a missing value is a gap', [$('#g .ui-chart__legend').hidden, c1.hasAttribute('aria-label') && c1.getAttribute('aria-label'), inked(.15, .5, .25, 1, c1) > 0, inked(.45, 0, .6, 1, c1)], [true, '3', true, 0]);
  one.push(0, 4); one.push(1, 6); await frames(); check('trace: a number for one curve', inked(.2, 0, 1, 1, c1) > 100, true);
  check('trace: one for a host', UI.trace($('#h')) === tr, true);
  tr.destroy(); one.destroy(); check('trace: taken off', [$('#h').childNodes.length, $('#g').childNodes.length], [0, 0]);
};
