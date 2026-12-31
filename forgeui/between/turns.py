"""A turn of the head: whole pictures of the character with its head turned, drawn beforehand, and what lies between them, as one strip `turn`."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Callable, Dict, List, Tuple

import numpy as np
from PIL import Image
from scipy.ndimage import label

from . import lay
from .strips import Strip, apart

SIDES = 640  # how wide the strip is stored: the whole picture, not a patch
NET = 768    # hair needs more dots than a mouth
TORN = 65    # a picture further than this from what its neighbours say is left out, as with RIFE elsewhere. It finds holes and leaps, not every ghost: look at the frames
WIDE = 18    # two poses further apart than this, in degrees, get 15 frames between them and not 7: the stage shows the nearest one, so a wide step is seen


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


RIM = 12
GREEN = np.array([0, 255, 0], np.float32)


def cover_of(grey: np.ndarray, green: np.ndarray) -> np.ndarray:
    """How much of a frame is character, 0 to 255: it was drawn on grey and on green, and only what is clear differs. So the outline moves with the head;
    the covers of two poses mixed would show both outlines, one through the other."""
    step = 128 - GREEN
    return np.repeat(255 * (1 - ((grey - green) @ step) / (step @ step)).clip(0, 1)[..., None], 3, 2).astype(np.float32)


def joined(cover: np.ndarray, at: List[float]) -> np.ndarray:
    """The cover without what is not joined to the place `at`: a tail beside the character, which is a part of its own then."""
    parts, _ = label(cover > 8)
    return cover * (parts == parts[min(int(at[1]), cover.shape[0] - 1), min(int(at[0]), cover.shape[1] - 1)])


def turn(rig: Dict[str, Any], files: Dict[str, str], drawer: Any, say: Callable[[str], None], quality: int = 82, size: int = SIDES, frames: str = "") -> List[str]:
    """Adds the strip to the character. files: { left18: picture, ... }, each as large as the resting picture or of its shape, on the same clothes."""
    layers = lay.Layers([rig])
    names = sorted(files, key=place)
    at = [lay.face_of(rig)["face"]["head"][k] for k in "xy"]
    cover = layers.rest[..., 3]
    alone = bool((cover - joined(cover, at) > 8).mean() < .001)
    for name in names:
        with Image.open(files[name]) as im:
            shape = im.width / im.height * layers.size[1] / layers.size[0]
            if abs(shape - 1) > .02:
                raise ValueError(f"{files[name]} has another shape than the character's picture")
            picture = np.asarray(im.convert("RGBA").resize(layers.size, Image.LANCZOS), np.float32)
        if not layers.solid and picture[..., 3].min() > 250:
            raise ValueError(f"the character is cut out of its background and {files[name]} is not: take the background away there too")
        if not layers.solid and alone:
            picture[..., 3] = joined(picture[..., 3], at)
        layers.flat["turn", name] = evened(picture, layers.rest)
        layers.cover["turn", name] = np.full(picture.shape[:2], 255, np.float32)
    whole = np.ones((layers.size[1], layers.size[0]), np.float32)
    strip = Strip(layers, {n: ("turn", n) for n in names}, whole, "front", drawer, say, NET)
    line = [n for n in names if place(n) < 0] + ["front"] + [n for n in names if place(n) > 0]
    say(f"turn: {', '.join(line)}; the networks see {strip.net[0]} x {strip.net[1]}")
    by = "rife" if "rife" in drawer.ways else drawer.ways[0]                          # the other one smears hair

    def halved(row: List[np.ndarray]) -> List[Tuple[float, np.ndarray]]:
        out: List[Tuple[float, np.ndarray]] = []
        for n, (x, y) in enumerate(zip(row, row[1:])):
            out += [((2 * n + 1) / 8, drawer.middle(x, y)), ((2 * n + 2) / 8, y)]
        return out[:-1]

    def filled(kept: List[Tuple[float, np.ndarray]], first: np.ndarray, last: np.ndarray) -> List[Tuple[float, np.ndarray]]:
        ends = [(0.0, first), *kept, (1.0, last)]
        return sorted(kept + [((k + m) / 2, drawer.middle(x, y)) for (k, x), (m, y) in zip(ends, ends[1:])], key=lambda f: f[0])

    for a, b in zip(line, line[1:]):
        i, j = strip.keys[a], strip.keys[b]
        got = drawer.between(strip.small[i], strip.small[j], by)
        row = [strip.small[i], *got, strip.small[j]]
        fine = halved(row)
        green = []
        if not layers.solid:
            ends = [strip._network(layers.flat["turn", n] if n != "front" else layers.rest, GREEN) for n in (a, b)]
            green = halved([ends[0], *drawer.between(*ends, by), ends[1]])
        # Each against the two pictures two steps away on either side. The first and the last have no such pair: they are drawn from a pose and the
        # frame next to them, and stay when that one does.
        line_up = [strip.small[i], *(f for _, f in fine), strip.small[j]]
        far = {n: apart(drawer.middle(line_up[n - 2], line_up[n + 2]), line_up[n], strip.where) for n in range(2, 7)}
        far[1], far[7] = far[2], far[6]
        kept = [f for n, f in enumerate(fine, 1) if far[n] <= TORN]
        green = [f for n, f in enumerate(green, 1) if far[n] <= TORN]
        say(f"  {a} - {b}: {by}, {max(far.values()):.0f} off at most, {len(kept)} of 7 frames whole")
        if abs(place(a if a != "front" else "left0") - place(b if b != "front" else "left0")) > WIDE:
            kept = filled(kept, strip.small[i], strip.small[j])
            green = green and filled(green, *ends)
        first = len(strip.frames)
        for n, (_, f) in enumerate(kept):
            strip.frames.append(strip._back(f, None if layers.solid else cover_of(f, green[n][1])))
            strip.small.append(f)
        strip.ways.append([a, b, [i, *range(first, len(strip.frames)), j]])
    if not layers.solid:
        # WebP lets a cell run a little into the next one. On a sheet of cut-outs that shows as a grey line where the picture ends, so each goes on around itself.
        strip.frames = [np.pad(f, ((RIM, RIM), (RIM, RIM), (0, 0)), "edge") for f in strip.frames]
        strip.mask = np.pad(whole, RIM, "edge")
        strip.box = (0, 0, strip.mask.shape[1], strip.mask.shape[0])
    face = lay.face_of(rig)["face"]
    made = face.setdefault("strips", {})["turn"] = strip.write(rig, "turn", size, quality)
    if not layers.solid:
        made["at"][:2] = [-RIM, -RIM]
    if frames:
        strip.show(Path(frames), "turn")
    return [f"turn: {len(strip.frames)} frames, {len(rig['images']['strip-turn']) / 1000:.0f} kB"]
