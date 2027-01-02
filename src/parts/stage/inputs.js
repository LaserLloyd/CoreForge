  /* ---- Springs: what sets them in motion ----
     Based on: the inputs with a share each of 2D character rigs.
     carried(on, at, f, size, pose, body, share) → [x, y, angle]: how far the point `at` of the picture is carried by the body now, and how the head tilts.
     pose and body are the numbers bend.js moves the picture with, so a thing hangs on exactly what is seen. on: 'head' or 'body'.
     share: how much of each cause a part feels, 1 when it is not said: turn nod tilt (the head), sway rise breath laugh (the body), push (what an app does
     to it: a poke, a jump, the tilt of a phone). */
  function carried(on, at, f, size, pose, body, share = {}, push = [0, 0]) {
    const h = f.head, of = (k) => num(share[k], 1), step1 = (from, long) => smooth(clamp((at[1] - from) / long)), low = step1(f.neck[1] - h.w * .1, h.w * .75);
    const laughs = num(pose[4]) * (1 - of('laugh'));          // what of the body's rise is a laugh
    let x = (body[0] * (1 - at[1] / size[1]) + body[3] * low) * of('sway') + push[0] * of('push'), y = (laughs - body[1]) * low * of('rise') - body[2] * low * of('breath') - pose[3] * step1(f.neck[1] - h.w * .125, h.w * .175) * of('laugh') + push[1] * of('push');
    if (on !== 'head') return [x, y, 0];
    const a = pose[2] * of('tilt'); x += pose[0] * .8 * of('turn') - a * (at[1] - f.neck[1]); y += pose[1] * .8 * of('nod') + a * (at[0] - f.neck[0]); return [x, y, a];
  }
