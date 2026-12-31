"""forgeui/painter.py: the requests it sends, against answers as the services gave or document them, and a workflow server in small.
Nothing here leaves this computer."""

import base64
import http.server
import json
import sys
import tempfile
import threading
import unittest
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from forgeui import avatar, painter  # noqa: E402

PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")
URL = "data:image/png;base64," + base64.b64encode(PNG).decode()


class Flows(http.server.BaseHTTPRequestHandler):
    """A workflow server of the ComfyUI kind, as far as this needs one: upload, prompt, history (empty at first), view."""

    def log_message(self, *args):
        pass

    def reply(self, status, body, kind="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.end_headers()
        self.wfile.write(body if isinstance(body, bytes) else json.dumps(body).encode())

    def do_POST(self):
        raw = self.rfile.read(int(self.headers["Content-Length"]))
        if self.path == "/upload/image":
            name = raw.split(b'filename="')[1].split(b'"')[0].decode()
            self.server.files.append((name, PNG in raw))
            return self.reply(200, {"name": name, "subfolder": "", "type": "input"})
        self.server.graph = json.loads(raw)["prompt"]
        if self.server.refuse:
            return self.reply(400, {"error": {"type": "prompt_outputs_failed_validation", "message": "Prompt outputs failed validation"}, "node_errors": {}})
        return self.reply(200, {"prompt_id": "abc", "number": 1, "node_errors": {}})

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path)
        if path.path == "/view":
            self.server.viewed = dict(urllib.parse.parse_qsl(path.query))
            return self.reply(200, PNG, "image/png")
        self.server.looks += 1
        return self.reply(200, {} if self.server.looks < 3 else {"abc": self.server.done})


class Refusals(unittest.TestCase):
    def test_every_answer_means_the_same_here_and_in_the_browser(self):
        for case in json.loads((ROOT / "tests/painter-cases.json").read_text(encoding="utf-8")):
            with self.subTest(case["what"]):
                got = painter.explain(case["status"], case["body"])
                self.assertEqual(got.kind, case["kind"])
                self.assertIn(case["text"], str(got))

    def test_a_service_of_ones_own_adds_its_codes(self):
        self.assertEqual(painter.explain(418, {"code": "teapot"}, {"teapot": "busy"}).kind, "busy")


class Painter(unittest.TestCase):
    def setUp(self):
        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Flows)
        self.server.files, self.server.looks, self.server.refuse = [], 0, False
        self.server.done = {"outputs": {"30": {"images": [{"filename": "a.png", "subfolder": "", "type": "output"}]}}, "status": {"status_str": "success", "completed": True, "messages": []}}
        threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": .01}, daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.base = f"http://127.0.0.1:{self.server.server_address[1]}"
        self.flow = json.loads((ROOT / "docs/workflows/edit-masked.json").read_text(encoding="utf-8"))

    def test_a_workflow_from_upload_to_picture(self):
        got = painter.flow(self.flow, {"prompt": 'say "ah"', "image": URL, "mask": URL, "strength": .8, "seed": 7}, self.base, wait=.01)
        self.assertEqual((got, self.server.looks, [there for _, there in self.server.files]), (URL, 3, [True, True]))
        graph = self.server.graph
        self.assertEqual((graph["5"]["inputs"]["text"], graph["20"]["inputs"]["denoise"], graph["20"]["inputs"]["seed"]), ('say "ah"', .8, 7))
        self.assertEqual([graph[n]["inputs"]["image"] for n in ("10", "11")], [name for name, _ in self.server.files])
        self.assertNotIn("{{", json.dumps(graph))
        self.assertEqual(self.server.viewed["filename"], "a.png")

    def test_a_workflow_that_fails_says_why(self):
        self.server.done = {"outputs": {}, "status": {"status_str": "error", "completed": False, "messages": [["execution_error", {"exception_message": "out of memory"}]]}}
        with self.assertRaisesRegex(painter.ServiceError, "out of memory"):
            painter.flow(self.flow, {"prompt": "x", "image": URL, "mask": URL}, self.base, wait=.01)
        self.server.refuse = True
        with self.assertRaisesRegex(painter.ServiceError, "failed validation") as got:
            painter.flow(self.flow, {"prompt": "x", "image": URL, "mask": URL}, self.base, wait=.01)
        self.assertEqual(got.exception.kind, "input")

    def test_the_page_draws_with_a_workflow(self):
        with tempfile.TemporaryDirectory() as folder:
            server = avatar.Server(None, Path(folder) / "robin.json", "", self.base, create_flow=json.loads((ROOT / "docs/workflows/create.json").read_text(encoding="utf-8")), edit_flow=self.flow)
            self.addCleanup(server.server_close)
            self.assertEqual((server.settings["can"], server.settings["says"], server.settings["name"]), ({"create": True, "edit": True, "mask": True, "seed": True}, "caption", "robin"))
            self.assertEqual(server.draw({"prompt": "x", "aspect": "3:2", "seed": 5}, False), URL)
            self.assertEqual({k: self.server.graph["10"]["inputs"][k] for k in ("width", "height")}, {"width": 1248, "height": 832})

    def test_answers_are_kept_and_played_again(self):
        with tempfile.TemporaryDirectory() as folder:
            keep = Path(folder) / "kept"
            server = avatar.Server(None, Path(folder) / "robin.json", "", self.base, edit_flow=self.flow, keep=keep)
            self.addCleanup(server.server_close)
            server.draw({"name": "open", "prompt": "x", "image": URL}, True)
            self.assertEqual([f.name for f in sorted(keep.iterdir())], ["01-open.png", "answers.jsonl"])
            self.assertEqual(json.loads((keep / "answers.jsonl").read_text(encoding="utf-8"))["prompt"], "x")
            again = avatar.Server(None, Path(folder) / "robin.json", replay=keep)
            self.addCleanup(again.server_close)
            self.assertEqual((again.settings["can"]["edit"], again.draw({"name": "open", "prompt": "other"}, True)), (True, URL))
            with self.assertRaisesRegex(painter.ServiceError, "no picture named shut"):
                again.draw({"name": "shut", "prompt": "x"}, True)

    def test_each_service_gets_its_own_fields(self):
        ours, theirs = painter.fields("MiniMax-H3-Image", "p", "3:2", "1K"), painter.fields("gpt-image-2.6-sunburst", "p", "1:1", "1K")
        self.assertEqual((ours["aspect_ratio"], ours["area"], ours["response_format"], "size" in ours), ("3:2", "1K", "b64_json", False))
        self.assertEqual((theirs["size"], "response_format" in theirs, "area" in theirs), ("1024x1024", False, False))


if __name__ == "__main__":
    unittest.main()
