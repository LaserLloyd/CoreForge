# The door between the figure and the soft-part engine

One function. The player calls it once for a figure, then steps it on every frame.

```js
import { softBody } from './engine/soft.js';
const body = softBody(list, geoms, { height, way });
body.step(dt, bones, strikes);      // then read body.cage.out
```

## Space and units

Metres, seconds, radians. **Rest space:** the figure as she stands before any bone moves. x goes to her left, y up, z forward. All points, masses and results are in rest space; the bones carry the result afterwards.

A turn `R` is nine numbers, row by row: `x' = R[0]x + R[1]y + R[2]z`, and so on.

## What goes in

**`list`**: the soft masses. Each is an object:

| Field | Meaning |
|---|---|
| `name` | `leftBreast`, `rightBreast`, `leftButtock`, `rightButtock`, `belly`, `leftThigh`, `rightThigh`, or another. `left` and `right` make a pair |
| `bone` | the bone that carries it. If that bone is missing, `chest` is used |
| `centre` | `[x, y, z]` at rest |
| `radius` | metres. That of half a ball that holds as much as the part: `(1.5 × litres / 1000 / π) ^ ⅓` |
| `axis` | the way it points, length 1 |
| `numbers` | optional: the solver's own numbers for this mass, such as `{ hz, damp, sink, gain }` |
| `set`, `share` | optional, for masses the player finds by itself (arms, cheeks, hair). `share(geometry, i)` gives 0 to 1 for a point |
| `drawnIn` | optional: what she wears in the shape as made, when that is not what she wears now (`bra`, `sport`, `tight`, `bare`). Without the support it hangs lower |
| `worn` | optional: a garment's own numbers |
| `kind`, `material`, `lively`, `weight`, `bounce` | optional, passed on to today's solver |

**`geoms`**: the meshes, as three.js `BufferGeometry` or anything with the same fields: `index.array`, `attributes.position`, `.normal`, and `.count` and `.array` on each. `_soft` holds four shares a point, for the first four names above in that order; `_softb` the next four, where the eighth is for any other name. `_cloth`, if there, marks a layer of cloth: two numbers a point, the first 1 where it is held and 0 where it is free. `userData.stiffness`: 0 loose to 1 tight.

**`{ height, way }`**: her height, and the three general settings `amount`, `heavy`, `bounce` (1 is as it comes) and `cloth`.

**`step(dt, bones, strikes)`**
- `dt`: seconds since the last call. The player uses 1/60. 0 or less must change nothing.
- `bones`: `{ name: { R, p, r } }`: its turn now, its place now, its place at rest. A rest point `q` carried by a bone is now at `p + R (q - r)`.
- `strikes`: `{ left: true }` or `{ right: true }` only on the frame in which that heel lands.

## What must come out

**`cage`**: the result for a few hundred places on the skin. `cageOf` in `engine/cage.js` makes it; use it as it is.

| Field | Meaning |
|---|---|
| `m` | how many places |
| `tri` | the coarse skin: three places for each of its triangles. With it an engine can keep the size of a part in every picture |
| `pos`, `nor` | each place and its normal at rest, three numbers each |
| `W` | `m` x masses: how much each place goes with each mass |
| `start`, `to`, `gx`, `gy`, `u`, `v` | neighbours and slopes, for working out the turned normal (see `read()` in `soft.js`) |
| `follow` | for each mesh, which eight places each fine point follows. Read by the player |
| **`out`** | **eight numbers a place, the result** |
| `changed` | set to `true` when `out` is new; the player sets it back |

`out`, for place `i`, from `i * 8`:

| | |
|---|---|
| 0, 1, 2 | how far it has moved from rest, metres, rest space |
| 3 | its share, 0 to 1. Written once, at the start |
| 4, 5, 6 | how much its normal has changed (new minus rest) |
| 7 | free |

**Two traps**
- The player replaces `cage.out` with a longer array after the start. Always write through `cage.out`; never keep your own reference.
- At rest under her own weight, standing straight, everything is exactly 0. The mesh was made hanging, so weight is already in it.

## The rest of the object

| | Who uses it |
|---|---|
| `masses` | the film program: `m.o.name` and `m.x`, the movement of the fullest place, metres, rest space |
| `set` | the general settings; may be changed between steps |
| `dents` | the player: dents it draws itself on the graphics card. Each has `at`, `size`, `to`, `fast`, `i`, `past` (96 numbers). May be an empty list |
| `touch(kind, at, to, { hard, size })` | a hand: `slap`, `poke`, `pat`, `press`. Gives `{ on, deep(metres), move(place), free() }`; `on` lists the names it hit |
| `rests` | true when nothing moves |
| `restart()` | back to rest, everything forgotten |

## Time and state

- The sums run in fixed steps of 1/240 s (today's solver may divide one further), and what is left of a frame is carried over. So 30 and 60 frames a second look alike.
- There is no clock and no chance in it: the same calls give the same numbers.
- State kept today: for each mass its grid of places and speeds, the bone's last place, turn and speed, and what it felt lately (the far end feels it a little later); for each pair the contact between them; for cloth its places and speeds.
- A leap is forgotten, not felt: if a mass goes faster than 12 m/s, or a step is longer than 0.4 s, it starts again at rest.

## The smallest replacement

Export `softBody` and give back `set`, `masses`, `cage`, `dents`, `rests`, `restart`, `step`, `touch`. `examples/still.js` does just that, and runs through the bench and prints a table of noughts.

To switch engines behind one setting, the player needs one line where it makes the body:

```js
const make = engine === 'new' ? newSoftBody : softBody;
```

Then compare: `node sim.mjs` and `node sim.mjs --engine ./my-engine.js`.

Two things about today's code that are easy to miss:
- `KINDS.Breast` and `KINDS.Buttock` in `soft.js` no longer set the swing of breasts and buttocks. Those go to `softfigure.js`, whose numbers are `SOFT_BODIES.bust` and `.buttocks`, or `numbers` on the mass.
- `strikes` adds a small push down, 0.03 m/s for a breast.
