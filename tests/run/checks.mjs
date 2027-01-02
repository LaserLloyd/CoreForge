/* The checks of the soft parts that need no browser, as the suite has them (tests/parts-flesh.js, -bodies.js, -spring.js).

     node tests/run/checks.mjs            exit code 1 when one of them fails

   All of the suite runs in a browser: python tests/run_browser_tests.py */
import { kitOf } from './kit.mjs';

let wrong = 0;
for (const [file, name] of [['parts-flesh.js', 'partsFlesh'], ['parts-bodies.js', 'partsBodies'], ['parts-spring.js', 'partsSpring']]) {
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
