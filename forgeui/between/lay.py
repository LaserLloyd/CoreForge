"""The takes of a character laid flat on its resting picture, and where the drawn part ends."""

from __future__ import annotations

import base64
import io
from typing import Any, Dict, List, Tuple

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, maximum_filter

# What a drawn mouth is called in a strip, and the names a take may have for it.
MOUTHS = {"ajar": ("ajar", "half", "small"), "openMid": ("openMid",), "open": ("open",), "wide": ("wide",), "teeth": ("teeth",), "soft": ("soft",), "roundMid": ("roundMid",), "round": ("round",)}
LIDS = {"half": ("half",), "down": ("shut", "down")}


def picture(url: str) -> Image.Image:
    return Image.open(io.BytesIO(base64.b64decode(url.split(",", 1)[1]))).convert("RGBA")


def face_of(rig: Dict[str, Any]) -> Dict[str, Any]:
    """The drawing of a character that is a bent picture: { image, at, face }."""
    for part in rig.get("parts", []):
        for art in [part.get("art"), *(part.get("arts") or {}).values()]:
            if isinstance(art, dict) and isinstance(art.get("face"), dict):
                return art
    raise ValueError("this character has no face on a picture")


def takes_of(rig: Dict[str, Any]) -> Dict[str, Dict[str, Any]]:
    """The takes of a character, or of a file with takes alone ({ size, takes, images }), for keys that were drawn later."""
    return (face_of(rig)["face"].get("takes") if rig.get("parts") else rig.get("takes")) or {}


def opening(take: Dict[str, Any]) -> float:
    """How far a drawn mouth is open."""
    m = take.get("mouth") or {}
    return abs(m["bottom"][1] - m["top"][1]) if m.get("top") and m.get("bottom") else 0.0


class Layers:
    """The resting picture and every take on it, as numbers: red, green, blue and cover, 0 to 255, one dot for one unit of the character."""

    def __init__(self, rigs: List[Dict[str, Any]]):
        art = face_of(rigs[0])
        self.face, self.size = art["face"], (round(art["at"][2]), round(art["at"][3]))
        self.rest = np.asarray(picture(rigs[0]["images"][art["image"]]).resize(self.size, Image.LANCZOS), np.float32)
        self.flat: Dict[Tuple[str, str], np.ndarray] = {}
        self.cover: Dict[Tuple[str, str], np.ndarray] = {}
        self.about: Dict[Tuple[str, str], Dict[str, Any]] = {}
        for rig in rigs:
            for group, takes in takes_of(rig).items():
                for name, take in takes.items():
                    self._lay(rig, (group, name), take)
        self.solid = bool(self.rest[..., 3].min() > 250)

    def _lay(self, rig: Dict[str, Any], key: Tuple[str, str], take: Dict[str, Any]) -> None:
        x, y, w, h = (round(v) for v in take["at"])
        sheet = Image.new("RGBA", self.size)
        sheet.paste(picture(rig["images"][take["image"]]).resize((w, h), Image.LANCZOS), (x, y))
        top = np.asarray(sheet, np.float32)
        a, b = top[..., 3:] / 255, self.rest[..., 3:] / 255
        cover = a + b * (1 - a)
        colour = (top[..., :3] * a + self.rest[..., :3] * b * (1 - a)) / np.maximum(cover, 1e-3)
        # A mouth that was drawn before and opens less than this one is a stop on the way to it.
        before = self.about.get(key)
        if before and key in (("mouth", "open"), ("mouth", "round")) and opening(before) < .8 * opening(take):
            stop = (key[0], key[1] + "Mid")
            self.flat[stop], self.cover[stop], self.about[stop] = self.flat[key], self.cover[key], before
        self.flat[key], self.cover[key], self.about[key] = np.concatenate([colour, cover * 255], 2), top[..., 3], take

    def named(self, group: str, names: Dict[str, Tuple[str, ...]]) -> Dict[str, Tuple[str, str]]:
        """Which take stands for which key of a strip."""
        return {key: (group, n) for key, takes in names.items() for n in takes if (group, n) in self.flat}


def smooth(v: np.ndarray) -> np.ndarray:
    v = np.clip(v, 0, 1)
    return v * v * (3 - 2 * v)


def drawn(layers: Layers, keys: List[Tuple[str, str]]) -> np.ndarray:
    """Where any of these takes changes the picture, with a soft edge that ends where the take ends."""
    most = np.max([layers.cover[k] for k in keys], 0) / 255
    mask = smooth(np.minimum(gaussian_filter(maximum_filter(most, 5), 3), most * 4))
    # A mole or a scar is that of the resting picture in every frame: each drawing puts it somewhere else.
    gy, gx = np.mgrid[0:layers.size[1], 0:layers.size[0]].astype(np.float32)
    for x, y, r in layers.face.get("keeps") or []:
        mask = mask * smooth((np.hypot(gx - x, gy - y) - r) / max(2.0, r * .6))
    return mask


def mouth_mask(layers: Layers, keys: List[Tuple[str, str]]) -> np.ndarray:
    """The lips, the chin and the line of the jaw, and no cheek: folds that a drawn mouth puts into the cheeks would flash with the speech."""
    face, m = layers.face, layers.face["mouth"]
    x0, x1 = np.array(m["from"], float), np.array(m["to"], float)
    half, middle = np.hypot(*(x1 - x0)) / 2, (x0 + x1) / 2
    along = (x1 - x0) / max(1e-3, 2 * half)
    gy, gx = np.mgrid[0:layers.size[1], 0:layers.size[0]].astype(np.float32)
    across = np.abs((gx - middle[0]) * along[0] + (gy - middle[1]) * along[1])
    down = (gy - middle[1]) * along[0] - (gx - middle[0]) * along[1]
    chin = max(half * .6, m["chin"][1] - middle[1])
    lowest = max([chin] + [layers.about[k]["mouth"]["chin"][1] - middle[1] for k in keys if (layers.about[k].get("mouth") or {}).get("chin")])
    grown = smooth((down - .06 * chin) / (.58 * chin))
    wide = half * 1.22 + grown * max(half * 1.4, min(half * 2.7, face["head"]["w"] * .5 - half * 1.22))
    mask = (1 - smooth((across - wide) / (half * .64))) * smooth((down + chin * .52) / (chin * .22))
    return mask * (1 - smooth((down - lowest - chin * .3) / (chin * .4))) * drawn(layers, keys)


def crop_of(mask: np.ndarray) -> Tuple[int, int, int, int]:
    """The smallest box around a mask: left, top, right, bottom."""
    ys, xs = np.nonzero(mask > .008)
    if not len(xs):
        raise ValueError("the takes change nothing here")
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
