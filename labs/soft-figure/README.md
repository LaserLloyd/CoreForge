# A whole figure in motion

The other benches test half balls on a board. This one tests a whole figure: one closed skin, a skeleton, ribs, arms, clothes, and nine moves. Node 20 or later and a clone of this repository;
nothing to install.

```
cd labs/soft-figure
node run.mjs --bars arms --json out.json                      # three builds, five covers, nine moves: a table, and every number in a file
node run.mjs --builds anime --covers bare --moves hop,sit     # some of it
node run.mjs --time 1 --covers bare --moves walk,run          # how long a picture takes: one process, run nothing beside it
node look.mjs out.png --shots anime:bare:run:243 --old ../../../older      # stills: body:cover:move:picture, an older checkout beside it
node build-page.mjs                                           # makes page.html again after a change to the engine
```

Exit code 1 when a number is outside its limit. All 135 runs take two to three minutes with 8 processes (`--jobs`), a build in one cover about ten seconds.

| Option | |
|---|---|
| `--builds` | `normal` `athletic` `anime`: sizes as in [labs/soft-moves](../soft-moves/README.md), a chest of 55, 130 and 240 mm |
| `--covers` | `bare` `tight` `bra` `sport`, and `shirt`: loose cloth with places of its own, 6 mm over a bare chest |
| `--moves` | `walk` (the even one of [labs/soft-walk](../soft-walk/README.md)) `run` `stop` (a run that stops dead) `hop` `slap` `lean` `sit` `lie` `across` (arms laid on the chest), and `filmed`, the other walk |
| `--lively` | 1.5. The limits were made for 1 |
| `--light 1` | the engine's setting for small devices |
| `--bars arms` | the engine is not told of the legs. See the first fault below |
| `--root` | another checkout of the kit |
| `--figures` | a folder with figures of your own |

**page.html** is for a phone: copy that one file there and open it. It runs eight moves, first as they come and then with `light`, and shows pictures a second and milliseconds. `Copy results` copies them.

## The figure

`body.js` makes it: an adult mannequin of 1.70 m, grey, without features, about 16,000 to 28,000 points 12 mm apart. Chest and behind hold what half a ball of the named radius holds. Belly and thighs are
soft but drawn flat. `poses.js` moves arms and legs; the arms hang as far away as `reach()` says. What is hard comes from `figureShapes`, a seat and a floor are added.

**Your own:** a folder with `figure.json` and `.glb` files. In `figure.json`: `joints`, a list of `{ name, place }` by the names VRM has; and for each shape a key with `file`, `chest_left` and `chest_right` (0 to 1
for each point) and `breasts: { left: { centre, axis, volume_ml, outline }, right }`. Metres, y up, z to the front. Without joints in the `.glb` it is moved as one piece. It is taken as drawn in a tight suit.

## What the numbers mean

| Column | |
|---|---|
| lowest, highest | the tip of the chest against the trunk, up +, in mm |
| up/down, to the side | its whole way in a walk or a run |
| swings | how many can be seen once the trunk stands: 2 % of the radius or more |
| still | seconds until all stays within 1 mm |
| size | how much a side gains or loses at most, on the skin as drawn |
| ribs, arms, legs, seat or floor | how deep the skin is in it beyond as drawn and beyond what the engine says it let in (`sunk`), and in brackets how many points by more than 1.5 mm. Ribs lie 15 mm under the skin of the trunk |
| let in | `sunk`: a pose that leaves too little room |

In the file `own` is the same depth for the few hundred places the engine works on, before the finer skin follows them.

**Limits** come from the benches beside this one (`limits.mjs` names the source of each) and were not changed after a run. They were made for half balls, and for `lively: 1`. The 1.5 mm for cloth is the
one for arms, used here too.

## What came out, January 2027

Engine of this checkout, `--bars arms`, `lively: 1.5`. Chest in mm: way up and down in walk and run, swings after a hop, seconds until still after a dead stop.

| | Walk | Run | Swings | Still | Size, most | Outside the limits |
|---|---|---|---|---|---|---|
| normal, bare | 20 | 54 | 4 | .7 | 1.7 % | buttocks 26 mm in a run (25) |
| normal, tight / bra / sport | 13 / 9 / 5 | 49 / 36 / 29 | 3 / 2 / 2 | .5 / .4 / .3 | 1.3 % | sport: 2 swings (1), .54 of bare in a run (.5) |
| athletic, bare | 65 | 148 | 5 | 1.8 | .4 % | 148 mm in a run (140) |
| athletic, tight / bra / sport | 43 / 36 / 21 | 138 / 124 / 103 | 4 / 4 / 3 | 1.3 / 1.1 / .9 | .2 % | .94 / .84 / .70 of bare in a run (.9 / .75 / .5), one or two swings too many |
| anime, bare | 120 | 191 | 4 | 2.9 | .3 % | 120 mm in a walk (105), 191 in a run (190), one half up to 11 mm in the other (3), up to 13 points turned over |
| anime, tight / bra / sport | 94 / 79 / 47 | 156 / 147 / 132 | 3 / 3 / 3 | 1.8 / 1.4 / 1.3 | .2 % | sport .69 of bare in a run (.5), 3 swings (1); halves up to 8 mm in each other |

Nothing went through the ribs. At `lively: 1` the ways and swings of the bare chest are all within their limits; the halves of the largest still go up to 9 mm into each other.

**Faults that showed**

1. **Legs in `body`.** With the legs of `figureShapes` the athletic buttocks burst in the third picture of a hop, 400 mm, and stay caved in. A bar that lies behind the skin as drawn without touching it is
   taken for one that has gone through. That is why the table above leaves the legs out. Without it: `node run.mjs --builds athletic --covers bare --moves hop`.
2. **Loose cloth never rests.** With `shirt` the chest trembles on by itself, 10 to 40 mm, and skin comes up to 18 mm through the cloth on the largest.
3. **Skin in arms, seat and floor**, 3 to 9 mm. The places of the engine are outside, 0.0 mm in every run; the finer skin between them is not. With places half as far apart an arm is 1 to 2 mm deep.
4. **Belly and thighs drawn flat hardly move** (.5 to 2 mm): the limits are for half balls that stand out.

**Milliseconds a picture**, middle and 95th of 100, the engine alone on one core of a desktop that did other work too, bare, the slowest of five moves:

| | This engine | With `light` | Before it (`b4a8a5b`) |
|---|---|---|---|
| normal | 3.5, 4.9 | 1.2, 2.1 | .7, .8 |
| athletic | 6.9, 8.8 | 1.6, 2.6 | .7, 1.6 |
| anime | 8.8, 13.5 | 8.1, 10.9 | 1.1, 1.3 |

`light` does nothing for the largest: it stays in layers.

## What it does not say

No phone was measured: a browser slowed down on a desktop is not one. Nor whether it looks right; `look.mjs` makes stills for that. Not in it: lying face down, two figures, hands that hold on, a figure with a belly
that stands out, other walks. Arms bend at the joint without twisting. Own code, [MIT No Attribution](../../LICENSE).
