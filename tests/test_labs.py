"""The tools in labs/ for the soft parts of a figure in space: fit, check, measure and move figures made there (tests/run/labs.mjs); and a
character that talks and laughs (tests/run/alive.mjs)."""
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Labs(unittest.TestCase):
    def run_node(self, *given):
        node = shutil.which("node")
        if not node:
            self.skipTest("node not installed")
        result = subprocess.run([node, *map(str, given)], capture_output=True, text=True, encoding="utf-8", timeout=600)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_tools_find_fit_and_keep(self):
        self.run_node(ROOT / "tests/run/labs.mjs")

    def test_a_character_talks_laughs_and_waits(self):
        self.run_node(ROOT / "tests/run/alive.mjs", "--check")


if __name__ == "__main__":
    unittest.main()
