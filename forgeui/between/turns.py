"""A turn of the head: whole pictures of the character with its head turned, drawn beforehand, and what lies between them, as one strip `turn`."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Callable, Dict, List

import numpy as np
from PIL import Image

from . import lay
from .strips import Strip, torn

SIDES = 640  # how wide the strip is stored: the whole picture, not a patch
NET = 768    # hair needs more dots than a mouth


def place(name: str) -> int:
    """left35 is -35, front 0, right18 is 18: the places on the way round."""
    m = re.fullmatch(r"(left|right)(\d+)", name)
    if not m:
        raise ValueError(f"a turn is called left or right and a number, such as left18 or right35, not {name}")
    return int(m[2]) * (-1 if m[1] == "left" else 1)


def evened(picture: np.ndarray, rest: np.ndarray) -> np.ndarray:
    """In the colours of the resting picture: by what is the same in both, the clothes and the background."""
    a, b = picture[::4, ::4, :3].reshape(-1, 3), rest[::4, ::4, :3].reshape(-1, 3)
    same = (np.abs(a - b).max(1) < 30) & (rest[::4, ::4, 3].reshape(-1) > 250) & (picture[::4, ::4, 3].reshape(-1) > 250)
    if same.sum() < 400:
        return picture
    x = np.concatenate([a[same], np.full((same.sum(), 1), 255.0)], 1)
    how = np.linalg.lstsq(np.concatenate([x, np.eye(4) * 40]), np.concatenate([b[same], np.eye(4, 3) * 40]), rcond=None)[0]
    flat = np.concatenate([picture[..., :3], np.full(picture.shape[:2] + (1,), 255.0, np.float32)], 2) @ how
    return np.concatenate([flat.clip(0, 255), picture[..., 3:]], 2).astype(np.float32)


def turn(rig: Dict[str, Any], files: Dict[str, str], drawer: Any, say: Callable[[str], None], quality: int = 82, size: int = SIDES, frames: str = "") -> List[str]:
    """Adds the strip to the character. files: { left18: picture, ... }, each as large as the resting picture or of its shape, on the same clothes."""
    layers = lay.Layers([rig])
    names = sorted(files, key=place)
    for name in names:
        with Image.open(files[name]) as im:
            shape = im.width / im.height * layers.size[1] / layers.size[0]
            if abs(shape - 1) > .02:
                raise ValueError(f"{files[name]} has another shape than the character's picture")
            picture = np.asarray(im.convert("RGBA").resize(layers.size, Image.LANCZOS), np.float32)
        layers.flat["turn", name] = evened(picture, layers.rest)
        layers.cover["turn", name] = np.full(picture.shape[:2], 255, np.float32)
    whole = np.ones((layers.size[1], layers.size[0]), np.float32)
    strip = Strip(layers, {n: ("turn", n) for n in names}, whole, "front", drawer, say, NET)
    line = [n for n in names if place(n) < 0] + ["front"] + [n for n in names if place(n) > 0]
    say(f"turn: {', '.join(line)}; the networks see {strip.net[0]} x {strip.net[1]}")
    by = "rife" if "rife" in drawer.ways else drawer.ways[0]                          # the other one smears hair
    for a, b in zip(line, line[1:]):
        i, j = strip.keys[a], strip.keys[b]
        got = drawer.between(strip.small[i], strip.small[j], by)
        say(f"  {a} - {b}: {by}, {torn(drawer, [strip.small[i], *got, strip.small[j]], strip.where):.0f} off")
        row = [strip.small[i], *got, strip.small[j]]
        fine: List[np.ndarray] = []
        for x, y in zip(row, row[1:]):
            fine += [drawer.middle(x, y), y]
        fine.pop()
        first = len(strip.frames)
        for n, f in enumerate(fine):
            k = (n + 1) / (len(fine) + 1)
            cover = None if layers.solid else np.repeat(strip.small_cover(a) * (1 - k) + strip.small_cover(b) * k, 3, 2)
            strip.frames.append(strip._back(f, cover))
            strip.small.append(f)
        strip.ways.append([a, b, [i, *range(first, len(strip.frames)), j]])
    face = lay.face_of(rig)["face"]
    face.setdefault("strips", {})["turn"] = strip.write(rig, "turn", size, quality)
    if frames:
        strip.show(Path(frames), "turn")
    return [f"turn: {len(strip.frames)} frames, {len(rig['images']['strip-turn']) / 1000:.0f} kB"]
