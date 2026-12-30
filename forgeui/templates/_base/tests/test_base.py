"""The frame: lock, page, files, settings, live line. python -m unittest discover -s tests"""

import http.client
import json
import re
import sys
import tempfile
import threading
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import app as own  # noqa: E402
from base import icon, pinlock  # noqa: E402

pinlock.SCRYPT = {"n": 2 ** 10, "r": 8, "p": 1}     # quick here; the real one is slow on purpose


class Case(unittest.TestCase):
    """The app on a free port with an empty data folder."""
    pin = None

    def setUp(self):
        folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(folder.cleanup)
        self.data = Path(folder.name)
        if self.pin:
            pinlock.PinLock(self.data / "lock.json").set_pin(self.pin)
        own.app._chosen = None
        self.server = own.app.serve(("127.0.0.1", 0), self.data)
        self.server.RequestHandlerClass.log_message = lambda *a: None
        if hasattr(own, "load"):
            own.load()
        threading.Thread(target=self.server.serve_forever, args=(0.02,), daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)

    def ask(self, method, path, body=None, **headers):
        line = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1], timeout=20)
        self.addCleanup(line.close)
        if method != "GET":
            headers.setdefault("Content_Type", "application/json")
        raw = body if body is None or isinstance(body, bytes) else json.dumps(body)
        line.request(method, path, raw, {k.replace("_", "-"): v for k, v in headers.items()})
        answer = line.getresponse()
        return answer, answer.read()

    def json(self, method, path, body=None, **headers):
        answer, raw = self.ask(method, path, body, **headers)
        self.assertEqual(answer.status, 200, raw)
        return json.loads(raw)

    def pieces(self, path, body):
        _answer, raw = self.ask("POST", path, body)
        return [json.loads(line[6:]) for line in raw.decode().splitlines() if line.startswith("data: ")]


class Locked(Case):
    pin = "4821"

    def test_nothing_without_the_pin(self):
        for method, path in (("GET", "/api/settings"), ("GET", "/api/live"), ("PUT", "/api/pin"), ("POST", "/api/files"), ("GET", "/api/files/0123456789abcdef"), ("GET", "/anything")):
            self.assertEqual(self.ask(method, path)[0].status, 401, path)
        for method, pattern, _fn, free in own.app.routes:
            if not free:
                self.assertEqual(self.ask(method, re.sub(r"\(\?P<\w+>\[\^/\]\+\)", "x", pattern.pattern).replace("\\", ""))[0].status, 401, pattern)
        self.assertEqual(self.ask("GET", "/")[0].status, 200, "the page itself holds nothing")

    def test_in_and_out(self):
        self.assertEqual(self.ask("POST", "/api/unlock", {"pin": "1111"})[0].status, 401)
        cookie = self.ask("POST", "/api/unlock", {"pin": self.pin})[0].getheader("Set-Cookie")
        for word in ("HttpOnly", "SameSite=Strict", "Path=/"):
            self.assertIn(word, cookie)
        cookie = cookie.split(";")[0]
        self.assertEqual(self.ask("GET", "/api/settings", Cookie=cookie)[0].status, 200)
        self.assertEqual(self.ask("PUT", "/api/pin", {"old": "0000", "pin": "5555"}, Cookie=cookie)[0].status, 403)
        fresh = self.ask("PUT", "/api/pin", {"old": self.pin, "pin": "5555"}, Cookie=cookie)[0].getheader("Set-Cookie").split(";")[0]
        self.assertEqual(self.ask("GET", "/api/settings", Cookie=cookie)[0].status, 401, "a new PIN ends every other session")
        self.ask("POST", "/api/lock", {}, Cookie=fresh)
        self.assertEqual(self.ask("GET", "/api/settings", Cookie=fresh)[0].status, 401, "the server forgot it, not only the page")


class Frame(Case):
    def test_the_page_loads_what_it_names(self):
        for path in ("/", "/sw.js", "/manifest.webmanifest"):
            text = self.ask("GET", path)[1].decode()
            self.assertNotIn("@@", text)
            for address in set(re.findall(r'"(/[^"#\s]*\.[^"#\s]*)"', text)):
                self.assertEqual(self.ask("GET", address)[0].status, 200, address)

    def test_every_screen_of_the_menu_is_there(self):
        page = (ROOT / "web" / "screens.html").read_text(encoding="utf-8")
        for entry in own.app.config["nav"]:
            self.assertIn(f'data-screen="{entry["id"]}"', page)

    def test_every_icon_is_there(self):
        there = re.findall(r'<symbol[^>]*id="([^"]+)"', (ROOT / "web" / "ui-theme" / "icons.svg").read_text(encoding="utf-8"))
        named = re.findall(r'^icon = "(.*?)"', (ROOT / "app.config.toml").read_text(encoding="utf-8"), re.M)
        named += re.findall(r'data-icon="(.*?)"', (ROOT / "web" / "screens.html").read_text(encoding="utf-8"))
        self.assertEqual([n for n in named if n not in there], [], "not an icon; there are " + " ".join(sorted(there)))

    def test_only_from_its_own_page(self):
        self.assertEqual(self.ask("PUT", "/api/settings", {}, Origin="http://elsewhere.test")[0].status, 403)
        self.assertEqual(self.ask("PUT", "/api/settings", {}, Content_Type="text/plain")[0].status, 415)
        self.assertEqual(self.ask("GET", "/", Host="elsewhere.test")[0].status, 421)
        self.assertEqual(self.ask("GET", "/", Host="192.168.1.20:8000")[0].status, 200)

    def test_files(self):
        kept = self.json("POST", "/api/files?name=..%2Fa%20b.txt", b"0123456789", Content_Type="application/octet-stream")
        self.assertEqual((kept["size"], kept["type"]), (10, "text/plain"))
        self.assertEqual(self.ask("GET", "/api/files/" + kept["id"])[1], b"0123456789")
        part = self.ask("GET", "/api/files/" + kept["id"], Range="bytes=2-4")
        self.assertEqual((part[0].status, part[1]), (206, b"234"))
        page = self.json("POST", "/api/files?name=x.html", b"<script>", Content_Type="application/octet-stream")
        self.assertIn("attachment", self.ask("GET", "/api/files/" + page["id"])[0].getheader("Content-Disposition"), "a page is saved, never run")
        for path in ("/web/../app.py", "/web/%2e%2e/app.py", "/base/web/../server.py", "/app.config.toml", "/base/server.py"):
            self.assertEqual(self.ask("GET", path)[0].status, 404, path)

    def test_settings_are_kept_and_secrets_stay(self):
        for name, value in own.app.config.get("settings", {}).items():
            other = not value if isinstance(value, bool) else value + 1 if isinstance(value, (int, float)) else "other"
            told = self.json("PUT", "/api/settings", {name: other})
            self.assertEqual(told[name], True if name.endswith("_key") else other)
            self.assertEqual(own.app.settings[name], other)
        self.assertEqual(self.ask("PUT", "/api/settings", {"no such": 1})[0].status, 400)

    def test_the_live_line(self):
        line = http.client.HTTPConnection("127.0.0.1", self.server.server_address[1], timeout=20)
        self.addCleanup(line.close)
        line.request("GET", "/api/live")
        answer = line.getresponse()
        self.assertEqual(answer.readline(), b"event: hello\n")
        own.app.tell("news", {"n": 1})
        text = b""
        while b"event: news" not in text:
            text = answer.readline()
        self.assertEqual(json.loads(answer.readline()[6:]), {"n": 1})

    def test_the_icon(self):
        for letter in [*icon.LETTERS, "家"]:
            self.assertTrue(icon.png(letter, "#0a7", 32, False).startswith(b"\x89PNG"), letter)


if __name__ == "__main__":
    unittest.main()
