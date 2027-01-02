"""The tools in labs/ for the soft parts of a figure in space: fit, check, measure and move figures made there (tests/run/labs.mjs)."""
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Labs(unittest.TestCase):
    def test_tools_find_fit_and_keep(self):
        node = shutil.which("node")
        if not node:
            self.skipTest("node not installed")
        result = subprocess.run([node, str(ROOT / "tests/run/labs.mjs")], capture_output=True, text=True, encoding="utf-8", timeout=600)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
