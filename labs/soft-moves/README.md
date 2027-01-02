# Soft parts next to measured people: moves, builds, a chat

Does a soft part go as far, as fast and as long as a real one, and does a character at the size of a chat still live? Numbers only: plain half balls on a board that
moves as measured walkers and runners do, and the example characters of `tests/run/figures`. Node 20 or later and a clone of this repository; nothing to install or to build.

```
cd labs/soft-moves
node builds.mjs                                     # three whole figures against their limits: exit code 1 when one is outside
node after.mjs --check                              # what still moves once the body stands: a hop, a dead stop, a slap, a turn
node worse.mjs --only athletic                      # the engine made worse on purpose, thirteen ways: each has to fail, a minute or two a build
node chat.mjs --check --sides 168                   # the characters of a chat against theirs
node chat.mjs --worse                               # and six made worse on purpose, which all have to fail
node moves.mjs --test range,free --kinds bust --ml 350 --covers bare,sport
node edges.mjs --radii 55,240 --test edge           # the skin where a soft part meets a lean body
```

The tests of `moves.mjs` and the motions of `chat.mjs` don't depend on each other: run several at once. `node tests/run/labs.mjs` runs the short form of the first two.

## builds.mjs

Chest, buttocks, thighs and belly at once, walking, running and standing still, for each `build` of [softFigure](../../docs/parts/stage.figure.md):

| | Chest | Buttocks | What the build does |
|---|---|---|---|
| `normal` | 55 mm, 350 ml | 60 mm, 450 ml | a little firmer than average |
| `athletic` | 130 mm | 120 mm | thighs and belly lean and partly tensed, chest and buttocks as soft as their size makes them |
| `anime` | 240 mm | 170 mm | the leanest body, the same for the large parts |

A radius is that of half a ball that holds as much. Every limit has a floor and a ceiling. At ordinary size they are what was measured on people, or close to it; for
larger parts nothing was ever measured, and they are ours: shares of the radius, slower and heavier with size. In all of them and at every moment: size kept to .5 %, no face turned
over, at most 3 mm into the other half, skin at most 1.55 as long, and as drawn at the end.

`--covers bare,tight,bra,sport`: how much is left of a bare chest's way. `--styled 1` shows the styled dial, without limits. `--root` takes another checkout.

No study gives limits for how late, how slow or how long a large part moves, so those are judgement, ours: they come from how this engine behaves and from the physics of a mass on a spring.
`own.json` holds the engine's own numbers as they were looked at last; every one has to come out within a tenth or so of it. After a change that is meant, look at the new ones and write
them down with `--record 1`, one build at a time.

## worse.mjs

Makes the engine worse in one way at a time, too little, too much, late by three or twelve pictures, nothing or twice as much to the front or to the side, the settings of an earlier state,
stopping dead, ringing on, and holds it against the limits of `builds.mjs`, its swings after a hop among them. Exit code 1 when one of them passes, because then the limits are too wide.

## after.mjs

Every turning point once the trunk stands, in mm: `seen` counts those after the first of at least 2 % of the radius, `left` how much is left from one to the next. Limits with `--check`, bare two to five
for a chest and one to four for buttocks, at most two and three in a sports bra. An earlier state of this engine stopped dead after a landing, and its limits called that good: quick to settle counted as
right, with no floor. Seen on a screen it was lifeless. So here a part that stops dead fails.

## gait.mjs

The two recorded walks of [labs/soft-walk](../soft-walk/README.md) on the chest of each build: how far up, to the side and to the front, how often it turns in a stride (2 to the side and 4 up and down is a
clean walk, more is a part that goes all over the place), and how far it gets at its lowest.

## moves.mjs

| `--test` | |
|---|---|
| `range` | mm up and down, to the side and to the front at the tip against the trunk, in a walk and a run; speeds, catch, delay |
| `free` | one jerk, then still: swings a second, damping, when it is still |
| `sag` | no weight, face down, on the back, bent over, upside down |
| `size` | 60 to 450 mm, as made here and as nature would have it (`real`) |
| `rate` `parts` `acts` `press` | other frame rates; cost of a whole figure; hop, jump, sway, twist, drop; a touch |

`--kinds` `--ml` (what one side holds) `--covers` `--set` (numbers for every part) `--way` (settings of the figure) `--json file`.

What to hold them against, for a bare chest of 300 to 500 ml, in mm for a stride; studies differ a lot, so these are neighbourhoods:

| | Up and down | To the side | To the front | Falls faster than it rises |
|---|---|---|---|---|
| Walk | 15 to 38 | 12 to 22 | 8 to 18 | 1.2 or more |
| Run | 45 to 80 | 20 to 50 | 18 to 42 | 1.5 or more |

Of that an everyday bra leaves 35 to 75 % in a walk and 55 to 75 % in a run, a sports bra 15 to 45 % and 25 to 50 %. Buttocks of 450 ml: 17 mm up and down and 11 to the side in
a walk on average women, and our estimate for trained ones is 7 to 12, in a run 14 to 22. Where these come from: [docs/research/soft-parts.md](../../docs/research/soft-parts.md).

## chat.mjs

`--sides 168,360` the size on the screen; `--only` any of `idle breath talk turn nod laugh mood poke behind press drag rate pause long fold cost`; `--figure` a character file; `--set`
numbers for both halves, such as `{"lively":1.7}`; `--scale 1.5` the same character with a chest so many times as large. Two numbers with a slash are the two halves.

`px` the whole way in pixels of the screen; `usual5s` the usual way in five seconds; `alike` 1 when both halves do the same; `seen` the share of seconds with at least a pixel
of movement; `past` how far it swings beyond its rest after a poke, as a share; `settles` seconds; `leftPx` what is left at the end; `least` how small a piece of the picture gets, 0 is a fold.
The limits of `--check` are for 168 px. No one has measured this on people at the size of a chat: the limits lie around what this engine does, and `--worse` shows
that they are worth something. It makes six engines worse on purpose (half as lively again, hardly lively, twice as damped, hardly damped, half as quick, far too quick) and each has to fail.

A larger chest may go further on the picture, up to the same share of its own size, and never has to do less: with `--scale` above 1 a laugh has to show at least as much as with the chest as drawn.
What would reach past the picture gets a larger picture there, because the engine holds the edge of a picture still, so that no gap opens at it. That is also worth knowing for a
real one: a chest that runs into the edge of its picture moves less the more of it lies there. Leave room around it.
`long` takes ten minutes of chat and several of yours.

## What they don't say

Whether it looks right: that takes eyes. Half balls are no figure, the run has no sharp spike at the heel, and a time depends on the machine. Own code, [MIT No Attribution](../../LICENSE).
