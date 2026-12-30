"""A stand-in for a model: a small server that speaks as OpenAI-compatible servers do (GET /v1/models, POST
/v1/chat/completions, streamed or whole, with the thinking in `reasoning_content`), and has a few answers ready.
app.py starts it while no model server is set. Delete it when you have one, or run it alone to try another app:

    python standin.py --port 8001
"""

import argparse
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PACE = 0.028                 # seconds for a word

ANSWERS = [                  # (words in the question, what it thinks, what it says): the first that fits
    (("table", "compare", "versus"), "They want a comparison. Three rows are enough; a table reads fastest.", """
Side by side:

| | Tea | Coffee |
|---|---|---|
| A cup has | 40 mg caffeine | 95 mg caffeine |
| Works after | 30 minutes | 20 minutes |
| Water | 80 to 95 °C | 92 to 96 °C |
| Best | in the afternoon | before ten |

**In short:** coffee wakes you, tea keeps you awake. Press a heading to sort the table."""),
    (("code", "python", "script", "function"), "A short function with a comment, then one sentence on how it works.", """
Here is one that does a single thing:

```python
from collections import Counter

def most_common(text: str, n: int = 3) -> list[tuple[str, int]]:
    \"\"\"The words that come up most, with how often.\"\"\"
    words = (w.strip(".,!?").lower() for w in text.split())
    return Counter(w for w in words if len(w) > 3).most_common(n)

print(most_common("The sea, the sea, always the grey sea"))
```

`Counter` does the counting; the line above it only cleans the words. Try it with a longer text."""),
    (("plan", "list", "trip", "start", "how do i", "steps"), "Small steps, in order, each one doable today. And one warning.", """
Let's keep it small enough to begin today:

- [x] Decide on one goal, in one sentence
- [ ] Write down what is already there
- [ ] Do the smallest useful piece *first*
- [ ] Look at it again in a week

> [!NOTE]
> Most plans fail at step three, because the first piece was too big. Halve it.

Shall I fill this in for something of yours?"""),
    (("shorten", "edit", "title", "rewrite", "paragraph"), "Cut the filler, keep the voice. Offer a choice.", """
Three ways, from calm to bold:

1. **Plain:** say what happens, and when.
2. **Warm:** begin with the person, not with yourself.
3. **Short:** take out every *very*, *really* and *possibly*. Nobody will miss them.

Paste the text itself, and I'll do it for real."""),
    (("sky", "why"), "Rayleigh scattering, without the name at first. One picture that sticks.", """
Sunlight is every colour at once. On its way through the air, **blue light bounces off** the molecules far more often than red does,
about $5$ times as often, so blue reaches your eye from everywhere, not only from the sun.

In the evening the light has a longer way through the air. By then the blue has been bounced away, and *red is what is left*.

That is the whole secret. It has a name, too: Rayleigh scattering."""),
]
OTHERWISE = ("No model is connected, so I should say so, and say how to connect one.", """
I heard you: *“{asked}”*

I'm only the **stand-in**, so I have a few answers ready and no more. To talk to a real model:

1. Start any OpenAI-compatible server (LM Studio, llama.cpp, Ollama, vLLM …)
2. Open **Settings, Model**, and put in its address, such as `http://127.0.0.1:1234/v1`

Until then, try *“compare tea and coffee”*, *“plan a trip”* or *“show me some Python code”*.""")


def reply(messages):
    asked = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    if isinstance(asked, list):
        asked = " ".join(p.get("text", "") for p in asked)
    asked = asked.split("\n\n---")[0]              # not what stands in the files
    low = asked.lower()
    thought, text = next(((t, a) for words, t, a in ANSWERS if any(w in low for w in words)), OTHERWISE)
    short = asked.split("\n")[0]
    return thought, text.strip().replace("{asked}", short[:80] + ("…" if len(short) > 80 else ""))


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        self.give({"object": "list", "data": [{"id": "stand-in", "object": "model", "owned_by": "this app"}]})

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        thought, text = reply(body["messages"])
        words = len((thought + text).split())
        about = {"id": "chatcmpl-1", "created": int(time.time()), "model": "stand-in"}
        usage = {"prompt_tokens": sum(len(str(m["content"]).split()) for m in body["messages"]), "completion_tokens": words, "total_tokens": 0}
        if not body.get("stream"):
            return self.give({**about, "object": "chat.completion", "usage": usage, "choices": [
                {"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": text, "reasoning_content": thought}}]})
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Connection", "close")
        self.end_headers()
        self.close_connection = True

        def send(delta, **more):
            line = {**about, "object": "chat.completion.chunk", "choices": [{"index": 0, "delta": delta, "finish_reason": None}], **more}
            self.wfile.write(b"data: " + json.dumps(line).encode() + b"\n\n")
        try:
            time.sleep(0.5)
            for name, whole in (("reasoning_content", thought), ("content", text)):
                for word in whole.replace(" ", " \0").split("\0"):
                    send({name: word})
                    time.sleep(PACE)
            send({}, usage=usage)
            self.wfile.write(b"data: [DONE]\n\n")
        except ConnectionError:
            pass                                   # stopped by the person

    def give(self, data):
        raw = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def log_message(self, *_args):
        pass


def start(port=0):
    """Runs beside the app and gives back its address."""
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_address[1]}/v1"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8001)
    print(start(parser.parse_args().port))
    threading.Event().wait()
