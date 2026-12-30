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

  window.piecesSpecimen = { board };
});
