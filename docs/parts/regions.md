# regions

Regions painted on a picture with a brush and an eraser, and points and lines placed on it. Each region goes in and out as a small grey picture, each handle as numbers. Files: `ui-regions.js`, `ui-regions.css`. Needs: core, `ui-layers.js`, `ui-viewer.js`, `ui-menus.js`, `ui-frames.js` and their stylesheets.
Try it: `specimen/kit.html`.

```js
const editor = UIComponents.regions(document.querySelector('#paint'), {
  image: '/cats/7.webp', alt: 'A cat on a wall',
  regions: [{ key: 'tail', name: 'Tail', colour: 2, mask: saved.tail }],      // mask: a data: address, an address or a Blob; none: empty
  handles: [{ key: 'root', name: 'Root', at: [300, 420] },                    // a point
            { key: 'spine', name: 'Spine', from: [300, 420], to: [520, 380] }], // a line
  onChange: async (change) => store(await editor.value())
});
```

**What comes out.** `await editor.value()` gives

```js
{ size: [1024, 768],                                       // the picture's own pixels
  regions: [{ key: 'tail', name: 'Tail', colour: 2, mask: 'data:image/png;base64,...' }],
  handles: [{ key: 'root', name: 'Root', kind: 'point', at: [300, 420] },
            { key: 'spine', name: 'Spine', kind: 'line', from: [300, 420], to: [520, 380] }] }
```

Every field you gave comes back. `mask` is a PNG of eight bits of grey, white where the region is, black outside, grey along a soft edge; `null` when nothing is painted. It has the shape of the picture with its longer side `mask` dots long (512 unless you say otherwise, never more than the picture has): a painted region is a few thousand bytes. `value({ as: 'blob' })` gives each as a Blob instead of an address. Handles are whole pixels of the picture, whatever the size of the mask. A mask that comes in at another size is brought to this one; a see-through dot counts as outside.

**How it is used**

| To | Do |
|---|---|
| paint, take away | Brush (B), Eraser (E), and drag |
| choose the region | press its name |
| brush size | the wheel, two fingers apart or together, `[` and `]`, or the slider |
| soft edge | the slider: how much of the brush fades out |
| move a handle | Move (H), then drag the point, an end of the line, or the line |
| zoom | Ctrl and the wheel, `+` `-` `0`, the buttons; with Move the wheel, two fingers and a double tap, as in the viewer |
| move the picture | two fingers together, the middle mouse button; with Move a drag beside the handles |
| undo, redo | Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z |

Keyboard: on the picture the arrows move the brush and holding Space paints (Shift goes ten times as far); Tab reaches each handle and each end of a line, and the arrows move it. Escape gives up a drag. While a brush is chosen the wheel over the picture belongs to the brush, so the page does not scroll there.

| Option | Meaning | Default |
|---|---|---|
| `image` `size` `alt` | address, `[width, height]`, words for the picture | `size` from the picture |
| `regions` | `{ key, name, colour, mask }` and any fields of your own. `colour` is 1 to 8, a chart colour of the theme | `[]`; colours in turn |
| `handles` | `{ key, name, at }` for a point, `{ key, name, from, to }` for a line, in pixels of the picture. Without a place: the middle | `[]` |
| `region` `tool` | which region and which of `brush`, `eraser`, `move` first | `0`, `brush` |
| `brush` `soft` | the brush across in pixels of the screen, 2 to 300; its soft edge, 0 to 1 | 40, .3 |
| `mask` | the longer side of a region's picture in dots, 64 to 2048 | 512 |
| `onChange({ kind, region, handle })` | after each step: `paint`, `erase`, `handle`, `undo`, `redo` | |
| `onReady(editor)` | the picture and every mask are read | |

Returns `ready` (a promise; it fails when the picture or a mask cannot be read, and the editor says so), `value(ask)`, `mask(place, ask)`, `handles` (the numbers, at once), `load({ regions, handles })`, `tool`, `region`, `brush` and `soft` to read and to set, `zoom`, `zoomTo(n)`, `undo()`, `redo()`, `canUndo`, `canRedo`, `size`, `maskSize`, `node`, `destroy()`. Calling `regions()` on the same element again gives the same editor.

**Built in, do not write again:** zoom to eight times and moving, by the viewer's sums; the brush as large on the screen at every zoom; a soft edge that stays as soft when gone over twice; one undo step for each stroke and each drag, a hundred back (fewer when they hold more than 64 MB of painting); a ring where the brush is; handles that keep their size at every zoom and stay inside the picture; right-to-left; spoken handles.

**Under a strict Content Security Policy** it needs nothing loosened: a `data:` mask is unpacked by the script and never fetched, any other address is read as a picture (`img-src`), and no style or script is written into the page.

**Do not** scale the numbers yourself, lay your own handles over it, or keep the screen's colours: the mask is the region, the colour is the theme's.
