/* brand-theme.js: a theme from one colour, in the browser. The same steps as forgeui/theme.py, on the same recipe
   (forgeui/theme_recipe.json); tests/parts-look.js compares the two. A change goes into both.

     const themes = brandTheme(recipe, '#c2410c', { name: 'Acme', second: '#0f766e' });   // dark and light
     brandTheme.css(themes, '#c2410c');                                                   // the stylesheet */
(function (global) {
  'use strict';
  const STEP = 0.004, WHITE = [255, 255, 255];
  const SURFACES = ['surface-0', 'surface-1', 'surface-2', 'surface-3', 'surface-4', 'surface-sunken', 'glass-3'];
  const rad = (d) => d * Math.PI / 180, turn = (d) => ((d % 360) + 360) % 360;
  const apart = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };

  function parse(text) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(text).trim());
    if (!m) throw new Error(`"${text}" is not a colour like #c2410c`);  // theme-lint: allow
    const h = m[1].length === 6 ? m[1] : [...m[1]].map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const linear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  function toOklch(rgb) {
    const [r, g, b] = rgb.map(linear);
    const l = Math.pow(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 1 / 3);
    const m = Math.pow(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 1 / 3);
    const s = Math.pow(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b, 1 / 3);
    const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, Math.hypot(a, bb), turn(Math.atan2(bb, a) * 180 / Math.PI)];
  }
  function channels(L, C, H) {
    const a = C * Math.cos(rad(H)), b = C * Math.sin(rad(H));
    const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3), m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3), s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  }
  function fromOklch(L, C, H) {
    const fits = (c) => channels(L, c, H).every((v) => v >= -0.0005 && v <= 1.0005);
    let low = 0, high = C;
    if (fits(C)) low = C; else for (let i = 0; i < 18; i++) { const middle = (low + high) / 2; if (fits(middle)) low = middle; else high = middle; }
    return channels(L, low, H).map((v) => { v = Math.min(1, Math.max(0, v)); return Math.floor((v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255 + 0.5); });
  }
  const luminance = (rgb) => { const [r, g, b] = rgb.map(linear); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const over = (c, alpha, ground) => c.map((v, i) => Math.floor(v * alpha + ground[i] * (1 - alpha) + 0.5));
  function hslHue([r, g, b]) {
    const top = Math.max(r, g, b), d = top - Math.min(r, g, b);
    if (!d) return 0;
    return 60 * (top === r ? (((g - b) / d) % 6 + 6) % 6 : top === g ? (b - r) / d + 2 : (r - g) / d + 4);
  }
  const number = (v) => v.toFixed(3).replace(/0+$/, '').replace(/\.$/, '').replace('0.', '.') || '0';
  const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');

  function make(recipe, brand, light, second) {
    const [L, C, H] = toOklch(brand), grey = C < 0.03, tint = light ? Math.min(0.012, 0.08 * C) : Math.min(0.021, 0.14 * C);
    const two = second && toOklch(second), scale = two ? Math.min(1.3, two[1] / 0.11) : 1;
    const S = two ? two[2] : !grey && apart(H, 188) < 48 ? 78 : 188, K = H >= 250 && H <= 330 && !grey ? H : 292;
    let D = recipe.danger_hues[0];
    const colours = {}, css = {};

    const hueOf = (name, lightness) => {
      if (name === 'b') return H >= 74 && H <= 118 ? H - (H - 72) * 0.75 * Math.min(1, Math.max(0, (0.80 - lightness) / 0.22)) : H;
      return name === 's' ? S : name === 'k' ? K : name === 'd' ? D : parseFloat(name);
    };
    const lightOf = (text) => { const v = parseFloat(text); return text.endsWith('+') && !grey ? Math.max(v, Math.min(L, 0.87) + v - 0.77) : v; };
    const chromaOf = (text, hue) => (text[0] === 'n' ? parseFloat(text.slice(1)) * tint : text[0] === 'b' ? parseFloat(text.slice(1)) * C : parseFloat(text)) * (hue === 's' ? scale : 1);
    function flat(name) {
      if (name === 'white') return WHITE;
      const [colour, alpha] = colours[name];
      return alpha === 1 ? colour : over(colour, alpha, flat(name === 'glass-3' || name === 'canvas-mask' ? 'surface-0' : 'surface-2'));
    }
    function solve(lightness, chroma, hue, floors) {
      const at = (v) => fromOklch(v, chroma, hueOf(hue, v));
      let colour = at(lightness);
      for (const [floor, name] of floors) {
        const ground = flat(name), way = luminance(ground) < 0.18 ? STEP : -STEP;
        while (contrast(colour, ground) < floor + 0.03 && lightness > 0 && lightness < 1) { lightness = Math.min(1, Math.max(0, lightness + way)); colour = at(lightness); }
      }
      return colour;
    }
    const ink = fromOklch(0.19, Math.min(0.045, C * 0.4), hueOf('b', 0.19));
    const label = (names) => [WHITE, ink, [0, 0, 0]].find((c) => names.every((n) => contrast(c, flat(n)) >= 4.53));

    function accent() {
      const ground = flat('surface-1'), need = light ? 3.03 : 0.36 * contrast(flat('text-link'), ground), at = (v) => fromOklch(v, C, hueOf('b', v));
      let lightness = L, colour = brand;
      if (grey) { lightness = light ? Math.min(lightness, 0.40) : Math.max(lightness, 0.90); colour = at(lightness); }
      else if (contrast(colour, ground) < need) {
        if (light) while (contrast(colour, WHITE) < 4.7) { lightness -= STEP; colour = at(lightness); }
        else while (contrast(colour, ground) < need) { lightness += STEP; colour = at(lightness); }
      }
      while (contrast(colour, WHITE) < 4.53 && contrast(colour, ink) < 4.7) { lightness -= STEP; colour = at(lightness); }
      const lighter = at(Math.min(0.97, lightness + 0.035));
      let steps;
      if (contrast(colour, WHITE) < 4.53) {
        let down = lightness - 0.04;
        steps = [lighter, at(down)];
        while (contrast(steps[1], ink) < 4.6 && down < lightness) { down += STEP; steps[1] = at(down); }
      } else steps = contrast(lighter, WHITE) >= 4.6 && !light ? [lighter, at(lightness - 0.05)] : [at(lightness - 0.045), at(lightness - 0.09)];
      ['accent', 'accent-hover', 'accent-pressed'].forEach((n, i) => { colours[n] = [i ? steps[i - 1] : colour, 1]; });
      if (!grey) {
        const rules = recipe.rows.find((r) => r[0] === 'danger').slice(1, 3).map((cell) => cell.split(' ').map(parseFloat));
        const far = recipe.danger_hues.find((h) => rules.every(([l, c]) => [brand, colour].every((own) => apart(hslHue(fromOklch(l, c, h)), hslHue(own)) >= 32)));
        if (far !== undefined) D = far;
      }
    }
    function chart(n) {
      const hues = [...recipe.chart_hues];
      for (const own of grey ? [S] : [H, S]) hues.splice(hues.reduce((best, h, i) => apart(h, own) < apart(hues[best], own) ? i : best, 0), 1);
      return hues[n - 1];
    }
    const write = ([c, alpha]) => alpha === 1 ? hex(c) : `rgba(${c.join(',')},${number(alpha)})`;  // theme-lint: allow
    const cut = (text) => text.split('/').map((s) => s.trim());
    const fill = (m, inside) => {
      const [name, alpha] = cut(inside);
      return name.endsWith(' rgb') ? colours[name.slice(0, -4)][0].join(',') : `rgba(${colours[name][0].join(',')},${number(parseFloat(alpha))})`;  // theme-lint: allow
    };
    function floorsOf(text) {
      if (!text) return [];
      const [floors, mode] = text.split('|').map((s) => s.trim());
      if (mode && (mode === 'light') !== light) return [];
      return floors.split(',').flatMap((part) => { const [floor, ...names] = part.trim().split(' '); return names.flatMap((n) => (n === 'all' ? SURFACES : [n]).map((g) => [parseFloat(floor), g])); });
    }

    for (const [name, dark, day, floor] of recipe.rows) {
      const rule = light ? day : dark, floors = floorsOf(floor);
      if (name === 'accent') accent();
      else if (rule.startsWith('= ')) { const [source, alpha] = cut(rule.slice(2)); colours[name] = alpha ? [colours[source][0], parseFloat(alpha)] : colours[source]; }
      else if (rule.startsWith('label ')) colours[name] = [label(rule.split(' ').slice(1)), 1];
      else if (rule.startsWith('cat ')) colours[name] = [solve(light ? 0.50 : 0.78, 0.125, String(chart(parseInt(rule.slice(4), 10))), floors), 1];
      else if (/^[.\d]+\+? [nb.\d]+ [\w.]+( \/ [.\d]+)?$/.test(rule)) {
        const [look, alpha] = rule.split(' / '), [l, c, h] = look.split(' ');
        colours[name] = [solve(lightOf(l), chromaOf(c, h), h, floors), alpha ? parseFloat(alpha) : 1];
      } else if (!colours[name]) { css[name] = rule.replace(/\{([^}]*)\}/g, fill); continue; }
      css[name] = write(colours[name]);
    }
    recipe.not_tokens.forEach((n) => { delete css[n]; });
    return Object.assign(css, recipe.geometry);
  }

  function brandTheme(recipe, brand, { name = 'Brand', second = null } = {}) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';
    return ['dark', 'light'].map((ground) => {
      const light = ground === 'light', tokens = make(recipe, parse(brand), light, second ? parse(second) : null);
      return { slug: slug + (light ? '-light' : ''), name: name + (light ? ' Light' : ''), family: slug, ground, themeColor: tokens['surface-0'], swatch: tokens.accent, tokens };
    });
  }
  brandTheme.own = (themes) => themes.map((t) => [t.slug, t.name, t.ground, t.themeColor, t.swatch, t.family].join('|')).join('; ');
  brandTheme.css = (themes, brand, second) => [
    `/* ${themes[0].name}: made from ${brand}${second ? ' and ' + second : ''} by \`python -m forgeui theme\`. Load it after ui-theme.css.\n   data-own-themes: ${brandTheme.own(themes)} */`,
    ...themes.map((t) => `[data-palette="${t.slug}"] {\n  color-scheme: ${t.ground === 'light' ? 'light only' : 'dark'};\n${Object.entries(t.tokens).map(([k, v]) => `  --${k}: ${v};`).join('\n')}\n}`)
  ].join('\n\n') + '\n';
  brandTheme.contrast = (a, b) => contrast(parse(a), parse(b));
  brandTheme.oklch = (text) => toOklch(parse(text));
  global.brandTheme = brandTheme;
})(typeof window === 'undefined' ? globalThis : window);
