# timeline: what people do

Part of [timeline](timeline.md).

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
