# reactions

The small row under a message: how many felt what, who it was, and a chooser for one more. Files: `ui-reactions.js`, `ui-reactions.css`. Needs: core, `ui-layers.js`, `ui-menus.js`, `ui-lists.js`, `ui-picker.js`.
Try it: `specimen/pieces.html`. The pills are the core's `.ui-reaction`.

```js
const row = UIComponents.reactions(element, {
  items: [{ emoji: '👍', count: 3, mine: true, who: ['Odo', 'Lena'] }, { emoji: '🎉', who: ['Ivo'] }],
  onChange: (emoji, on) => post('/api/react', { message: 7, emoji, on })
});
row.items = fresh;                       // somebody else reacted
```

| In an item | Meaning |
|---|---|
| `emoji` | the sign, which is also what it is known by |
| `count` | all of them, yours too; without it the names are counted |
| `mine` | yours is among them: the pill is marked |
| `who` | the names of the others. When there are more than named, the list ends with how many |

| Option | Meaning | Default |
|---|---|---|
| `quick` | the signs offered at once | 👍 ❤️ 😂 😮 😢 🙏 |
| `all` | what opens behind the arrow: `false` for nothing, or your own `[{ emoji, name, words, group }]`, which can then be searched | 72 common ones |
| `add` | `false`: no button in the row; call `open(button)` from one of your own | `true` |
| `readOnly` | to look at only | off |
| `onChange(emoji, on, items)` | shown at once; when your promise fails it is taken back and says so | |

**Returns** `items` (also to set), `toggle(emoji)`, `open(at)`, `node`, `destroy()`. `UIComponents.reactions.of(element)` finds one.

**Under a reply of the part [chat](chat.md):** `UIComponents.reactions(reply.el, { … })`.

**Built in, do not write again:** a second press takes yours away, and the last one takes the pill; who it was as a tooltip, and by a long press, a right click or the menu key as a list; arrow keys and Escape in the chooser; the focus after a pill is gone; right to left; less motion.
