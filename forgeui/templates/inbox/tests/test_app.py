"""This app: the list, putting away, Undo, and what arrives."""

from test_base import Case


class Inbox(Case):
    def test_the_samples_and_the_search(self):
        items = self.json("GET", "/api/items")
        self.assertEqual(len(items), 8)
        self.assertNotIn("text", items[0])
        self.assertIn("48.20", self.json("GET", "/api/items/" + items[0]["id"])["text"])
        self.assertEqual([i["who"] for i in self.json("GET", "/api/items?word=canal")], ["Tilda Marsh"], "words in the text count too")

    def test_away_and_back(self):
        ids = [i["id"] for i in self.json("GET", "/api/items")[:2]]
        before = self.json("PUT", "/api/items", {"changes": {id: {"place": "done", "read": True} for id in ids}})["before"]
        place = lambda: [i["place"] for i in self.json("GET", "/api/items")[:2]]  # noqa: E731
        self.assertEqual(place(), ["done", "done"])
        self.json("PUT", "/api/items", {"changes": before})
        self.assertEqual(place(), ["new", "new"])
        self.assertEqual(self.ask("PUT", "/api/items", {"changes": {ids[0]: {"text": "x"}}})[0].status, 400)

    def test_something_arrives(self):
        self.json("POST", "/api/arrive")
        self.assertEqual(self.json("GET", "/api/items")[0]["title"], "One more thing")
