# timeline

Rows of events over time: an event is a span or a point in time, with a name and the colour of its kind. People drag, resize, copy and delete them, scrub with a playhead, set a loop range and zoom. Files: `ui-timeline.js`, `ui-timeline.css`. Needs: layers. Try it: `specimen/timeline.html`.

**The app plays, the part shows and edits.** It has no clock of its own. Either your player leads and calls `time(t)`, or a person leads by moving the playhead and `onTime(t)` tells your player where to go.

```js
const line = UIComponents.timeline(host, {
  label: 'Shot 12', length: 12, rate: 24,
  rows: [{ id: 'move', name: 'Moves' }, { id: 'say', name: 'Speech' }],
  events: [
    { id: 'in', row: 'move', start: .5, end: 3, name: 'Walks in', kind: 'walk' },      // a span
    { id: 'knock', row: 'say', start: .25, name: 'Knock', kind: 'cue' }],              // a point in time
  onChange: (events) => keep(events),
  onTime: (t) => player.seek(t),
  onPlay: (playing) => (playing ? player.play() : player.pause()),
  onLoop: (range) => player.loop(range)          // [from, to], or null
});
player.onFrame = () => line.time(player.now);    // sixty times a second if you like
player.onEnd = () => line.playing(false);
```

| Option | Meaning |
|---|---|
| `length` | how long it is, in seconds; 10 where left out |
| `rate` | frames a second, for the frame numbers and the step of the snap and the keys; 30 where left out |
| `rows` | `{ id, name }` each, from top to bottom; left out, `name` is the id |
| `events` | see below |
| `kinds` | the kinds in the order of their colours; left out, in the order they come |
| `label` | what it is, for screen readers |

**An event** is `{ id, row, start, end, name, kind }`, times in seconds. With an `end` after its `start` it is a span, without one a point in time. `row` is the id of its row, `kind` any word of yours: every kind gets one of the theme's eight chart colours (`--chart-1` to `--chart-8`; a ninth kind starts again at the first), and an event without a kind is grey. Whatever else you put into an event is kept and handed back. An event without an `id` gets one; one whose row is not among the rows is not shown, and is handed back as it came.

| Callback | Called |
|---|---|
| `onChange(events)` | once after every change a person made: a drag or a pull let go, a step by a key, a copy, a delete. All events, each a new object in the shape above |
| `onTime(t)` | while a person moves the playhead, by hand or by keys |
| `onPlay(playing)` | the play button was pressed. Start or stop your player; the button shows what was pressed |
| `onLoop(range)` | a person set the loop range, `[from, to]`, or switched it off, `null`. Looping is your player's |

| Method | Does |
|---|---|
| `time(t)` | the playhead at that moment; nobody is told. Without `t` it reads. While a person holds the playhead it stays with the hand |
| `playing(on)` | what the play button shows: after your player stopped by itself, `playing(false)`. Without `on` it reads |
| `loop(range)` | `loop([from, to])` sets the range, `loop(null)` takes it away, `loop()` reads it; nobody is told |
| `events(list)` | other events in the place of what was there; nobody is told. Without a list it reads them |
| `set({ length, rate, rows, events })` | any of the four anew |
| `destroy()` | takes it off the page |

Also `node`, its element.

## What people do

| | Mouse or finger | Keys |
|---|---|---|
| Choose an event | press it | Tab goes through them, row by row in the order of time |
| Move it | drag it, also to another row | arrows: a frame; Page Up, Page Down: a second; up, down: the row |
| Resize it | pull one of its ends | Shift and arrows: its end; Alt and arrows: its start |
| Copy | the copy button | Ctrl+D (Cmd+D) |
| Delete | the bin button | Delete or Backspace |
| Playhead | press or drag on the ruler | on the ruler: arrows a frame, with Shift or Page Up and Down a second, Home, End |
| Loop | the Loop button, then pull the ends of the band or drag the band | the ends are sliders: arrows a frame, with Shift a second |
| Zoom | the two buttons; Ctrl and the wheel, or two fingers on a touchpad | the two buttons |
| Snap | the Snap button switches it | the same |

- **A copy** starts at the playhead, in the same row; where the event itself starts there, right behind it (a point: one step of the ruler later). Its id is the event's with a number: `in`, `in-2`, `in-3`.
- **Delete** happens at once. After the key the focus is on the neighbour, which is then the chosen one; after the button nothing is chosen. There is no way back in the part: keep the list before it if your app has an undo.
- **Snap**, while it is on: an edge stops on whole frames, and within 8 px it is caught by an end of another event, the playhead, an end of the loop, the start or the end; a line shows where. Off, a hand is free to the millisecond. Keys always step by frames.
- **Zoomed in**, the rows scroll sideways, by the bar under them or a finger on an empty place, and the view turns its page when the playhead leaves it.
- While an event is dragged or moved by keys, its times stand above it in seconds and in frames. The ruler counts seconds; between them, once there is room, frames.

## Ranges

- A span is never shorter than one frame. A point stays a point.
- Events stay inside 0 and `length`; they may lie on each other.
- Zoom goes from the whole length in view to 24 px for a frame.
- Times are rounded to a millionth of a second.

## Right to left

Time runs from left to right in every language, as on a clock, and the left arrow is always earlier (as in [motion](motion.md) and [trace](trace.md)). The names of the rows stand on the right and the bar is mirrored.

**Smooth at 60 a second:** `time(t)` changes the transform of one element. The sizes were handed over by the browser when the box changed, so nothing is measured and nothing laid out. The clock follows about ten times a second, in a box of a fixed size.

**Built in, do not write again:** the colours of the kinds; seconds and frames on the ruler at every zoom; the names of events, their rows and their times for screen readers, and what was copied or deleted spoken; higher rows and wider ends under a finger; the names of the rows narrower on a small box; an empty state; all words in eight languages. The size of a row and of the names are yours: `--ui-timeline-row` (2.5rem), `--ui-timeline-name` (7.5rem).

**Do not** use it for a calendar (the part [dates](dates.md)), for cards that go from one column to the next ([lanes](lanes.md)), or for curves between points in time: the movement maker [motion](motion.md) has those.
