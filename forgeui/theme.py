"""Make a theme from one colour: a dark and a light one that belong together.

    python -m forgeui theme --from '#c2410c' --name "Acme" --out static/ui-theme/adapters/acme.css
    python -m forgeui theme --from '#c2410c' --accent '#0f766e' --black --corners sharp

Every token of the contract is worked out from the brand colour in OKLCH (even steps for the eye) with the recipe in
theme_recipe.json. Where a colour has to be readable on another, its lightness is moved until the contrast
is there; its hue stays. The brand colour itself is the primary button wherever a label can be read on it.

The file is an ordinary theme, like docs/theme-template.css: load it after ui-theme.css, and tell ui-theme.js about
it with the attribute the command prints. In an app with a forgeui.json, name the file under "extra_files":
head_html_from_manifest() then writes both, and "themes" and "default" in "settings" may name its themes.

The page specimen/brand.html does the same with a colour picker or a logo, and shows the result; the part
`colour` lets the people who use an app do it for themselves."""

from __future__ import annotations

import json
import math
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

RGB = Tuple[float, float, float]
RECIPE = json.loads((Path(__file__).with_name("theme_recipe.json")).read_text(encoding="utf-8"))
SURFACES = ["surface-0", "surface-1", "surface-2", "surface-3", "surface-4", "surface-sunken", "glass-3"]
STEP = 0.004            # how far a lightness moves at a time


# ---- colours: 0 to 255 for each channel, OKLCH after Bjorn Ottosson's definition ----

def parse_hex(text: str) -> RGB:
    m = re.fullmatch(r"#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})", text.strip())
    if not m:
        raise ValueError(f"{text!r} is not a colour like #c2410c")
    h = m[1] if len(m[1]) == 6 else "".join(c * 2 for c in m[1])
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def _linear(c: float) -> float:
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def to_oklch(rgb: RGB) -> RGB:
    r, g, b = (_linear(c) for c in rgb)
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s
    bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    return 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, math.hypot(a, bb), math.degrees(math.atan2(bb, a)) % 360


def _channels(lightness: float, chroma: float, hue: float) -> List[float]:
    a, b = chroma * math.cos(math.radians(hue)), chroma * math.sin(math.radians(hue))
    l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (lightness - 0.0894841775 * a - 1.2914855480 * b) ** 3
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
            -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]


def from_oklch(lightness: float, chroma: float, hue: float) -> RGB:
    """The nearest colour a screen has: too much chroma is taken back, lightness and hue stay."""
    low, high = 0.0, chroma
    fits = lambda c: all(-0.0005 <= v <= 1.0005 for v in _channels(lightness, c, hue))  # noqa: E731
    if fits(chroma):
        low = chroma
    else:
        for _ in range(18):
            middle = (low + high) / 2
            if fits(middle):
                low = middle
            else:
                high = middle
    out = []
    for v in _channels(lightness, low, hue):
        v = min(1.0, max(0.0, v))
        out.append(math.floor((12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055) * 255 + 0.5))
    return tuple(out)  # type: ignore[return-value]


def luminance(rgb: RGB) -> float:
    r, g, b = (_linear(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: RGB, b: RGB) -> float:
    x, y = luminance(a), luminance(b)
    return (max(x, y) + 0.05) / (min(x, y) + 0.05)


def over(colour: RGB, alpha: float, ground: RGB) -> RGB:
    return tuple(math.floor(c * alpha + g * (1 - alpha) + 0.5) for c, g in zip(colour, ground))  # type: ignore[return-value]


def _hsl_hue(rgb: RGB) -> float:
    r, g, b = rgb
    top, low = max(rgb), min(rgb)
    if top == low:
        return 0.0
    d = top - low
    h = (g - b) / d % 6 if top == r else (b - r) / d + 2 if top == g else (r - g) / d + 4
    return h * 60


def _apart(a: float, b: float) -> float:
    d = abs(a - b) % 360
    return min(d, 360 - d)


def _number(v: float) -> str:
    return ("%.3f" % v).rstrip("0").rstrip(".").replace("0.", ".", 1) or "0"


# ---- the recipe ----

class _Maker:
    def __init__(self, brand: RGB, light: bool, second: Optional[RGB], black: bool, corners: str):
        self.light, self.brand, self.corners = light, brand, corners
        self.other = RECIPE["black"] if black and not light else {}
        self.L, self.C, self.H = to_oklch(brand)
        self.grey = self.C < 0.03                                   # a black, white or grey brand
        self.tint = min(0.012, 0.08 * self.C) if light else min(0.021, 0.14 * self.C)
        self.second_scale = 1.0
        if second:
            _, chroma, self.S = to_oklch(second)
            self.second_scale = min(1.3, chroma / 0.11)
        else:                                                       # teal beside most colours, amber beside teal and green
            self.S = 78.0 if not self.grey and _apart(self.H, 188) < 48 else 188.0
        self.K = self.H if 250 <= self.H <= 330 and not self.grey else 292.0
        self.D = float(RECIPE["danger_hues"][0])
        self.colours: Dict[str, Tuple[RGB, float]] = {}
        self.css: Dict[str, str] = {}

    def hue(self, name: str, lightness: float) -> float:
        if name == "b":
            # Yellow goes towards brown as it gets darker, not towards olive.
            if 74 <= self.H <= 118:
                return self.H - (self.H - 72) * 0.75 * min(1.0, max(0.0, (0.80 - lightness) / 0.22))
            return self.H
        return {"s": self.S, "k": self.K, "d": self.D}[name] if name in "skd" else float(name)

    def lightness(self, text: str) -> float:
        value = float(text.rstrip("+"))
        return max(value, min(self.L, 0.87) + value - 0.77) if text.endswith("+") and not self.grey else value

    def chroma(self, text: str, hue: str) -> float:
        value = float(text[1:]) * (self.tint if text[0] == "n" else self.C) if text[0] in "nb" else float(text)
        return value * self.second_scale if hue == "s" else value

    def flat(self, name: str) -> RGB:
        """A ground as it is seen: a clear one lies on what it is used on."""
        if name == "white":
            return (255, 255, 255)
        colour, alpha = self.colours[name]
        if alpha == 1:
            return colour
        return over(colour, alpha, self.flat("surface-0" if name in ("glass-3", "canvas-mask") else "surface-2"))

    def solve(self, lightness: float, chroma: float, hue: str, floors: List[Tuple[float, str]], alpha: float = 1.0) -> RGB:
        """Move the lightness away from the grounds until every contrast is there."""
        at = lambda v: from_oklch(v, chroma, self.hue(hue, v))  # noqa: E731
        colour = at(lightness)
        for floor, name in floors:
            ground = self.flat(name)
            way = STEP if luminance(ground) < 0.18 else -STEP
            while contrast(colour, ground) < floor + 0.03 and 0 < lightness < 1:
                lightness = min(1.0, max(0.0, lightness + way))
                colour = at(lightness)
        return colour

    def ink(self) -> RGB:
        return from_oklch(0.19, min(0.045, self.C * 0.4), self.hue("b", 0.19))

    def label(self, names: List[str]) -> RGB:
        """White where it can be read on all of them, else the dark ink, else black."""
        for colour in ((255, 255, 255), self.ink(), (0, 0, 0)):
            if all(contrast(colour, self.flat(n)) >= 4.53 for n in names):
                return colour
        raise ValueError(f"no label can be read on {names}")

    def accent(self) -> None:
        ground, white = self.flat("surface-1"), (255, 255, 255)
        # Seen on the page, and in the dark not much weaker than what is switched on (the link colour).
        need = 3.03 if self.light else 0.36 * contrast(self.flat("text-link"), ground)
        at = lambda v: from_oklch(v, self.C, self.hue("b", v))  # noqa: E731
        lightness, colour = self.L, self.brand
        if self.grey:
            lightness = min(lightness, 0.40) if self.light else max(lightness, 0.90)
            colour = at(lightness)
        elif contrast(colour, ground) < need:                       # lost on the page
            if self.light:
                while contrast(colour, white) < 4.7:
                    lightness -= STEP
                    colour = at(lightness)
            else:
                while contrast(colour, ground) < need:
                    lightness += STEP
                    colour = at(lightness)
        while contrast(colour, white) < 4.53 and contrast(colour, self.ink()) < 4.7:     # between the two labels
            lightness -= STEP
            colour = at(lightness)
        dark_label = contrast(colour, white) < 4.53
        lighter = at(min(0.97, lightness + 0.035))
        if dark_label:
            steps = [lighter, at(lightness - 0.04)]
            ink, down = self.ink(), lightness - 0.04
            while contrast(steps[1], ink) < 4.6 and down < lightness:
                down += STEP
                steps[1] = at(down)
        elif contrast(lighter, white) >= 4.6 and not self.light:
            steps = [lighter, at(lightness - 0.05)]
        else:
            steps = [at(lightness - 0.045), at(lightness - 0.09)]
        for name, value in zip(("accent", "accent-hover", "accent-pressed"), (colour, *steps)):
            self.colours[name] = (value, 1.0)
        if not self.grey:                                           # Delete must not look like Save
            rules = [cell.split() for cell in next(r for r in RECIPE["rows"] if r[0] == "danger")[1:3]]     # one hue for both themes
            for hue in RECIPE["danger_hues"]:
                if all(_apart(_hsl_hue(from_oklch(float(l), float(c), hue)), _hsl_hue(own)) >= 32
                       for l, c, _ in rules for own in (self.brand, colour)):
                    self.D = float(hue)
                    break

    def chart(self) -> List[float]:
        """Hues for charts, without the two nearest to the brand's and the second colour's."""
        hues = list(RECIPE["chart_hues"])
        for own in ([] if self.grey else [self.H]) + [self.S]:
            hues.remove(min(hues, key=lambda h: _apart(h, own)))
        return hues

    def write(self, name: str) -> str:
        colour, alpha = self.colours[name]
        return "#%02x%02x%02x" % colour if alpha == 1 else "rgba(%d,%d,%d,%s)" % (*colour, _number(alpha))

    def fill(self, m: "re.Match[str]") -> str:
        name, _, alpha = (p.strip() for p in m[1].partition("/"))
        if name.endswith(" rgb"):
            return "%d,%d,%d" % self.colours[name[:-4]][0]
        return "rgba(%d,%d,%d,%s)" % (*self.colours[name][0], _number(float(alpha)))

    def make(self) -> Dict[str, str]:
        for name, *cells in RECIPE["rows"]:
            rule = self.other.get(name) or cells[1 if self.light else 0]
            floors = self.floors(cells[2]) if len(cells) > 2 else []
            if name == "accent":
                self.accent()
            elif rule.startswith("= "):
                source, _, alpha = (p.strip() for p in rule[2:].partition("/"))
                self.colours[name] = (self.colours[source][0], float(alpha)) if alpha else self.colours[source]
            elif rule.startswith("label "):
                self.colours[name] = (self.label(rule.split()[1:]), 1.0)
            elif rule.startswith("cat "):
                hue = self.chart()[int(rule[4:]) - 1]
                self.colours[name] = (self.solve(0.50 if self.light else 0.78, 0.125, str(hue), floors), 1.0)
            elif re.match(r"^[.\d]+\+? [nb.\d]+ [\w.]+( / [.\d]+)?$", rule):
                look, _, alpha = rule.partition(" / ")
                lightness, chroma, hue = look.split()
                self.colours[name] = (self.solve(self.lightness(lightness), self.chroma(chroma, hue), hue, floors), float(alpha or 1))
            elif name not in self.colours:
                self.css[name] = re.sub(r"\{([^}]*)\}", self.fill, rule)
                continue
            self.css[name] = self.write(name)
        for name in RECIPE["not_tokens"]:
            del self.css[name]
        self.css.update(RECIPE["corners"][self.corners])
        return self.css

    def floors(self, text: str) -> List[Tuple[float, str]]:
        text, _, mode = (p.strip() for p in text.partition("|"))
        if mode and (mode == "light") != self.light:
            return []
        out = []
        for part in text.split(","):
            floor, *names = part.split()
            out += [(float(floor), n) for name in names for n in (SURFACES if name == "all" else [name])]
        return out


def tokens(brand: str, light: bool = False, second: Optional[str] = None, black: bool = False, corners: str = "normal") -> Dict[str, str]:
    """Every token of a theme made from ``brand``, by name without the dashes. ``black``: the dark one on
    true black, for OLED screens. ``corners``: sharp, normal or soft."""
    return _Maker(parse_hex(brand), light, parse_hex(second) if second else None, black, corners).make()


def slug_of(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "brand"


def pair(brand: str, name: str = "Brand", second: Optional[str] = None, only: Optional[str] = None,
         black: bool = False, corners: str = "normal") -> List[dict]:
    """The themes as records: slug, name, ground, themeColor, swatch and tokens."""
    slug, out = slug_of(name), []
    for ground in ("dark", "light"):
        if only and only != ground:
            continue
        values = tokens(brand, ground == "light", second, black, corners)
        own = ground == "light" and not only
        out.append({"slug": slug + ("-light" if own else ""), "name": name + (" Light" if own else ""), "family": slug,
                    "ground": "oled" if black and ground == "dark" else ground, "themeColor": values["surface-0"], "swatch": values["accent"], "tokens": values})
    return out


def own_attribute(themes: List[dict]) -> str:
    """What ui-theme.js has to know before the first paint: the value of data-own-themes."""
    return "; ".join("|".join(t[k] for k in ("slug", "name", "ground", "themeColor", "swatch", "family")) for t in themes)


def css(themes: List[dict], brand: str, second: Optional[str] = None) -> str:
    said = brand + (f" and {second}" if second else "")
    out = [f"/* {themes[0]['name']}: made from {said} by `python -m forgeui theme`. Load it after ui-theme.css.\n"
           f"   data-own-themes: {own_attribute(themes)} */"]
    for t in themes:
        body = "\n".join(f"  --{k}: {v};" for k, v in t["tokens"].items())
        out.append(f'[data-palette="{t["slug"]}"] {{\n  color-scheme: {"light only" if t["ground"] == "light" else "dark"};\n{body}\n}}')
    return "\n\n".join(out) + "\n"


def read_own(text: str) -> str:
    """The data-own-themes line of a file this module wrote; '' when it has none."""
    m = re.search(r"data-own-themes: (.*?) \*/", text)
    return m[1] if m else ""


def own_slugs(attribute: str) -> List[str]:
    return [part.split("|")[0].strip() for part in attribute.split(";") if part.strip()]


def build_parser(p) -> None:
    p.add_argument("--from", dest="brand", required=True, metavar="COLOUR", help="the brand colour, e.g. '#c2410c'")
    p.add_argument("--accent", metavar="COLOUR", help="a second colour (default: one that goes with the first)")
    p.add_argument("--name", default="Brand", help="what the theme is called; the light one gets \"Light\" added")
    p.add_argument("--only", choices=("dark", "light"), help="only one of the two")
    p.add_argument("--black", action="store_true", help="the dark theme on true black, for OLED screens")
    p.add_argument("--corners", choices=tuple(RECIPE["corners"]), default="normal", help="the shape of buttons, cards and windows")
    p.add_argument("--out", metavar="FILE", help="write the stylesheet here (default: print it)")


def run(brand: str, accent: Optional[str], name: str, only: Optional[str], out: Optional[str],
        black: bool = False, corners: str = "normal") -> int:
    try:
        themes = pair(brand, name, accent, only, black, corners)
    except ValueError as e:
        print(f"theme: {e}", file=sys.stderr)
        return 2
    text = css(themes, brand, accent)
    if not out:
        print(text, end="")
        return 0
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    Path(out).write_text(text, encoding="utf-8")
    print(f"wrote {out}: {', '.join(t['slug'] for t in themes)}")
    print("Load it after ui-theme.css, and add to the ui-theme.js tag:")
    print(f'  data-own-themes="{own_attribute(themes)}"')
    return 0
