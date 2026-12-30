"""This app: the results and their order."""

import app
from test_base import Case


class Board(Case):
    def test_the_order(self):
        board = self.json("GET", "/api/board")
        rows = board["rows"]
        self.assertEqual([r["place"] for r in rows], list(range(1, len(rows) + 1)))
        self.assertEqual([r["score"] for r in rows], sorted((r["score"] for r in rows), reverse=True))
        self.assertEqual(len({r["id"] for r in rows}), len(rows), "each has an address of its own")
        self.assertEqual(rows[0]["score"], sum(rows[0][p["key"]] for p in board["parts"]) + rows[0]["bonus"])

    def test_without_the_bonus(self):
        self.json("PUT", "/api/settings", {"count_bonus": False})
        self.assertTrue(all(r["score"] == r["sum"] for r in self.json("GET", "/api/board")["rows"]))

    def test_every_column_is_in_the_file(self):
        head = app.FILE.read_text(encoding="utf-8").split("\n")[0].split(",")
        self.assertIn("name", head)
        for entry in app.app.config["parts"] + app.app.config["columns"]:
            self.assertIn(entry["key"], head)
        group = app.app.config["board"].get("group")
        if group:
            self.assertIn(group, [c["key"] for c in app.app.config["columns"]])
