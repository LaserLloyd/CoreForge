// The command line of these tools: files first, then --name value. Numbers and lists of numbers are read as such.
export function options(base, files, use, argv = process.argv.slice(2)) {
  argv = argv.flatMap((a) => (/^--[a-z-]+=/.test(a) ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a])); const o = { ...base }, F = []; for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (!a.startsWith('--')) { F.push(a); continue; } const k = a.slice(2); if (k === 'help') stop(use); if (!(k in base)) stop(`no such option: --${k}\n${use}\noptions: ${Object.keys(base).map((q) => '--' + q).join(' ')}`); const v = argv[++i]; if (v == null) stop(`--${k} needs a value`); o[k] = read(v); if (typeof base[k] === 'number' && !(typeof o[k] === 'number' && o[k] - o[k] === 0)) stop(`--${k} needs a number, not ${v}`); }
  if (F.length !== files) stop(use); return { files: F, o };
}
/* 5 | 1,2,3 | 1,2,3;4,5,6 | a word */
function read(v) { const one = (s) => s.split(',').map(Number), rows = v.split(';').map(one); if (rows.flat().some((x) => x - x !== 0)) return v; return rows.length > 1 ? rows : rows[0].length > 1 ? rows[0] : rows[0][0]; }
export function stop(text) { console.error(text); process.exit(2); }
export const mm = (v) => (Array.isArray(v) ? v.map((x) => (x * 1000).toFixed(0)).join(',') : (v * 1000).toFixed(1) + ' mm');
