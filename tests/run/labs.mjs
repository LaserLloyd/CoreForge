/* The tools of labs/soft-shapes, labs/soft-sizes, labs/soft-moves, labs/soft-demo and labs/soft-figure on figures made here: what they find, fit and keep.

     node tests/run/labs.mjs              exit code 1 when one of them fails */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
import { ROOT } from './kit.mjs';
import { readGlb } from '../../labs/soft-shapes/glb.js';
import { sample } from '../../labs/soft-shapes/sample.mjs';
import { shape } from '../../labs/soft-sizes/shape.mjs';
import { engineOf } from '../../labs/soft-sizes/moves.mjs';
import { keeps, within } from '../../labs/soft-sizes/volume.mjs';

let good = 0, wrong = 0;
const check = (what, ok, got = '') => { if (ok) good++; else { wrong++; console.log(`  ${what}: ${got}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'soft-')), at = (name) => path.join(dir, name);
const run = (file, ...given) => { const r = spawnSync(process.execPath, [path.join(ROOT, 'labs', file), ...given.map(String)], { encoding: 'utf8', cwd: dir }); return { code: r.status, text: r.stdout + r.stderr }; };

/* One figure gets the chest of another that is larger and faces another way. */
fs.writeFileSync(at('body.glb'), Buffer.from(sample()));
fs.writeFileSync(at('shape.glb'), Buffer.from(sample({ radius: .095, stands: .115, apart: .2, faces: [.5, 0, .866] })));
const before = fs.readFileSync(at('body.glb')), fitted = run('soft-shapes/fit.mjs', 'body.glb', 'shape.glb', 'new.glb', '--shape-faces', '0.5,0,0.866');
check('fit: within its limits', fitted.code === 0, fitted.text);
check('fit: the figure it was given is as it was', before.equals(fs.readFileSync(at('body.glb'))));
if (fitted.code === 0) {
  const a = readGlb(before), b = readGlb(fs.readFileSync(at('new.glb'))), moved = (low, high) => { let most = 0; for (let i = 0; i < a.pos.length; i += 3) if (a.pos[i + 1] >= low && a.pos[i + 1] < high) most = Math.max(most, Math.hypot(a.pos[i] - b.pos[i], a.pos[i + 1] - b.pos[i + 1], a.pos[i + 2] - b.pos[i + 2])); return most; };
  check('fit: the same places and triangles, in the same order', a.pos.length === b.pos.length && a.tri.every((v, i) => v === b.tri[i]));
  check('fit: the chest has changed and the rest has not', moved(1, 1.45) > .02 && moved(0, .9) === 0 && moved(1.55, 9) === 0, [moved(1, 1.45), moved(0, .9), moved(1.55, 9)]);
  let sum = 0; for (let i = 0; i < b.weights.length; i += 4) sum = Math.max(sum, Math.abs(b.weights[i] + b.weights[i + 1] + b.weights[i + 2] + b.weights[i + 3] - 1));
  check('fit: what each joint carries still adds up to one', sum < 1e-3, sum);
}
check('fit: never onto a file it was given', run('soft-shapes/fit.mjs', 'body.glb', 'shape.glb', 'body.glb').code === 2 && before.equals(fs.readFileSync(at('body.glb'))));
const seen = run('soft-shapes/check.mjs', 'body.glb');
check('check: finds both, and no skin that cuts through itself', seen.code === 0 && /left: base at/.test(seen.text) && /right: base at/.test(seen.text), seen.text);

/* The engine on plain shapes: what is in it stays in it. */
const make = engineOf();
for (const [kind, mm, cover, move] of [['bust', 80, 'bare', 'run'], ['bust', 80, 'bra', 'halt'], ['bust', 240, 'bare', 'turn'], ['bust', 450, 'sport', 'lean'], ['belly', 130, 'bare', 'run'], ['buttocks', 90, 'bare', 'halt']]) {
  const q = keeps(make, shape(kind, mm / 1000), cover, move);
  check(`volume: ${kind} ${mm} ${cover} ${move}`, within(q, mm), JSON.stringify(q)); if (move === 'halt') check(`volume: ${kind} ${mm} ${cover} is as drawn after it`, q.rests && q.left < 1e-7, JSON.stringify(q));
}
{ const r = run('soft-moves/after.mjs', '--check', '--moves', 'hop,slap', '--covers', 'bare,sport'); check('after: it swings on after a hop and a slap, and then ends', r.code === 0, r.text); }
for (const only of ['hand', 'fast']) { const r = run('soft-sizes/touch.mjs', '--size', 240, '--only', only); check(`touch: ${only}`, r.code === 0, r.text); }
/* A whole figure of each build, and a character at the size of a chat: neither stiff nor wild. */
for (const only of ['normal', 'athletic', 'anime']) { const r = run('soft-moves/builds.mjs', '--only', only, '--covers', 'bare'); check(`builds: ${only}`, r.code === 0, r.text); }
{ const r = run('soft-moves/chat.mjs', '--check', '--sides', 168, '--only', 'talk,turn,poke'); check('chat: a chest lives at 168 px, and after a poke comes to rest as drawn', r.code === 0, r.text); }
{ const r = run('soft-moves/chat.mjs', '--worse', '--tries', 'half as lively again,twice as damped'); check('chat: one that is too lively fails, and one that is too stiff', r.code === 0 && !/PASSES/.test(r.text) && (r.text.match(/fails/g) || []).length === 2, r.text); }
/* The page that shows two checkouts side by side: here this one against itself. */
{ const r = run('soft-demo/build.mjs', ROOT, 'demo.html'), page = r.code === 0 ? fs.readFileSync(at('demo.html'), 'utf8') : '';
  check('demo: one page with both engines and nothing left to fill in', r.code === 0 && page.split('softFigure').length > 2 && !/\/\*(FIGURE|DRAW|OLD|NEW|WALKS|BALLS|APP)\*\//.test(page), r.text); }
{ const r = run('soft-demo/showcase.mjs', ROOT, 'showcase'), ok = r.code === 0 && fs.existsSync(at('showcase/index.html')), page = ok ? fs.readFileSync(at('showcase/demo.html'), 'utf8') : '', names = ok ? [...fs.readFileSync(at('showcase/index.html'), 'utf8').matchAll(/\['(?:shapes|builds|worn|drives|acts)','([^']+)'\]/g)].map((m) => m[1]) : [];
  check('showcase: built, and every move it offers is a button of the page in it', names.length > 20 && names.every((n) => page.includes(`'${n}'`) || new RegExp(`\\b${n}\\b`).test(page)), r.text + names); }
/* A whole mannequin: its skin is closed, a few of its moves are within every limit, and the page for a phone holds all it needs. */
{ const { makeBody } = await import('../../labs/soft-figure/body.js'), { tri } = makeBody('normal'), sides = new Map(); for (let f = 0; f < tri.length; f += 3) for (let k = 0; k < 3; k++) { const a = tri[f + k], b = tri[f + (k + 1) % 3], q = `${Math.min(a, b)},${Math.max(a, b)}`; sides.set(q, (sides.get(q) || 0) + 1); } check('figure: one closed skin', [...sides.values()].every((n) => n % 2 === 0), sides.size); }
for (const [build, moves] of [['normal', 'hop,slap,sit'], ['anime', 'slap']]) { const r = run('soft-figure/run.mjs', '--builds', build, '--covers', 'bare', '--bars', 'arms', '--moves', moves, '--jobs', 3); check(`figure: ${build} ${moves}`, r.code === 0, r.text); }
{ const r = run('soft-figure/build-page.mjs', at('figure.html')), page = r.code === 0 ? fs.readFileSync(at('figure.html'), 'utf8') : ''; check('figure: one page with nothing left to fill in, and nothing it asks the network for', page.includes('softFigure') && !/\/\*(STAGE|PARTS|TRACKS|APP)\*\//.test(page) && !/<script[^>]+src=/.test(page), r.text); }
fs.rmSync(dir, { recursive: true });
console.log(`labs: ${good} ok, ${wrong} not`);
process.exitCode = wrong ? 1 : 0;
