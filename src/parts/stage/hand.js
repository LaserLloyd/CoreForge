  /* ---- A hand on the character that is on the page ----
     handsOn(o): what an app or a pointer does to its soft parts, while it goes on with what it was doing. o: { doll() the puppet of now, or null; still();
     fine() how many units of its picture one pixel of the screen is; felt(seconds) keep drawing for so long; tell(detail) }. A hand that stays is laid again
     when the character is replaced or shown differently, so it is never lost on the way. */
  /* A finger. deep, push: how deep it goes and how far it pushes the part away, as shares of the most that moves; seen: the least it pushes, in pixels of the
     screen; in: seconds until it is there; least: the shortest press; after: how long a part swings out; size: how wide, as a share of half the part; takes:
     how much of its way the part goes along. */
  const HAND = { deep: .8, push: .42, seen: 8, in: .09, least: .13, after: 1.6, size: .42, takes: .85 };
  function handsOn({ doll, still, fine, felt, tell }) {
    let held = [], fingers = []; const touches = touchesOf({ hit: (q) => doll().hit(q), press: (q) => press(q) });
    const none = () => ({ on: [], to() {}, free() {} });
    function press(q) {
      if (!doll() || still()) return none(); const one = { doll: doll(), hand: doll().press(q), way: [0, 0, 0] }, { on } = one.hand; if (!on.length) return none(); held.push(one); felt(HAND.after);
      one.again = () => { one.doll = doll(); one.hand = doll().press(q); one.hand.to(one.way); };
      return { on, most: one.hand.most, from: one.hand.from, to(v) { one.way = [num(v[0]), num(v[1]), num(v[2])]; if (one.doll === doll()) one.hand.to(one.way); felt(HAND.after); }, free() { if (!held.includes(one)) return; held = held.filter((x) => x !== one); one.hand.free(); felt(HAND.after); } };
    }
    /* A finger or the pointer: it goes in softly, takes the part along, and lets go. A short tap is as long as a poke. */
    function finger(at, hard = 1) {
      const hand = press({ at, share: HAND.size, takes: HAND.takes }); if (!hand.on.length) return null;
      /* Away from where the finger is: pressed above its middle a part goes down, from the left to the right; in the middle it gives downwards. */
      const [x, y] = hand.from, away = [-x, .35 - y], long = Math.hypot(...away) || 1, far = min(max(HAND.push * hand.most, HAND.seen * fine()), .8 * hand.most) * hard, one = { hand, deep: HAND.deep * hard, t: 0, by: [0, 0], push: away.map((v) => v / long * far), ends: false }; fingers.push(one);
      tell({ on: hand.on, at, phase: 'press' });
      return { on: hand.on, to(p) { one.by = [p[0] - at[0], p[1] - at[1]]; felt(HAND.after); }, free() { one.ends = true; felt(HAND.after); } };
    }
    return {
      press, finger, hit(q) { if (!doll() || still()) return []; const on = doll().hit(q); if (on.length) felt(HAND.after); return on; },
      /* Poked from nowhere in particular it is what a finger does. */
      touch(name, q) { if (!doll() || still()) return []; if (name === 'poke' && q && Array.isArray(q.at) && !q.to) { const f = finger(q.at, clamp(num(q.hard, 1), 0, 2)); if (!f) return []; f.free(); return f.on; } const on = touches.start(name, q); if (on.length) felt(HAND.after); return on; },
      step(dt) {
        if (!doll()) return; held.forEach((x) => { if (x.doll !== doll()) x.again(); }); touches.step(dt); if (held.length) felt(HAND.after);
        fingers = fingers.filter((f) => {
          f.t += dt; const k = smooth(clamp(f.t / HAND.in)); f.hand.to([0, 1].map((n) => f.by[n] + f.push[n] * k).concat(-f.deep * num(f.hand.most) * k));
          if (!f.ends || f.t < HAND.least) return true; f.hand.free(); tell({ on: f.hand.on, phase: 'release' }); return false;
        });
      },
      reset() { touches.reset(); held.slice().forEach((x) => x.hand.free()); held = []; fingers = []; }
    };
  }
  /* The pointer on the stage itself. It takes nothing away: the page, a button around it and an app that moves the figure hear it all. Only a finger that lies on a soft part does not
     scroll the page meanwhile. at(e): the place of the character under the pointer, wherever the figure is by then. */
  function fingerOn(el, at, hands) {
    let id = null, hand = null; const end = () => { if (hand) hand.free(); id = hand = null; }, mine = (e) => hand && e.pointerId === id;
    const down = (e) => { if (hand || e.button || e.target.closest('button') && el.contains(e.target.closest('button'))) return; const p = at(e); hand = p && hands.finger(p); id = e.pointerId; };
    const move = (e) => { if (!mine(e)) return; if (e.pointerType === 'mouse' && !e.buttons) { end(); return; } const p = at(e); if (p) hand.to(p); }, up = (e) => { if (mine(e)) end(); }, keep = (e) => { if (hand && e.cancelable) e.preventDefault(); };
    const on = (way) => { el[way]('pointerdown', down); el[way]('touchmove', keep, { passive: false }); doc[way]('pointermove', move, true); doc[way]('pointerup', up, true); doc[way]('pointercancel', up, true); }; on('addEventListener');
    return () => { end(); on('removeEventListener'); };
  }
