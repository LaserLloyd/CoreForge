# The pictures between: `python -m forgeui between`

A character that was built with drawn mouths ([maker.build.md](parts/maker.build.md)) has a handful of pictures of the same head: the mouth shut,
open, round, showing teeth. This draws the ones between them, once. A page then only plays pictures that exist, and bends nothing.

```
pip install "coreforge[between]"                                   # torch, numpy, scipy, pillow: about 1 GB; nothing else here needs it
python -m forgeui between mira.json                                 # writes mira.strips.json
python -m forgeui between mira.json --more mira-more.json           # with keys that were drawn later for the same picture
python -m forgeui between mira.json --server http://127.0.0.1:8188  # a ComfyUI server draws; no torch needed here
```

In `python -m forgeui avatar` it is the last step and happens by itself ([maker.smooth.md](parts/maker.smooth.md)); a page with a ComfyUI server does the same in the browser.

**The networks** are not part of CoreForge. They are fetched at first use, after you have seen what they are, and their checksum is compared:

| | Size | License | From |
|---|---|---|---|
| FILM, "Frame Interpolation for Large Motion", Google Research; as TorchScript by dajes | 138 MB | Apache-2.0 | [frame-interpolation-pytorch](https://github.com/dajes/frame-interpolation-pytorch) 1.0.2 |
| RIFE 4.25, hzwer | 23 MB | MIT, the model too | [Practical-RIFE](https://github.com/hzwer/Practical-RIFE) |

The code that runs RIFE's network is the author's, shortened, in `forgeui/between/rife_net.py` with its license. FILM's file carries its own. It needs torch
before 2.9, because newer ones no longer open such files.

**On a server** it is the workflow `forgeui/between/workflow.json`, with nodes ComfyUI brings itself from 0.20 on, and `film_net_fp16.safetensors` or
`rife_v4.25.safetensors` in `models/frame_interpolation` ([files](https://huggingface.co/Comfy-Org/Frame-Interpolation)). Tried against a stand-in with the same answers, not
against a real server yet.

## A turn of the head, if you want one

Four pictures more, about $0.17 with MiniMax, or six for $0.26: the whole character with its head turned, half way and about 35 degrees, to each side; the two extra ones show the
head where the far ear has just gone behind the cheek. What disappears is what the networks cannot draw, so a pose at that moment helps most. Ask an image service
for them with `UIComponents.maker.sums.turnedTo('left18', keep)` and look at each: is a mole still on the same cheek, are both ears there, are the clothes where they were?
Then

```
python -m forgeui between mira.strips.json --turn left35=a.png --turn left18=b.png --turn right18=c.png --turn right35=d.png
```

adds the strip `turn`: the whole picture, seven frames between two poses, fifteen where they are more than 18 degrees apart, about 1.6 MB and a minute and a half on a small computer. RIFE draws them, because FILM smears
hair; a frame with a hole or a leap in it is left out. A ghost of an ear or a nose can pass: look at the frames (`--frames`), and add a pose half way when you see one. A character that is cut out of its background needs these pictures cut out as well. The mouth is drawn from the front only, so a character turns while it listens or thinks, and speaks when it is back.

## What it does

1. Lays every take on the resting picture. Only the lips, the chin and the line of the jaw stay: a drawn "oh" also folds the cheek, and that would flash with the speech.
2. Draws three pictures for each way in the list below, with FILM. Each is compared with what its two neighbours lead one to expect. One that is torn sends the whole way to RIFE;
   torn again, and the way is left out. A shape no way leads to is left out too, and said.
3. Takes only the first and the last of the three for a lid, from RIFE: in the middle one the iris shines through the lid, with either network.
4. Finds frames of different ways that look alike. There the mouth may change over, so a vowel goes to a vowel without shutting.
   Flat drawings with hard lines and black lips defeat both networks: there a way is one step from drawing to drawing, as in drawn animation, and the stage
   gives each drawing the time a whole way would take.
5. Does the same for `happy` (`--moods`): from the resting face over a quiet laugh to the whole one. Where lips tear on the way to a grin, a mouth of the speech lies between, such as `ajar` or shut `teeth`.
6. Writes one sheet for the mouth, one for the lids and one for each mood. The takes they replace go, unless `--keep-takes`.

**What helps most** is a mouth half open (`ajar`), one slightly round (`soft`) and an eye half shut (`half`): with half the way to go hardly anything tears. Big mouths, a shout from a smile, do.

**A round mouth that is drawn too large**, more than 0.8 of `open`, pops out of calm talk. The way to it then ends early, at the last frame that is small enough.

**How long, how large:** on four threads of a mini-PC about 5 s for a picture with FILM and 0.2 s with RIFE, so some minutes for a character; a graphics card takes seconds. 
Each frame is kept as large as a stage of 512 dots shows it, the mouth and the lids twice that for sharp screens, and each sheet gets the lowest WebP quality that stays within 4.6 of 255 of its frames: the mouth is 0.2 to 0.6 MB (`--size`, `--quality` to choose yourself). The takes that stay, turns and other moods, are packed by the same rule.

## A head from several sides: the strip `turn`

Frames of the whole picture, with the keys `front` and one or more whose names begin with `left` and `right` (the side of the picture she looks to) and end with
the angle in degrees, such as `left35`, `left18`, `front`, `right18`, `right35`: give the angle it really has, for the frames are spread by it; `at` is the whole picture. The stage plays it while the character listens, thinks or looks around, the eyes
going first, and brings the head back to the front before it speaks. Mouth, lids and moods are those of the front and are seen there only.
Of each frame only the head is shown, with its hair and ears, down to the middle of the neck; the body stays that of the picture and goes on moving. So a body that shifts
a little in the drawn frames does no harm, but hair that hangs below the shoulders is that of the picture from there on.
It can blink at a side too, when that side is drawn with its eyes shut: further frames of the same sheet, named under its key as the lids of the front are,
`"lids": { "right35": { "half": 33, "down": 34 } }`; `half` may be missing. Without them it does not blink while it is turned.

## The format: `strips` in a `face`

```json
"strips": {
  "mouth": { "sheet": "strip-mouth", "cell": [420, 262], "count": 40, "at": [290, 470, 460, 287],
    "keys": { "shut": 0, "ajar": 4, "open": 12 }, "ways": [["shut", "ajar", [0, 1, 2, 3, 4]]], "links": [[3, 17]] },
  "lids": { "sheet": "strip-lids", "cell": [265, 90], "count": 7, "at": [366, 331, 265, 90], "keys": { "up": 0, "half": 3, "down": 6 }, "ways": [["up", "half", [0, 1, 2, 3]]] } }
```

| Key | |
|---|---|
| `sheet` | a picture in `images`: the frames row by row, from the left. A row holds as many as fit: the sheet's width divided by the cell's |
| `cell`, `count` | the size of a frame in the sheet, in dots; how many there are (the last row may not be full) |
| `at` | where a frame lies on the picture, in the units of the character |
| `keys` | which frame is which shape. Mouth: `shut` `ajar` `openMid` `open` `wide` `teeth` `soft` `roundMid` `round` (the two with Mid: calm mouths on the way to clear ones, when a later file of `--more` opens further); lids: `up` `half` `down`; a mood, which has its own name (`happy`): `rest`, `happy` and, for a laugh that moves, `laugh` between them. Any but the first may be missing |
| `ways` | from one shape to another, frame by frame, both ends included |
| `links` | pairs of frames that look alike |

**Frame 0 is the resting picture itself.** All frames of a strip have the same soft edge, so two of them may be mixed. Mix neighbours of the mouth, never of the lids. A kit that does not
know `strips` bends the picture as before.
