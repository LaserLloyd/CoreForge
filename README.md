# CoreForge

The look and the ready-made parts for every web app you build. Copy one folder into an app and it has thirteen themes, 120 icons and 46 finished parts: a chat with its message box, tables, charts, a viewer for any file, menus, a PIN page, even a character that talks. Build each thing once, use it in all your apps, and update them all with one command.

<p align="center">
  <img src="docs/images/templates/dashboard-dark.png" width="820" alt="A dashboard made with CoreForge, dark: numbers with small trend lines, a line chart with a limit, disks, jobs and a warning">
</p>
<p align="center">
  <img src="docs/images/templates/chat-light.png" width="405" alt="A chat app in a light theme: conversations at the side, a reply with a list and a table">
  <img src="docs/images/templates/tasks-dark.png" width="405" alt="A task board, dark: four columns of cards with labels and dates">
</p>
<p align="center">
  <img src="docs/images/templates/dashboard-phone.png" width="198" alt="The dashboard on a phone">
  <img src="docs/images/templates/chat-phone.png" width="198" alt="The chat on a phone">
  <img src="docs/images/templates/inbox-phone.png" width="198" alt="An inbox on a phone">
  <img src="docs/images/templates/board-phone.png" width="198" alt="A results table on a phone, each row as a card">
</p>

These are the apps that `python -m forgeui new` writes, untouched, with made-up content.

Only want the colours? [ThemeForge](https://github.com/LaserLloyd/ThemeForge) is the look alone: the same thirteen themes, tokens and base layer without the parts. CoreForge carries it inside, so an app takes one or the other.

## Why CoreForge

- The parts that take days to get right are done: they work by mouse, keyboard and touch, on desk and phone, and speak eight languages.
- Your app looks right in every theme, and each theme passes a contrast check, so text stays readable.
- Nothing to build and nothing to load from elsewhere: plain CSS and plain scripts, any framework. An app takes only the parts it uses.
- Every app carries an identical, checksum-verified copy, and a one-line check tells you when one has drifted.
- Adding it is a short, fixed list of steps, written out for people and for coding assistants in [`AGENTS.md`](AGENTS.md).

## Start a whole app

```
python -m pip install "coreforge @ git+https://github.com/LaserLloyd/CoreForge@v3.0.0"
python -m forgeui new ../my-app --template chat --name "My app"
cd ../my-app && python app.py
```

Python 3.11 or newer, best in a virtual environment. The app runs at once with nothing else installed, on desk and phone: menu, search, settings, PIN lock, light and dark, offline start, tests. Name, colour, places and sample data are in one file. The others are `dashboard`, `inbox`, `tasks`, `tool` and `board` (results in a table); without `--template` you get a small starter. More: [a new app](docs/NEW_APP.md#from-a-template).

You have an app already? One command adds the kit: [Quick start](#quick-start).

## What is in it

<p align="center">
  <img src="docs/images/part-text.png" width="405" alt="The part markdown: a reply with a closed thinking box, a table that sorts, a tip and coloured code">
  <img src="docs/images/part-approvals.png" width="405" alt="The part approvals: an agent asks to run the tests and to change a file, with the difference shown and buttons to allow or not">
</p>
<p align="center">
  <img src="docs/images/part-gallery.png" width="405" alt="The part compare: two versions of a picture with a divider between them">
  <img src="docs/images/part-faces.jpg" width="405" alt="Eleven ready characters in circles: people, pets, a robot, a monster and drawings">
</p>

Each part is a file or two and has a page of directions short enough to hand to a coding assistant. A pack is a named list of parts: `"packs": ["chat"]` in `forgeui.json` brings it with one word. All six are on one page, [docs/PACKS.md](docs/PACKS.md).

**For an app people talk with** (pack `chat`, without `reactions` and `maths`)

| Part | What it does |
|---|---|
| [`chat`](docs/parts/chat.md) | A conversation with a model: growing replies, tools, versions, following the end |
| [`composer`](docs/parts/composer.md) | The box a message is written in: grows, files, quotes, drafts for each chat, menus on / and @, Send and Stop |
| [`voice`](docs/parts/voice.md) | A microphone button: hold or press, a moving line, a pause ends it, and the words go into the field; the recogniser is yours |
| [`markdown`](docs/parts/markdown.md) | The text of a message: Markdown, role play or your own rules, drawn steadily while it arrives |
| [`maths`](docs/parts/maths.md) | Formulas in TeX, in messages by itself and anywhere on a page; an add-on to markdown |
| [`thinking`](docs/parts/thinking.md) | A model's reasoning told apart from its answer, whatever marks it uses, and the box it is shown in |
| [`approvals`](docs/parts/approvals.md) | What an agent wants to do, for a person to allow once, always or not, with the command or the change it is about |
| [`diff`](docs/parts/diff.md) | What changed between two texts or in a patch: one column or side by side, words marked, the rest folded |
| [`reactions`](docs/parts/reactions.md) | The row of emoji under a message: counts, who it was, a quick chooser and all the others |
| [`waits`](docs/parts/waits.md) | What to show while something takes time: thinking, drafting, loading, queued |

**For files and pictures** (pack `files`, without `frames` and `regions`; `regions` is in the pack `editor`)

| Part | What it does |
|---|---|
| [`viewer`](docs/parts/viewer.md) | Any file full screen: pictures and video with swipe and zoom, sound, PDF, your own views, a card for the rest |
| [`gallery`](docs/parts/gallery.md) | A grid of pictures, videos and files: loads as you scroll, opens in the viewer, choosing several, days, a strip |
| [`compare`](docs/parts/compare.md) | Two pictures or videos against each other: a divider, side by side, see-through, by turns, what differs |
| [`crop`](docs/parts/crop.md) | Cut, turn, straighten and flip a picture, light and colours, a painted mask; a file field that crops |
| [`files`](docs/parts/files.md) | Files dropped, pasted or chosen, with small pictures, progress and retry |
| [`frames`](docs/parts/frames.md) | A frame editor on a picture: panels, crops, regions |
| [`regions`](docs/parts/regions.md) | Regions painted on a picture with a brush and an eraser, points and lines placed on it; each region a small grey picture |

**For data** (pack `data`; `numbers`, `trace` and `timeline` are in the pack `editor`)

| Part | What it does |
|---|---|
| [`tables`](docs/parts/tables.md) | Tables with search, filters, columns to move and resize, rows to choose, open and edit, groups, totals, any number of rows |
| [`charts`](docs/parts/charts.md) | Bars, lines, small trend lines, gauges, rings and maps of heat, from numbers or from a table |
| [`numbers`](docs/parts/numbers.md) | Rows of numbers to set: a slider and a field each, back to the default, a mark on what changed, groups that fold, presets |
| [`trace`](docs/parts/trace.md) | A small graph of values while they change: one to four curves over time, a line for now, a band to reach |
| [`timeline`](docs/parts/timeline.md) | Rows of events over time to drag, resize, copy and delete, with a playhead to scrub, a loop range and zoom; the app plays |
| [`select`](docs/parts/select.md) | A drop-down with search, pictures, several at once, free text, choices from a server |
| [`dates`](docs/parts/dates.md) | Days, times, months and weeks in fields one can type in, a span of two days, a calendar, the hours of a week |
| [`lanes`](docs/parts/lanes.md) | Columns of cards that go from one to the next, as on a kanban board: drag, add, fold, undo |
| [`live`](docs/parts/live.md) | A log that follows, jobs with progress, a lost connection |

**For characters** (pack `characters`, without `motion`, `lips` and `hearing`)

| Part | What it does |
|---|---|
| [`stage`](docs/parts/stage.md) | A character in a circle that listens, thinks and talks, from a picture or a rig |
| [`maker`](docs/parts/maker.md) | Make such a character from any picture: a photo, a drawing, an animal |
| [`painter`](docs/parts/painter.md) | Ask an image service for a picture: OpenAI's shape, MiniMax, a workflow server, or your own address |
| [`finder`](docs/parts/finder.md) | Find the face in a picture, in the browser: eyes, brows, mouth, chin, and what is background |
| [`faces`](docs/parts/faces.md) | Eleven characters made from pictures: people in photos, drawings, pets, a robot, a monster |
| [`rigs`](docs/parts/rigs.md) | Two ready characters for the stage: a person and a pixel frog |
| [`animals`](docs/parts/animals.md) | Eleven more characters for the stage: owl, penguin, tortoise, bee, bat, octopus, lobster, duck, cat, dog, robot |
| [`scenes`](docs/parts/scenes.md) | Backgrounds and overlays for the stage: meadow, night, under water, room, code; rain, snow, confetti, thinking, asleep |
| [`talk`](docs/parts/talk.md) | Characters that say a script, alone or in conversation, saved as a video |
| [`motion`](docs/parts/motion.md) | A movement for any character made with sliders and a time line, no code |
| [`lips`](docs/parts/lips.md) | Mouth shapes read from the voice itself, for speech without word timings |
| [`hearing`](docs/parts/hearing.md) | Mouth shapes heard in a voice by a small network (1 MB), for a clip without times or a live voice |

Under development, not in the kit yet: [characters in 3D from one picture](docs/FIGURES-3D.md).

**For the look** (pack `look`)

| Part | What it does |
|---|---|
| [`themes`](docs/parts/themes.md) | Choosing a theme from small live pictures, matching the system, trying one on |
| [`colour`](docs/parts/colour.md) | A theme from one colour that people make for themselves, kept on the device; a card for it in the part themes |
| [`comfort`](docs/parts/comfort.md) | Settings for text size, line spacing, font, density, contrast and motion, on every page before it is drawn |
| [`pages`](docs/parts/pages.md) | Views and pages that slide or fade into each other, a row that grows into its page |

**For every app**

| Part | What it does |
|---|---|
| [`core`](docs/parts/core.md) | Themes, buttons, fields, lists, dialogs, menus, toasts, settings |
| [`menus`](docs/parts/menus.md) | Menus from a list, right-click menus, search and pick, a command palette, shortcuts |
| [`lists`](docs/parts/lists.md) | Lists put in order by dragging, tables that sort and filter |
| [`windows`](docs/parts/windows.md) | Windows people keep open, docked beside the page or minimised to pills |
| [`panes`](docs/parts/panes.md) | A divider between two panes, dialogs and panels people can resize |
| [`board`](docs/parts/board.md) | A surface to arrange things on: drag, resize, line up, undo |
| [`picker`](docs/parts/picker.md) | A bar of characters, voices, models or accounts to choose from |
| [`forms`](docs/parts/forms.md) | A field for a secret, a form in steps |
| [`lock`](docs/parts/lock.md) | A PIN or password page, locking after a time of quiet |
| [`update`](docs/parts/update.md) | "a new version is ready, reload" in an open tab, and the service worker registered |
| [`layers`](docs/parts/layers.md) | The phone's Back button, dragging and swiping for your own panels |

**Under all of it:** colours, surfaces, text sizes and spacing as CSS variables (`var(--surface-2)`), and classes for buttons, fields, switches, cards, tabs, dialogs and an app shell (`ui-btn ui-btn--primary`). Thirteen themes: dark, OLED black, light, a neutral default, a high-contrast pair and four opt-in ones. The choice is there before the first paint, follows the OS light or dark setting, and stays in step between tabs. Body text has a contrast of 7:1, secondary text 4.5:1 ([report](docs/contrast-report.md)).

**Also here**
- One command for all your apps: `python -m forgeui refresh` updates each and keeps an update only where the app's own tests pass; `forgeui audit` shows which app is behind: [updating](docs/UPDATING.md#many-repositories-at-once-refresh)
- 120 outline icons in one sprite that follow the theme colours: [icons](docs/ICONS.md)
- A settings page with search and one save bar: [settings page](docs/COMPONENTS.md#settings-page), [picture](docs/images/settings-page.png)
- Every theme as W3C design tokens for design tools: [`tokens/`](tokens/); TypeScript declarations for everything
- Guides for Flask, FastAPI, Django, Vite, React, Vue, Svelte, NiceGUI, Tailwind and Electron: [integrations](docs/INTEGRATIONS.md)
- Pages that show every component and part in every theme: [`specimen/`](specimen/index.html), also as a read-only [Docker preview](docs/deploy/docker.md)

## Quick start

Run this from your app's root folder (Python 3.9 or newer, no git, no pip):

<!-- install:start -->
Run from the app's root folder (Python 3.9 or newer; change `static/ui-theme` to the folder
you chose):

```
python3 -c "import urllib.request as u,sys;sys.argv=['update.py','--dest','static/ui-theme'];exec(u.urlopen('https://raw.githubusercontent.com/LaserLloyd/CoreForge/v3.0.0/ui-theme/update.py').read())"
```

On Windows use `python` (or `py`) instead of `python3`; the line is the same in PowerShell,
cmd and bash. It runs the installer from the tagged release v3.0.0, which fetches the latest
release from GitHub, checks every file against its checksum list and writes the folder. Later updates are
`python3 static/ui-theme/update.py`. Offline: download a release archive (`.tar.gz`) elsewhere,
then run `python3 update.py --source <archive> --dest static/ui-theme` with the `update.py` from
its `ui-theme/` folder. If you were handed `CoreForge.zip` (the release zip), unzip it and copy its
`ui-theme/` folder into the app, or run
`python3 CoreForge-<version>/ui-theme/update.py --source CoreForge-<version>/ui-theme --dest static/ui-theme`.
<!-- install:end -->

Then add this to every page's `<head>` and a picker wherever you like:

```html
<script src="/static/ui-theme/ui-theme.js"
        data-themes="purple,midnight-gold,glacier,forest,paper,daylight,high-contrast,high-contrast-light"
        data-default="auto" data-default-dark="midnight-gold" data-default-light="daylight"
        data-storage-key="myapp.theme"></script>
<link rel="stylesheet" href="/static/ui-theme/ui-theme-base.css">
<link rel="stylesheet" href="/static/ui-theme/ui-components.css">
<link rel="stylesheet" href="/static/ui-theme/ui-theme.css">
<select data-ui-theme-picker aria-label="Theme"></select>
```

Your page now follows the OS light or dark setting, and the picker switches themes. Windows, Linux and macOS, the Python package and Docker are in the [install guide](docs/install.md). To see everything first, serve the repository with `python3 -m http.server` and open `/specimen/`.

If you work with a coding assistant, [`AGENTS.md`](AGENTS.md) holds the same steps written out for it.

## Requirements

Python 3.9 or newer to install (the theme itself needs none). Made for current Chrome, Edge, Firefox and Safari (2024 or newer); every change is tested in Chrome, the others are looked at by hand now and then. Versions: see the [changelog](CHANGELOG.md).

## Documentation

| | |
|---|---|
| [Install](docs/install.md) | Windows, Linux, macOS, upgrade and uninstall |
| [Overview](docs/overview.md) | Page setup, the theme list, the folder contents, icons, who uses it |
| [`AGENTS.md`](AGENTS.md) | Add the theme to an app, step by step |
| [Theme system](docs/THEME_SYSTEM.md) | Token rules, versioning, vendoring |
| [Tokens](docs/TOKENS.md), [Components](docs/COMPONENTS.md), [Text](docs/TEXT.md) | Every token, class and text style |
| [Themes](docs/THEMES.md), [Icons](docs/ICONS.md) | Design notes, adding a theme, the icon set |
| [Integrations](docs/INTEGRATIONS.md), [Updating](docs/UPDATING.md) | Frameworks, pinning, checksums |
| [New app](docs/NEW_APP.md), [Adopting a part](docs/ADOPTING.md) | A starter that is easy to update; swapping your own code for a part |
| [Docker preview](docs/deploy/docker.md), [Contributing](CONTRIBUTING.md), [Changelog](CHANGELOG.md) | |

## How it compares

As of December 2026, from each project's own documentation.

| | CoreForge | Bootstrap | Pico CSS | Open Props | daisyUI |
|---|---|---|---|---|---|
| What it is | Themes, tokens, components, icons | CSS and JavaScript toolkit with dozens of components | Styles for HTML elements | CSS custom properties | Component plugin for Tailwind CSS |
| Ready-made components | Yes | Yes | Styles the elements themselves | No components (a normalize sheet is included) | Yes, 68 |
| Themes included | 13, with a theme picker | Light and dark; custom colour modes are possible | Light and dark, and 20 theme colours in its version picker | Not applicable | 35 |
| Light and dark mode | Automatic from the OS, plus 13 themes | Both; dark is switched on with a `data-bs-theme` attribute | Light and dark, automatic from the OS | The normalize sheet supports both | Light and dark are on by default, and a theme can be flagged as the default for the OS dark setting |
| Build step needed | No | No, a CDN link works | No for the basic setup | No | No with its CDN files, which load Tailwind's browser script; otherwise Node.js and Tailwind CSS |
| Works without classes | No, uses `ui-` classes | No, components use classes | Yes, class-less version | Not applicable | No, class names such as `btn` |

Bootstrap is the better pick when you want dozens of components with their JavaScript, started from a CDN link. Pico CSS is the better pick when you want clean styling of plain semantic HTML with little markup. Open Props is the better pick when you want only design tokens and will write every component yourself. daisyUI is the better pick when you build with Tailwind CSS and want themed components on top of it. [Bulma](https://bulma.io/) is the better pick when you want a CSS-only framework of components with an automatic dark mode, from one CSS file. Choose CoreForge when you want many themes, a theme picker and matching components and icons. A utility-first tool such as Tailwind CSS suits you better when you would rather style each element in your markup.

## License and contact

[MIT-0](LICENSE): use, copy, change, sell or ship any of it, the icons included, with no conditions. Details in [docs/overview.md](docs/overview.md#license-details). Articles and other projects: [laserlloyd.com](https://www.laserlloyd.com/).

## Recent updates

- **3.0.0, in work:** The kit is two repositories: ThemeForge is the look, CoreForge (this one) is the parts, the templates, the character engine and the tools. An app keeps its folder and every name in it; it changes where it takes the kit from.
- **2.6.3:** Characters from a picture with a place in it, from drawn faces and from words; mouths from the sound itself; a head that turns; first soft parts that move with weight (experimental). The theme cards follow a choice that changes no colour, small videos record on a graphics card too, and the browser tests run on Windows.
- **2.6.3, characters:** From a description or one picture to a character that talks with drawn mouths: an image service of yours (OpenAI, MiniMax, ComfyUI) draws the faces, your computer can draw the pictures between them. A photo becomes a drawn character first. Without a service it lives with its mouth shut: it breathes, blinks and nods. Saved characters play as before.
- **2.6.2:** The message box and voice input fit into an app that has its own already: sending while an answer comes, drafts in the app's store, a file dialog of its own. Menus and spoken words wait for a Japanese, Chinese or Korean word that is still being written. Approval cards say what was decided. Nothing is renamed.
- **2.6.1:** Voice input, a message box, formulas, approval cards, a difference view, reactions, columns of cards (kanban) and a PIN page with faces to choose from. Nothing is renamed.
- **2.6.1, whole apps:** `python -m forgeui new my-app --template chat`, `dashboard`, `inbox`, `tasks`, `tool` or `board` writes a whole app that runs at once, on desk and phone, and is made yours in one file.
- **2.6.0:** Message text for chats with a thinking box, fields for days, times and the hours of a week, and tables that filter, group, edit and scroll through tens of thousands of rows. Nothing is renamed outside the character maker.
- **2.6.0, characters:** Any picture with a face becomes a character that talks, blinks and moves: a photo, a drawing, a pet. The face is found in the browser or shown with three taps; ears, tails, hands and hats can move too. Two of them can talk from a script and be saved as a video. Eleven are ready in the part `faces`.
- **2.5.0:** The full-screen viewer takes every kind of file: pictures, video, sound, PDF, pages and views of your own. Videos zoom with the wheel, two fingers or a double click like pictures do, and their controls stay in place. Nothing is renamed.
- **2.4.3:** Fixes from a review of 2.4.2: in the lock, the viewer, menus, the picker, the board, talking characters, the movement maker and the avatar tool. Nothing is new, nothing is renamed.
- **2.4.2:** The picker can stand as a column or a grid with group headings, and there are fixes for chats in WebKit, for a talking character that is talked over, and for a warning from the lips part. Nothing is renamed.
- **2.4.1:** Sortable lists move several rows and drop onto a folder or a bin, and menus, drop zones, the viewer and the frame editor got fixes from use in real apps. Nothing is renamed.
- **2.4.0:** A character that talks (parts `stage` and `rigs`): a picture or a rig in a circle that listens, thinks and speaks with your audio. The part `maker` and `python -m forgeui avatar` make one from a single picture.
- **2.3.0:** Twelve more parts (frame editor, board, chat, waiting animations, menus and command palette, panes, PIN page, character bar, sortable lists, file drop, live logs, forms in steps) and `python -m forgeui new` to start an app. Nothing is renamed: [upgrade notes](docs/UPDATING.md#moving-from-22-to-23).
- **2.2.0:** Switches that show a tick or a cross, a ready-made settings page, windows and a picture viewer as separate parts, and one command that updates several apps. Nothing is renamed: [upgrade notes](docs/UPDATING.md#moving-from-21-to-22).
- **2026-12-23 (2.1.0):** Taller controls that suit touch screens, menus that open beside their button, toasts with Undo, and ready-made chat and list parts. Built-in words follow the page's language, code diffs are readable in every theme, and the updater says plainly when a copy is damaged or already newer than the latest release. Some values move, so read [the upgrade notes](docs/UPDATING.md#moving-from-20-to-21).
- **2026-10-22 (2.0.1):** The licence holder's name in the licence files. No code change.
- **2026-10-21 (2.0.0):** MIT-0, CoreForge's own icons, eight languages, and the Python distribution renamed to `coreforge`.

Everything older is in the [changelog](CHANGELOG.md).
