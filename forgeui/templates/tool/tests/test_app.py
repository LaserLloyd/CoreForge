"""This app: each thing it can do, and a run from its start to its end."""

import time

import app
from test_base import Case


class Tool(Case):
    def do(self, mode, text, files=(), choice=""):
        id = self.json("POST", "/api/runs", {"mode": mode, "text": text, "files": list(files), "choice": choice})["id"]
        for _ in range(200):
            run = next(r for r in self.json("GET", "/api/runs") if r["id"] == id)
            if run["state"] != "running":
                return run
            time.sleep(0.02)
        self.fail("it does not end")

    def test_every_mode_does_its_example(self):
        for mode in app.app.config["modes"]:
            for choice in mode.get("choices", {}).get("values", [""]):
                run = self.do(mode["id"], mode["example"], choice=choice)
                self.assertEqual(run["state"], "done", run["result"])
                self.assertTrue(run["result"])

    def test_there_and_back(self):
        first = self.do("convert", "name, price\nRye loaf, 5.80\n", choice="JSON")["made"][0]
        self.assertEqual(first["name"], "table.json")
        back = self.do("convert", "", [first], "CSV")["made"][0]
        self.assertEqual(self.ask("GET", "/api/files/" + back["id"])[1].decode(), "name,price\nRye loaf,5.80\n")

    def test_it_says_so_when_the_text_does_not(self):
        text = "When is lunch?\n\nThe ferry leaves at nine."
        self.assertIn("does not say", self.do("ask", text)["result"])

    def test_what_cannot_be_done_has_words(self):
        self.assertEqual(self.ask("POST", "/api/runs", {"mode": "convert", "text": " ", "files": []})[0].status, 400)
        run = self.do("convert", "only one line", choice="JSON")
        self.assertEqual((run["state"], "names of the columns" in run["result"]), ("failed", True))

    def test_stop(self):
        def slow(job):
            while True:
                job.step(0.5, "Still at it")
                time.sleep(0.01)
        was, app.work.measure = app.work.measure, slow
        self.addCleanup(setattr, app.work, "measure", was)
        id = self.json("POST", "/api/runs", {"mode": "measure", "text": "x", "files": []})["id"]
        self.json("POST", f"/api/runs/{id}/stop")
        for _ in range(100):
            if app.runs.data[id]["state"] != "running":
                break
            time.sleep(0.02)
        self.assertEqual(app.runs.data[id]["state"], "stopped")

    def test_deleted_and_back(self):
        id = self.do("measure", "One. Two.")["id"]
        was = self.json("DELETE", f"/api/runs/{id}")
        self.assertEqual(self.json("GET", "/api/runs"), [])
        self.json("PUT", f"/api/runs/{id}", was)
        self.assertEqual(len(self.json("GET", "/api/runs")), 1)
