"""What the tool does. Each function here has the id of one of [[modes]] in app.config.toml.

    def shout(job):
        job.step(0.5, "Shouting")                        # how far it is, 0 to 1, and what goes on; also where Stop takes hold
        job.file("loud.txt", job.text.upper())           # a file to download, as many as you like
        return "Done: **" + job.text.upper() + "**"      # what the page shows, as Markdown

job.text is what was typed, job.files a list of (name, text), job.choice what was chosen, job.settings the settings.
raise Cannot("...") says why it did not work, in words for the person.

To let another program do the work, start it here: subprocess.Popen([...]) and a job.step() for each line it writes.
"""

import csv
import html
import io
import json
import re
from collections import Counter


class Cannot(Exception):
    """It did not work, and the text says why."""


# ---- a table into another kind of table


def read_table(name, text):
    text = text.strip()
    if text[:1] in "[{":
        try:
            data = json.loads(text)
        except ValueError as no:
            raise Cannot(f"{name}: this begins like JSON, but line {getattr(no, 'lineno', 1)} is not.") from no
        rows = data if isinstance(data, list) else [data]
        if not all(isinstance(r, dict) for r in rows):
            raise Cannot(f"{name}: a list of records is needed, such as [{{\"name\": \"Rye loaf\"}}].")
        return [{k: "" if v is None else str(v) for k, v in r.items()} for r in rows]
    if text.startswith("|"):
        lines = [[c.strip() for c in line.strip().strip("|").split("|")] for line in text.splitlines() if not re.fullmatch(r"[\s|:-]+", line)]
    else:
        first = text.split("\n")[0]
        between = max("\t;,", key=first.count)
        lines = list(csv.reader(io.StringIO(text), delimiter=between, skipinitialspace=True))
    lines = [line for line in lines if any(line)]
    if len(lines) < 2:
        raise Cannot(f"{name}: a table needs a line with the names of the columns, and at least one line under it.")
    return [dict(zip(lines[0], line)) for line in lines[1:]]


def as_csv(rows, names, between):
    out = io.StringIO()
    writer = csv.DictWriter(out, names, delimiter=between, restval="", lineterminator="\n")
    writer.writeheader()
    writer.writerows(rows)
    return out.getvalue()


def as_markdown(rows, names):
    line = lambda cells: "| " + " | ".join(str(c).replace("|", "\\|") for c in cells) + " |"  # noqa: E731
    return "\n".join([line(names), "|" + "---|" * len(names), *(line(r.get(n, "") for n in names) for r in rows)]) + "\n"


def as_page(rows, names, title):
    cells = lambda tag, list_: "".join(f"<{tag}>{html.escape(str(c))}</{tag}>" for c in list_)  # noqa: E731
    return (f'<!DOCTYPE html>\n<meta charset="utf-8"><title>{html.escape(title)}</title>\n<style>body{{font:16px system-ui;margin:2rem}}'
            "td,th{padding:.4rem .8rem;border-bottom:1px solid #ccc;text-align:left}</style>\n<table>\n<tr>" + cells("th", names) + "</tr>\n"
            + "\n".join("<tr>" + cells("td", (r.get(n, "") for n in names)) + "</tr>" for r in rows) + "\n</table>\n")


def convert(job):
    given = [*([("table.csv", job.text)] if job.text.strip() else []), *job.files]
    parts = []
    for n, (name, text) in enumerate(given):
        job.step(n / len(given), f"Reading {name}")
        rows = read_table(name, text)
        names = list(dict.fromkeys(k for r in rows for k in r))
        stem = name.rsplit(".", 1)[0]
        ending, made = {"JSON": ("json", lambda: json.dumps(rows, indent=2, ensure_ascii=False) + "\n"), "CSV": ("csv", lambda: as_csv(rows, names, job.settings["separator"])),
                        "Markdown": ("md", lambda: as_markdown(rows, names)), "Web page": ("html", lambda: as_page(rows, names, stem))}[job.choice]
        out = made()
        job.file(f"{stem}.{ending}", out)
        lines = out.splitlines()
        shown = "\n".join(lines[:40]) + (f"\n… {len(lines) - 40} more lines in the file" if len(lines) > 40 else "")
        parts.append(f"**{len(rows)} rows, {len(names)} columns** from {name}\n\n" + (as_markdown(rows[:40], names) if ending == "md" else f"```{ending}\n{shown}\n```"))
    return "\n\n".join(parts)


# ---- a question to a text


SMALL = set("a an and are as at be by do does for from how i in is it its of on or our the their there they this to was we what when where which who why will with you your".split())
word_list = lambda text: re.findall(r"[^\W_]+", text.lower())  # noqa: E731


def ask(job):
    question, _, rest = job.text.strip().partition("\n")
    texts = [*([("the text", rest)] if rest.strip() else []), *job.files]
    if not texts:
        raise Cannot("There is only a question. Put the text under it, or drop it as a file.")
    wanted = {w for w in word_list(question) if w not in SMALL}
    found = []
    for n, (name, text) in enumerate(texts):
        job.step(n / len(texts), f"Reading {name}")
        for place, sentence in enumerate(re.split(r"(?<=[.!?;])\s+", " ".join(text.split())), 1):
            have = wanted & set(word_list(sentence))
            if have:
                found.append((len(have) / len(wanted), name, place, sentence, have))
    found.sort(key=lambda f: -f[0])
    if not found or found[0][0] < 0.5:
        return "**The text does not say.**" + (f"\n\nNearest to it: “{found[0][3]}”" if found else "")
    best = [f for f in found if f[0] >= found[0][0] * 0.8][:3]
    mark = lambda s, have: re.sub(r"[^\W_]+", lambda m: f"**{m[0]}**" if m[0].lower() in have else m[0], s)  # noqa: E731
    return "\n\n".join(f"{mark(sentence, have)}  \n*{name}, sentence {place}*" for _much, name, place, sentence, have in best)


# ---- how a text reads


def measure(job):
    text = "\n\n".join([job.text, *(t for _name, t in job.files)]).strip()
    words = word_list(text)
    sentences = [s for s in re.split(r"(?<=[.!?])\s+", " ".join(text.split())) if s]
    job.step(0.5, "Counting")
    often = Counter(w for w in words if w not in SMALL and len(w) > 2).most_common(6)
    long = [s for s in sentences if len(word_list(s)) > 25]
    out = [f"| What | How many |\n|---|---|\n| Words | {len(words)} |\n| Sentences | {len(sentences)} |\n| Words in a sentence | {len(words) / max(1, len(sentences)):.0f} |\n| To read | {max(1, round(len(words) / 220))} min |",
           "**Most often:** " + ", ".join(f"{w} ({n})" for w, n in often)]
    if long:
        out.append("> [!NOTE] Longer than 25 words\n" + "\n>\n".join("> " + s for s in long))
    return "\n\n".join(out)
