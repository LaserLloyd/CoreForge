  /* ---- What it knows how to do, as data. A rig can bring more of each. ---- */

  /* Head and body take their poses apart from each other: 8 by 8 makes 64 ways to stand there. */
  const H = (turn, tilt, nod) => ({ 'head.turn': turn, 'head.tilt': tilt, 'head.nod': nod });
  const B = (lean, rise, turn) => ({ 'body.lean': lean, 'body.rise': rise, 'body.turn': turn });
  const HEADS = { center: H(0, 0, 0), left: H(-.6, .12, 0), right: H(.6, -.12, 0), tiltLeft: H(-.15, -.7, .05), tiltRight: H(.15, .7, .05), down: H(.1, .15, .6), up: H(-.2, .2, -.5), near: H(.2, -.25, .25) };
  const BODIES = { rest: B(0, 0, 0), leanLeft: B(-.55, 0, -.2), leanRight: B(.55, 0, .2), tall: B(0, .6, 0), forward: B(.15, -.15, .1), slump: B(-.15, -.8, 0), turnLeft: B(.1, .1, -.7), turnRight: B(-.1, .1, .7) };

  /* For each state: the poses it takes, how large, how long it holds them, where it looks, the lids and brows. */
  const S = (heads, bodies, more) => Object.assign({ heads: heads.split(' '), bodies: bodies.split(' '), size: 1, hold: 1, gaze: 'around', lids: 0, lift: 0, tilt: 0 }, more);
  const ACTS = {
    neutral: S('center center left right tiltLeft tiltRight near', 'rest leanLeft leanRight turnLeft turnRight', {}),
    attentive: S('center tiltRight tiltLeft near', 'tall forward rest', { size: .6, gaze: 'you', lift: .15 }),
    curious: S('tiltLeft tiltRight up left right', 'tall forward leanLeft leanRight', { gaze: 'around', lift: .45, hold: .75 }),
    eager: S('center tiltLeft tiltRight up near', 'tall forward tall leanLeft leanRight', { gaze: 'you', lift: .5, hold: .55, mouth: 'smile' }),
    bored: S('down left right tiltRight tiltLeft', 'slump leanLeft slump leanRight', { gaze: 'away', lids: .28, lift: -.15, hold: 1.05 }),
    drowsy: S('down tiltLeft down tiltRight', 'slump rest', { gaze: 'down', lids: .55, lift: -.1, size: .8, hold: 1.1 }),
    asleep: S('down', 'slump', { gaze: 'down', lids: 1, hold: 3, breath: 1.5 }),
    waking: S('up center', 'tall', { gaze: 'you', lids: .12, lift: .6 }),
    listening: S('tiltLeft tiltRight near center', 'forward tall leanLeft leanRight', { gaze: 'you', lift: .3, size: .75, hold: .9 }),
    thinking: S('up tiltRight left tiltLeft right', 'rest leanRight turnLeft turnRight', { gaze: 'up', lids: .1, lift: .25, tilt: -.15, hold: .7 }),
    talking: S('center left right tiltLeft tiltRight near', 'rest tall leanLeft leanRight forward', { gaze: 'you', size: .7, lift: .1, hold: .6 }),
    working: S('down near down tiltRight', 'forward leanLeft leanRight', { gaze: 'work', lids: .12, lift: -.1, size: .8, hold: .8 }),
    error: S('tiltLeft tiltRight', 'slump rest', { gaze: 'you', lift: .35, tilt: -.7, lids: .1, mouth: 'frown', size: .7 })
  };
  const IDLE = ['neutral', 'attentive', 'curious', 'eager', 'bored', 'drowsy', 'asleep', 'waking'];
  /* Words other apps use for the same thing. A word it does not know is waiting. */
  const ALIAS = { speaking: 'talking', hearing: 'listening', transcribing: 'thinking', connecting: 'working', loading: 'working', tool: 'working', drafting: 'thinking', failed: 'error', offline: 'error', paused: 'idle', waiting: 'idle', stopped: 'idle', locked: 'idle' };
  const STATES = ['idle', 'listening', 'thinking', 'talking', 'working', 'error'];
  /* What a character does while a waiting line (the part waits) says each of its states; a state not here is working. */
  const FOLLOWS = { queued: 'idle', thinking: 'thinking', model: 'thinking', connecting: 'thinking', working: 'working', tool: 'working', searching: 'working', reading: 'working', loading: 'working', picture: 'working', saving: 'working', drafting: 'talking', speaking: 'talking', listening: 'listening', failed: 'error' };
  const WORDS = { listening: 'waitListening', thinking: 'waitThinking', talking: 'waitSpeaking', working: 'waitWorking' };
  const MOODS = {
    neutral: {}, happy: { lift: .35, mouth: 'smile', size: 1.15 }, relaxed: { lift: .05, lids: .18, mouth: 'smile', size: .8 }, sad: { lift: .25, tilt: -.9, lids: .2, nod: .3, mouth: 'frown', size: .7 },
    concerned: { lift: .35, tilt: -.65, nod: .12, mouth: 'frown', size: .7 },
    angry: { lift: -.5, tilt: 1, lids: .16, nod: .15, mouth: 'frown' }, surprised: { lift: 1, nod: -.2, mouth: 'small' }
  };
  const MOOD_ALIAS = { joy: 'happy', fun: 'happy', excited: 'happy', sorrow: 'sad', sleepy: 'relaxed', surprise: 'surprised', mad: 'angry', worried: 'concerned', sorry: 'concerned' };
  /* Answers to something that happened: a movement and a mood that goes again by itself. */
  const REACTIONS = { agree: ['agree', 'happy', 900], disagree: ['shake', 'neutral', 900], laugh: ['laugh', 'happy', 1800], surprise: ['gasp', 'surprised', 1300], celebrate: ['celebrate', 'happy', 2000], wink: ['wink', 'happy', 1100], greet: ['greet', 'happy', 1500], sympathy: ['sigh', 'concerned', 2200] };

  /* The clips every rig has. They only name channels, so a rig without that part leaves it out. */
  const CLIPS = {
    nod: { length: 620, tracks: { 'head.nod': [[0, 0], [90, -.12], [230, .65], [400, -.08], [620, 0]] } },
    shake: { length: 900, tracks: { 'head.turn': [[0, 0], [180, -.55], [420, .55], [650, -.3], [900, 0]] } },
    hop: { length: 520, tracks: { 'body.rise': [[0, 0], [90, -.5], [230, 1], [380, -.25], [520, 0]], 'brows.lift': [[0, 0], [160, .7], [520, 0]] } },
    yawn: { length: 2600, tracks: { 'head.nod': [[0, 0], [700, -.7], [1700, -.75], [2300, .15], [2600, 0]], lids: [[0, 0], [600, .8], [1800, 1], [2400, .2], [2600, 0]], 'body.rise': [[0, 0], [800, .6], [2600, 0]] }, swap: { mouth: [[500, 'small'], [800, 'open'], [1900, 'small'], [2150, null]] } },
    sigh: { length: 1700, tracks: { 'body.rise': [[0, 0], [600, .5], [1100, -.45], [1700, 0]], 'head.nod': [[0, 0], [600, -.15], [1100, .4], [1700, 0]], lids: [[600, 0], [1000, .45], [1700, 0]] }, swap: { mouth: [[950, 'small'], [1300, null]] } },
    lookAround: { length: 4200, tracks: { 'head.turn': [[0, 0], [260, -.8], [1500, -.8], [1780, .8], [3500, .8], [3780, 0]], 'eyes.x': [[0, 0], [120, -.7], [1500, -.7], [1600, .7], [3500, .7], [3600, 0]] } },
    wakeUp: { length: 900, tracks: { 'head.nod': [[0, 0], [110, .2], [300, -.45], [620, .1], [900, 0]], 'body.rise': [[0, 0], [110, -.2], [320, .6], [900, 0]] } },
    dozeOff: { length: 2400, tracks: { 'head.nod': [[0, 0], [1500, .5], [1620, -.2], [1900, 0]], lids: [[0, 0], [1400, .5], [1560, -.6], [2400, 0]] } },
    stretch: { length: 1900, tracks: { 'body.rise': [[0, 0], [250, -.2], [700, 1], [1300, 1], [1900, 0]], 'head.tilt': [[250, 0], [700, .4], [1300, .4], [1900, 0]], lids: [[300, 0], [650, .7], [1300, .7], [1600, 0]] } },
    agree: { length: 980, tracks: { 'head.nod': [[0, 0], [80, -.1], [220, .6], [380, .05], [560, .5], [760, -.05], [980, 0]] } },
    laugh: { length: 1700, tracks: { 'head.nod': [[0, 0], [200, -.45], [360, -.25], [520, -.5], [680, -.25], [840, -.45], [1000, -.2], [1700, 0]], 'body.rise': [[0, 0], [200, .5], [360, .1], [520, .5], [680, .1], [840, .4], [1000, 0]], lids: [[0, 0], [220, .55], [1100, .55], [1500, 0]] }, swap: { mouth: [[140, 'wide'], [360, 'open'], [520, 'wide'], [680, 'open'], [840, 'wide'], [1150, 'smile'], [1650, null]] } },
    gasp: { length: 1100, tracks: { 'head.nod': [[0, 0], [130, -.4], [700, -.35], [1100, 0]], 'brows.lift': [[0, 0], [110, .8], [750, .7], [1100, 0]], 'body.rise': [[0, 0], [130, .5], [800, .3], [1100, 0]] }, swap: { mouth: [[90, 'round'], [820, null]] } },
    celebrate: { length: 1500, tracks: { wave: [[0, 0], [150, 1], [300, -1], [450, 1], [600, -1], [750, 1], [950, 0]], 'body.rise': [[0, 0], [90, -.5], [250, 1], [420, -.3], [560, .9], [740, -.2], [1000, 0]], 'head.tilt': [[0, 0], [250, -.6], [560, .6], [1000, 0]], 'brows.lift': [[0, 0], [200, .7], [1100, 0]] }, swap: { mouth: [[160, 'open'], [900, 'smile'], [1450, null]] } },
    wink: { length: 620, tracks: { wink: [[0, 0], [110, 1], [330, 1], [500, 0]], 'head.tilt': [[0, 0], [140, .45], [400, .4], [620, 0]] }, swap: { mouth: [[80, 'smile'], [600, null]] } },
    greet: { length: 1200, tracks: { wave: [[0, 0], [150, 1], [320, -.6], [490, 1], [660, -.6], [830, .6], [1000, 0]], 'head.nod': [[0, 0], [150, -.35], [420, .3], [700, 0]], 'head.tilt': [[0, 0], [300, .35], [900, .3], [1200, 0]], 'brows.lift': [[0, 0], [160, .8], [500, .2], [1200, 0]] }, swap: { mouth: [[100, 'smile'], [1150, null]] } },
    notice: { length: 420, tracks: { 'head.nod': [[0, 0], [70, .12], [200, -.3], [420, 0]], 'brows.lift': [[0, 0], [140, .6], [420, 0]] } }
  };
  Object.keys(CLIPS).forEach((k) => { CLIPS[k] = cleanClip(CLIPS[k]); });
  const SCENES = { neutral: ['lookAround', 'stretch'], curious: ['lookAround'], eager: ['hop', 'nod'], bored: ['sigh', 'yawn', 'lookAround'], drowsy: ['dozeOff', 'yawn'], attentive: ['nod'] };
