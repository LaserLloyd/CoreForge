"""@@NAME@@: one thing in, one thing out.

    python app.py                http://localhost:8000
    python app.py --set-pin      choose the PIN (or on the settings screen)

What is here: each piece of work, from its start to its result, kept in data/runs.json. What the work is stands in work.py.
The server around it, the lock and the live line are in base/server.py; what each route may do is written at its top.
"""

import secrets
import sys
import threading
import time
import traceback

import work
from base.server import App, Refused, Store

app = App(__file__)
runs = None                      # Store of { id: { id, mode, text, files, choice, state, done, now, began, took, result, made } }
stopped = set()                  # the ids of runs that somebody stopped


class Stopped(Exception):
    pass


class Job:
    """What a function in work.py gets."""

    def __init__(self, run):
        self.run, self.text, self.choice, self.settings, self.made = run, run["text"], run["choice"], app.settings, []
        self.files = [(f["name"], app.kept_file(f["id"]).read_text(encoding="utf-8", errors="replace")) for f in run["files"]]

    def step(self, done, now):
        if self.run["id"] in stopped:
            raise Stopped
        self.run.update(done=round(done, 3), now=now)
        app.tell("run", self.run)

    def file(self, name, data):
        self.made.append(app.keep(name, data))


def load():
    """At the start: what was done before. What was still running then has no end."""
    global runs
    runs = Store(app.data / "runs.json", {})
    for run in runs.data.values():
        if run["state"] == "running":
            run.update(state="failed", result="The app was closed before this was done.")


def go(run):
    began = time.monotonic()
    try:
        job = Job(run)
        job.step(0, "Starting")
        end = {"result": getattr(work, run["mode"])(job), "made": job.made, "state": "done", "done": 1}
    except Stopped:
        end = {"state": "stopped", "result": "Stopped."}
    except work.Cannot as no:
        end = {"state": "failed", "result": str(no)}
    except Exception as no:                        # the details are in the app's window
        traceback.print_exc()
        end = {"state": "failed", "result": f"Something went wrong: {no}"}
    with runs.change():
        run.update(end, took=round(time.monotonic() - began, 2))
    stopped.discard(run["id"])
    app.tell("run", run)


@app.get("/api/modes")
def modes(ask):
    return app.config["modes"]


@app.get("/api/runs")
def list_runs(ask):
    return sorted(runs.data.values(), key=lambda r: -r["began"])


@app.post("/api/runs")
def start(ask):
    """{ mode, text, files, choice }: begins, and gives back the run at once. How it goes on is told to every open page."""
    body = ask.body
    if body["mode"] not in [m["id"] for m in app.config["modes"]]:
        raise Refused(404, "The tool cannot do this.")
    if not body["text"].strip() and not body["files"]:
        raise Refused(400, "There is nothing to work on yet: write something, or add a file.")
    run = {"id": secrets.token_hex(6), "mode": body["mode"], "text": body["text"], "files": body["files"], "choice": body.get("choice", ""),
           "state": "running", "done": 0, "now": "", "began": time.time(), "took": 0, "result": "", "made": []}
    with runs.change() as all_runs:
        all_runs[run["id"]] = run
    threading.Thread(target=go, args=(run,), daemon=True).start()
    return run


@app.post("/api/runs/{id}/stop")
def stop(ask, id):
    stopped.add(id)


@app.delete("/api/runs/{id}")
def remove(ask, id):
    """Gives the run back, so that Undo can bring it again with PUT."""
    with runs.change() as all_runs:
        if id not in all_runs:
            raise Refused(404, "This one is gone already.")
        run = all_runs.pop(id)
    app.tell("gone", id)
    return run


@app.put("/api/runs/{id}")
def bring_back(ask, id):
    with runs.change() as all_runs:
        all_runs[id] = ask.body
    app.tell("run", ask.body)


if __name__ == "__main__":
    sys.exit(app.run(ready=load))
