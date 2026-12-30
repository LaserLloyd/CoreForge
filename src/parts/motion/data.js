  /* Ready movements to begin with. They use channels nearly every character has. */
  const STARTERS = {
    nod: { length: 900, tracks: { 'head.nod': [[0, 0], [180, .7], [360, -.1], [560, .5], [900, 0]] } },
    shake: { length: 1000, tracks: { 'head.turn': [[0, 0], [160, -.7], [400, .7], [640, -.5], [1000, 0]] } },
    hop: { length: 700, tracks: { 'body.rise': [[0, 0], [120, -.4], [300, 1.1, 'snap'], [520, -.3], [700, 0]] } },
    lookAround: { length: 2600, tracks: { 'eyes.x': [[0, 0], [250, -1], [1000, -1], [1300, 1], [2200, 1], [2600, 0]], 'head.turn': [[0, 0], [450, -.5], [1050, -.5], [1550, .5], [2250, .5], [2600, 0]] } },
    peekaboo: { length: 2000, tracks: { 'head.nod': [[0, 0], [300, 1], [1300, 1], [1600, -.2], [2000, 0]], lids: [[0, 0], [250, 1], [1300, 1], [1420, 0], [2000, 0]] } }
  };

  /* What a character can do: its channels, and every name a row can use. */
  function offer(rig) {
    const channels = [], tags = [];
    rig.parts.forEach((p) => { channels.push(...Object.keys(p.moves || {})); if (p.swap && p.swap.by && p.swap.by !== 'mouth') channels.push(p.swap.by); tags.push(p.id, ...(p.tags || [])); });
    const all = uniq(tags).filter(good), of = (t) => rig.parts.filter((p) => p.id === t || (p.tags || []).includes(t));
    return { channels: uniq(channels).filter(good), tags: all, drawings: (t) => uniq(of(t).flatMap((p) => Object.keys(p.arts || {}))) };
  }

  /* Fewer points that say the same (Ramer, Douglas and Peucker): what a hand draws has a point for every picture. */
  function thin(points, most = .03) {
    if (points.length < 3) return points.slice();
    const [a, b] = [points[0], points[points.length - 1]]; let far = 0, where = 0;
    for (let i = 1; i < points.length - 1; i++) { const v = a[1] + (b[1] - a[1]) * ((points[i][0] - a[0]) / ((b[0] - a[0]) || 1)), d = Math.abs(points[i][1] - v); if (d > far) { far = d; where = i; } }
    return far <= most ? [a, b] : thin(points.slice(0, where + 1), most).slice(0, -1).concat(thin(points.slice(where), most));
  }

  /* No row longer than what the screen and a phone can take: it is thinned until it fits, so the end stays. */
  function fit(clip) {
    if (clip) Object.keys(clip.tracks).forEach((k) => { let l = clip.tracks[k]; for (let m = .02; l.length > MOST.keys && m < 2; m *= 1.6) l = thin(l, m); clip.tracks[k] = l.slice(0, MOST.keys); });
    if (clip) { ['swap', 'hide', 'order', 'mask'].forEach((kind) => Object.keys(clip[kind]).forEach((k) => { const l = clip[kind][k]; if (l.length > MOST.keys) clip[kind][k] = l.slice(0, MOST.keys - 1).concat(l.slice(-1)); })); clip.marks = clip.marks.slice(0, MOST.keys); }
    return clip;
  }

  const needs = (clip) => ({ channels: Object.keys(clip.tracks), tags: uniq(['swap', 'hide', 'order', 'mask'].flatMap((k) => Object.keys(clip[k]))) });

  /* apply(rig, file): the character with the movement in it, and what had to be left out. */
  function apply(given, file, words = WORDS) {
    if (!file || file.format !== 'forge-clip') throw new Error(words.notClip); if (!(file.version >= 1)) throw new Error(words.notClip); if (file.version > 1) throw new Error(words.newer);
    const clip = fit(cleanClip(file.clip)); if (!clip || !NAME.test(file.name) || BAD.includes(file.name)) throw new Error(words.notClip);
    const { rig } = UI.stage.check(given), can = offer(rig), notes = []; let kept = 0;
    KINDS.forEach((kind) => Object.keys(clip[kind]).forEach((k) => { if ((kind === 'tracks' ? can.channels : can.tags).includes(k)) kept++; else { delete clip[kind][k]; notes.push(fill(words.skipped, k)); } }));
    if (!kept) throw new Error(words.noFit);
    rig.clips[file.name] = clip; return { rig, notes };
  }

  /* ---- The movement as data, without a screen ---- */
  function edit(given, name = 'mine', words = WORDS) {
    let rig = UI.stage.check(given).rig; const can = offer(rig), blank = { length: 1200, layer: 'gesture' }, listeners = [];
    if (!NAME.test(name) || BAD.includes(name)) throw new Error(words.badName);
    let clip = fit(cleanClip(own(rig.clips, name) ? copy(rig.clips[name]) : own(STARTERS, name) ? copy(STARTERS[name]) : blank)), past = [], ahead = [], held = false;
    const tell = () => listeners.forEach((f) => { try { f(me); } catch (e) { global.console.error(e); } });
    /* Every change goes through here. While something is held (a drag, a recording) it is one step back, not a hundred. */
    const snap = () => JSON.stringify([clip, name]);
    const change = (fn) => { const before = snap(), r = fn(); if (snap() === before) return r; if (held !== true) { past.push(before); if (past.length > MOST.undo) past.shift(); if (held === 'first') held = true; } ahead = []; tell(); return r; };
    const list = (kind, key) => (kind === 'marks' ? clip.marks : KINDS.includes(kind) && own(clip[kind], key) ? clip[kind][key] : []);
    const time = (ms) => Math.round(clamp(Number(ms) || 0, 0, clip.length));
    const worth = (kind, v) => {
      if (kind === 'tracks') { if (!Number.isFinite(+v)) throw new Error('a value is a number'); return Math.round(clamp(+v, -1.25, 1.25) * 1000) / 1000; }
      if (kind === 'hide') return !!v; if (kind === 'marks') return String(v).slice(0, 60);
      if (v === null || v === '') return null; if (kind === 'order') { if (!Number.isFinite(+v)) throw new Error('a depth is a number'); return +v; } return String(v);
    };
    const step = (from, to) => { if (!from.length) return false; to.push(snap()); [clip, name] = JSON.parse(from.pop()); held = false; tell(); return true; };
    const me = {
      get name() { return name; }, set name(n) { if (!NAME.test(n) || BAD.includes(n)) throw new Error(words.badName); change(() => { name = n; }); },
      get clip() { return copy(clip); }, get rig() { return copy(rig); }, get clips() { return Object.keys(rig.clips); }, offer: can,
      rows() { return KINDS.flatMap((kind) => Object.keys(clip[kind]).map((key) => ({ kind, key, keys: copy(clip[kind][key]) }))).concat(clip.marks.length ? [{ kind: 'marks', key: '', keys: copy(clip.marks) }] : []); },
      /* Put a point: one at the same moment is replaced. Gives back its place in the row. */
      set(kind, key, ms, value, ease) {
        if (kind !== 'marks' && (!KINDS.includes(kind) || !good(key))) throw new Error('no such row');
        const k = [time(ms), worth(kind, value)], old = list(kind, key).find((x) => x[0] === k[0]), e = ease === undefined ? old && old[2] : ease; if (kind === 'tracks' && EASES.includes(e) && e) k.push(e);
        return change(() => { const l = list(kind, key).filter((x) => x[0] !== k[0]); if (l.length >= MOST.keys) throw new Error('too many points'); l.push(k); l.sort((a, b) => a[0] - b[0]); if (kind === 'marks') clip.marks = l; else clip[kind][key] = l; return l.indexOf(k); });
      },
      move(kind, key, i, ms, value) { const l = list(kind, key), k = l[i]; if (!k) return -1; const v = value === undefined ? k[1] : worth(kind, value); return change(() => { const n = [time(ms), v].concat(k.slice(2)), rest = l.filter((x) => x !== k && x[0] !== n[0]).concat([n]).sort((a, b) => a[0] - b[0]); if (kind === 'marks') clip.marks = rest; else clip[kind][key] = rest; return rest.indexOf(n); }); },
      /* Without a place it takes the row away. */
      remove(kind, key, i) { change(() => { const l = i === undefined ? [] : list(kind, key).filter((x, n) => n !== i); if (kind === 'marks') clip.marks = l; else if (KINDS.includes(kind)) { if (l.length) clip[kind][key] = l; else delete clip[kind][key]; } }); return me; },
      /* What a hand drew between two moments takes the place of what was there. */
      record(key, points) { if (!good(key) || points.length < 2) return me; const p = thin(points.map(([ms, v]) => [time(ms), worth('tracks', v)]).filter((x, i, l) => !i || x[0] > l[i - 1][0])), a = p[0][0], b = p[p.length - 1][0]; change(() => { clip.tracks[key] = list('tracks', key).filter((x) => x[0] < a || x[0] > b).concat(p.map((x) => [x[0], x[1], 'linear'])).sort((x, y) => x[0] - y[0]); fit(clip); }); return me; },
      value(kind, key, ms) { const l = list(kind, key); return kind === 'tracks' ? (l.length ? Number(keyed(l, ms)) || 0 : 0) : l.reduce((v, x) => (x[0] <= ms ? x[1] : v), null); },
      /* length (what lies after it moves to the end), layer, priority, interrupt, trigger. */
      about(more) { change(() => { const n = cleanClip(Object.assign(copy(clip), more)); if (!n) throw new Error('a movement needs a length'); const cut = (l) => { const seen = new Map(); l.forEach((x) => { const y = x.slice(); y[0] = Math.min(y[0], n.length); seen.set(y[0], y); }); return [...seen.values()]; }; KINDS.forEach((k) => Object.keys(n[k]).forEach((x) => { n[k][x] = cut(n[k][x]); })); n.marks = cut(n.marks); clip = n; }); return me; },
      from(what) { const c = fit(cleanClip(typeof what === 'string' ? copy((own(rig.clips, what) && rig.clips[what]) || STARTERS[what] || null) : what)); if (!c) return false; change(() => { clip = c; }); return true; },
      hold(on) { held = on ? 'first' : false; return me; }, undo: () => step(past, ahead), redo: () => step(ahead, past), get can() { return { undo: past.length > 0, redo: ahead.length > 0 }; },
      /* What would look wrong, in words, each with its row. */
      check() {
        const out = [], say = (kind, key, text) => out.push({ kind, key, text });
        me.rows().forEach(({ kind, key, keys }) => {
          if (kind === 'marks') return; const last = keys[keys.length - 1][1];
          if (!(kind === 'tracks' ? can.channels : can.tags).includes(key)) say(kind, key, fill(words.unknownPart, key));
          else if (kind === 'tracks') { if (Math.abs(me.value(kind, key, 0)) > .02) say(kind, key, fill(words.startsOff, key)); if (Math.abs(me.value(kind, key, clip.length)) > .02) say(kind, key, fill(words.endsOff, key)); }
          else if (last !== null && last !== false) say(kind, key, fill(words.stuck, key));
        });
        return out;
      },
      file() { return { format: 'forge-clip', version: 1, name, needs: needs(clip), clip: copy(clip) }; },
      /* The character with this movement in it; it stays in there for the next one. */
      save() { const r = copy(rig); r.clips[name] = copy(clip); rig = UI.stage.check(r).rig; return copy(rig); },
      on(fn) { listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
    };
    return me;
  }

