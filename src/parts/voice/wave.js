  /* ---- The line that moves with the voice: what was said last stands at the end, older sound goes away to the start ---- */
  const BAR = 80;                                                         // ms of sound in one bar
  const height = (db) => Math.max(0, Math.min(1, (db + 58) / 52));
  function wave() {
    const canvas = node('canvas', { class: 'ui-voice__wave', 'aria-hidden': 'true' }), bars = [];
    let at = 0, frame = 0;
    function draw() {
      const w = canvas.clientWidth, h = canvas.clientHeight, k = global.devicePixelRatio || 1; if (!w) return;
      if (canvas.width !== Math.round(w * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); }
      const g = canvas.getContext('2d'), look = global.getComputedStyle(canvas), step = 5, slide = Math.min(1, (global.performance.now() - at) / BAR) * step, rtl = look.direction === 'rtl';
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = look.color;
      if (UI.still()) {                                                   // less motion: one bar that says how loud it is
        g.globalAlpha = .25; g.beginPath(); g.roundRect(0, h / 2 - 2, w, 4, 2); g.fill(); const wide = w * Math.max(0, ...bars.slice(-4));
        g.globalAlpha = 1; g.beginPath(); g.roundRect(rtl ? w - wide : 0, h / 2 - 2, wide, 4, 2); g.fill(); return;
      }
      for (let i = 0; i * step < w + step; i++) {
        const v = bars[bars.length - 1 - i], tall = v === undefined ? 2 : Math.max(2, v * h), x = w - i * step - slide;
        g.globalAlpha = v === undefined ? .35 : 1; g.beginPath(); g.roundRect(rtl ? w - x - 3 : x, (h - tall) / 2, 3, tall, 1.5); g.fill();
      }
    }
    const run = () => { draw(); frame = global.requestAnimationFrame(run); };
    return {
      node: canvas, add(db) { bars.push(height(db)); at = global.performance.now(); if (bars.length > 600) bars.shift(); if (frame && UI.still()) { if (bars.length % 4 === 0) draw(); } },
      go() { if (frame) return; if (UI.still()) { frame = -1; draw(); } else run(); }, end() { if (frame > 0) global.cancelAnimationFrame(frame); frame = 0; }
    };
  }
