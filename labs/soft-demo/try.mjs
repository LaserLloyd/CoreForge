/* Runs the finished page without a browser: a stand-in for the few things of a page it uses. stills go to the folder. node try.mjs <page.html> <folder> [after]
   after: only strips of what goes on once the trunk stands: after a hop, a run that stops and a slap; each build, today's engine over the new one, a picture every .1 s */
import fs from 'node:fs'; import vm from 'node:vm'; import { performance } from 'node:perf_hooks'; import { png, sheet } from './png.mjs';
const [file, out, only] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true }); const html = fs.readFileSync(file, 'utf8'), scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)], els = {}, frames = [], errors = [];
const el = (id = '') => ({ id, kids: [], attrs: {}, width: 360, height: 360, style: {}, setAttribute(k, v) { this.attrs[k] = v; }, append(...q) { this.kids.push(...q); }, setPointerCapture() {}, getBoundingClientRect() { return { left: 0, top: 0, width: this.width }; }, getContext() { const c = this; return { createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), putImageData(p) { c.pic = p; }, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} }; } });
const w = { console, performance, URL, requestAnimationFrame: (f) => { frames.push(f); }, getComputedStyle: () => ({ getPropertyValue: () => '#000' }), document: { getElementById: (id) => (els[id] = els[id] || el(id)), createElement: () => el(), documentElement: {} } }; w.window = w; vm.createContext(w);
scripts.forEach(([, a, t]) => { const id = /id="([^"]+)"/.exec(a); if (id) { els[id[1]] = el(id[1]); els[id[1]].textContent = t; } });
scripts.forEach(([, a, t]) => { if (!/text\/plain/.test(a)) vm.runInContext(t, w); });
let now = 0; const run = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) { now += 1000 / 60; frames.shift()(now); } return ((performance.now() - t) / n).toFixed(1); }, press = (row, name) => els[row].kids.find((b) => b.textContent === name).onclick(), slide = (n, v) => { const i = els.dials.kids[n].kids[2]; i.value = v; i.oninput(); };
const shots = [], snap = () => ['a', 'c', 'b'].forEach((k) => shots.push(Uint8ClampedArray.from(els[k].pic.data))), text = (k) => els['d' + k].innerHTML.replace(/<\/?d[td]>/g, ' ').replace(/\s+/g, ' ');
const save = (name, n) => { png(out + '/' + name + '.png', ...sheet(shots.splice(0), 6, n)); };
const say = (t) => console.log(t + '\n', ['a', 'c', 'b'].map(text).join('\n '));
if (only === 'after') {
  for (const b of ['Normal', 'Athletic', 'Anime']) { press('builds', b); press('views', 'Side'); for (const [d, wait] of [['Hop', 37], ['Run and stop', 120], ['Slap', 0]]) {
    press('drives', d === 'Slap' ? 'Still' : d); run(wait || 30); if (d === 'Slap') press('acts', 'Slap'); const rows = { a: [], b: [] }; for (let i = 0; i < 12; i++) { run(6); for (const k of ['a', 'b']) rows[k].push(Uint8ClampedArray.from(els[k].pic.data)); }
    shots.push(...rows.a, ...rows.b); png(`${out}/after-${b}-${d}.png`.toLowerCase().replace(/ /g, '-'), ...sheet(shots.splice(0), 12, 360)); } }
  process.exit(errors.length ? 1 : 0);
}
press('shapes', 'Two domes'); press('builds', 'Normal'); press('drives', 'Recorded'); console.log('ms a picture', run(60)); run(200); snap(); say('recorded'); press('drives', 'Evened out'); run(240); snap(); say('evened out'); press('drives', 'Sway'); slide(0, 2.6); run(240); say('sway'); slide(0, 1.9);
press('drives', 'Gait'); run(200); snap(); say('gait'); press('drives', 'Hop'); run(70); snap(); press('drives', 'Lean'); run(120); snap(); press('drives', 'Lie down'); run(120); snap(); save('big', 360);
press('drives', 'Still'); run(60); press('acts', 'Slap'); run(5); snap(); els.a.onpointerdown({ clientX: 220, clientY: 165, pointerId: 1 }); run(15); els.a.onpointermove({ clientX: 250, clientY: 215 }); run(20); snap(); els.a.onpointerup({}); run(60); slide(2, 2); run(60); say('dials'); save('touch', 360);
press('sizes', '168 px'); press('drives', 'Recorded'); for (let i = 0; i < 4; i++) { run(9); snap(); } save('small', 168); if (errors.length) console.log(errors);
press('sizes', '360 px'); slide(2, 1);
for (const [k, b] of [['Pair in front', 'Normal'], ['Pair in front', 'Athletic'], ['Pair in front', 'Anime'], ['Pair behind', 'Anime']]) { press('builds', b); press('shapes', k); press('drives', 'Evened out'); run(150); snap(); say(k + ' ' + b); press('drives', 'Lean'); run(140); snap(); }
save('pairs', 360); press('shapes', 'Pair in front'); press('builds', 'Anime'); for (const c of ['Bare', 'Tight suit', 'Sports bra']) { press('worn', c); press('drives', 'Gait'); slide(0, 2.7); run(160); snap(); say('worn ' + c); } slide(0, 1.9); press('drives', 'Still'); run(20); els.b.onpointerdown({ clientX: 120, clientY: 190, pointerId: 1 }); run(10); els.b.onpointermove({ clientX: 90, clientY: 240 }); run(30); snap(); els.b.onpointerup({}); save('worn', 360); press('worn', 'Bare'); press('shapes', 'Two domes'); run(5); say('back');
if (errors.length) console.log(errors);
