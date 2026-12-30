"""A made-up machine, so that every screen has something to show and moves. Put your own readings here: app.py asks only
for what stands at the end of this file under "What app.py asks for", and each says what it gives.

Where real numbers come from, for a start: os.getloadavg(), shutil.disk_usage("/"), /proc/meminfo,
subprocess.run(["systemctl", "--user", "show", "my.service", "-p", "ActiveState"], capture_output=True, text=True).
"""

import math
import random
import threading
import time
from collections import deque

STEP = 2                         # seconds between two readings
KINDS = {"Nightly backup": "Backup", "Photo index": "Index", "Search index": "Index", "Site build": "Build", "Video to MP4": "Media"}
LINES = [("info", "GET /{word} 200 in {n} ms"), ("info", "GET /pictures/{n}.webp 200"), ("debug", "cache: {n} entries, {word} is warm"), ("info", "session opened from the tablet"),
         ("warning", "slow answer: /{word} took {n}0 ms"), ("info", "saved {n} rows to {word}"), ("error", "GET /{word}/{n} 500: timed out")]
WORDS = ["index", "search", "recipes", "garden", "letters", "archive"]


class World:
    def __init__(self, sample):
        self.random, self.turn = random.Random(7), threading.RLock()
        self.sample, now = sample, time.time()
        self.readings = deque((self._reading(now - STEP * i) for i in range(150, 0, -1)), maxlen=900)
        self.services = [{"state": "running", "since": now - 86400 * (3 + 5 * i), **s} for i, s in enumerate(sample["services"])]
        self.jobs, self.lines, self.news = [], deque(maxlen=2000), []
        for i in range(46):
            took = self.random.randint(20, 1900)
            state = "failed" if i in (3, 11, 25) else "cancelled" if i == 17 else "done"
            self._job(self.random.choice(sample["jobs"]), now - 3100 * i - took - 400, took, state)
        self.jobs.sort(key=lambda j: j["started"])
        for i, job in enumerate(self.jobs, 1):
            job["id"] = i
        for i in range(60, 0, -1):
            self._line(now - 7 * i)

    def _reading(self, at):
        wave = math.sin(at / 47) * 12 + math.sin(at / 11) * 5
        return {"at": round(at, 1), "load": round(min(98, max(3, 41 + wave + self.random.gauss(0, 3))), 1),
                "memory": round(57 + math.sin(at / 180) * 6 + self.random.gauss(0, .4), 1),
                "requests": max(0, round(180 + wave * 4 + self.random.gauss(0, 14))), "errors": 1 if self.random.random() < .05 else 0}

    def _job(self, name, started, took, state):
        job = {"id": len(self.jobs) + 1, "name": name, "kind": KINDS.get(name, "Care"), "state": state, "started": started, "took": took,
               "done": 1 if state == "done" else round(self.random.uniform(.2, .8), 2), "size": self.random.randint(4, 900) * 1_000_000,
               "said": {"failed": "The other side closed the connection. Nothing was changed.", "cancelled": "Stopped by hand."}.get(state, "")}
        self.jobs.append(job)
        return job

    def _line(self, at):
        level, text = self.random.choices(LINES, (30, 20, 12, 3, 3, 9, 1))[0]
        self.lines.append({"at": at, "level": level, "text": text.format(word=self.random.choice(WORDS), n=self.random.randint(4, 98))})
        return self.lines[-1]

    def _say(self, level, text):
        self.lines.append({"at": time.time(), "level": level, "text": text})
        self.news.append(("log", [self.lines[-1]]))

    # ---- What app.py asks for

    def step(self):
        """Once in STEP seconds. Gives back what is new, as [(kind, data)]; the open pages hear of it."""
        with self.turn:
            now, self.news = time.time(), []
            self.readings.append(self._reading(now))
            self.news.append(("now", self.readings[-1]))
            self.news.append(("log", [self._line(now) for _ in range(self.random.randint(0, 2))]))
            for service in self.services:
                if service["state"] == "starting" and now - service["since"] > 3:
                    service.update(state="running", since=now)
                    self._say("info", f"{service['name']} is running")
                    self.news.append(("services", self.services))
            running = [j for j in self.jobs if j["state"] == "running"]
            if not running and self.random.random() < .3:
                running = [self._job(self.random.choice(self.sample["jobs"]), now, 0, "running")]
                running[0]["done"] = 0
            for job in running:
                job["took"], job["done"] = round(now - job["started"]), min(1, round(job["done"] + self.random.uniform(.02, .07), 2))
                if job["done"] == 1:
                    job["state"] = "done"
                    self._say("info", f"{job['name']} is done")
                self.news.append(("job", job))
            return self.news

    def recent(self):
        """The readings of the last minutes: [{ at, load, memory, requests, errors }]"""
        return list(self.readings)

    def days(self, n):
        """Visits and errors of the last n days: [{ day: "2026-01-31", visits, errors }]"""
        out, now = [], time.time()
        for i in range(n - 1, -1, -1):
            at = time.localtime(now - 86400 * i)
            r = random.Random(at.tm_yday * 31 + at.tm_year)
            visits = round((900 if at.tm_wday < 5 else 1500) * (1 + .15 * math.sin(at.tm_yday / 9)) + r.gauss(0, 90))
            out.append({"day": time.strftime("%Y-%m-%d", at), "visits": visits, "errors": max(0, round(r.gauss(6, 4)))})
        return out

    def hours(self):
        """How busy each hour of the week is, Monday first: 7 lists of 24 numbers"""
        r = random.Random(5)
        return [[max(0, round(60 * math.exp(-((h - (20 if d < 5 else 15)) / 5) ** 2) + (18 if 7 <= h <= 9 and d < 5 else 0) + r.gauss(2, 3))) for h in range(24)] for d in range(7)]

    def disks(self):
        """[{ name, used, size }] in gigabytes"""
        return self.sample["disks"]

    def timers(self):
        """What runs by itself: [{ name, every_hours, next }]"""
        now = time.time()
        return [{**t, "next": now + (t["every_hours"] * 3600 - (now + 5000 * i) % (t["every_hours"] * 3600))} for i, t in enumerate(self.sample["timers"])]

    def service(self, id, what):
        """start, stop or restart one. It answers with all of them as they are now."""
        service = next(s for s in self.services if s["id"] == id)
        with self.turn:
            service.update(state="stopped" if what == "stop" else "starting", since=time.time())
            self._say("info", f"{service['name']}: {what}, by hand")
        return self.services

    def job(self, id, what):
        """cancel a job that runs, or run it again: gives back the job that changed, or the new one."""
        job = next(j for j in self.jobs if j["id"] == int(id))
        with self.turn:
            if what == "cancel":
                job.update(state="cancelled", said="Stopped by hand.")
                return job
            fresh = self._job(job["name"], time.time(), 0, "running")
            fresh["done"] = 0
            return fresh
