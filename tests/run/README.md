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
node tests/run/checks.mjs                                     # the checks of the soft parts that need no browser, in two minutes
node tests/run/checks.mjs figure large                        # some of them: flesh, figure, large, bodies, spring
node tests/run/alive.mjs --check                              # a character that talks, laughs and waits, as tests/parts-alive.js looks at it in a browser
node tests/run/labs.mjs                                       # the tools of labs/soft-shapes, labs/soft-sizes, labs/soft-moves and labs/soft-figure, on figures made there
```

| File | What it is |
|---|---|
| `kit.mjs` | the stage in Node, a character in it, and another engine in place of today's |
| `measure.mjs` | the table |
| `checks.mjs` | `tests/parts-flesh.js`, `parts-figure.js`, `parts-large.js`, `parts-bodies.js`, `parts-spring.js`; a new engine only has to pass them if it keeps those files |
| `alive.mjs` | the drawn figure of `tests/parts-alive.js` in numbers, taken apart by the real maker and moved as the stage moves it at 168 px: how far each half goes while it talks, laughs and waits, how alike. `--seeds 10` for other chances, `--course` for one laugh, `--root` for another checkout |
| `labs.mjs` | the commands that fit a chest to a `.glb` figure and that test large sizes: what they find, fit and keep |
| `example-engine.js` | the smallest engine that fits: one spring for each half. It shows the seam, it is not meant to be good |
| `figures/demo-avatar.json` | the demo avatar, one half before the other |
| `figures/demo-avatar-line.json` | the same, the two halves meeting at a line, one cloth over both |
| `figures/inked.json` | a made-up inked figure in three-quarter view, one half before the other |

The figures hold the places and settings only; their picture is a single dot.

A figure in space is measured elsewhere: on a recorded walk in [labs/soft-walk](../../labs/soft-walk/README.md), from small to far beyond life in
[labs/soft-sizes](../../labs/soft-sizes/README.md), whole figures and a chat with [labs/soft-moves](../../labs/soft-moves/README.md), and your own `.glb` with [labs/soft-shapes](../../labs/soft-shapes/README.md).
Two engines side by side, for the eye: [labs/soft-demo](../../labs/soft-demo/README.md).

## What today's engine scores

Two numbers are the two halves, the first one in front where one is. "% of the head" is the height of the head; 1 % is about 2 mm on a body.

| | demo-avatar-line | demo-avatar | inked |
|---|---|---|---|
| Walk: up and down in a step, % of the head | 13.6 / 12.5 | 15.9 / 11.5 | 16.6 / 14.8 |
| Walk: sideways in a stride, % of the head | 8.0 / 5.5 | 11.5 / 10.5 | 5.5 / 8.5 |
| Walk: sideways as a share of up and down | 0.59 / 0.44 | 0.72 / 0.92 | 0.33 / 0.57 |
| Walk: behind the trunk, ms | 43 / 41 | 46 / 34 | 47 / 46 |
| Walk: how far it goes, trunk = 1 | 1.36 / 1.33 | 1.39 / 1.34 | 1.45 / 1.36 |
| Walk: last steps against first, 1 = no build-up | 1.00 / 1.00 | 1.00 / 1.00 | 1.00 / 1.00 |
| Walk: strays from its path of a stride ago, 0 = the same | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| Walk: two halves in step, up and down | 1.00 | 0.96 | 0.99 |
| Walk: two halves in step, sideways | 0.89 | 0.95 | 0.68 |
| Walk: one half behind the other, ms | 2 | 14 | 4 |
| Walk: still after a dead stop, s | 0.52 | 0.63 | 0.62 |
| One step to the side: in step, up and down | 0.91 | 0.78 | 0.82 |
| One step to the side: each goes, % of the head | 3.3 / 3.3 | 5.0 / 2.4 | 4.0 / 2.9 |
| One step to the side: still after, s | 0.23 / 0.15 | 0.30 / 0.23 | 0.28 / 0.27 |
| Push on one half: that one goes, % of the head | 6.3 / 5.5 | 10.1 / 9.3 | 8.8 / 9.5 |
| Push on one half: the other goes, share of that | 0.25 / 0.22 | 0.00 / 0.00 | 0.00 / 0.00 |
| Let go: still after, s | 0.28 / 0.28 | 0.32 / 0.27 | 0.23 / 0.32 |
| Let go: past its rest, share of the push | 0.07 / 0.10 | 0.16 / 0.15 | 0.16 / 0.16 |
| Let go: away from rest 6 s later, dots | 0.00 / 0.00 | 0.00 / 0.00 | 0.00 / 0.00 |
| Laugh: in step | 0.99 | 0.89 | 0.82 |
| Laugh: each goes, % of the head | 8.8 / 7.8 | 10.7 / 5.8 | 10.3 / 8.5 |
| Talk: in step | 0.62 | 0.66 | 0.44 |
| Talk: each goes, % of the head | 3.0 / 2.8 | 3.9 / 2.7 | 3.7 / 4.1 |
| Cost on this machine, ms a picture | 4.77 | 3.18 | 2.79 |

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
