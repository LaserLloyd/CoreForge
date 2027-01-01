  /* ---- How much of a character is seen ----
     viewsOf(rig) → { face, shoulders, waist, whole }, each { x, y, w } in the units of the picture, `whole` with shape 'full'. Only those that show clearly
     more than the one before: a picture that ends at the shoulders has no waist. For a character without a face of its own on a picture: only `whole`. What the file says itself about one of them
     (`views`, { x, y, w } for each name) comes first. */
  const VIEWS = ['face', 'shoulders', 'waist', 'whole'], VIEW_STEP = 1.12;
  /* The nearest view: the head with room around it, with the tips of what else moves. At most as wide as the picture's shorter side. */
  function nearestView({ head: h, bones }, [w, t], least1 = .4) {
    const near = max(h.w, h.h) * 1.75, needs = max(near, ...(bones || []).map(({ tip }) => 2.1 * max(abs(tip[0] - h.x), abs(tip[1] - h.y)))), least = min(w, t); return clamp(min(needs, h.w * 2.4), least * least1, least);
  }
  const viewAt = (v, w, size) => clamp(v, min(w / 2, size / 2), max(size - w / 2, size / 2));
  const ownView = (rig, k) => (plain(rig.views) && plain(rig.views[k]) && num(rig.views[k].w) > 0 ? { x: num(rig.views[k].x), y: num(rig.views[k].y), w: num(rig.views[k].w), face: 0 } : null);
  function viewsOf(rig) {
    const out = foundIn(rig); VIEWS.forEach((k) => { const v = ownView(rig, k); if (v) out[k] = k === 'whole' ? Object.assign(v, { shape: 'full' }) : v; }); return out;
  }
  function foundIn(rig) {
    const [W, H] = rig.size, out = {}, least = min(W, H), all = { x: round(W / 2), y: round(H / 2), w: max(W, H), face: 0, shape: 'full' }, art = (rig.parts || []).flatMap((p) => [p.art].concat(p.arts ? Object.values(p.arts) : [])).find((a) => a && a.face && a.face.head); if (!art) return { whole: all };
    const { head: h } = art.face, [ax, ay] = art.at || [0, 0], size = max(h.w, h.h); let w0 = nearestView(art.face, [W, H], .2); const put = (k, w, y) => { out[k] = { x: round(viewAt(ax + h.x, w, W)), y: round(viewAt(ay + y, w, H)), w: round(w), face: 0 }; w0 = w; }; put('face', w0, h.y);
    /* From a little above the hair down to the shoulders, or to the waist: so many heights of the face. */
    [['shoulders', 3.1, .5], ['waist', 5.2, 1.5]].forEach(([k, wide, low]) => { const w = min(least, size * wide); if (w > w0 * VIEW_STEP) put(k, w, h.y + size * low); });
    out.whole = all; return out;
  }
  /* The character as it is seen in a view: a name, or { x, y, w, shape } of one's own. What is not known, or is not there, leaves it as its file says.
     One of its own with shape 'full' stands where a frame that was set by hand for `whole` does: a file with that shape and no such frame shows all of its picture. */
  function seenIn(rig, view) {
    const v = typeof view === 'string' ? VIEWS.includes(view) && nearView(viewsOf(rig), view) : plain(view) && num(view.w) > 0 ? { x: num(view.x, rig.size[0] / 2), y: num(view.y, rig.size[1] / 2), w: num(view.w), face: 0, shape: view.shape } : null; if (!v) return rig;
    const { shape, ...focus } = v, got = Object.assign({}, rig, { focus }); delete got.shape; if (shape === 'full') { got.shape = shape; if (typeof view !== 'string') got.views = Object.assign({}, plain(rig.views) ? rig.views : null, { whole: { x: v.x, y: v.y, w: v.w } }); } return got;
  }
  /* A view the picture does not reach is the widest one before it. */
  const nearView = (all, name) => VIEWS.slice(0, VIEWS.indexOf(name) + 1).reverse().map((k) => all[k]).find(Boolean) || null;
