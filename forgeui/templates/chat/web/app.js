/* What the screens of this app do. The parts are in web/ui-theme/ (a page on each in web/ui-theme/parts/), the frame is
   base/web/shell.js. In this file: the characters, the list, one conversation, asking, the settings. */
(function () {
  'use strict';
  const UI = window.UIComponents, Shell = window.Shell, node = UI.node, $ = (id) => document.getElementById(id);
  let cast = [], chats = [];
  let now = { id: '', who: '' };         // the conversation that is open; without an id it is new, and nothing is saved yet
  let answering = null;                  // while a reply arrives: what stops it

  /* ---- The characters ---- */

  const person = (id) => cast.find((c) => c.id === id) || { name: 'Someone', rig: '', about: '', ask: [], hello: '' };
  const drawn = (c) => UI.stage.rigs[c.rig] || c.rig;
  // A small face that stands still, for lists.
  function face(c) { const el = node('span', { class: 'face', 'aria-hidden': 'true' }); UI.stage(el, { avatar: drawn(c), ring: false, clock: 'manual' }).step(100); return el; }

  const bar = UI.picker($('who'), { label: 'Characters', items: [], value: null, search: false, onPick: (item) => Shell.go('chats/new/' + item.id), face: (item) => face(person(item.id)) });

  function drawCast() {
    bar.items = cast.map((c) => ({ id: c.id, name: c.name }));
    $('cast').replaceChildren(...cast.map((c) => {
      const stage = node('div', { class: 'cast__stage' });
      const card = node('article', { class: 'ui-card' }, stage, node('h2', { class: 'ui-heading', text: c.name }), node('p', { class: 'ui-text-secondary', text: c.about }), node('p', { text: '“' + c.hello + '”' }), node('span', { class: 'ui-spacer' }),
        node('a', { class: 'ui-btn', href: '#/chats/new/' + c.id }, UI.icon('message-circle'), 'Talk to ' + c.name));
      const bot = UI.stage(stage, { avatar: drawn(c), name: c.name });
      stage.addEventListener('click', () => bot.react('greet'));
      return card;
    }));
  }

  /* ---- The list ---- */

  async function loadList() { chats = await Shell.load($('chats'), () => Shell.api('/api/chats'), drawList); drawList(); }
  async function freshList() { chats = await Shell.api('/api/chats'); drawList(); }
  function drawList() {
    const word = $('find-chat').value.trim().toLowerCase();
    const found = chats.filter((c) => !word || (c.title + ' ' + c.last + ' ' + person(c.who).name).toLowerCase().includes(word));
    $('chats').replaceChildren(...found.map((c) => node('a', { class: 'ui-item', href: '#/chats/' + c.id, 'data-id': c.id, 'aria-current': c.id === now.id ? 'page' : null }, face(person(c.who)),
      node('span', { class: 'ui-item__body' },
        node('span', { class: 'ui-item__head' }, node('span', { class: 'ui-item__title', text: c.title }), node('time', { class: 'ui-item__meta', datetime: new Date(c.when * 1000).toISOString(), 'data-ui-ago': '' })),
        node('span', { class: 'ui-item__preview', text: c.last })))));
    if (!found.length) $('chats').replaceChildren(UI.empty(word ? { icon: 'search', title: 'Nothing with “' + word + '”' } : { icon: 'messages-square', title: 'No conversations yet', text: 'Choose a character above and say hello.' }));
    UI.init($('chats'));
    if (now.id) Shell.title((chats.find((c) => c.id === now.id) || now).title || 'New conversation');
  }
  $('find-chat').addEventListener('input', drawList);

  const actions = (c) => [
    { label: 'Rename', icon: 'pencil', run: async () => { const title = await UI.prompt({ title: 'Rename', label: 'Name', value: c.title, confirmLabel: 'Rename' }); if (title) change(c.id, { title }); } },
    '-', { label: 'Delete', icon: 'trash', danger: true, run: async () => {
      if (!await change(c.id, { gone: true })) return;
      if (now.id === c.id) Shell.go('chats');
      UI.toast('“' + c.title + '” deleted', { action: { label: 'Undo', onClick: () => change(c.id, { gone: false }) } });
    } }
  ];
  const change = (id, what) => Shell.attempt(async () => { await Shell.api('/api/chats/' + id, { method: 'PUT', body: what }); await freshList(); });
  UI.contextMenu($('chats'), (_e, el) => { const row = el.closest('[data-id]'); return row && actions(chats.find((c) => c.id === row.dataset.id)); });

  /* ---- One conversation ---- */

  const chat = UI.chat($('thread'), {
    text: { breaks: true },
    onRegenerate: (reply) => { if (!answering) answer(reply.again(), { again: true }); },
    onEdit: (question, text) => { if (answering) return false; const keep = chat.messages.indexOf(question); chat.cut(question); answer(chat.add({ role: 'assistant' }), { text, files: question.files || [], keep }); return true; },
    onBusy: (busy) => { $('send').hidden = busy; $('stop').hidden = !busy; }
  });
  let bot = null, draft = null;

  async function open(kind, who) {
    const id = kind === 'new' ? '' : kind;
    if (id && id === now.id) { drawList(); return; }                 // it is open already; a reply may be arriving
    if (answering) answering.abort();
    now = id ? await Shell.api('/api/chats/' + id) : { id: '', who: who || cast[0].id, title: 'New conversation', messages: [] };
    chat.clear();
    now.messages.forEach((m) => {
      if (m.role === 'assistant') { chat.add({ role: 'assistant', versions: m.versions }); return; }
      show(m);
    });
    meet(person(now.who));
    bar.value = now.who;
    Shell.title(now.title);
    if (draft) draft.destroy();                      // it keeps what is typed and not sent, for each conversation
    $('text').value = '';
    draft = UI.draft($('text'), 'chat-' + (now.id || now.who));
    $('hello').hidden = now.messages.length > 0; $('thread').hidden = !now.messages.length;
    drawList();
    chat.end.toEnd();
    if (!Shell.phone.matches) $('text').focus({ preventScroll: true });
  }
  function show(m) {                                 // what the person said, with its files
    const it = chat.add({ role: 'user', text: m.text });
    it.files = m.files || [];
    if (it.files.length) it.el.prepend(node('div', { class: 'sent' }, ...it.files.map((f) => {
      const url = '/api/files/' + f.id;
      return node('a', { class: f.type.startsWith('image/') ? 'sent__picture' : 'ui-chip', href: url, 'data-ui-view': 'sent', 'data-name': f.name }, f.type.startsWith('image/') ? node('img', { src: url, alt: f.name }) : UI.icon('paperclip'), f.type.startsWith('image/') ? '' : f.name);
    })));
    return it;
  }
  function meet(c) {                                 // the character above the conversation, and its hello in a new one
    if (bot) bot.destroy();
    const small = node('span', { class: 'partner__face' });
    $('partner').replaceChildren(small, node('span', { class: 'partner__words' }, node('strong', { text: c.name }), node('span', { class: 'ui-text-secondary', text: c.about })));
    bot = UI.stage(small, { avatar: drawn(c), name: c.name, ring: false });
    const big = node('div', { class: 'hello__face' });
    $('hello').replaceChildren(big, node('p', { class: 'ui-lead', text: c.hello }), node('div', { class: 'ui-row' }, ...(c.ask || []).map((text) => node('button', { class: 'ui-chip', type: 'button', text, on: { click: () => send(text) } }))));
    UI.stage(big, { avatar: drawn(c), name: c.name, watch: true });
    $('text').placeholder = 'Message ' + c.name;
  }

  /* ---- Asking ---- */

  const tray = UI.attachments($('tray'), { send: (file, how) => Shell.upload(file, how) });
  UI.dropZone($('ask'), { page: true, paste: $('text'), onFiles: tray.add });

  async function send(text) {
    const files = tray.items.filter((i) => i.state === 'done').map((i) => i.result);
    if (answering || tray.busy || (!text && !files.length)) return;
    if (!now.id) {                                   // the first words make the conversation
      const made = await Shell.api('/api/chats', { method: 'POST', body: { who: now.who } });
      now.id = made.id;
      window.location.replace('#/chats/' + made.id);
      $('hello').hidden = true; $('thread').hidden = false;
    }
    $('text').value = ''; UI.autosize($('text')); draft.clear(); tray.clear();
    show({ text, files });
    answer(chat.add({ role: 'assistant' }), { text, files });
  }

  async function answer(reply, body) {
    const id = now.id, stopper = answering = new AbortController();
    const acts = Shell.settings.moves ? bot.reply({ pace: Shell.settings.voice ? 1000 : undefined }) : null;
    reply.wait('thinking'); chat.end.toEnd();
    if (acts) acts.think();
    try {
      await Shell.stream('/api/chats/' + id + '/say', body, (piece) => {
        if (piece.think) { reply.think(piece.think); if (acts) acts.think(); }
        if (piece.text) { reply.append(piece.text); if (acts && !Shell.settings.voice) acts.push(piece.text); }
        if (piece.done) reply.done(piece.done);
      }, { signal: stopper.signal });
      if (Shell.settings.voice) { if (acts) acts.stop(); bot.speak(reply.el.querySelector('.ui-chat__body').innerText); } else if (acts) acts.done();
    } catch (e) {
      if (acts) acts[e.name === 'AbortError' ? 'stop' : 'fail']();
      if (e.name === 'AbortError') reply.done({ note: 'Stopped' });
      else reply.fail(e.status ? e.message : 'The connection broke off.', () => answer(reply.again(), { again: true }));
    }
    if (answering === stopper) answering = null;
  }

  $('ask').addEventListener('submit', (e) => { e.preventDefault(); Shell.attempt(() => send($('text').value.trim())); });
  $('text').addEventListener('keydown', (e) => {     // Enter sends; on a touch screen it begins a new line
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !window.matchMedia('(pointer: coarse)').matches) { e.preventDefault(); $('ask').requestSubmit(); }
  });
  $('stop').addEventListener('click', () => { answering.abort(); bot.stop(); });

  /* ---- The header, keys, search ---- */

  const begin = () => Shell.go('chats/new/' + (now.who || cast[0].id));
  $('new-chat').addEventListener('click', begin);
  $('chat-more').addEventListener('click', () => UI.menu(now.id ? actions(chats.find((c) => c.id === now.id)) : [{ heading: 'Nothing said yet' }], { at: $('chat-more') }));
  UI.commands.add({ id: 'new-chat', label: 'New conversation', group: 'Chats', icon: 'plus', keys: 'n', run: begin });
  Shell.find(async (word) => chats.filter((c) => word && c.title.toLowerCase().includes(word.toLowerCase())).map((c) => ({ label: c.title, group: 'Conversations', icon: 'message-circle', run: () => Shell.go('chats/' + c.id) })));

  /* ---- The settings: which models the server has ---- */

  async function models() {
    const field = $('model-name'), says = $('model-says');
    try {
      const have = await Shell.api('/api/models');
      field.replaceChildren(node('option', { value: '', text: 'The first one (' + have[0] + ')' }), ...have.map((m) => node('option', { value: m, text: m })));
      field.value = have.includes(Shell.settings.model_name) ? Shell.settings.model_name : '';
      says.textContent = have.length === 1 ? 'The server has this one.' : 'The server has ' + have.length + '.';
    } catch (e) { field.replaceChildren(); says.textContent = e.message; }
  }
  Shell.on('settings', () => { if ($('model-name').isConnected) models(); });

  /* ---- The screens ---- */

  Shell.screen('chats', {
    async open([id, who, text]) {            // '#/chats/new/olive/How are you' has that text ready in the box
      if (!cast.length) { cast = await Shell.api('/api/characters'); drawCast(); await loadList(); models(); }
      await Shell.attempt(() => open(id || 'new', who));
      if (text) { $('text').value = text; UI.autosize($('text')); }
      if (!id && Shell.phone.matches) { Shell.title('Chats'); bar.value = null; }      // there the list stands alone
    },
    refresh: freshList
  });
  Shell.screen('cast', { async open() { if (!cast.length) { cast = await Shell.api('/api/characters'); drawCast(); } } });
  Shell.on('chats', () => { if (cast.length) freshList(); });      // also from your other devices
})();
