/* pieces.js: the parts of pieces.html at work, with made-up content. */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const UI = window.UIComponents, $ = (q) => document.querySelector(q);

  /* ---- A board of cards ---- */
  const garden = { text: 'Garden', colour: 4 }, house = { text: 'House', colour: 2 }, money = { text: 'Money', colour: 7 };
  const said = $('#lanes-said'), steps = () => { $('#lanes-undo').disabled = !board.canUndo; $('#lanes-redo').disabled = !board.canRedo; };
  const board = UI.lanes($('#board'), {
    label: 'The workshop',
    lanes: [
      { id: 'ideas', title: 'Ideas', colour: 1, cards: [
        { id: 'pond', title: 'A small pond behind the shed', labels: [garden], text: 'Deep enough for frogs, shallow enough for the children. Ask next door about the pump.', people: ['Mara Lind'] },
        { id: 'lamp', title: 'Lamp over the workbench' }, { id: 'swap', title: 'Swap seeds with the allotment', labels: [garden], meta: [{ icon: 'message-circle', text: '4', label: 'Comments' }] }] },
      { id: 'next', title: 'Next', colour: 6, cards: [
        { id: 'timber', title: 'Order the timber', labels: [house, money], meta: [{ icon: 'clock', text: '12 Jan', kind: 'warning', label: 'Due' }, { icon: 'paperclip', text: '2', label: 'Files' }], people: ['Odo Berg', 'Mara Lind'] },
        { id: 'roof', title: 'Measure the roof again', text: 'North side first.', labels: [house], people: ['Odo Berg'] }] },
      { id: 'doing', title: 'In work', colour: 3, cards: [
        { id: 'paint', title: 'Paint samples on the south wall', labels: [house], text: 'Three greens and the old white. Look at them in the evening light.', meta: [{ icon: 'list-checks', text: '3/4', label: 'Steps' }], people: ['Ivo Tran'] }] },
      { id: 'check', title: 'To be checked', colour: 9, cards: [] },
      { id: 'done', title: 'Done', colour: 5, folded: true, cards: [{ id: 'gutter', title: 'Clean the gutters', labels: [house] }, { id: 'bill', title: 'Pay the water bill', labels: [money] }] }
    ],
    menu: () => [{ label: 'Copy the title', icon: 'copy', run: () => UI.toast('Copied') }],
    onChange: (lanes, change) => { said.textContent = JSON.stringify(Object.assign({}, change, { card: undefined })); steps(); }
  });
  $('#lanes-undo').addEventListener('click', () => board.undo());
  $('#lanes-redo').addEventListener('click', () => board.redo());
  steps();

  /* ---- The message box ---- */
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const iconButton = (icon, label, run) => UI.node('button', { class: 'ui-btn ui-btn--ghost ui-btn--icon', type: 'button', 'aria-label': label, title: label, on: { click: run } }, UI.icon(icon));
  let stopped = false;
  const chat = UI.chat($('#thread'), { onBusy: (busy) => { composer.busy = busy; }, text: { onQuote: (words) => composer.quote({ markdown: words, name: 'Mara' }) } });
  async function answer(words) {
    const reply = chat.add({ role: 'assistant' }).wait('thinking'); stopped = false; chat.end.toEnd();
    await wait(600);
    for (const piece of words.split(/(?<= )/)) { if (stopped) break; reply.append(piece); await wait(40); }
    reply.done(stopped ? { note: 'Stopped' } : { model: 'Small 9' });
  }
  const people = ['Mara Lind', 'Odo Berg', 'Ivo Tran', 'Aiko Mori', 'Lena Fuchs'].map((label, i) => ({ id: 'p' + i, label, hint: ['Garden', 'Roof', 'Paint', 'Tools', 'Money'][i], picture: () => UI.node('span', { class: 'ui-avatar ui-avatar--sm', text: label.split(' ').map((x) => x[0]).join('') }) }));
  const composer = UI.composer($('#write'), {
    chat: 'specimen-mara', placeholder: 'Write to Mara',
    files: { maxSize: 20e6, send: async (file, { progress, signal }) => { for (let n = 1; n <= 10; n++) { await wait(90); if (signal.aborted) return null; progress(n / 10); } if (/fail/.test(file.name)) throw new Error('Made to fail'); return { id: file.name }; } },
    start: iconButton('sparkles', 'Another idea', () => composer.insert('Another idea, please.')),
    menus: {
      '/': [{ id: 'sum', label: 'summary', hint: 'What was said so far, in five lines', icon: 'list', insert: '/summary' }, { id: 'pic', label: 'picture', hint: 'Make a picture from words', icon: 'image', insert: '/picture' }, { id: 'clear', label: 'clear', hint: 'Start anew', icon: 'eraser', run: () => chat.clear() }],
      '@': async (query) => { await wait(120); return people.filter((p) => p.label.toLowerCase().includes(query.toLowerCase())); }
    },
    onSend: (message) => {
      if (message.text === 'break') return wait(500).then(() => { throw new Error('Made to fail'); });
      const mine = chat.add({ role: 'user', text: message.markdown });
      if (message.files.length) mine.el.append(UI.node('p', { class: 'ui-text-tertiary', text: message.files.map((f) => f.file.name).join(', ') }));
      window.piecesSpecimen.sent.push(message);
      answer('Yes, the north side first. The timber is there on **Friday**, and until then we can measure the roof and choose the paint. Bring the long ladder, please.');
    },
    onStop: () => { stopped = true; }
  });
  chat.add({ role: 'user', text: 'Where do we begin?' });
  chat.add({ role: 'assistant', text: 'With the **roof**. It is dry until Thursday, and the paint can wait.\n\n1. Measure the north side\n2. Order the timber\n3. Ask Odo for the long ladder' });
  document.querySelectorAll('[data-room]').forEach((b) => b.addEventListener('click', () => {
    composer.chat = 'specimen-' + b.dataset.room;
    document.querySelectorAll('[data-room]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  $('#enter').addEventListener('change', (e) => { composer.enter = e.target.checked ? 'auto' : 'line'; });

  /* ---- Speaking: a real microphone, and a recogniser that makes the words up ---- */
  const LINES = ['Buy two bags of soil and the long screws.', 'Ask Odo whether the ladder is free on Thursday.', 'The north wall needs one more coat of paint.'];
  let turn = 0, failed = false;
  async function* madeUp(signal, line) {
    const how = $('#say-how').value; await wait(500);
    if (how === 'none') { yield ''; return; }
    if (how === 'fail' && !failed) { failed = true; throw new Error('Made to fail'); }
    failed = false; const words = line.split(' ');
    for (let n = 1; n <= words.length && !signal.aborted; n++) { await wait(60); yield words.slice(0, n).join(' '); }
  }
  const transcribe = (file, { signal, seconds }) => {
    const box = $('#say-heard'), sound = box.querySelector('audio'); box.hidden = false; URL.revokeObjectURL(sound.src); sound.src = URL.createObjectURL(file);
    box.querySelector('figcaption').textContent = 'What the recogniser got: ' + file.name + ', ' + seconds.toFixed(1) + ' s, ' + UI.fileSize(file.size);
    window.piecesSpecimen.file = file; return madeUp(signal, LINES[turn++ % LINES.length]);
  };
  // This one is asked at once and gives words while the person speaks: one for each 0.3 s of sound.
  const live = Object.assign(async function* (sound) {
    const words = 'climbing beans for the south wall'.split(' '); let pieces = 0;
    for await (const piece of sound) if (piece.length && ++pieces % 15 === 0) yield words.slice(0, pieces / 15).join(' ');
  }, { live: true });
  const voices = [UI.voice(composer, { transcribe }), UI.voice($('#say-note'), { transcribe }), UI.voice($('#say-search'), { transcribe: live })];

  window.piecesSpecimen = { board, composer, chat, voices, sent: [] };
  /* ---- What changed ---- */
  const before = `"""How much timber a roof needs."""
import math

BOARD = 2.4      # metres
WASTE = 0.10

def area(width, length, slope):
    """The area of one side, in square metres."""
    return width * length / math.cos(math.radians(slope))

def boards(width, length, slope):
    square = area(width, length, slope)
    count = square / (BOARD * 0.12)
    return math.ceil(count)

def nails(count):
    """Eight for each board, and a box more."""
    boxes = math.ceil(count * 8 / 250)
    return (boxes + 1) * 250

def gutter(length):
    pieces = math.ceil(length / 2.0)
    return pieces, pieces + 1

def battens(width, spacing=0.35):
    return math.floor(width / spacing) + 1

def report(name, width, length, slope):
    n = boards(width, length, slope)
    print("Side:", name)
    print("Boards:", n)

SIDES = {
    "north": (6.0, 9.5, 30),
    "south": (6.0, 9.5, 30),
}

for name, size in SIDES.items():
    report(name, *size)
`;
  const after = before.replace('BOARD = 2.4      # metres', 'BOARD = 3.0      # metres, the long ones').replace('count = square / (BOARD * 0.12)\n', 'count = square / (BOARD * 0.12) * (1 + WASTE)\n').replace('    print("Side:", name)\n    print("Boards:", n)\n', '    print(f"{name}: {n} boards")\n').replace('"north": (6.0, 9.5, 30)', '"north": (6.2, 9.5, 32)').replace('for name, size', 'if __name__ == "__main__":\n    for name, size').replace('\n    report(name, *size)', '\n        report(name, *size)');
  const versions = UI.diff($('#versions'), { title: 'timber.py', before, after });
  const patch = UI.diff($('#patch'), { view: 'side', height: 420, patch: `diff --git a/notes/roof.md b/notes/roof.md
index 3b1f..9c2e 100644
--- a/notes/roof.md
+++ b/notes/roof.md
@@ -4,5 +4,5 @@ Before the rain
 1. Measure the north side
-2. Order the timber on Monday
+2. Order the timber on Friday
 3. Ask Odo for the long ladder
-屋根の板を月曜日に注文する。
+屋根の板を金曜日に注文する。
 
diff --git a/tools/old-list.txt b/tools/old-list.txt
deleted file mode 100644
--- a/tools/old-list.txt
+++ /dev/null
@@ -1,2 +0,0 @@
-hammer
-short ladder
diff --git a/tools/list.json b/tools/list.json
new file mode 100644
--- /dev/null
+++ b/tools/list.json
@@ -0,0 +1,3 @@
+{
+  "tools": ["hammer", "long ladder", "saw"]
+}
` });

  /* ---- May it? ---- */
  const minutes = (n) => Date.now() + n * 60000;
  const asks = UI.approvals($('#asks'), {
    onAnswer: async (request, answer) => { await wait(500); if (answer.reason === 'break') throw new Error('Made to fail'); window.piecesSpecimen.answers.push([request.id, answer]); return { by: 'Mara' }; },
    items: [
      { id: 'tests', tool: 'shell', title: 'Run the tests', agent: 'Small 9', why: 'I changed how the boards are counted and want to see that nothing else broke.', target: '~/projects/roof', targetIcon: 'folder', command: 'python -m pytest tests/test_timber.py -q && echo "all good"', expires: minutes(4) },
      { id: 'edit', tool: 'edit_file', title: 'Change timber.py', agent: 'Small 9', diff: { title: 'timber.py', before, after } },
      { id: 'mail', tool: 'send_mail', title: 'Send a letter to the timber yard', agent: 'Small 9', danger: true, target: 'orders@timber.example', targetIcon: 'mail', scopes: ['once'], note: 'It asks every time.', args: { subject: 'Boards for Friday', copies: 0, body: 'Good morning,\nwe need 42 boards of three metres by Friday.\n\nMany thanks\nMara' } },
      { id: 'rate', tool: 'web_search', title: 'Search the web', args: 'price of larch boards 3 m', answer: false, note: 'Only Mara may answer this one.' },
      { id: 'old1', tool: 'read_file', title: 'Read notes/roof.md', state: 'allowed', scope: 'always', by: 'Mara', time: Date.now() - 400000, target: 'notes/roof.md' },
      { id: 'old2', tool: 'shell', title: 'Delete the old lists', state: 'denied', by: 'Odo', reason: 'Not before Friday; move them to the archive instead.', time: Date.now() - 4000000, command: 'rm -r tools/old', danger: true },
      { id: 'old3', tool: 'shell', title: 'Install a package', state: 'expired', command: 'pip install shapely', time: Date.now() - 90000000 }]
  });
  let more = 0;
  $('#ask-more').addEventListener('click', () => asks.add({ id: 'more' + (++more), tool: 'shell', title: 'List the files', command: 'ls -l', expires: Date.now() + 20000 }));

  /* ---- Reactions ---- */
  const felt = UI.reactions($('#felt'), { items: [{ emoji: '\u{1F44D}', count: 12, mine: true, who: ['Odo', 'Lena', 'Ivo'] }, { emoji: '\u{1F389}', who: ['Aiko', 'Ivo'] }, { emoji: '\u2764\uFE0F', who: ['Lena'] }] });
  UI.reactions($('#unfelt'));

  window.piecesSpecimen = { felt, asks, answers: [], board, composer, chat, sent: [], versions, patch };
});
