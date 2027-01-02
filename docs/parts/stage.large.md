# stage: a figure in space: clothes, touch and very large parts

More of [stage.figure.md](stage.figure.md), whose calls these are. Nothing here has to be set: the numbers come from the kind, the size and the material.

**Support.** Weight pulls a part down, and skin and clothes carry it. As drawn it already hangs, so at rest the figure is as drawn. `tight` `bra` `sport` are a layer that
only pulls: flying up, a part comes out of it, and falling back it is caught. Against bare it goes, in a walk and a run, about .55 and .7 as far in `tight`, .4 and .6 in a `bra`, .1 and .3 in `sport`, at every size.

In a mass:

| Key | What it is |
|---|---|
| `drawnIn` | the material it has on in the model. Put another in `material`, or none, and it hangs as much lower or higher as that makes |
| `worn` | other numbers for the garment: `carries` (its share of the weight, 0 to 1), `holds` (how much it passes straight on, 0 to .95), `stretch`, `taut`, `strong`, `ties` (how much one half draws the other along) |

In `set` of a mass:

| Number | What it does | When not said |
|---|---|---|
| `filling` | `{ jelly, foam, core }`, each `{ deep, heavy, shape, thick }`: how deep it goes (metres), its weight, how much it keeps its shape, how much it slows | a layer of 20 mm that ripples, 30 mm of light foam, and a core that flows and weighs next to nothing |
| `layered` | how much of that filling it has: 0 is the same tissue all through | 1 |
| `dents` `fades` | how much of a dent stays when a hand goes, and for about how long, in seconds | 0 at ordinary size, .35 from 1.6 times life on; .6 |
| `slow` `rub` | how much slower it swings for its size (1: as nature has it), how much more is lost | .5, 0 to .25 |
| `layers` | `true` or `false`: blocks in a skin, or flat columns | by `light` |

**Very large.** Weight grows with the cube of a size, and what carries it with the square. So tissue as it is, at three times life, sags, stretches and hardly stops.
Above life a part is therefore light inside, swings faster than it would, and has stronger clothes. `real: 1` in `set` takes all of that out,
0 to 1 mixes; also in `set` of one mass. Tried from 50 to 450 mm of radius. In a walk a very large chest goes two to three times as many millimetres as the body does, by choice: nobody has measured such a figure.

**What it holds** is neither made nor lost: with `tri` each part has the size it was drawn with in every picture, in moves, clothes and under a hand. Less exact:
`light` with no `tri` (up to 8 % in a sudden stop), and a part shut in between hard things on all sides.

**Hard things.** `body`, in the third argument of `softFigure`: a list of `{ bone, from, to, round }` (a bar) or `{ bone, at, half, round }` (a block with round edges), in metres at
rest; the bones go into `step` with the others. They push the parts, those in columns too, and are not pushed. Without one that is on its own bone a part has a plain block behind it.

```js
const { softFigure, figureShapes } = UIComponents.stage.sums;
const body = figureShapes({ hips: [0, .95, 0], neck: [0, 1.45, 0], leftUpperArm: [.17, 1.4, 0], leftLowerArm: [.42, 1.4, 0] }, { height: 1.7 });
const soft = softFigure(masses, places, { height: 1.7, body });
soft.reach([.8, 1.4]);          // { left, right, low, front, back }: how far they stand out between these heights, in metres
```

`figureShapes(joints, { height, wide })` makes the list from the joints at rest, by the names VRM has; `wide` says how thick a limb is, by name. An arm that is raised
lifts its side.

**No room.** Flesh cannot be pressed to nothing. An arm that would leave less than .7 of a part's depth, or a lap less than .4, sinks into it by what is too much, and
`soft.sunk` says how far, in metres: more than 0 is a pose to change. Arms crossed on a chest: from about 110 mm of radius on.

**Poses are yours.** Nothing here moves an arm. `reach` says how far to hold it away: beside the body arms have to give way from about 80 mm of radius for a chest, 200 for
a belly. At 300 mm it covers the lap when sitting.

**Cost.** As in stage.figure.md; 2 to 3 ms for a pair at any size, more in the first picture of a touch. Check it on your own device; use `light` on a phone.

**Based on.** Volume as one constraint for all of it (Macklin and others, 2016); layers and lattice: the head of `flesh-layers.js`; clothes: `flesh-worn.js`. The
filling and the numbers of the clothes are made up and judged by how it looks. Measure it: `labs/soft-sizes/`, `labs/soft-moves/`.
