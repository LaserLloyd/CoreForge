/* media-art.js: pictures for the specimen, drawn from a number: hills, water, a sun or a moon, trees. Nobody's photos. */
(function () {
  'use strict';
  const NAMES = ['Harbour', 'North ridge', 'Old mill', 'Salt lake', 'Pine valley', 'Lighthouse', 'High moor', 'River bend', 'Quiet bay', 'Red dunes', 'First snow', 'Cedar hill'];
  const SHAPES = [[3, 2], [4, 3], [2, 3], [16, 9], [1, 1], [3, 4], [21, 9], [3, 2]];
  const dice = (seed) => { let n = seed * 7919 + 17; return () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; };
  const tone = (h, s, l) => `hsl(${h} ${s}% ${l}%)`;                 /* theme-lint: allow */

  /** Paint scene `seed` on a canvas of this size. `night` and `warm` make versions to compare. */
  function paint(c, seed, more = {}) {
    const g = c.getContext('2d'), W = c.width, H = c.height, r = dice(seed + 1), hue = Math.floor(r() * 360), night = more.night;
    const sky = g.createLinearGradient(0, 0, 0, H * .7), top = night ? 14 : 48, low = night ? 34 : 84;
    sky.addColorStop(0, tone(hue, 55, top)); sky.addColorStop(1, tone(hue + 40, 70, low));
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const sx = W * (.2 + r() * .6), sy = H * (.18 + r() * .2), sr = Math.min(W, H) * .08;
    g.fillStyle = tone(night ? 220 : 45, night ? 20 : 95, 90); g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();
    for (let k = 0; k < 4; k++) {
      const base = H * (.42 + k * .13), a = r() * 6, b = 1 + r() * 2.5, high = H * (.13 - k * .02);
      g.fillStyle = tone(hue + 150 + k * 14, 34, (night ? 26 : 58) - k * (night ? 5 : 11));
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= 60; x++) { const u = x / 60; g.lineTo(u * W, base - high * (Math.sin(a + u * 6 * b) * .6 + Math.sin(a * 2 + u * 13) * .4)); }
      g.lineTo(W, H); g.fill();
    }
    const trees = 5 + Math.floor(r() * 12);
    for (let k = 0; k < trees; k++) {
      const x = r() * W, y = H * (.82 + r() * .16), h = H * (.08 + r() * .12);
      g.fillStyle = tone(hue + 130, 40, night ? 9 : 20); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * .3, y); g.lineTo(x - h * .3, y); g.fill();
    }
    return c;
  }
  const blob = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const urls = new Map();
  /** The address of scene `seed`, `long` px on its long side. Drawn once. */
  function url(seed, long, more) {
    const key = [seed, long, JSON.stringify(more || '')].join();
    if (!urls.has(key)) {
      const [a, b] = SHAPES[seed % SHAPES.length], k = long / Math.max(a, b);
      urls.set(key, blob(paint(canvas(Math.round(a * k), Math.round(b * k)), seed, more), 'image/jpeg', .86).then((x) => URL.createObjectURL(x)));
    }
    return urls.get(key);
  }
  /** An item for the gallery. */
  async function item(n, more) {
    const seed = n % 36, [a, b] = SHAPES[seed % SHAPES.length], k = 1600 / Math.max(a, b);
    return Object.assign({ id: 'p' + n, src: (await url(seed, 1600)) + '#' + n, thumb: await url(seed, 360), width: Math.round(a * k), height: Math.round(b * k), mime: 'image/jpeg',
      name: `${NAMES[seed % 12].toLowerCase().replace(' ', '-')}-${n + 1}.jpg`, alt: NAMES[seed % 12], color: tone(Math.floor(dice(seed + 1)() * 360), 40, 55) }, more);
  }
  window.mediaArt = { paint, canvas, blob, url, item, names: NAMES };
})();
