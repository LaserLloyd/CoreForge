/* tuning.js: the parts of tuning.html at work. The spring is made up here; the parts know nothing of it. */
document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const UI = window.UIComponents, $ = (q) => document.querySelector(q);
  const SPAN = 3, STEP = 1 / 240;

  const rows = UI.numbers($('#rows'), {
    label: 'The spring',
    presets: [
      { label: 'Soft', values: { pull: 40, brake: 4, weight: 1 } },
      { label: 'Even', values: { pull: 120, brake: 22, weight: 1 } },
      { label: 'Lively', values: { pull: 260, brake: 6, weight: 1 } },
      { label: 'Heavy', values: { pull: 120, brake: 14, weight: 4 } }],
    rows: [
      { name: 'pull', label: 'Pull', min: 10, max: 400, step: 1, value: 120, unit: 'N/m', hint: 'How hard the spring pulls the weight to its place.' },
      { name: 'brake', label: 'Brake', min: 0, max: 40, step: .5, value: 14, default: 12, unit: 'Ns/m', hint: 'What takes the swing out of it.' },
      { name: 'weight', label: 'Weight', min: .2, max: 5, step: .1, value: 1, unit: 'kg' },
      { group: 'Start', rows: [
        { name: 'from', label: 'Let go at', min: -1, max: 1, step: .05, value: 0 },
        { name: 'push', label: 'With a push of', min: -5, max: 5, step: .1, value: 0, unit: 'm/s' }] },
      { group: 'Finer', open: false, rows: [
        { name: 'near', label: 'Near enough', min: 1, max: 10, step: 1, value: 2, unit: '%', hint: 'How wide the band around the aim is.' },
        { name: 'air', label: 'Air', min: 0, max: 1, step: .01, value: 0, disabled: true, hint: 'Not in this model.' }] }],
    onChange(name, value, done) { $('#said').textContent = `${name} = ${value}${done ? '' : ' …'}`; start(); }
  });

  const live = UI.trace($('#live'), { label: 'The weight while it moves', curves: ['Place', 'Speed'], span: SPAN });
  const whole = UI.trace($('#whole'), { label: 'The way of the weight in three seconds', curves: ['Place'] });

  // One small step of the weight: pulled to 1, slowed by the brake.
  const step = (s, v) => { s.speed += ((1 - s.place) * v.pull - s.speed * v.brake) / v.weight * STEP; s.place += s.speed * STEP; };
  let state = null, time = 0, began = 0, loop = 0;
  function start() {
    const v = rows.values(), band = [1 - v.near / 100, 1 + v.near / 100];
    // The whole way, worked out at once.
    const s = { place: v.from, speed: v.push }, times = [], places = [];
    for (let i = 0; i <= SPAN / STEP; i++) { if (i % 8 === 0) { times.push(i * STEP); places.push(s.place); } step(s, v); }
    whole.set(times, places); whole.target(...band); whole.now(0);
    // And the same, moment by moment.
    state = { place: v.from, speed: v.push }; time = 0; began = 0;
    live.clear(); live.target(...band);
    if (!loop) loop = requestAnimationFrame(frame);
  }
  function frame(ms) {
    loop = 0;
    if (!began) began = ms;
    const v = rows.values(), until = Math.min(SPAN, (ms - began) / 1000);
    while (time < until) { step(state, v); time += STEP; }
    live.push(time, [state.place, state.speed / 10]); whole.now(Math.min(time, SPAN));
    if (until < SPAN) loop = requestAnimationFrame(frame);
  }
  $('#again').addEventListener('click', start);
  start();

  window.tuningSpecimen = { rows, live, whole, start };
});
