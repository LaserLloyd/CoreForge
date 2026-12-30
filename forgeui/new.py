"""Start a new app: a small server with a PIN lock, a page made of parts, tests, and the copy of ThemeForge.

    python -m forgeui new ../my-app --name "My app"         the files
    python -m forgeui new ../my-app --name "My app" --git   ... and a repository with a dev branch, the lock file
                                                            and the directions (needs a ThemeForge checkout)
    python -m forgeui new ../my-app --template chat         a whole app to change, not the small starter
    python -m forgeui new --list                            the templates, one line each

The folder must be new or empty. Everything but the copy under web/ui-theme/ is the app's own from then on.
docs/NEW_APP.md says what is what.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Optional

from . import _with_needs, bundle_version, refresh, static_dir, vendor

HERE = Path(__file__).resolve().parent
STARTER = HERE / "starter"
TEMPLATES = HERE / "templates"


def slug_of(name: str, folder: str = "") -> str:
    """For the cookie and the offline copy, which every app on one computer shares: never the same word for two.
    A name without Latin letters takes the folder's, or a word made from the name."""
    for text in (name, folder):
        slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
        if slug:
            return slug
    return "app-" + hashlib.sha256(name.encode("utf-8")).hexdigest()[:8]


def fill(rel: str, text: str, name: str, slug: str) -> str:
    # The name goes in as each kind of file writes it.
    if rel.endswith((".webmanifest", ".json", ".toml")):
        shown = json.dumps(name, ensure_ascii=False)[1:-1]
    elif rel.endswith(".html"):
        shown = html.escape(name, quote=False)
    else:
        shown = name
    return text.replace("@@KIT@@", ".".join(bundle_version().split(".")[:2])).replace("@@SLUG@@", slug).replace("@@NAME@@", shown)


def templates() -> Dict[str, str]:
    """Their names, and the first line of each one's README after the title."""
    out = {}
    for folder in TEMPLATES.iterdir():
        if (folder / "README.md").is_file():
            out[folder.name] = (folder / "README.md").read_text(encoding="utf-8").split("\n\n")[1].replace("\n", " ")
    order = ["chat", "dashboard", "inbox", "tasks", "tool", "board"]
    return dict(sorted(out.items(), key=lambda t: order.index(t[0]) if t[0] in order else len(order)))


def sources(template: Optional[str]) -> Dict[str, Path]:
    """What a new app is made of: its path in the app, and the file it comes from."""
    def below(folder: Path) -> Dict[str, Path]:
        return {"/".join(re.sub(r"^dot-", ".", p) for p in path.relative_to(folder).parts): path
                for path in sorted(folder.rglob("*")) if path.is_file() and "__pycache__" not in path.parts}
    starter = below(STARTER)
    if not template:
        return starter
    if template not in templates():
        raise vendor.VendorError(f"no template is called {template!r}; there are {', '.join(templates())}")
    # The frame every template shares is kept once. The PIN lock is the starter's, the themes come from `forgeui theme`.
    # `refresh` keeps it up to date, so one table there says what belongs to it.
    single = {to.format("base"): HERE.parent / start for start, to in refresh.FRAME.items() if not start.endswith("/")}
    return {**{rel: path for rel, path in starter.items() if rel.startswith(".")}, **single, **below(TEMPLATES / "_base"), **below(TEMPLATES / template)}


def libraries(folder: Path, out) -> None:
    """The libraries of other people that the app's parts can use, from vendor/ of a checkout. An installed package has none:
    `refresh` brings them later, and until then texts show without their form (the part `chat` has a smaller Markdown of its own)."""
    dest = folder / "web" / "ui-theme"
    table = json.loads((dest / "files.json").read_text(encoding="utf-8"))["parts"]
    wanted = _with_needs(dest, json.loads((folder / "forgeui.json").read_text(encoding="utf-8"))["parts"])
    for library in sorted({v for part in wanted for v in table[part].get("vendor", [])}):
        if (HERE.parent / "vendor" / library).is_dir():
            shutil.copytree(HERE.parent / "vendor" / library, dest / "vendor" / library)
            (dest / "vendor" / ".gitattributes").write_bytes(b"# Other people's files stay byte for byte.\n* -text\n")
        else:
            out(f"Not here: {library}, which has a license of its own and is not in the installed package. Texts show without their form until "
                "you run forgeui new or refresh from a ThemeForge checkout (git clone).")


def create(folder: Path, name: Optional[str] = None, out=print, template: Optional[str] = None) -> Path:
    folder = Path(folder).resolve()
    if folder.exists() and (not folder.is_dir() or any(folder.iterdir())):
        raise vendor.VendorError(f"{folder} is not empty")
    name = (name or folder.name.replace("-", " ").replace("_", " ").capitalize()).strip()
    if not name or len(name) > 60 or re.search(r'[\x00-\x1f"\\]', name):
        raise vendor.VendorError("a name has 1 to 60 characters and no quotation marks or backslashes")
    for rel, path in sources(template).items():
        target = folder / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        with open(target, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(fill(rel, path.read_text(encoding="utf-8"), name, slug_of(name, folder.name)))
    if vendor.run(folder / vendor.MANIFEST_NAME, source=str(static_dir()), out=lambda _line: None):
        raise vendor.VendorError("could not copy the bundle")
    if template:
        libraries(folder, out)
    out(f"{folder.name}: written, with ThemeForge {bundle_version()} in web/ui-theme/")
    return folder


def in_git(folder: Path, checkout: Optional[Path] = None, out=print) -> int:
    def git(*args: str) -> None:
        done = subprocess.run(["git", "-C", str(folder), *args], capture_output=True, text=True, encoding="utf-8", errors="replace")
        if done.returncode:
            raise vendor.VendorError(f"git {args[0]}: {(done.stderr or done.stdout).strip()}")
    git("init", "--quiet")
    git("symbolic-ref", "HEAD", "refs/heads/dev")
    git("add", "--all")
    git("commit", "--quiet", "-m", "Start from the ThemeForge starter")
    return refresh.run([str(folder)], checkout=checkout, out=out)


def build_parser(sub=None) -> argparse.ArgumentParser:
    parser = sub or argparse.ArgumentParser(prog="forgeui new", description=__doc__,
                                            formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", nargs="?", help="where the app goes; new or empty")
    parser.add_argument("--template", metavar="NAME", help="start from a whole app: chat, dashboard, inbox, tasks, tool, board (--list shows them)")
    parser.add_argument("--list", action="store_true", help="show the templates and stop")
    parser.add_argument("--name", help="what people call it (default: from the folder)")
    parser.add_argument("--git", action="store_true", help="make a repository with a dev branch and run refresh on it")
    return parser


def run(folder: Optional[str], name: Optional[str] = None, git: bool = False, checkout: Optional[Path] = None, out=print,
        template: Optional[str] = None, show: bool = False) -> int:
    if show:
        for title, line in templates().items():
            out(f"{title:<10} {line}")
        return 0
    if not folder:
        print("error: name the folder for the app, or --list", file=sys.stderr)
        return 2
    here = checkout or Path(__file__).resolve().parents[1]
    try:
        if git and not (here / "project" / "parts.json").is_file():
            raise vendor.VendorError("--git needs a ThemeForge checkout (git clone), not an installed package; leave it out for the files alone")
        if git:       # asked first, so that nothing is left half made; outside every repository, whose own name would not count for the new one
            for who in ("GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"):
                if subprocess.run(["git", "var", who], capture_output=True, cwd=here.anchor).returncode:
                    raise vendor.VendorError("git does not know who you are: git config --global user.name and user.email, then once more")
        made = create(Path(folder), name, out, template)
        if git and in_git(made, here, out):
            out("The files are there and committed; refresh stopped as it says above.")
            return 1
    except (vendor.VendorError, OSError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    out(f"Next:\n  cd {folder}\n  python app.py" + ("" if template else " --set-pin\n  python app.py"))
    if template:
        out("Then README.md: two minutes on how to make it yours.")
    if not git:
        out("In a repository of its own, commit it on a dev branch, then: python -m forgeui refresh <the folder>")
    return 0


def main(argv: Optional[List[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    return run(args.folder, args.name, args.git, template=args.template, show=args.list)
