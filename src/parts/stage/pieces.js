  /* ---- Long work, in pieces ----
     What opening a character asks for (a body laid out, a shut eye painted) takes long on a slow computer, and the page stands still for as
     long as one piece of it lasts. So it is written as a generator that yields wherever it may be put down.
       atOnce(work)               all of it now, for who needs the answer
       await inPieces(work, on)   a few ms of it, then the page, and so on; null when on() says that nobody waits for it any more */
  const PIECE = 6;          // ms
  function atOnce(work) {
    let got = work.next();
    while (!got.done) got = work.next();
    return got.value;
  }
  async function inPieces(work, on = () => true) {
    for (;;) {
      const until = global.performance.now() + PIECE;
      do {
        const got = work.next();
        if (got.done) return got.value;
      } while (global.performance.now() < until);
      /* A page nobody sees may wait a second for its timers, and cannot be held up. */
      if (!doc.hidden) await new Promise((ok) => global.setTimeout(ok));
      if (!on()) {
        work.return();
        return null;
      }
    }
  }
