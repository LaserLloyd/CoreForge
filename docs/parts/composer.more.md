# composer: keys, sending meanwhile, drafts, menus, phones

The rest of [composer.md](composer.md).

| Option | Meaning | Default |
|---|---|---|
| `modEnter` | `'line'`: where Enter sends, Ctrl or Command and Enter breaks the line | `'send'` |
| `queue` | `true`: people can send while an answer comes, for a server that keeps the order. Stop stands in the place of Send while there is nothing to send, else beside it | off |
| `drafts` | where text and quotes are kept: `{ get(chat), set(chat, { text, at, quotes }), clear(chat) }`, promises too; `false`: nowhere. **Where several people use one device, say it**: by itself it is one store for the browser. What comes late never goes over what was typed meanwhile | this browser |

**A menu while one types.** `'/'` counts at the start of the text, other signs anywhere but inside a word or an address. The list is an array, searched here, or `(query) => list`, a promise too, for a server; or `{ items, label, first }`, `first: true` for "at the start only".

| In an entry | |
|---|---|
| `label` `hint` `icon` or `picture()` | what it shows |
| `words` `group` `disabled` | more to find it by; a heading; greyed out |
| `insert` | what is written; without it the sign and the label |
| `run(composer)` | does something instead, and what was typed for it goes |

Those chosen and still in the text come as `mentions`: `{ id, label, sign }`.

**On a phone** it moves up by what the keyboard covers, and the messages over it get the rest. For that it stands at the end of a column that is as high as the screen: `display: flex; flex-direction: column; block-size: 100dvh`, the messages with `flex: 1; min-block-size: 0; overflow: auto`.
