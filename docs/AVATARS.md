# Making characters that talk

From one picture to a character for the part [stage](parts/stage.md). This page is for a person first, then for
an app, then for an AI agent that is asked to do either. The format of the result is in [RIGS.md](RIGS.md).

## For a person

1. Take any picture with a face: PNG, JPEG or WebP, 512 dots or more. A photo, a drawing, a pet.
2. Run `python -m forgeui avatar robin.png` in a copy of ThemeForge. A page opens; it lives on your computer only.
3. The face is found and the character says hello. If it is not found, tap an eye, the other eye and the mouth.
4. Drag a dot if something is off. Add an ear that twitches or a hat if you like. Press *Save*: that is the finished character, for free.
5. With a key (`MINIMAX_API_KEY`, set before you start) there are three more buttons: *Ask* lets the service find the face of a pet or a
   monster, *Draw it from the front* makes a portrait from a picture that shows the face badly, and a new character can be drawn from words.
   Each says what is sent, to whom and for how much before it is.

**What it costs** with MiniMax (December 2026, paid by use): about $0.043 for each drawn picture. A subscription covered it when we
tried; a plan that does not says so, and nothing else is tried.

## For an app with bots of its own

The browser part is `maker`; the keys stay on your server, behind two addresses of yours:

| your address | gets | calls | gives back |
|---|---|---|---|
| `POST /api/avatar/look` | `{ picture, prompt }` | a vision model, OpenAI-style `chat/completions` | the text |
| `POST /api/avatar/edit` | `{ pictures, prompt, aspect, area }` | an image model that draws from pictures | a `data:` address |
| `POST /api/avatar/create` | `{ prompt, aspect, area }` | an image model that draws from words | a `data:` address |

All three are optional: without them the maker works with the finder and taps. `look()`, `edit()` and `create()` in [`forgeui/avatar.py`](../forgeui/avatar.py) do them for MiniMax with nothing but Python's
standard library. Copy them, or write the same for the service your app already has. They hold for any service:

- Only a signed-in person may call them, with a limit per person and day, and the size of a request bounded.
- `edit` can take minutes and is paid for even when nobody waits any more. Give it 15 minutes, never repeat it, and
  run it as a job if your proxy cuts long requests off.
- Answer a refusal with its own words. `ServiceError.kind` is `key`, `money`, `plan`, `refused`, `busy`, `input` or `service`.
- Say on the page that the picture is sent, and to whom.
- Take prompts only from signed-in people, as you would a chat message: the browser writes them.

Save the rig next to the bot's picture, after `UIComponents.stage.check(rig)`, and keep the picture: it is what the
stage falls back on. A rig from a stranger is data and cannot run anything, but check it all the same.

```js
const rig = await fetch(`/bots/${id}/character.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
UIComponents.stage(host, { avatar: rig || bot.picture, still: bot.picture, name: bot.name, audio });
```

Another way of taking a character apart, such as a model that gives real layers, fits in too: anything that
writes a rig works with the stage.

## For an AI agent

- Asked for "a talking avatar from this picture": run the command above with `--no-open`, give the person the address,
  and let them look. Do not press a button that draws for them; it costs money.
- Asked to join it to an app: load the parts `maker` and `finder` (a refresh brings its models along), pass `onAccept`.
  Do not write a cutter, a prompt or a face finder of your own.
- By script, without the screen: `maker.mark({ eyes: [[x, y], [x, y]], mouth: [x, y] })`, then `maker.made.rig`. Or write the rig
  by hand: a picture and some fifteen points ([RIGS.md](RIGS.md), "A face on a picture").
- To try a key: `python -m forgeui avatar robin.png --find`. It prints where the face is and draws nothing.
- Never put a key in a file of the repository, in a page or in a test.

## How it works

The finder gives the points of the face, or three taps do; then the edge of each eye and the line of the mouth are looked for around
the taps. The rig is the picture with those points. The stage bends it in a small WebGL program that runs backwards: for each
dot of the screen it works out which dot of the picture belongs there now. So there are no seams, any style works, and the file is
the picture and a few numbers, 20 to 150 KB. A picture that shows the face from behind or the side stays hard: draw it from the front.
