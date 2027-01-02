/* Do the limits of builds.mjs bite? The same engine, made worse on purpose in ways that are easy to miss by eye: every one of them has to fail.

     node worse.mjs [--only normal,athletic,anime] [--tries "3 pictures late,too little"] [--root <another checkout>]          exit code 1 when one passes, or the engine as it is fails */
import { softFigure } from './moves.mjs';
import { trial, faults } from './builds.mjs';
const arg = (n, or) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1]; };
const way = (more) => (list, places, o) => softFigure(list, places, { ...o, way: { ...o.way, ...more } });
const set = (more) => (list, places, o) => softFigure(list.map((m) => ({ ...m, set: { ...m.set, ...more } })), places, o);
/* What comes out of it, changed: everything else of the figure stays what it was. */
const after = (change) => (list, places, o) => { const s = softFigure(list, places, o), one = change(), step = s.step.bind(s); return new Proxy(s, { get: (t, k) => (k === 'step' ? (...a) => one(step(...a)) : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }); };
const times = (...by) => after(() => (u) => u.map((v, i) => v * by[i % 3])), late = (n) => after(() => { const all = []; return (u) => { all.push(Float32Array.from(u)); return all.length > n ? all.shift() : all[0]; }; });
export const WORSE = {
  'too little': way({ amount: .7 }), 'too much': way({ amount: 1.3 }), '3 pictures late': late(3), '12 pictures late': late(12), 'nothing to the front': times(1, 1, 0), 'twice to the front': times(1, 1, 2),
  'less to the side': times(.6, 1, 1), 'twice to the side': times(2, 1, 1), 'further up and down': times(1, 1.35, 1), 'in columns': way({ light: true }), 'as in life': way({ real: 1 }), 'stops dead': set({ goesOn: 0, damp: .38 }), 'rings on': set({ damp: .12, rises: 0, catches: 0 })
};
if (process.argv[1] && import.meta.url === new URL('file://' + process.argv[1]).href) {
  let wrong = 0; const tries = arg('tries', ['as it is', ...Object.keys(WORSE)].join()).split(',');
  for (const b of arg('only', 'normal,athletic,anime').split(',')) for (const name of tries) {
    const bad = faults(b, 'bare', trial(b, 'bare', WORSE[name] || softFigure)), ok = !!bad.length === name in WORSE; wrong += !ok;
    console.log(`${ok ? 'ok ' : 'NOT'} ${b.padEnd(8)} ${name.padEnd(20)} ${name in WORSE ? (bad.length ? `fails ${String(bad.length).padStart(2)}: ${bad.slice(0, 2).join('; ')}` : 'passes, and must not') : bad.length ? `fails: ${bad[0]}` : 'passes'}`);
  }
  process.exitCode = wrong ? 1 : 0;
}
