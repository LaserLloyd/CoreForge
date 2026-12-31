"""python -m forgeui between: the pictures between a character's drawn mouths, made once, so that a page only has to play them.

    python -m forgeui between character.json --out character.strips.json          two small networks on this computer (minutes)
    python -m forgeui between character.json --server http://127.0.0.1:8188        a ComfyUI server does it

A character whose face has `takes` (the same head with the mouth open, round, showing teeth, the eyes shut) gets `strips`: one sheet of
patches for the mouth and one for the lids, with the way from each shape to the next. Format: docs/BETWEEN.md.

On this computer it needs torch, numpy, scipy and pillow (`pip install "themeforge[between]"`) and two networks, which are fetched at first
use after you have seen their licenses: FILM (Google, Apache-2.0, 138 MB) and RIFE 4.25 (hzwer, MIT, 23 MB). None of it is part of
ThemeForge, and nothing else in ThemeForge needs it."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def build_parser(p: argparse.ArgumentParser) -> argparse.ArgumentParser:
    p.add_argument("character", help="a character file with takes, as the maker or `forgeui avatar` writes it")
    p.add_argument("--more", action="append", default=[], metavar="FILE", help="another build of the same picture, or a file with takes alone: they are added")
    p.add_argument("--out", help="where to write (default: beside it, .strips.json)")
    p.add_argument("--server", metavar="URL", help="let a ComfyUI server draw them, with the network in its models/frame_interpolation")
    p.add_argument("--key", default="", help="a bearer token for that server")
    p.add_argument("--size", type=int, default=420, help="how wide a patch is stored at most, in dots (420)")
    p.add_argument("--quality", type=int, default=82, help="WebP quality (82)")
    p.add_argument("--moods", default="happy", help="looks to make strips of, with commas (about 0.2 to 0.4 MB each); empty for none")
    p.add_argument("--keep-takes", action="store_true", help="keep the takes a strip replaces, for apps with an older ThemeForge")
    p.add_argument("--models", help="where the networks are kept (default: your cache folder)")
    p.add_argument("--threads", type=int, default=0, help="processor threads (default: torch decides)")
    p.add_argument("--yes", action="store_true", help="fetch the networks without asking; their licenses are printed all the same")
    p.add_argument("--frames", metavar="FOLDER", help="write every frame there as a picture too, to look at")
    return p


def run(args: argparse.Namespace) -> int:
    source = Path(args.character)
    try:
        from . import strips
    except ImportError as exc:
        print(f"between needs {exc.name}: pip install \"themeforge[between]\"", file=sys.stderr)
        return 2
    try:
        if args.server:
            from .server import Server
            drawer = Server(args.server, args.key)
        else:
            from .networks import Networks
            drawer = Networks(args.models, args.yes, args.threads)
        rigs = [json.loads(Path(f).read_text(encoding="utf-8")) for f in [source, *args.more]]
        rig, notes = strips.make(rigs, drawer, size=args.size, quality=args.quality, moods=tuple(m for m in args.moods.split(",") if m), keep=args.keep_takes,
                                 frames=args.frames, say=lambda t: print(t, flush=True))
    except (OSError, ValueError, RuntimeError) as exc:
        print(f"between: {exc}", file=sys.stderr)
        return 1
    out = Path(args.out) if args.out else source.with_suffix(".strips.json")
    out.write_text(json.dumps(rig, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for note in notes:
        print("  " + note)
    print(f"{out}  {out.stat().st_size / 1e6:.2f} MB")
    return 0
