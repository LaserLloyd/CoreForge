# Libraries by other people

ThemeForge itself is MIT-0 and needs nothing in here. Each folder is one library, copied byte for byte, that one
optional part can use. It keeps its own license, so an app that ships it ships its `LICENSE` file too.

| Folder | What | License | Used by |
|---|---|---|---|
| `headaudio/` | HeadAudio 1.1.0 by Mika Suominen: mouth shapes from speech, in the browser | MIT | [lips](../docs/parts/lips.md) |
| `viseme-model/` | The viseme model of talking-avatar (InterviewFlowAI, commit 489c0b8, trained on LibriTTS-R, CC BY 4.0): which mouth belongs to a sound | MIT | [hearing](../docs/parts/hearing.md) |
| `marked/` | marked 18.4.5 by Christopher Jeffrey and contributors: reads Markdown | MIT | [markdown](../docs/parts/markdown.md) |
| `dompurify/` | DOMPurify 3.5.2 by Cure53 and contributors: cleans HTML | Apache-2.0 or MPL-2.0, taken as Apache-2.0 | [markdown](../docs/parts/markdown.md) |
| `highlight/` | highlight.js 11.13.0 by Ivan Sagalaev and contributors, its common languages: colours code | BSD-3-Clause | [markdown](../docs/parts/markdown.md), optional |
| `temml/` | Temml 0.14.1 by Ron Kok: turns TeX into MathML; with the font STIX Two Math 2.13 b171 by the STIX Fonts Project Authors | MIT; the font OFL-1.1 (`OFL.txt`) | [maths](../docs/parts/maths.md) |
| `face-finder/` | Four MediaPipe models by Google: where a face is, its points, what is a person, where the arms are | Apache-2.0 | [finder](../docs/parts/finder.md) |
| `pet-finder/` | frederic by Marek Żyła: a cat's eyes, mouth and ears; its two models in a smaller form | MIT | [finder](../docs/parts/finder.md) |

`SOURCE.json` in each folder names the origin, the commit and the checksum of every file; `tests/test_tools.py`
compares them. Do not edit a file here. To update one, copy the new files whole and write the new `SOURCE.json`.
