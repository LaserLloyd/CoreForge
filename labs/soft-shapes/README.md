# The chest of a 3D figure: check it, give it another shape, put it on the walk bench

Commands for `.glb` figures, for work on the [soft parts](../../docs/parts/stage.figure.md). Any two figures in, a new file out; the files that go in
are never changed. Node 20 or later and a clone of this repository. Nothing to install: the files are read and written by plain code here.

```
cd labs/soft-shapes
node sample.mjs /tmp/body.glb                                    # a plain test figure: a post with two round mounds
node sample.mjs /tmp/shape.glb --radius 95 --stands 110          # the same with larger ones
node check.mjs /tmp/body.glb                                     # what is in a figure
node fit.mjs /tmp/body.glb /tmp/shape.glb /tmp/new.glb           # the first figure with the chest of the second
cp -r ../soft-walk /tmp/bench && node to-bench.mjs /tmp/new.glb /tmp/bench      # and that one walks
node ../soft-walk/door.mjs /tmp/engine && node /tmp/bench/sim.mjs --engine /tmp/engine/soft.js
```

The automatic test of these commands is `node tests/run/labs.mjs`, on the same made-up figure.

| File | What it is |
|---|---|
| `check.mjs` | joints, size, holes, the two mounds with what they hold, and where the skin cuts through itself |
| `fit.mjs` | puts the mounds of one figure on another |
| `to-bench.mjs` | puts the chest of a figure into a copy of [labs/soft-walk](../soft-walk/README.md) |
| `sample.mjs` | makes the test figure |
| `glb.js` `crossing.js` `chest.js` `say.js` | reading and writing `.glb`; skin through skin; finding and measuring mounds; the command line |

All places are in the units of the file (metres), all sizes on the command line in **millimetres**. Left is the left of the figure.

## Say where the chest is

The commands look for it: the two places that stand out furthest in front, between .6 and .85 of the height. **That is a guess.** On the
test figure it is right within a tenth; on a figure with clothes, hair or arms in front it was 25 to 50 % too wide. It is printed as
"found, not given: check it". Otherwise say it:

| Option | `check`, `to-bench` | `fit`, for each figure |
|---|---|---|
| the way the figure looks, level | `--faces 0,0,1` | `--body-faces`, `--shape-faces` |
| the middle of the base of the left and of the right one, inside the body | `--at "x,y,z;x,y,z"` | `--body-at`, `--shape-at` |
| half the width of the base | `--radius 75` | `--body-radius`, `--shape-radius` |

The base is where the mound leaves the ribs, not where it is widest. Give `faces` whenever a figure does not look along z: a figure turned
by 20° is otherwise measured aslant.

## fit.mjs

Seen from a place a little behind the middle of each base, every point of the mound is moved in or out until it lies where the other figure has its skin in
that direction. Towards the rim less and less; outside it nothing moves. So the points, faces, seams, pictures and joints stay the body's own.

| Option | | |
|---|---|---|
| `--scale` | 1 | the shape in units of the body: 100 when one file is in centimetres |
| `--size` | 1 | larger or smaller than the shape is |
| `--smoothing` | 3 | how often what moves is evened out. 0 is nearest to the shape, and roughest |
| `--bone` | the one that carries most of it | the joint that carries the mounds alone, so that no arm drags them along |
| `--tolerance` | 5 | so many % may a side hold more or less than wanted |
| `--off` | 5 | so many mm may the skin be off, for 95 of 100 points |

It prints for each side what was in front of the base, what was wanted, what it is now, and how far the skin is off; the skin cutting through itself before
and after. **Exit code 1** when it is outside `--tolerance` or `--off`, or when the skin cuts through itself where it did not before; the file is written all
the same, to look at. Exit code 2: it could not be done, and no file.

```
skin through skin on the mounds: 0 before, 0 new
left: 295 ml in front, wanted 643, now 643 (0.0 %); 439 ml added; skin off by 0.1 mm in the middle, 4.6 mm at 95 %
```

`added` is measured over all that moved, `in front` only before the base: where the base gets wider the two differ.

## check.mjs

"Skin through skin" counts pairs of triangles of which one is pierced by an edge of the other. Hair, pouches and belts that are put into a body give hundreds
of them and do no harm. What counts is the second number, those on the mounds: 0. "As a half ball" is the radius of half a ball that holds as
much. **That is the `radius` the engine should be given**, not half the width of the base.

## to-bench.mjs

Work in a copy: it replaces `data/figure.json` there. The figure is scaled until hips and `upperChest` are as far apart as in the recorded walk, so the
joints need these names; `--bone` names another for the chest. `--mass-radius` gives the engine another radius than the half ball's.

## What it can't do

- One skin: the largest mesh of the file. Others (clothes, hair) are carried over as they are and are not fitted.
- No compressed meshes or other required extensions, no blend shapes: save the figure without them.
- A shape that hangs over its own base so far that one direction meets its skin twice is taken at the outer one.
- Much larger on the same base stretches the same few triangles over more skin. Look at the mesh; a figure may need more points first.
- It does not know what was drawn hanging or lifted: a shape is taken as it is at rest.

Own code, [MIT No Attribution](../../LICENSE).
