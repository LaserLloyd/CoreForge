# numbers

Rows of numbers to set: a name, a slider, a field, a way back to the default, a mark on what changed. Files: `ui-numbers.js`, `ui-numbers.css`. Needs: core. Try it: `specimen/tuning.html`. A graph of what the numbers do: the part [trace](trace.md).

```js
const rows = UIComponents.numbers(host, {
  label: 'Tuning',
  presets: [{ label: 'Soft', values: { pull: 60, brake: 8 } }, { label: 'Hard', values: { pull: 300, brake: 30 } }],
  rows: [
    { name: 'weight', label: 'Weight', min: .1, max: 10, step: .1, value: 1, unit: 'kg', hint: 'More weight answers later.' },
    { group: 'Force', rows: [
      { name: 'pull', label: 'Pull', min: 0, max: 400, step: 1, value: 120 },
      { name: 'brake', label: 'Brake', min: 0, max: 40, step: .5, value: 14, default: 12 }] }],
  onChange: (name, value, done) => { model[name] = value; if (done) save(); }
});
rows.values();                 // { weight: 1, pull: 120, brake: 14 }
rows.values({ pull: 200 });    // sets it; onChange is not called
```

| In a row | Meaning |
|---|---|
| `name` | what `values()` and `onChange` call it |
| `label` | what people read; left out, the name |
| `min`, `max`, `step` | the range and the step: 0, 100 and 1 where left out. A value is always a step inside the range, also one that was typed |
| `value`, `default` | where it is, and where the way back leads; left out, `default` is the first value |
| `unit` | after the field: `'kg'`, `'ms'`, `'%'` |
| `hint` | a short explanation under the row |
| `disabled` | the row cannot be changed |

**A group that folds** is `{ group: 'Name', open: false, rows: [ … ] }` in the list of rows; left out, it is open. Folded, it shows the mark when something in it was changed.

**Presets** are `{ label, values }`, a row of buttons above. A press fills every row the preset names; the preset that matches what is set shows as pressed.

**`onChange(name, value, done)`** is called for every new value from a person. `done` is `false` while a slider is dragged or a number is typed, and `true` at the end: the slider let go, the field left or Enter, an arrow key, the way back, a preset. So draw on every call and save on `done`.

Returns `{ node, values(v), disable(name, on), destroy() }`. `disable(on)` without a name is for all rows.

The widths are yours: `--ui-numbers-name` (10rem), `--ui-numbers-field` (5.25rem), `--ui-numbers-unit` (3rem where a row has a unit).

**Built in, do not write again:** slider and field always saying the same; arrow keys, Home and End on the slider; the slider under the name on a narrow box; right to left; names, units and the change spoken to screen readers; a notch on the slider where the default lies.

**Do not** use it for one number in a form (the core's `.ui-input` and `.ui-range`), or for a choice among a few (a segmented control).
