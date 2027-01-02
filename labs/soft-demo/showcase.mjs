/* The showcase: eight moves at a press and the page of build.mjs in it: node showcase.mjs <older checkout> <folder>, showcase/ beside this file if left out */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), [old, to = path.join(here, 'showcase')] = process.argv.slice(2);
if (!old) { console.error('node showcase.mjs <older checkout> [<folder>]'); process.exit(1); }
fs.mkdirSync(to, { recursive: true }); const page = path.join(to, 'demo.html'), built = spawnSync(process.execPath, [path.join(here, 'build.mjs'), old, page], { stdio: 'inherit' }); if (built.status) process.exit(1);
let s = fs.readFileSync(page, 'utf8');
const swap = (a, b) => { if (s.split(a).length !== 2) throw new Error('showcase: not there once: ' + a); s = s.replace(a, () => b); };
/* How lively the new engine is: as it comes, or half as much again. */
swap('<div class="row" id="shapes">', '<div class="row" id="feel"><b>New engine feel</b></div><div class="row" id="shapes">');
swap('let phase = 0;', 'let phase = 0, more = 1.5;');
swap('lively: dial.lively, set: e.n === 2 ? FOUR : Object', 'lively: dial.lively * (e.own ? more : 1), set: e.n === 2 ? FOUR : Object');
swap("  buttons('worn',", "  buttons('feel', ['As it comes', 'Extra lively'], 'Extra lively', (n) => { more = n === 'As it comes' ? 1 : 1.5; rebuild(); });\n  buttons('worn',");
/* It tells the page around it how tall it is, and presses its own buttons when that page asks. */
const end = s.lastIndexOf('</body></html>');
s = s.slice(0, end) + `<script>{
  const tell = () => parent.postMessage({ demoHeight: document.body.scrollHeight + 4 }, '*'); new ResizeObserver(tell).observe(document.body); tell();
  addEventListener('message', (e) => { if (e.source !== parent || !Array.isArray(e.data && e.data.press)) return; for (const [row, name] of e.data.press) { const r = document.getElementById(row), b = r && [...r.querySelectorAll('button')].find((q) => q.textContent === name); if (b) b.click(); } });
}</script></body></html>\n`;
fs.writeFileSync(page, s); fs.copyFileSync(path.join(here, 'showcase.html'), path.join(to, 'index.html'));
