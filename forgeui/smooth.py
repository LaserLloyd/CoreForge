"""The last step of `forgeui avatar`: the pictures between a character's faces (docs/BETWEEN.md), as a job the page can watch.

state() says what is there and what is missing, in words for a person; fetch() gets the networks after a press; start(), job() and stop() are one run at a time.
Nothing here needs torch until it runs."""

from __future__ import annotations

import importlib.util
import threading
import urllib.request
from typing import Any, Callable, Dict, List, Optional

COMMAND = 'pip install "themeforge[between]"'
NEEDS = {"torch": "torch", "numpy": "numpy", "scipy": "scipy", "PIL": "pillow"}


class Stopped(Exception):
    pass


class Smooth:
    def __init__(self, models: Optional[str] = None, server: str = "", key: str = "", threads: int = 0, drawer: Any = None):
        self.models, self.server, self.key, self.threads, self.drawer = models, server, key, threads, drawer
        self.now: Dict[str, Any] = {}
        self.halt = threading.Event()

    # ---- What is there ----
    def lacks(self) -> List[str]:
        return [name for module, name in NEEDS.items() if not (self.server and module == "torch") and importlib.util.find_spec(module) is None]

    def missing(self) -> List[Dict[str, Any]]:
        from .between.networks import NETS, folder
        return [net for net in NETS.values() if not (folder(self.models) / net["file"]).exists()]

    def state(self) -> Dict[str, Any]:
        if self.drawer:
            return {"ready": True, "minutes": 1}
        lacks = self.lacks()
        if lacks:
            return {"ready": False, "text": f"It talks from face to face. To draw the pictures between them, so that nothing jumps, this program needs {', '.join(lacks)}"
                    f"{' (about 1 GB)' if 'torch' in lacks else ''}. End it, run this once, and start it again:", "command": COMMAND}
        if self.server:
            try:
                from .between.server import Server
                Server(self.server, self.key)
            except (RuntimeError, ValueError, OSError) as exc:
                return {"ready": False, "text": f"It talks from face to face. The pictures between them cannot be drawn: {exc}."}
            except Exception as exc:  # painter.ServiceError, which has no kind that matters here
                return {"ready": False, "text": f"It talks from face to face. The pictures between them cannot be drawn: {exc}."}
            return {"ready": True, "minutes": 1}
        gone = self.missing()
        if gone:
            return {"ready": False, "fetch": True, "text": f"It talks from face to face. Two small networks draw the pictures between them on this computer, so that nothing jumps: "
                    f"{sum(n['mb'] for n in gone)} MB, fetched once.", "license": " ".join(f"{n['name']}, {n['mb']} MB from {n['from']}. {n['license']}" for n in gone)}
        import torch
        return {"ready": True, "minutes": 1 if torch.cuda.is_available() else 5}

    # ---- One run at a time ----
    def _run(self, work: Callable[[Dict[str, Any]], None]) -> None:
        self.stop()
        halt, now = threading.Event(), {"done": 0, "count": 0}
        self.halt, self.now = halt, now

        def body() -> None:
            try:
                work(now)
                now["over"] = True
            except Stopped:
                now["error"] = "stopped"
            except Exception as exc:  # whatever a network, a disk or a server says is for the person
                now["error"] = str(exc) or type(exc).__name__
        threading.Thread(target=body, daemon=True).start()

    def _step(self, now: Dict[str, Any], halt: threading.Event) -> Callable[[int, int], None]:
        def step(done: int, count: int) -> None:
            if halt.is_set():
                raise Stopped()
            now.update(done=done, count=count)
        return step

    def fetch(self) -> None:
        """The networks that are missing: only ever after the person has seen their size and license and pressed."""
        def work(now: Dict[str, Any]) -> None:
            from .between.networks import folder, store
            step, gone, where = self._step(now, self.halt), self.missing(), folder(self.models)
            count, had = sum(n["mb"] for n in gone) * 1000000, 0
            for net in gone:
                data = bytearray()
                with urllib.request.urlopen(net["url"], timeout=60) as answer:
                    while True:
                        piece = answer.read(1 << 18)
                        if not piece:
                            break
                        data += piece
                        step(min(had + len(data), count), count)
                store(net, where, bytes(data))
                had += len(data)
        self._run(work)

    def start(self, rig: Dict[str, Any]) -> None:
        def work(now: Dict[str, Any]) -> None:
            from .between import lay, strips
            drawer = self.drawer
            if not drawer and self.server:
                from .between.server import Server
                drawer = Server(self.server, self.key)
            elif not drawer:
                from .between.networks import Networks
                drawer = Networks(self.models, False, self.threads)
            made, notes = strips.make([rig], drawer, step=self._step(now, self.halt))
            now["made"] = {"strips": lay.face_of(made)["face"]["strips"], "images": {k: v for k, v in made["images"].items() if k.startswith("strip-")}, "notes": notes}
        self._run(work)

    def job(self) -> Dict[str, Any]:
        return dict(self.now)

    def stop(self) -> None:
        self.halt.set()
