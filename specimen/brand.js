/* brand.js: the page brand.html. The colours are worked out by the part `colour`. */
(function () {
  'use strict';
  const U = window.UIComponents, id = (name) => document.getElementById(name), frames = [...document.querySelectorAll('iframe')];
  const make = U.colourTheme;
  const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;
  const full = (text) => { const h = text.trim().replace('#', ''); return '#' + (h.length === 3 ? [...h].map((c) => c + c).join('') : h).toLowerCase(); };
  let themes = null, brand = '#c2410c', second = null;  // theme-lint: allow

  function dress(frame) {
    const doc = frame.contentDocument, theme = themes && themes.find((t) => (t.ground === 'light') === (frame.dataset.ground === 'light'));
    if (!theme || !doc || !doc.head) return;
    let sheet = doc.getElementById('brand-theme');
    if (!sheet) { sheet = doc.createElement('style'); sheet.id = 'brand-theme'; doc.head.append(sheet); }
    sheet.textContent = make.css([theme], brand);
    doc.documentElement.dataset.palette = theme.slug;
    doc.documentElement.dataset.theme = theme.ground === 'oled' ? 'amoled' : theme.ground;
    doc.documentElement.dataset.contrastProfile = 'standard';
  }

  function show() {
    U.validate(id('hex'), HEX.test(id('hex').value.trim()) ? null : 'Write a colour like #c2410c.');  // theme-lint: allow
    U.validate(id('hex2'), !id('hex2').value.trim() || HEX.test(id('hex2').value.trim()) ? null : 'Write a colour like #0f766e, or leave it empty.');  // theme-lint: allow
    if (HEX.test(id('hex').value.trim())) brand = full(id('hex').value);
    second = HEX.test(id('hex2').value.trim()) ? full(id('hex2').value) : null;
    themes = make(brand, { name: id('name').value.trim() || 'Brand', second, black: id('black').checked, corners: id('corners').value });
    id('pick').value = brand;
    id('pick2').value = second || themes[0].tokens['accent-2'];
    history.replaceState(null, '', brand);
    frames.forEach(dress);
    const said = themes.map((t) => {
      const on = make.contrast(t.tokens['on-accent'], t.tokens.accent).toFixed(1);
      return `${t.ground === 'light' ? 'Light' : 'Dark'}: ${t.tokens.accent === brand ? 'your colour as it is' : `your colour as ${t.tokens.accent}, so that it can be seen and read`}, its label ${on}:1.`;
    });
    id('says').textContent = said.join(' ');
  }

  // The strongest colours of a picture: its pixels in 24 hues, by how many there are and how colourful.
  async function coloursOf(file) {
    const picture = await createImageBitmap(file), size = 96, canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    pen.drawImage(picture, 0, 0, size, size);
    const px = pen.getImageData(0, 0, size, size).data, bins = new Map();
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 200) continue;
      const text = '#' + [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      const [L, C, H] = make.oklch(text), key = C < 0.04 ? (L < 0.35 ? 'dark' : null) : Math.round(H / 15) % 24;
      if (key === null) continue;
      const bin = bins.get(key) || { weight: 0, seen: new Map() };
      bin.weight += key === 'dark' ? 0.02 : C; bin.seen.set(text, (bin.seen.get(text) || 0) + 1);
      bins.set(key, bin);
    }
    return [...bins.values()].sort((a, b) => b.weight - a.weight).slice(0, 5).map((bin) => [...bin.seen].sort((a, b) => b[1] - a[1])[0][0]);
  }
  async function logo(file) {
    if (!file) return;
    const found = await coloursOf(file).catch(() => []);
    if (!found.length) { U.toast('No colour was found in that file.', { kind: 'warning' }); return; }
    const use = (c) => { id('hex').value = c; show(); };
    id('found').replaceChildren(...found.map((c) => U.node('button', { type: 'button', 'aria-label': 'Use ' + c, title: c, style: { background: c }, on: { click: () => use(c) } })));
    use(found[0]);
  }

  id('pick').addEventListener('input', (e) => { id('hex').value = e.target.value; show(); });
  id('pick2').addEventListener('input', (e) => { id('hex2').value = e.target.value; show(); });
  ['hex', 'hex2', 'name', 'black', 'corners'].forEach((n) => id(n).addEventListener('change', show));
  id('logo').addEventListener('change', (e) => logo(e.target.files[0]));
  document.addEventListener('dragover', (e) => { e.preventDefault(); id('drop').setAttribute('data-over', ''); });
  document.addEventListener('dragleave', () => id('drop').removeAttribute('data-over'));
  document.addEventListener('drop', (e) => { e.preventDefault(); id('drop').removeAttribute('data-over'); logo(e.dataTransfer.files[0]); });
  id('copy').addEventListener('click', async () => { await navigator.clipboard.writeText(`data-own-themes="${make.own(themes)}"`); U.toast('Copied', { kind: 'success' }); });
  id('form').addEventListener('submit', (e) => {
    e.preventDefault(); show();
    const link = Object.assign(document.createElement('a'), { download: themes[0].slug + '.css', href: URL.createObjectURL(new Blob([make.css(themes, brand, second)], { type: 'text/css' })) });
    link.click(); URL.revokeObjectURL(link.href);
  });
  document.querySelectorAll('.brand__which button').forEach((b) => b.addEventListener('click', () => {
    document.querySelector('.brand__views').dataset.side = b.dataset.side;
    document.querySelectorAll('.brand__which button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  frames.forEach((f) => f.addEventListener('load', () => dress(f)));
  id('hex').value = HEX.test(location.hash) ? full(location.hash) : brand;
  show();
})();
