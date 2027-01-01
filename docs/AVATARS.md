# Making characters that talk

From one picture to a character for the part [stage](parts/stage.md). This page is for a person first, then for
an app, then for an AI agent that is asked to do either. The format of the result is in [RIGS.md](RIGS.md).

![One character four times: at rest, with her eyes shut, speaking, and smiling](images/avatars-demo.jpg)
*One picture went in. The mouths and the shut eyes were drawn from it; the rest is the part [stage](parts/stage.md) moving it.*

## For a person

1. Run `python -m forgeui avatar` in a copy of CoreForge. A page opens; it lives on your computer only.
2. Drop in any picture with a face: PNG, JPEG or WebP, 512 dots or more. A photo, a drawing, a pet.
3. The face is found and the character says hello. If it is not found, tap an eye, the other eye and the mouth.
4. Drag a dot if something is off. Add an ear that twitches or a hat if you like. Press *Save*: that is the finished character, for free.
5. With an image service you can also **describe** a character instead, and *Make it talk better* draws the same head with the mouth open, the eyes
   shut, glad, sad and turned a little. What is sent, to whom and for how much is said first ([how it works](parts/maker.build.md)).

| Service | Start it with |
|---|---|
| MiniMax | `MINIMAX_API_KEY` set. It can also find the face of a pet or a monster (*Ask*) |
| OpenAI, or another with its interface | `OPENAI_API_KEY` set; `--base` and `--edit-model` for another |
| your own workflow server (ComfyUI) | `--create-flow create.json --edit-flow edit-masked.json --base http://127.0.0.1:8188`; two workflows to start from are in [`docs/workflows/`](workflows/) |

`--keep DIR` saves every answer as it came; `--replay DIR` answers from such a folder, so that trying again costs nothing.

**What it costs** with MiniMax (December 2026, paid by use): about $0.043 for each drawn picture, so $0.30 for the main ones and $0.56 for all. A
subscription covered it when we tried; a plan that does not says so, and nothing else is tried.

## For an app with bots of its own

The browser part is `maker`, with [`painter`](parts/painter.md) for the drawing. The keys stay on your server, behind addresses of yours:

| your address | gets | calls | gives back |
|---|---|---|---|
| `POST /api/avatar/create` | `{ prompt, aspect, seed }` | an image model that draws from words | `{ picture }`, a `data:` address |
| `POST /api/avatar/edit` | `{ image, prompt, aspect, mask, strength }` | an image model that changes a picture | the same |
| `POST /api/avatar/look` | `{ picture, prompt }` | a vision model, OpenAI-style `chat/completions` | the text |

```js
UIComponents.maker(host, { finder, onAccept, painter: UIComponents.painter({ kind: 'endpoint', url: '/api/avatar', can: { create: true, edit: true } }) });
```

A whole server with those addresses, for one computer: beside `ui-theme/`, the page from [maker.md](parts/maker.md) as `index.html`, with
`painter: UIComponents.painter({ kind: 'endpoint', url: '/api/avatar' })` in its options.

```python
import http.server, json, os
from forgeui import painter

KEY = os.environ["MINIMAX_API_KEY"]                                    # stays here; the page never sees it


class Handler(http.server.SimpleHTTPRequestHandler):                   # GET: the files of this folder
    def do_POST(self):
        asked = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        try:
            if self.path == "/api/avatar/create":
                picture = painter.create(asked["prompt"], KEY, asked.get("aspect") or "1:1")
            elif self.path == "/api/avatar/edit":
                picture = painter.edit([asked["image"]], asked["prompt"], KEY, asked.get("aspect") or "1:1")
            else:
                return self.send_error(404)
            self.answer(200, {"picture": picture})
        except painter.ServiceError as exc:
            self.answer(502, {"error": str(exc), "kind": exc.kind})

    def answer(self, status, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


http.server.ThreadingHTTPServer(("127.0.0.1", 8000), Handler).serve_forever()
```

All are optional: without them the maker works with the finder and taps. [`forgeui/painter.py`](../forgeui/painter.py) has `create()`, `edit()` and `look()` for
MiniMax and OpenAI, and `flow()` for a workflow server, with nothing but Python's standard library; `Server.draw` in `forgeui/avatar.py` shows all of
them behind one page. Copy them, or write the same for the service your app already has. They hold for any service:

- Only a signed-in person may call them, with a limit per person and day, and the size of a request bounded.
- `edit` can take minutes and is paid for even when nobody waits any more. Give it 15 minutes, never repeat it, and
  run it as a job if your proxy cuts long requests off.
- Answer a refusal with its own words. `ServiceError.kind` is `key`, `money`, `plan`, `refused`, `busy`, `input` or `service`; send it as `kind`.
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
- Asked to join it to an app: load the parts `maker`, `finder` (a refresh brings its models along) and `painter`, pass `onAccept`.
  Do not write a cutter, a prompt or a face finder of your own.
- By script, without the screen: `maker.mark({ eyes: [[x, y], [x, y]], mouth: [x, y] })`, then `maker.made.rig`. Or write the rig
  by hand: a picture and some fifteen points ([RIGS.md](RIGS.md), "A face on a picture").
- To try a key: `python -m forgeui avatar robin.png --find`. It prints where the face is and draws nothing.
- Never put a key in a file of the repository, in a page or in a test.

## How it works

The finder gives the points of the face, or three taps do; then the edge of each eye and the line of the mouth are looked for around
the taps. The rig is the picture with those points. The stage bends it in a small WebGL program that runs backwards: for each
dot of the screen it works out which dot of the picture belongs there now. So there are no seams, any style works, and the file is
the picture and a few numbers, 20 to 150 KB. The faces a service draws come on top, each only where it differs. A picture that shows the face from behind or the side stays hard: draw it from the front.
