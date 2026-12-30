  /* ---- Sums (no page needed, so they are tested on their own) -------------- */

  function cleanRect(r) {
    if (!r || ![r.x, r.y, r.w, r.h].every((v) => finite(v) && Math.abs(v) <= 20000) || r.w <= 0 || r.h <= 0) return null;
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) };
  }

  // A first place: the size asked for, up to the area less a gap, at the end side.
  function firstRect(o, area, rtl) {
    const w = Math.min(area.w, Math.max(o.minW, Math.min(o.w, area.w - 2 * GAP)));
    const h = Math.min(area.h, Math.max(o.minH, Math.min(o.h, area.h - 2 * GAP)));
    return { x: rtl ? Math.min(GAP, area.w - w) : Math.max(0, area.w - w - GAP), y: Math.max(0, Math.min(GAP, area.h - h)), w, h };
  }

  // Inside the area and never under the smallest size, unless the area itself is smaller.
  function clampRect(rect, o, area, rtl) {
    const r = cleanRect(rect) || firstRect(o, area, rtl);
    const w = Math.min(area.w, Math.max(Math.min(area.w, o.minW), r.w));
    const h = Math.min(area.h, Math.max(Math.min(area.h, o.minH), r.h));
    return { x: Math.min(Math.max(0, r.x), area.w - w), y: Math.min(Math.max(0, r.y), area.h - h), w, h };
  }

  // An edge or corner ('n', 'se', ...) dragged by dx, dy: the opposite edge stays where it is.
  function resizeRect(start, dir, dx, dy, o, area) {
    let left = start.x, top = start.y, right = start.x + start.w, bottom = start.y + start.h;
    const minW = Math.min(area.w, o.minW), minH = Math.min(area.h, o.minH);
    if (dir.includes('e')) right = Math.min(area.w, Math.max(left + minW, right + dx));
    if (dir.includes('w')) left = Math.max(0, Math.min(right - minW, left + dx));
    if (dir.includes('s')) bottom = Math.min(area.h, Math.max(top + minH, bottom + dy));
    if (dir.includes('n')) top = Math.max(0, Math.min(bottom - minH, top + dy));
    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  // Where letting go would snap: the sides dock, the top fills.
  function snapAt(x, y, area, sides) {
    if (y <= EDGE) return 'full';
    if (x <= EDGE && sides.includes('left')) return 'left';
    if (x >= area.w - EDGE && sides.includes('right')) return 'right';
    return null;
  }

  // The width of a docked window, or null when it does not fit beside the page.
  function dockWidth(ratio, total, minW) {
    if (total < MIN_PAGE + minW) return null;
    const want = Math.round(total * (finite(ratio) && ratio > 0 && ratio < 1 ? ratio : 0.5));
    return Math.min(total - MIN_PAGE, Math.max(minW, want));
  }

