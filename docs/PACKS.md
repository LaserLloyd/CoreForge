# Packs: parts that go together, by one name

A pack is a named list of parts. An app names the packs it wants in its `forgeui.json`, and its next refresh brings those parts
and what they need, into the same `ui-theme/` folder the look is in. Nothing else is installed and nothing runs at build time.

```json
{ "packs": ["chat", "editor"] }
```

```
python -m forgeui vendor            in the app, or
python -m forgeui refresh ../app    from a CoreForge checkout
```

`"parts": ["tables"]` beside it adds single parts; a part named twice comes once.

| Pack | For | Parts |
|---|---|---|
| `chat` | An app people talk with: replies, the message box, speaking instead of typing, questions to allow a tool, waiting lines, menus, files in and out, full screen | [`chat`](parts/chat.md), [`composer`](parts/composer.md), [`voice`](parts/voice.md), [`approvals`](parts/approvals.md), [`diff`](parts/diff.md), [`markdown`](parts/markdown.md), [`waits`](parts/waits.md), [`menus`](parts/menus.md), [`viewer`](parts/viewer.md), [`files`](parts/files.md) |
| `files` | An app full of files: drop, sort, a grid of pictures, look at anything | [`gallery`](parts/gallery.md), [`compare`](parts/compare.md), [`crop`](parts/crop.md), [`viewer`](parts/viewer.md), [`files`](parts/files.md), [`lists`](parts/lists.md) |
| `data` | Tables, charts, drop-downs, dates, logs, jobs and boards of cards side by side | [`tables`](parts/tables.md), [`select`](parts/select.md), [`dates`](parts/dates.md), [`live`](parts/live.md), [`panes`](parts/panes.md), [`charts`](parts/charts.md), [`lanes`](parts/lanes.md) |
| `characters` | Characters that talk, and making one from any picture | [`stage`](parts/stage.md), [`faces`](parts/faces.md), [`rigs`](parts/rigs.md), [`animals`](parts/animals.md), [`scenes`](parts/scenes.md), [`talk`](parts/talk.md), [`maker`](parts/maker.md), [`finder`](parts/finder.md), [`painter`](parts/painter.md), [`files`](parts/files.md) |
| `editor` | A screen for tuning and editing: rows of numbers with a live graph, regions painted on a picture, events on a time line | [`numbers`](parts/numbers.md), [`trace`](parts/trace.md), [`regions`](parts/regions.md), [`timeline`](parts/timeline.md) |
| `look` | How the app looks, reads and moves: themes, text, motion, pages that slide | [`themes`](parts/themes.md), [`colour`](parts/colour.md), [`comfort`](parts/comfort.md), [`pages`](parts/pages.md) |

**Licence.** Every part in every pack is MIT-0, like the rest of CoreForge: no conditions, no notice to carry. What cannot be given
under MIT-0 is not in a pack; it comes as an add-in an app installs by itself, with its own licence shown.

**Not in a pack.** Some parts are left out of the packs on purpose, because most apps of that kind do not want them; the README's
table says which. Name them under `"parts"`.

The list above is `src/parts/packs.json`; each part's page says what it needs and how to use it.
