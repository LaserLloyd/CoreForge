# Two engines for soft parts, side by side on one page

Builds one page that needs no server and no network: the same block with the same push, moved by the engine of an older checkout, by that engine with four better numbers, and by
the engine of this checkout. Plain shapes drawn in code, no figure and no picture. Node 20 or later; nothing to install.

```
git worktree add ../older b4a8a5b                     # any commit that has ui-theme/parts/ui-stage.js
cd labs/soft-demo
node build.mjs ../../../older ../../../demo.html      # the older checkout, and the page to write
node try.mjs ../../../demo.html ../../../stills       # runs the page without a browser: its numbers, and stills as .png
```

Open the page in a browser; it starts with a hop of the athletic pair. Press on a shape and drag; pick a motion (the two walks of [labs/soft-walk](../soft-walk/README.md), a gait
as measured on people, sway, hop, a run that stops dead, lean, lie down), a shape, its size from 50 to 450 mm, a `build`, and what is worn. Hop, `Run and stop` and `Slap` show best how
it swings on by itself. On a narrow screen there is one column: the engine of this checkout first, at full width, then the motions, then the older one. What isn't shown isn't computed. Under each picture: how far the far end goes, by how much the size changes, and the time for one step.

**The showcase:** open [showcase/index.html](showcase/index.html) in a browser. It is built, against `b4a8a5b`; `node showcase.mjs ../../../older` builds it again after a change to the engine.
It starts the new engine at `lively: 1.5`, what an app passes for each part when it wants it livelier than it comes. In a chat picture leave that at 1.

`node try.mjs page.html folder after` draws only what goes on once the trunk stands, as strips of twelve pictures a tenth of a second apart, the older engine above: after a hop, a run
that stops and a slap, for each `build`. The whole run of `try.mjs` takes about two minutes. Both click through the page with stand-ins for what a browser has, so they say nothing about speed on a screen.

| File | What it does |
|---|---|
| `build.mjs` | puts the page together from `page.html`, `app.js` and the two engines |
| `walks.mjs` | the chest bone of the two walks, made to run on without a seam |
| `showcase.mjs`, `showcase.html` | a page with eight moves at a press around it |
| `figure.js`, `draw.js` | the block with two domes, and a small picture maker |
| `try.mjs`, `png.mjs` | the page without a browser, and its stills |

The numbers to trust are those of [labs/soft-walk](../soft-walk/README.md), [labs/soft-sizes](../soft-sizes/README.md) and [labs/soft-moves](../soft-moves/README.md). This page is for the eye.
