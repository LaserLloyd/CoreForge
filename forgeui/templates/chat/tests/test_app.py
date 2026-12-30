"""This app: conversations and answers, with the stand-in as the model."""

import standin
from test_base import Case

standin.PACE = 0


class Chats(Case):
    def test_the_samples(self):
        chats = self.json("GET", "/api/chats")
        self.assertEqual(len(chats), 3)
        self.assertTrue(all(c["last"] for c in chats))
        self.assertEqual({c["who"] for c in chats} - {p["id"] for p in self.json("GET", "/api/characters")}, set())

    def test_an_answer_is_kept_and_written_again(self):
        id = self.json("POST", "/api/chats", {"who": "olive"})["id"]
        said = self.pieces(f"/api/chats/{id}/say", {"text": "Compare tea and coffee"})
        self.assertIn("think", said[0])
        self.assertIn("done", said[-1])
        text = "".join(p.get("text", "") for p in said)
        self.assertIn("| Tea |", text)
        self.pieces(f"/api/chats/{id}/say", {"again": True})
        chat = self.json("GET", f"/api/chats/{id}")
        self.assertEqual(chat["title"], "Compare tea and coffee")
        self.assertEqual([v["text"] for v in chat["messages"][1]["versions"]], [text, text])
        self.pieces(f"/api/chats/{id}/say", {"text": "Plan a trip", "keep": 0})
        self.assertEqual([m["role"] for m in self.json("GET", f"/api/chats/{id}")["messages"]], ["user", "assistant"], "a changed question starts from there")

    def test_files_go_along(self):
        import app
        kept = self.json("POST", "/api/files?name=note.txt", b"the secret word is plum", Content_Type="application/octet-stream")
        self.assertIn("plum", app.with_files({"text": "Look", "files": [kept]}))
        kept = self.json("POST", "/api/files?name=dot.png", b"\x89PNG", Content_Type="application/octet-stream")
        self.assertEqual(app.with_files({"text": "Look", "files": [kept]})[1]["type"], "image_url")

    def test_a_server_that_is_not_there(self):
        self.json("PUT", "/api/settings", {"model_url": "http://127.0.0.1:9/v1"})
        id = self.json("GET", "/api/chats")[0]["id"]
        answer, raw = self.ask("POST", f"/api/chats/{id}/say", {"text": "Hello"})
        self.assertEqual(answer.status, 502)
        self.assertIn(b"does not answer", raw)

    def test_deleted_and_back(self):
        id = self.json("GET", "/api/chats")[0]["id"]
        self.json("PUT", f"/api/chats/{id}", {"gone": True})
        self.assertNotIn(id, [c["id"] for c in self.json("GET", "/api/chats")])
        self.json("PUT", f"/api/chats/{id}", {"gone": False})
        self.assertIn(id, [c["id"] for c in self.json("GET", "/api/chats")])
