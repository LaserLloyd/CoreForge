/* charts.js: made-up numbers for the page of the part charts. */
(function () {
  'use strict';
  const chart = (id, options) => UIComponents.chart(document.getElementById(id), options);
  // The same "random" numbers every time.
  let seed = 7;
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const day = (n) => new Date(Date.UTC(2026, 10, 9 + n)).toISOString().slice(0, 10);
  const list = (n, make) => Array.from({ length: n }, (_, i) => make(i));

  const days = list(42, day), people = days.map((_d, i) => Math.round(60 + 18 * Math.sin(i / 1.1) + i * .7 + chance() * 22));
  chart('days', { type: 'line', title: 'People a day', note: 'The last six weeks', unit: 'people per day', bands: [{ from: days[35], label: 'Last 7 days' }], values: (i) => i === 41, points: list(7, (i) => 35 + i),
    data: { labels: days, series: [{ name: 'Earlier', color: 'muted', values: people.map((v, i) => (i <= 35 ? v : null)), range: [58, 96], target: 76, targetName: 'Usual' }, { name: 'Last 7 days', color: 1, values: people.map((v, i) => (i >= 35 ? v : null)) }] } });
  chart('hours', { title: 'Last 24 hours', note: 'Page views, against a normal day', unit: 'views per 3 hours', targetName: 'Usually',
    data: [[18, 31, 12, 40], [9, 14, 6, 22], [6, 9, 3, 15], [35, 28, 16, 44], [52, 41, 30, 58], [47, 44, 30, 60], [71, 50, 34, 66], [64, 52, 36, 70]].map(([value, target, a, b], i) => ({ label: `${String(i * 3).padStart(2, '0')}:00`, value, target, range: [a, b] })) });
  chart('board', { title: 'Results', note: 'Out of 20, bonus points on top', horizontal: true, bonusName: 'Bonus points',
    data: { labels: ['Northwind 70B Instruct', 'Heron Large 2', 'Small Otter 9B', 'Quiet River 14B Q8', 'Lantern Mini'], series: [{ name: 'Code', values: [8.9, 8.1, 7.4, 6.2, 4.1], bonus: [.8, .4, 0, .3, 0] }, { name: 'Chat', values: [8.4, 8.8, 7.1, 6.9, 5.2], bonus: [.5, .2, .6, 0, 0] }] }, stacked: true });
  chart('stack', { title: 'Messages', unit: 'messages', stacked: true, marks: [{ value: 100, label: 'Aim' }], data: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    series: [{ name: 'Phone', values: [30, 42, 35, 50, 61, 80, 74] }, { name: 'Computer', values: [44, 51, 48, 39, 42, 12, 9] }, { name: 'Voice', values: [6, 9, 4, 12, 8, 21, 25] }] } });
  const months = list(15, (i) => `${2025 + Math.floor((i + 6) / 12)}-${String(((i + 6) % 12) + 1).padStart(2, '0')}`);
  chart('lines', { type: 'line', title: 'Speed of three models', unit: 'tokens a second', smooth: true, data: { labels: months, series: [
    { name: 'Heron', values: months.map((_m, i) => 40 + i * 2.4 + chance() * 8) }, { name: 'Otter', values: months.map((_m, i) => (i === 6 || i === 7 ? null : 72 - i * .6 + chance() * 9)) }, { name: 'Lantern', dash: true, values: months.map((_m, i) => 18 + i * .9 + chance() * 6) }] } });
  chart('areas', { type: 'area', title: 'Storage', stacked: true, format: UIComponents.fileSize, data: { labels: months, series: [
    { name: 'Pictures', values: months.map((_m, i) => 4e10 + i * 6e9) }, { name: 'Video', values: months.map((_m, i) => 2e10 + i * i * 6e8) }, { name: 'Other', values: months.map(() => 1.5e10) }] } });
  chart('pages', { title: 'Pages', note: 'Views, share of all, and the change against the week before', horizontal: true, targetName: 'The week before', secondName: 'Share and change', data: [
    ['Start', 1284, 1146, '41%'], ['/notes/how-the-lamps-in-the-harbour-are-lit-every-evening-and-put-out-again-in-the-morning/', 640, 702, '20%'], ['Questions and answers for people who are new here', 410, 260, '13%'], ['/help/', 122, 122, '4%']]
    .map(([label, value, target, share]) => ({ label, value, target, second: [share, value / target - 1] })) });
  chart('ring', { type: 'donut', title: 'Where visits come from', center: 'visits', data: { Search: 412, Direct: 268, 'Social media': 131, 'Other sites': 77, Mail: 34 } });
  chart('signs', { title: 'Change against last month', format: { signDisplay: 'exceptZero' }, data: [['Jan', 12], ['Feb', -8], ['Mar', 4], ['Apr', -15], ['May', 21], ['Jun', 0], ['Jul', 9]].map(([label, value]) => ({ label, value, color: value < 0 ? 'danger' : 'success' })) });
  chart('gauge', { type: 'gauge', label: 'Load', value: 91, format: (v) => v + '%', levels: [{ from: 75, color: 'warning', label: 'Busy' }, { from: 90, color: 'danger', label: 'Too busy' }] });
  chart('heat', { type: 'heatmap', title: 'When people write', unit: 'messages', data: { labels: list(24, (h) => h), series: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((name, d) => ({ name, values: list(24, (h) => Math.max(0, Math.round((h > 6 ? 14 : 1) * Math.sin((h - 5) / 6) ** 2 * (d > 4 ? 1.6 : 1) * (.5 + chance())))) })) } });
  chart('year', { type: 'calendar', title: 'Cards learned each day', unit: 'cards', year: 2026, data: Object.fromEntries(list(330, (i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), chance() < .2 ? 0 : Math.round(chance() * 60 * (.4 + i / 400))])) });

  chart('wait', { title: 'Still loading', data: new Promise(() => {}) });
  chart('none', { type: 'line', title: 'Nothing yet', data: [], empty: 'The first numbers come tonight.' });
  let tries = 0;
  chart('fail', { title: 'Did not work', data: () => (tries++ ? Promise.resolve([4, 7, 3, 9]) : Promise.reject(new Error('503 Service Unavailable'))) });

  // Numbers that go on coming.
  const load = list(30, () => Math.round(30 + chance() * 30));
  const live = () => ({ labels: list(30, (i) => i), values: load.slice() });
  const now = chart('live', { type: 'stat', label: 'Load now', value: load[29] + '%', note: 'a new number every two seconds', spark: 'line', height: 36, data: live() });
  if (!new URLSearchParams(location.search).has('still')) setInterval(() => { load.shift(); load.push(Math.round(Math.max(5, Math.min(95, load[28] + (chance() - .5) * 30)))); now.set({ value: load[29] + '%', data: live() }); }, 2000);
})();
