"""Turn one picture, or a description, into a character that talks: opens the maker on a page of your own computer.

    python -m forgeui avatar                                start with a picture you drop in, or with words
    python -m forgeui avatar robin.png                      find the face, try it, save robin.json
    MINIMAX_API_KEY=... python -m forgeui avatar            ... and let MiniMax draw the character, with a mouth that opens and eyes that close
    OPENAI_API_KEY=... python -m forgeui avatar             ... or OpenAI
    python -m forgeui avatar --base http://127.0.0.1:8188 --create-flow draw.json --edit-flow change.json    ... or your workflow server
    python -m forgeui avatar robin.png --find               only ask where the face is, print the answer, no page

Without a key nothing leaves this computer. With one, the picture goes to the service when you press a button, and
the page says how many pictures it will ask for and about what they cost before it sends anything.

The calls themselves are in painter.py, plain functions without other packages, so a server can copy them: docs/AVATARS.md.
"""

from __future__ import annotations

import argparse
import base64
import http.server
import json
import mimetypes
import os
import re
import secrets
import sys
import time
import urllib.parse
import webbrowser
from pathlib import Path
from typing import Any, Dict, Optional

from . import head_html, static_dir, vendor
from .smooth import Smooth
from .painter import BASE, EDIT_MODEL, LOOK_MODEL, OPENAI_BASE, OPENAI_MODEL, ServiceError, create, edit, flow, look, size_of

PRICE = 0.043  # dollars for one picture of size 1K made from another, paid by use (December 2026)
MOST = 24 * 1024 * 1024
LIBRARIES = Path(__file__).resolve().parent.parent / "vendor"  # there in a checkout, not in the installed package
KINDS = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp"}


PAGE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>A character that talks</title>
@@HEAD@@
<link rel="stylesheet" href="/page.css">
<script src="/page.js" defer></script></head>
<body><main class="page"><h1 class="ui-heading">A character that talks</h1><div id="maker"></div></main></body></html>
"""
CSS = ".page { box-sizing: border-box; max-width: 960px; margin: 0 auto; padding: 24px 16px; display: grid; gap: 16px; }\n"
SCRIPT = """(async () => {
  const token = location.hash.slice(1), UI = window.UIComponents, headers = { 'Content-Type': 'application/json', 'X-Token': token };
  const ask = async (path, data, signal) => { const r = await fetch(path, { method: 'POST', headers, body: JSON.stringify(data), signal }), a = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(a.error || 'the page lost its program: start it again'), { kind: a.kind }); return a; };
  const s = await ask('/settings', {}).catch((e) => { document.getElementById('maker').textContent = e.message; }); if (!s) return;
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), between = (what, signal) => ask('/between', what, signal);
  /* One job of the program, watched until it is over; Stop on the page stops it there too. */
  const watch = async (what, onStep, signal) => {
    let now = await between(what, signal); signal.addEventListener('abort', () => { between({ do: 'stop' }).catch(() => {}); }, { once: true });
    while (!now.over && !now.error) { onStep(now.done, now.count); await wait(700); now = await between({ do: 'job' }, signal); } if (now.error) throw new Error(now.error); return now.made;
  };
  window.maker = UI.maker(document.getElementById('maker'), {
    between: {
      async state(signal) { const now = await between({ do: 'state' }, signal); if (now.fetch) now.get = (onStep, stop) => watch({ do: 'fetch' }, onStep, stop); return now; },
      make: ({ rig, onStep, signal }) => watch({ do: 'start', rig }, onStep, signal)
    },
    picture: s.picture, name: s.name, words: { use: 'Save ' + s.out, save: 'Download a copy', noService: 'It lives, with its mouth shut. To talk, its mouth has to be drawn. Pictures of the same face with the mouth open, added under "Its faces", do that. A picture service does it by itself; how to connect one stands in the window where this program was started.' },
    finder: s.finder ? UI.finder({ from: '/vendor/face-finder/', pets: '/vendor/pet-finder/' }) : null,
    painter: s.can.create || s.can.edit ? UI.painter({ kind: 'endpoint', url: location.origin, headers: { 'X-Token': token }, can: s.can, name: s.provider, price: s.price, seconds: s.seconds, plan: s.plan, says: s.says, parallel: s.parallel }) : null,
    look: s.look ? async ({ picture, prompt, signal }) => (await ask('/look', { picture, prompt }, signal)).text : null,
    onAccept: async ({ rig }) => { try { await ask('/save', { rig }); UI.toast('Saved as ' + s.out, { kind: 'success' }); } catch (e) { UI.toast(e.message, { kind: 'danger' }); } }
  });
})();
"""


def data_url(path: Path) -> str:
    kind = KINDS.get(path.suffix.lower())
    if not kind:
        raise vendor.VendorError("the picture must be a PNG, JPEG or WebP file")
    raw = path.read_bytes()
    if not raw or len(raw) > MOST:
        raise vendor.VendorError(f"the picture must have between 1 byte and {MOST // 1024 // 1024} MB")
    return f"data:{kind};base64,{base64.b64encode(raw).decode('ascii')}"


def free(out: Path) -> Path:
    """The file may be new, or a character from before; anything else is not ours to replace."""
    if out.exists():
        try:
            ours = json.loads(out.read_text(encoding="utf-8")).get("format") == "forge-rig"
        except (OSError, ValueError, AttributeError):
            ours = False
        if not ours:
            raise vendor.VendorError(f"{out} is there already and is not a character: name another file with --out")
    return out


def store(folder: Path, name: str, picture: str) -> str:
    """An answer as it came, as 03-open.png: the number says the order."""
    folder.mkdir(parents=True, exist_ok=True)
    head, _, body = picture.partition(",")
    for n in range(1, 10000):
        file = folder / f"{n:02d}-{name}.{head[11:].split(';')[0]}"
        if not any(folder.glob(f"{n:02d}-*")):
            file.write_bytes(base64.b64decode(body))
            return file.name
    raise OSError(f"{folder} is full")


def kept(folder: Path, name: str) -> str:
    """The newest answer of that name in a folder: 03-open.png, or open.png put there by hand."""
    files = sorted(f for f in folder.iterdir() if f.suffix.lower() in KINDS and re.fullmatch(r"(\d+-)?" + re.escape(name), f.stem))
    if not files:
        raise ServiceError("service", f"{folder} holds no picture named {name}")
    return data_url(files[-1])


class Server(http.server.ThreadingHTTPServer):
    """Only for this computer, and only for the page it opened: a loopback address, a token, and its own name as host."""

    daemon_threads = True

    def __init__(self, picture: Optional[Path], out: Path, key: str = "", base: str = BASE, look_model: str = LOOK_MODEL,
                 edit_model: str = EDIT_MODEL, port: int = 0, create_flow: Optional[Dict[str, Any]] = None,
                 edit_flow: Optional[Dict[str, Any]] = None, keep: Optional[Path] = None, replay: Optional[Path] = None, smooth: Optional[Smooth] = None):
        self.picture, self.out, self.key, self.base = data_url(picture) if picture else "", free(out), key, base
        self.look_model, self.edit_model, self.token, self.stem = look_model, edit_model, secrets.token_urlsafe(24), out.stem
        self.create_flow, self.edit_flow, self.keep, self.replay = create_flow, edit_flow, keep, replay
        self.smooth = smooth or Smooth(server=base if create_flow or edit_flow else "", key=key)
        super().__init__(("127.0.0.1", port), Handler)

    @property
    def settings(self) -> Dict[str, Any]:
        """What the page is told: what can be asked for, of whom and for how much. The key is not in it."""
        flows, ours = bool(self.create_flow or self.edit_flow), self.edit_model == EDIT_MODEL
        if flows:
            can = {"create": bool(self.create_flow), "edit": bool(self.edit_flow), "mask": "{{mask" in json.dumps(self.edit_flow),
                   "seed": "{{seed}}" in json.dumps(self.create_flow)}
        else:
            on = bool(self.key or self.replay)
            can = {"create": on, "edit": on, "mask": on and not ours, "seed": False}
        return {"picture": self.picture, "name": self.stem, "out": self.out.name, "key": bool(self.key), "can": can,
                "look": bool(self.key) and ours and not flows, "finder": (LIBRARIES / "face-finder").is_dir(),
                "price": PRICE if ours and not flows else 0, "plan": ours and not flows, "says": "caption" if flows else "instruction",
                "parallel": 1 if flows else 3, "seconds": 16 if ours and not flows else 0, "provider": urllib.parse.urlsplit(self.base).hostname}

    def draw(self, data: Dict[str, Any], changes: bool) -> str:
        """One picture: from words, or from a picture with a change. Kept in a folder, or taken from one, when asked to."""
        name = re.sub(r"[^\w-]", "", str(data.get("name") or ("change" if changes else "base")))
        if self.replay:
            return kept(self.replay, name)
        began, said = time.monotonic(), {"name": name, "prompt": str(data["prompt"])}
        try:
            picture = self.ask(data, changes)
            if self.keep:
                said["file"] = store(self.keep, name, picture)
            return picture
        except ServiceError as exc:
            said.update(error=str(exc), kind=exc.kind)
            raise
        finally:
            if self.keep:
                self.keep.mkdir(parents=True, exist_ok=True)
                with open(self.keep / "answers.jsonl", "a", encoding="utf-8") as log:
                    log.write(json.dumps({**said, "seconds": round(time.monotonic() - began, 1)}, ensure_ascii=False) + "\n")

    def ask(self, data: Dict[str, Any], changes: bool) -> str:
        """The request to the service itself."""
        prompt, aspect = str(data["prompt"]), str(data.get("aspect") or "1:1")
        pictures = [str(p) for p in data.get("pictures") or [data["image"]]] if changes else []
        graph = self.edit_flow if changes else self.create_flow
        if graph:
            width, height = size_of(aspect)
            slots = {"prompt": prompt, "seed": data.get("seed"), "strength": data.get("strength"), "width": width, "height": height}
            return flow(graph, {**slots, "image": pictures[0], "mask": data.get("mask")} if changes else slots, self.base, self.key)
        if not self.key:
            raise ServiceError("key", "there is no key: set MINIMAX_API_KEY or OPENAI_API_KEY and start again")
        if changes:
            return edit(pictures, prompt, self.key, aspect, "1K", self.edit_model, self.base, str(data.get("mask") or ""))
        return create(prompt, self.key, aspect, "1K", self.edit_model, self.base)

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_address[1]}/#{self.token}"


class Handler(http.server.BaseHTTPRequestHandler):
    server: Server
    server_version, sys_version = "ThemeForge", ""

    def log_message(self, *args: Any) -> None:
        pass

    def send(self, status: int, body: bytes, kind: str = "application/json") -> None:
        self.send_response(status)
        for name, value in (("Content-Type", kind), ("Content-Length", str(len(body))), ("Cache-Control", "no-store"),
                            ("X-Content-Type-Options", "nosniff"), ("Referrer-Policy", "no-referrer"),
                            ("Content-Security-Policy", "default-src 'self'; img-src 'self' data: blob:; style-src 'self' "
                             "'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")):
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def answer(self, status: int, data: Any) -> None:
        self.send(status, json.dumps(data).encode("utf-8"))

    def ours(self) -> bool:
        # Another web page can point a name of its own at this address; it cannot change what the browser calls us.
        if self.headers.get("Host") == f"127.0.0.1:{self.server.server_address[1]}":
            return True
        self.answer(403, {"error": "not for you"})
        return False

    def do_GET(self) -> None:
        if not self.ours():
            return
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        fixed = {"/": (PAGE.replace("@@HEAD@@", head_html(prefix="/theme", parts=["maker", "finder", "painter"])), "text/html; charset=utf-8"),
                 "/page.js": (SCRIPT, "text/javascript; charset=utf-8"), "/page.css": (CSS, "text/css; charset=utf-8")}.get(path)
        if fixed:
            return self.send(200, fixed[0].encode("utf-8"), fixed[1])
        folder = next((k for k in ("/theme/", "/vendor/") if path.startswith(k)), "")
        root = (LIBRARIES if folder == "/vendor/" else static_dir()).resolve()
        file = (root / path[len(folder):]).resolve() if folder else None
        if file is None or root not in file.parents or not file.is_file():
            return self.answer(404, {"error": "not here"})
        kind = {".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml"}.get(
            file.suffix, mimetypes.guess_type(file.name)[0] or "application/octet-stream")
        self.send(200, file.read_bytes(), kind)

    def do_POST(self) -> None:
        if not self.ours():
            return
        if not secrets.compare_digest(self.headers.get("X-Token", "").encode("utf-8", "replace"), self.server.token.encode("ascii")):
            return self.answer(403, {"error": "this page is from an earlier run: open the address the program printed"})
        try:
            size = int(self.headers.get("Content-Length") or 0)
            if not 0 < size <= 2 * MOST:
                return self.answer(413, {"error": "that is too large"})
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError("not an object")
            self.answer(200, self.act(data))
        except ServiceError as exc:
            self.answer(502, {"error": str(exc), "kind": exc.kind})
        except (ValueError, KeyError, TypeError) as exc:
            self.answer(400, {"error": f"the request could not be read: {exc}"})
        except OSError as exc:
            self.answer(500, {"error": str(exc)})

    def act(self, data: Dict[str, Any]) -> Dict[str, Any]:
        s = self.server
        if self.path == "/settings":
            return s.settings
        if self.path == "/save":
            if not isinstance(data.get("rig"), dict) or data["rig"].get("format") != "forge-rig":
                raise ValueError("that is not a character")
            spare = s.out.with_name(s.out.name + ".tmp")
            spare.write_text(json.dumps(data["rig"], ensure_ascii=False), encoding="utf-8")
            os.replace(spare, s.out)
            print(f"wrote {s.out}", flush=True)
            return {"saved": s.out.name}
        if self.path == "/look":
            if not s.key:
                raise ServiceError("key", "there is no key: set MINIMAX_API_KEY and start again")
            return {"text": look(str(data["picture"]), str(data["prompt"]), s.key, s.look_model, s.base)}
        if self.path == "/between":
            job = str(data.get("do"))
            if job == "start":
                s.smooth.start(data["rig"])
            elif job == "fetch":
                s.smooth.fetch()
            elif job == "stop":
                s.smooth.stop()
            elif job == "state":
                return s.smooth.state()
            return s.smooth.job()
        if self.path in ("/edit", "/create"):
            return {"picture": s.draw(data, self.path == "/edit")}
        raise ValueError("no such thing here")


# The same question as LOOK in src/parts/maker/marks.js, in short: for --find, to see whether a key works at all.
FIND = ('Where is the face in this picture? Answer with one JSON object and nothing else: {"eyes": [[x, y], [x, y]], '
        '"mouth": [x, y]}. All numbers are shares of the picture, 0 to 1.')


def build_parser(p: argparse.ArgumentParser) -> argparse.ArgumentParser:
    p.add_argument("picture", nargs="?", help="a PNG, JPEG or WebP file with a face; without one, start on the page")
    p.add_argument("--out", help="the file to write (default: the picture's name with .json, or character.json)")
    p.add_argument("--find", action="store_true", help="only ask where the face is, and print it: tries the key, costs next to nothing")
    p.add_argument("--no-open", action="store_true", help="print the address and leave the browser alone")
    p.add_argument("--port", type=int, default=0)
    p.add_argument("--look-model", default=LOOK_MODEL)
    p.add_argument("--edit-model", help=f"the model that draws (default: {EDIT_MODEL}, or {OPENAI_MODEL} with OPENAI_API_KEY)")
    p.add_argument("--base", help="another address that speaks the same requests, or your workflow server")
    p.add_argument("--key-from", metavar="NAME", help="the environment variable with the key for --base; needed when both MINIMAX_API_KEY and OPENAI_API_KEY are set")
    p.add_argument("--create-flow", help="a workflow that draws from words, as \"Export (API)\" writes it, with slots: docs/parts/painter.md")
    p.add_argument("--edit-flow", help="a workflow that changes a picture")
    p.add_argument("--networks", help="where the two networks for the pictures between the faces are kept (default: your cache folder)")
    p.add_argument("--keep", help="a folder for every answer as it came, and what was asked for")
    p.add_argument("--replay", help="answer from such a folder and ask no service: to look at a character again without paying again")
    return p


def read_flow(name: Optional[str]) -> Optional[Dict[str, Any]]:
    if not name:
        return None
    try:
        return json.loads(Path(name).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise vendor.VendorError(f"{name} is not a workflow: {exc}") from None


def key_name(args: argparse.Namespace) -> str:
    """The variable the key comes from. With an address of one's own and two keys to choose from, nobody but the person knows whose it is."""
    if args.key_from:
        if not os.environ.get(args.key_from, "").strip():
            raise vendor.VendorError(f"--key-from: {args.key_from} is not set")
        return args.key_from
    there = [n for n in ("MINIMAX_API_KEY", "OPENAI_API_KEY") if os.environ.get(n, "").strip()]
    if args.base and len(there) > 1:
        raise vendor.VendorError(f"both {there[0]} and {there[1]} are set: say with --key-from which one {args.base} may have")
    return there[0] if there else ""


def run(args: argparse.Namespace) -> int:
    picture = Path(args.picture) if args.picture else None
    out = Path(args.out) if args.out else picture.with_suffix(".json") if picture else Path("character.json")
    flows = [read_flow(name) for name in (args.create_flow, args.edit_flow)]
    name = "" if any(flows) and not args.key_from else key_name(args)
    key = os.environ.get(name, "").strip()
    base = args.base or ("http://127.0.0.1:8188" if any(flows) else OPENAI_BASE if name.startswith("OPENAI") else BASE)
    model = args.edit_model or (OPENAI_MODEL if name.startswith("OPENAI") else EDIT_MODEL)
    if not all("!" <= c <= "~" for c in key):
        raise vendor.VendorError(f"the key in {name} holds a space, a line break or a letter that no key has")
    if args.find:
        if not key or not picture:
            raise vendor.VendorError("--find needs a picture, and a key in MINIMAX_API_KEY")
        try:
            print(look(data_url(picture), FIND, key, args.look_model, base))
        except ServiceError as exc:
            raise vendor.VendorError(str(exc)) from None
        return 0
    with Server(picture, out, key, base, args.look_model, model, args.port, *flows, *(Path(v) if v else None for v in (args.keep, args.replay)),
                Smooth(args.networks, base if any(flows) else "", key)) as server:
        print(f"open {server.url}\n" + (f"drawing is on: {urllib.parse.urlsplit(base).hostname}" if (key or any(flows)) and not args.replay else f"answers come from {args.replay}" if args.replay else
              "no picture service: everything stays on this computer, and the character keeps its mouth shut.\nTo let it talk: end this, set MINIMAX_API_KEY or OPENAI_API_KEY, and start again") + "\nCtrl+C ends it", flush=True)
        if not args.no_open:
            webbrowser.open(server.url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print()
    return 0


if __name__ == "__main__":
    sys.exit(run(build_parser(argparse.ArgumentParser(description=__doc__)).parse_args()))
