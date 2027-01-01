# Characters in 3D from one picture (under development)

One drawing of a whole character goes in; a figure comes out that can be seen from every side, walks and turns. A prototype does this on
one computer. **It is not in the kit**: there is no part to load and nothing here to call, and work on it is paused, because the models it
stands on are not quite there. This page says how it works, what came of it and what is missing.

One piece of it is finished and shipped: the movement of soft parts on a 3D figure, in [stage.figure.md](parts/stage.figure.md).

![A fox in a yellow raincoat: the picture, then the 3D figure from the front, at 45 degrees, from the side and from behind](images/figures3d-fox.webp)
*Left, the picture, redrawn with the arms out. The rest is the 3D figure. Nobody drew the back. All characters on this page are made up.*

## What it is for

The characters of the kit are flat: a picture that is bent ([AVATARS.md](AVATARS.md)). That is right for a face that talks. It ends where a body
has to walk across the page or turn around, because a flat picture has no other side. A 3D figure has one. The aim is the same as for the
flat ones: one picture of any style, no modelling and no placing of joints by hand.

## How it works

```mermaid
flowchart TD
  A[One picture] --> B[Straight pose, both sides, back]
  B --> C[The same views as grey clay]
  C --> D[Grey shape]
  D --> E[Clean-up and crisp parts]
  C --> H[Head made on its own]
  H --> E
  E --> F[A mesh that bends, with bones]
  G[Ready-made hands] --> F
  F --> M[Grey figure that walks]
  E --> P[Paint: six views at once, then detail]
  A --> P
  P --> L[Materials and light]
  L --> S[Finished figure in the browser]
  M --> S
```

Grey comes first and colour last. On a painted figure a bad cheek can pass as shading; on a grey one it is a bad cheek.

1. **Views.** An image model redraws the character with its arms away from the body, then from both sides and from behind.
2. **Clay.** It draws each view again as a grey clay sculpture. A 3D model carves an ink line into the shape as a groove; clay has no ink.
3. **Shape.** One model builds the whole figure from the four clay views, a second rebuilds it finer.
4. **Clean-up.** Scratches are smoothed only where the picture is plain. Where it has a line or a border of colour, the shape is left alone.
   Belts, buckles and soles get their sharp edges back.
5. **Head.** In a picture of the whole figure a head is about 140 dots high. So it is drawn and built on its own, its face is pulled onto
   the clay at 478 points, and it is joined at the neck.
6. **A mesh that bends.** A regular net of four-sided faces, about 43,000, runs in rings around the joints and does the bending. The
   detailed surface, about 426,000 triangles, rides on it.
7. **Hands.** Generated fingers stick together. Ready-made hands are fitted to their size and pose and joined at the wrist.
8. **Paint.** One model paints six views at once, so that they agree. An edit model then goes around camera by camera and adds detail, with
   the first picture beside it.
9. **Materials and light.** A model that reads pictures names each part (latex, leather, skin, hair), a table says how that behaves in
   light, and light that was painted in is taken out.
10. **Onto the moving figure.** Colour and materials go onto the detailed surface, and a browser plays it. Walk and turn are computed, not recorded.

![The fox, four views made from it, and the same four views as grey clay](images/figures3d-clay.webp)
*Steps 1 and 2. The outlines are gone in the clay; pockets and buttons are still there.*

![A hand closing into a fist, the generated hand above, the ready-made one below](images/figures3d-hands.webp)
*Step 7. Above, the generated hand squashes as it closes. Below, the ready-made one has fingers.*

![A man in a green suit, painted in one step and in two, from the front and from behind](images/figures3d-paint.webp)
*Step 8. Left of each pair, six views only: torn lines at sleeve and jacket. Right, with detail added, on a cleaner shape.*

## What works today

- Bodies, clothes, belts and boots. Backs that nobody drew are usually believable.
- Hands of people, down to a fist.
- One character that stays the same from all sides, in colour. White latex and patent leather look like what they are.
- Walk, turn and bends of the grey figure.
- The body runs from picture to moving grey figure with one command, in 19 steps, and the paint with another. One new character went through the body in about
  43 minutes without a failure; the paint takes 13 to 27 minutes more. Between the steps a person still has to look and choose.

![Four stills of a woman in a white suit: two from a walk, two from a turntable](images/figures3d-moving.webp)
*The finished figure in the browser: two stills from its walk, two from a turntable. It has been judged from stills like these, not by watching it play.*

## What does not, and why it is paused

| What | How it shows |
|---|---|
| Faces | Recognisable, but they drift from the drawing: heavier and sterner |
| Expressions, blinking, speech | Not there |
| Arms close to wide hips | They fuse. Cutting them apart leaves a patch smoother than the rest |
| Arm held high, deep bend at the hip | Webbing at the armpit, a notch at the hip |
| Long skirts, aprons | Pulled along by the leg: cloth and body are one surface |
| Hair | One solid piece; a ponytail does not swing |
| Hands of robots and cartoon figures | A robot's fist tears open; thick fingers meet the palm too early |
| Soft parts | The numbers are right. Nobody has judged them by eye on these figures |
| Skin | Blotchy, with a smear at the hairline and patches in the ears |
| Size | For a strong computer; no light version was made |
| What it needs | Large models, an NVIDIA card with 24 GB, and about 235 GB of disk as measured on one computer. Setting it up from nothing on another has never been tried |

![The same figure twice: first lit version above, finished version below](images/figures3d-finished.webp)
*Above the first lit version, below the finished one. The head has a better shape. The skin is blotchier, and the shine is softer because the room was made brighter.*

Most faults begin in step 1. The image model invents what the drawing does not show, the views disagree a little, and the shape and the paint
both inherit it. More tries and more views brought little.

## What it would take to pick it up again

1. Two or three drawings of the same character in place of invented views.
2. A ready-made head, fitted as the hands are. It would bring lids, a mouth and expressions.
3. Hair with bones.
4. Clothes as a layer of their own.
5. Image models that keep a character exactly the same when they turn it, and shape models that give body, clothes and hair apart.
6. A light version of the figure for ordinary computers.

## How it connects to the flat characters

- **Shared now:** soft parts. [stage.figure.md](parts/stage.figure.md) is the 3D form of [stage.soft.md](parts/stage.soft.md), with the same kinds, materials
  and numbers. It takes plain numbers and needs no 3D library, so it works with any figure an app draws itself.
- **Not shared:** the file. A 3D figure is not a [character package](RIGS.md), and the stage cannot play it.
- **Not built:** speech. Mouth shapes and moods of the flat characters have nothing to move on a 3D face without lids and a mouth.

## Models and licences

None of these is in this repository. Were it ever offered, it would be as an add-in, and people would download the models themselves from
their makers. This is a reading of the licence files, not legal advice.

**Permissive: could go along with a project under MIT-0, with their notices**

| Piece | Used for | Licence |
|---|---|---|
| Qwen-Image-Edit-2511, its 4-step and multiple-angles LoRAs, Qwen2.5-VL, Qwen-Image VAE | views, clay, detail of the paint | Apache-2.0 |
| MV-Adapter | six views that agree | Apache-2.0; needs SDXL, see below |
| Qwen3-VL-8B | naming materials | Apache-2.0 |
| SkinTokens | bones | MIT |
| Anny | body the bones are fitted with, hands, feet | code Apache-2.0, data CC0 |
| MediaPipe Face Landmarker | points of a face | Apache-2.0 |
| TRELLIS.2 shape decoder, BiRefNet, sdxl-vae-fp16-fix, xatlas, three.js | surface, cut-outs, decoding, layout, browser | MIT |
| gsplat, NVIDIA Warp | splats and rays on the surface | Apache-2.0 |
| DINOv2, LPIPS | scores for comparing tries | Apache-2.0, BSD-2-Clause |

**With conditions: only as something people add themselves**

| Piece | Used for | Licence |
|---|---|---|
| Pixal3D, Direct3D-V3 | the shape and its finer version | MIT, but both need DINOv3 |
| DINOv3 | how both read the pictures | Meta's DINOv3 licence |
| SDXL base 1.0 | underneath MV-Adapter | OpenRAIL++, with terms of use |
| ComfyUI | runs the image and shape models | GPL-3.0: as a separate program |
| ReQuad and QuadWild, pymeshlab | the net that bends | GPL-3.0: as separate programs |
