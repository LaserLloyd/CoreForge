/* ui-dates.js: days, times, months, weeks, a span of two days, and the hours of a week (optional part of
   ThemeForge; needs ui-components.js and ui-layers.js). Directions: docs/parts/dates.md, dates.week.md

     <input class="ui-input" type="date" name="day" data-ui-date>
     <div data-ui-range><input type="date" name="from"><input type="date" name="to"></div>
     <input type="hidden" name="hours" data-ui-week value='{"mon":[["09:00","17:00"]]}'>
*/
(function (global) {
  'use strict';
  const UI = global.UIComponents;
  if (!UI || !UI.standIn) { global.console.error('ui-dates.js needs ui-components.js and ui-layers.js of the same release before it'); return; }
  if (UI.date) return;
  const doc = global.document;
  const { node, t } = UI;
  const fields = new WeakMap();

  /*@include days*/
  /*@include reading*/
  /*@include calendar*/
  /*@include clock*/
  /*@include field*/
  /*@include range*/
  /*@include week*/
  UI.date = date;
  // For an app's own fields: a value as people here write it, and back.
  UI.date.text = (kind, value, locale) => (value ? write[KINDS[kind] || kind](value, local(locale)) : '');
  UI.date.read = (kind, text, locale) => read[KINDS[kind] || kind](text, local(locale));
  UI.date.span = (name, locale) => { const s = span(name, local(locale)); return s && { label: s.label, from: s.value[0], to: s.value[1] }; };
  UI.date.sums = { plus, plusMonths, weekOf, dayOfWeek, weekStart, local };
  UI.dateRange = dateRange;
  UI.calendar = calendar;
  UI.week = week;
  UI.wire('input[data-ui-date]', (el) => date(el));
  UI.wire('[data-ui-range]', (el) => { const two = el.querySelectorAll('input[type="date"]'); dateRange(two[0], two[1]); });
  UI.wire('input[data-ui-week]', (el) => week(el));
  UI.part('dates', /*@version*/'', true);
})(window);
