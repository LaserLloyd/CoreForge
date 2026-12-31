#!/usr/bin/env python3
"""How many pictures become a character by themselves: the real maker and finder, in a headless Chrome, on a folder of pictures.

    python tools/measure_finder.py FOLDER [--out result.json] [--sheet sheet.jpg] [--only name,name] [--part 1/4] [--browser PATH]
    python tools/measure_finder.py FOLDER --join part1.json part2.json ... [--out result.json]

FOLDER holds the pictures and manifest.json: a list of { "file", "tags": [], "faces": [{ "eyes": [[x, y]], "mouth": [[x, y], [x, y]],
"chin": [x, y] }] } with points in dots of the picture, the main face first, `mouth` its two corners, one eye where only one can be seen.
"tap": where a person would tap a curved mouth, when that is not half way between its corners;
"maybe": a second eye that can just be seen, right with it and without; "any": true when one face is as good as the other. A picture without "faces" has none, and must not become a character.

Each picture is brought twice, once left alone and once with the true points as taps. Right: every eye within 0.18 and the middle of
the mouth within 0.22 of the size of the face (between the eyes, or 0.9 of eyes to mouth, whichever is more), as many eyes as there
are, a mouth half to 1.8 times as wide as the true one. "wrong" is a character with something in the wrong place: worse than "asks".
The pictures stay outside this repository. Standard library only; not on Windows.
"""

from __future__ import annotations

import argparse
import base64
import collections
import functools
import http.server
import json
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "tests")]
from run_browser_tests import PipeBrowser, QuietHandler, find_browser  # noqa: E402

PAGE = """<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="/ui-theme/ui-theme.css"><link rel="stylesheet" href="/ui-theme/parts/ui-stage.css"><link rel="stylesheet" href="/ui-theme/parts/ui-maker.css">
<div id="host" style="width:900px"></div><script src="/ui-theme/ui-theme.js"></script><script src="/ui-theme/ui-components.js"></script><script src="/ui-theme/parts/ui-stage.js"></script><script src="/ui-theme/parts/ui-maker.js"></script><script src="/ui-theme/parts/ui-finder.js"></script>
<script>
const UI = UIComponents, V = '/vendor/', finder = UI.finder({ from: V + 'face-finder/', pets: V + 'pet-finder/', any: V + 'any-face/' }), tool = UI.maker(document.getElementById('host'), { finder });
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], phase = () => tool.el.dataset.uiPhase;
/* The answer in dots of the picture as it came. */
const answer = () => { if (phase() !== 'ready' || !tool.face) return null; const [x, y, k] = tool.from, at = (p) => [x + p[0] * k, y + p[1] * k], f = tool.face, m = f.mouth; return { eyes: f.eyes.map((e) => at(e.iris || mid(e.from, e.to))), mouth: m && [at(m.from), at(m.to)], chin: m && at(m.chin) }; };
function judge(got, t) {
  const eyes = t.eyes, m = t.mouth && mid(...t.mouth), top = eyes.length > 1 ? mid(eyes[0], eyes[1]) : eyes[0], unit = Math.max(eyes.length > 1 ? dist(eyes[0], eyes[1]) : 0, m && top ? dist(top, m) * .9 : 0), off = {}, why = [];
  off.eyes = eyes.map((e) => Math.min(9, ...got.eyes.map((g) => dist(g, e) / unit))); const more = t.maybe && got.eyes.length === eyes.length + 1 && got.eyes.some((g) => dist(g, t.maybe) < unit * .25); if (got.eyes.length !== eyes.length && !more) why.push(got.eyes.length + ' eyes'); if (off.eyes.some((v) => v > .18)) why.push('eyes off');
  if (m) { if (!got.mouth) why.push('no mouth'); else { off.mouth = dist(mid(...got.mouth), m) / unit; off.wide = dist(...got.mouth) / dist(...t.mouth); off.chin = t.chin ? dist(got.chin, t.chin) / unit : 0; if (off.mouth > .22) why.push('mouth off'); else if (off.wide < .5 || off.wide > 1.8) why.push('mouth width'); } }
  return { right: !why.length, why, off, unit };
}
const settle = async () => { for (let n = 0; n < 40 && !tool.made; n++) await new Promise((ok) => setTimeout(ok, 25)); };
async function one(item, S) {
  const began = performance.now(); await tool.picture('/set/' + encodeURIComponent(item.file)); const ms = Math.round(performance.now() - began), got = answer(), faces = item.faces || [], out = { file: item.file, tags: item.tags, ms, got };
  const all = got ? faces.slice(0, item.any ? 99 : 1).map((t) => judge(got, t)) : [], best = all.find((j) => j.right) || all[0]; out.zero = !faces.length ? (got ? 'wrong' : 'right') : !got ? 'asks' : best.right ? 'right' : 'wrong'; if (best) Object.assign(out, { why: best.why, off: best.off });
  if (got) await settle(); const pic = S && await draw(item, got, S);
  if (faces.length) {
    const t = faces[0]; await tool.picture('/set/' + encodeURIComponent(item.file)); const [x, y, k] = tool.from, to = (p) => [(p[0] - x) / k, (p[1] - y) / k];
    if (phase() === 'ready' && all[0] && !all[0].right && dist(mid(...(got.mouth || [got.eyes[0], got.eyes[0]])), t.eyes[0]) > 8 * (all[0].unit || 1)) out.lost = true;
    await tool.mark({ eyes: t.eyes.map(to), mouth: t.mouth ? to(t.tap || mid(...t.mouth)) : null }); const three = answer(), j = three && judge(three, t); out.three = j && j.right ? 'right' : 'wrong'; if (j && !j.right) out.why3 = j.why;
  }
  return { out, pic };
}
/* The picture with its points, and the character in the middle of a word. */
async function draw(item, got, S) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), i = new Image(); c.width = S * 2; c.height = S; i.src = '/set/' + encodeURIComponent(item.file); await i.decode(); g.fillStyle = '#888'; g.fillRect(0, 0, S * 2, S);
  const k = S / Math.max(i.width, i.height), dot = (p, col, r = 3) => { g.fillStyle = col; g.beginPath(); g.arc(p[0] * k, p[1] * k, r, 0, 7); g.fill(); }; g.drawImage(i, 0, 0, i.width * k, i.height * k);
  (item.faces || []).slice(0, 1).forEach((t) => { [...t.eyes, ...(t.mouth || [])].forEach((p) => dot(p, '#0f0', 4)); if (t.chin) dot(t.chin, '#0f0', 4); }); if (got) { got.eyes.forEach((p) => dot(p, '#f0f')); (got.mouth || []).forEach((p) => dot(p, '#f22')); if (got.chin) dot(got.chin, '#fa0'); }
  if (got && tool.made) { const rig = tool.made.rig, p = new Image(); p.src = rig.images.picture; await p.decode(); const doll = UI.stage.sums.puppet(rig, { picture: p }), one = document.createElement('canvas'); one.width = one.height = S; doll.draw(one.getContext('2d'), S, { ch: { voice: .8, lids: .35 }, art: {}, hide: {}, order: {}, mask: {}, mouth: 'open' }, 0, true); g.drawImage(one, S, 0); }
  return c.toDataURL('image/jpeg', .85);
}
async function sheet(list, S, cols) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), H = S + 18; c.width = cols * S * 2; c.height = Math.ceil(list.length / cols) * H; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.font = '13px sans-serif';
  for (let n = 0; n < list.length; n++) { const [name, zero, src] = list[n], x = n % cols * S * 2, y = Math.floor(n / cols) * H, i = new Image(); i.src = src; await i.decode(); g.drawImage(i, x, y + 18); g.fillStyle = { right: '#070', asks: '#a60', wrong: '#c00' }[zero]; g.fillText(zero + '  ' + name, x + 3, y + 13); }
  return c.toDataURL('image/jpeg', .85);
}
</script>"""


class Handler(QuietHandler):
    folder = ""

    def translate_path(self, path):
        if path.startswith("/set/"):
            return str(Path(self.folder) / Path(super().translate_path(path)).name)
        return super().translate_path(path)

    def do_GET(self):  # noqa: N802
        if self.path != "/measure":
            return super().do_GET()
        body = PAGE.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def table(rows: list[dict]) -> str:
    tags = collections.OrderedDict([("ALL", rows)])
    for row in rows:
        for tag in row["tags"]:
            tags.setdefault(tag, []).append(row)
    lines = [f"{'':14}{'n':>4}{'zero taps':>11}{'three taps':>12}{'asks':>6}{'wrong':>7}"]
    for tag, part in tags.items():
        n, faces = len(part), [r for r in part if "three" in r]
        zero, three = sum(r["zero"] == "right" for r in part), sum(r["three"] == "right" for r in faces)
        lines.append(f"{tag:14}{n:4}{zero:6} {zero * 100 // n:3}%{three:7} {three * 100 // max(1, len(faces)):3}%{sum(r['zero'] == 'asks' for r in part):6}{sum(r['zero'] == 'wrong' for r in part):7}")
    return "\n".join(lines)


def report(rows: list[dict], out: Path | None) -> int:
    times, text = sorted(r["ms"] for r in rows), table(rows)
    print(text + f"\ntime to a character: half of them within {times[len(times) // 2]} ms, nine of ten within {times[len(times) * 9 // 10]} ms")
    if out:
        out.write_text(json.dumps({"table": text.split("\n"), "pictures": rows}, indent=1), encoding="utf-8")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--sheet", type=Path)
    parser.add_argument("--only", default="")
    parser.add_argument("--part", default="1/1", help="one share of the pictures, such as 2/4, for a computer others use too")
    parser.add_argument("--join", type=Path, nargs="+", help="results of the parts: print and write them as one")
    parser.add_argument("--browser")
    parser.add_argument("--size", type=int, default=220, help="dots of a picture on the sheet")
    args = parser.parse_args()
    if args.join:
        return report([r for f in args.join for r in json.loads(f.read_text(encoding="utf-8"))["pictures"]], args.out)
    items = json.loads((args.folder / "manifest.json").read_text(encoding="utf-8"))
    if args.only:
        items = [i for i in items if any(o in i["file"] or o in i["tags"] for o in args.only.split(","))]
    nth, of = map(int, args.part.split("/"))
    items = items[nth - 1::of]
    Handler.folder = str(args.folder)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    rows, pictures = [], []
    with tempfile.TemporaryDirectory(prefix="finder-", ignore_cleanup_errors=True) as profile:
        browser = PipeBrowser(find_browser(args.browser), profile)
        try:
            target = browser.call("Target.createTarget", {"url": f"http://127.0.0.1:{server.server_address[1]}/measure"})["targetId"]
            session = browser.call("Target.attachToTarget", {"targetId": target, "flatten": True})["sessionId"]
            time.sleep(2)

            def ask(text: str) -> object:
                got = browser.call("Runtime.evaluate", {"expression": text, "awaitPromise": True, "returnByValue": True}, session, deadline=time.monotonic() + 180)
                if "exceptionDetails" in got:
                    raise RuntimeError(json.dumps(got["exceptionDetails"])[:700])
                return got["result"].get("value")

            for item in items:
                got = ask(f"one({json.dumps(item)}, {args.size if args.sheet else 0})")
                rows.append(got["out"])
                pictures.append([item["file"], got["out"]["zero"], got.get("pic")])
                r = got["out"]
                print(f"{r['zero']:6}{r.get('three', '-'):6}{r['ms']:6} ms  {r['file']}  {', '.join(r.get('why') or [])}{' | taps: ' + ', '.join(r['why3']) if r.get('why3') else ''}", flush=True)
            if args.sheet:
                args.sheet.write_bytes(base64.b64decode(ask(f"sheet({json.dumps(pictures)}, {args.size}, 4)").split(",")[1]))
        finally:
            browser.close()
            server.shutdown()
    return report(rows, args.out)


if __name__ == "__main__":
    sys.exit(main())
