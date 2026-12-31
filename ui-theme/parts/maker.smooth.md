# maker: from drawn faces to a mouth without jumps

A character with drawn faces ([maker.build.md](maker.build.md)) has a handful of pictures of its mouth. Played one after the other they jump. As the last step
the [maker](maker.md) has the pictures between them drawn, once, and the character is exchanged when they are there. It talks meanwhile. The format and the
networks: [BETWEEN.md](../BETWEEN.md).

| Where the page is | What draws them | How long |
|---|---|---|
| `python -m forgeui avatar` on your computer | two small networks, FILM and RIFE. They need `pip install "themeforge[between]"` once, and 161 MB that are fetched after a press, with size and licence shown before | about 4 minutes on four threads of a small computer |
| a page with a workflow server (`painter` of the kind `workflow`) | ComfyUI's own nodes, from 0.20 on, with a network in `models/frame_interpolation`. What is missing is named | not measured on a real server; 4 short jobs for each of 13 ways |
| a page with an image service alone | nothing: the faces themselves in one strip. The mouth takes the shortest way over `ajar` and `soft`, the lid over `half` | at once |

If it fails, or is stopped, the character keeps the faces it has and says why.

## A character made for it

The faces `ajar` `open` `wide` `teeth` `soft` `round`, `half` `shut` and `happy`, with the resting picture: **10 pictures from words, 9 from a picture of
yours.** With MiniMax that is about 3 minutes and $0.43 or $0.39, paid by use; the step above comes on top. `UIComponents.maker.sums.SETS.strips` has the list.

## Your own way: `between`

```js
UIComponents.maker(host, { painter, between: {
  state: async (signal) => ({ ready: true, minutes: 4 }),             // or { ready: false, text, license, command, get(onStep, signal) }
  make: async ({ rig, onStep, signal }) => ({ strips, images })       // rig: the character with every face by its own name
} });
```

`text` says what is missing, in a sentence; with `get` there is a button that fetches it, with `command` the command to copy. `onStep(done, count)` moves the bar.
A server of yours can run `forgeui.between.strips.make([rig], drawer, step=…)`; `forgeui/smooth.py` is one that a page can watch.

A face that is changed, left out or added later makes the strips anew: the faces alone at once, the pictures between at a press.
