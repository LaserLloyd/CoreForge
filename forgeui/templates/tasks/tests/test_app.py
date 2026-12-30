"""This app: the board, two pages at once, and what is done."""

import app
from test_base import Case


class Tasks(Case):
    def cards(self, now=None):
        return {lane["id"]: lane["cards"] for lane in (now or self.json("GET", "/api/board"))["lanes"]}

    def test_the_samples(self):
        now = self.json("GET", "/api/board")
        self.assertEqual([lane["id"] for lane in now["lanes"]], [lane["id"] for lane in app.app.config["lanes"]])
        self.assertEqual(sum(len(c) for c in self.cards(now).values()), len(app.app.config.get("sample", [])))
        tags = {t["id"] for t in app.app.config.get("tags", [])}
        for cards in self.cards(now).values():
            for card in cards:
                self.assertLessEqual(set(card["tags"]), tags)
                self.assertLessEqual(set(card["who"]), set(app.app.config.get("people", [])))

    def test_moved_to_the_last_lane_is_done(self):
        now = self.json("GET", "/api/board")
        cards, first, last = self.cards(now), now["lanes"][0]["id"], now["lanes"][-1]["id"]
        one = self.json("POST", "/api/tasks", {"title": "From a script"})
        cards[last].append(one)
        after = self.json("PUT", "/api/board", {"rev": now["rev"] + 1, "lanes": cards})
        self.assertTrue(self.cards(after)[last][-1]["done"])
        cards[first].append(cards[last].pop())
        after = self.json("PUT", "/api/board", {"rev": after["rev"], "lanes": cards})
        self.assertEqual(self.cards(after)[first][-1]["done"], "")

    def test_two_pages_at_once(self):
        now = self.json("GET", "/api/board")
        body = {"rev": now["rev"], "lanes": self.cards(now)}
        self.json("PUT", "/api/board", body)
        self.assertEqual(self.ask("PUT", "/api/board", body)[0].status, 409, "the second one is told, and writes over nothing")

    def test_a_lane_that_is_gone_loses_no_task(self):
        with app.board.change() as data:
            data["lanes"]["an old lane"] = [app.task(title="Still here")]
        self.assertIn("Still here", [c["title"] for c in self.json("GET", "/api/board")["lanes"][0]["cards"]])
