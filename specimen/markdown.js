/* The page about message text: made-up replies, played as if a model wrote them. */
(function () {
  'use strict';
  const UI = window.UIComponents, $ = (id) => document.getElementById(id), F = '```';
  const standard = `<think>
They want to compare three ways to keep a cache warm. I should be short, give a table with numbers, and one piece of code.

First the obvious one: a timer. It is simple, but it also works when nobody is there. Then "stale while refresh", which is what most people want. Then nothing at all, as the honest third.
</think>

## Three ways to keep it warm

The short answer: **serve the old copy and refresh it behind the scenes**. Nobody waits, and the work follows the traffic.[^1]

| Way | First answer | Load at night | Lines |
|:--|--:|--:|--:|
| Timer | 12 ms | 1,440 calls | 9 |
| Old copy, then refresh | 14 ms | 3 calls | 21 |
| Nothing | 900 ms | 0 calls | 0 |

> [!TIP]
> Press a heading of the table to sort it.

${F}js
async function warm(key, load) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const fresh = load().then((value) => cache.set(key, { value, until: Date.now() + 60_000 }));
  return hit ? hit.value : (await fresh).value;   // the old copy at once, a new one for the next
}
${F}

- [x] Works without a timer
- [ ] Several servers: they need one cache between them

It holds as long as $t_{old} \\le 60$ s. More in [the notes](https://notes.example/cache), and a picture of the harbour, because every report needs one:

![Harbour at dusk](media/picture)

[^1]: Measured on a small machine with 200 visitors a minute.
`;
  const roleplay = `<think>
Keep Mira careful and Bo loud. The lamp should matter. End on something open.
</think>

*Rain drums on the roof of the lighthouse. Mira turns the lamp down until only the edge of the table shows.*

Mira: "Did you hear that?" *She does not wait for an answer.* "Somebody is on the stairs."

Bo: *puts the bread down* "That is the wind. It is *always* the wind."

_It was not the wind last time._

~stay behind me~

The door gives. Bo grabs the oar. "WHO IS THERE?" His voice cracks on the last word.

[Scene: the stairs, one minute later]

"Only me," says a small voice. *A wet dog walks in, followed by the ferryman* "He got off the boat before I did."

((Shall we meet the ferryman next, or stay with the dog?))

* * *
`;
  const own = `Roll for it: 2d6+1 against the storm.

{{Get the rope before the tide turns}} and then "hold on" to it.

NOTE: the ladder is wet.`;
  const samples = { 'An answer with everything': standard, 'A role play': roleplay, 'For your rules': own };
  const cp = window.markdownCorpus;
  const pick = $('sample'); Object.keys(samples).forEach((n) => pick.add(new Option(n)));
  const nasty = document.createElement('optgroup'); nasty.label = 'Texts that break things'; Object.keys(cp.texts).forEach((n) => { if (cp.texts[n].trim()) nasty.append(new Option(n, 'x:' + n)); }); cp.reasoning.forEach(([n]) => nasty.append(new Option('thinking: ' + n, 'r:' + n))); pick.append(nasty);
  const textOf = (v) => (v.startsWith('x:') ? cp.texts[v.slice(2)] : v.startsWith('r:') ? cp.reasoning.find(([n]) => n === v.slice(2))[1] : samples[v]);

  const mine = { extends: 'roleplay', rules: [
    { name: 'plan', open: '{{', close: '}}', style: 'accent', hide: true },
    { name: 'dice', pattern: '\\b\\d*d\\d+(?:[+-]\\d+)?\\b', flags: 'i', color: '--cat-4' },
    { name: 'label', pattern: '^NOTE:.*', style: 'critical', alone: true },
    { name: 'whisper', on: false }
  ] };
  /* A harbour at dusk, drawn here so that the page needs no picture file. */
  const harbour = (() => { const c = document.createElement('canvas'); c.width = 960; c.height = 420; const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 270); sky.addColorStop(0, '#1d2447'); sky.addColorStop(.6, '#a8506b'); sky.addColorStop(1, '#f5b36b'); g.fillStyle = sky; g.fillRect(0, 0, 960, 270); g.fillStyle = '#ffe2a8'; g.beginPath(); g.arc(640, 262, 44, 0, 7); g.fill(); const sea = g.createLinearGradient(0, 262, 0, 420); sea.addColorStop(0, '#7d4860'); sea.addColorStop(1, '#141a33'); g.fillStyle = sea; g.fillRect(0, 262, 960, 158); g.fillStyle = '#ffd89a'; for (let i = 0; i < 14; i++) g.fillRect(640 - 60 + i * 3, 272 + i * 10, 120 - i * 6, 2); g.fillStyle = '#0d1226'; g.fillRect(90, 120, 20, 146); g.fillRect(78, 104, 44, 20); g.fillRect(60, 258, 180, 12); g.beginPath(); g.moveTo(330, 286); g.lineTo(520, 286); g.lineTo(492, 318); g.lineTo(352, 318); g.fill(); g.fillRect(420, 190, 5, 98); g.beginPath(); g.moveTo(430, 194); g.lineTo(500, 276); g.lineTo(430, 276); g.fill(); return c.toDataURL('image/png'); })();   // theme-lint: allow
  const media = (url) => (url === 'media/picture' ? harbour : url);
  const common = { images: false, media, voices: { Mira: '--cat-2', Bo: '--cat-6' }, album: 'reply' };

  /* ---- Playing a reply ---- */
  let mode = 'standard', rules = mine, timer = 0;
  const reply = UI.markdown($('reply'), Object.assign({ mode, onQuote: (q) => { $('quoted').textContent = q; } }, common));
  const quiet = () => { clearInterval(timer); timer = 0; $('stop').disabled = true; $('play').textContent = 'Play'; };
  const whole = () => { quiet(); reply.set(textOf(pick.value), false, { stats: { seconds: 6.4 } }); };
  function play() {
    quiet(); const text = textOf(pick.value); let at = 0; reply.set('', true); $('stop').disabled = false;
    timer = setInterval(() => { const n = Math.max(1, Math.round(Number($('speed').value) * (.4 + Math.random() * 1.2))), piece = text.slice(at, at + n); at += n; reply.push(piece); if (at >= text.length) { quiet(); reply.done(); } }, 50);
  }
  $('play').onclick = play; $('stop').onclick = () => { quiet(); reply.stop(); };
  pick.onchange = whole; $('thinking').onchange = (e) => reply.options({ thinking: e.target.value });
  $('mode').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.mode; [...$('mode').children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); pick.value = { standard: 'An answer with everything', roleplay: 'A role play', custom: 'For your rules' }[mode]; reply.options({ mode: mode === 'custom' ? rules : mode }); if (timer) play(); else whole(); };
  $('copy').onclick = () => reply.copy().then(() => UI.toast('Copied')); $('copy-plain').onclick = () => reply.copy('plain').then(() => UI.toast('Copied'));
  $('source').onclick = (e) => { reply.source(); e.target.setAttribute('aria-pressed', String(reply.el.hasAttribute('data-ui-source'))); };
  $('find').oninput = (e) => { const n = reply.find(e.target.value.trim()); $('count').textContent = e.target.value.trim() ? n + ' found' : ''; };

  /* ---- Formulas ---- */
  const sums = String.raw`The roof is a triangle, so $c = \sqrt{a^2 + b^2}$, and with a slope of $\alpha = 30^\circ$ the rafter is $\frac{w}{2\cos\alpha}$ long.

$$
\int_0^1 \left( 1 - x^2 \right) dx = \left[ x - \frac{x^3}{3} \right]_0^1 = \frac{2}{3}
$$

All loads at once, wider than a phone:

\[ F = \sum_{i=1}^{n} \left( g_i + s_i \right) \cdot A_i \cdot \cos\alpha_i + \underbrace{\frac{\rho v^2}{2} \cdot c_p \cdot A}_{\text{wind}} + \begin{pmatrix} 1 & 0 & 0 \\ 0 & \gamma & 0 \\ 0 & 0 & \gamma^2 \end{pmatrix} \begin{pmatrix} q_1 \\ q_2 \\ q_3 \end{pmatrix} \]

$$ f(x) = \begin{cases} x^2 & \text{if } x \ge 0 \\ -x & \text{otherwise} \end{cases} $$

This one is broken and shows as it was written: $\frac{1}{2$. It costs $5 to $10, which is no formula.`;
  const mathsReply = UI.markdown($('maths-reply')); mathsReply.set(sums);
  $('maths-play').onclick = () => { let at = 0; mathsReply.set('', true); const run = setInterval(() => { mathsReply.push(sums.slice(at, at + 6)); at += 6; if (at >= sums.length) { clearInterval(run); mathsReply.done(); } }, 40); };
  const mine2 = UI.maths($('maths-own'), $('maths-tex').value, { block: true }); $('maths-tex').addEventListener('input', (e) => { mine2.tex = e.target.value; });

  /* ---- The box in every state ---- */
  const thought = 'The rope is on the boat, and the boat is on the other side.\n\n1. Ask the ferryman.\n2. Or wait for low water, which is at **four**.';
  const states = [['While it thinks', { state: 'live' }, 1], ['Done', { state: 'done', seconds: 12, tokens: 812 }], ['Done, opened', { state: 'done', seconds: 12, tokens: 812 }, 1], ['Interrupted', { state: 'stopped', seconds: 4 }], ['Failed', { state: 'failed' }], ['Thinking the server keeps to itself', { state: 'done', seconds: 31, tokens: 2048, text: '' }], ['No answer came after it', { state: 'done', seconds: 3, only: true }]];
  states.forEach(([name, now, open]) => { const box = UI.thinkingBox({ open: !!open, write: (el, text) => UI.markdown(el.firstChild || el.appendChild(document.createElement('div')), { thinking: 'text' }).set(text) }), h = document.createElement('h3'), cell = document.createElement('div'); h.textContent = name; cell.append(h, box.el); $('states').append(cell); box.set(Object.assign({ text: thought }, now)); });

  /* ---- Your own rules ---- */
  const result = UI.markdown($('result'), Object.assign({}, common));
  const show = (list) => { $('problems').replaceChildren(...list.map((p) => UI.node('p', { class: 'ui-error' }, (p.name ? p.name + ': ' : '') + p.message))); };
  function follow() { try { rules = JSON.parse($('rules').value); } catch (e) { show([{ message: 'This is not JSON yet: ' + e.message }]); return; } show(UI.markdown.check(rules)); result.options({ mode: rules }); result.set($('text').value); if (mode === 'custom') { reply.options({ mode: rules }); } }
  const lines = (m) => '{\n  "extends": ' + JSON.stringify(m.extends === undefined ? null : m.extends) + ',' + (m.breaks ? ' "breaks": true,' : '') + (m.sloppy ? ' "sloppy": true,' : '') + '\n  "rules": [\n' + m.rules.map((r) => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]\n}';
  const start = () => { $('rules').value = lines(mine); $('text').value = own + '\n\nMira: "Pull!" *The rope goes tight.*'; follow(); };
  $('rules').oninput = follow; $('text').oninput = follow; $('reset').onclick = start; $('all').onclick = () => { $('rules').value = lines(Object.assign({}, UI.markdown.modes.roleplay, { extends: null })); follow(); };
  start(); whole();
  window.specimen = { reply, play, whole, pick };
})();
