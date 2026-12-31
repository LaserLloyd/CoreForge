# maker: photos and drawings

A drawn mouth may be simple and still be right. A photographed one may not, and today's in-between pictures are not good enough for it. So the
[maker](maker.md) offers to **draw the person in a photo first**: one picture, in a look the person picks, and the character is built from the drawing.
Beside the looks stand *It is a drawing already* and *Keep the photo*. The photo stays on the page; it is not in the saved character.
This needs a service that can `edit`; without one a photo breathes and blinks with its mouth shut, as before.

| Option | |
|---|---|
| `styles` | which looks are offered: `film` `flat` `comic` `cartoon` `anime` `gouache` `clay` are the default. `false`: none, straight to *Let it talk* |
| `style` | the picture you pass is a drawing in this look: every request then says how a drawn mouth and lid are made, the same each time |
| `keep` | what belongs to this head and must not get lost, in words: `'a small mole left of the mouth, blue eyeshadow'`, or `{ always, open, lids }`: `open` is said with every open mouth (braces, fangs), `lids` with every lowered lid. Without it, a connected `look` is asked for such marks when it is asked for the face |

`tool.redraw('film')` draws it, `tool.style` is the look it has. The words are in `UIComponents.maker.sums.STYLES` and `drawnIn(style)`.

**What is measured:** a drawing comes back with its lines a few dots off. The maker pulls each piece of it onto the resting picture, everywhere but at the
mouth or the eyes that were to change, and leaves a small spot alone on plain skin as it was: so a mole does not wander.

**Which looks move well:** even, closed outlines or none, two or three flat tones, one shape for a beard, plain teeth. Fine lines, single hairs,
hatching and paper grain differ from picture to picture, and flicker.
