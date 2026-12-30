  /* ---- The tool ---- */

  const WORDS = {
    choose: 'Choose a picture', mark: 'Where the face is', find: 'Find the face for me', finding: 'Looking at the picture', marked: 'Move the boxes onto the face if they are off. Drag a box, or its corner to size it. The arrow keys work too.',
    unsure: 'Please check the boxes: some may be off.', head: 'Head', eyeL: 'Left eye', eyeR: 'Right eye', browL: 'Left brow', browR: 'Right brow', mouth: 'Mouth', kind: 'Kind of face', eyes: 'Eyes', brows: 'Brows', present: 'Seen', covered: 'Covered', none: 'None', open: 'The mouth is open in the picture',
    tryIt: 'How it moves', talk: 'Talk', listen: 'Listen', think: 'Think', happy: 'Happy', sad: 'Sad', better: 'Draw better parts', cost: '{n} pictures, about ${usd}', costPlan: '{n} pictures. On a subscription they count against your plan; paid by use they are about ${usd}', costNone: '{n} pictures', goes: 'The picture is sent to {provider}.', go: 'Draw them', cancel: 'Cancel', stop: 'Stop', drawing: 'Drawing: {name} ({i} of {n}). This can take some minutes.',
    drawn: 'drawn', own: 'made from the picture', noneSlot: 'not used', again: 'Draw again', drawIt: 'Draw', sendIt: 'Send it', use: 'Use this one', save: 'Save as a file', base: 'Face', body: 'Body', failed: 'It stopped: {why}. What was drawn before is kept.',
    bill: '{cost}. {goes}', slotWhy: '{from}: {why}', provider: 'the picture service', fileName: 'character',
    faceFront: TEMPLATES['flat-front-face'].name, faceWide: TEMPLATES['wide-mouth'].name, faceBeak: TEMPLATES.beak.name,
    sheetBase: SHEETS.base.name, sheetBody: SHEETS.body.name, sheetMouths: SHEETS.mouths.name, sheetEyes: SHEETS.eyes.name,
    notPicture: 'that is not a picture', emptyPicture: 'the picture is empty', longPicture: 'the picture is too long: crop it to the head and shoulders', cantOpen: 'the picture could not be opened', cantRead: 'the file could not be read',
    elsewhere: 'the picture is on another site that does not lend it out', notRead: 'the answer about the picture could not be read', noPicture: 'no picture came back',
    whyFlat: 'its background is not one flat colour', whyOther: 'it is not the same picture any more', whyColours: 'some of its colours were too far off, so those places were closed over',
    whyFaceFirst: 'the face has to be drawn first', whyOtherBody: 'it is not the same body', whyNoBody: 'there is no body in it', whyHair: 'hair touches them, so they stay still',
    whyEyesEmpty: 'the closed eyes are empty', whyEyesFull: 'the closed eyes are full', whyEyesOver: 'the closed eyes are over the edge', whyNotPair: 'it does not show a pair of eyes',
    whyStillOpen: 'the open eyes could not be taken off the face cleanly: draw their boxes a little larger',
    whyLips: 'its mouths have lips that the picture does not have', whyPeeled: 'without the lips it drew, which the picture does not have',
    whyFew: 'only {n} of the 6 mouths can be used', whyOurs: '{n} of the 6 mouths are our own'
  };
  /* The built-in kinds of face and the sheets, by the key of their shown name. An app's own kind keeps the name it gave. */
  const FACE_WORDS = { 'flat-front-face': 'faceFront', 'wide-mouth': 'faceWide', beak: 'faceBeak' };
  const SHEET_WORDS = { base: 'sheetBase', body: 'sheetBody', mouths: 'sheetMouths', eyes: 'sheetEyes' };
