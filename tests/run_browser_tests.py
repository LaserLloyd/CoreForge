#!/usr/bin/env python3
"""Run tests/runtime.html in a headless Chromium browser and report the result.

    python tests/run_browser_tests.py [--browser PATH] [--timeout SECONDS]

Serves the repository over http://127.0.0.1 on a free port, opens the test page in
headless Chrome, Chromium, Edge or chrome-headless-shell (found on PATH or in the usual
install folders; UI_THEME_BROWSER or --browser overrides), and waits for the page title,
which the harness sets to "PASS n/n passed" or "FAIL ...". Exits 0 only on PASS.
Standard library only.

The page runs in real time and is read over the DevTools protocol on a pipe
(--remote-debugging-pipe). Earlier versions used --dump-dom with --virtual-time-budget;
recent full Chrome builds no longer act on those one-shot switches in headless mode and
simply keep running, so the runner hung until its timeout. On Windows the two ends are
handed over as inherited handles (--remote-debugging-io-pipes) and read on a thread,
because select() does not take a pipe there.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import queue
import re
import select
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
# Seconds the whole page may take, in real time. With 2,500 checks the suite needs about 240 on a desktop with a
# graphics card and about 480 on a hosted runner without one (the stage, film and reading checks wait in real time,
# and drawing is done by the processor there). A page that stops answering is caught after 15 s by its own rule.
DEFAULT_TIMEOUT = 900
WINDOWS = os.name == "nt"
CANDIDATES = [
    "google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome", "msedge",
    "chrome-headless-shell",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
]
# Read back from the page once its title says it is done (or when time runs out).
REPORT_JS = """JSON.stringify({
  title: document.title,
  summary: (document.getElementById('summary') || {}).textContent || '',
  failures: [...document.querySelectorAll('li.fail')].map((li) => li.textContent)
})"""


def find_browser(explicit: str | None) -> str:
    for name in [explicit, os.environ.get("UI_THEME_BROWSER")] + CANDIDATES:
        if not name:
            continue
        path = shutil.which(name) or (name if Path(name).is_file() else None)
        if path:
            return path
    raise SystemExit("no Chrome, Chromium or Edge found; pass --browser PATH")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    # Python asks the machine what kind of file an ending is; a Windows without an entry for .mjs
    # answers "unknown", and a browser takes no module from that.
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
                      ".svg": "image/svg+xml", ".wasm": "application/wasm", ".html": "text/html"}

    def log_message(self, *args):
        pass


class PipeBrowser:
    """A headless browser driven over --remote-debugging-pipe: the child reads protocol
    messages on fd 3 and writes replies on fd 4, each message ending in a NUL byte. On
    Windows the same two pipe ends reach it as inherited handles named on the command line."""

    def __init__(self, browser: str, profile: str):
        to_child_r, self._to_child = os.pipe()
        self._from_child, from_child_w = os.pipe()
        # A machine without a graphics card draws WebGL in software only when it is told to.
        command = [browser, "--headless=new", "--disable-gpu", "--enable-unsafe-swiftshader", "--no-first-run",
                   "--no-default-browser-check", "--disable-background-networking", "--disable-component-update",
                   "--disable-sync", "--remote-debugging-pipe", f"--user-data-dir={profile}", "about:blank"]
        self._chunks: queue.Queue[bytes] | None = None
        if WINDOWS:
            import msvcrt
            handles = [msvcrt.get_osfhandle(to_child_r), msvcrt.get_osfhandle(from_child_w)]
            for handle in handles:
                os.set_handle_inheritable(handle, True)
            command.insert(-1, f"--remote-debugging-io-pipes={handles[0]},{handles[1]}")
            start = subprocess.STARTUPINFO(lpAttributeList={"handle_list": handles})  # only these two are inherited
            self.proc = subprocess.Popen(command, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                         stderr=subprocess.DEVNULL, startupinfo=start)
            self._chunks = queue.Queue()
            threading.Thread(target=self._pump, daemon=True).start()
        else:
            def wire():  # runs in the child before exec; dup first so 3 and 4 cannot clobber each other
                read_end, write_end = os.dup(to_child_r), os.dup(from_child_w)
                os.dup2(read_end, 3)
                os.dup2(write_end, 4)

            self.proc = subprocess.Popen(
                command, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                close_fds=False,  # Python's own descriptors are close-on-exec; 3 and 4 must stay open
                preexec_fn=wire, start_new_session=True)
        os.close(to_child_r)
        os.close(from_child_w)
        self._buffer = b""
        self._next_id = 0

    def _pump(self) -> None:  # Windows: a blocking read on a thread stands in for select()
        try:
            while chunk := os.read(self._from_child, 1 << 16):
                self._chunks.put(chunk)
        except OSError:
            pass
        self._chunks.put(b"")

    def _read(self, wait: float) -> bytes | None:
        """The next bytes from the browser, None when none came in `wait` seconds, b"" when it closed the pipe."""
        if self._chunks is not None:
            try:
                return self._chunks.get(timeout=wait)
            except queue.Empty:
                return None
        ready, _, _ = select.select([self._from_child], [], [], wait)
        return os.read(self._from_child, 1 << 16) if ready else None

    def call(self, method: str, params: dict | None = None, session: str | None = None,
             deadline: float | None = None) -> dict:
        self._next_id += 1
        msg = {"id": self._next_id, "method": method, "params": params or {}}
        if session:
            msg["sessionId"] = session
        os.write(self._to_child, json.dumps(msg).encode() + b"\0")
        deadline = deadline or time.monotonic() + 30
        while True:
            while b"\0" in self._buffer:
                raw, self._buffer = self._buffer.split(b"\0", 1)
                reply = json.loads(raw)
                if reply.get("id") == self._next_id:
                    if "error" in reply:
                        raise RuntimeError(f"{method}: {reply['error']}")
                    return reply.get("result", {})
            left = deadline - time.monotonic()
            if left <= 0:
                raise TimeoutError(method)
            chunk = self._read(min(left, 1.0))
            if chunk == b"":
                raise RuntimeError("the browser closed its protocol pipe")
            if chunk:
                self._buffer += chunk

    def close(self) -> str:
        if WINDOWS:  # the whole tree first, so the reading thread sees the pipe end
            subprocess.run(["taskkill", "/PID", str(self.proc.pid), "/T", "/F"], capture_output=True)
            self.proc.kill()  # taskkill can miss the first process while its children are going
            try:
                self.proc.wait(timeout=30)
            except subprocess.TimeoutExpired:
                pass
        for fd in (self._to_child, self._from_child):
            try:
                os.close(fd)
            except OSError:
                pass
        if WINDOWS:
            return ""
        try:
            os.killpg(self.proc.pid, signal.SIGTERM)
        except (ProcessLookupError, PermissionError):
            pass
        try:
            _out, err = self.proc.communicate(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(self.proc.pid, signal.SIGKILL)
            _out, err = self.proc.communicate()
        return (err or b"").decode("utf-8", "replace")


def run_pipe(browser: str, url: str, timeout: float) -> tuple[dict | None, str]:
    with tempfile.TemporaryDirectory(prefix="tf-browser-", ignore_cleanup_errors=True) as profile:
        page = PipeBrowser(browser, profile)
        report, stderr = None, ""
        try:
            target = page.call("Target.createTarget", {"url": url})["targetId"]
            session = page.call("Target.attachToTarget", {"targetId": target, "flatten": True})["sessionId"]
            deadline = time.monotonic() + timeout
            while True:
                try:
                    result = page.call("Runtime.evaluate", {"expression": REPORT_JS, "returnByValue": True},
                                       session, deadline=time.monotonic() + 15)
                    report = json.loads(result["result"]["value"])
                except RuntimeError as exc:  # no document yet (the page is still navigating)
                    if "context" not in str(exc) or time.monotonic() > deadline:
                        raise
                else:
                    if report["title"].startswith(("PASS", "FAIL", "ERROR")):
                        break
                if time.monotonic() > deadline:
                    break
                time.sleep(0.25)
        except (RuntimeError, TimeoutError, OSError, KeyError, ValueError) as exc:
            stderr = f"protocol error: {exc}\n"
        finally:
            stderr += page.close()
    return report, stderr


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--browser", help="path to a Chromium-based browser")
    parser.add_argument("--page", default="tests/runtime.html", help="page to run, relative to the repo root")
    parser.add_argument("--timeout", type=float, default=DEFAULT_TIMEOUT, help="seconds the page may take")
    parser.add_argument("--part", metavar="K/N", help="run one share of the page's checks, such as 2/3; "
                        "machines that run the shares side by side use it (the first share is the page's own checks)")
    args = parser.parse_args(argv)
    browser = find_browser(args.browser)

    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_address[1]}/{args.page}"
    if args.part:
        if not re.fullmatch(r"[1-9]\d*/[1-9]\d*", args.part) or int(args.part.split("/")[0]) > int(args.part.split("/")[1]):
            parser.error(f"--part {args.part}: write it as K/N with K from 1 to N")
        url += f"?part={args.part}"
    try:
        report, stderr = run_pipe(browser, url, args.timeout)
    finally:
        server.shutdown()
    if not report:
        print(f"{args.page}: (no result)")
        print(stderr[-2000:], file=sys.stderr)
        return 1
    print(f"{args.page}: {report['title'] or '(no title)'}")
    for item in report["failures"]:
        print("  FAIL", item)
    if not report["title"].startswith("PASS"):
        print("  ", report["summary"])
        if os.environ.get("GITHUB_ACTIONS"):
            # A hosted run's log needs a sign-in to read; its annotations do not. Say there what failed.
            note = lambda text: print("::error title=browser suite::" + " ".join(str(text).split())[:900])
            for item in report["failures"][:8]:
                note(item)
            note(f"{report['title']} | {report['summary']}")
        if report["summary"].startswith("running"):
            why = ("held the page up for more than 15 s without a pause" if "Runtime.evaluate" in stderr
                   else f"never ran within {args.timeout:.0f} s")
            print(f"   (the run stopped before it finished: the check after that one {why})")
            print(stderr[-2000:], file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
