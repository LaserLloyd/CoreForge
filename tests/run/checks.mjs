/* The checks of the soft parts that need no browser, as the suite has them (tests/parts-flesh.js, -figure.js, -large.js, -bodies.js, -spring.js).

     node tests/run/checks.mjs            exit code 1 when one of them fails
     node tests/run/checks.mjs figure     only these: flesh, figure, large, bodies, spring

   All of the suite runs in a browser: python tests/run_browser_tests.py */
import { kitOf } from './kit.mjs';

let wrong = 0;
const all = { flesh: 'partsFlesh', figure: 'partsFigure', large: 'partsLarge', bodies: 'partsBodies', spring: 'partsSpring' }, asked = process.argv.slice(2);
const odd = asked.filter((k) => !Object.hasOwn(all, k));
if (odd.length) { console.error(`No such checks: ${odd.join(', ')}. There are ${Object.keys(all).join(', ')}.`); process.exit(2); }
for (const which of asked.length ? asked : Object.keys(all)) {
  const file = `parts-${which}.js`, name = all[which];
  const page = kitOf().load('tests/' + file), bad = [];
  let good = 0;
  await page[name]({
    check: (what, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) good++; else bad.push(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); },
    tick: (ms = 0) => new Promise((done) => setTimeout(done, ms)), load: async () => page, done() {}, real: false
  }).catch((e) => bad.push(String(e.stack)));
  console.log(`${file}: ${good} ok, ${bad.length} not`); bad.forEach((b) => console.log('  ' + b.slice(0, 400)));
  wrong += bad.length;
}
process.exitCode = wrong ? 1 : 0;
