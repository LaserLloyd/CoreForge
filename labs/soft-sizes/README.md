# Soft parts from small to far beyond life: size, volume, touch, clothes

Checks of [`softFigure`](../../docs/parts/stage.figure.md), the soft parts of a figure in space, on plain test shapes: half a ball on a board, and from
about 90 mm on a ball that hangs from it by a neck. They find what breaks when a part gets large, and what a change of the engine costs.

Node 20 or later and a clone of this repository. Nothing to install or to build: the source is run as it is.

```
cd labs/soft-sizes
node volume.mjs                                   # does each side keep what it holds? exit code 1 when not
node volume.mjs --sizes 240 --covers bra --minutes 3      # a walk of three minutes
node touch.mjs --size 240                         # seat, lap, floor, hand, pinch, fast bar: exit code 1 when one fails
node cloth.mjs                                    # what suit, bra and sports bra take off
node sizes.mjs --sizes 80,240 --moves even,run    # how it goes and what it costs
```

| Option | | |
|---|---|---|
| `--kind` | `bust` | `bust` `buttocks` `belly` `thigh` |
| `--size`, `--sizes` | 80,240,450 | the radius in mm. 80 is ordinary, from 200 on beyond life |
| `--cover`, `--covers` | | `bare` `tight` `loose` `bra` `sport` `stiff` |
| `--root` | this checkout | another checkout of the kit: before and after |
| `--moves` | all | `sizes.mjs`: `even` `filmed` (the walks of [labs/soft-walk](../soft-walk/README.md)) `run` `turn` `lean` `lie` `halt` |
| `--set` `--worn` | | JSON: other numbers for the parts (`sizes.mjs`) or the clothes (`cloth.mjs`) |
| `--json file` | | `sizes.mjs`: all numbers in a file |

`node tests/run/labs.mjs` runs the short form of the first two with the suite's other checks.

## How to read them

**volume.mjs** One line for each size and cover, for each move the least and the most a side held as it is seen, in % of what it was drawn with. That is
0.00 everywhere, because the last step of every picture sets the drawn skin right (`flesh-size.js`): it says that this step works, not how good the flesh is.
In brackets what the blocks inside do by themselves: `own`, all of a side together, and the worst eighth of it. Own stays within .9 %, at 30 mm, and .3 %
from 150 mm on; the worst eighth gives up to 7 % below 150 mm, 2 % from there on, for the moment of a blow.

Limits: as seen 1 % from 150 mm on and 2 % below; own .5 % and 1.5 %; an eighth 3 % and 10 %. All of them can fail. Without that last step
(`SIZE_TURNS = 0`) the drawn skin of an 80 mm part is up to 4 % off in a walk, 8 % in a run and 12 % when she lies down, and at 240 mm up to 9 %.
After `--minutes` the last number is what is left when it stands again as drawn: 0.

**touch.mjs** `ok` needs all of these: nothing more than 1.5 mm inside something hard, its size kept, at rest in the end and back where it was. `let in` is how far something hard sank
in because it left no room (`soft.sunk`): that is no fault of the engine, but a pose to change. `ms mid` and
`95th` are the cost of a picture while it is touched, `top` the slowest single one: the first picture of a contact is slow.

**cloth.mjs** Up and down in mm, and how much that is of the same part bare: `0.62 of bare, drop 0.77` means it moves 62 % as far, and falls 77 %
as deep.

**sizes.mjs**

| Column | Good is |
|---|---|
| tip across, up, in | shares of the radius: in a walk up .3 to .5 at 80 mm, less for larger |
| size kept % | 0 |
| folds % | 0: how much of the skin turns over against its neighbours |
| in the board, in the other half | under 3 mm, under 5 mm |
| stretch | under 1.5: how much the skin is longer in all than drawn |
| still after s | under 1.2, longer for larger |
| ms a picture, making | on one core; only to be compared within one run. 16 ms is all there is at 60 pictures a second |

## What they don't say

Whether it looks right. The shapes are plain, with even triangles of 5 to 30 mm; a real skin has other ones. Limits are ours, chosen for how it looks, and no medical
facts. Whole figures of three builds, and a character at the size of a chat, against floors and ceilings:
[labs/soft-moves](../soft-moves/README.md). For a figure of your own: [labs/soft-shapes](../soft-shapes/README.md) puts its chest on the walk bench.

`shape.mjs` makes the shapes and measures what they hold, `moves.mjs` has the moves. Own code, [MIT No Attribution](../../LICENSE).
