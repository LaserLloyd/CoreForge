# talk

Characters say a script: one alone, or several in conversation. Captions in step, and the whole thing saved as a video. Files: `ui-talk.js`,
`ui-talk.css`. Needs: stage (`ui-stage.css` too).

```js
const show = UIComponents.talk(host, {
  characters: { Mira: rig, Tomas: UIComponents.stage.rigs.tomas },
  script: `Mira: Did you see the parcel?
Tomas: *nods* Yes, this morning.
Mira (excited): Wow, that is amazing!`
});
```

**The script** is the form of role play: a name and a colon begin a line, also `**Mira:**` and `Mira (quietly):`. A line without a name goes on with
the one before. What stands in `*stars*` or brackets is done, not said: `*laughs*`, `*Mira waves*`, `(sighs)`. A name is played by the character of
that name, else by the next one that is free; the person can change that, and the script, under the buttons (`edit: false` hides it).

**It acts by itself:** one speaks at a time, the others look at that one and listen, and answer a laugh with a laugh. What a sentence calls for
comes from the table of the stage ([stage.reply.md](stage.reply.md)), or your own `sense(text)`.

| Whose voice | |
|---|---|
| the device's | by itself, a different one for each as far as it has them. `voices: { Mira: { voice, pitch, rate } }` chooses |
| a service of yours | `voice: async ({ name, text, signal }) => audio`: a Blob, an address, an `AudioBuffer`, or `{ audio, words: [{ text, start, end }] }` in ms. Asked once for each line |
| the person's own | the button "Read it in my voice": line after line is shown, and read aloud into the microphone |
| none | they talk at a reading pace without sound |

Sound needs a tap on the page first; the buttons are one. Where `play()` is called without any, the first character shows "Turn on sound".

**As a video:** the button "Save as a video", or `await show.record({ size: [1280, 720], fps: 30, captions: true })` → `{ blob, type, ext, seconds,
sound }`. It is recorded as it plays, so a minute takes a minute; it waits while the page is hidden. It is made in the browser and goes nowhere.
Scenes given to the characters are in it (`show.stages().Mira.scene('back', 'meadow')`).

| Browser | File |
|---|---|
| Chrome, Edge | MP4: H.264, with AAC or Opus sound |
| Safari | MP4 (from what it says it can do; not tried on a real one) |
| Firefox | WebM: VP8, with Opus sound |

**The voice of the device cannot be recorded:** no browser lets a page hear it. Such a video has captions and no sound, and the card says so. With
the person's own voice or a service's it has sound.

| | |
|---|---|
| options | `characters`, `cast: { name in the script: character }`, `script`, `voice`, `voices`, `sense`, `edit`, `film` (what `record` takes), `words` |
| gives | `play()`, `pause()` (goes on at the beginning of the line), `script(next)`, `record(more)`, `lines`, `playing`, `stages()`, `destroy()` |
| `on(type, fn)` | `play` `line` `pause` `end` `film` |
| `talk.parse(script, names)` | the lines, without a page: `[{ who, text, does }]`. `talk.answers`: what a listener does |

Words: `UIComponents.talk.words`, English; pass translations as `words`.
