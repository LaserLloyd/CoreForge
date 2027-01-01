#!/usr/bin/env python3
"""Run the unit tests as ``python -m unittest discover -s tests`` does, and on a hosted runner say which
tests failed in the run's annotations.

    python tests/run_unit_tests.py            every test_*.py in tests/
    python tests/run_unit_tests.py -v         ... one line a test

A hosted run's log needs a sign-in to read; its annotations do not. ``run_browser_tests.py`` does the same.
"""
from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent


def note(text: str) -> None:
    print("::error title=unit tests::" + " ".join(str(text).split())[:900])


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    suite = unittest.defaultTestLoader.discover(str(HERE))
    result = unittest.TextTestRunner(verbosity=2 if "-v" in argv else 1).run(suite)
    if not result.wasSuccessful() and os.environ.get("GITHUB_ACTIONS"):
        for test, trace in (result.failures + result.errors)[:8]:
            last = [line for line in trace.strip().splitlines() if line.strip()][-1]
            note(f"{test.id()}: {last}")
        note(f"{result.testsRun} run, {len(result.failures)} failed, {len(result.errors)} errors")
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    sys.exit(main())
