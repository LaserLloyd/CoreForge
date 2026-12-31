"""``python -m forgeui``: vendor the bundle into a repository, print head tags, find the folder.

    python -m forgeui vendor [--check] [--force] [--version X] [--source S] [--manifest M]
    python -m forgeui refresh REPO... [--source TAG] [--check]   bring other repositories up to this checkout
    python -m forgeui audit REPO...                 which app has which version, on main and on dev
    python -m forgeui new FOLDER [--name N] [--git] start an app: server, PIN lock, page, tests
    python -m forgeui new FOLDER --template NAME    ... from a whole one: chat, dashboard, inbox, tasks, tool, board (new --list)
    python -m forgeui avatar PICTURE [--out FILE]   turn one picture into a character that talks
    python -m forgeui init --dest static/ui-theme   write a starter forgeui.json
    python -m forgeui head [--manifest M] [--prefix /theme]   the <head> tags for the manifest's settings
    python -m forgeui icons PATH... [--check] [--json] [--all]   find emoji and Material names an icon replaces
    python -m forgeui path                          the folder inside the installed package
    python -m forgeui --version

The same commands run as the ``forgeui`` and ``themeforge`` console scripts.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import List, Optional

from . import __version__, bundle_version, head_html_from_manifest, static_dir
from . import audit, avatar, between, icons, new, refresh, theme, vendor


def main(argv: Optional[List[str]] = None) -> int:
    try:  # a default-codepage Windows console can otherwise choke on non-ASCII text
        sys.stdout.reconfigure(encoding="utf-8")  # type: ignore[attr-defined]
    except Exception:
        pass
    parser = argparse.ArgumentParser(prog="python -m forgeui", description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    try:
        bundle = bundle_version()
    except OSError:  # a damaged install: --help and --version still answer, and say so
        bundle = "missing"
    parser.add_argument("--version", action="version", version=f"themeforge {__version__} (bundle {bundle})")
    sub = parser.add_subparsers(dest="cmd", required=True)
    vendor.build_parser(sub.add_parser("vendor", help="copy the bundle into this repository, or check the copy",
                                       description=vendor.__doc__,
                                       formatter_class=argparse.RawDescriptionHelpFormatter))
    refresh.build_parser(sub.add_parser("refresh", help="bring the shared parts in other repositories up to this checkout",
                                        description=refresh.__doc__,
                                        formatter_class=argparse.RawDescriptionHelpFormatter))
    audit.build_parser(sub.add_parser("audit", help="which app has which version, on main and on dev",
                                      description=audit.__doc__, formatter_class=argparse.RawDescriptionHelpFormatter))
    new.build_parser(sub.add_parser("new", help="start a new app with the parts, a PIN lock and tests",
                                    description=new.__doc__, formatter_class=argparse.RawDescriptionHelpFormatter))
    avatar.build_parser(sub.add_parser("avatar", help="turn one picture into a character that talks",
                                       description=avatar.__doc__, formatter_class=argparse.RawDescriptionHelpFormatter))
    between.build_parser(sub.add_parser("between", help="draw the pictures between a character's mouths, for smooth talk",
                                        description=between.__doc__, formatter_class=argparse.RawDescriptionHelpFormatter))
    theme.build_parser(sub.add_parser("theme", help="make a dark and a light theme from a brand colour",
                                      description=theme.__doc__, formatter_class=argparse.RawDescriptionHelpFormatter))
    p = sub.add_parser("init", help="write a starter forgeui.json")
    p.add_argument("--dest", required=True, help="where the repo keeps its copy, e.g. static/ui-theme")
    p.add_argument("--manifest", default=vendor.MANIFEST_NAME)
    p.add_argument("--force", action="store_true")
    p = sub.add_parser("head", help="print the <head> tags for the manifest's settings")
    p.add_argument("--manifest", default=vendor.MANIFEST_NAME)
    p.add_argument("--prefix", default="/theme", help="the URL the folder is served under")
    icons.build_parser(sub.add_parser("icons", help="find the emoji and Material icon names the bundle's icons replace",
                                      description=icons.__doc__,
                                      formatter_class=argparse.RawDescriptionHelpFormatter))
    sub.add_parser("path", help="print the bundle folder inside the installed package")
    args = parser.parse_args(argv)

    if args.cmd == "vendor":
        return vendor.run(Path(args.manifest), source=args.source, version=args.version, check=args.check,
                          force=args.force)
    if args.cmd == "refresh":
        return refresh.run(args.repos, source=args.source, branch=args.branch, check=args.check, force=args.force,
                           as_json=args.as_json, timeout=args.timeout)
    if args.cmd == "audit":
        return audit.run(args.repos, fetch=args.fetch, as_json=args.as_json)
    if args.cmd == "theme":
        return theme.run(args.brand, args.accent, args.name, args.only, args.out, args.black, args.corners)
    if args.cmd == "new":
        return new.run(args.folder, args.name, args.git, template=args.template, show=args.list)
    if args.cmd == "icons":
        return icons.run(args.paths, folder=args.folder, check=args.check, as_json=args.as_json,
                         show_all=args.show_all)
    try:
        if args.cmd == "avatar":
            return avatar.run(args)
        if args.cmd == "between":
            return between.run(args)
        if args.cmd == "init":
            vendor.init_manifest(Path(args.manifest), args.dest, args.force)
            print(f"wrote {args.manifest}; edit it, then run: python -m forgeui vendor")
        elif args.cmd == "head":
            sys.stdout.write(head_html_from_manifest(args.manifest, prefix=args.prefix))
        elif args.cmd == "path":
            print(static_dir())
    except (vendor.VendorError, OSError, ValueError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
