"""@@NAME@@: numbers, jobs, services and a log, live.

    python app.py                http://localhost:8000
    python app.py --set-pin      choose the PIN (or on the settings screen)

What is here: the routes, and what the open pages are told while things change. Where the numbers come from is world.py.
The server around it, the lock and the live line are in base/server.py; what each route may do is written at its top.
"""

import sys

from base.server import App, Refused
from world import STEP, World

app = App(__file__)
world = World(app.config["sample"])


@app.every(STEP, always=True)
def look():
    for kind, data in world.step():
        app.tell(kind, data)


@app.get("/api/overview")
def overview(ask):
    """?days=30: how far back the visits go"""
    return {"recent": world.recent(), "days": world.days(int(ask.query.get("days", 30))), "hours": world.hours(), "disks": world.disks()}


@app.get("/api/jobs")
def jobs(ask):
    return world.jobs


@app.post("/api/jobs/{id}/{what}")
def job(ask, id, what):
    if what not in ("again", "cancel"):
        raise Refused(404, "A job can be run again or cancelled.")
    changed = world.job(id, what)
    app.tell("job", changed)
    return changed


@app.get("/api/services")
def services(ask):
    return {"services": world.services, "timers": world.timers()}


@app.post("/api/services/{id}/{what}")
def service(ask, id, what):
    if what not in ("start", "stop", "restart"):
        raise Refused(404, "A service can be started, stopped or restarted.")
    app.tell("services", world.service(id, what))


@app.get("/api/log")
def log(ask):
    return list(world.lines)


if __name__ == "__main__":
    sys.exit(app.run())
