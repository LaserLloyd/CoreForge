# stage: soft parts of a figure

A soft part of a [character](stage.md) from one picture, moving with weight: a chest, buttocks, a belly, thighs, cheeks; from the front, the back or
the side, upright, lying or bent over. A slap or a poke is a dent, a wave that runs out from it, and a rebound. Comes with the part `stage`.

`soft` in the face of a picture ([RIGS.md](../RIGS.md)) lists the parts. Lengths are dots of the picture, y goes down:

```json
"gravity": [0, 1],
"soft": [
  { "kind": "bust", "name": "chest", "at": [512, 700], "size": [190, 130], "fold": [[512, 610], [512, 800]], "material": "tight" },
  { "kind": "buttocks", "at": [500, 900], "size": [210, 150], "turn": 8, "fold": [[505, 770], [495, 1040]], "lively": "lively" },
  { "kind": "belly", "mask": "belly-mask", "hold": "left" }
]
```

| Key | What it is |
|---|---|
| `kind` | `bust` `buttocks` `belly` `thigh` `cheek`, or `flesh` for anything else that is round. `hair`, `chest`, `soft` and the other older kinds are springs and play as before |
| `at` `size` `turn` | its middle, half its width and height, and its turn in degrees: the part itself. A ring around it goes along and lets go |
| `mask` | the name of a picture that is white where something may move; beside or instead of `at` and `size`. What it leaves out (an arm, a neckline that is fixed) stays |
| `hold` | where it is attached: `"behind"` for a part that faces us or shows us its back (as when it is not said), a side of the oval (`"top"` `"bottom"` `"left"` `"right"`, turned with it) for one seen from the side, or a point |
| `fold` | two points: the line where two halves meet. Each swings by itself and knocks on the other |
| `material` | what lies over it: `bare` `tight` `loose` `stiff` (armour, a thick jacket). It sets how much is left of the movement and how wide its surroundings go along |
| `lively` | `"subtle"` `"natural"` `"lively"`, or a number: 1 as it comes |
| `weight` `bounce` | heavier is slower; bouncier swings longer. 1 as it comes |
| `on` | what carries it: `"head"`, `"body"`, or a name your app carries (`carry`, below) |
| `inputs` | how much of each cause it feels: `turn` `nod` `tilt` `sway` `rise` `breath` `laugh` `push` |
| `name` | what the events call it; else its kind |

Every number of a preset can be set by its name, and counts as it is: `hz` (swings in a second), `damp` (0 swings for ever, 1 not at all), `ripple` (0 a lump,
near 1 waves run across it), `firm`, `far` (from here on it gets stiffer and stiffer) and `thick`, both as shares of half its width, `sag` (how far weight
has it hang, as a share of `far`), `gain` (how much of its carrier's movement it feels), `depth` (how much is seen of what comes forward), `along` (how wide the ring is).

**Which way weight pulls.** `gravity` in the face is the pull the picture was drawn with, `[0, 1]` when it is not said. A figure that lies in the
picture has the same; a picture that is stored on its side has `[1, 0]`; seen from straight above it is `[0, 0]`. Standing still, a figure is its
picture, dot for dot. When it is turned, or weight pulls another way, the part hangs another way.

## Events

They are on the character's stand-in, which your page or an export draws by steps of its own:

```js
const she = bot.standIn();
she.draw(g, 512, 1 / 60);                                        // once for every picture: canvas context, side, seconds
she.touch('slap', { at: [420, 880], to: [1, 0], hard: 1 });      // → ['buttocks'], the parts it landed on
const hand = she.press({ at: [512, 700] });  hand.to([20, -8, 0]);  hand.free();
```

| Call | What it does |
|---|---|
| `touch(name, { at, to, hard, size, nudge })` | `slap` `pat` `poke` `squeeze`. `at` is a place of the package, `to` a direction `[x, y]`; a squeeze closes along it. `size` in dots. `nudge`: how much the whole figure gives, `0` for not at all |
| `hit({ at, to: [x, y, z], hard, size, nudge })` | one blow; z towards us, so `[0, 0, -1]` goes straight in, as when `to` is not said |
| `press({ at, size })` | a pointer or a hand that stays. `to([x, y, z])`: how far it has gone since, in dots; `free()` lets go. `on`: the parts under it |
| `move(name)` | the whole figure: `jump` `hop` `bob` `land` `startle` `step` `sway` `lean` `hit` |
| `gravity([x, y])` | which way weight pulls now; nothing: as drawn |
| `carry([x, y, angle], part)` | your app moves and turns the picture itself: how far, in dots, and radians about its middle. With `part`, a part that regions name in `on`. It moves no picture, only what hangs on it |

A place is seen only once the character has been drawn. The same steps and events give the same pictures. With less motion soft parts stand still.

**Based on.** The body: linear elasticity on a grid, blows as in Dynamic Kelvinlets (de Goes and James, 2018), semi-implicit Euler in small fixed
steps. Its shape: a height field, a dome over the distance to the edge. The picture: inverse warping by a map of shifts (Gustafsson, 1993), the
inverse found by fixed-point iteration (Chen and others, 2008). What comes forward is magnified by the slope of its height (parallax to the first
order) and lighter by its height. Own code; the presets are chosen by eye.
