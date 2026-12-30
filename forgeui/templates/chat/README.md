# @@NAME@@

Conversations with a model: characters, streamed replies with their thinking, files, any OpenAI-compatible server.

```
python app.py                # http://localhost:8000, Python 3.11 or newer, nothing to install
```

It answers from a small stand-in until you name a model server: **Settings, Model**, or `model_url` in `app.config.toml`.

## Make it yours, in this order

Save, then reload the page. Only a change in `app.py` or `standin.py` needs a restart.

1. **Name, colour, menu:** `app.config.toml`, from the top. One colour makes the icon and both themes.
2. **Characters:** `[[characters]]` in the same file: name, words, and `rig` for the drawing, or the address of a picture you put into `web/`.
3. **First conversations:** `[[sample]]`. They are read once; delete `data/chats/` to see new ones.
4. **A screen:** what is on it is in `web/screens.html`, what it does in `web/app.js`, how it looks in `web/app.css`. A new one takes three
   steps: a `[[nav]]` entry with an `id`, a `<section data-screen="that id">`, and in `app.js` `Shell.screen('that id', { open() { } })`.
5. **What the model gets:** `model()` in `app.py`.

What you can put on a screen, with an example each: `web/ui-theme/parts/index.md`. The frame around it all (server, lock, menu, settings,
offline) is in `base/` and works as it is.

## On your phone

Set a PIN in **Settings, PIN and lock**, start with `python app.py --host 0.0.0.0`, and open `http://this-computer:8000` there.

## Good to know

`data/` holds the conversations, the files and the settings. It is not in git: back it up. Tests: `python -m unittest discover -s tests`.
