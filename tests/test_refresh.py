"""python -m forgeui refresh and scripts/themeforge/check.py, on small repositories made here."""

import contextlib
import datetime
import importlib.util
import io
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from forgeui import audit, refresh, vendor  # noqa: E402

spec = importlib.util.spec_from_file_location("coreforge_check", ROOT / "project" / "check.py")
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)

HAVE_GIT = (ROOT / ".git").exists() and subprocess.run(
    ["git", "-C", str(ROOT), "cat-file", "-e", "HEAD:project/parts.json"], capture_output=True).returncode == 0


@unittest.skipUnless(HAVE_GIT, "needs a git checkout of CoreForge with project/ committed")
class Refresh(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.tmp.cleanup)
        self.app = Path(self.tmp.name) / "app"
        self.app.mkdir()
        self.git("init", "--quiet", "-b", "dev")
        for key, value in (("user.name", "t"), ("user.email", "t@example.invalid"), ("commit.gpgsign", "false"),
                           ("core.autocrlf", "false")):
            self.git("config", key, value)
        self.write("README.md", "# App\n\nText.\n\n## License\n\nMIT\n")
        self.manifest()
        self.commit()
        self.origin = refresh.Origin(ROOT, "HEAD")

    def git(self, *args):
        return subprocess.run(["git", "-C", str(self.app), *args], check=True, capture_output=True, text=True).stdout

    def write(self, rel, text):
        path = self.app / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")

    def manifest(self, **changes):
        data = {"dest": "web/ui-theme", "version": "3", "adapters": [], "parts": [],
                "files": ["ui-theme.js", "ui-theme.css"], "settings": {"themes": ["glacier"], "default": "glacier"}}
        data.update(changes)
        self.write("forgeui.json", json.dumps({k: v for k, v in data.items() if v is not None}, indent=2))

    def commit(self, message="work"):
        self.git("add", "--all")
        self.git("commit", "--quiet", "-m", message)
        return self.git("rev-parse", "HEAD").strip()

    def run_it(self, **options):
        return refresh.refresh(self.app, self.origin, **options)

    def stopped(self, words, **options):
        before = self.git("rev-parse", "dev"), self.git("status", "--porcelain")
        report = self.run_it(**options)
        self.assertEqual((report["state"], words in report["why"]), ("stopped", True), report)
        self.assertEqual((self.git("rev-parse", "dev"), self.git("status", "--porcelain")), before, "left as it was")
        self.assertEqual(len(self.git("worktree", "list").splitlines()), 1, "no worktree is left behind")

    def test_libraries_of_others_come_with_the_part_that_uses_them(self):
        self.origin.source.manifest["parts"]["waits"]["vendor"] = ["headaudio"]
        self.addCleanup(self.origin.source.manifest["parts"]["waits"].pop, "vendor")
        self.manifest(parts=["waits"])
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertTrue((self.app / "web/ui-theme/vendor/headaudio/LICENSE").is_file())
        self.assertEqual(check.problems(self.app), [])
        first = (self.app / "docs/UI.md").read_text(encoding="utf-8").splitlines()[0]
        self.assertNotIn("headaudio", first, "a new page is named after the app, not after a library")
        self.manifest(parts=["waits"], vendor=[])
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertFalse((self.app / "web/ui-theme/vendor/headaudio/LICENSE").exists())

    def test_the_frame_of_a_template_comes_along(self):
        self.manifest(frame="base")
        self.write("base/server.py", self.origin.own["forgeui/templates/_base/base/server.py"].decode("utf-8"))
        self.write("base/mine.py", "# the app's own\n")
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        lock = json.loads((self.app / "forgeui.lock.json").read_text(encoding="utf-8"))["files"]
        for rel in ("base/pinlock.py", "base/theme.py", "base/theme_recipe.json", "base/web/shell.js", "tests/test_base.py"):
            self.assertIn(rel, lock)
        self.assertNotIn("base/mine.py", lock)
        self.assertEqual(check.problems(self.app), [])

        self.origin.own["forgeui/templates/_base/base/web/shell.js"] += b"/* newer */\n"
        report = self.run_it()
        self.assertEqual((report["state"], "base/web/shell.js" in report["changed"]), ("updated", True), report)
        self.assertTrue((self.app / "base/web/shell.js").read_text(encoding="utf-8").endswith("/* newer */\n"))
        self.assertTrue((self.app / "base/mine.py").is_file())

        self.write("base/server.py", "# changed here\n")
        self.commit()
        self.stopped("base/server.py")
        self.assertEqual((self.app / "base/server.py").read_text(encoding="utf-8"), "# changed here\n")

    def test_a_frame_changed_before_the_first_refresh_is_not_taken_over(self):
        self.manifest(frame="base")
        self.write("base/server.py", "# changed here\n")
        self.commit()
        self.stopped("base/server.py")

    def test_from_an_installed_package(self):
        package = Path(self.tmp.name) / "site" / "forgeui"
        shutil.copytree(ROOT / "forgeui", package, ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(ROOT / "ui-theme", package / "ui-theme")
        shutil.copytree(ROOT / "project", package / "project", ignore=shutil.ignore_patterns("__pycache__"))
        for name in ("marked", "dompurify", "highlight"):
            shutil.copytree(ROOT / "vendor" / name, package / "libraries" / name)
        run = lambda: subprocess.run([sys.executable, "-m", "forgeui", "refresh", str(self.app)], cwd=package.parent, capture_output=True, text=True, encoding="utf-8")  # noqa: E731
        self.manifest(parts=["markdown", "finder"], frame="base", files=None)
        self.commit()
        done = run()
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        self.assertIn("Not here: face-finder", done.stdout)
        self.assertTrue((self.app / "web/ui-theme/vendor/marked/LICENSE").is_file())
        self.assertTrue((self.app / "base/server.py").is_file())
        self.assertEqual(check.problems(self.app), [])
        self.assertIn("current", run().stdout)
        self.assertEqual(self.run_it()["state"], "updated", "a checkout goes on from there")
        self.assertIn("face-finder, which is not in the installed package", run().stdout, "and what it brought is not taken away")
        self.assertTrue((self.app / "web/ui-theme/vendor/face-finder/LICENSE").is_file())

    def test_a_worktree_uses_the_packages_of_its_main_checkout(self):
        self.write(".gitignore", "node_modules/\n")
        self.manifest(test=['python -c "import pathlib; assert pathlib.Path(\'node_modules/x\').is_file()"'])
        self.commit()
        self.write("node_modules/x", "")
        side = Path(self.tmp.name) / "side"
        self.git("worktree", "add", "--quiet", "-b", "side", str(side))
        report = refresh.refresh(side, self.origin, branch="side")
        self.assertEqual(report["state"], "updated", report)

    def test_a_model_arrives_byte_for_byte(self):
        model = bytes(range(256)) + b"\r\n" * 5
        self.origin.vendor["headaudio/x.bin"] = model
        self.manifest(parts=[], vendor=["headaudio"])
        self.write(".gitattributes", "* text=auto\n")
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        path = self.app / "web/ui-theme/vendor/headaudio/x.bin"
        self.assertEqual(path.read_bytes(), model)
        self.assertEqual(subprocess.run(["git", "-C", str(self.app), "show", "dev:web/ui-theme/vendor/headaudio/x.bin"], capture_output=True).stdout, model)
        path.write_bytes(model.replace(b"\r\n", b"\n"))
        self.assertIn("was edited here", check.problems(self.app)[0])

    # ---- the table of who has what

    def test_audit_says_what_each_branch_has(self):
        self.origin.kind = "dev"  # on the commit of a release this checkout is one; the table is asked about a build that is not
        newest = " ".join(self.origin.source.files["VERSION"].decode().split()[1:])
        self.assertIsNone(audit.audit(self.app, newest), "no copy yet: not in the table")
        self.git("branch", "main")
        self.assertEqual(self.run_it()["state"], "updated")
        row = audit.audit(self.app, newest)
        self.assertEqual((row["main"], row["dev"]["behind"], row["dev"]["edited"]), (None, False, []))
        self.write("web/ui-theme/ui-theme.css", "mine")
        self.commit()
        row = audit.audit(self.app, "9.9.9 abc")
        self.assertEqual((row["dev"]["behind"], row["dev"]["edited"]), (True, ["web/ui-theme/ui-theme.css"]))
        self.assertIn("(behind, dev build, 1 edited)", audit.cell(row["dev"]))

    def test_an_app_may_take_the_core_in_pieces(self):
        self.manifest(files=["ui-theme.js", "ui-theme.css", "ui-components.js"], core=["copy"])
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        script = (self.app / "web/ui-theme/ui-components.js").read_text(encoding="utf-8")
        self.assertTrue("copy: copy," in script and "toast: toast," not in script)
        self.assertIn("holds the base, `copy` and no more", (self.app / "docs/UI.md").read_text(encoding="utf-8"))
        self.assertEqual(self.run_it()["state"], "current")

    # ---- the ordinary way

    def test_first_run_then_nothing_to_do_then_back(self):
        start = self.git("rev-parse", "HEAD").strip()
        report = self.run_it()
        self.assertEqual(report["state"], "updated", report)
        self.assertEqual(self.git("rev-list", "--count", start + "..HEAD").strip(), "1", "one commit")
        self.assertEqual(self.git("status", "--porcelain"), "")
        self.assertEqual(check.problems(self.app), [])
        self.assertTrue((self.app / "web/ui-theme/parts/core.md").is_file())
        self.assertFalse((self.app / "web/ui-theme/parts/windows.md").exists(), "only the parts asked for")
        self.assertFalse((self.app / "web/ui-theme/ui-components.js").exists(), "only the files asked for")
        self.assertEqual(json.loads((self.app / "web/ui-theme/app.json").read_text())["settings"]["default"], "glacier")
        # The copy describes itself: the same head from app.json as from forgeui.json, parts included.
        import forgeui
        self.assertEqual(forgeui.head_html_from_manifest(self.app / "web/ui-theme/app.json"),
                         forgeui.head_html_from_manifest(self.app / "forgeui.json"))
        readme = (self.app / "README.md").read_text(encoding="utf-8")
        self.assertLess(readme.index("docs/UI.md"), readme.index("## License"))
        self.assertEqual(self.run_it()["state"], "current")
        self.git("revert", "--no-edit", "HEAD")
        self.assertEqual(self.git("diff", start, "HEAD"), "", "one revert undoes all of it")
        self.assertEqual(self.run_it()["state"], "updated", "and it can be done again")

    def test_a_part_brings_what_it_needs_and_can_be_taken_out(self):
        self.manifest(parts=["windows"])
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        parts = self.app / "web/ui-theme/parts"
        self.assertTrue((parts / "ui-layers.js").is_file() and (parts / "ui-windows.css").is_file())
        self.assertIn("parts/windows.md", (self.app / "docs/UI.md").read_text(encoding="utf-8"))
        self.manifest(parts=[])
        self.assertEqual(len(check.problems(self.app)), 0)
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertFalse((parts / "ui-windows.css").exists())

    def test_hand_written_half_and_own_files_stay(self):
        self.write("docs/UI.md", "# App\n\nMine.\n")
        self.commit()
        self.run_it()
        self.write("docs/UI.md", (self.app / "docs/UI.md").read_text(encoding="utf-8").replace("Mine.", "Still mine."))
        self.manifest(parts=["viewer"])
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        page = (self.app / "docs/UI.md").read_text(encoding="utf-8")
        self.assertTrue("Still mine." in page and "viewer.md" in page and page.count("themeforge:start") == 1)

    def test_another_branch_checked_out(self):
        self.git("checkout", "--quiet", "-b", "feature")
        self.write("half.txt", "not committed")
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertIn("Refresh the shared parts", self.git("log", "-1", "--format=%s", "dev"))
        self.assertFalse((self.app / "forgeui.lock.json").exists(), "the branch in use is left alone")

    def test_branch_checked_out_elsewhere_names_the_way_out(self):
        self.git("checkout", "--quiet", "-b", "work")
        self.git("worktree", "add", "--quiet", str(Path(self.tmp.name) / "other"), "dev")
        report = self.run_it()
        self.assertEqual(report["state"], "stopped")
        self.assertIn("--branch", report["why"])

    def test_check_writes_nothing(self):
        before = self.git("rev-parse", "dev")
        report = self.run_it(check=True)
        self.assertEqual((report["state"], "forgeui.lock.json" in report["changed"]), ("would-update", True))
        self.assertEqual(self.git("rev-parse", "dev"), before)

    def test_project_parts_only(self):
        self.write("forgeui.json", json.dumps({"project": ["check"]}))
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertEqual(check.problems(self.app), [])
        self.assertFalse((self.app / "VERSION").exists())

    def test_the_name_in_the_manifest_is_used(self):
        self.manifest(name="Robin's Notes")
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertIn("Robin's Notes", (self.app / "docs/UI.md").read_text(encoding="utf-8").split("\n")[0])
        self.manifest(name="a\nb")
        self.assertRaises(vendor.VendorError, vendor.load_manifest, self.app / "forgeui.json")

    def test_the_version_asked_for_is_raised(self):
        self.manifest(version="1.0")
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.assertEqual(json.loads((self.app / "forgeui.json").read_text())["version"],
                         ".".join(self.origin.version.split(".")[:2]))

    # ---- taking over a copy that has no lock

    def test_adopt(self):
        for name in ("ui-theme.js", "ui-theme.css", "VERSION"):
            self.write("web/ui-theme/" + name, self.origin.source.files[name].decode("utf-8"))
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")

    def test_adopt_refuses_an_edited_copy(self):
        self.write("web/ui-theme/ui-theme.js", "// mine")
        self.write("web/ui-theme/VERSION", self.origin.source.files["VERSION"].decode("utf-8"))
        self.commit()
        self.stopped("edited by hand: web/ui-theme/ui-theme.js")

    # ---- leaving a repository as it was

    def test_uncommitted_changes(self):
        self.write("new.txt", "x")
        self.stopped("uncommitted")

    def test_edited_copy(self):
        self.run_it()
        self.write("web/ui-theme/ui-theme.css", "/* mine */")
        self.assertIn("was edited here", " ".join(check.problems(self.app)))
        self.commit()
        self.stopped("edited by hand: web/ui-theme/ui-theme.css")
        self.assertEqual(self.run_it(force=True)["state"], "updated")

    def test_a_failing_test(self):
        self.manifest(test=["python -c \"import sys; print('the page broke'); sys.exit(1)\""])
        self.commit()
        self.stopped("the page broke")

    def test_an_older_source(self):
        self.run_it()
        lock = json.loads((self.app / "forgeui.lock.json").read_text())
        lock.update(date="2999-01-01T00:00:00+00:00", version="9.0.0")
        self.write("forgeui.lock.json", json.dumps(lock))
        self.commit()
        self.stopped("newer")

    def test_dates_are_compared_as_moments_not_as_text(self):
        self.origin.date = "2027-01-02T05:00:00+00:00"
        self.assertFalse(self.origin.before({"date": "2027-01-02T10:00:00+09:00"}), "01:00 UTC is earlier, whatever the text says")
        self.assertTrue(self.origin.before({"date": "2027-01-02T04:00:00-02:00"}), "06:00 UTC is later")
        self.assertTrue(self.origin.before({"date": "2027-01-02T05:00:01Z"}))
        self.assertFalse(self.origin.before({"date": ""}))
        self.assertFalse(self.origin.before({}))

    def test_a_release_number_with_other_contents(self):
        self.run_it()
        lock = json.loads((self.app / "forgeui.lock.json").read_text())
        lock.update(kind="release", hash="000000000000")
        self.write("forgeui.lock.json", json.dumps(lock))
        self.commit()
        self.stopped("other contents under that number")

    def test_a_name_that_is_gone(self):
        self.origin.source.files["changes.json"] = json.dumps(
            {"99.0.0": {"removed": {"--old-name": "--new-name"}}}).encode()
        self.write("web/app.css", "a { color: var(--old-name); }\nb { color: var(--old-name-2); }")
        self.commit()
        self.stopped("web/app.css:1 uses --old-name, now --new-name")

    def test_hold(self):
        self.manifest(hold={"reason": "exam week", "until": "2027-02-01"})
        self.commit()
        self.assertEqual(self.run_it(today=datetime.date(2027, 1, 31))["state"], "held")
        self.assertEqual(self.run_it(today=datetime.date(2027, 2, 1))["state"], "updated")

    def test_an_unknown_part(self):
        self.manifest(parts=["teleport"])
        self.commit()
        self.stopped("unknown part")

    def test_copies_of_the_manifest_are_kept_the_same(self):
        same = "import pathlib,sys; sys.exit(pathlib.Path('forgeui.json').read_bytes() != pathlib.Path('pkg/forgeui.json').read_bytes())"
        self.manifest(version="1.0", copies=["pkg/forgeui.json"], test=[f'python -c "{same}"'])
        self.write("pkg/forgeui.json", (self.app / "forgeui.json").read_text(encoding="utf-8"))
        self.commit()
        report = self.run_it(check=True)
        self.assertEqual((report["state"], "pkg/forgeui.json" in report["changed"], report["notes"]), ("would-update", True, []), report)
        report = self.run_it()
        self.assertEqual((report["state"], "pkg/forgeui.json" in report["changed"]), ("updated", True), report)
        self.assertEqual((self.app / "pkg/forgeui.json").read_bytes(), (self.app / "forgeui.json").read_bytes())
        self.assertEqual(self.git("status", "--porcelain"), "", "in the same commit")
        self.assertEqual(check.problems(self.app), [])
        self.assertEqual(self.run_it()["state"], "current")

    def test_a_copy_with_other_line_ends_by_rule_is_no_drift(self):
        self.manifest(copies=["pkg/forgeui.json"])
        self.write(".gitattributes", "pkg/*.json text eol=crlf\n")
        self.write("pkg/forgeui.json", (self.app / "forgeui.json").read_text(encoding="utf-8"))
        self.commit()
        first = self.run_it()
        self.assertEqual((first["state"], first["notes"]), ("updated", []), first)
        (self.app / "pkg/forgeui.json").unlink()
        self.git("checkout", "--", "pkg/forgeui.json")
        self.assertIn(b"\r\n", (self.app / "pkg/forgeui.json").read_bytes(), "the rule is at work")
        again = self.run_it()
        self.assertEqual((again["state"], again["notes"], check.problems(self.app)), ("current", [], []))

    def test_a_copy_committed_with_other_line_ends_is_repaired_once(self):
        for setting in ("true", "false"):
            with self.subTest(autocrlf=setting):
                self.git("config", "core.autocrlf", "false")
                self.manifest(copies=["pkg/forgeui.json"], comment=setting)
                root = (self.app / "forgeui.json").read_bytes()
                (self.app / "pkg").mkdir(exist_ok=True)
                (self.app / "pkg/forgeui.json").write_bytes(root.replace(b"\n", b"\r\n"))
                self.commit()
                self.git("config", "core.autocrlf", setting)
                self.git("reset", "--quiet", "--hard")
                first = self.run_it()
                self.assertEqual((first["state"], len(first["notes"])), ("updated", 1), first)
                self.assertEqual(self.git("rev-parse", "HEAD:forgeui.json"), self.git("rev-parse", "HEAD:pkg/forgeui.json"))
                for rel in ("forgeui.json", "pkg/forgeui.json"):    # as a fresh checkout has them
                    (self.app / rel).unlink()
                    self.git("checkout", "--", rel)
                self.assertEqual((self.app / "forgeui.json").read_bytes(), (self.app / "pkg/forgeui.json").read_bytes())
                again = self.run_it()
                self.assertEqual((again["state"], again["notes"]), ("current", []), again)

    def test_a_copy_that_drifted_is_brought_back_and_said(self):
        self.manifest(copies=["pkg/forgeui.json"])
        self.write("pkg/forgeui.json", (self.app / "forgeui.json").read_text(encoding="utf-8"))
        self.commit()
        self.assertEqual(self.run_it()["state"], "updated")
        self.write("pkg/forgeui.json", "{}\n")
        self.assertIn("pkg/forgeui.json is missing or differs", " ".join(check.problems(self.app)))
        self.commit()
        said = []
        refresh.run([str(self.app)], check=True, checkout=ROOT, out=said.append)
        self.assertIn("pkg/forgeui.json had drifted from forgeui.json: would be brought back", said[0])
        self.assertEqual((self.app / "pkg/forgeui.json").read_text(), "{}\n", "--check writes nothing")
        with contextlib.redirect_stdout(io.StringIO()):
            lines = []
            code = vendor.run(self.app / "forgeui.json", source=str(ROOT / "ui-theme"), check=True, out=lines.append)
        self.assertEqual((code, any(line.startswith("DRIFT copy    pkg/forgeui.json") for line in lines)), (1, True), lines)
        report = self.run_it()
        self.assertEqual((report["state"], report["changed"]), ("updated", ["pkg/forgeui.json"]), report)
        self.assertEqual(report["notes"], ["pkg/forgeui.json had drifted from forgeui.json: brought back"])
        self.assertEqual((self.app / "pkg/forgeui.json").read_bytes(), (self.app / "forgeui.json").read_bytes())

    def test_a_copy_that_may_not_be_written(self):
        for bad in ("../x.json", "/tmp/x.json", "pkg/settings.toml", "pkg\\..\\..\\x.json"):
            self.manifest(copies=[bad])
            self.assertRaises(vendor.VendorError, vendor.load_manifest, self.app / "forgeui.json")
        self.write("web/ui-theme/x.json", "{}")
        (self.app / "folder.json").mkdir()
        self.write("folder.json/a", "a")
        self.commit()
        for bad, words in (("gone.json", "is not a file"), ("folder.json", "not a file of its own"),
                           ("web/ui-theme/x.json", "writes itself")):
            self.manifest(copies=[bad])
            self.commit()
            self.stopped(words)
        outside = Path(self.tmp.name) / "outside.json"
        outside.write_text("mine", encoding="utf-8")
        try:
            (self.app / "out.json").symlink_to(outside)
        except OSError:
            self.skipTest("no links here")
        self.manifest(copies=["out.json"])
        self.commit()
        self.stopped("leads out")
        self.assertEqual(outside.read_text(encoding="utf-8"), "mine")

    def test_no_test_command_is_said_on_the_line(self):
        said = []
        refresh.run([str(self.app)], check=True, checkout=ROOT, out=said.append)
        self.assertIn("app: would-update (nothing would be tested) ", said[0])
        self.assertIn('no "test" in forgeui.json', said[0])
        refresh.run([str(self.app)], checkout=ROOT, out=said.append)
        self.assertIn("app: updated (nothing tested) ", said[1])
        self.assertIn("nothing of the app was tested", said[1])
        self.manifest(test=['python -c "pass"'], parts=["viewer"])
        self.commit()
        refresh.run([str(self.app)], checkout=ROOT, out=said.append)
        self.assertEqual(("tested" in said[2], "app: updated " in said[2]), (False, True), said[2])

    def test_no_git_identity_stops_before_any_work(self):
        self.git("config", "--unset", "user.name")
        self.git("config", "--unset", "user.email")
        self.git("config", "user.useConfigOnly", "true")    # or a machine with a domain name lets git guess, and commit
        self.manifest(test=["python -c \"open(r'%s', 'w')\"" % (Path(self.tmp.name) / "ran")])
        self.git("-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit", "--quiet", "-am", "x")
        nobody = {k: v for k, v in os.environ.items() if k != "EMAIL" and not k.startswith(("GIT_AUTHOR", "GIT_COMMITTER"))}
        nobody.update(HOME=self.tmp.name, USERPROFILE=self.tmp.name, XDG_CONFIG_HOME=self.tmp.name,
                      GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1")
        with mock.patch.dict(os.environ, nobody, clear=True):
            self.stopped(f'git -C "{self.app.resolve()}" config user.name "Your Name"')
            self.stopped('config user.email "you@example.com"')
            said = []
            refresh.run([str(self.app)], checkout=ROOT, out=said.append)
            self.assertEqual("\n".join(said).count("config user.name"), 1, said)
            self.assertFalse((Path(self.tmp.name) / "ran").exists(), "no test was run")
            report = self.run_it(check=True)
            self.assertEqual((report["state"], "config user.name" in " ".join(report["notes"])), ("would-update", True), report)
        with mock.patch.dict(os.environ, dict(nobody, GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@example.invalid",
                                              GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@example.invalid"), clear=True):
            self.assertEqual(self.run_it()["state"], "updated", "a name from anywhere git takes one will do")
        with mock.patch.dict(os.environ, nobody, clear=True):
            self.assertEqual(self.run_it()["state"], "current", "nothing to commit: no name is needed")

    def test_a_lock_that_points_outside(self):
        self.run_it()
        lock = json.loads((self.app / "forgeui.lock.json").read_text())
        lock["files"]["../../victim"] = "0"
        self.write("forgeui.lock.json", json.dumps(lock))
        self.commit()
        self.stopped("inside its folder")

    # ---- the guards of the older tools

    def test_vendor_and_update_stop_at_a_lock(self):
        self.run_it()
        said = []
        self.assertEqual(vendor.run(self.app / "forgeui.json", out=said.append), 2)
        self.assertIn("forgeui refresh", said[0])
        done = subprocess.run([sys.executable, str(ROOT / "tools/update.py"), "--dest", str(self.app / "web/ui-theme")],
                              capture_output=True, text=True)
        self.assertEqual((done.returncode, "forgeui refresh" in done.stderr), (2, True))

    # ---- the check an app runs

    def test_check(self):
        self.origin.kind = "dev"  # as above: the last line asks about a build that was never released
        self.write("own/extra.css", "a{}")
        self.manifest(extra_files={"adapters/app-extra.css": "own/extra.css"})
        self.commit()
        self.run_it()
        self.assertEqual(check.problems(self.app), [])
        self.write("own/extra.css", "b{}")
        self.assertIn("--overlays", check.problems(self.app)[0])
        subprocess.run([sys.executable, "scripts/themeforge/check.py", "--overlays"], cwd=self.app, check=True,
                       capture_output=True)
        self.write("web/ui-theme/mine.js", "1")
        (self.app / "web/ui-theme/ui-theme.js").unlink()
        self.write("README.md", "# App\n")
        found = "\n".join(check.problems(self.app))
        for words in ("mine.js is not a CoreForge file", "ui-theme.js is missing", "README.md: the part between"):
            self.assertIn(words, found)
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertIn("unreleased", " ".join(check.problems(self.app, release=True)))

    def test_windows_line_ends_are_no_edit(self):
        self.run_it()
        for rel in ("web/ui-theme/ui-theme.css", "docs/UI.md", "README.md"):
            path = self.app / rel
            path.write_bytes(path.read_bytes().replace(b"\n", b"\r\n"))
        self.assertEqual(check.problems(self.app), [])


if __name__ == "__main__":
    unittest.main()
