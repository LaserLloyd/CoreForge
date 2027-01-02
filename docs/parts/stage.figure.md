# stage: soft parts of a figure in space

For a 3D model with bones that your app draws itself. The body, the kinds and the numbers are those of [stage.soft.md](stage.soft.md), in three
real directions. No 3D library: numbers go in, one offset for each place comes out.

```js
const soft = UIComponents.stage.sums.softFigure(masses, places, { height: 1.7 });
soft.step(1 / 60, bones, { left: true });      // once a picture; the left heel landed in it
soft.shift                                     // x, y, z for each place: add it before the bones move the point
```

Everything is in metres of the figure **at rest**, y up.

**masses**, a list:

| Key | What it is |
|---|---|
| `name` | `leftBreast` `rightBreast` `leftButtock` `rightButtock` `belly` `leftThigh` … `left…` and `right…` of one name are a pair |
| `kind` | `bust` `buttocks` `belly` `thigh` `cheek` `flesh`; left out, it is known by the name |
| `bone` | the bone that carries it |
| `centre` `radius` | the middle of its foot on the body, and the radius of half a ball that holds as much |
| `axis` | the way it stands out of the body |
| `material` `lively` `weight` `bounce` | as in stage.soft.md; under a cloth it is held by that when it names no material |
| `set` | numbers of the kind by name: `{ hz: 2.6, far: .5 }` |
| `build` `tense` | a fit body, muscle: [stage.build.md](stage.build.md) |

Each way of a mass has numbers of its own in `set`. Side and front are told against up and down:

| Number | What it does | Chest | Buttocks | Thigh | With `light`, a chest |
|---|---|---|---|---|---|
| `hzSide` `hzFront` | how much quicker it swings | 1, 1.5 | 1 | 1 | 1.1, 1.6 |
| `dampSide` `dampFront` | how much sooner it stops | 3, 1 | 1 | 1 | 3, 2 |
| `gainSide` `gainFront` | how much of the bone it feels | 1.25, 1.8 | 1.5, 1 | 1 | 1 |
| `push` | from where on a push counts ever less | 2 | 4 | 8 | .35 |

How long it swings on is `damp`, `goesOn` and `looser`: [stage.build.md](stage.build.md).

**places**: `{ pos, nor, W, tri, inv, E, D }`, lists of numbers, typed or not. A few hundred over the soft region, with
the fine points following them, cost far less than all.

| Key | What it is |
|---|---|
| `pos` `nor` | x, y, z of each place, and its way out of the body |
| `W` | how much it has of each mass, 0 to 1: one number for each mass, place after place. Fade it to 0 at the edge |
| `tri` | the skin: three places for each triangle. With it each part keeps its size to the last; without it, to about 1 % |
| `inv` | for what is worn: how free it is, 0 to 1. 0 for skin, and for a border that is sewn on |
| `E` `D` | threads of the cloth: two places for each, and how long it is |

Without loose cloth leave out the last three. It has places of its own, over the skin. Tight clothes need none: `material`.

**bones**: `{ chest: { R, p, r } }`: `R` nine numbers in rows, its turn since rest; `p` where it is now; `r` where it is at rest. A fourth
argument of `step` is the way weight pulls in the world, `[0, -1, 0]` when not said. A bone that jumps too far was
set down elsewhere: no blow, nor is a pause.

| Call | What it does |
|---|---|
| `touch(kind, at, to, { hard, size })` | `slap` `pat` (more on a part over 80 mm) `poke` `press`, at a place of the surface at rest, in a direction. Gives `{ on, deep, move, free }`: the masses it landed on; for `press` how deep, where, and let go |
| `set` | `amount` how much of the movement it feels, `heavy`, `bounce`, all 1; `show` how much is seen, 0 to 4, no more than that (the size is exact at 1); `cloth`: 0 loose to 1 tight, or `'tight'` `'loose'` `'bra'` `'sport'` `'stiff'`. Change them, or those of a mass, at any time: it goes on from where it is |
| `rests` | nothing moves: nothing has to be read or drawn again |
| `restart()` | after a cut |

**What it is.** A chest and buttocks are about 80 soft blocks each in a skin that only pulls, fixed to the body at the foot; thighs, belly and cheeks are columns, until they
are large. Pressed, it bulges elsewhere, and it comes back to the place it is drawn in. Two halves press on each other. Clothes, very large parts, arms, lap and floor:
[stage.large.md](stage.large.md).

**How it feels a bone.** In the bone's own frame: how it speeds up, how it turns about its three lines, and which way weight pulls now.
A turn carries one half forward, the other back.

**Cost**, one core of a 2.1 GHz cloud machine, no phone or browser measured: 2 to 3 ms a picture for a pair, 5 to 6 for chest, buttocks, thighs and belly, nothing at rest; about
twice that for each at 30 pictures a second. Making one, or a change in `set`, takes .1 to .3 s. `light: true` makes columns of a chest and buttocks no larger than life: about 4 ms, but small folds in a hard run.

**Not in it.** A normal has to be made from the moved places. A touch moves the mass; the sharp edge of a dent is finer than its blocks. Let `W` fade over
half the radius or more.

The same steps give the same numbers.

**Based on.** As stage.soft.md and stage.large.md; loose cloth by position based dynamics (Müller and others, 2007). Own code.
