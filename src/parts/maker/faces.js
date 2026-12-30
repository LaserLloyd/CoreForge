  /* ---- Templates: how a kind of face is laid out and moves. Data, so more can be added. ----
     Boxes are x, y, width, height as shares of the picture, for when nobody has marked it yet. */
  const TEMPLATES = {
    'flat-front-face': {
      name: 'Face from the front', use: 'a head seen from the front with both eyes and a mouth below them: people, most cartoon characters, robots with a face',
      boxes: { head: [.22, .1, .56, .66], eyeL: [.34, .36, .12, .09], eyeR: [.54, .36, .12, .09], browL: [.33, .29, .14, .04], browR: [.53, .29, .14, .04], mouth: [.42, .58, .16, .06] },
      head: { turn: .035, tilt: 5, nod: .02 }, open: 1, words: 'a human-like mouth with lips drawn as in the picture'
    },
    'wide-mouth': {
      name: 'Wide mouth', use: 'a very wide mouth across the face, eyes near the top or on top of the head: frogs, fish, many monsters and puppets',
      boxes: { head: [.12, .14, .76, .62], eyeL: [.22, .18, .18, .18], eyeR: [.6, .18, .18, .18], browL: [.22, .12, .18, .04], browR: [.6, .12, .18, .04], mouth: [.24, .5, .52, .1] },
      head: { turn: .03, tilt: 4, nod: .018 }, open: .55, none: ['browL', 'browR'], words: 'a very wide mouth from cheek to cheek, without lips, as in the picture'
    },
    beak: {
      name: 'Beak', use: 'a bird, or anything with a beak or bill seen from the front, eyes on both sides above it: ducks, owls, penguins',
      boxes: { head: [.18, .08, .64, .56], eyeL: [.28, .26, .16, .16], eyeR: [.56, .26, .16, .16], browL: [.28, .2, .16, .04], browR: [.56, .2, .16, .04], mouth: [.42, .4, .16, .12] },
      head: { turn: .03, tilt: 6, nod: .022 }, open: 1, none: ['browL', 'browR'], lower: true, words: 'the beak of the character, seen from the front with its upper and lower half, as in the picture'
    }
  };
  const FEATURES = { eyes: ['eyeL', 'eyeR'], brows: ['browL', 'browR'], mouth: ['mouth'] };
  const MOUTHS = ['closed', 'small', 'open', 'wide', 'round', 'teeth'];
