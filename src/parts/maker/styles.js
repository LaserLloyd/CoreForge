  /* ---- From a photo of a person to a drawn character ----
     A drawn mouth may be simple and still be right; a photographed one may not. So a photo is drawn once, in a style that moves well, and every
     further picture is made from the drawing. What moves well has even, closed shapes and a few flat tones: fine lines, texture and single hairs come
     out differently in every picture, and flicker or smear between them. `look` is how it is made; `who` is said to a service that is told what a
     picture shows. */
  const STYLES = {
    film: { look: 'a 3D character from an animated family film, rendered in 3D: rounded, sculpted forms, smooth matte skin with soft light and soft shadows, large friendly eyes with glossy irises, all hair modelled as a few thick soft locks', who: '3D character of an animated family film' },
    flat: { look: 'a clean flat vector illustration without outlines: large plain areas of colour with crisp edges and one darker tone for the shadows', who: 'flat vector illustration', flat: true },
    comic: { look: 'a bold-line cartoon: even, closed, medium-thick dark outlines round every form, flat colours and one plain shadow tone', who: 'cartoon with bold even outlines and flat colours', flat: true },
    cartoon: { look: 'a hand-drawn cartoon from the golden age of animation: elegant rounded shapes, even ink outlines, expressive eyes, painted flat colours with one shadow tone', who: 'golden-age hand-drawn cartoon with even ink lines', flat: true },
    anime: { look: 'a character from a modern anime film: fine even outlines, cel shading with one hard-edged shadow tone, large detailed eyes with coloured irises, a small simple nose, the hair in clean large strands', who: 'anime character, cel shading', flat: true },
    gouache: { look: 'a storybook illustration in smooth opaque gouache: warm colours, soft rounded shapes, gentle shading, no outlines and no paper grain', who: 'storybook gouache illustration' },
    clay: { look: 'a handmade clay puppet from a stop-motion film, photographed: rounded sculpted forms of smooth matte clay, glossy eyes, all hair as thick modelled pieces, soft studio light', who: 'smooth clay puppet, stop-motion film' }
  };
  /* One change of the whole picture: the same person in that style, quiet, and made so that mouth and eyes can move. The style is said first and last: with
     a long list of rules between, a service draws the rules, and every style comes out as the same flat cartoon. And
     nothing is named that may not be there: "the same beard and glasses, if any" gave a young woman both. */
  const drawnIn = (style, own) => `Redraw the person in this picture as ${STYLES[style].look}.
It is clearly the same person: the same sex and age, face shape, nose and skin tone, the same hairstyle and hair colour, the same clothes. What this person wears or has on the face stays, and nothing is added to it.${own ? ` Seen in this picture and kept: ${own}.` : ''}
The mouth is closed and relaxed, a little larger than in life, with both lips clearly drawn and free. The eyes are open, a little larger than in life, with a coloured iris, and look at the viewer; lids and brows are easy to see.
Head and shoulders, ${REST.view}, the whole head inside the picture with room above it, a plain single-colour background. ${STYLES[style].flat ? 'Even lines and plain colours, no texture, no hatching, no thin wrinkles.' : 'Smooth surfaces, no pores, no single hairs, no texture.'} The result is ${STYLES[style].who}, no photo.`;
  /* Said with every further picture of a drawn character: what is inside a mouth has to be the same each time, or it flickers. */
  const DRAWN = { lips: 'Inside, an open mouth is one plain dark area. The lips keep their colour, their fullness and their outline.', mouth: 'Inside, an open mouth is always built the same way: one plain dark area, one plain white band of upper teeth at its top edge, one plain tongue at the bottom, no single teeth. The lips keep their colour, their fullness and their outline.', eyes: 'The closed or lowered lid is one plain area of the colour the lid has now, with one clean, even dark line at its edge; it is clearly lower than in this picture, also where the eyes are heavy-lidded already. Hair that hangs over an eye stays in front of it, exactly as it is.', looks: 'Inside, an open mouth is one plain dark area with one plain white band of upper teeth, no single teeth. No blush and no wrinkles are added.', turns: '' };
