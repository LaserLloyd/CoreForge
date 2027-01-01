/* timeline.js: the part of timeline.html at work. The shot and the player are made up here; the part knows nothing of them. */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const UI = window.UIComponents, $ = (q) => document.querySelector(q);
  const LENGTH = 12;
  const say = (text) => { $('#said').textContent = text; };

  // The player of this page: a clock that runs while it plays, and goes round inside the loop.
  let at = 0, playing = false, loop = null, before = 0;
  function frame(ms) {
    if (!playing) return;
    at += before ? Math.min(.1, (ms - before) / 1000) : 0; before = ms;
    if (loop && at >= loop[1]) at = loop[0];
    if (at >= LENGTH) { at = LENGTH; playing = false; line.playing(false); }
    line.time(at);
    if (playing) requestAnimationFrame(frame);
  }

  const line = UI.timeline($('#shot'), {
    label: 'A shot of twelve seconds', length: LENGTH, rate: 24,
    rows: [{ id: 'move', name: 'Moves' }, { id: 'look', name: 'Looks' }, { id: 'say', name: 'Speech' }, { id: 'sound', name: 'Sound' }],
    kinds: ['walk', 'gesture', 'look', 'line', 'cue'],
    events: [
      { id: 'in', row: 'move', start: .5, end: 3, name: 'Walks in', kind: 'walk' },
      { id: 'sit', row: 'move', start: 3.5, end: 5, name: 'Sits down', kind: 'gesture' },
      { id: 'wave', row: 'move', start: 8, end: 9.5, name: 'Waves', kind: 'gesture' },
      { id: 'door', row: 'look', start: 1, end: 2.5, name: 'At the door', kind: 'look' },
      { id: 'you', row: 'look', start: 5, end: 9, name: 'At you', kind: 'look' },
      { id: 'hello', row: 'say', start: 5.5, end: 7.25, name: 'Hello there', kind: 'line' },
      { id: 'bye', row: 'say', start: 9.75, end: 11.5, name: 'See you soon', kind: 'line' },
      { id: 'knock', row: 'sound', start: .25, name: 'Knock', kind: 'cue' },
      { id: 'chair', row: 'sound', start: 4.5, name: 'Chair', kind: 'cue' }],
    onChange(events) { say('onChange: ' + events.map((e) => `${e.name} ${e.start}${e.end === undefined ? '' : ' to ' + e.end}`).join(', ')); },
    onTime(t) { at = t; before = 0; say(`onTime: ${t.toFixed(3)} s`); },
    onPlay(on) { playing = on; before = 0; if (on) { if (at >= LENGTH) at = loop ? loop[0] : 0; requestAnimationFrame(frame); } say(`onPlay: ${on}`); },
    onLoop(range) { loop = range; say(range ? `onLoop: ${range[0].toFixed(3)} to ${range[1].toFixed(3)} s` : 'onLoop: off'); }
  });

  const bare = UI.timeline($('#bare'), { label: 'An empty shot', length: 6, rate: 30, rows: [{ id: 'a', name: 'Moves' }, { id: 'b', name: 'Speech' }] });

  window.timelineSpecimen = { line, bare };
});
