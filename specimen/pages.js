/* pages.js: a list and a page for each row. Loaded before the page is drawn, so that the next page has its
   elements when the browser looks for them. */
(function () {
  'use strict';
  const PLACES = [['harbour', 'The harbour', 'Boats leave at seven', 1], ['mill', 'The old mill', 'Open on Sundays', 2], ['ridge', 'The ridge', 'Two hours on foot', 3],
    ['garden', 'The walled garden', 'Roses until October', 4], ['tower', 'The clock tower', '212 steps', 5], ['ferry', 'The ferry house', 'Tea and soup', 6]];
  const el = (tag, props, ...inside) => { const n = Object.assign(document.createElement(tag), props); n.append(...inside); return n; };
  const art = (place, big) => { const n = el('span', { className: 'place-art' + (big ? ' place-art--big' : '') }); n.style.setProperty('--place', `var(--cat-${place[3]})`); n.dataset.uiShared = 'picture'; return n; };
  let here = false;      // views of one page, or pages of their own

  function list(view) {
    const box = el('input', { type: 'checkbox', className: 'ui-switch', checked: here, onchange: () => { here = box.checked; } });
    box.setAttribute('role', 'switch');
    view.replaceChildren(el('div', { className: 'ui-stack' }, el('h1', { className: 'ui-title', textContent: 'Places' }),
      el('label', { className: 'ui-check' }, box, ' Stay in this page (one view after another) instead of loading the next one'),
      el('ul', { className: 'place-list' }, ...PLACES.map((place) => {
        const row = el('a', { className: 'place-row', href: '?place=' + place[0] }, art(place), el('span', {}, el('b', { textContent: place[1] }), el('small', { textContent: place[2] })));
        row.dataset.id = place[0];
        row.onclick = (e) => {
          if (!here) return;
          e.preventDefault();
          UIComponents.transition(() => { history.pushState(null, '', row.href); detail(view, place); scrollTo(0, 0); }, { type: 'forward', shared: { picture: [row.querySelector('.place-art'), () => view.querySelector('.place-art')] } });
        };
        return el('li', {}, row);
      }))));
  }

  function detail(view, place) {
    const back = el('a', { className: 'ui-btn ui-btn--ghost ui-btn--sm', href: 'pages.html', textContent: 'Places' });
    back.dataset.uiGoing = 'back';
    back.onclick = (e) => { if (here) { e.preventDefault(); history.back(); } };
    view.replaceChildren(el('div', { className: 'ui-stack' }, el('div', {}, back), art(place, true), el('h1', { className: 'ui-title', textContent: place[1] }), el('p', { textContent: place[2] + '. The picture came from the row of the list and goes back to it.' })));
  }

  const find = () => PLACES.find((p) => p[0] === new URLSearchParams(location.search).get('place'));
  window.drawPlaces = (view) => {
    const now = find();
    if (now) detail(view, now); else list(view);
    addEventListener('popstate', () => {
      const place = find(), was = view.querySelector('.place-art--big');
      const name = was && [...was.closest('.ui-stack').querySelectorAll('h1')][0].textContent;
      UIComponents.transition(() => { if (place) detail(view, place); else list(view); }, { shared: { picture: [was, () => {
        const row = PLACES.find((p) => p[1] === name); return row ? view.querySelector(`[data-id="${row[0]}"] .place-art`) : null; }] } });
    });
  };
})();
