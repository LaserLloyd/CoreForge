  /* ---- A mouth that plays pictures ----
     The mouth is always somewhere on the graph: at a frame, or between two neighbours, which are then mixed. It has a goal and a moment to be
     there, and moves so that it arrives exactly then and stands still. A new goal takes the speed along. So no picture is ever jumped to. */

  /* stepsOf(score, graph): where the mouth has to be, and when, in ms: [{ from, due, sound, size }]. It leaves for a place at `from`. */
  function stepsOf(S, graph) {
    const P = PACE.speech, G = PACE.strip, S1 = PACE.shut, list = [], add = (due, hold, sound, size, firm) => list.push({ due, hold, sound, size, firm: !!firm });
    S.moves.forEach((m) => add(m.from + G.after * 1000, m.from + m.long * .55, m.sound, m.size)); S.shuts.forEach((s) => add(s.from, s.to, 'PP', 0, true));
    S.phrases.forEach((f, i) => { const next = S.phrases[i + 1], shut = f.to + (P.wait + P.end) * 1000; if (!next || next.from > f.to + 260) add(f.to + 110, f.to + P.wait * 1000, 'DD', .55); if (!next || next.from > shut + 120) add(shut, shut, 'sil', 0); });
    list.sort((a, b) => a.due - b.due || b.firm - a.firm);
    /* Nothing is shown for less than two drawings of a film, except lips that have to meet: then what came before gives way. After them the mouth needs a moment to open. */
    const kept = []; list.forEach((e) => { const last = kept[kept.length - 1]; if (last && last.firm && !e.firm) e.due = max(e.due, last.hold + S1.open * 1000); else if (last && e.due - last.due < G.least * 1000) { if (!e.firm || last.firm) return; if (e.due - last.due < G.least * 600) kept.pop(); } kept.push(e); });
    /* Between two sounds that are far apart, or the same, the mouth gives way. */
    const out = []; kept.forEach((e, i) => {
      out.push(e); const next = kept[i + 1]; if (!next || !e.size || !next.size) return; const free = next.due - 100 - max(e.hold, e.due + 60);
      if (free > P.fall * 1000) add2(e.hold + P.fall * 1000, e, P.relax); else if (next.due - e.due > 150 && graph.way(graph.place(e.sound, e.size * graph.reach), graph.place(next.sound, next.size * graph.reach)).length < 5) add2((e.due + next.due) / 2, e, 1 - P.dip);
    });
    function add2(due, e, share) { out.push({ due, hold: due, sound: e.sound, size: e.size * share }); }
    /* It leaves as soon as the last sound lets go of it, and takes the time there is: so it is always on its way, and rests only on a sound. */
    let at = graph.key('shut'), free = -1e9, before = -1e9; out.forEach((e) => {
      const to = graph.place(e.sound, e.size * graph.reach), far = graph.way(at, to).length - 1, least = clamp(far * G.each * graph.pace, e.firm && far ? S1.close * .85 : G.quick, G.slow) * 1000, most = (e.firm ? max(S1.close, G.quick) : G.slow) * 1000;
      e.from = max(before, min(max(free, e.due - most), e.due - least)); free = e.firm ? e.hold : max(e.due, min(e.hold, e.due + 90)); before = e.firm ? e.hold : e.due; at = to;
    }); return out;
  }

  /* As far towards `to` as there is time for: from a, and so that it is still possible to be at `next` in time. ms: the time for either. */
  function within(graph, a, to, next, before, after) {
    const G = PACE.strip, some = (ms) => max(1, floor(ms / 1000 / G.each / graph.pace)), out = graph.way(a, to), near = out[min(out.length - 1, some(before))]; if (next < 0) return near; const back = graph.way(near, next); return back[max(0, back.length - 1 - some(after))];
  }

  function walkerOf(graph) {
    let shows = -1, shown = 0, held = 0, road = [graph.key('shut')], x = 0, v = 0, goal = road[0], left = 0, plan = null, planned = null, now = null;
    /* Turn towards another place: on from the neighbour that is nearer to it. */
    const head = (to) => {
      if (to === goal) return; goal = to; const i = min(floor(x), max(0, road.length - 2)), a = road[i], b = road.length > 1 ? road[i + 1] : a, u = x - i; if (a === b) { road = graph.way(a, to); x = v = 0; return; }
      const A = graph.way(a, to), B = graph.way(b, to); if (u + A.length <= 1 - u + B.length) { road = [b].concat(A); x = 1 - u; v = -v; } else { road = [a].concat(B); x = u; }
    };
    return {
      /* step(dt, { score, at, volume } or { sound, size }) → [frame, its neighbour, how far towards it]. */
      step(dt, ask) {
        const G = PACE.strip; let to = graph.key('shut'), due = 0;
        if (ask.score) {
          if (planned !== ask.score) { planned = ask.score; plan = stepsOf(ask.score, graph); } let e = null; for (const s of plan) { if (s.from > ask.at) break; e = s; }
          if (e !== now) { const last = now; now = e; if (e) { const next = plan[plan.indexOf(e) + 1], loud = graph.reach * (PACE.speech.quiet + PACE.speech.loud * ask.volume); e.place = e.firm || !e.size ? graph.key('shut') : within(graph, last && last.place !== undefined ? last.place : graph.key('shut'), graph.place(e.sound, e.size * loud), next && next.firm ? graph.key('shut') : -1, e.due - (last ? last.firm ? last.hold : last.due : e.due - 1e3), next && next.firm ? next.due - e.due : 0); } } if (e) { to = e.place; due = (e.due - ask.at) / 1000; }
        } else { now = null; to = graph.place(ask.sound, ask.size * graph.reach); }
        const was = goal; head(to); const last1 = road.length - 1; held = to !== graph.key('shut') && last1 && left <= 0 && goal === was ? held + max(0, dt) : 0;
        /* A sound that is held breathes a little: nobody holds a mouth like a photograph. */
        const end = last1 - min(last1, G.drift / graph.pace) * sin(PI * held / G.swell) ** 2; if (ask.score) left = due; else if (goal !== was) left = clamp((end - x) * G.each * graph.pace, G.quick, G.slow); else left -= dt; if (ask.score && due <= 0 && end - x > .02) left = max(left, .001);
        if (!(dt > 0)) { x = end; v = 0; }
        for (let t = dt; t > 1e-6; t -= 1 / 240) { const h = min(t, 1 / 240), T = max(left + t - h, 0), d = end - x; if (T < 1 / 120) { const most = h / G.top / graph.pace; x += clamp(d, -most, most); v = 0; continue; } v += (6 * d - 4 * v * T) / (T * T) * h; v = clamp(v, -1 / G.top / graph.pace, 1 / G.top / graph.pace); x = clamp(x + v * h, 0, last1); }
        /* Drawing to drawing: each one is seen for a moment at least, or it reads as a fault. */
        if (graph.pace > 2) { const next = road[round(x)]; shown += max(0, dt); if (next !== shows && (shown >= G.still || shows < 0 || !(dt > 0))) { shows = next; shown = 0; } return [shows, shows, 0]; }
        const i = min(floor(x), max(0, last1 - 1)); return [road[i], road[min(i + 1, last1)], last1 ? x - i : 0];
      },
      /* How many pictures it is away from shut. */
      get open() { const i = min(floor(x), max(0, road.length - 2)), far = (f) => graph.way(graph.key('shut'), f).length - 1; return road.length > 1 ? far(road[i]) + (far(road[i + 1]) - far(road[i])) * (x - i) : far(road[0]); },
      reset() { shows = -1; shown = 0; road = [graph.key('shut')]; x = v = held = 0; goal = road[0]; plan = planned = now = null; left = 0; }
    };
  }
