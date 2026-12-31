# composer

The box a message is written in. Files: `ui-composer.js`, `ui-composer.css`. Needs: core, `ui-layers.js`, `ui-menus.js`, `ui-files.js`.
Try it: `specimen/pieces.html`. It draws the core's `.ui-composer`; use this part in place of writing that by hand.

```js
const composer = UIComponents.composer(document.querySelector('#write'), {
  chat: 'room-7',                                          // text, quotes and files are kept for each conversation
  files: { accept: 'image/*,.pdf', maxSize: 20e6, page: true, send: upload },          // as in the part files
  menus: { '/': commands, '@': people },
  onSend: ({ markdown, files }) => { ask(markdown, files.map((f) => f.result)); },
  onStop: () => stopper.abort()
});
const chat = UIComponents.chat(thread, { onBusy: (busy) => { composer.busy = busy; }, text: { onQuote: composer.quote } });
composer.chat = 'room-8';                                  // another conversation: its own draft and files
```

| Option | Meaning | Default |
|---|---|---|
| `enter` | `'send'`: Enter sends, Shift+Enter breaks the line; `'line'`: Enter breaks it; `'auto'`: sends, but breaks the line on a device that is only touched. Ctrl or Command and Enter always sends | `'auto'` |
| `modEnter` | `'line'`: where Enter sends, Ctrl or Command and Enter breaks the line | `'send'` |
| `queue` | `true`: people can send while an answer comes, for a server that keeps the order. Stop stands in the place of Send while there is nothing to send, else beside it | off |
| `files` | `false`: none; or what [`dropZone` and `attachments`](files.md) take: `accept`, `maxSize`, `maxFiles`, `page`, `pasteAccept`, `send`, `failed`, `retry`, `thumbs` | `true`: files wait here |
| `start` `end` | your own buttons before and after the field: an element or several | |
| `voice` | what stands right before Send, kept for speaking in place of typing. The part [voice](voice.md) puts itself there | |
| `above` `below` | your own line over everything, and under it | |
| `drafts` | where text and quotes are kept: `{ get(chat), set(chat, { text, at, quotes }), clear(chat) }`, promises too; `false`: nowhere. **Where several people use one device, say it**: by itself it is one store for the browser. What comes late never goes over what was typed meanwhile | this browser |
| `layout` | `'stack'`: the field over its buttons. By itself where it is narrow and one side has two buttons or more | one line |
| `menus` | a sign and its list, below | |
| `label` `placeholder` | what the field is called | "Message" |
| `onSend(message)` | below | |
| `onStop()` | Stop was pressed | |
| `onInput(text)` | something was typed, as for "is writing" | |

**`onSend`** gets `{ text, markdown, quotes, files, mentions, chat }`. `markdown` is the quotes with the text under them; a file is `{ file, result }`, `result` being what your `send` gave. The box is empty at once. Return `false` and nothing goes; return a promise that fails, or gives `false`, and the words, quotes and files come back into the box, before what was typed meanwhile. So let it fail only when the message did not arrive, not when the answer broke off.

**A menu while one types.** `'/'` counts at the start of the text, other signs anywhere but inside a word or an address. The list is an array, searched here, or `(query) => list`, a promise too, for a server; or `{ items, label, first }`, `first: true` for "at the start only".

| In an entry | |
|---|---|
| `label` `hint` `icon` or `picture()` | what it shows |
| `words` `group` `disabled` | more to find it by; a heading; greyed out |
| `insert` | what is written; without it the sign and the label |
| `run(composer)` | does something instead, and what was typed for it goes |

Those chosen and still in the text come as `mentions`: `{ id, label, sign }`.

**Quotes:** `quote('> words')`, as `quote()` and `onQuote` of the part [markdown](markdown.md) give them, or `quote({ text, name, id })`. They stand over the field, each with a cross; Backspace at the start takes the last one away.

**Returns** `text` (also to set), `quotes`, `quote()`, `insert(text)` at the cursor (`{ focus: false }` leaves a phone's keyboard down), `files` (the row of files: `add`, `items`, `busy`, …), `choose()`, `send()`, `busy`, `stopping` (Stop was pressed and the answer has not ended: the button says so and waits; `busy = false` ends it), `disabled`, `placeholder`, `enter`, `chat`, `focus()`, `clear()`, `destroy()`, and the elements `node`, `field`, `buttons`: `{ attach, send, stop }` and `slots`: `{ above, start, end, voice, below }`. `UIComponents.composer.of(host)` finds one. While there is nothing to send, `node` has `data-ui-empty`; while `busy`, `data-ui-busy`.

**On a phone** it moves up by what the keyboard covers, and the messages over it get the rest. For that it stands at the end of a column that is as high as the screen: `display: flex; flex-direction: column; block-size: 100dvh`, the messages with `flex: 1; min-block-size: 0; overflow: auto`.

**Built in, do not write again:** growing to `--ui-rows` lines; input methods (the Enter that ends a word sends nothing); a message that waits for its files and then goes; a second press on Send that does not stop what the first one sent; drafts after a reload, under the keys of [`draft()`](chat.md); the focus and a phone's keyboard kept when a button is pressed; right to left.

**Do not** put `composer.busy` off in `onStop` before the answer has really ended, and do not keep files over a reload: only the text and the quotes are.
