# charts: more

The rest of [charts](charts.md): bonus points, what is usual, marks, dates, waiting and failing, files.

## Bonus points, a target, the usual range

```js
UIComponents.chart(host, { type: 'bar', horizontal: true, bonusName: 'Bonus points',
  data: [{ label: 'Model A', value: 17.2, bonus: 1.4 }, { label: 'Model B', value: 15.8 }] });
```

| In a series or an item | Shows as |
|---|---|
| `bonus` | a hashed piece at the end of the bar, in the bar's colour; the number at the bar is the sum. In a stack every bonus comes after all values |
| `target` | a short line across each bar, a dashed line along a line chart; one number stands for all |
| `range: [low, high]` | a pale block behind each bar, a pale strip behind a line; one pair stands for all |
| `color` (an item), `colors` (a series) | the colour of one bar |

`bonusName`, `targetName`, `rangeName` are their words in the legend, the tooltip and the table: "the week before", "usual".

| Option | |
|---|---|
| `marks: [{ value: 80, label: 'Limit', color: 'danger' }]` | a dashed line through the whole chart |
| `bands: [{ from: '2026-12-22', to: '2026-12-28', label: 'Last 7 days' }]` | a shaded stretch, by label or place |
| `levels: [{ from: 75, color: 'warning', label: 'Nearly full' }]` | gauge and meter: the colour and word from there on |

To show one stretch of a line stronger, make it two series (`color: 'muted'` for the earlier one) that share the day where they meet.

## Dates

Labels that are all `Date`s or texts like `2026-12-30`, `2026-12` or `2026-12-30T14:00` make a time axis: ticks at full hours, first days of a week, months or years. Points of a line keep their distance in time, bars stand evenly. A date without a time is that day where the reader is.

## Waiting, nothing there, did not work

`data` can be a promise or a function that gives one:

```js
const c = UIComponents.chart(host, { type: 'line', title: 'Load', data: () => fetch('/api/load').then((r) => r.json()) });
setInterval(() => c.update(), 60000);       // asks again
```

It shows that it loads; asked again, the old drawing stays, dimmed. Of two answers only the newest counts. Without any number it says so (`empty`: your text). When the function fails there is a card with Try again (`failed`: your text). `c.state` is `loading`, `ready`, `empty` or `failed`.

## Live numbers

`c.update(data)` moves each mark from where it is to its new place, matched by label and name; with reduced motion, or in a hidden tab, it is there at once.

## Which series are shown

`c.hidden` is the list of names that the reader switched off; it can be set, and `onHide(names)` tells of a change.

## Files

The button over the chart gives PNG (twice the size), SVG and CSV; `c.download('png')` does the same from your own button. Title and legend are on the picture, in the colours of the theme that is on. `file` is the name. CSV holds plain numbers with a point, in UTF-8. The PNG needs `img-src data:` where the page has a Content Security Policy.

`c.svg()` and `c.csv()` give the text, `await c.png(3)` the picture as a `Blob`.

## Colours

`--chart-1` … `--chart-8`: the theme's series in an order that keeps neighbours apart, also for the colour-blind. More series than eight take the same ones mixed with the text colour. The steps of a map of heat are `--seq-1` … `--seq-5`, around zero `--div-1` … `--div-5`.

## Names

Not in the page's words but yours: titles, series, labels, `unit`. The others are the keys `chart…` in `locales/`.
