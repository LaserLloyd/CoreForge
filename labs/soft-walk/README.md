# Soft parts of a walking 3D figure: what is wrong, and a bench to build a better engine on

A figure walks. Her breasts are moved by a small physics engine. To the eye they "go all over". This folder holds today's engine, the walk as plain numbers, and a program that measures the result without a browser. Build a new engine, put it behind the same door ([SEAM.md](SEAM.md)), and run the same bench.

## Run it

Node 18 or later. Nothing to install.

```
node sim.mjs                                  # today's engine, both walks
node sim.mjs --sweep                          # also shakes the chest at 0.5 to 5 Hz
node sim.mjs --engine ./my-engine.js          # your engine
node sim.mjs --walk even --numbers '{"hz":3.4,"damp":0.4,"sink":2,"gain":2.5}'
node sim.mjs --json result.json
node door.mjs ../../../engine && node sim.mjs --engine ../../../engine/soft.js      # the engine of this checkout
```

`door.mjs` puts the sources of `src/parts/stage/` behind the door, in a folder of its own: nothing here is changed. Give it another checkout as a second word to
compare two. A figure of your own: [labs/soft-shapes](../soft-shapes/README.md). Sizes far beyond life, touch and clothes: [labs/soft-sizes](../soft-sizes/README.md). Whole figures, and a chat: [labs/soft-moves](../soft-moves/README.md).

## What is in here

| File | What it is |
|---|---|
| `sim.mjs`, `measure.js` | the bench and the sums behind its table |
| `data/figure.json` | a coarse patch of skin round the soft parts (647 points, 1190 triangles), and the four masses: centre, radius, axis, bone |
| `data/walk-today.json` | the walk as it is filmed: 14 s of walking, then a stop, 60 frames a second, for the bones `hips` and `upperChest` |
| `data/walk-even.json` | the same walk with its two faults taken out (below) |
| `engine/soft.js` | the door. Small parts get one spring each here |
| `engine/softfigure.js` | the solver this bench was made to replace, for breasts and buttocks. "Today" below is this one |
| `door.mjs` | writes the solver of a checkout in the same form |
| `engine/cage.js` | picks the few hundred places that are worked out, and how the fine mesh follows them |
| `engine/motion.js` | the walk, and the small vector sums `soft.js` uses |
| `examples/still.js` | the smallest engine that fits the door: nothing moves |

`softfigure.js` is a generated file. Its readable sources are in the public repository [CoreForge](https://github.com/LaserLloyd/CoreForge), commit `6efd03db65f3647ca9486ee19b82fe2ffb403029`, folder `src/parts/stage/`: `presets.js`, `flesh.js`, `contact.js`, `cloth.js`, `flesh-figure.js`. It differs from them in two coarser settings (`CELLS` 3.6 for 4.5, `CLOTH_FINE` 1/60 for 1/120) and in loops written for speed.

Everything here is MIT No Attribution ([LICENSE](../../LICENSE)).

## What is wrong today

Measured at the fullest place of each breast, seen from the chest bone. Radius 79 mm. One stride is two steps, 1.17 s.

| | Today | Even walk, same engine | Even walk, four numbers changed |
|---|---|---|---|
| up/down travel a stride (left / right) | 57 / 59 mm | 36 / 41 mm | 30 / 30 mm |
| sideways travel a stride | 38 / 41 mm | 15 / 16 mm | 9 / 9 mm |
| forward/back travel a stride | 12 / 16 mm | 9 / 10 mm | 5 / 5 mm |
| sideways against up/down | 0.67 / 0.69 | 0.42 / 0.39 | 0.30 / 0.29 |
| turns sideways in a stride | 6 | 6 | 2.6 |
| change of the gap between them | 19 mm | 10 mm | 4 mm |
| most their heights differ | 15 mm | 10 mm | 5 mm |
| over 2 mm after a dead stop | 0.82 s | 0.67 s | 0.32 s |

The four numbers are `hz` 3.4, `damp` 0.4, `sink` 2, `gain` 2.5, for both breasts. On the walk as it is today they are not enough: sideways falls to 22 mm, but up/down rises to 66 mm. Both the walk and the numbers have to change.

1. **The walk drops her.** Just before each heel lands the whole body falls about 30 mm in four frames, because the leg does not reach the floor. The chest gets up to 3.6 g. Without that it gets 0.2 g. In `walk-even` the hips are 26 mm lower and the stride is a tenth shorter.
2. **She swings sideways in tune with the walk.** The chest carries a small sideways rhythm, 2.4 mm, three times a stride: 2.57 times a second. The breasts are tuned to 2.57 (right) and 2.80 (left). So they answer it with 17 mm each way, and swing three times to each side in a stride instead of once.
3. **What it is not.** It does not build up: after the first stride, 33 strides stay within the same range. The two are in step sideways (0.95), less so in height (0.88). Leaning and turning of the chest add about 3 mm. The heel kick adds about 1 mm. This figure has no separate cloth, so cloth adds nothing.
4. The fullest place goes further than the breast as a whole: over the whole run 70 mm against 51 mm up and down.

## The new engine

`node door.mjs ../../../engine && node sim.mjs --engine ../../../engine/soft.js`, January 2027:

| | Filmed walk | Even walk |
|---|---|---|
| up/down travel a stride (left / right) | 35 / 38 mm | 28 / 31 mm |
| sideways travel a stride | 26 / 28 mm | 22 / 22 mm |
| forward/back travel a stride | 11 / 12 mm | 8 / 8 mm |
| change of the gap between them | 7.1 mm | 6.2 mm |
| over 2 mm after a dead stop | 0.65 s | 0.65 s |
| targets met | 8 of 13 | 13 of 13 |
| targets met by the old engine | 5 | 8 |
| and by it with the four numbers | 5 | 11 |

On an even walk it sways further than the old one (22 mm against 15), and that is meant: once to each side in a stride, as people do, and not three times. The left one
goes .80 as far sideways as up and down, which is the limit itself: there is no room left for more sway at this size. The five that are missed on the filmed walk (a turn or two too many up and down, a third sway in each stride, which counts for two, how late it is lowest, wander) follow the body's drop before each heel. They go when the walk is mended; an engine that hid them would stand still in every other walk.

## Target numbers

`sim.mjs` prints them with yes or no. **They are design targets, not medical facts.** They were first set after seeing the third column above, which proves nothing. In January 2027 the two about the sides and the front got a floor as well, from measurements on people, and the third column no longer passes them all. A person looking at a film decides.

| | Aim | Why |
|---|---|---|
| up/down a stride | 22 to 40 mm (28 to 50 % of the radius) | reads as heavy, without leaving the body |
| sideways against up/down | 0.3 to 0.8 | more up and down than across; with less it looks like it runs on rails |
| forward/back | 5 to 18 mm | |
| turns up/down a stride | 4: one bounce a step | |
| turns sideways a stride | 2 is ideal, at most 4.2 | once to each side |
| lowest after the heel lands | 60 to 150 ms | late enough to show weight |
| left with right, up/down | at least 0.9 | nearly together |
| gap, and difference in height | at most 8 and 9 mm | |
| wander from stride to stride | at most 2.5 mm | |
| over 2 mm after a dead stop | 0.35 to 1 s | less than a stride, and long enough to see it swing on. Until January 2027 it was "at most 0.5", which rewards an engine that stops dead |

Measured on women without support, walking: 12 to 36 mm up and down, 17 to 21 to the side and 16 to the front ([39 women](https://pmc.ncbi.nlm.nih.gov/articles/PMC7365429),
[another group](https://pmc.ncbi.nlm.nih.gov/articles/PMC6413842)). So this bench asks for somewhat less to the side than is usual: a chest that goes all over was the complaint it was made for.

## What a new engine should do differently

1. **No narrow peak in the range of a walk or a run.** Run `--sweep`. Today's engine answers 5 mm of sideways shaking with 15 mm at 2.5 to 2.75 Hz. The four numbers only move that peak to about 4.25 Hz, where a run or another pace can meet it.
2. **Separate control of each direction.** Stiffness, damping and gain for up, down, sideways and forward. Today one `hz` and one `damp` serve all directions.
3. **A limit on how hard it is pushed**, smooth and low enough, so that one bad frame in a movement does not throw the breasts. Today the limit lies so high that 3.6 g passes.
4. **Numbers that say what is seen.** "30 mm a stride, a third of it sideways, still after half a second" is easier to set than `hz`, `sink` and `gain`, which all change each other.
5. **Keep what works:** the same result at 30 and 60 frames a second, no movement when the whole figure is carried along evenly, no swing after a jump cut, two halves that do not pass through each other, volume roughly kept.

The walk is a separate matter. Try an engine on both walks: on `even` it should look right; on `today` it should at least not make things worse.

## Limits of this bench

The patch is coarse: against the full figure its numbers differ by up to about 3 mm. It knows one body and one walking pace. It measures one place on each breast, so it does not see folds, dents or clipping.
