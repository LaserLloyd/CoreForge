# @@NAME@@

Tasks in lanes: dragged from one to the next, with days, people, tags and steps, as a board, a list and a calendar, on every device at once.

```
python app.py                # http://localhost:8000, Python 3.11 or newer, nothing to install
```

It begins with ten made-up tasks.

## Make it yours, in this order

Save, then reload the page. Only a change in `app.py` needs a restart.

1. **Name, colour, people, menu:** `app.config.toml`, from the top. One colour makes the icon and both themes.
2. **Lanes and tags:** `[[lanes]]` and `[[tags]]` in the same file. What is in the last lane counts as done. A lane you take out leaves its
   tasks to the first.
3. **The first tasks:** `[[sample]]`. They are read once; delete `data/board.json` to see new ones.
4. **Something more on a task,** such as a price: a field in `#task-form` in `web/screens.html`; its name in `task()` in `app.py`; in `web/app.js` in
   `plain()`, in `openTask()` and in the `change` listener under it; in `dress()` when it should stand on the card.
5. **Tasks from elsewhere:** `POST /api/tasks` with `{"title": "..."}`, or call `add` in `app.py` from your own function.

## A screen of your own

Four small pieces, here a list of notes. A menu entry in `app.config.toml`;
`web/ui-theme/icons.json` has the names of all icons, and the tests say it when one is wrong:

```toml
[[nav]]
id = "notes"
label = "Notes"
icon = "file-text"
```

Its place in `web/screens.html`, its data in `app.py`, and what it does in `web/app.js` (inside the function there):

```html
<section data-screen="notes"><div id="notes"></div></section>
```
```python
@app.get("/api/notes")
def notes(ask):
    return [{"title": "Buy string"}, {"title": "Call the harbour"}]
```
```js
Shell.screen('notes', {
  open: () => Shell.load($('notes'), () => Shell.api('/api/notes'), (list) =>
    $('notes').replaceChildren(...list.map((n) => node('p', { class: 'ui-card', text: n.title }))), { title: 'No notes yet' })
});
```

- What `app` can do in Python (routes, files, live news, settings): the top of `base/server.py`.
- What `Shell` can do on the page (`api`, `load`, `go`, `on`, `stream`, `upload`): the top of `base/web/shell.js`.
- What you can put on a screen, tables, charts, menus, dialogs, with an example each: `web/ui-theme/parts/index.md`.
- For a coding assistant: `AGENTS.md`.

`base/` is the frame around it all: server, lock, menu, settings, offline. It works as it is, and
`python -m forgeui refresh` brings the newer one, as it does for `web/ui-theme/`. To change it for good, take `"frame"` out of `forgeui.json`: then it is yours.

## On your phone

Set a PIN in **Settings, PIN and lock**, start with `python app.py --host 0.0.0.0`, and open `http://this-computer:8000` there.

## Good to know

Another port: `--port 8010`, or `port` in `app.config.toml`. `data/` holds the tasks, the PIN and the settings. It is not in git: back it up.
Tests: `python -m unittest discover -s tests`.
