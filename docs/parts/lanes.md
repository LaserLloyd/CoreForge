# lanes

Columns of cards that go from one to the next, as on a kanban board. Files: `ui-lanes.js`, `ui-lanes.css`. Needs: core, `ui-layers.js`, `ui-menus.js`, `ui-lists.js`.
Try it: `specimen/pieces.html`. For things placed freely on a surface: the part [board](board.md).

```js
const lanes = UIComponents.lanes(document.querySelector('#board'), {      // give #board a height and each lane scrolls by itself
  lanes: [
    { id: 'todo', title: 'To do', colour: 6, cards: [{ id: 'a', title: 'Order the timber', labels: ['House'] }] },
    { id: 'done', title: 'Done', folded: true, cards: [] }
  ],
  onChange: (lanes, change) => save(lanes),
  onOpen: (card) => showDetails(card)
});
lanes.lanes = await load();      // somebody else changed it: focus, scrolling and a half-written card stay
```

`lanes` is plain JSON and comes back in the same form, with everything else you put into a lane or a card.

| In a card | |
|---|---|
| `id` `title` | without an `id` it gets one |
| `text` | more words, three lines of them |
| `labels` | texts, or `{ text, colour }` with a colour of the charts from 1 to 12, or `{ text, kind }`: `accent`, `success`, `warning`, `danger`, `info` |
| `meta` | small signs at the foot: texts, or `{ icon, text, label, kind }`; `label` is what is spoken |
| `people` | names, or `{ name, image }` |
| `image` | the address of a picture over the words |

A lane has `id`, `title`, `cards`, and may have `colour` (1 to 12) and `folded`.

| Option | Meaning | Default |
|---|---|---|
| `label` | what the board is called | "Board" |
| `card(card)` | your own drawing: an element in place of all of the above; the frame and the menu stay | |
| `menu(card)` `laneMenu(lane)` | more lines for a card's menu; a menu for a lane, as for [`menu()`](menus.md) | none |
| `add` | `false`: no new cards; a function gets the lane's id and opens your own form | a field in the lane |
| `onOpen(card, lane)` | a press or Enter on a card. Without it Enter and a double click change the title | |
| `onChange(lanes, change)` | once for each thing a person or your script did | |
| `name` | folded lanes and the lane shown on a phone are kept on this device under it, and folding is then no change | not kept |
| `narrow` | below this width, in px, one lane at a time | 600 |
| `readOnly` | to look at only | off |

`change`: `{ kind, id, card, from, to, oldIndex, index }`; `kind` is `move`, `add`, `edit`, `remove`, `fold` (`to`, `folded`), `undo` or `redo`. `from` and `to` are lanes. After `undo` and `redo` save the whole list.

Returns `lanes` (set it to show others; the steps back start anew, and `onChange` stays silent), `card(id)`, `add(lane, card, index)` gives the id, `update(id, { … })`, with `{ step: false }` after it as a part of the last step, so that one undo takes back both, `remove(id)`, `move(id, lane, index)`, `write(lane)` opens the field for a new card, `rename(id)`, `fold(lane, on)`, `show(lane)`, `focus(id)`, `undo()`, `redo()`, `canUndo`, `canRedo`, `node`, `destroy()`. `UIComponents.lanes.of(host)` finds one.

**Keys:** the arrows, Home and End go through the cards; with Alt they take the card along, also to the next lane. Enter opens, F2 changes the title, Delete removes, the menu key or Shift+F10 opens the menu, Ctrl+Z and Ctrl+Shift+Z go back and forward. Alt+Enter chooses a folded lane to put the card into. In the field for a new card Enter adds it and waits for the next one, Shift+Enter breaks the line, Escape ends.

**Built in, do not write again:** mouse, and a finger after a short rest, so that a swipe still scrolls; scrolling at the edges while dragging; dropping onto a folded lane or, on a phone, onto a lane's name; counts; "Undo" after a removal; one Tab stop for each lane; places spoken; input methods (their Enter adds nothing); right to left; less motion.

**Yours to set:** `--ui-lanes-width`, how wide a lane is at least (272px).

**Do not** write into the objects you get and expect to see it: use `update()`, or set `lanes`.
