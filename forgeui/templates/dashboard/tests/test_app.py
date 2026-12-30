"""This app: the numbers, a job, a service, and what the pages are told."""

import app
from test_base import Case


class Dashboard(Case):
    def test_the_overview(self):
        now = self.json("GET", "/api/overview?days=7")
        self.assertEqual([len(now["days"]), len(now["hours"]), len(now["hours"][0])], [7, 7, 24])
        self.assertGreater(len(now["recent"]), 100)

    def test_a_job_again_and_cancelled(self):
        job = self.json("POST", "/api/jobs/1/again")
        self.assertEqual(job["state"], "running")
        self.assertEqual(self.json("POST", f"/api/jobs/{job['id']}/cancel")["state"], "cancelled")
        self.assertEqual(self.ask("POST", "/api/jobs/1/explode")[0].status, 404)

    def test_a_service_starts_again(self):
        self.json("POST", "/api/services/mirror/start")
        state = lambda: next(s["state"] for s in self.json("GET", "/api/services")["services"] if s["id"] == "mirror")  # noqa: E731
        self.assertEqual(state(), "starting")
        next(s for s in app.world.services if s["id"] == "mirror")["since"] -= 10
        self.assertIn("services", [kind for kind, _data in app.world.step()])
        self.assertEqual(state(), "running")
