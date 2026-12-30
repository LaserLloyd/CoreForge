# @@NAME@@

Numbers with trends, live charts, a table of jobs, services to start and stop, and a log that follows.

```
python app.py                # http://localhost:8000, Python 3.11 or newer, nothing to install
```

It shows a made-up machine (`world.py`) until you put your own readings there.

## Make it yours, in this order

Save, then reload the page. Only a change in `app.py` or `world.py`, or of `[sample]`, needs a restart.

1. **Name, colour, menu:** `app.config.toml`, from the top. One colour makes the icon and both themes.
2. **Your numbers:** `world.py`. At its end, under "What app.py asks for", each function says what it gives; replace what is in it, one at a time.
3. **The numbers at the top:** `STATS` in `web/app.js`: a key of a reading, its words, its unit, and which way is good.
4. **A screen:** what is on it is in `web/screens.html`, what it does in `web/app.js`, how it looks in `web/app.css`. A new one takes three
   steps: a `[[nav]]` entry with an `id`, a `<section data-screen="that id">`, and in `app.js` `Shell.screen('that id', { open() { } })`.
5. **Something new that is live:** `app.tell("word", data)` in `app.py`, `Shell.on('word', (data) => { })` in `web/app.js`.

What you can put on a screen, with an example each: `web/ui-theme/parts/index.md`. The frame around it all (server, lock, menu, settings,
offline) is in `base/` and works as it is.

## On your phone

Set a PIN in **Settings, PIN and lock**, start with `python app.py --host 0.0.0.0`, and open `http://this-computer:8000` there.

## Good to know

`data/` holds the PIN and the settings. It is not in git: back it up. Tests: `python -m unittest discover -s tests`.
