"""FILM and RIFE on this computer: fetched once, checked, and asked for the pictures between two pictures."""

from __future__ import annotations

import hashlib
import io
import os
import sys
import urllib.request
import zipfile
from pathlib import Path
from typing import List, Optional

import numpy as np
import torch

APACHE = "Apache License 2.0: you may use, change and pass it on, also commercially; keep the license and the notices. https://www.apache.org/licenses/LICENSE-2.0"
MIT = 'MIT License, Copyright (c) 2021 hzwer. "Model downloads use this project\'s MIT license." (the author\'s README)'
NETS = {
    "film": {"file": "film_net_fp32.pt", "mb": 138, "name": "FILM: Frame Interpolation for Large Motion (Google Research), as TorchScript by dajes", "license": APACHE,
             "from": "https://github.com/dajes/frame-interpolation-pytorch", "url": "https://github.com/dajes/frame-interpolation-pytorch/releases/download/v1.0.2/film_net_fp32.pt",
             "sha256": "f810cada26d0c288e50a27eac43af74446eb84b857ccbc77a22bb006f4d27240"},
    "rife": {"file": "rife-4.25.zip", "mb": 23, "name": "RIFE 4.25 (hzwer, Practical-RIFE)", "license": MIT, "from": "https://github.com/hzwer/Practical-RIFE",
             "url": "https://drive.usercontent.google.com/download?id=1ZKjcbmt1hypiFprJPIKW0Tt0lr_2i7bg&export=download&confirm=t",
             "sha256": "e63d481b7ae5d4a4e6ad7ac5b410ff78f3bf7be3b51b2e38ca8152747abde5b4"},
}


def folder(given: Optional[str] = None) -> Path:
    base = os.environ.get("LOCALAPPDATA") or os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache"
    return Path(given) if given else Path(base) / "themeforge" / "between"


def store(net: dict, where: Path, data: bytes) -> None:
    """Keep what was fetched, if it is the file this was made for."""
    if hashlib.sha256(data).hexdigest() != net["sha256"]:
        raise RuntimeError(f"what came from {net['from']} is not the file this was made for")
    where.mkdir(parents=True, exist_ok=True)
    (where / net["file"]).write_bytes(data)


def fetch(name: str, where: Path, yes: bool) -> Path:
    """The file of a network, fetched when it is not there yet and the person agrees. A file that is not the known one is refused."""
    net = NETS[name]
    path = where / net["file"]
    if not path.exists():
        print(f"{net['name']}\n  {net['mb']} MB from {net['from']}\n  {net['license']}", flush=True)
        if not yes and (not sys.stdin.isatty() or input("  Fetch it? [y/N] ").strip().lower() not in ("y", "yes")):
            raise RuntimeError(f"{net['file']} is not there. Fetch it with --yes, or put it into {where}")
        where.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(net["url"], timeout=60) as answer:
            store(net, where, answer.read())
    elif hashlib.sha256(path.read_bytes()).hexdigest() != net["sha256"]:
        raise RuntimeError(f"{path} is damaged or another file: delete it")
    return path


class Networks:
    """between(a, b, by): the three pictures between a and b. Pictures are h x w x 3, 0 to 255, with sides that 64 divides."""

    ways = ("film", "rife")

    def __init__(self, models: Optional[str] = None, yes: bool = False, threads: int = 0):
        if threads:
            torch.set_num_threads(threads)
        self.where, self.yes, self.nets = folder(models), yes, {}
        self.device = "cuda" if torch.cuda.is_available() else "cpu"

    def _net(self, name: str):
        if name not in self.nets:
            path = fetch(name, self.where, self.yes)
            if name == "film":
                net = torch.jit.load(str(path), map_location="cpu")
            else:
                from .rife_net import IFNet
                net = IFNet()
                with zipfile.ZipFile(path) as z:
                    saved = torch.load(io.BytesIO(z.read("train_log/flownet.pkl")), map_location="cpu", weights_only=True)
                have = net.state_dict()
                net.load_state_dict({k.replace("module.", ""): v for k, v in saved.items() if k.replace("module.", "") in have})
            self.nets[name] = net.eval().to(self.device)
        return self.nets[name]

    def _tensor(self, a: np.ndarray):
        return torch.from_numpy(np.ascontiguousarray(a, np.float32) / 255).permute(2, 0, 1)[None].to(self.device)

    def _middle(self, by: str, a, b):
        net = self._net(by)
        got = net(a, b, torch.full((1, 1), .5, device=self.device)) if by == "film" else net(a, b, .5)
        return got.clamp(0, 1)

    def between(self, a: np.ndarray, b: np.ndarray, by: str) -> List[np.ndarray]:
        with torch.inference_mode():
            x, y = self._tensor(a), self._tensor(b)
            if by == "film":
                middle = self._middle(by, x, y)
                got = [self._middle(by, x, middle), middle, self._middle(by, middle, y)]
            else:
                got = [self._net(by)(x, y, t).clamp(0, 1) for t in (.25, .5, .75)]
            return [(g[0].permute(1, 2, 0).cpu().numpy() * 255).astype(np.float32) for g in got]

    def middle(self, a: np.ndarray, b: np.ndarray) -> np.ndarray:
        """The picture half way, by the quick network: to check others with (strips.torn)."""
        with torch.inference_mode():
            return (self._middle("rife", self._tensor(a), self._tensor(b))[0].permute(1, 2, 0).cpu().numpy() * 255).astype(np.float32)
