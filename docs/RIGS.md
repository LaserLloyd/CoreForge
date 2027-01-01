# The character package (`forge-rig`, version 1)

What the part [stage](parts/stage.md) plays, and what a person or an AI
agent can write by hand. It is one JSON file. The engine knows no animals and no body parts: it moves
**channels**, and the package says what each channel does to which part. Examples: `src/rigs/person.json`
(shapes), `src/rigs/frog.json` (pixels), `src/faces/mira.json` (a picture that is bent); more in `src/animals/` and `src/faces/`.

## The file

| Key | What it is |
|---|---|
| `format`, `version` | `"forge-rig"`, `1`. A higher version is refused with a clear message; a lower one is brought up to date by a migration step |
| `name`, `author`, `license`, `origin` | who made it, how, and what others may do with it. The stage shows only the name |
| `size` | `[width, height]` in the drawing's own units; everything below uses them |
| `views` | what a named view shows when somebody set it: `{ shoulders: { x, y, w } }`, for `face`, `shoulders`, `waist`, `whole`; the others are worked out |
| `focus` | the circle people see: centre `x`, `y`, width `w`; `face` is the width of the face. A face under 45% of the circle is moved closer |
| `shape` | `"full"`: shown as the whole picture in a frame. Left out, the character is shown in a circle. The option `shape` of a stage comes first |
| `style`, `rate` | `"smooth"`, or `"stepped"` with 8 to 12 drawings a second |
| `pixel` | `true`: whole-number scaling, whole-cell moves, no turning or stretching |
| `backdrop`, `palette` | a colour behind everything; colours by name (one letter each for `rows`) |
| `images` | pictures by name: `data:` PNG, JPEG or WebP, or files beside the package. Never SVG, never another site |
| `template` | which layout it follows: `flat-front-face`, `wide-mouth`, `round-animal`, `screen-face`, `bent-picture` |
| `features` | `eyes`, `brows`, `mouth`: `present`, `covered` or `none`. For tools; the engine goes by the parts that are there |
| `moods` | the moods allowed. Leave `angry` out for a character that should never look it |
| `personality` | `energy`, `curiosity`, `sleepiness` from 0 to 1, `sleep: false` to stay awake |
| `parts`, `clips`, `extras` | below |

Keys the engine does not know stay in the file, so a newer tool's work survives an older app. Kinds and
channels of your own take a prefix (`"myapp.glow"`); an engine that does not know a kind leaves it out.

## A part

| Key | What it is |
|---|---|
| `id`, `tags` | its own name; the names clips use (`hair`, `ears`), so one clip fits many characters |
| `parent` | moves with that part. `pivot` is the point it turns around |
| `z` | drawing order, low first |
| `art` or `arts` | one drawing, or several by name. `rest` is the one shown first |
| `swap` | which drawing: `{ "by": "mouth" }`, or by a channel past its marks: `{ "by": "lids", "at": [[0.3, "half"], [0.86, "shut"]] }` |
| `moves` | per channel, what a value of 1 adds: `x`, `y`, `rotate` (degrees), `scaleX`, `scaleY`, `skewX`, `opacity`. -1 does the opposite |
| `mask` | seen only inside the first shape of that part: an iris in its eye |
| `lag` | follows late, like hair: `hz` (2 to 3), `damp` (0.2 to 0.5), `turn`, `shift`, `most` in degrees |
| `opacity` | 0 to 1; start at 0 and let a channel bring it in |

A drawing is one of `{ "draw": [{ "path", "fill", "stroke", "width", "opacity" }] }`,
`{ "rows": ["..aa..", …], "at": [x, y] }`, `{ "image": "sheet", "crop": [x, y, w, h], "at": [x, y, w, h] }`.
A picture that lies on a bent face and moves with it has `with` and `of`: [stage.cloth.md](parts/stage.cloth.md).

## A face on a picture

A picture can move without being taken apart: an `image` drawing with a `face` is bent. The stage works out, for each dot of
the screen, where on the picture it comes from now that the jaw has dropped or the lids are down (WebGL 2; the program is
`src/parts/stage/paint.js`). One such part is a whole character; the part [maker](parts/maker.md) writes it.

```json
{ "image": "picture", "at": [0, 0, 480, 480], "face": {
  "head": { "x": 240, "y": 210, "w": 190, "h": 240, "turn": 0 }, "neck": [240, 350],
  "eyes": [{ "from": [180, 190], "to": [215, 190], "up": [198, 182], "down": [198, 199], "iris": [198, 190], "brow": [198, 165] }],
  "mouth": { "from": [205, 270], "to": [275, 270], "top": [240, 272], "bottom": [240, 272], "chin": [240, 320] },
  "bones": [{ "at": [180, 120], "tip": [150, 40], "wide": 24, "how": "feels" }] } }
```

| Key | What it is |
|---|---|
| `head` | the oval of the head: middle, width, height, and how far it leans on the picture, in degrees. `neck` is what it turns about |
| `eyes` | up to 4. `from` and `to` are the corners, left first; `up` and `down` the middle of each lid. `lid` and `lash`, two `#rrggbb` colours, colour a painted lid, for flat drawings; without them the lid is made from the skin around the eye |
| `mouth` | the corners, the middle of the upper and the lower lip where they meet (the same point when it is closed), the chin. `open` 0.1 to 2: how far it opens; `nose`: how much above it moves along, in half mouths; `inside`, `tongue`, `teeth`: colours; `teeth` `""` for none. For a large drawn mouth `above` and `below`, eight points each from corner to corner, closer together at the corners (`x = -cos(n π / 7)`, in half mouths): the edge of all that is drawn of it, so that it closes as one piece; also in a take. `room`, `[x, y, w, h]`: the box around it on the picture |
| `speaks` | what a face without drawn mouths does (one that has a strip or takes speaks with those): `"still"` keeps the mouth shut, and head, brows and the ring do the talking; `"bent"`, or nothing, as in older files, pulls the mouth of the one picture open |
| `bones` | up to 12 pieces that move by themselves: where it is attached, its tip, how wide to each side (or two numbers, seen from `at` to `tip`: left, right), and `soft`: over how many dots beside that it lets go (small where a face or a line is near; without it, about as much again). `how`: `sways` `twitches` `bounces` `wags` `feels` `waves` `stays`, `hangs` (a pigtail: the tip comes last) and `perks` (an animal's ear: mood and a twitch). With `piece`, a place `[x, y, w, h]` on the picture, it moves a part that is cut out and drags nothing beside it; `from` is where that part lies on the sheet `pieces`. `spring`, a kind (`pigtail` `lock` `ear` `tail` `scarf` `tie` `earring`) or `{ kind, lively, weight, bounce, gain }`, gives it weight; two that hang alike part a little when one has `weight` 1.1. In it, `limit` is how many degrees it may turn, one number or `[against the clock, with it]`, and `stops` up to 6 circles `[x, y, r]` or thick lines `[x, y, x, y, r]` of the picture that it does not swing into, a neck, a shoulder; what lies on one as drawn goes no deeper |
| `keeps` | spots that no strip may change, `[x, y, radius]` each: a mole, a scar. For `python -m forgeui between` |
| `keep` | the marks of this face in words ("braces, a mole beside the mouth"), for whoever draws it another face later: pass it to the maker as `keep` |
| `drawn` | `true`: the picture is a drawing. A strip then takes everything a drawn mouth changed, not the lips and the jaw alone |
| `soft` | soft parts that move with weight, a chest, a belly; with `gravity`, which way weight pulled when the picture was drawn: [stage.soft.md](parts/stage.soft.md) |
| `pieces` | the name of the picture with the parts that are cut out, clear around them; the face's own picture then shows what is behind them |

**How it speaks.** The first line that fits counts, in the stage, in films and in the maker:

| The face has | It speaks with |
|---|---|
| `strips` | the pictures between its drawn mouths, frame by frame |
| `takes` of the mouth | the drawn mouths, changing from one to the next |
| `speaks: "still"` | its mouth shut; head, brows and the ring show that it speaks. The maker writes this into a character of one picture |
| `speaks: "bent"`, or nothing | the one picture, bent. Characters saved before there was `speaks` have nothing, and play as they always did |

It needs no `moves`: it follows all the channels below, and `wink` and `wave`. Parts of the usual kind can lie on it, such as a hat.

### Takes: other pictures of the same head

Where bending one picture cannot look good, a second one takes over: an open mouth with its real teeth, eyes that are shut, a smile, the head
turned. All of it is optional. A mouth that is missing takes the nearest drawn one; eyes, looks and turns that are missing are bent.

```json
"takes": {
  "mouth": { "open": T, "wide": T, "round": T, "teeth": T, "small": T, "smile": T, "frown": T },
  "eyes": { "shut": T },
  "looks": { "happy": T, "relaxed": T, "sad": T, "concerned": T, "surprised": T, "angry": T },
  "turns": { "left": T, "right": T } }
```

`T` is `{ "image": "take-open", "at": [x, y, w, h], "mouth": {}, "eyes": [], "head": {}, "nose": [x, y], "amount": 0.25 }`

| Key | What it is |
|---|---|
| `image`, `at` | a picture of `images`, and where it lies on the picture, in the same units. Its soft edge is in its alpha |
| `mouth` `eyes` `head` | the take's own points, named as above. A mouth needs `mouth`, shut eyes `eyes` (as many as the face has), a look one of the two, a turn all three. `brow` in an eye helps |
| `nose`, `amount` | for a turn: the tip of the nose, and how far it went, as a share of the head's width. `left` is the left of the picture |

Both pictures are bent to the geometry of the moment and one fades into the other, so lips lie on lips all the way. Of a picture of the mouth only the
lips and what is between them are used, the jaw is always that of the picture below; it fades in while the mouth moves. A look or a turn changes pictures
in a moment, in the middle of the way. A plain background is found and stands still. While it speaks, a look has the eyes and cheeks only, and the words have mouth and chin; afterwards it takes the whole face.
A sound whose picture is missing uses the nearest there is. A mouth, a blink and a look go together; while the head is
turned, the look is bent. `relaxed` borrows from `happy` and `concerned` from `sad`. All there, a look, a turn and shut eyes appear as they were drawn, laid on the picture: its light has to fit already.
A take without its picture or its points is left out, with a note.

### Strips: the pictures between

`"strips": { "mouth": {}, "lids": {} }` in a face are sheets of frames that were drawn once ([BETWEEN.md](BETWEEN.md) has the format and makes them). A mouth
with a strip is not bent at all: every frame is a place, neighbours are linked, and the mouth walks the shortest way from shape to shape, two neighbours mixed, so that it
is there when its sound begins. Lids show the nearest frame. Both go with the head. The sheets load after the character has started (`bot.whole` says when);
until then, and when one is missing or cut off, the takes speak, or the mouth stays shut.

**Mouths:** `closed` `smile` `frown` `small` `open` `wide` `round` `teeth`. Two are enough; a missing one is
replaced by its nearest. Give the mouth part its `width`, so the stage knows when it is too small to read.
**Eyes:** white, iris masked by it, a lid in skin colour that slides down, a lash line that swaps.

## Channels

| Channel | -1 to 1 |
|---|---|
| `head.turn` `head.tilt` `head.nod` | right is positive; down is positive for `nod` |
| `body.lean` `body.rise` `body.turn` | |
| `eyes.x` `eyes.y` | right and down |
| `lids` | 0 open, 1 shut |
| `brows.lift` `brows.tilt` | up; 1 is angry, -1 is worried |
| `breath` `voice` | 0 to 1 |
| `wink` | 0 open, 1 shut: the eye on the right side |
| `wave` | from the clips `greet` and `celebrate` |

Keep the amounts small. With layers: head 6° and 4% of the picture. A flat picture: 2° and 2%, because nothing
is painted behind it. Breath: 1% of the height at most. For depth, let near parts (nose) move a little more on
`head.turn` than far ones (back hair, the other way).

## A clip

```json
"tuckIn": { "length": 1600, "layer": "gesture", "priority": 1, "interrupt": true,
  "trigger": { "state": ["bored", "drowsy"] },
  "tracks": { "head.nod": [[0, 0], [120, -0.1], [400, 1], [1200, 1], [1600, 0]] },
  "swap": { "eyes": [[300, "shut"], [1300, null]] },
  "hide": { "ears": [[350, true], [1300, false]] },
  "order": { "head": [[300, 5], [1300, 20]] },
  "mask": { "head": [[300, "shell"], [1300, null]] },
  "marks": [[400, "hidden"]] }
```

Times are in ms. `tracks` add to what the character is doing; an ease can follow the value: `"snap"`,
`"linear"`, `"hold"`. `swap`, `hide`, `order` and `mask` name a part or a tag; `null` lets go. A mark fires the
stage's `mark` event, for a sound or a line of your own. With a `trigger` it plays by itself in those states;
any clip plays with `play('tuckIn')`. Speech cuts it off unless `interrupt` is `false`.

## A movement as a file of its own

```json
{ "format": "forge-clip", "version": 1, "name": "tuckIn",
  "needs": { "channels": ["tuck", "lids"], "tags": ["head"] }, "clip": { "length": 1600 } }
```

The part [motion](parts/motion.md) writes and reads these. `needs` is worked out from the clip. On a character that lacks a
channel or a tag, that row is left out and said; when nothing fits, the file is refused.

## A scene

`{ "format": "forge-scene", "version": 1, "size": [400, 400], "palette": {}, "loops": {}, "parts": [] }`: the parts are those of a
character. Each channel has a loop instead of a mind: `"clouds": { "kind": "drift", "seconds": 60, "from": 0 }`. `drift` goes from 0 to
1 and starts again, `sway` goes between -1 and 1, `pulse` between 0 and 1. `states` names when it shows. More in
[scenes](parts/scenes.md).

## How it moves

The numbers are `UIComponents.stage.feel`. Poses hold for 2 to 8 seconds and change in 0.2 to 0.3, with a small
dip before and a small overshoot after. Head and body choose apart, so eight poses each make 64 ways to stand.
A mouth stays at least 83 ms and closes within 150 ms of silence. Moving slowly all the time is what makes a
puppet look cheap; holding still and then moving with purpose does not.

## From a picture

The part [maker](parts/maker.md) writes such a package from one picture; [AVATARS.md](AVATARS.md) says how. [BETWEEN.md](BETWEEN.md) draws the pictures between its mouths.

## Not built, and where it would go

Several faces in one picture, and players for Lottie or VRM files. The slots are there: `background` and `ground` tags, `z`, `mask` and `marks`,
package keys that are kept, `clock: 'manual'` for one shared clock or an export to video.

## Checking one

`UIComponents.stage.check(rig)` gives `{ rig, notes }` or an error that says what is wrong. Limits: 12 MB,
160 parts, 1500 shapes, 60 pictures, 200 clips.
