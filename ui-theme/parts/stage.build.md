# stage: soft parts on a fit body: builds, muscle, a drawn look

More of [stage.figure.md](stage.figure.md) (space) and [stage.soft.md](stage.soft.md) (a picture). A trained body with a large chest or behind has no one
softness: what is trained is firm, what is large is soft. So each part has its own numbers, and a build sets them in one word.

```js
const soft = UIComponents.stage.sums.softFigure(masses, places, { height: 1.7, way: { build: 'athletic' } });
soft.warm();                                                   // once, while the page loads
soft.step(1 / 60, bones, { left: true, right: false });        // which heel landed: muscles tense on it
```

| `build` | For | What it does |
|---|---|---|
| `normal` | ordinary proportions | buttocks, belly and thighs a little firmer than average |
| `athletic` | fit, with a large chest and behind | belly and thighs lean and always a little tensed, and they tense more at a heel; chest and behind stay soft |
| `anime` | proportions beyond life | the leanest belly, firm thighs; chest and behind stay soft |

It goes in `way`, or on one mass: `build: 'anime'`. In a picture it is a key of a soft part: `"build": "athletic"`. None, as it comes: an average body.

**Numbers of one part,** in `set` of a mass, `way` for all of them, or as keys of a part of a picture. What a part says counts before its build.

| Number | What it does |
|---|---|
| `lean` | 0 average, 1 trained: swings quicker, goes less far. Most on a belly, least on a chest, where there is little to train |
| `damp` | how soon it stops: .21 on a chest, .2 on buttocks, about what drop tests on people gave. Raise it for less swinging |
| `goesOn` | how much less small, slow movement is slowed: .6 on a chest, .8 on buttocks. 0 stops it nearly dead |
| `looser` | how much of `damp` is left far beyond life: .5. Much less, and a very large chest builds up in a walk |
| `styled` | 0 as real parts move, 1 a drawn look: slower, more to the side, hangs a moment at the top, and a very large part goes further. About .5 is mild |
| `along` | space: how much the skin round a large part follows it, 1 as it comes, 0 not at all |
| `muscle` `braces` | space: how thick the muscle under it is, metres; how much firmer all of it gets when that is tense |

**Muscle.** In space buttocks, thighs and belly tense by themselves for a tenth of a second when the heel on their side lands, as people's do. Their base gets firm and
what lies on it keeps swinging; on a very large part that is the base only. A mass can say more:

| Key | What it does |
|---|---|
| `tense` | 0 to 1: how tense it is now, by your animation: a squat, a climb. It counts before all that comes by itself. Change it at any time |
| `tenses` | how much of it comes by itself at a heel: 1 as it comes, 0 none, up to 2 |

**Sizes.** From about one and a half times life on a part keeps part of a dent for a while, swings slower and is lighter inside ([stage.large.md](stage.large.md)). A chest and
buttocks are treated alike. At ordinary size a dent is gone at once; `dents` brings it back.

**Breathing.** Give it to the bones: lift the chest bone by 3 to 5 mm, four seconds a breath, and the parts answer. The engine does not lift them itself: that would make them larger.

**`warm()`** runs a copy for about half a second, so that the first touch does not hold up a picture by 50 ms.

**Swinging on.** After a landing, a dead stop or a slap a bare chest swings two to five times that one can see, a very large one most; in a bra one to three times, in a sports
bra once at most.

**How far is right?** On people, a bare chest of 300 to 500 ml goes 15 to 38 mm up and down and 12 to 22 to the side in a walk, 45 to 80 and 20 to 50 in a run. Nobody has
measured the large ones; their limits are ours. `labs/soft-moves` tests three whole figures against both, and a character at the size of a chat.

**Based on.** Tensed, the soft parts of a leg go about half as far at a landing ([Loughborough University](https://dspace.lboro.ac.uk/dspace-jspui/handle/2134/6531)); the
more it is used, the firmer a buttock muscle is, and the fat on it is not ([University of Waterloo](https://uwspace.uwaterloo.ca/items/db2c4be4-fa09-404e-91c7-9a3f44a4b744)). The builds
and the drawn look are made up, and judged by numbers only.
