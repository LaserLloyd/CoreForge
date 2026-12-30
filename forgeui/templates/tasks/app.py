"""@@NAME@@: tasks in lanes.

    python app.py                http://localhost:8000
    python app.py --set-pin      choose the PIN (or on the settings screen)

What is here: the tasks (data/board.json) in the lanes of app.config.toml. A page sends the whole board with the number of
the one it had; where another page was quicker it is told so and gets the newer one. The server around it, the lock and the
live line are in base/server.py; what each route may do is written at its top.
"""

import datetime
import secrets
import sys

from base.server import App, Refused, Store

app = App(__file__)
board = None                     # Store of { rev, lanes: { lane id: [task, ...] } }
#                                  a task is { id, title, text, tags, who, due: "2026-01-31" or "", steps: [{ text, done }], done }


def load():
    """At the start: what is kept, or the samples of app.config.toml the first time."""
    global board
    board = Store(app.data / "board.json", {"rev": 0, "lanes": {}})
    if not board.path.exists():
        with board.change() as data:
            for s in app.config.get("sample", []):
                due = str(datetime.date.today() + datetime.timedelta(days=s["due"])) if "due" in s else ""
                steps = [{"text": t.removeprefix("x "), "done": t.startswith("x ")} for t in s.get("steps", [])]
                data["lanes"].setdefault(s["lane"], []).append(task(title=s["title"], text=s.get("text", ""), tags=s.get("tags", []), who=s.get("who", []), due=due, steps=steps))
            stamp(data)


def task(**what):
    return {"id": secrets.token_hex(5), "title": "", "text": "", "tags": [], "who": [], "due": "", "steps": [], "done": "", **what}


def stamp(data):
    """The last lane is where things are done: a task keeps the day it came there, and loses it when it goes back."""
    last = app.config["lanes"][-1]["id"]
    for lane, tasks in data["lanes"].items():
        for t in tasks:
            t["done"] = (t.get("done") or str(datetime.date.today())) if lane == last else ""


def now():
    """The board as the page wants it: every lane of app.config.toml, in that order."""
    lanes = [{**lane, "cards": board.data["lanes"].get(lane["id"], [])} for lane in app.config["lanes"]]
    known = {lane["id"] for lane in lanes}
    lanes[0]["cards"] = lanes[0]["cards"] + [t for id, tasks in board.data["lanes"].items() if id not in known for t in tasks]
    return {"rev": board.data["rev"], "lanes": lanes}


@app.get("/api/start")
def start(ask):
    return {"tags": app.config.get("tags", []), "people": app.config.get("people", [])}


@app.get("/api/board")
def show(ask):
    return now()


@app.put("/api/board")
def save(ask):
    """{ rev, lanes: { lane id: [task, ...] } }"""
    with board.change() as data:
        if ask.body["rev"] != data["rev"]:
            raise Refused(409, "The board was changed somewhere else at the same moment. It is the newest now; do your last step again.")
        data.update(rev=data["rev"] + 1, lanes={lane: [task(**t) for t in tasks] for lane, tasks in ask.body["lanes"].items()})
        stamp(data)
    app.tell("board", {"rev": board.data["rev"]})
    return now()


@app.post("/api/tasks")
def add(ask):
    """{ title, text, tags, who, due }: one more in the first lane, for a script or another program."""
    with board.change() as data:
        fresh = task(**{k: ask.body[k] for k in ("title", "text", "tags", "who", "due") if k in ask.body})
        data["lanes"].setdefault(app.config["lanes"][0]["id"], []).append(fresh)
        data["rev"] += 1
    app.tell("board", {"rev": board.data["rev"]})
    return fresh


if __name__ == "__main__":
    sys.exit(app.run(ready=load))
