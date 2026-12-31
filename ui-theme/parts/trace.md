# trace

A small graph of values while they change: one to four curves over time, the range by itself, a line for now, a band to reach. Files: `ui-trace.js`, `ui-trace.css`. Needs: charts. Try it: `specimen/tuning.html`. Charts of numbers that stand still: the part [charts](charts.md).

```js
const graph = UIComponents.trace(host, { label: 'Position over time', curves: ['Position', 'Speed'], span: 2, target: [.98, 1.02] });
function frame(ms) { graph.push(ms / 1000, [position, speed]); requestAnimationFrame(frame); }      // live

graph.set(times, [positions, speeds]);      // or whole curves at once
graph.now(.4);                              // and a line that goes along them
```

| Option | Meaning |
|---|---|
| `curves` | their names, one to four; left out, one curve without a name. They take the theme's first chart colours, in order |
| `span` | how much time is in view while pushing, in the unit of your times. Older moments leave on the left and are forgotten. Left out, everything pushed stays in view |
| `target` | `[from, to]`: a band; one number: a line |
| `label` | what it is, for screen readers |

| Method | Does |
|---|---|
| `push(t, values)` | one more moment: a number for one curve, a list for several. `null` leaves a gap |
| `set(times, values)` | whole curves in the place of what was there: a list for one curve, a list of lists for several. A `push` after it starts anew |
| `now(t)` | the line for now. While pushing it is at the last moment by itself; `now(null)` gives it back to that |
| `target(from, to)` | another band; `target(value)` a line; `target()` none |
| `clear()` | empty, for a new run |
| `destroy()` | takes it off the page |

The range is round numbers around what is in view and the target, and glides when it changes. The height is `--ui-trace-height` (9rem).

**Smooth at 60 a second:** a push keeps the numbers and asks for one drawing in the next frame, however many pushes came. The drawing is on a canvas whose size is fixed by the stylesheet, so nothing on the page is measured, laid out or changed for it.

**Built in, do not write again:** sharp on any screen, drawn anew on another width, theme or language; a dot on each curve at the line for now; what every curve is at, told to screen readers when the pushes pause; the range at once where motion is reduced.

**Do not** use it for numbers people study (the part charts has a tooltip, a table and files), or for more than four curves.
