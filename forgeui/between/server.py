"""The same pictures from a ComfyUI server, with its own nodes FrameInterpolationModelLoader and FrameInterpolate (from 0.20 on)."""

from __future__ import annotations

import io
import json
import time
import urllib.parse
from pathlib import Path
from typing import List

import numpy as np
from PIL import Image

from .. import painter

FLOW = Path(__file__).with_name("workflow.json")
FILES = {"film": ("film_net_fp16.safetensors", "film_net_fp32.safetensors"), "rife": ("rife_v4.25.safetensors", "rife_v4.26.safetensors")}


class Server:
    ways = ("film", "rife")

    def __init__(self, base: str, key: str = "", wait: float = .25, timeout: float = 600):
        self.base, self.key, self.wait, self.timeout = base.rstrip("/"), key, wait, timeout
        info = painter._json(f"{self.base}/object_info/FrameInterpolationModelLoader", key).get("FrameInterpolationModelLoader")
        if not info:
            raise RuntimeError("this server has no nodes for pictures in between. They come with ComfyUI 0.20 or newer")
        kind, *more = info["input"]["required"]["model_name"]
        have = kind if isinstance(kind, list) else (more[0] if more else {}).get("options", [])
        self.files = {k: next((h for n in names for h in have if h.replace("\\", "/").split("/")[-1] == n), "") for k, names in FILES.items()}
        self.ways = tuple(k for k in ("film", "rife") if self.files[k])
        if not self.ways:
            raise RuntimeError("this server lacks a network in models/frame_interpolation: " + " or ".join(n[0] for n in FILES.values()))

    def _run(self, a: np.ndarray, b: np.ndarray, by: str, count: int) -> List[np.ndarray]:
        names = [painter._upload(self._url(p), self.base, self.key) for p in (a, b)]
        graph = painter.fill(json.loads(FLOW.read_text(encoding="utf-8")), {"first": names[0], "second": names[1], "network": self.files[by], "steps": count + 1})
        run = painter._json(self.base + "/prompt", self.key, {"prompt": graph}).get("prompt_id")
        if not run:
            raise RuntimeError("the workflow was not taken")
        end, lost = time.monotonic() + self.timeout, 0
        while time.monotonic() < end:
            try:
                done, lost = painter._json(f"{self.base}/history/{urllib.parse.quote(str(run))}", self.key).get(run), 0
            except painter.ServiceError as exc:
                lost += 1                                                                        # one question that gets lost does not end a run of minutes
                if exc.kind != "service" or lost > 3:
                    raise
                done = None
            if done:
                if (done.get("status") or {}).get("status_str") == "error":
                    said = [m[1].get("exception_message", "") for m in done["status"].get("messages", []) if m[0] == "execution_error"]
                    raise RuntimeError("the workflow failed" + (": " + said[0].strip() if said else ""))
                files = [f for out in (done.get("outputs") or {}).values() for f in out.get("images", [])]
                if len(files) < count + 2:
                    raise RuntimeError(f"the workflow gave {len(files)} pictures instead of {count + 2}")
                return [self._picture(f, a.shape) for f in files[1:count + 1]]                    # the first and the last are ours
            time.sleep(self.wait)
        raise RuntimeError(f"the workflow did not end within {round(self.timeout)} seconds")

    @staticmethod
    def _url(p: np.ndarray) -> str:
        import base64
        b = io.BytesIO()
        Image.fromarray(p.clip(0, 255).round().astype("u1")).save(b, "PNG")
        return "data:image/png;base64," + base64.b64encode(b.getvalue()).decode("ascii")

    def _picture(self, file: dict, shape) -> np.ndarray:
        query = urllib.parse.urlencode({k: file.get(k, "") for k in ("filename", "subfolder", "type")})
        got = Image.open(io.BytesIO(painter._fetch(f"{self.base}/view?{query}", self.key))).convert("RGB")
        return np.asarray(got.resize((shape[1], shape[0]), Image.LANCZOS) if got.size != (shape[1], shape[0]) else got, np.float32)

    def between(self, a: np.ndarray, b: np.ndarray, by: str) -> List[np.ndarray]:
        return self._run(a, b, by, 3)

    def middle(self, a: np.ndarray, b: np.ndarray) -> np.ndarray:
        return self._run(a, b, "rife" if "rife" in self.ways else "film", 1)[0]
