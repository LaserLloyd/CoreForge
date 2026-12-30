"""@@NAME@@: conversations with a model.

    python app.py                http://localhost:8000
    python app.py --set-pin      choose the PIN (or on the settings screen)

What is here: the conversations (one JSON file each in data/chats/) and the way to the model. The server around it,
the lock and the live line are in base/server.py; what each route may do is written at its top.
"""

import base64
import json
import re
import secrets
import sys
import time
import urllib.error
import urllib.request

import standin
from base.server import App, Refused, Store

app = App(__file__)
chats = {}                       # id -> Store of one conversation
standin_url = None


# ---- the conversations: { id, who, title, when, gone, messages }
#      a message is { role: "user", text, files } or { role: "assistant", versions: [{ text, thought, meta }] }


def folder():
    return app.data / "chats"


def load():
    """At the start: what is kept, or the samples of app.config.toml the first time."""
    chats.clear()
    if not folder().exists():
        for n, sample in enumerate(app.config.get("sample", [])):
            chat = make(sample["who"], sample["title"], time.time() - 5400 * (n * 9 + 1))
            with chat.change() as data:
                data["messages"] = [{"role": "assistant", "versions": [{"text": text.strip()}]} if i % 2 else {"role": "user", "text": text, "files": []}
                                    for i, text in enumerate(sample["said"])]
    for path in folder().glob("*.json"):
        chat = Store(path, {})
        if chat.data.get("gone"):
            path.unlink()                          # deleted last time, and nobody pressed Undo
        else:
            chats[chat.data["id"]] = chat


def make(who, title, when=None):
    id = secrets.token_hex(6)
    chats[id] = Store(folder() / f"{id}.json", {"id": id, "who": who, "title": title, "when": when or time.time(), "gone": False, "messages": []})
    return chats[id]


def find(id):
    if id not in chats:
        raise Refused(404, "This conversation is gone.")
    return chats[id]


def last_words(chat):
    said = chat["messages"][-1] if chat["messages"] else {"text": ""}
    text = said["versions"][-1]["text"] if "versions" in said else said["text"]
    return re.sub(r"[*_`#>|\[\]-]+", " ", text).strip()[:120]


@app.get("/api/chats")
def list_chats(ask):
    kept = [{**{k: c.data[k] for k in ("id", "who", "title", "when")}, "last": last_words(c.data)} for c in chats.values() if not c.data["gone"]]
    return sorted(kept, key=lambda c: -c["when"])


@app.post("/api/chats")
def new_chat(ask):
    return make(ask.body["who"], "New conversation").data


@app.get("/api/chats/{id}")
def one_chat(ask, id):
    return find(id).data


@app.put("/api/chats/{id}")
def change_chat(ask, id):
    """{ title }, or { gone: true } to delete it and { gone: false } to undo that."""
    with find(id).change() as chat:
        chat.update({k: ask.body[k] for k in ("title", "gone") if k in ask.body})
    app.tell("chats", {"id": id})


@app.get("/api/characters")
def characters(ask):
    return app.config["characters"]


# ---- an answer


@app.post("/api/chats/{id}/say")
def say(ask, id):
    """{ text, files, keep } asks; `keep` is how many messages stay when a question was changed.
    { again: true } writes the last answer once more. Yields { think }, { text } and at the end { done }."""
    store, body = find(id), ask.body
    with store.change() as chat:
        if not body.get("again"):
            del chat["messages"][body.get("keep", len(chat["messages"])):]
            if not chat["messages"]:
                chat["title"] = " ".join(body["text"].split())[:60] or "Files"
            chat["messages"].append({"role": "user", "text": body["text"], "files": body.get("files", [])})
        chat["when"] = time.time()
        asked = list(chat["messages"])
    if "versions" in asked[-1]:
        asked.pop()
    app.tell("chats", {"id": id})
    begun, answer = time.monotonic(), {"text": "", "thought": "", "meta": {}}
    try:
        for kind, piece in model(chat["who"], asked):
            if kind == "tokens":
                answer["meta"]["tokens"] = piece
                continue
            if kind == "text" and answer["thought"] and "thoughtFor" not in answer:
                answer["thoughtFor"] = round(time.monotonic() - begun, 1)
            answer["thought" if kind == "think" else "text"] += piece
            yield {kind: piece}
        answer["meta"].update(seconds=round(time.monotonic() - begun, 1), model=app.settings["model_name"] or None)
        yield {"done": answer["meta"]}
    finally:                                       # also when the person pressed Stop, or closed the page
        if answer["text"] or answer["thought"]:
            with store.change() as chat:
                if "versions" in chat["messages"][-1]:
                    chat["messages"][-1]["versions"].append(answer)
                else:
                    chat["messages"].append({"role": "assistant", "versions": [answer]})
        app.tell("chats", {"id": id})


def model(who, messages):
    """The conversation to the model server, and its answer in pieces: ("think", ...), ("text", ...), ("tokens", n)."""
    person = next((c for c in app.config["characters"] if c["id"] == who), {"prompt": ""})
    sent = [{"role": "system", "content": person["prompt"]}]
    for m in messages:
        sent.append({"role": "assistant", "content": m["versions"][-1]["text"]} if "versions" in m else {"role": "user", "content": with_files(m)})
    body = {"model": app.settings["model_name"] or names()[0], "messages": sent, "stream": True, "stream_options": {"include_usage": True}}
    with call("/chat/completions", body) as answer:
        for line in answer:
            if not line.startswith(b"data: ") or line.strip() == b"data: [DONE]":
                continue
            piece = json.loads(line[6:])
            for choice in piece.get("choices") or []:
                delta = choice.get("delta") or {}
                thought = delta.get("reasoning_content") or delta.get("reasoning")
                if thought:
                    yield "think", thought
                if delta.get("content"):
                    yield "text", delta["content"]
            if piece.get("usage"):
                yield "tokens", piece["usage"]["completion_tokens"]


def with_files(message):
    """Pictures go along as pictures, texts as text; of anything else the model hears only the name."""
    parts = [{"type": "text", "text": message["text"]}]
    for file in message["files"]:
        path = app.kept_file(file["id"])
        if file["type"].startswith("image/"):
            parts.append({"type": "image_url", "image_url": {"url": f"data:{file['type']};base64,{base64.b64encode(path.read_bytes()).decode()}"}})
        else:
            try:
                parts[0]["text"] += f"\n\n--- {file['name']} ---\n{path.read_text(encoding='utf-8')}"
            except UnicodeDecodeError:
                parts[0]["text"] += f"\n\n(A file came along that cannot be read here: {file['name']})"
    return parts if len(parts) > 1 else parts[0]["text"]


def call(path, body=None):
    global standin_url
    address = app.settings["model_url"].rstrip("/")
    if not address:
        address = standin_url = standin_url or standin.start()
    headers = {"Content-Type": "application/json", **({"Authorization": "Bearer " + app.settings["model_key"]} if app.settings["model_key"] else {})}
    try:
        return urllib.request.urlopen(urllib.request.Request(address + path, json.dumps(body).encode() if body else None, headers), timeout=600)
    except urllib.error.HTTPError as no:
        raise Refused(502, f"The model server said no ({no.code}): {no.read(300).decode(errors='replace')}") from no
    except OSError as no:
        raise Refused(502, f"The model server at {address} does not answer. Is it running, and is the address in Settings right?") from no


def names():
    with call("/models") as answer:
        return [m["id"] for m in json.load(answer)["data"]]


@app.get("/api/models")
def models(ask):
    return names()


if __name__ == "__main__":
    sys.exit(app.run(ready=load))
