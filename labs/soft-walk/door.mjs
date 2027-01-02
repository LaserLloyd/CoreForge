// node door.mjs <out folder> [CoreForge checkout]: today's sources of src/parts/stage behind the door of this bench (SEAM.md): writes softfigure.js, puts soft.js, cage.js and motion.js beside it. Then: node sim.mjs --engine <out folder>/soft.js
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [out, root = path.resolve(HERE, '../..')] = process.argv.slice(2);
if (!out || (fs.existsSync(out) && fs.realpathSync(out) === path.join(HERE, 'engine'))) { console.error('node door.mjs <out folder> [CoreForge checkout]; not onto engine/ itself: that is the engine to compare with'); process.exit(2); }
const S = path.join(root, 'src/parts/stage'), read = (f) => fs.readFileSync(path.join(S, f), 'utf8');
const dirs = [S, path.join(root, 'src/parts')], all = dirs.flatMap((d) => (d === S ? fs.readdirSync(d).filter((q) => q.endsWith('.js')) : ['ui-stage.js']).map((f) => fs.readFileSync(path.join(d, f), 'utf8')));
const find = (name) => { for (const t of all) { const m = t.match(new RegExp(`^  (?:const ${name} = (?:[^\\n]*;|[\\s\\S]*?\\n  };)|function ${name}\\([\\s\\S]*?\\n  })[^\\n]*$`, 'm')); if (m) return m[0]; } throw new Error('not found: ' + name); };
const files = ['presets.js', 'flesh.js', 'contact.js', 'cloth.js', 'flesh-worn.js', 'flesh-size.js', 'flesh-skin.js', 'flesh-hard.js', 'flesh-layers.js', 'flesh-figure.js'].map(read).join('\n');
const head = "const { PI, abs, min, max, sin, cos, round, floor, exp, sqrt } = Math;\nconst own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);";
const extra = ['num', 'clamp', 'smooth', 'atOnce', 'SIDES', 'MEETS', 'STEP', 'spline', 'PULL_SEEN'].map(find).join('\n');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'softfigure.js'), `// Put together from CoreForge's src/parts/stage by door.mjs: do not edit here. MIT-0, Copyright 2026 Laser Lloyd\n${head}\n${extra}\n${files}\nexport { softFigure, SOFT_BODIES, CLOTHS, COVERS };\n`);
for (const f of ['soft.js', 'cage.js', 'motion.js']) fs.copyFileSync(path.join(HERE, 'engine', f), path.join(out, f));
fs.writeFileSync(path.join(out, 'package.json'), '{ "private": true, "type": "module" }\n');
