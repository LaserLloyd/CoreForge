"""From drawn mouths and lids to strips: which pictures lie between which, what is torn, which frames are alike, and the sheets."""

from __future__ import annotations

import base64
import copy
import io
import math
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from . import lay

# From which mouth to which there is a way of its own. Between any two others the ways join up, and never through `shut` where it is not said.
WAYS = [("shut", "ajar"), ("shut", "soft"), ("shut", "teeth"), ("ajar", "teeth"), ("ajar", "wide"), ("ajar", "open"), ("ajar", "soft"), ("wide", "open"),
        ("teeth", "wide"), ("open", "soft"), ("soft", "round")]
NEARLY = 1.2  # a way this much over the limit is still better than none
ROUND_MOST = .8  # how far "round" may open, as a share of "open"
# Without a mouth half open or slightly round: longer ways, so there are more of them.
WITHOUT = {"ajar": [("shut", "open"), ("shut", "wide"), ("teeth", "open"), ("wide", "round")], "soft": [("shut", "round"), ("open", "round"), ("teeth", "round"), ("ajar", "round")]}
# How far a picture may be from what its neighbours say (torn, below). Measured on 40 pairs looked at by eye: whole ones of FILM up to 47,
# torn ones from 49 on; RIFE is judged more kindly, because it blurs where FILM tears.
TORN = {"film": 48.0, "rife": 65.0}
LIDS = 75.0                                                # the same for lids, of which only the first and the last picture are taken


# How large a frame is kept: the dots of a stage of SHOWN dots, twice as many for the mouth and the lids, for sharp screens; and how far a sheet
# may be from the frames it was made of (the mean difference, of 255) before it gets a better quality.
SHOWN, SHARP, SOFT, FAR = 512, 2.0, 1.2, 4.6


def ways_of(keys: List[str]) -> List[Tuple[str, str]]:
    wanted = WAYS + [w for k, extra in WITHOUT.items() if k not in keys for w in extra]
    # A clear mouth is reached from the calm one of its kind only: short steps, and nothing large is drawn twice.
    for clear in ("open", "round"):
        if clear + "Mid" in keys:
            wanted = [tuple(clear + "Mid" if k == clear else k for k in w) for w in wanted] + [(clear + "Mid", clear)]
    return [(a, b) for a, b in wanted if a in keys and b in keys]


def fit(w: int, h: int, most: int = 512) -> Tuple[int, int]:
    """The size a network works at: as it is, in steps of 64, the longer side 384 to `most`."""
    k = min(most, max(384, max(w, h))) / max(w, h)
    return max(64, math.ceil(w * k / 64) * 64), max(64, math.ceil(h * k / 64) * 64)


def sized(a: np.ndarray, w: int, h: int) -> np.ndarray:
    if a.shape[1] == w and a.shape[0] == h:
        return a
    return np.stack([np.asarray(Image.fromarray(a[..., c]).resize((w, h), Image.LANCZOS)) for c in range(a.shape[2])], 2)


def apart(a: np.ndarray, b: np.ndarray, where: np.ndarray) -> float:
    """How far two pictures differ in their worst small place."""
    d = gaussian_filter(np.abs(a - b).mean(2) * where, 2.5 * max(a.shape[:2]) / 384)
    return float(np.percentile(d, 99.7))


def torn(drawer: Any, frames: List[np.ndarray], where: np.ndarray) -> float:
    """A whole picture is what its neighbours on both sides lead one to expect. A torn one is not: how far off the worst of them is."""
    return max(apart(drawer.middle(frames[max(0, i - 1)], frames[min(4, i + 1)]), frames[i], where) for i in (1, 2, 3))


def packed(sheet: Image.Image, quality: int) -> io.BytesIO:
    """A sheet as WebP; with quality 0 the smallest one that is still close enough to it."""
    def at(q: int) -> io.BytesIO:
        b = io.BytesIO()
        sheet.save(b, "WEBP", quality=q, method=6)
        return b

    if quality:
        return at(quality)
    def over(i: Image.Image) -> np.ndarray:
        a = np.asarray(i.convert("RGBA"), np.float32)
        return a[..., :3] * a[..., 3:] / 255

    whole, seen = over(sheet), np.asarray(sheet)[..., 3] > 9
    for q in (55, 62, 70, 78, 86):
        b = at(q)
        if not seen.any() or np.abs(over(Image.open(b)) - whole).mean(2)[seen].mean() <= FAR:
            break
    return b


class Strip:
    """One group of patches: frame 0 is the resting picture itself."""

    def __init__(self, layers: lay.Layers, takes: Dict[str, Tuple[str, str]], mask: np.ndarray, rest: str, drawer: Any, say: Callable[[str], None], net: int = 0):
        self.layers, self.takes, self.mask, self.drawer, self.say = layers, takes, mask, drawer, say
        self.box = lay.crop_of(mask)
        left, top, right, bottom = self.box
        w, h = layers.size
        # The networks see more than the patch: some room around it, and never a narrow band.
        room = round(max(right - left, bottom - top) * .1)
        wide, high = right - left + 2 * room, bottom - top + 2 * room
        dx, dy = room + max(0, round(high * .75) - wide) // 2, room + max(0, round(wide * .75) - high) // 2
        self.view = (max(0, left - dx), max(0, top - dy), min(w, right + dx), min(h, bottom + dy))
        self.net = fit(self.view[2] - self.view[0], self.view[3] - self.view[1], net or 512)
        self.where = sized(self._view(mask[..., None]), *self.net)[..., 0]
        self.frames: List[np.ndarray] = [self._cell(layers.rest)]
        self.keys, self.ways, self.notes = {rest: 0}, [], []
        self.nearly: Dict[Tuple[str, str], Tuple[float, List[np.ndarray], str]] = {}
        self.small = [self._network(layers.rest)]
        for key in takes:
            self.keys[key] = len(self.frames)
            self.frames.append(self._cell(layers.flat[takes[key]]))
            self.small.append(self._network(layers.flat[takes[key]]))

    def _view(self, a: np.ndarray) -> np.ndarray:
        x0, y0, x1, y1 = self.view
        return a[y0:y1, x0:x1].astype(np.float32)

    def _cell(self, a: np.ndarray) -> np.ndarray:
        x0, y0, x1, y1 = self.box
        return a[y0:y1, x0:x1].astype(np.float32)

    def _network(self, a: np.ndarray) -> np.ndarray:
        """As a network sees it: a cut-out lies on a plain grey, because there is no colour behind it."""
        cover = a[..., 3:] / 255
        return sized(self._view(a[..., :3] * cover + 128 * (1 - cover)), *self.net).clip(0, 255)

    def _back(self, colour: np.ndarray, cover: Optional[np.ndarray]) -> np.ndarray:
        """What a network drew, as a frame."""
        x0, y0, x1, y1 = self.view
        full = sized(colour, x1 - x0, y1 - y0)
        c = np.full(full.shape[:2] + (1,), 255, np.float32) if cover is None else sized(cover, x1 - x0, y1 - y0)[..., :1]
        if cover is not None:
            full = (full - 128 * (1 - c / 255)) / np.maximum(c / 255, .05)
        a, b = self.box[0] - x0, self.box[1] - y0
        return np.concatenate([full, c], 2)[b:b + self.box[3] - self.box[1], a:a + self.box[2] - self.box[0]].clip(0, 255)

    def _covers(self, i: int) -> np.ndarray:
        key = next(k for k, n in self.keys.items() if n == i)
        a = self.layers.rest if i == 0 else self.layers.flat[self.takes[key]]
        return np.repeat(sized(self._view(a[..., 3:]), *self.net), 3, 2).clip(0, 255)

    def small_cover(self, key: str) -> np.ndarray:
        """How much of a key's picture is there, 0 to 255, as large as a network sees it."""
        return self._covers(self.keys[key])[..., :1]

    def draw(self, a: str, b: str, *how: Any) -> bool:
        got = self._draw(a, b, *how)
        if hasattr(self.drawer, "way_done"):
            self.drawer.way_done()
        return got

    def _draw(self, a: str, b: str, limits: Dict[str, float], order: Tuple[str, ...] = ("film", "rife"), take: Tuple[int, ...] = (0, 1, 2)) -> bool:
        """The way from one key to another: by the first program whose pictures are whole."""
        i, j = self.keys[a], self.keys[b]
        for by in [w for w in order if w in self.drawer.ways]:
            got = self.drawer.between(self.small[i], self.small[j], by)
            off = torn(self.drawer, [self.small[i], *got, self.small[j]], self.where)
            self.say(f"  {a} - {b}: {by}, {off:.0f} off" + ("" if off <= limits[by] else ", torn"))
            if off > limits[by] and off / limits[by] < self.nearly.get((a, b), (9.0,))[0]:
                self.nearly[a, b] = (off / limits[by], got, by)
            if off <= limits[by]:
                covers = [None] * 3 if self.layers.solid else self.drawer.between(self._covers(i), self._covers(j), by)
                first = len(self.frames)
                self.frames += [self._back(got[n], covers[n]) for n in take]
                self.small += [got[n] for n in take]
                self.ways.append([a, b, [i, *range(first, first + len(take)), j]])
                return True
        self.notes.append(f"the way from {a} to {b} is left out: every picture between them is torn")
        return False

    def cut(self, a: str, b: str) -> None:
        """From one drawing straight to the next, as drawn animation does it: for flat drawings with hard lines, between which every network tears."""
        self.ways.append([a, b, [self.keys[a], self.keys[b]]])
        self.notes = [n for n in self.notes if not n.startswith(f"the way from {a} to {b} is left out")] + [f"from {a} to {b} in one step: every picture between them is torn"]

    def leap(self, rest: str, others: List[str]) -> None:
        """No way leads from rest to any key, as with solid black lips that open on teeth. The way that was torn least is taken when it is nearly whole;
        else the mouth goes from rest to the nearest key at once, as it does in much hand-drawn animation. Nothing worse than that: a mouth that stays shut."""
        ways = sorted((near[0], b) for (a, b), near in self.nearly.items() if a == rest and b in self.keys)
        if ways and ways[0][0] <= NEARLY:
            b = ways[0][1]
            _, got, by = self.nearly[rest, b]
            i, j = self.keys[rest], self.keys[b]
            covers = [None] * 3 if self.layers.solid else self.drawer.between(self._covers(i), self._covers(j), by)
            first = len(self.frames)
            self.frames += [self._back(g, c) for g, c in zip(got, covers)]
            self.small += list(got)
            self.ways.append([rest, b, [i, *range(first, first + 3), j]])
            self.notes.append(f"the way from {rest} to {b} is not quite whole")
        elif others:
            b = min(others, key=lambda k: float((np.abs(self.small[self.keys[k]] - self.small[self.keys[rest]]).mean(2) * self.where).sum()))
            self.ways.append([rest, b, [self.keys[rest], self.keys[b]]])
            self.notes.append(f"from {rest} to {b} at once: every picture between them is torn")

    def reach(self, rest: str) -> List[str]:
        """The keys one gets to from rest. The others, and what leads only to them, go."""
        seen, todo = {rest}, [rest]
        while todo:
            at = todo.pop()
            for a, b, _ in self.ways:
                for x, y in ((a, b), (b, a)):
                    if x == at and y not in seen:
                        seen.add(y)
                        todo.append(y)
        return [k for k in self.keys if k in seen]

    def keep(self, frames: List[int]) -> None:
        """Only these frames, in the order of the ways; everything is numbered anew."""
        order = [0] + sorted(set(frames) - {0})
        new = {old: n for n, old in enumerate(order)}
        self.frames, self.small = [self.frames[i] for i in order], [self.small[i] for i in order]
        self.keys = {k: new[i] for k, i in self.keys.items() if i in new}
        self.ways = [[a, b, [new[i] for i in way if i in new]] for a, b, way in self.ways if a in self.keys and b in self.keys]

    def tidy(self, rest: str) -> None:
        kept = self.reach(rest)
        for k in self.keys:
            if k not in kept:
                self.notes.append(f"{k} is left out: no whole pictures lead to it")
        self.keep([self.keys[k] for k in kept] + [i for a, b, way in self.ways if a in kept and b in kept for i in way])

    def links(self) -> List[List[int]]:
        """Frames of different ways that look alike: there the mouth may change from one way to another."""
        ys, xs = np.nonzero(self.where > .5)
        cut = [f[ys.min():ys.max() + 1:3, xs.min():xs.max() + 1:3] for f in self.small]
        steps = [np.abs(cut[i] - cut[j]).mean() for _, _, way in self.ways for i, j in zip(way, way[1:])]
        near = {frozenset(p) for _, _, way in self.ways for p in zip(way, way[1:])}
        most = float(np.median(steps)) if steps else 0
        return [[i, j] for i in range(len(cut)) for j in range(i + 1, len(cut)) if frozenset((i, j)) not in near and np.abs(cut[i] - cut[j]).mean() < most]

    def sheet(self, size: int, quality: int) -> Tuple[str, Tuple[int, int]]:
        """All frames in one WebP, row by row, each with the same soft edge."""
        x0, y0, x1, y1 = self.box
        k = min(1.0, size / (x1 - x0))
        w, h = max(2, round((x1 - x0) * k)), max(2, round((y1 - y0) * k))
        across = min(len(self.frames), max(1, min(16000 // w, math.ceil(math.sqrt(len(self.frames) * h / w)))))
        out = Image.new("RGBA", (w * across, h * math.ceil(len(self.frames) / across)))
        edge = self._cell(self.mask[..., None])
        for i, f in enumerate(self.frames):
            cell = np.concatenate([f[..., :3], f[..., 3:] * edge], 2)
            out.paste(Image.fromarray(sized(cell, w, h).clip(0, 255).round().astype("u1"), "RGBA"), (i % across * w, i // across * h))
        b = packed(out, quality)
        return "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode("ascii"), (w, h)

    def write(self, rig: Dict[str, Any], name: str, size: int, quality: int) -> Dict[str, Any]:
        url, cell = self.sheet(size, quality)
        rig["images"][f"strip-{name}"] = url
        x0, y0, x1, y1 = self.box
        return {"sheet": f"strip-{name}", "cell": list(cell), "count": len(self.frames), "at": [x0, y0, x1 - x0, y1 - y0], "keys": self.keys, "ways": self.ways}

    def show(self, folder: Path, name: str) -> None:
        folder.mkdir(parents=True, exist_ok=True)
        for i, f in enumerate(self.frames):
            Image.fromarray(f[..., :3].round().astype("u1")).save(folder / f"{name}-{i:02}.png")


def mouth(layers: lay.Layers, drawer: Any, say: Callable[[str], None]) -> Optional[Tuple[Strip, Dict[str, Any]]]:
    takes = layers.named("mouth", lay.MOUTHS)
    if not takes or not layers.face.get("mouth"):
        return None
    mask = lay.drawn if layers.face.get("drawn") else lay.mouth_mask                 # the folds in a photographed cheek would flash; a drawing has none
    strip = Strip(layers, takes, mask(layers, list(takes.values())), "shut", drawer, say)
    say(f"mouth: {', '.join(strip.keys)}; the networks see {strip.net[0]} x {strip.net[1]}")
    for a, b in ways_of(list(strip.keys)):
        strip.draw(a, b, TORN)
    lost = [k for k in strip.keys if k not in strip.reach("shut")]
    for k in lost:                                                                   # what the usual ways do not reach may be near something else
        for other in strip.reach("shut"):
            if (other, k) not in ways_of(list(strip.keys)) and strip.draw(other, k, TORN):
                break
    if strip.ways and strip.reach("shut") == ["shut"]:
        strip.leap("shut", list(takes))
    lost = [k for k in strip.keys if k not in strip.reach("shut")]
    for a, b in ways_of(list(strip.keys)):
        if a in lost or b in lost:
            strip.cut(a, b)
    part_way(strip, layers, takes)
    strip.tidy("shut")
    for clear in ("open", "round"):                                                  # the clear one cannot be reached: then its calm stop is the shape
        if clear + "Mid" in strip.keys and clear not in strip.keys:
            strip.keys[clear] = strip.keys.pop(clear + "Mid")
            strip.ways = [[clear if k == clear + "Mid" else k for k in way[:2]] + [way[2]] for way in strip.ways]
    return strip, {"links": strip.links()}


def part_way(strip: Strip, layers: lay.Layers, takes: Dict[str, Any]) -> None:
    """A drawn "oh" that opens nearly as far as the "ah" pops out of calm talk: then the way to it ends early, at the last frame that is small
    enough."""
    def gap(key: str) -> float:
        m = layers.face["mouth"] if key == "shut" else layers.about[takes[key]].get("mouth") or {}
        return float(np.hypot(*np.subtract(m["top"], m["bottom"]))) if m.get("top") and m.get("bottom") else 0.0

    to = [n for n, (_, b, _) in enumerate(strip.ways) if b == "round"]
    most = gap("open") * ROUND_MOST if "open" in takes else 0
    if len(to) != 1 or not most or gap("round") <= most:
        return
    a, b, way = strip.ways[to[0]]
    last = n = len(way) - 1
    while n > 1 and gap(a) + (gap("round") - gap(a)) * n / last > most:
        n -= 1
    strip.ways[to[0]], strip.keys["round"] = [a, b, way[:n + 1]], way[n]
    strip.notes.append(f"round opens nearly as far as open: only {n} of {last} steps of the way to it are used")


def lids(layers: lay.Layers, drawer: Any, say: Callable[[str], None]) -> Optional[Tuple[Strip, Dict[str, Any]]]:
    takes = layers.named("eyes", lay.LIDS)
    if "down" not in takes:
        return None
    strip = Strip(layers, takes, lay.drawn(layers, list(takes.values())), "up", drawer, say)
    say(f"lids: {', '.join(strip.keys)}; the networks see {strip.net[0]} x {strip.net[1]}")
    halves = [("up", "half"), ("half", "down")] if "half" in takes else [("up", "down")]
    # Half way through a lid every network lets the iris shine through; a quarter and three quarters are clean. So the middle is never taken. And
    # RIFE before FILM, which moves the iris instead of covering it.
    for a, b in halves:
        if not strip.draw(a, b, {"film": LIDS, "rife": LIDS}, ("rife", "film"), (0, 2)):
            strip.ways.append([a, b, [strip.keys[a], strip.keys[b]]])                # better a lid that jumps than one that melts
    strip.keep([i for _, _, way in strip.ways for i in way])
    return strip, {}


def mood(layers: lay.Layers, name: str, drawer: Any, say: Callable[[str], None], steps: str = "", small: Tuple[str, ...] = ()) -> Optional[Tuple[Strip, Dict[str, Any]]]:
    """A look as frames, from the resting face over a quiet laugh, when there is one, to the whole look: so teeth do not fade in through lips.
    Where even that is torn, one of the `small` open mouths of the speech lies between: solid dark lips cannot open on a row of teeth in one go."""
    takes = {k: ("looks", k) for k in ((["laugh"] if name == "happy" else []) + [name]) if ("looks", k) in layers.flat}
    if name not in takes:
        return None
    if steps:
        takes = {steps: layers.named("mouth", lay.MOUTHS).get(steps, ("mouth", steps)), **takes}   # `ajar` is called `small` in a character
    strip = Strip(layers, takes, lay.drawn(layers, list(takes.values())), "rest", drawer, say)
    say(f"{name}: {', '.join(strip.keys)}; the networks see {strip.net[0]} x {strip.net[1]}")
    line = ["rest", *takes]
    torn_ways = [(a, b) for a, b in zip(line, line[1:]) if not strip.draw(a, b, TORN)]
    # A mouth between helps on the way from rest only. What is torn behind that, such as teeth that part, is one step either way.
    first = [w for w in torn_ways if w in list(zip(line, line[1:]))[:2 if steps else 1]]
    if first and steps:
        return None
    for key in small if first else ():
        got = mood(layers, name, drawer, say, key)
        if got:
            return got
    for a, b in torn_ways:
        strip.cut(a, b)
    strip.tidy("rest")
    return (strip, {}) if name in strip.keys else None


class Counted:
    """A drawer that says how many ways are behind it: before each picture it is asked for, and after each way."""

    def __init__(self, drawer: Any, tell: Callable[[int], None]):
        self.drawer, self.ways, self.tell, self.done = drawer, drawer.ways, tell, 0

    def between(self, a: np.ndarray, b: np.ndarray, by: str) -> List[np.ndarray]:
        self.tell(self.done)
        return self.drawer.between(a, b, by)

    def middle(self, a: np.ndarray, b: np.ndarray) -> np.ndarray:
        return self.drawer.middle(a, b)

    def way_done(self) -> None:
        self.done += 1
        self.tell(self.done)


def make(rigs: List[Dict[str, Any]], drawer: Any, size: int = 0, quality: int = 0, moods: Tuple[str, ...] = ("happy",), keep: bool = False,
         frames: Optional[str] = None, say: Callable[[str], None] = lambda t: None,
         step: Callable[[int, int], None] = lambda done, count: None) -> Tuple[Dict[str, Any], List[str]]:
    """The first of these characters with strips, from the takes of all of them (builds of the same picture). And what is worth knowing."""
    layers, rig, notes, made = lay.Layers(rigs), copy.deepcopy(rigs[0]), [], {}
    # How many ways there are to draw, for whoever watches: step(done, count), before the first and after each.
    lips, eyes = layers.named("mouth", lay.MOUTHS), layers.named("eyes", lay.LIDS)
    count = len(ways_of(["shut", *lips])) * bool(lips) + (2 if "half" in eyes else 1) * ("down" in eyes) + sum((1 + (m == "happy" and ("looks", "laugh") in layers.flat)) * (("looks", m) in layers.flat) for m in moods)
    drawer = Counted(drawer, lambda done: step(min(done, count), count))
    step(0, count)
    # Dots for each unit of the character, on a stage that shows what its focus says.
    dots = SHOWN / max(1.0, float((rig.get("focus") or {}).get("w") or max(rig["size"])))
    face = lay.face_of(rig)["face"]
    # The looks of the other builds come along: one that gets no strip stays a picture of its own.
    for other in rigs[1:]:
        for look, take in (lay.takes_of(other).get("looks") or {}).items():
            looks = face.setdefault("takes", {}).setdefault("looks", {})
            if look not in looks:
                looks[look] = {**take, "image": f"look-{look}"}
                rig["images"][f"look-{look}"] = other["images"][take["image"]]
    small: Tuple[str, ...] = ()
    for name, job in [("mouth", mouth), ("lids", lids)] + [(m, lambda *a, m=m: mood(a[0], m, *a[1:], small=small)) for m in moods]:
        got = job(layers, drawer, say)
        if name == "mouth" and got:  # what the closed lips open to without a leap
            small = tuple(b for a, b, way in got[0].ways if a == "shut" and len(way) > 2) + (("smile",) if ("mouth", "smile") in layers.flat else ())
            small += tuple(k for k in ("teeth", "wide") if k in got[0].keys and k not in small)     # shut teeth become a grin, which lips alone do not
        if got and len(got[0].frames) > 1:
            strip, more = got
            made[name] = {**strip.write(rig, name, size or round((strip.box[2] - strip.box[0]) * dots * (SOFT if name in moods else SHARP)), quality), **more}
            notes += [f"{name}: {n}" for n in strip.notes] + [f"{name}: {len(strip.frames)} frames, {len(rig['images']['strip-' + name]) / 1000:.0f} kB"]
            if frames:
                strip.show(Path(frames), name)
        elif got:
            notes += [f"{name}: {n}" for n in got[0].notes]
    if not made:
        raise ValueError("this character has no takes to make strips of")
    face["strips"] = made
    if not keep:
        gone = {"mouth": "mouth", "lids": "eyes"}
        for name, group in gone.items():
            for take in ((face.get("takes") or {}).pop(group, None) or {}).values() if name in made else []:
                if not any(t.get("image") == take["image"] for g in (face.get("takes") or {}).values() for t in g.values()):
                    rig["images"].pop(take["image"], None)
        for name in [m for m in moods if m in made]:
            for look in (name, "laugh"):
                take = ((face.get("takes") or {}).get("looks") or {}).pop(look, None)
                if take:
                    rig["images"].pop(take["image"], None)
        lighter(rig, quality)
    return rig, notes


def lighter(rig: Dict[str, Any], quality: int = 0) -> None:
    """The takes that stay, turns and other moods, by the same rule for the quality as the sheets; one that would not get smaller is left alone."""
    for name in {t["image"] for g in (lay.takes_of(rig) or {}).values() for t in g.values()}:
        head, data = rig["images"][name].split(",", 1)
        if ";base64" in head:
            new = base64.b64encode(packed(Image.open(io.BytesIO(base64.b64decode(data))).convert("RGBA"), quality).getvalue()).decode("ascii")
            if len(new) < len(data):
                rig["images"][name] = "data:image/webp;base64," + new
