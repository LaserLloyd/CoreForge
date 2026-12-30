"""The app's icon from its first letter and its colour: /icon.svg, and PNG files for phones. No library, no font:
the letters are drawn here as lines and curves, on a grid 4 wide and 6 high."""

from __future__ import annotations

import functools
import math
import re
import struct
import zlib

from . import theme

LETTERS = {
    "A": "M0 6L2 0L4 6M.7 4L3.3 4", "B": "M0 2.9L2.1 2.9Q3.7 2.9 3.7 1.45Q3.7 0 2.1 0L0 0L0 6L2.3 6Q4 6 4 4.45Q4 2.9 2.1 2.9",
    "C": "M3.9 1.2Q3.3 0 2.1 0Q0 0 0 3Q0 6 2.1 6Q3.3 6 3.9 4.8", "D": "M0 0L0 6L1.5 6Q4 6 4 3Q4 0 1.5 0L0 0",
    "E": "M3.6 0L0 0L0 6L3.6 6M0 2.9L3 2.9", "F": "M3.6 0L0 0L0 6M0 2.9L3 2.9",
    "G": "M3.9 1.2Q3.3 0 2.1 0Q0 0 0 3Q0 6 2.1 6Q4 6 4 3.3L2.3 3.3", "H": "M0 0L0 6M4 0L4 6M0 3L4 3", "I": "M2 0L2 6",
    "J": "M3.4 0L3.4 4.2Q3.4 6 1.7 6Q.3 6 0 4.7", "K": "M0 0L0 6M3.8 0L0 3.7M1.4 2.4L4 6", "L": "M0 0L0 6L3.6 6",
    "M": "M0 6L0 0L2.3 3.6L4.6 0L4.6 6", "N": "M0 6L0 0L4 6L4 0", "O": "M2 0Q0 0 0 3Q0 6 2 6Q4 6 4 3Q4 0 2 0",
    "P": "M0 6L0 0L2.2 0Q4 0 4 1.75Q4 3.5 2.2 3.5L0 3.5", "Q": "M2 0Q0 0 0 3Q0 6 2 6Q4 6 4 3Q4 0 2 0M2.5 4.3L4 6.2",
    "R": "M0 6L0 0L2.2 0Q4 0 4 1.7Q4 3.4 2.2 3.4L0 3.4M2 3.4L4 6", "S": "M3.7 1.2Q3.2 0 2 0Q.2 0 .2 1.5Q.2 2.7 2 3Q3.9 3.3 3.9 4.5Q3.9 6 2 6Q.6 6 0 4.8",
    "T": "M0 0L4 0M2 0L2 6", "U": "M0 0L0 3.9Q0 6 2 6Q4 6 4 3.9L4 0", "V": "M0 0L2 6L4 0", "W": "M0 0L1.3 6L2.6 1.4L3.9 6L5.2 0",
    "X": "M0 0L4 6M4 0L0 6", "Y": "M0 0L2 3L4 0M2 3L2 6", "Z": "M0 0L4 0L0 6L4 6",
    "0": "M2 0Q0 0 0 3Q0 6 2 6Q4 6 4 3Q4 0 2 0", "1": "M.8 1.2L2.2 0L2.2 6", "2": "M.2 1.5Q.4 0 2 0Q3.8 0 3.8 1.7Q3.8 2.9 2.4 4.1L.2 6L4 6",
    "3": "M.3 .9Q.8 0 2 0Q3.6 0 3.6 1.4Q3.6 2.8 1.8 2.8Q4 2.8 4 4.4Q4 6 2 6Q.6 6 0 5", "4": "M3 6L3 0L0 4.2L4 4.2",
    "5": "M3.6 0L.6 0L.3 2.7Q1 2.2 2 2.2Q4 2.2 4 4.1Q4 6 2 6Q.6 6 0 5", "6": "M3.5 .8Q3.1 0 2.1 0Q0 0 0 3.8Q0 6 2 6Q4 6 4 4.1Q4 2.4 2.1 2.4Q.4 2.4 0 3.8",
    "7": "M0 0L4 0L1.4 6", "8": "M2 2.8Q.3 2.8 .3 1.4Q.3 0 2 0Q3.7 0 3.7 1.4Q3.7 2.8 2 2.8Q0 2.8 0 4.4Q0 6 2 6Q4 6 4 4.4Q4 2.8 2 2.8",
    "9": "M.5 5.2Q.9 6 1.9 6Q4 6 4 2.2Q4 0 2 0Q0 0 0 1.9Q0 3.6 1.9 3.6Q3.6 3.6 4 2.2",
}
ANY = "M2 1Q0 1 0 3Q0 5 2 5Q4 5 4 3Q4 1 2 1"          # a ring, for every other alphabet
THICK = 0.98                                           # of a line, on the same grid
HIGH = 0.44                                            # of the icon


def lines(letter):
    """The letter as short straight pieces: [((x, y), (x, y)), ...]"""
    out, at = [], (0.0, 0.0)
    for kind, text in re.findall(r"([MLQ])([^MLQ]*)", LETTERS.get(letter.upper(), ANY)):
        n = [float(v) for v in re.findall(r"\d*\.?\d+", text)]
        if kind == "L":
            out.append((at, (n[0], n[1])))
        elif kind == "Q":
            before = at
            for i in range(1, 11):
                t = i / 10
                here = tuple((1 - t) ** 2 * at[k] + 2 * t * (1 - t) * n[k] + t * t * n[2 + k] for k in (0, 1))
                out.append((before, here))
                before = here
        at = (n[-2], n[-1])
    return out


def look(colour):
    """Top and bottom of the ground, and the colour of the letter on it."""
    rgb = theme.parse_hex(colour)
    ink = (255, 255, 255) if theme.contrast(rgb, (255, 255, 255)) >= 3 else (20, 22, 26)
    return tuple(round(c + (255 - c) * 0.16) for c in rgb), rgb, ink


def svg(letter, colour):
    top, low, ink = ("#%02x%02x%02x" % tuple(map(int, c)) for c in look(colour))
    path = LETTERS.get(letter.upper(), ANY)
    x = [p[0] for line in lines(letter) for p in line]
    size = 100 * HIGH / 6
    move = f"translate({50 - (min(x) + max(x)) / 2 * size:.2f} {50 - 3 * size:.2f}) scale({size:.3f})"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="{top}"/>'
            f'<stop offset="1" stop-color="{low}"/></linearGradient></defs><rect width="100" height="100" rx="23" fill="url(#g)"/>'
            f'<path d="{path}" transform="{move}" fill="none" stroke="{ink}" stroke-width="{THICK}" stroke-linecap="round" stroke-linejoin="round"/></svg>').encode()


@functools.lru_cache(maxsize=8)
def png(letter, colour, size, full):
    """`full`: the ground goes to the edges, for phones that cut the shape themselves."""
    top, low, ink = look(colour)
    unit = size * (HIGH if not full else HIGH * 0.92) / 6
    parts = lines(letter)
    xs = [p[0] for line in parts for p in line]
    left, high = size / 2 - (min(xs) + max(xs)) / 2 * unit, size / 2 - 3 * unit
    parts = [(left + a[0] * unit, high + a[1] * unit, (b[0] - a[0]) * unit, (b[1] - a[1]) * unit) for a, b in parts]
    half, corner = THICK * unit / 2, 0.23 * size
    x0, x1 = int(left + min(xs) * unit - half - 1), int(left + max(xs) * unit + half + 2)
    rows = []
    for y in range(size):
        t = y / size
        ground = tuple(round(a + (b - a) * t) for a, b in zip(top, low))
        row = bytearray(bytes((*ground, 255)) * size)
        near = [p for p in parts if min(p[1], p[1] + p[3]) - half - 1 < y + 0.5 < max(p[1], p[1] + p[3]) + half + 1]
        for x in range(x0, x1) if near else ():
            best = min(gap(x + 0.5, y + 0.5, *p) for p in near)
            much = min(1.0, max(0.0, half - best + 0.5))
            if much:
                row[x * 4:x * 4 + 3] = bytes(round(g + (i - g) * much) for g, i in zip(ground, ink))
        if not full and min(y, size - 1 - y) < corner:
            dy = corner - min(y, size - 1 - y) - 0.5
            for x in range(int(corner) + 1):
                far = math.hypot(max(0, corner - x - 0.5), dy)
                alpha = round(255 * min(1.0, max(0.0, corner - far + 0.5)))
                row[x * 4 + 3] = row[(size - 1 - x) * 4 + 3] = alpha
        rows.append(b"\0" + row)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(b"".join(rows), 9)) + chunk(b"IEND", b"")


def gap(px, py, x, y, dx, dy):
    """How far a point is from a line."""
    t = min(1.0, max(0.0, ((px - x) * dx + (py - y) * dy) / ((dx * dx + dy * dy) or 1)))
    return math.hypot(px - x - t * dx, py - y - t * dy)
