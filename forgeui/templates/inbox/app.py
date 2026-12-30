"""@@NAME@@: things that come in, looked at one by one.

    python app.py                http://localhost:8000
    python app.py --set-pin      choose the PIN (or on the settings screen)

What is here: the items (data/items.json) and what can be done with them. arrive() at the end is where new ones come in:
call it from a mailbox, a feed or a form. The server around it, the lock and the live line are in base/server.py; what each
route may do is written at its top.
"""

import re
import secrets
import sys
import time

from base.server import App, Refused, Store

app = App(__file__)
items = None                     # Store of { id: { id, who, title, text, tags, place, read, star, when } }

CHANGES = {"place": str, "read": bool, "star": bool, "tags": list}      # what the page may change


def load():
    """At the start: what is kept, or the samples of app.config.toml the first time."""
    global items
    items = Store(app.data / "items.json", {})
    if not items.path.exists():
        with items.change():
            for sample in app.config.get("sample", []):
                put(**{**sample, "when": time.time() - 3600 * sample["hours"]})


def put(who, title, text, tags=(), when=None, place=None, read=False, star=False, **_more):
    id = secrets.token_hex(6)
    items.data[id] = {"id": id, "who": who, "title": title, "text": text.strip(), "tags": list(tags), "when": when or time.time(),
                      "place": place or app.config["places"][0]["id"], "read": read, "star": star}
    return items.data[id]


def short(item):
    """For the list: everything but the text, and how that begins."""
    begins = re.sub(r"[*_`]+|\[!\w+\]|^[#>|-]+|\|", "", item["text"], flags=re.M)
    return {**{k: v for k, v in item.items() if k != "text"}, "begins": " ".join(begins.split())[:140]}


@app.get("/api/start")
def start(ask):
    return {"places": app.config["places"], "tags": app.config["tags"]}


@app.get("/api/items")
def list_items(ask):
    """?word= looks in all of the text; without it, everything there is. The page sorts into places and tags."""
    word = ask.query.get("word", "").lower()
    found = [i for i in items.data.values() if not word or word in f"{i['who']} {i['title']} {i['text']}".lower()]
    return [short(i) for i in sorted(found, key=lambda i: -i["when"])]


@app.get("/api/items/{id}")
def one(ask, id):
    if id not in items.data:
        raise Refused(404, "This one is gone.")
    return items.data[id]


@app.put("/api/items")
def change(ask):
    """{ changes: { id: { place, read, star, tags } } }. Gives back { before: ... } in the same shape: sent again, it is Undo."""
    changes, before = ask.body["changes"], {}
    for what in changes.values():
        if any(not isinstance(v, CHANGES.get(k, ())) for k, v in what.items()):
            raise Refused(400, "place, read, star or tags")
    with items.change() as all_items:
        for id, what in changes.items():
            if id in all_items:
                before[id] = {k: all_items[id][k] for k in what}
                all_items[id].update(what)
    app.tell("items", [short(items.data[id]) for id in before])
    return {"before": before}


def arrive(who, title, text, tags=()):
    """Something new: it is kept, and every open page shows it at once."""
    with items.change():
        item = put(who, title, text, tags)
    app.tell("items", [short(item)])
    return item


@app.post("/api/arrive")
def arrive_by_hand(ask):
    """So that you can see it happen: the button on the settings screen. Take it out when real ones come in."""
    return arrive("Tilda Marsh", "One more thing", "I forgot: **bring a warm hat.** It is always windy out there.\n\nTilda", ["people"])


if __name__ == "__main__":
    sys.exit(app.run(ready=load))
