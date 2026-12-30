"""``python -m forgeui audit``: which app has which ThemeForge, on its branches ``main`` and ``dev``.

    python -m forgeui audit ../app-one ../app-two        one table; reads the repositories, writes nothing
    python -m forgeui audit ../* --fetch                 ask their remotes first
    python -m forgeui audit ../app --json                the same for a program

Run it from a ThemeForge checkout: "behind" means behind that checkout. For each branch it reads what
is committed on the remote's branch (the local one where there is no remote): the version, whether a
copied file was edited there, whether the copy comes from a build that was never released ("dev build"), and what the app takes. A folder that holds no copy is left out. Exit 1
when any copy is behind or edited.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
from typing import List, Optional

from . import static_dir
from .refresh import LOCK_NAME, MANIFEST_NAME, git
from .vendor import digest

BRANCHES = ("main", "dev")


def show(repo: Path, ref: str, rel: str) -> str:
    return git(repo, "show", f"{ref}:{rel}", ok=False)


def branch(repo: Path, name: str, newest: str) -> Optional[dict]:
    """What one branch holds; None when there is no such branch or no copy on it."""
    ref = next((r for r in (f"refs/remotes/origin/{name}", f"refs/heads/{name}")
                if git(repo, "rev-parse", "--verify", "-q", r, ok=False).strip()), None)
    if ref is None:
        return None
    lock = show(repo, ref, LOCK_NAME)
    if lock:
        held = json.loads(lock)
        manifest = json.loads(show(repo, ref, MANIFEST_NAME) or "{}")
        now = f"{held['version']} {held.get('hash', '')}".strip()
        edited = [rel for rel, want in held["files"].items()
                  if digest(show(repo, ref, rel).encode("utf-8")) != want]
        found = {"version": held["version"], "commit": held.get("commit", ""), "kind": held.get("kind", ""), "edited": edited,
                 "parts": held.get("parts", []), "core": manifest.get("core")}
    else:    # a copy without a lock says its version itself
        places = [p for p in git(repo, "ls-tree", "-r", "--name-only", ref).splitlines()
                  if re.search(r"(^|/)(ui-)?theme/VERSION$", p)]
        words = show(repo, ref, places[0]).split() if places else []
        if len(words) != 3:
            return None
        now = " ".join(words[1:])
        found = {"version": words[1], "commit": "", "kind": "", "edited": [], "parts": None, "core": None}
    return {**found, "behind": now != newest}


def audit(repo: Path, newest: str, fetch: bool = False) -> Optional[dict]:
    repo = Path(repo)
    if not (repo / ".git").exists():
        return None
    if fetch:
        git(repo, "fetch", "--quiet", "origin", ok=False)
    found = {name: branch(repo, name, newest) for name in BRANCHES}
    return {"repo": repo.resolve().name, **found} if any(found.values()) else None


def cell(state: Optional[dict]) -> str:
    if state is None:
        return "-"
    marks = [m for m, on in (("behind", state["behind"]), ("dev build", state["kind"] == "dev"), (f"{len(state['edited'])} edited", state["edited"])) if on]
    return state["version"] + (f" ({', '.join(marks)})" if marks else "")


def build_parser(sub=None) -> argparse.ArgumentParser:
    parser = sub or argparse.ArgumentParser(prog="forgeui audit", description=__doc__,
                                            formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("repos", nargs="+", metavar="repository", help="folders to look at; those without a copy are left out")
    parser.add_argument("--fetch", action="store_true", help="ask the remotes first")
    parser.add_argument("--json", action="store_true", dest="as_json", help="print the report as JSON")
    return parser


def run(repos: List[str], *, fetch: bool = False, as_json: bool = False, out=print) -> int:
    newest = " ".join((static_dir() / "VERSION").read_text(encoding="utf-8").split()[1:])
    rows = [row for row in (audit(Path(r), newest, fetch) for r in repos) if row]
    if as_json:
        out(json.dumps({"newest": newest, "repos": rows}, indent=2))
    else:
        table = [["app", *BRANCHES, "takes"]]
        for row in rows:
            last = row["dev"] or row["main"]
            takes = "everything" if last["parts"] is None else ", ".join(p for p in last["parts"] if p != "core") or "the look"
            table.append([row["repo"], *(cell(row[b]) for b in BRANCHES), takes])
        wide = [max(len(line[i]) for line in table) for i in range(3)]
        out(f"This checkout: ThemeForge {newest}")
        for line in table:
            out("  ".join([*(text.ljust(w) for text, w in zip(line, wide)), line[3]]).rstrip())
    return 1 if any(row[b] and (row[b]["behind"] or row[b]["edited"]) for row in rows for b in BRANCHES) else 0


def main(argv: Optional[List[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    return run(args.repos, fetch=args.fetch, as_json=args.as_json)
