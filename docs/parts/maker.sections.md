# The maker's three sections

Part of [maker](maker.md). The bar with Save, the character, what it can be told to do and the way back to the picture are always there. Everything else is in one of three folds, and each says in its own line how it stands.

| Section | What is in it | Its line |
|---|---|---|
| **Line it up** | free, in the browser: the two switches, the picture with its dots, the face found again or shown with taps, how much is seen, what else moves and the marks of a chest | "Face, eyes and mouth are marked", or "Look at the dots" |
| **Refine this picture** | what is drawn on this picture: the next step with its price, the mouths, the eyes, the moods, and what lies underneath a chest | "mouths: 6, eyes can shut, not right: 1" |
| **More with AI** | another look for the whole picture, turned heads, the place behind, a drawing from the front, a new character from words | the look it has |

A new picture opens the second one, or the first when the finder is unsure of the face. `open(rig)` opens the second. On a narrow page one is open at a time. In the page they are `[data-ui-section="line"]`, `"refine"` and `"more"`.

## Eyes or a mouth that are not to be seen

Two switches stand at the top of *Line it up*. Dark glasses: **The eyes move** off. A mask or a scarf: **The mouth moves** off. What is off is not asked for, looked at, drawn, counted, paid for or shown as missing,
and has no dots. Without a mouth, speech shows as the head and the body moving. The face is still lined up by what is there: tap the dark glasses for the eyes, or say with the button beside the taps that there is none,
which turns the switch off. Turned on again, what was drawn for it is back. In the file: `rig.maker.set.eyes` and `.mouth`; the face has an empty `eyes`, or no `mouth`.

## Back to my picture

Under the character, as soon as anything was drawn. It takes off the drawn mouths, eyes, moods, turned heads, the filled-in parts and another look; the marks, the name, the view, the switches and the chest stay. It does not ask,
because **Undo** then stands in its place and brings everything back, and after that **Redo**. They are there until something new is drawn or another picture is opened.

## All mouths again

**Draw all mouths again** has every mouth that it has drawn once more, for the price that stands beside it. The eyes, the moods and the turned heads stay. Undo brings back the ones from before.

On a drawing, shut eyes can be made here for nothing ("Shut them here, free") or by the service ("Have them drawn"). Both are there, so one can follow the other.

## Another look

With `styles` and a painter that can edit, the whole picture is drawn in another look, as often as you like and always from the picture that was brought, not from the look before. The price and who gets the picture stand there first.
What had been drawn belongs to the look before, so it goes: one line then says what that was, what it costs to have it drawn again, and has one button for all of it. So the new look is seen before more is paid for.
Undo brings back the look from before with its faces. The character as it was before its first look goes along in the file as `rig.maker.first` (left out above 15 million letters), so the picture is not lost by saving.
The chest and other pieces are marked on the picture they were set on: on a new look they are marked again.
