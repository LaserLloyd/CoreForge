# maker: its words

Every text [maker](maker.md) shows or says aloud is among the kit's own words, so it comes in the language of the page (`locales/`, eight of them), also when
that is changed while the maker is open. Your own go in `words`: each key you give wins. The English ones are in `UIComponents.maker.words`.
To change one for a whole page, `setStrings({ makerTapEye: '…' })`: `tapEye` is `makerTapEye`, `face_open` is `makerFaceOpen`.

| for | keys |
|---|---|
| At first | `drop` `dropMore` `choose` `camera` `describe` `describeMore` `describeHint` `make` `withBody` `scene` `sceneHint` `service` |
| While it works | `loading` `finding` `asking` `drawing` `stop` |
| The taps | `tapHelp` `tapEarly` `tapEye` `tapEye2` `tapMouth` `noEye` `oneEye` `noMouth` `nothing` `tapShow` `tapRoot` `tapTip` `tapChest1` `tapChest2` |
| Ways to a face | `whichFace` `oneFace` `stillLooking` `canAsk` `notSeen` `again` `find` `ask` `front` `adjust` |
| The dots, said aloud | `eye` `eyeWide` `eyeHigh` `mouth` `mouthLeft` `mouthRight` `upper` `lower` `chin` `root` `tip` `extra` `extraSize` |
| Trying it | `tryIt` `talk` `listen` `think` `happy` `worried` `laugh` `hello` `hear` `hearStop` `hearLine` |
| The sections | `secLine` `secRefine` `secMore` `marked` `markedEyes` `markedMouth` `markedFace` `lookDots` `mouthsNow` `eyesNow` `notRight` `nothingYet` `lookOwn` |
| Switched off | `eyesOff` `mouthOff` `helloNoEyes` `helloNoMouth` `helloNoFace` `helloShut` |
| The way back | `backTo` `backMore` `undo` `redo` `wentBack` `newLips` `newLook` `asBefore` |
| Refining | `groupMouth` `groupEyes` `groupLooks` `groupTurns` `mouthsAgain` `eyesFree` `eyesBy` `belowIt` `looksMore` `lookDrew` `drawThese` `fromWords` |
| The switches | `blinks` `talks` `teeth` `cutout` `cutting` `noCutout` `opens` `shows` |
| What else moves | `more` `addPiece` `addTop` `addArms` `noArms` `addChest` `chest` `noChest` `how` `howMuch` `much_calm` `much_natural` `much_lively` `remove` `goes` `sways` `twitches` `bounces` `wags` `feels` `waves` `stays` |
| Its faces | `wrong` `allFaces` `madeOf` `redraw` `drawIt` `useAnyway` `leaveOut` `useAgain` `ownPicture`, `face_` and a name (`face_open`), `is_` and a state (`is_ready`) |
| Why one is not used | `muchMore`; `badHead` `badPlace` `badFace` `badMore` `badStep` `badSmall` `badSame` `badOpen` `badRound` `badShut` `badTurn` `badSide` |
| Until it talks | `helloStill` `toTalk` `connect` `drawnTalk` `photoDrawn` `isDrawing` `keepPhoto` `drawingLook` `otherLook`, `style_` and a name (`style_film`) `letTalk` `special` `specialHint` `mouthAsk` `whatItIs` `aDrawing` `aPhoto` `gainsMore` `gainsNow` `seenDouble` `drawnOrPhoto` `shutHere` `thenSmooth` `onlyNew` `noService` `drawingFaces` `nowFace` `ways` `wayPart` `wayPartFor` `wayWhole` `wayWholeFor` `waySuggested` `stopped` `someOff` `retryOff` |
| The last step | `smoothing` `smoothOffer` `smoothAgain` `smoothFailed` `smoothNone` `fetchNets` `fetching` `lookAgain` |
| Before sending | `many` `manyPlan` `manyNone` `retry` `goOn` `notFront` `cost` `costPlan` `costNone` `goesTo` `goesWords` `go` `cancel` `provider` |
| Saving | `naming` `nameHint` `allDone` `use` `useIn` `save` `fileName` `named` `unnamed` `unsaved` `unsavedIn` `unsavedFile` `unsavedAgain` `unsavedEarly` `filedOnly` `saving` `savedIn` `savedHere` `savedFile` `notSaved` `noAnswer` `startAgain` `startAgainMore` `aside` `bringBack` |
| Close up | `zoomFace` `zoomAll` `zoomIn` `zoomOut` `eyeTurn` |
| View | `viewed` `view_face` `view_shoulders` `view_waist` `view_whole` `frameIt` `frameDone` `frameAuto` `frameHint` `frameMove` `frameSize` |
| Preview | `preview` `shutIt` `atRest` `talking` `turning` `moving` |
| A shut mouth | `willShut` `staysShut` `bendIt` `keepShut` `bentTalk` |
| A half | `half` `halfTop` `halfLow` `halfWide` `halfReset` |
| Two halves | `chestMeet` `chestMeets` `meet_line` `meet_left` `meet_right` `chestWears` `wear_follows` `wear_hangs` `wear_hard` `under` `underFree` `underWorks` |
| At the picture | `adjustIt` `tryHere` `tryHint` |
| Errors | `notPicture` `emptyPicture` `cantOpen` `cantRead` `elsewhere` `notRead` `noPicture` `failed` `notOpen` |

| key | takes |
|---|---|
| `cost`, `many` | `{usd}`; `many`, `manyPlan`, `manyNone` also `{count}` |
| `drawingFaces`, `stopped`, `madeOf` | `{done}`, `{count}`; `someOff`, `nowFace`: `{names}`; `thenSmooth`: `{minutes}` |
| `takes`, `takesMore`, `takesSeconds` | `{minutes}`; `{seconds}`: put after the price when the painter says how long one picture takes |
| `smoothing` | `{done}`, `{count}`; `fetching`: `{done}` in percent; `smoothFailed`: `{why}` |
| `madeOf` | `{done}`, `{count}` |
| `goesTo`, `goesWords`, `asking`, `ask`, `canAsk`, `notSeen` | `{provider}`: the option, else the word `provider` |
| `oneFace` | `{n}`: which one, said aloud |
| `failed` | `{why}`: the message of the error, as it was thrown |

- `hello` is what the character says to show itself; one or two short sentences.
- The drop overlay and the message for a file of the wrong kind are the kit's (`filesDrop`, `filesType` in `locales/`).
- What is sent to a service stays English.
