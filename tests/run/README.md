# The soft parts of a character, measured without a browser

Node 20 or newer and a clone of this repository; nothing to install or build. The source of the stage (`src/parts/ui-stage.js` and
`src/parts/stage/`) is run as it is, with stand-ins for the page and the graphics card. No picture is drawn: what is measured is how far
the map of shifts says the middle of each half has come. What each call of the engine gets and gives back, and what was tried before, is
in [docs/research/soft-parts.md](../../docs/research/soft-parts.md).

```
node tests/run/measure.mjs                                    # the three figures here, today's engine: the table below
node tests/run/measure.mjs my-character.json                  # a character file with a pair in `soft`
node tests/run/measure.mjs --engine tests/run/example-engine.js   # another engine beside today's
node tests/run/measure.mjs --root ../another-checkout         # another checkout of the kit beside this one
node tests/run/measure.mjs --json                             # as JSON
node tests/run/checks.mjs                                     # the checks of the soft parts that need no browser
```

| File | What it is |
|---|---|
| `kit.mjs` | the stage in Node, a character in it, and another engine in place of today's |
| `measure.mjs` | the table |
| `checks.mjs` | `tests/parts-flesh.js`, `parts-bodies.js`, `parts-spring.js`; a new engine only has to pass them if it keeps those files |
| `example-engine.js` | the smallest engine that fits: one spring for each half. It shows the seam, it is not meant to be good |
| `figures/demo-avatar.json` | the demo avatar, one half before the other |
| `figures/demo-avatar-line.json` | the same, the two halves meeting at a line, one cloth over both |
| `figures/inked.json` | a made-up inked figure in three-quarter view, one half before the other |

The figures hold the places and settings only; their picture is a single dot.

## What today's engine scores

Two numbers are the two halves, the first one in front where one is. "% of the head" is the height of the head; 1 % is about 2 mm on a body.

| | demo-avatar-line | demo-avatar | inked |
|---|---|---|---|
| Walk: up and down in a step, % of the head | 15.4 / 15.3 | 17.3 / 13.5 | 17.5 / 16.0 |
| Walk: sideways in a stride, % of the head | 11.0 / 8.6 | 15.4 / 13.1 | 7.2 / 8.6 |
| Walk: sideways as a share of up and down | 0.71 / 0.56 | 0.89 / 0.97 | 0.41 / 0.54 |
| Walk: behind the trunk, ms | 56 / 55 | 54 / 63 | 58 / 82 |
| Walk: how far it goes, trunk = 1 | 1.23 / 1.26 | 1.34 / 0.62 | 1.41 / 0.51 |
| Walk: last steps against first, 1 = no build-up | 1.00 / 1.00 | 1.00 / 1.00 | 1.00 / 1.00 |
| Walk: strays from its path of a stride ago, 0 = the same | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| Walk: two halves in step, up and down | 0.98 | 0.37 | 0.27 |
| Walk: two halves in step, sideways | 0.79 | 0.63 | 0.30 |
| Walk: one half behind the other, ms | 3 | 85 | 97 |
| Walk: still after a dead stop, s | 0.62 | 0.73 | 0.73 |
| One step to the side: in step, up and down | 0.76 | 0.38 | 0.21 |
| One step to the side: each goes, % of the head | 3.7 / 3.8 | 6.0 / 2.8 | 4.4 / 2.9 |
| One step to the side: still after, s | 0.35 / 0.15 | 0.42 / 0.33 | 0.40 / 0.45 |
| Push on one half: that one goes, % of the head | 5.1 / 4.4 | 9.1 / 8.7 | 7.5 / 8.6 |
| Push on one half: the other goes, share of that | 0.21 / 0.20 | 0.00 / 0.00 | 0.00 / 0.00 |
| Let go: still after, s | 0.28 / 0.28 | 0.58 / 0.33 | 0.57 / 0.52 |
| Let go: past its rest, share of the push | 0.12 / 0.17 | 0.61 / 0.45 | 0.87 / 0.56 |
| Let go: away from rest 6 s later, dots | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| Laugh: in step | 0.97 | 0.22 | 0.03 |
| Laugh: each goes, % of the head | 8.1 / 7.7 | 10.0 / 5.4 | 9.9 / 7.9 |
| Talk: in step | 0.90 | 0.38 | 0.36 |
| Talk: each goes, % of the head | 2.0 / 1.7 | 2.7 / 1.3 | 2.3 / 1.7 |
| Cost on this machine, ms a picture | 1.86 | 1.48 | 1.30 |

The cost is of one computer and changes by half from run to run; compare it only within one run.

## What the numbers mean

**The walk** is made up: 1.875 steps a second, the trunk 20 mm up and 20 mm down from its middle with each step and 20 mm to each side with every second one,
evenly (a sine), 12 seconds, measured from the third. The stage has no walk of its own; this is what a host that walks the figure gives to
`carry`. Everything is relative to the trunk unless it says otherwise.

| Number | Meaning | Better is |
|---|---|---|
| up and down in a step | from the highest to the lowest point, mean of all steps | by the measured spring in the research page about 10 |
| sideways in a stride | the same from side to side | well below up and down |
| behind the trunk | how late the part's own way in space is, at the rate of the steps | above 0, both halves nearly alike |
| how far it goes, trunk = 1 | its way in space against the trunk's, at the rate of the steps | both halves nearly alike |
| last steps against first | above 1 it builds up | 1 |
| strays from its path | how far it is from where it was one stride ago, as a share of its movement | 0 in an even walk |
| two halves in step | correlation: 1 together, 0 unrelated, -1 opposite | up and down high in a walk, a little under 1 |
| one half behind the other | at the rate of the steps | under 80 ms (15 % of a step) |
| still after a dead stop | until it stays under 5 % of its movement; the worst of eight moments of the stride | under 1 s |
| one step to the side | the event `step` of the stage, 1.1 s, there and back; `still` counts from its end | |
| push on one half | a hand takes its middle down by .3 of its half height, holds, lets go at .75 s | goes along |
| the other goes | as a share of that one | 0 with one in front; a little at a line |
| let go: past its rest | how far it swings through to the other side, as a share of the push | a little, .1 to .3 |
| let go: away from rest | 6 s later | 0 |
| laugh, talk: in step | as above, up and down, while the stage plays them | under 1, and not unrelated |

"Better is" is our judgement, from the measured bodies in the research page and by eye; only 0 at rest and 1 second are checked by the suite.

**Not in the table**, and to be looked at in a browser: whether an outline gets a corner, what shows under a lifted half, cloth, light,
30 against 60 pictures a second, and the cost on a phone.
