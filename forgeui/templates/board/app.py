"""@@NAME@@: results, side by side.

    python app.py                http://localhost:8000
    python app.py --set-pin      choose the PIN (or on the settings screen)

What is here: results.csv is read, and read again when it changes; the score is added up. The server around it, the lock
and the live line are in base/server.py; what each route may do is written at its top.
"""

import csv
import re
import sys

from base.server import App

app = App(__file__)
FILE = app.root / "results.csv"
seen = None                      # when the file was last changed


def number(text):
    try:
        return float(text) if "." in text else int(text)
    except ValueError:
        return None


def results():
    """Every line of results.csv with its score, its place and an id for addresses, the best first."""
    parts, numbers = app.config["parts"], [c["key"] for c in app.config["columns"] if c["type"] == "number"]
    with open(FILE, encoding="utf-8-sig", newline="") as lines:
        rows = list(csv.DictReader(lines))
    for row in rows:
        row["id"] = re.sub(r"[^a-z0-9]+", "-", row["name"].lower()).strip("-")
        for key in ["bonus", *(p["key"] for p in parts), *numbers]:
            row[key] = number(row.get(key) or "")
        row["bonus"] = row["bonus"] or 0
        row["sum"] = sum(row[p["key"]] or 0 for p in parts)
        row["score"] = round(row["sum"] + (row["bonus"] if app.settings["count_bonus"] else 0), 2)
    tie = app.config["board"].get("tie")
    rows.sort(key=lambda r: (-r["score"], (r.get(tie) if tie in numbers else None) or 0))
    for place, row in enumerate(rows, 1):
        row["place"] = place
    return rows


@app.get("/api/board")
def board(ask):
    return {"rows": results(), "parts": app.config["parts"], "columns": app.config["columns"], "about": app.config["board"]["about"], "group": app.config["board"].get("group", ""),
            "changed": FILE.stat().st_mtime}


@app.every(2)
def look():
    global seen
    now = FILE.stat().st_mtime_ns
    if seen and now != seen:
        app.tell("board")
    seen = now


if __name__ == "__main__":
    sys.exit(app.run())
