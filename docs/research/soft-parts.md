# Soft parts: what is asked for, what was tried, and where a new engine goes in

> **January 2027: there is a new engine.** Sections 4 and 7 describe the one before it, at `b4a8a5b`, and why it was replaced; section 8 says what the new one is,
> what was tried on the way to it, and what is still weak. The seam in section 6 is the same.

For whoever builds another engine for the chest of a 2D character, or wants to know why today's is as it is. How to use the soft parts
is in [stage.soft](../parts/stage.soft.md); how to measure them, and today's numbers, in [tests/run](../../tests/run/README.md).

## 1. What is asked for

- A heavy, soft mass: it lags behind the trunk, goes past, and settles. Not a balloon and not a stiff plate.
- It answers to a poke, a drag, speech, a laugh, a turn of the head, and a figure that walks or is moved.
- Two halves. Where one lies in front they are two independent layers: a poke goes to one. Where they meet at a line they press on each
  other, are never seen in each other, and the line stays between them.
- Cloth lies over them and stays connected to what is worn beside it.
- A half that is lifted shows its under-side and what lies behind it, not a hole.
- To be seen at the size of a chat (168 px) and right at 360 px.
- Free and at once, in the browser, also on a phone.
- While the figure walks it does not go "all over". That was the first thing for a new engine to put right; section 4 has the numbers.
- In space: any size, also far beyond life; clothes that carry weight; nothing hard goes through it; what it holds is neither made nor lost.

## 2. What matters for a flat picture

From a list of 26 points about modelled figures, put into what they mean here. They are leads, not facts; where a number of theirs went
against measured bodies, the measured ones were kept.

| Subject | Here |
|---|---|
| Jiggle as a damped spring | The usual base: pulled to where the carrier has it, slowed by `exp(-damping · dt)`, a limit on how far. Same result at 30, 60 and 144 pictures a second. |
| Only changes count | An even movement of the carrier must leave it at rest. A jump of place, a new picture or a new view starts it afresh, and very fast input is capped. |
| Two layers of motion | The base slides with the ribs and shoulders, the free end swings. Without the first it looks glued on, without the second stiff. |
| Where it hangs from | High, near the collarbone and the armpit, not at its middle. What moves most is the lower free part. |
| Falloff | All of it at the fullest place, little at the rim, nothing at the breastbone. No edge where it begins. |
| Each direction by itself | Up and down softest and furthest; sideways firmer, tightest towards the middle; towards the ribs hardly at all. Going down stops much harder than going up. |
| Volume | What gets longer gets narrower. Keep it within a few per cent in a swing and under a hand. A plain blend of shifts loses it. |
| Squash and stretch | A little wider on the way up, narrower when pulled down. |
| Position-based solvers (XPBD) | A good fit: small grid, constraints for length, area and contact, stiffness independent of the number of sub-steps, no blow-up. Now what keeps the size of a part; the bending is summed explicitly, 240 times a second. |
| The two against each other | Contact at a line, with friction, only where there is no one in front. Keep the line closed: no gap, no overlap. |
| Arm and trunk | An arm pressed against it flattens it and pushes it up and in. In a picture the arm does not move by itself, so this is a pose, not a contact: an outline or mask that lies in front or behind. |
| Cloth | Tight cloth goes with what is under it and bridges between the halves; loose cloth lags more. Plates, belts and badges stay stiff. |
| Creases and light | Shading that follows how far a place has come forward or been pressed. Cheap, and it does much for the look of weight. |
| Learned deformers | A network that guesses the surface from the pose needs thousands of simulated poses for each body, and a download. Here every figure is another picture, with no mesh. Not now. |
| Cheap tricks that are used in production | One falloff painted once, moved by speed and acceleration; a limit as a soft curve instead of a wall; the two sides a little different (a few per cent in rate, not in time). |

**Measured bodies.** From a survey; open the source before relying on a number.

| What | Number | Source |
|---|---|---|
| Up and down, running 10 km/h | bare 78 mm, everyday bra 51, sports bra 40; of the 78 only 21 below the standing place | [1](https://ojs.ub.uni-konstanz.de/cpa/article/view/4910/4553) |
| By cup size A to G, running | up and down 42 to 99 mm, sideways 18 to 62 | [2](https://doi.org/10.1249/mss.0b013e31824bd62c) |
| What support takes off | low: 37 % up and down, 26 % sideways; high: 67 %, 46 % | [3](https://ojs.ub.uni-konstanz.de/cpa/article/view/5917/5400) |
| Dropped, one person | 5 swings a second, damping ratio .20, still within a second | [4](https://openaccess-api.cms-conferences.org/articles/download/978-1-4951-2094-7_17) |
| Finite elements, one person | damping ratio .215, strongest answer at 4 a second | [5](https://doi.org/10.1080/00140139.2013.777798) |
| Stiffness as two springs | 73.5 N/m above rest, 658 N/m below | [6](https://doi.org/10.1016/j.jbiomech.2017.11.027) |
| Left and right | not the same in 89 % of 167 people | [7](https://doi.org/10.1080/14763141.2019.1614654) |

Worked out from [6], not measured: with the walk of `tests/run` such a part goes about 15 mm up and 6 down, 21 mm or 10 % of the head.

## 3. What was tried

| What | Result |
|---|---|
| Two springs for each part (`spring.js`) | Small and steady, but the part shifts like a plate. Kept for hair, ears, tails and loose cloth. |
| An elastic grid with volume, sag and contact (`flesh.js`, `bodies.js`, `contact.js`) | The base of today's. Still within 1 s after a dead stop, each later swing at most .3 of the one before, at most four (`tests/parts-bodies.js`). |
| Contact at a line, and `tied` (0 to .9): how much one half takes the other along | Kept. Demo avatar at `tied` .5: the halves .98 in step in a walk, the other takes .2 of a push. |
| Life: the trunk moves with breath, speech, glances and weight though the picture does not show it (`life.js`) | Kept. Before it a chest moved a tenth of a pixel while the character talked. Strengths calm .5, natural 1, lively 1.7 (`lively`). A part seen small is moved up to 3.2 times as much. |
| Touch (`hand.js`) | Kept. |
| The map of shifts drawn by the graphics card | Dropped. It saved 0 to .1 ms of 1.3 to 5 ms a picture and was slower in some runs: the map is a small part of the time, the solver the large one. |
| Bending the one picture's mouth as the default of the maker | Taken back: drawn mouths are the default, `bends: true` still bends. It does not touch the chest. |
| Other soft parts in the maker: belly, buttocks, thighs, cheeks | Dropped. The chest has to be right first. The engine still has the kinds. |
| One half in front as a layer of its own, with its own time (`809778a`) | Kept for the picture and the touch. A poke used to move the other half by .04 to .09 of its way, now by 0. Its timing made a walk worse and was taken out again: next section. |

## 4. The walk, before and after `809778a`

"Now" in this table is `fd63240`. **Since then the late timing is gone:** the two halves are .92 and .93 in step again, 5 and 7 ms apart, and go 1.3 to 1.4
times as far as the trunk. Only a laugh still reaches the half behind .042 s later (`laughedFor`): .70 and .68 in step. Today's numbers are in `tests/run`.

**The stage has no walk.** "The shortest and the longest walk" in `timing.js` is about drawn mouths going from one drawing to the next. A
figure walks when a host moves it and says so with `carry([x, y, angle, turned])`; the stage's own nearest thing is the event `step`.

The made-up walk of `tests/run`, halves as front / behind:

| | demo avatar, before | now | inked, before | now |
|---|---|---|---|---|
| two halves in step, up and down | .91 | .37 | .92 | .27 |
| one behind the other, ms | 4 | 85 | 11 | 97 |
| how far each goes, trunk = 1 | 1.22 / 1.33 | 1.34 / .62 | 1.37 / 1.39 | 1.41 / .51 |
| up and down, % of the head | 13.8 / 16.1 | 17.3 / 13.5 | 15.6 / 17.9 | 17.5 / 16.0 |
| sideways, % of the head | 15.0 / 7.3 | 15.4 / 13.1 | 8.1 / 7.5 | 7.2 / 8.6 |
| still after a dead stop, s | .63 | .73 | .65 | .73 |
| let go: past its rest, share of the push | .18 / .19 | .61 / .45 | .17 / .19 | .87 / .56 |
| builds up from step to step | no | no | no | no |

At a line nothing changed. So yes, with one half in front the walk got clearly worse. What did it: `LATER` in `deform.js`, which brought all
that the trunk does to the half behind 90 ms late, a sixth of a step. With that alone taken out the halves are .93 and .92 in step again and
7 and 5 ms apart; with only the two rates (`OWN_TIME`, .94 and 1.1) made equal they stay at .32 and .29. The further swing after a push is
neither of these: it comes with a hand now taking a whole half along, and with nothing that holds it against the other.

Not from `809778a`, and wrong as well:

- **Too far.** 16 to 18 % of the head where the measured spring gives about 10.
- **Too much sideways.** `anchor` turns the line a part hangs along, so a trunk that only goes up and down already sends the demo avatar's
  halves about 9 % sideways, slanted, each its own way.
- **It is no wandering and no build-up.** The path is the same in every stride to two decimals. It looks like "all over" because the two go
  slanted, far, and, until the timing was taken out, a sixth of a step apart.

**What drives a part in a walk**, all in `deform.js`:

| Drive | Where | How much |
|---|---|---|
| the host's `carry` → `world.figure` | `carry()` | as it is, in dots, at any size on the screen |
| lean and turn of the trunk from going sideways | `trunkNow()`, `TRUNK` | `tanh` of the way against its mean over .17 s, at most .3 head heights; times 1.8 for the lean, 3.2 for the turn, in radians. Little in this walk |
| that lean and turn at each half's own place: one up, the other down | `besides()` | by half the distance of the two |
| an event such as `step`, or `push` from the app | `push` in `carried()` (`inputs.js`) | heights of the head, scaled to the part's size, and up to 3.2 times as much when it is seen small |
| a laugh, later for the half behind | `laughedFor()`, `LATER` | .042 s, only with `front`; nothing else comes later |
| a laugh, the trunk that heaves under it | `LIFE.laugh` in `life.js` | three lifts of .07, .06 and .055 half widths, .42 s each, from .38 s on; the shake alone is about 4.7 a second, twice as fast as a chest swings, and hardly moves it |
| its own rate | `OWN_TIME` in `region.js` | `hz` × .95 in front, × 1.07 behind, whichever half is in front. The second half of a pair is slower by a fifteenth only when they meet at a line |
| breath, and the weight on the other leg | `life.js` | as at rest; small beside the walk |

## 5. Hard limits

- One flat picture, cut into layers by the maker. No depth, no mesh, no skeleton.
- What lies under a layer is a guess: mirrored and smoothed, or painted by an image service once. It is seen only when something lifts far.
- 60 pictures a second on a phone, beside the face and the voice. Today's solver takes 1.3 to 3 ms a picture in Node on a desktop
  computer; that is already much.
- No build step and no dependency: plain JavaScript in `src/parts/stage/`, one closure, put together by `python tools/sync_theme.py build`.
  MIT-0, own code only.
- The same input gives the same movement: no `Math.random`, no clock of its own.
- Files that are saved already must still play.

## 6. Where a new engine goes in

**One function.** `softsOf(list, f, size, apart, note)` in `src/parts/stage/deform.js` is the whole engine for the rest of the stage. It is
made in two places: `src/parts/stage/bend.js` (`const soft = … softsOf(…)`) for every character on a stage and for *Try it* in the maker, which
is a second stage; and `softOf()` in `src/parts/maker/swing.js`, the small bounce while dots are set. That one passes `pair` only, so it shows
no half in front.

| File | Holds | Functions |
|---|---|---|
| `deform.js` | reads the settings, what carries each part, the order of a step, the maps | `cleanSofts`, `softsOf`, in it `trunkNow`, `carry`, `laughedFor`, `passOn`, `step`, `draw`, `hit`, `press` |
| `flesh.js`, `region.js` | the elastic grid; where it lies in the picture and what it weighs | `fleshOf`, `fleshIn`, `regionIn` |
| `bodies.js` | one half: volume, sag, hands, light, writing into the map | `bodyOf` |
| `contact.js` | the two against each other, `tied`, which half a hand reaches | `contactsOf`, `contactOf`, `reachedBy` |
| `cloth.js` | what is worn | `cleanCloth`, `clothOf` |
| `warp.js`, `dents.js`, `weights.js` | no folds; grid to map; the dent of a hand; falloff | `unfoldOf`, `showerOf`, `dentsOf`, `weightsOf` |
| `inputs.js`, `life.js`, `events.js` | how far a point is carried; the trunk that is not drawn; events | `carried`, `lifeOf`, `feltOf`, `shownMore`, `eventsOf` |
| `hand.js` | a pointer on the page to `press` | `handsOn`, `fingerOn` |
| `presets.js` | numbers of each kind | `SOFT_BODIES.bust`, `cleanBody`, `tunedBody` |
| `paint.js` | the shader that reads the map | `softBack` |
| `turned.js` | the soft parts in a drawn turn of the head | `turnedOf` |

`flesh-mesh.js` and `flesh-figure.js`, the forms in space, use `bodyOf` and `fleshOf` directly. They are not part of this.

**In, once.**

- `list`: the cleaned settings. A half: `{ body: true, kind, name, group, half: 1|2, at: [x, y], size: [half width, half height], turn, other:
  { at, size, turn }, front: 1|2 or absent, tied, anchor (degrees), lively, weight, bounce, material, inputs: { laugh, talk, turn, … }, hold, rides,
  cover, mask, set: { numbers by name } }`. A cloth: `{ cloth: true, name, over: [names], material, cover, lines, set }`. In a character file
  they are written as `pair`, `shape` and so on ([stage.soft](../parts/stage.soft.md)); `cleanSofts` turns a pair into two halves. Calm, natural and
  lively are values of `lively`.
- `f`: `{ head: { x, y, w, h }, neck: [x, y], gravity, front, back }`. `size`: the picture, `[w, h]`. All lengths are dots of the picture, y down.
- `apart`: a `Set` of names that have a picture of their own (a half, or the cloth over it). `note(text)`: a word to the developer.

**In, every picture:** `step(dt, pose, body, breath, calm, push, world)`

| | |
|---|---|
| `dt` | seconds since the last one; 0 is possible. In a laugh a long one comes as two halves |
| `pose` | `[x of the head, its nod, its tilt in radians, shake of a laugh]`, dots |
| `body` | `[lean, rise, breath, shoulders]`, dots as drawn |
| `breath`, `calm` | 0 to 1; `calm` true: less motion is wanted, be at rest |
| `push` | `[x, y]`, dots: events and what the app does |
| `world.figure` | `[x, y, angle, turned]`: where the host has the figure, dots and radians. **The walk** |
| `world.life` | `{ talk, turn, nod, mood, idle: [x, y, turn], breath }`, shares of half a part's width, up is below 0 |
| `world.dots` | dots of the screen for one of the picture |
| `world.gravity`, `anchors`, `placed`, `offset`, `about` | which way weight pulls; `{ name: [x, y, angle, turned] }`; the puppet's matrix, its shift and the point it turns about |

Speech and laugh have no call of their own: speech is `world.life.talk`, a laugh `pose[3]` and `body[1]`.

**Touch:** `hit({ at, to: [x, y, z], hard, size })` gives the names it landed on. `press({ at, size, most })` gives `{ on, from, most, to([x, y, z]), free() }`;
`to` is the whole way since it was laid on, in dots; called with `most: true`, in shares of the furthest the part goes. What else a caller passes (`share`, `beside`, `takes`) may be left alone.

**Out, every picture:** `draw()` gives the map for the whole picture, `mapFor(name)` that of a name in `apart` (else `null`):

```js
{ width: 128, height: 128, two: true,
  data: new Float32Array(128 * 128 * 2),   // x, y for each cell: how far what is SEEN there has come, in dots of the picture
  turn: 0,                                 // one more whenever data has changed: only then it is sent to the card
  far: 0,                                  // the furthest shift in it, in dots
  deep: { width: 128, height: 128, data: new Float32Array(128 * 128), turn: 0 } }   // lighter above 0, darker below; all 0 is allowed
```

Cell `i` has its middle at `(i + .5) / 128 · size`. The shader shows at `p` what the picture has at `p − shift(p)`, so the map is the way *back*, read at
where things are now, and must not fold. All noughts at rest: then the picture is the original, dot for dot. Where a name has its own map, the
map of the whole picture stays 0 there. `draw()` with nothing changed may return the same map with the same `turn`.

**The rest of what it must have:**

| | |
|---|---|
| `load(pictures)`, `*loading(pictures)`, `ready` | prepare, at once or in pieces that `yield`; `ready` true after it |
| `items` | `[{ s, body or cloth, now: [[x, y], [z, turn]], most }]` in the order of `list`; `turned.js` looks for `s`, `body`, `cloth`, `worn` |
| `swings` | `[{ on, name, way: [x, y] }]` for each half, dots |
| `ripples` | true while anything moves; the stage sleeps when it is false |
| `reset()` | at rest, all forgotten |
| `layers`, `rides`, `marks` | stiff pieces, and what lies before and behind: `null`, `[]`, `[]` when there are none |
| `gaps` | `[]` is enough; only tests read it |

**State it keeps:** place and speed of each half (today: of every place of its grid), the slow mean of the trunk, hands that lie on it. Nothing is saved.

**The smallest one that fits** is [tests/run/example-engine.js](../../tests/run/example-engine.js), 90 lines: a function `softsNew` with the arguments of `softsOf`, in the same closure, so it
may use `carried`, `feltOf`, `MAP` and the rest. It has been run in the table and on a real stage in a browser, on both figures with a half in front. Compare it with today's:

```
node tests/run/measure.mjs --engine my-engine.js
```

**As an option in the kit** (not there yet): a field `engine: 'name'` beside `soft` in the face of a character file, read in `bend.js` where `softsOf` is
called, with today's engine when it is absent, so saved characters stay as they are; the same name passed on in `swing.js`. A new engine is then one file,
`src/parts/stage/soft-<name>.js`, included in `ui-stage.js` after `deform.js`.

## 7. What looked wrong before the new engine, worst first

1. **Too far for a walk,** nearly twice what bodies do, and slanted: too much of it goes sideways.
2. **The outline of the front half gets a corner** at its inner upper edge at the top of a step: the free part goes on while its upper end is held. Skin and
   cloth there should bend over a longer way.
3. **After a push the half in front swings back by .6 to .9 of it.** That is a spring, not flesh; with the halves at a line it is .1 to .2.
4. **After a stop** it is still after .7 s. That is within what bodies do.
5. At the strongest pull the guess under the front half shows as a lighter patch or a soft smear.
6. In a drawn turn of the head both halves move as one flat picture.
7. A poke at 168 px is small: about 7 px.
8. The bounce in the maker while dots are set knows no half in front, so it does not move as the finished character will.

Now: 1 and 3 are gone (11 to 15 % of the head, .06 to .12 of a push), 4 is .4 to .5 s. 2 and 5 to 8 are as they were.

## 8. The new engine

One solver for a picture and for space (`fleshIn` in `flesh.js`): small blocks of soft matter, 240 steps a second, bending with friction, and volume as a constraint. In a picture
a half is a block three pieces deep. In space it is filled with about 80 blocks wherever it is, held at its foot only, in a skin that pulls and never pushes (`flesh-layers.js`).

| What was tried | Result |
|---|---|
| Flat columns on the foot, as in a picture, made larger | Good to about 1.2 times life. At 300 mm they fold, lose size and go 42 to 49 mm into the board behind. Kept for `light` |
| Foam balls in a skin | Lose 3 to 5 % of the size, up to 21 % when softer, and cost 30 to 75 % more than blocks |
| Blocks in a skin | Kept. 80 are enough: 160 and 280 look the same and cost 1.3 and 1.5 times as much |
| Tissue as it is at every size | Above three times life the skin stretches by 40 % in leaning, and it swings for long. `real: 1` shows it |
| One light filling for all of it | Walks as well as layers. But a hand sinks in less: at 450 mm .36 of the radius against .52 |
| Jelly outside, light foam, a core that flows | Kept. The jelly ripples, the foam springs back, the core weighs next to nothing |
| Memory foam all through | Slows the walk with the dent. Kept for dents of large parts only, and they end at 0. At ordinary size a dent took over 2 s to go; now a quarter of a second |
| Muscle under buttocks, thighs and belly that tenses at a heel | Kept. On a leg it halves what the soft parts do at a landing ([Loughborough](https://dspace.lboro.ac.uk/dspace-jspui/handle/2134/6531)). Tensed all the time, buttocks go about a third less far in a walk |
| One `lean` for a whole figure | No: it makes a large chest as firm as the belly under it. So it is told for each part, and a build sets them all |
| A chest that swings quicker to its side, to sway less | It sways twice as far: nearer to the step. More friction to the side and less of the push is what helps |
| Skin round a part that stays where it is | Folds along the top edge in a run. It goes along by 10 % (ordinary) to 15 % (very large), within 45 mm |
| Skin that loses more in each stretch | Settles later, not sooner. 0 |
| Coming to rest as soon as possible | Was held to be good at first, and written into the limits. It looked dead: after a hop a chest of 240 mm gave one swing of 6 mm. Now a landing has to be followed by swings that can be seen, and by an end (`after.mjs`) |
| The same friction at every speed | Either a landing ends dead or a run goes wild. Now slow movement is slowed less and fast more (`goesOn`), and far beyond life all of it less (`looser`) |
| Looser still (`looser` .1) | Swings on for longer after a hop, but an anime chest then goes 119 to 132 mm in a walk instead of 103, and 202 to 231 in a run instead of 168 |
| As much more sway for an ordinary chest as for a very large one (`gainSide` 1.6) | Sideways comes to .83 to .95 of up and down on the recorded walk, over the .8 that is the limit there. Kept for the largest only |
| Clothes as numbers only (`COVERS`) | Their help faded with size: a bra took 40 % off the drop at ordinary size and 12 % at a very large one. Now a layer of their own (`flesh-worn.js`) |
| Stronger cloth against a large part's movement | No use above 160 mm: it swings slower than the step, so it hardly moves in space while the body does. What helps is the share a garment passes straight on (`holds`) |
| Volume kept in the blocks only | The blocks hold it to .9 % by themselves, but the drawn skin is off by up to 4 % in a walk, 8 in a run and 12 lying down. Now brought back to the last in every picture (`flesh-size.js`) |

On the recorded walk ([labs/soft-walk](../../labs/soft-walk/README.md)) it meets all 13 targets on the even walk (one half goes .80 as far sideways as up and down, which is the limit itself) and 8 on the filmed one. What is left on the filmed walk is the walk's own:
its body drops 30 mm before each heel and its trunk shakes sideways three times a stride. It has to be mended there; slowing the parts until nobody sees it makes every walk dead.

In a run of the whole trunk, with nothing on, in space:

| Travel, mm | Radius 46 mm | 65 | 80 | Measured, cup A to G [2](https://doi.org/10.1249/mss.0b013e31824bd62c) |
|---|---|---|---|---|
| Up and down | 41 | 67 | 88 | 42 to 99, 78 in the middle |
| To the front | 17 | 28 | 37 | 30 to 59 |
| To the side | 11 | 17 | 21 | 18 to 62 |

Up and down was fitted to the measured numbers. To the side it is at the low end or under it on purpose, since a chest that goes all over was the complaint. In a walk, 350 ml go 23 mm up and
down, 9 to the side and 8 to the front; measured on people are 12 to 36, 17 to 21 and 16. An everyday bra leaves .44 of it in a walk and .56 in a run, a sports bra .15 and .26; measured in a run are
.55 to .75 and .25 to .50. At the bottom of a bounce in a run it is caught with 27 m/s², where about 26 was measured. How the trunk turns and nods in this run is assumed. For buttocks there is one measurement of ordinary women in a walk, 17 mm up and down and 11 to the side, and none for fit ones:
ours go 11 to 16, and 21 to 27 in a run. For what is larger than life nobody has measured anything; those limits are in [labs/soft-moves](../../labs/soft-moves/README.md) and are ours.

**Still weak**

- The picture a hand first touches takes several times as long as the others: up to 28 ms after `warm()`, up to 67 without.
- A thick bar that goes through a part of 50 to 60 mm at 6 m/s takes up to 14 % of its size for a moment.
- A fine skin (5 mm) of 450 mm is off by up to 17 mm between the places that are reckoned; give it more places.
- After leaning over or lying down, a chest of 240 mm and more needs two to four seconds to come to rest, bare or under loose cloth.
- A hard bare run in a picture can turn single cells of the map (128 by 128) over at a half width of 100 dots and more.
- The filling, the clothes and the dents are judged by eye and by number, not measured on anything.
