# Working on @@NAME@@

- Start with `app.config.toml` (name, colour, menu, settings, sample data), then `app.py` (data and routes), `web/screens.html` (what is on
  a screen) and `web/app.js` (what it does). `web/app.css` is this app's own look, only with `var(--...)` names.
- `base/` is the shared frame: server, PIN lock, menu, settings screen, live line, offline. **Do not edit it:** a refresh
  brings the newer one and stops at a file that was changed here. `base/server.py` and `base/web/shell.js` say at the top what they offer.
- `web/ui-theme/` is a copy of ThemeForge. **Never edit it.** What it offers: `web/ui-theme/parts/index.md`, then the one page of the part
  you need. Look there before you write a menu, a table, a chart, a dialog or a drop zone. Missing in the app: add its name to `parts` in
  `forgeui.json`, commit, and run `python -m forgeui refresh <this folder>` from a ThemeForge checkout.
- A new screen: a `[[nav]]` entry, a `<section data-screen="...">`, a `Shell.screen('...', { open() {} })`.
- A new route needs a session by itself. `open=True` on it only when it gives away nothing.
- Something changed on the server that open pages should know: `app.tell("kind", data)` there, `Shell.on('kind', fn)` here.
- Done means: `python -m unittest discover -s tests` passes, and the page was looked at with the keyboard alone and at phone width.
