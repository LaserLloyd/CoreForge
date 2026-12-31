"""The shared frame, server side: pages, PIN lock, live stream, files. Python's standard library only.

    from base.server import App, Refused

    app = App(__file__)                          # reads app.config.toml beside that file

    @app.get("/api/notes/{id}")                  # get, post, put, delete
    def note(ask, id):                           # ask.query, ask.body (JSON), ask.save(path) for a file sent
        return {"text": "..."}                   # a dict or a list: JSON.  A Path: that file.
                                                 # raise Refused(404, "no such note"): an error with words
    @app.post("/api/answer")
    def answer(ask):
        yield {"text": "piece"}                  # a function that yields: each piece arrives at once (Shell.stream)

    app.tell("notes", {"id": 3})                 # to every open page (Shell.on("notes", ...))

    @app.every(2)                                # seconds; while a page is open, or always with always=True
    def look(): app.tell("load", now())

    app.settings["town"]                         # what people chose on the settings screen
    app.kept_file(id)                            # the path of a file that was sent (Shell.upload)
    app.keep("list.csv", text)                   # a file the app made: { id, name, size, type }, at /api/files/<id>
    app.run()

Every request passes Handler.answer(), and everything not named in OPEN needs a session once a PIN is set.
"""

from __future__ import annotations

import argparse
import getpass
import hashlib
import html
import inspect
import ipaddress
import json
import mimetypes
import queue
import re
import secrets
import socket
import sys
import threading
import time
import tomllib
import traceback
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from . import icon, theme
from .pinlock import PinLock, save_json

BASE = Path(__file__).resolve().parent

# What a locked app still answers: the page without anything in it, what draws the PIN pad, and the icons.
OPEN = {("GET", "/"), ("GET", "/api/session"), ("POST", "/api/unlock"), ("GET", "/sw.js"), ("GET", "/manifest.webmanifest"),
        ("GET", "/brand.css"), ("GET", "/icon.svg"), ("GET", "/icon-192.png"), ("GET", "/icon-512.png"), ("GET", "/icon-full.png")}

HEADERS = {
    "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; "
                               "object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
}


class Refused(Exception):
    """An answer that says no, in words for the person: raise Refused(404, "This note is gone.")"""

    def __init__(self, status, message, headers=None):
        super().__init__(message)
        self.status, self.headers = status, headers or {}


class Download:
    """A file to answer with under another name: return Download(path, "notes.csv"). `data` may be bytes, too."""

    def __init__(self, data, name, kind=None, inline=False):
        self.data, self.name, self.kind, self.inline = data, name, kind, inline


class Store:
    """One JSON file with a version number. `with store.change() as data:` holds the turn and saves at the end."""

    def __init__(self, path, empty, version=1):
        self.path, self.version, self.turn = Path(path), version, threading.RLock()
        self.data = empty
        if self.path.exists():
            kept = json.loads(self.path.read_text(encoding="utf-8"))
            if kept["version"] > version:
                raise SystemExit(f"{path} was written by a newer version of this app")
            self.data = kept["data"]

    def change(self):
        return _Turn(self)


class _Turn:
    def __init__(self, store):
        self.store = store

    def __enter__(self):
        self.store.turn.acquire()
        return self.store.data

    def __exit__(self, kind, *_rest):
        try:
            if kind is None:
                save_json(self.store.path, {"version": self.store.version, "data": self.store.data})
        finally:
            self.store.turn.release()


class App:
    def __init__(self, main_file):
        self.root = Path(main_file).resolve().parent
        self.data = self.root / "data"
        self.routes, self.ticks, self.lines, self._seen, self._chosen = [], [], set(), None, None
        self.lock = None
        _ = self.config                               # a mistake in the file is said at the start

    # ---- the settings: read again when the file changes, so a reload of the page shows it

    @property
    def config(self):
        path = self.root / "app.config.toml"
        stamp = path.stat().st_mtime_ns
        if stamp != self._seen:
            try:
                read = tomllib.loads(path.read_text(encoding="utf-8"))
            except tomllib.TOMLDecodeError as no:
                if self._seen is None:
                    raise SystemExit(f"app.config.toml: {no}") from no
                print(f"app.config.toml: {no}. The app goes on with what it had.", file=sys.stderr)
                read = self._config
            self._config, self._seen, self._brand = read, stamp, None
        return self._config

    @property
    def name(self):
        return self.config["name"]

    @property
    def slug(self):
        """For the cookie and the offline copy: every app on one computer shares those, so each needs its own word."""
        return self.config["slug"]

    def brand(self):
        """The two themes made from the app's one colour."""
        _ = self.config
        if self._brand is None:
            self._brand = theme.pair(self._config["colour"], self.name)
        return self._brand

    # ---- routes

    def _route(self, method, path, open=False):
        pattern = re.compile(re.sub(r"\\{(\w+)\\}", r"(?P<\1>[^/]+)", re.escape(path)))

        def add(fn):
            self.routes.append((method, pattern, fn, open))
            return fn
        return add

    def get(self, path, **more):
        return self._route("GET", path, **more)

    def post(self, path, **more):
        return self._route("POST", path, **more)

    def put(self, path, **more):
        return self._route("PUT", path, **more)

    def delete(self, path, **more):
        return self._route("DELETE", path, **more)

    # ---- live: one stream for each open page

    def tell(self, kind, data=None):
        for line in list(self.lines):
            line.put((kind, data))

    def every(self, seconds, always=False):
        def add(fn):
            self.ticks.append((seconds, fn, always))
            return fn
        return add

    def _tick(self, seconds, fn, always):
        while True:
            time.sleep(seconds)
            if self.lines or always:
                try:
                    fn()
                except Exception:
                    traceback.print_exc()

    def _listen(self, still_in):
        line = queue.SimpleQueue()
        self.lines.add(line)
        try:
            yield "hello", {"version": self.version()}
            while True:
                try:
                    kind, data = line.get(timeout=15)
                except queue.Empty:
                    kind, data = "", None             # a sign of life; it also finds out that the page is gone
                if not still_in():
                    return
                yield kind, data
        finally:
            self.lines.discard(line)

    # ---- settings people change on the settings screen: [settings] in app.config.toml says what there is

    @property
    def settings(self):
        """The values of now. A name that ends in _key is a secret: it never goes to the page."""
        if self._chosen is None:
            self._chosen = Store(self.data / "settings.json", {})
        return {**self.config.get("settings", {}), **self._chosen.data}

    def told_settings(self):
        return {k: bool(v) if k.endswith("_key") else v for k, v in self.settings.items()}

    def change_settings(self, changes):
        known = self.config.get("settings", {})
        for name, value in changes.items():
            if name not in known or type(value) is not type(known[name]):
                raise Refused(400, f"{name} is not a setting of this kind")
        _ = self.settings
        with self._chosen.change() as chosen:
            chosen.update(changes)
        self.tell("settings", self.told_settings())
        return self.told_settings()

    # ---- files people send

    def keep_file(self, ask):
        name = re.sub(r"[^\w. ()-]+", "_", ask.query.get("name", "file")).strip(". ") or "file"
        id = secrets.token_hex(8)
        size = ask.save(self.data / "files" / f"{id}-{name}")
        return {"id": id, "name": name, "size": size, "type": kind_of(name).split(";")[0]}

    def keep(self, name, data):
        """A file the app made itself, text or bytes: kept like one that was sent, with an address of its own."""
        raw = data if isinstance(data, bytes) else data.encode("utf-8")
        id = secrets.token_hex(8)
        path = self.data / "files" / f"{id}-{name}"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(raw)
        return {"id": id, "name": name, "size": len(raw), "type": kind_of(name).split(";")[0]}

    def kept_file(self, id):
        found = next((self.data / "files").glob(f"{id}-*"), None) if re.fullmatch(r"[0-9a-f]{16}", id) else None
        if not found:
            raise Refused(404, "This file is gone.")
        return found

    # ---- the page

    def files(self):
        """Stylesheets and scripts in loading order, from forgeui.json: a new part is one word there and a refresh."""
        manifest = json.loads((self.root / "forgeui.json").read_text(encoding="utf-8"))
        folder = manifest["dest"].strip("/")
        copy = self.root / folder
        table = json.loads((copy / "files.json").read_text(encoding="utf-8"))
        parts, libraries = [], []

        def add(name):
            for need in table["parts"][name]["needs"]:
                add(need)
            if name not in parts and name != "core":
                parts.append(name)
        for name in [*manifest.get("parts", []), *(p for k in manifest.get("packs", []) for p in table["packs"][k]["parts"])]:
            add(name)
        for name in parts:
            for library in table["parts"][name].get("vendor", []):
                libraries += sorted(p.relative_to(self.root).as_posix() for p in (copy / "vendor" / library).glob("*.js"))
        there = lambda kind: [f"{folder}/parts/ui-{p}{kind}" for p in parts if (copy / "parts" / f"ui-{p}{kind}").is_file()]  # noqa: E731
        styles = [f"{folder}/ui-theme-base.css", f"{folder}/ui-components.css", *there(".css"), "base/web/shell.css", "web/app.css", f"{folder}/ui-theme.css"]
        scripts = [f"{folder}/ui-theme.js", f"{folder}/ui-components.js", *libraries, *there(".js"), "base/web/shell.js", "web/app.js"]
        return styles, scripts, f"{folder}/icons.svg"

    def stamped(self, rel):
        return f"/{rel}?v={digest((self.root / rel).read_bytes())}"

    def page(self):
        styles, scripts, _icons = self.files()
        config, brand = self.config, self.brand()
        dark, light = brand
        attrs = {"data-themes": ",".join([dark["slug"], light["slug"], *config.get("themes", [])]), "data-default": "auto",
                 "data-default-dark": dark["slug"], "data-default-light": light["slug"], "data-storage-key": self.slug + ".theme",
                 "data-own-themes": theme.own_attribute(brand)}
        settings = "".join(f' {k}="{html.escape(v, quote=True)}"' for k, v in attrs.items())
        # The theme comes first and blocks, so the page is never painted in the wrong colours.
        tags = [f'<script src="{self.stamped(scripts[0])}"{settings}></script>',
                *(f'<link rel="stylesheet" href="{self.stamped(s)}">' for s in styles),
                f'<link rel="stylesheet" href="/brand.css?v={digest(self.brand_css())}">',
                *(f'<script src="{self.stamped(s)}" defer></script>' for s in scripts[1:])]
        # Anyone may read the page, also in front of the lock: the name and the menu, nothing of the data.
        told = {"name": self.name, "slug": self.slug, "nav": config["nav"], "lock_minutes": config.get("lock_minutes", 15)}
        text = (BASE / "web" / "frame.html").read_text(encoding="utf-8")
        for word, value in (("@@TAGS@@", "\n".join(tags)), ("@@TITLE@@", html.escape(self.name)),
                            ("@@CONFIG@@", json.dumps(told, ensure_ascii=False).replace("<", "\\u003c")),
                            ("@@SCREENS@@", (self.root / "web" / "screens.html").read_text(encoding="utf-8"))):
            text = text.replace(word, value)
        return text.encode("utf-8")

    def brand_css(self):
        return theme.css(self.brand(), self.config["colour"]).encode("utf-8")

    def letter(self):
        return self.config.get("letter") or self.name[:1]

    def web_manifest(self):
        ground = self.brand()[0]["themeColor"]
        return json.dumps({
            "name": self.name, "short_name": self.name, "id": "/", "start_url": "/", "display": "standalone",
            "background_color": ground, "theme_color": ground,
            "icons": [{"src": "/icon.svg", "sizes": "any", "type": "image/svg+xml"}, {"src": "/icon-192.png", "sizes": "192x192", "type": "image/png"},
                      {"src": "/icon-512.png", "sizes": "512x512", "type": "image/png"},
                      {"src": "/icon-full.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}],
            "shortcuts": [{"name": n["label"], "url": "/#/" + n["id"]} for n in self.config["nav"][:4]],
        }, ensure_ascii=False).encode("utf-8")

    def worker(self):
        """The offline worker with today's list of files. Any change in them changes its text, and the open page then
        says that a new version is ready."""
        styles, scripts, icons = self.files()
        files = ["/", *map(self.stamped, [*styles, *scripts]), f"/brand.css?v={digest(self.brand_css())}", "/icon.svg", "/" + icons]
        cache = self.slug + "-" + digest(json.dumps(files).encode() + self.page())
        text = (BASE / "web" / "sw.js").read_text(encoding="utf-8")
        return text.replace("'@@CACHE@@'", json.dumps(cache)).replace("['@@FILES@@']", json.dumps(files)).encode("utf-8")

    def version(self):
        return digest(self.worker())

    # ---- start

    def serve(self, address, data=None, https=False):
        """The server, not running yet. Tests use it with port 0."""
        if data:
            self.data = Path(data)
        self.lock = PinLock(self.data / "lock.json")
        if address[0] not in ("127.0.0.1", "::1", "localhost") and not self.lock.is_set:
            raise SystemExit("choose a PIN first (Settings, or python app.py --set-pin): without one the app stays on this computer")
        server = Server(address, self, https)
        for tick in self.ticks:
            threading.Thread(target=self._tick, args=tick, daemon=True).start()
        return server

    def run(self, argv=None, ready=None):
        parser = argparse.ArgumentParser(description=self.name)
        parser.add_argument("--host", default="127.0.0.1", help="0.0.0.0 for your phone and the rest of the house (default: only this computer)")
        parser.add_argument("--port", type=int, default=self.config.get("port", 8000))
        parser.add_argument("--https", action="store_true", help="the app is behind HTTPS: send the cookie over HTTPS only")
        parser.add_argument("--data", type=Path, default=self.root / "data", help="where the app keeps its files")
        parser.add_argument("--set-pin", action="store_true", help="choose a new PIN and stop; everybody has to come in again")
        args = parser.parse_args(argv)
        self.data = args.data
        if args.set_pin:
            return ask_for_pin(PinLock(args.data / "lock.json"))
        if ready:
            ready()
        server = self.serve((args.host, args.port), args.data, args.https)
        print(f"{self.name}: http://{'localhost' if args.host in ('127.0.0.1', '0.0.0.0') else args.host}:{server.server_address[1]}")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        return 0


def digest(data):
    return hashlib.sha256(data).hexdigest()[:10]


def ask_for_pin(lock):
    pin = getpass.getpass("New PIN (4 to 32 digits): ")
    if pin != getpass.getpass("Once more: "):
        print("They differ; nothing changed.", file=sys.stderr)
        return 1
    try:
        lock.set_pin(pin)
    except ValueError as no:
        print(no, file=sys.stderr)
        return 1
    print("The PIN is set. It holds at once, also where the app is running.")
    return 0


class Server(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address, app, https):
        self.app, self.https = app, https
        if ":" in address[0]:
            self.address_family = socket.AF_INET6
        super().__init__(address, Handler)

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):      # a page that was closed is no fault
            super().handle_error(request, client_address)


class Ask:
    """One request, as a route sees it."""

    def __init__(self, handler, path):
        self._handler, self.path = handler, path
        self.query = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(handler.path).query))
        self.token = handler.token()
        self._body = None

    @property
    def body(self):
        if self._body is None:
            self._body = json.loads(b"".join(self._handler.pieces()) or b"{}")
            if not isinstance(self._body, dict):
                raise ValueError("send an object")
        return self._body

    def save(self, path):
        """The file that was sent, written as it arrives; gives back how many bytes."""
        path.parent.mkdir(parents=True, exist_ok=True)
        half = path.with_name(path.name + ".part")
        try:
            with open(half, "wb") as out:
                for piece in self._handler.pieces():
                    out.write(piece)
            half.replace(path)
        except BaseException:
            half.unlink(missing_ok=True)
            raise
        return path.stat().st_size


class Handler(BaseHTTPRequestHandler):
    server: Server
    protocol_version = "HTTP/1.1"

    unread = False

    def finish(self):
        """Closing with something unread cuts the line, often before the answer is seen: let the other side hang up first."""
        super().finish()
        if self.unread:
            try:
                self.connection.shutdown(socket.SHUT_WR)
                self.connection.settimeout(2)
                while self.connection.recv(1 << 16):
                    pass
            except OSError:
                pass

    def do_GET(self):
        self.answer("GET")

    def do_HEAD(self):
        self.answer("GET")

    def do_POST(self):
        self.answer("POST")

    def do_PUT(self):
        self.answer("PUT")

    def do_DELETE(self):
        self.answer("DELETE")

    def answer(self, method):
        self.read, self.begun = False, False
        app = self.server.app
        try:
            path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
            self.known_host()
            if method != "GET":
                self.from_here()
            found = next(((fn, m.groupdict(), open_) for verb, pattern, fn, open_ in app.routes
                          if verb == method and (m := pattern.fullmatch(path))), None)
            free = (method, path) in OPEN or (method == "GET" and path.startswith(("/web/", "/base/web/"))) or (found and found[2])
            if not free and not self.allowed():
                # The length too: the PIN may be another one since this page was loaded.
                return self.send(401, {"error": "locked", "pin": True, "length": app.lock.length})
            ask = Ask(self, path)
            if found:
                self.give(found[0](ask, **found[1]))
            else:
                self.own(method, path, ask)
        except Refused as no:
            self.fail(no.status, str(no), no.headers)
        except (ValueError, KeyError) as no:
            traceback.print_exc()
            self.fail(400, f"not understood: {no}")
        except ConnectionError:
            self.close_connection = True
        except Exception:                              # the details go to the log, not to the page
            traceback.print_exc()
            self.fail(500, "Something went wrong in the app; its window says what.")

    def fail(self, status, words, headers=None):
        if self.begun:
            self.close_connection = True               # the stream ends here, and the page sees that it is not whole
        else:
            self.send(status, {"error": words}, headers=headers)

    # ---- who may

    def token(self):
        # By hand: the standard library's reader stops at the first cookie it finds odd, and another app on
        # this computer may have set it.
        for piece in "; ".join(self.headers.get_all("Cookie") or []).split(";"):
            name, _is, value = piece.strip().partition("=")
            if name == self.cookie_name():
                return value
        return ""

    def cookie_name(self):
        return self.server.app.slug + "_session"       # cookies are shared by every port of one computer

    def cookie(self, value, seconds=None):
        age = "" if seconds is None else f"; Max-Age={seconds}"
        return {"Set-Cookie": f"{self.cookie_name()}={value}; Path=/; HttpOnly; SameSite=Strict{age}{'; Secure' if self.server.https else ''}"}

    def allowed(self):
        lock = self.server.app.lock
        return not lock.is_set or lock.valid(self.token())

    def known_host(self):
        """A page elsewhere can point a name of its own at this computer. Numbers, plain names and .local are this
        house's; any other name goes under `addresses` in app.config.toml."""
        name = re.sub(r":\d+$", "", (self.headers.get("Host") or "").lower())
        try:
            ipaddress.ip_address(name.strip("[]"))
        except ValueError:
            if "." in name and not name.endswith(".local") and name not in self.server.app.config.get("addresses", []):
                raise Refused(421, f'"{name}" is not known here: add it to addresses in app.config.toml') from None

    def from_here(self):
        """A change has to come from this app's own page."""
        origin = self.headers.get("Origin")
        if (origin and urllib.parse.urlsplit(origin).netloc.lower() != (self.headers.get("Host") or "").lower()) \
                or self.headers.get("Sec-Fetch-Site", "same-origin") not in ("same-origin", "none"):
            raise Refused(403, "this came from another site")
        if (self.headers.get("Content-Type") or "").split(";")[0].strip().lower() not in ("application/json", "application/octet-stream"):
            raise Refused(415, "send JSON, or a file as application/octet-stream")

    # ---- what every app has

    def own(self, method, path, ask):
        app, lock = self.server.app, self.server.app.lock
        what = method, path
        if what == ("GET", "/"):
            self.send(200, app.page(), "text/html; charset=utf-8")
        elif what == ("GET", "/sw.js"):
            self.send(200, app.worker(), "text/javascript; charset=utf-8", {"Cache-Control": "no-cache"})
        elif what == ("GET", "/manifest.webmanifest"):
            self.send(200, app.web_manifest(), "application/manifest+json")
        elif what == ("GET", "/brand.css"):
            self.send(200, app.brand_css(), "text/css; charset=utf-8", {"Cache-Control": "no-cache"})
        elif what == ("GET", "/icon.svg"):
            self.send(200, icon.svg(app.letter(), app.config["colour"]), "image/svg+xml", {"Cache-Control": "no-cache"})
        elif method == "GET" and path.startswith("/icon-"):
            size, full = {"/icon-192.png": (192, True), "/icon-512.png": (512, False), "/icon-full.png": (512, True)}[path]
            self.send(200, icon.png(app.letter(), app.config["colour"], size, full), "image/png", {"Cache-Control": "no-cache"})
        elif method == "GET" and path.startswith(("/web/", "/base/web/")):
            self.page_file(path)
        elif what == ("GET", "/api/session"):
            self.send(200, {"open": self.allowed(), "pin": lock.is_set, "length": lock.length})
        elif what == ("POST", "/api/unlock"):
            self.unlock(ask.body)
        elif what == ("POST", "/api/lock"):
            _ = ask.body
            lock.close(self.token())
            app.tell("")                               # an open live stream of this session ends now
            self.send(200, {"ok": True}, headers=self.cookie("", 0))
        elif what == ("PUT", "/api/pin"):
            self.new_pin(ask.body)
        elif what == ("GET", "/api/settings"):
            self.send(200, app.told_settings())
        elif what == ("PUT", "/api/settings"):
            self.send(200, app.change_settings(ask.body))
        elif what == ("POST", "/api/files"):
            self.send(200, app.keep_file(ask))
        elif method == "GET" and path.startswith("/api/files/"):
            self.file(app.kept_file(path.rsplit("/", 1)[1]), app.kept_file(path.rsplit("/", 1)[1]).name.split("-", 1)[1], inline=True)
        elif what == ("GET", "/api/live"):
            self.stream(app._listen(self.allowed), named=True)
        else:
            raise Refused(404, "nothing here")

    def unlock(self, body):
        answer = self.server.app.lock.unlock(str(body.get("pin") or ""), body.get("remember") is True)
        if answer.ok:
            self.send(200, {"ok": True}, headers=self.cookie(answer.token, answer.seconds if body.get("remember") is True else None))
        elif answer.retry_after:
            raise Refused(429, "too many tries", {"Retry-After": str(answer.retry_after)})
        else:
            self.send(401, {"error": "wrong PIN", "length": self.server.app.lock.length})

    def new_pin(self, body):
        lock = self.server.app.lock
        if lock.is_set:
            old = lock.unlock(str(body.get("old") or ""))
            if old.retry_after:
                raise Refused(429, f"too many tries; again in {old.retry_after} seconds")
            if not old.ok:
                raise Refused(403, "That is not the PIN of now.")
        try:
            lock.set_pin(str(body.get("pin") or ""))
        except ValueError as no:
            raise Refused(400, f"Not changed: {no}.") from no
        fresh = lock.unlock(str(body["pin"]))          # this device stays in; every other one is asked again
        self.send(200, {"ok": True, "length": lock.length}, headers=self.cookie(fresh.token))

    def page_file(self, path):
        root = self.server.app.root
        target = (root / path.lstrip("/")).resolve()
        if not target.is_relative_to(root / path.split("/")[1]) or "web" not in target.relative_to(root).parts[:2] or not target.is_file():
            raise Refused(404, "nothing here")
        # An address with ?v= names these very contents; any other is asked about each time.
        data = target.read_bytes()
        lasting = urllib.parse.urlsplit(self.path).query == "v=" + digest(data)
        self.send(200, data, kind_of(target.name), {"Cache-Control": "max-age=31536000, immutable" if lasting else "no-cache"})

    # ---- in and out

    def pieces(self):
        """The request's body, a piece at a time."""
        if self.headers.get("Transfer-Encoding"):
            raise Refused(411, "say how long it is")
        told = self.headers.get_all("Content-Length") or ["0"]
        if len(told) > 1 or not (told[0].isascii() and told[0].isdigit()):
            raise ValueError("one length, in digits")
        left = int(told[0])
        while left:
            piece = self.rfile.read(min(left, 1 << 18))
            if not piece:
                raise ConnectionError("the page went away")
            left -= len(piece)
            self.read = not left
            yield piece
        self.read = True

    def give(self, what):
        """What a route returned, as an answer."""
        if inspect.isgenerator(what):
            self.stream(what)
        elif isinstance(what, Path):
            self.file(what, what.name, inline=True)
        elif isinstance(what, Download):
            if isinstance(what.data, Path):
                self.file(what.data, what.name, what.inline, what.kind)
            else:
                self.send(200, what.data, what.kind or kind_of(what.name), {"Content-Disposition": named(what.name, what.inline)})
        else:
            self.send(200, {"ok": True} if what is None else what)

    def stream(self, pieces, named=False):
        """Server-sent events: `data: {...}`, one for each thing the route yields."""
        self.close_connection = True
        try:
            for piece in pieces:
                if not self.begun:                     # not before the first one: until then a route can still refuse
                    self.head(200, "text/event-stream", {"Connection": "close", "X-Accel-Buffering": "no"})
                    self.begun = True
                kind, data = piece if named else ("message", piece)
                text = f"event: {kind}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n" if kind else ":\n\n"
                self.wfile.write(text.encode("utf-8"))
        finally:
            pieces.close()                             # the page went away: the route's `finally` runs now

    def file(self, path, name, inline=False, kind=None):
        """A file from the disk, or the part of it a player asks for."""
        size, first, last, status, more = path.stat().st_size, 0, None, 200, {}
        asked = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range") or "")
        if asked and any(asked.groups()) and size:
            first = int(asked[1]) if asked[1] else max(0, size - int(asked[2]))
            last = min(size - 1, int(asked[2])) if asked[1] and asked[2] else size - 1
            if first > last:
                raise Refused(416, "beyond the end", {"Content-Range": f"bytes */{size}"})
            status, more = 206, {"Content-Range": f"bytes {first}-{last}/{size}"}
        kind = kind or kind_of(name)
        # Only what cannot run anything is shown in the browser; the rest is saved.
        inline = inline and kind.startswith(("image/", "audio/", "video/", "text/plain", "application/pdf")) and kind != "image/svg+xml"
        left = (size - 1 if last is None else last) - first + 1
        self.head(status, kind, {"Accept-Ranges": "bytes", "Content-Length": str(left), "Content-Disposition": named(name, inline),
                                 "Cache-Control": "private, no-cache", **more})
        self.begun = True
        if self.command == "HEAD":
            return
        with open(path, "rb") as source:
            source.seek(first)
            while left > 0 and (piece := source.read(min(left, 1 << 18))):
                self.wfile.write(piece)
                left -= len(piece)

    def send(self, status, data, kind="application/json", headers=None):
        raw = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.head(status, kind, {**(headers or {}), "Content-Length": str(len(raw))})
        self.begun = True
        if self.command != "HEAD":
            self.wfile.write(raw)

    def head(self, status, kind, headers):
        announced = self.headers.get("Transfer-Encoding") or (self.headers.get_all("Content-Length") or ["0"]) != ["0"]
        if announced and not self.read:
            self.unread = self.close_connection = True               # what was not read would be taken for the next request
        self.send_response(status)
        for name, value in {**HEADERS, "Cache-Control": "no-store", **headers, "Content-Type": kind,
                            **({"Connection": "close"} if self.close_connection else {})}.items():
            self.send_header(name, value)
        self.end_headers()

    def log_request(self, code="-", size="-"):
        if str(code) >= "400":                         # only what went wrong
            super().log_request(code, size)


def kind_of(name):
    ending = Path(name).suffix.lower()
    kind = {".js": "text/javascript", ".svg": "image/svg+xml", ".md": "text/plain", ".log": "text/plain", ".toml": "text/plain",
            ".webmanifest": "application/manifest+json"}.get(ending) or mimetypes.guess_type(name)[0] or "application/octet-stream"
    return kind + "; charset=utf-8" if kind.startswith("text/") else kind


def named(name, inline):
    return f"{'inline' if inline else 'attachment'}; filename*=UTF-8''{urllib.parse.quote(name)}"
