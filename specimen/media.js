/* media.js: the parts of media.html at work, with made-up pictures. */
document.addEventListener('DOMContentLoaded', async () => {
  'use strict';
  const UI = window.UIComponents, art = window.mediaArt, $ = (q) => document.querySelector(q);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), day = 864e5;
  const say = (words) => (items) => { UI.toast(`${words}: ${items.length}`); };

  // Five thousand, from a "server" that answers after a moment.
  const many = UI.gallery($('#many'), {
    source: async ({ offset, limit }) => {
      await wait(250);
      const items = await Promise.all(Array.from({ length: Math.min(limit, 5000 - offset) }, (_, i) => art.item(offset + i, { date: Date.now() - Math.floor((offset + i) / 17) * day })));
      if (!offset) Object.assign(items[2], { src: 'media/clip.webm', mime: 'video/webm', name: 'harbour.webm', seconds: 3 });
      return { items, total: 5000 };
    },
    group: 'day', select: true, play: 'hover', viewer: { actions: [{ id: 'use', label: 'Use again', icon: 'refresh-cw' }], onAction: (id, item) => UI.toast(`${id}: ${item.name}`) },
    actions: [{ label: 'Download', icon: 'download', run: say('Download') }, { label: 'Delete', icon: 'trash', danger: true, key: 'Delete', run: (items) => many.remove(items.map((x) => x.id)) }]
  });
  document.querySelectorAll('[data-layout][aria-pressed]').forEach((b) => b.addEventListener('click', () => {
    many.layout = b.dataset.layout;
    document.querySelectorAll('[data-layout][aria-pressed]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  $('#size').addEventListener('input', (e) => { many.size = Number(e.target.value); });
  $('#choose').addEventListener('click', () => { many.selecting = !many.selecting; });

  // A small one blown up against the real one.
  const large = art.paint(art.canvas(1800, 1200), 27), little = art.canvas(180, 120), blown = art.canvas(1800, 1200);
  little.getContext('2d').drawImage(large, 0, 0, 180, 120); blown.getContext('2d').drawImage(little, 0, 0, 1800, 1200);
  const urls = await Promise.all([blown, large].map(async (c) => URL.createObjectURL(await art.blob(c, 'image/jpeg', .9))));
  UI.compare($('#two'), { items: [{ src: urls[0], label: 'Small, made larger', width: 1800, height: 1200 }, { src: urls[1], label: 'Full size', width: 1800, height: 1200 }] });
  UI.compare($('#films'), { mode: 'side', items: [{ src: 'media/clip.webm', label: 'First take' }, { src: 'media/clip.webm#2', label: 'Second take' }] });

  // Twelve megapixels, as a phone takes them.
  const photo = await art.blob(art.paint(art.canvas(4000, 3000), 9), 'image/jpeg', .9);
  const editor = UI.crop($('#editor'), { src: photo, tools: ['crop', 'light', 'mask', 'file'], shapes: ['free', 'original', 'square', 'circle', '4:3', '16:9'] });
  const show = ({ blob, mask, edit }) => {
    const picture = (b, alt) => UI.node('img', { src: URL.createObjectURL(b), alt, class: 'media-made' });
    $('#made').replaceChildren(...[picture(blob, 'The result'), mask && picture(mask, 'The mask'), UI.node('code', { text: `${edit.size.width} x ${edit.size.height}, ${UI.fileSize(blob.size)}, ${blob.type}` })].filter(Boolean));
  };
  $('#make').addEventListener('click', async () => show(await editor.result()));
  $('#whole-screen').addEventListener('click', async () => { const result = await UI.crop.open({ src: photo, tools: ['crop', 'light', 'mask', 'file'], edit: editor.edit, strokes: editor.strokes }); if (result) show(result); });
  $('#portrait').addEventListener('change', (e) => { const file = e.target.files[0]; if (file) $('#made').replaceChildren(UI.node('img', { src: URL.createObjectURL(file), alt: file.name, class: 'media-made' })); });

  UI.gallery($('#strip'), { layout: 'strip', size: 130, items: await Promise.all([3, 9, 14, 20, 25, 31].map((n) => art.item(n))) });

  const results = UI.gallery($('#results'), {
    size: 220, fit: 'contain', captions: 'below', select: true, actions: [{ label: 'Send', icon: 'send', run: say('Send') }],
    items: [{ id: 'job', state: 'busy', note: 'Making the picture', caption: 'A lighthouse in fog, blue hour' }, { id: 'bad', state: 'failed', note: 'The server was busy.', caption: 'A lighthouse, oil on canvas' }]
      .concat(await Promise.all([5, 2, 10, 7].map((n) => art.item(n, { caption: `${art.names[n]} at first light, long exposure, soft colours`, meta: 'local model · 3:2 · seed ' + (4100 + n) })))),
    tools: (item) => (item.state ? item.state === 'failed' && [{ label: 'Try again', icon: 'refresh-cw', run: () => results.update('bad', { state: 'busy', note: 'Making the picture' }) }, { label: 'Take away', icon: 'x', run: () => results.remove('bad') }] : [
      { label: 'Download', icon: 'download', href: item.src, download: item.name }, { label: 'Copy the words', icon: 'copy', run: () => UI.copy(item.caption) },
      { label: 'Delete', icon: 'trash', danger: true, run: () => results.remove(item.id) }])
  });

  UI.gallery($('#order'), { size: 130, sort: true, select: true, items: await Promise.all([1, 4, 6, 8, 11, 12, 15].map((n) => art.item(n))), onOrder: (e) => UI.toast('Order: ' + e.order.join(' ')) });

  UI.gallery($('#files'), { size: 150, captions: 'over', items: [
    { src: 'media/clip.webm', name: 'harbour.webm' }, { src: 'media/loop.gif', name: 'loop.gif' }, { src: 'media/tune.ogg', name: 'tune.ogg', seconds: 2, size: 12000 },
    { src: 'media/log.pdf', name: 'log.pdf', size: 48200 }, { src: 'media/plan.zip', name: 'plan.zip', size: 1200 }, { src: 'media/not-there.jpg', name: 'not-there.jpg' },
    await art.item(13, { badges: [{ icon: 'star', label: 'Favourite' }, { text: 'New', kind: 'accent' }] })] });

  UI.gallery($('#none'), { items: [], empty: { icon: 'image', title: 'No pictures yet', text: 'Describe one, and it shows up here.' } });
  UI.gallery($('#wait'), { size: 100, items: new Promise(() => {}) });
  UI.gallery($('#fail'), { items: async () => { await wait(100); throw new Error('The server did not answer.'); } });
  window.gallerySpecimen = { many, results, editor };
});
