# @@NAME@@

One thing in, one thing out: text or files go in, the work shows how far it is, results and files come out, and the history keeps them.

```
python app.py                # http://localhost:8000, Python 3.11 or newer, nothing to install
```

It can do three things already, for real: convert tables, answer a question from a text, measure a text.

## Make it yours, in this order

Save, then reload the page. Only a change in `app.py` or `work.py` needs a restart.

1. **Name, colour, menu:** `app.config.toml`, from the top. One colour makes the icon and both themes.
2. **What it does:** a function in `work.py`, and its words under `[[modes]]` in `app.config.toml` with the function's name as `id`. The top of
   `work.py` shows a whole one in five lines. Take the ones out that you do not need.
3. **Another program does the work:** start it in that function, and call `job.step()` for each line it writes. Stop then works, too.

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

Another port: `--port 8010`, or `port` in `app.config.toml`. `data/` holds the history, the files and the settings. It is not in git: back it up.
Tests: `python -m unittest discover -s tests`.
