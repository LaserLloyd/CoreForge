"""Asks an image service for a picture, for an app that keeps its keys on the server: OpenAI's shape, MiniMax, or a workflow server
of the ComfyUI kind. Only Python's standard library; copy what you need into your own server (docs/AVATARS.md).

    create(prompt, key)                     a picture from words
    edit([picture], prompt, key)            the same picture with a change; `mask` where the service has masks
    look(picture, prompt, key)              what a vision model says about a picture
    flow(graph, slots, base)                one run of a workflow

Pictures are data: addresses, in and out. Every call is one request to the service, never sent again by itself.
"""

from __future__ import annotations

import base64
import http.client
import json
import random
import re
import secrets
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Dict, List, Optional

BASE = "https://api.minimax.io/v1"
LOOK_MODEL = "MiniMax-M3"
EDIT_MODEL = "MiniMax-H3-Image"
OPENAI_BASE = "https://api.openai.com/v1"
OPENAI_MODEL = "gpt-image-2.6-sunburst"
AVOID = "text, watermark, frame, extra limbs, cropped head, blurry, low quality"


class ServiceError(Exception):
    """kind: key, money, plan, refused, busy, input or service."""

    def __init__(self, kind: str, message: str):
        super().__init__(message)
        self.kind = kind


# What went wrong, by the codes of the services: the numbers of four digits are MiniMax's, the words OpenAI's, the rest HTTP's. The same table is
# in src/parts/painter/codes.js; tests/painter-cases.json is run through both.
CODES: Dict[Any, str] = {
    1004: "key", 2049: "key", 1008: "money", 2053: "money", 2056: "plan", 2067: "plan", 2068: "plan",
    1026: "refused", 1027: "refused", 1002: "busy",
    "invalid_api_key": "key", "insufficient_quota": "money", "billing_hard_limit_reached": "money", "rate_limit_exceeded": "busy",
    "moderation_blocked": "refused", "content_policy_violation": "refused",
    400: "input", 401: "key", 402: "money", 403: "key", 404: "service", 413: "input", 422: "refused", 429: "busy",
}
SAID = {
    "key": "the key was not accepted", "money": "the account has no money left for this", "plan": "the plan is used up for now, or does not include this",
    "refused": "the service turned the picture or the text down", "busy": "too many requests: wait a minute",
    "input": "the service did not understand the request", "service": "the service failed",
}


def said_in(body: Any) -> Dict[str, Any]:
    """The sentence and the codes in an answer, in any of the forms services use: {error: {message, code}}, {error: "text"},
    {base_resp: {status_msg, status_code}}, {detail} (a text, or a list of {msg}), {message, code}."""
    b = body if isinstance(body, dict) else {}
    error, base, detail = b.get("error"), b.get("base_resp") or {}, b.get("detail")
    inner = error if isinstance(error, dict) else {}
    if isinstance(detail, list):
        detail = "; ".join(str(x["msg"]) for x in detail if isinstance(x, dict) and x.get("msg"))
    text = next((t for t in (inner.get("message"), error, base.get("status_msg"), detail, b.get("message")) if isinstance(t, str) and t), "")
    in_text = re.search(r"\((\d{4})\)\s*$", text)
    codes = [base.get("status_code"), in_text and in_text[1], inner.get("code"), inner.get("type"), b.get("code")]
    return {"text": text[:300], "codes": [int(c) if str(c).isdigit() else c for c in codes if c], "kind": b.get("kind")}


def explain(status: int, body: Any, codes: Optional[Dict[Any, str]] = None) -> ServiceError:
    """What an answer that is no picture means, with the service's own words. `codes`: more of them, of a service of yours."""
    said, table = said_in(body), {**CODES, **(codes or {})}
    named = next((c for c in said["codes"] if isinstance(c, (int, str)) and c in table), None)
    kind = table[named] if named is not None else said["kind"] if said["kind"] in SAID else table.get(status, "service")
    return ServiceError(kind, SAID[kind] + (f": {said['text']}" if said["text"] else f" ({status})"))


class _Stay(urllib.request.HTTPRedirectHandler):
    """A redirect would carry the key to another address."""

    def redirect_request(self, *args: Any, **kwargs: Any) -> None:
        return None


def post(path: str, data: Dict[str, Any], key: str, base: str = BASE, timeout: float = 60) -> Dict[str, Any]:
    """One request, once. It is never sent again by itself: a drawing may have been paid for even if no answer came."""
    parts = urllib.parse.urlsplit(base)
    if parts.scheme != "https" and parts.hostname not in ("127.0.0.1", "localhost", "::1"):
        raise ServiceError("input", "the address of the service must start with https")
    request = urllib.request.Request(base.rstrip("/") + path, json.dumps(data).encode("utf-8"), method="POST",
                                     headers={"Authorization": "Bearer " + key, "Content-Type": "application/json"})
    try:
        with urllib.request.build_opener(_Stay).open(request, timeout=timeout) as answer:
            status, raw = answer.status, answer.read(80 * 1024 * 1024)
    except urllib.error.HTTPError as exc:
        status, raw = exc.code, exc.read(1024 * 1024)
    except ValueError:  # its text would hold the key
        raise ServiceError("key", "the request could not be made: look at the key and the address") from None
    except (urllib.error.URLError, http.client.HTTPException, OSError) as exc:
        reason = getattr(exc, "reason", exc)
        if isinstance(reason, (TimeoutError, socket.timeout)):  # two kinds until Python 3.10; it was reached and is still at work, or lost: which, nobody can tell
            raise ServiceError("service", f"the service did not answer within {round(timeout)} seconds. "
                               "What was asked for may have been paid for all the same, and is not asked for again by itself") from None
        raise ServiceError("service", f"the service could not be reached: {reason}") from None
    try:
        body = json.loads(raw)
    except ValueError:
        body = None
    if status >= 300 or not isinstance(body, dict):
        raise explain(status, body)
    if isinstance(body.get("base_resp"), dict) and body["base_resp"].get("status_code"):
        raise explain(status, body)
    return body


def look(picture: str, prompt: str, key: str, model: str = LOOK_MODEL, base: str = BASE) -> str:
    """What a vision model says about a picture (a data: address). An OpenAI-style chat request, so other services fit."""
    data: Dict[str, Any] = {"model": model, "messages": [{"role": "user", "content": [
        {"type": "text", "text": prompt}, {"type": "image_url", "image_url": {"url": picture}}]}]}
    if model == "MiniMax-M3":
        data["thinking"] = {"type": "disabled"}
    body = post("/chat/completions", data, key, base, 120)
    try:
        text = body["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        text = None
    if not isinstance(text, str) or not text.strip():
        raise ServiceError("service", "the service gave no answer about the picture")
    return text


def fields(model: str, prompt: str, aspect: str, area: str) -> Dict[str, Any]:
    """What a request says besides its pictures. MiniMax takes a shape and an area, OpenAI and its like a size in dots."""
    said: Dict[str, Any] = {"model": model, "prompt": prompt, "n": 1, "output_format": "png"}
    if model.startswith("MiniMax"):
        return {**said, "aspect_ratio": aspect, "area": area, "response_format": "b64_json"}
    width, height = size_of(aspect)
    return {**said, "size": f"{width}x{height}"}


def size_of(aspect: str, dots: int = 1024 * 1024) -> List[int]:
    """'3:2' and about how many dots: width and height in steps of 16."""
    a, b = (float(v) for v in aspect.split(":"))
    return [max(1, round((dots * k) ** 0.5 / 16)) * 16 for k in (a / b, b / a)]


def edit(pictures: List[str], prompt: str, key: str, aspect: str = "1:1", area: str = "1K", model: str = EDIT_MODEL,
         base: str = BASE, mask: str = "") -> str:
    """A picture drawn from others (data: addresses in, one out). It can take minutes. `mask`: a PNG of the same size, clear where
    the picture may change; MiniMax has none and refuses it."""
    data = {**fields(model, prompt, aspect, area), "images": [{"image_url": p} for p in pictures]}
    if mask:
        data["mask"] = {"image_url": mask}
    return _drawn(post("/images/edits", data, key, base, 900))


def create(prompt: str, key: str, aspect: str = "1:1", area: str = "1K", model: str = EDIT_MODEL, base: str = BASE) -> str:
    """A picture drawn from words alone: a new character. It can take minutes."""
    return _drawn(post("/images/generations", fields(model, prompt, aspect, area), key, base, 900))


def _drawn(body: Dict[str, Any]) -> str:
    """The picture in the service's answer, as a data: address."""
    items = body.get("data")
    item = items[0] if isinstance(items, list) and items and isinstance(items[0], dict) else {}
    if item.get("error"):
        raise explain(200, item)
    raw = item.get("b64_json")
    if not isinstance(raw, str) or not raw:
        raise ServiceError("service", "the service sent no picture")
    return as_url(raw)


def as_url(raw: str) -> str:
    """Bare base64 as a data: address, by what the picture itself says it is."""
    try:
        start = base64.b64decode(raw[:64])
    except ValueError:
        raise ServiceError("service", "the service sent something that is not a picture") from None
    kind = "image/png" if start.startswith(b"\x89PNG") else "image/jpeg" if start.startswith(b"\xff\xd8") else \
        "image/webp" if start[8:12] == b"WEBP" else ""
    if not kind:
        raise ServiceError("service", "the service sent something that is not a picture")
    return f"data:{kind};base64,{raw}"


def fill(value: Any, slots: Dict[str, Any]) -> Any:
    """A workflow with its {{slots}} filled. A value that is one slot alone keeps its kind: a number stays a number."""
    if isinstance(value, list):
        return [fill(v, slots) for v in value]
    if isinstance(value, dict):
        return {k: fill(v, slots) for k, v in value.items()}
    if not isinstance(value, str):
        return value
    whole = re.fullmatch(r"\{\{([\w.]+)\}\}", value)
    if whole and whole[1] in slots:
        return slots[whole[1]]
    return re.sub(r"\{\{([\w.]+)\}\}", lambda m: str(slots.get(m[1], m[0])), value)


def flow(graph: Dict[str, Any], slots: Dict[str, Any], base: str, key: str = "", timeout: float = 900, wait: float = 1) -> str:
    """One run of a workflow (the file of "Export (API)", with slots as in docs/parts/painter.md). `image` and `mask` in slots are
    data: addresses; they are uploaded when the workflow asks for files."""
    text, base = json.dumps(graph), base.rstrip("/")
    values: Dict[str, Any] = {"avoid": AVOID, "seed": random.getrandbits(32), "strength": 0.75, "width": 1024, "height": 1024,
                              **{k: v for k, v in slots.items() if v is not None}}
    for name in ("image", "mask"):
        if values.get(name) and "{{" + name + "}}" in text:
            values[name] = _upload(values[name], base, key)
    run = _json(base + "/prompt", key, {"prompt": fill(graph, values)}).get("prompt_id")
    if not run:
        raise ServiceError("service", "the workflow was not taken")
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        done = _json(f"{base}/history/{urllib.parse.quote(str(run))}", key).get(run)
        if done:
            status = done.get("status") or {}
            if status.get("status_str") == "error":
                said = [m[1].get("exception_message", "") for m in status.get("messages", []) if m[0] == "execution_error"]
                raise ServiceError("service", "the workflow failed" + (": " + said[0].strip() if said else ""))
            files = [f for out in (done.get("outputs") or {}).values() for f in out.get("images", [])]
            if not files:
                raise ServiceError("service", "the workflow saved no picture")
            file = next((f for f in files if f.get("type") == "output"), files[0])
            query = urllib.parse.urlencode({k: file.get(k, "") for k in ("filename", "subfolder", "type")})
            return as_url(base64.b64encode(_fetch(f"{base}/view?{query}", key)).decode("ascii"))
        time.sleep(wait)
    raise ServiceError("service", f"the workflow did not end within {round(timeout)} seconds")


def _upload(picture: str, base: str, key: str) -> str:
    head, _, body = picture.partition(",")
    kind, line = head[5:].split(";")[0], secrets.token_hex(12)
    data = (f'--{line}\r\nContent-Disposition: form-data; name="image"; filename="painter-{line}.{kind.split("/")[-1]}"\r\n'
            f"Content-Type: {kind}\r\n\r\n").encode() + base64.b64decode(body) + f"\r\n--{line}--\r\n".encode()
    got = json.loads(_fetch(base + "/upload/image", key, data, "multipart/form-data; boundary=" + line))
    return "/".join(v for v in (got.get("subfolder"), got["name"]) if v)


def _json(url: str, key: str, data: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    return json.loads(_fetch(url, key, None if data is None else json.dumps(data).encode("utf-8"), "application/json"))


def _fetch(url: str, key: str, data: Optional[bytes] = None, kind: str = "") -> bytes:
    headers = {**({"Authorization": "Bearer " + key} if key else {}), **({"Content-Type": kind} if data is not None else {})}
    try:
        with urllib.request.build_opener(_Stay).open(urllib.request.Request(url, data, headers), timeout=120) as answer:
            return answer.read()
    except urllib.error.HTTPError as exc:
        try:
            body = json.loads(exc.read(1024 * 1024))
        except ValueError:
            body = None
        raise ServiceError(explain(exc.code, body).kind, f"the workflow server refused it: {said_in(body)['text'] or exc.code}") from None
    except (urllib.error.URLError, http.client.HTTPException, OSError) as exc:
        raise ServiceError("service", f"the workflow server could not be reached: {getattr(exc, 'reason', exc)}") from None
