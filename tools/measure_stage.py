#!/usr/bin/env python3
"""What a resting character costs: the share of one processor core, in five situations.

    python tools/measure_stage.py [--browser PATH] [--seconds 10] [--fps 8] [--bundle ui-theme] [--rounds 1]

For each situation it opens a page in a headless Chrome (390 by 844, as a phone) three times and reads how much
processor time the whole browser used: with no character, with `fps`, and with a manual clock stepped by a timer of
the page at the same rate, which is what the option has to match. The first is taken off the other two. --bundle
measures another copy of ui-theme/, such as an older release. Numbers differ between machines and by a tenth or two
of a percent between runs: compare the columns, not two computers. Standard library only; not on Windows.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
from run_browser_tests import PipeBrowser, QuietHandler, find_browser  # noqa: E402

CASES = [("idle", 148, ""), ("idle, 40 px", 40, ""), ("behind a dialog", 148, "modal"),
         ("out of sight", 148, "away"), ("hidden tab", 148, "hidden")]
PAGE = """<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="ui-theme.css"><link rel="stylesheet" href="parts/ui-stage.css">
<body style="margin:0;min-height:300vh"><div id="host"></div><dialog id="over"><p>A question</p></dialog>
<script src="ui-theme.js"></script><script src="ui-components.js"></script><script src="parts/ui-stage.js"></script><script src="parts/ui-rigs.js"></script>"""
START = """(async () => {
  const [size, how, mode, fps] = %s, UI = UIComponents, host = document.getElementById('host');
  host.style.width = size + 'px'; if (how === 'away') host.style.marginTop = '200vh';
  if (mode !== 'none') {
    const bot = UI.stage(host, Object.assign({ avatar: UI.stage.rigs.person, personality: { sleep: false }, seed: 5 }, mode === 'fps' ? { fps } : { clock: 'manual' }));
    bot.el.style.setProperty('--ui-stage-size', size + 'px'); await bot.ready;
    // What an app writes that does it by hand: a timer that stops when nobody can see the character.
    if (mode === 'manual') { let last = performance.now(); setInterval(() => { const now = performance.now(), by = now - last; last = now; if (how && how !== 'hidden' || document.hidden) return; bot.step(Math.min(by, 500)); }, 1000 / fps); }
  }
  if (how === 'modal') document.getElementById('over').showModal();
  return document.visibilityState;
})()"""


class Handler(QuietHandler):
    def do_GET(self):  # noqa: N802
        if self.path != "/":
            return super().do_GET()
        body = PAGE.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def used(browser: PipeBrowser) -> float:
    return sum(p["cpuTime"] for p in browser.call("SystemInfo.getProcessInfo")["processInfo"])


def one(path: str, address: str, case: tuple, mode: str, fps: float, seconds: float) -> float:
    _name, size, how = case
    with tempfile.TemporaryDirectory(prefix="stage-cost-", ignore_cleanup_errors=True) as profile:
        browser = PipeBrowser(path, profile)
        try:
            target = browser.call("Target.createTarget", {"url": "about:blank"})["targetId"]
            session = browser.call("Target.attachToTarget", {"targetId": target, "flatten": True})["sessionId"]
            browser.call("Emulation.setDeviceMetricsOverride", {"width": 390, "height": 844, "deviceScaleFactor": 2, "mobile": True}, session)
            browser.call("Page.enable", {}, session)
            browser.call("Page.navigate", {"url": address}, session)
            time.sleep(1.5)
            got = browser.call("Runtime.evaluate", {"expression": START % [size, how, mode, fps], "awaitPromise": True, "returnByValue": True}, session)
            if "exceptionDetails" in got:
                raise SystemExit(str(got["exceptionDetails"])[:600])
            if how == "hidden":
                window = browser.call("Browser.getWindowForTarget", {"targetId": target})["windowId"]
                browser.call("Browser.setWindowBounds", {"windowId": window, "bounds": {"windowState": "minimized"}})
                time.sleep(0.5)
                seen = browser.call("Runtime.evaluate", {"expression": "document.visibilityState", "returnByValue": True}, session)["result"]["value"]
                if seen != "hidden":
                    raise SystemExit("this browser does not hide the page of a minimised window")
            time.sleep(2.5)                                                 # what starting cost is over
            began, before = time.monotonic(), used(browser)
            time.sleep(seconds)
            return (used(browser) - before) / (time.monotonic() - began) * 100
        finally:
            browser.close()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--browser")
    parser.add_argument("--seconds", type=float, default=10)
    parser.add_argument("--fps", type=float, default=8)
    parser.add_argument("--rounds", type=int, default=1, help="measure so often and show the middle value")
    parser.add_argument("--bundle", type=Path, default=ROOT / "ui-theme")
    args = parser.parse_args()
    path = find_browser(args.browser)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(args.bundle)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address = f"http://127.0.0.1:{server.server_address[1]}/"
    print(f"{(args.bundle / 'VERSION').read_text(encoding='utf-8').split()[1]}, share of one core in percent, {args.fps:g} drawings a second", flush=True)
    print(f"{'':18}{'page alone':>12}{'fps':>8}{'by hand':>10}")
    for case in CASES:
        runs = {m: sorted(one(path, address, case, m, args.fps, args.seconds) for _ in range(args.rounds))[args.rounds // 2] for m in ("none", "fps", "manual")}
        print(f"{case[0]:18}{runs['none']:12.2f}{runs['fps'] - runs['none']:8.2f}{runs['manual'] - runs['none']:10.2f}", flush=True)
    server.shutdown()
    return 0


if __name__ == "__main__":
    sys.exit(main())
