# charts

Bars, lines, small trend lines, gauges, rings, maps of heat, in the theme's colours. Files: `ui-charts.js`, `ui-charts.css`. Needs: core. Loading, bonus, usual range, dates, files: [charts.more.md](charts.more.md).

```html
<div data-ui-chart="bar" data-title="Visits" data-values="12, 19, , 7" data-labels="Mon, Tue, Wed, Thu"></div>
<table data-ui-chart="line" data-title="Load"> … </table>     <!-- first column: names, every other column: a series -->
<span data-ui-chart="spark" data-label="Last week" data-values="3, 5, 4, 8"></span>
```

```js
const c = UIComponents.chart(host, { type: 'bar', title: 'Visits', stacked: true,
  data: { labels: ['Mon', 'Tue'], series: [{ name: 'New', values: [3, 5] }, { name: 'Known', values: [9, 14] }] } });
c.update({ labels: ['Mon', 'Tue'], series: [ … ] });      // glides to the new numbers
```

Every option also works in HTML: `data-stacked`, `data-max="100"`, `data-levels='[{"from":80,"color":"warning"}]'`.

| `type` | For | Its own options |
|---|---|---|
| `bar` | amounts side by side | `horizontal`: lying; left out, bars lie down by themselves when their names do not fit under them. `stacked` |
| `line`, `area` | a course over time | `smooth`, `points` (true, false or places), `stacked` areas |
| `spark` | a course in a line of text, a cell or a card | `spark: 'line'`, `'area'` or `'bar'` |
| `stat` | a number with its change | `label`, `value`, `delta` (a part: `0.12` is +12%; or a text), `good: 'down'` where less is better or `'none'`, `note`, `data` for the small course |
| `meter` | how full something is | `label`, `value`, `max` (100), `levels`, `target`, `text` |
| `gauge` | the same as half a ring | `value`, `min`, `max`, `levels` |
| `donut` | parts of a whole, a few of them | `center`: the word under the total |
| `heatmap` | two directions | `labels` are the columns, each series is a row; `steps: [1, 5, 10]` where each colour begins, `diverging` around zero, `values: true` for numbers in the cells |
| `calendar` | every day of a year | data `{ '2026-03-01': 4 }`; `year`, or `from` and `to`; `steps`; `gaps: true` where a day without a number is unknown, not zero |

**Data** is any of: `[3, 5, null, 8]`, `{ Mon: 3, Tue: 5 }`, `[['Mon', 3, 9], ['Tue', 5, 14]]` with `names`, `[{ label, value, color }]`, `{ labels, series: [{ name, values }] }`. `null` is a gap, not a zero.

| Option | Meaning |
|---|---|
| `title`, `note` | over the chart; `label` names it for screen readers where no title is shown |
| `unit` | what the values count, over the axis: `'people per day'` |
| `format` | `Intl.NumberFormat` options such as `{ style: 'percent' }`, or a function such as `UIComponents.fileSize` |
| `labelFormat(label, i, short)` | the names along the axis (`short`) and in the tooltip |
| `values` | numbers on the marks: left out where they fit, `true`, `false`, or `(i, value, series) => true` |
| `min`, `max`, `zero: false` | the ends of the value axis; lines need not start at zero, bars always do |
| `height` | in pixels |
| `color` | of one series. A place in the theme (`1` to `8` and on), `'success'`, `'danger'`, …, `'muted'`, `'--accent'`, any CSS colour |
| `legend: false`, `actions: false`, `keys: false` | without the legend, without the buttons, not reached by Tab |
| `onPick({ index, label, rows })` | a press or Enter on a value; also the event `ui-chart-pick` |

A series: `{ name, values, color, type, dash }`. `type: 'line'` puts a line over bars, `dash` is for a forecast.

Returns `{ update(data, options), set(options), data, hidden, table, state, svg(), png(), csv(), download(kind), redraw(), destroy() }`. `update()` alone reads the table or the attributes again.

**Built in, do not write again:** drawing anew on another width, theme or language; right to left; round ticks, dates in the page's language; labels that never touch, long names of bars on two lines; the tooltip by mouse, finger and arrow keys, spoken too; Home, End, Escape; the legend's switches, each series keeping its colour; the numbers as a table; a summary for screen readers; reduced motion.

**Do not** use a ring for values that are nearly equal (bars show it), two scales in one chart (make two charts), or a chart for one number (`stat`).
