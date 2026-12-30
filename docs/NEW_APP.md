# Starting a new app

Two ways: a whole app to change (below), or [the small starter](#the-small-starter) to build on.

## From a template

```
python -m forgeui new --list
python -m forgeui new ../my-app --template chat --name "My app"
cd ../my-app
python app.py                 # http://localhost:8000
```

Python 3.11 or newer, nothing to install. Each is a finished app with made-up data, for desk, tablet and phone.

| Template | What it is | Looks like |
|---|---|---|
| `chat` | conversations with a model: characters who think and talk along, replies as they are written, files, any OpenAI-compatible server. A stand-in for the model answers until you name one | <img src="images/templates/chat-dark.png" alt="A list of conversations and one that is open" width="420"> |
| `dashboard` | numbers with trends, live charts, a table whose rows open, services to start and stop, a log that follows. A made-up machine moves until you put your own readings in | <img src="images/templates/dashboard-light.png" alt="Four numbers, a line chart, disks" width="420"> |
| `inbox` | things that come in, looked at one by one: list and reader, New, Later and Done with Undo, search, tags, keys, swiping on a phone | <img src="images/templates/inbox-light.png" alt="A list of letters and one that is open" width="420"> |
| `tasks` | tasks in lanes, dragged from one to the next, with days, people, tags and steps; the same as a list and a calendar; a change is on every device at once | <img src="images/templates/tasks-light.png" alt="Four lanes with cards" width="420"> |
| `tool` | one thing in, one thing out: text or files, how far it is, Stop, a result with files, a history. It converts tables, answers a question from a text and measures a text; a function in `work.py` is one more thing it can do | <img src="images/templates/tool-dark.png" alt="A table goes in, JSON comes out" width="420"> |
| `board` | a results page: a table that sorts, filters and opens, charts, two beside each other, a link to every view, export. The results are a CSV file; saved, it is on every open page | <img src="images/templates/board-light.png" alt="The best three and the table" width="420"> |

<img src="images/templates/chat-phone.png" alt="The conversation on a phone" width="200"> <img src="images/templates/dashboard-phone.png" alt="The numbers on a phone" width="200"> <img src="images/templates/inbox-phone.png" alt="The letters on a phone" width="200"> <img src="images/templates/tasks-phone.png" alt="One lane at a time on a phone" width="200"> <img src="images/templates/tool-phone.png" alt="The tool on a phone" width="200"> <img src="images/templates/board-phone.png" alt="The results on a phone" width="200">

**The same in all of them:** a menu at the side that becomes a bar at the bottom of a phone, a search over everything (Ctrl+K), a settings
screen with themes, reading comfort and the PIN, one live line from the server, what to show while something loads, fails or is empty, an
icon and an offline start for the phone's home screen, "a new version is ready", and tests.

**To make it yours** open `app.config.toml` and go from the top: name, one colour (the icon and a dark and a light theme are made from it),
the menu, the settings, the sample data. The README in the app says the rest in two minutes.

| File | What it is |
|---|---|
| `app.config.toml` | name, colour, menu, settings, sample data: start here |
| `app.py` | the data and the routes |
| `web/screens.html` `app.js` `app.css` | what is on a screen, what it does, how it looks |
| `base/` | the frame every template shares: server, lock, menu, settings, live line, offline. `refresh` keeps it up to date, see below |
| `web/ui-theme/` `forgeui.json` | the copy of ThemeForge and which parts it has, as below |

**Updates:** `python -m forgeui refresh ../my-app` brings the newer `web/ui-theme/`, and the newer `base/` with its test `tests/test_base.py`, because
`forgeui.json` says `"frame": "base"`. What it wrote is in `forgeui.lock.json`; a file that was changed by hand is named, and nothing is written. To
change the frame of one app for good, take `"frame"` out: the folder is then that app's own.

**Why no FastAPI in it:** a template has to run the moment it is made, and still in three years. The standard library needs no environment and no
pinned versions that grow old. The routes have FastAPI's shape (`@app.get("/api/notes/{id}")`; a function that yields is a stream), so an app that
outgrows it moves over function by function: [below](#with-fastapi-flask-or-nicegui).

## The small starter

```
python -m forgeui new ../my-app --name "My app" --git
cd ../my-app
python app.py --set-pin
python app.py                 # http://127.0.0.1:8000
python -m unittest discover -s tests
```

The app runs with Python 3.9 or newer and nothing installed. `--git` makes the repository with a `dev` branch and lets
`refresh` write the lock file and the directions; it needs a ThemeForge checkout. Without it you get the files only.

| File | What it is | Whose |
|---|---|---|
| `app.py` | the server: pages, JSON, a session checked on every request | yours |
| `pinlock.py` | PIN hashing, a throttle, sessions; a PIN set while the app runs holds at once | yours |
| `web/index.html` `app.js` `app.css` | the page, made of parts | yours |
| `web/sw.js` `manifest.webmanifest` `icon.svg` | installs on a phone, opens offline to a clear message | yours |
| `web/ui-theme/` | the copy of ThemeForge | generated, never edited |
| `forgeui.json` | which parts and themes the app takes | yours |
| `forgeui.lock.json` `docs/UI.md` `scripts/themeforge/check.py` | what the copy is, directions, a check | generated |
| `tests/test_app.py` | the lock, the data, the copy | yours |
| `AGENTS.md` | the rules below, for a coding assistant | yours |

## What keeps an app easy to update

1. **Yours and generated never mix.** Nothing under `web/ui-theme/` is edited. A change for every app goes into ThemeForge; a change
   for this app goes into `web/app.css` and `web/app.js`.
2. **Name what you use.** `parts` in `forgeui.json` lists the parts; what they need comes along. Short lists make small updates.
3. **Page head from data.** `app.py` builds the tags from `forgeui.json`, so a new part is one word in `forgeui.json` and a refresh.
4. **Only tokens for colour and size.** `var(--surface-2)`, never `#1b2030`. A new theme then works on the day it comes.
5. **Only what is written down.** Use the classes, options and events in a part's page. Do not reach into its inner elements.
6. **One commit for an update.** `refresh` runs the commands under `"test"` first and leaves the app as it was when they fail.
7. **`dev` first, then `main`.** `refresh` writes to `dev`. `check.py --release` in the release job refuses a copy of an unreleased build.
8. **Data beside the code, not in it.** `data/` is not in git. Stored files carry a `version` number and are read by code that knows the older ones.

## Adding and updating

```
# another part: add its name to "parts" in forgeui.json, commit, then from a ThemeForge checkout
python -m forgeui refresh ../my-app
```

`docs/UI.md` in the app then lists the part and its page of directions.

## Before the app leaves your own computer

It listens on `127.0.0.1` only. `--host` opens it to a network and refuses to start without a PIN. Name each address it is
reached by with `--allow-host`. On anything but a trusted home network put it behind HTTPS (a reverse proxy or a private
network such as a VPN) and start it with `--https`, so the cookie is sent encrypted only. A PIN keeps people in the house out of the app; it is not a
reason to put the app on the open internet.

## With FastAPI, Flask or NiceGUI

Keep `pinlock.py`, `web/` and `forgeui.json`; replace the request handling. The one rule that matters: the session check runs before
**every** route, sockets included, and names the few open ones.

```python
OPEN = ("/web/", "/api/session", "/api/unlock", "/manifest.webmanifest", "/sw.js")

@app.middleware("http")
async def locked(request, call_next):
    path = request.url.path
    if path != "/" and not path.startswith(OPEN) and not lock.valid(request.cookies.get("myapp_session")):
        return JSONResponse({"error": "locked"}, status_code=401)
    return await call_next(request)
```

Give the cookie a name of the app's own: browsers share cookies between every port of one computer. An HTTP middleware does not see WebSockets: check the cookie in each socket route before `accept()`.
