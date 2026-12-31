  /* ---- Sounds as lips: for a picture that is bent, where one mouth flows into the next ---- */

  /* What each sound (and each quiet mouth) does with the lips. In this order:
     drop   how far the jaw goes, 1 is the most this jaw drops        wide   how much wider (or narrower) the mouth gets
     corner how far its corners go up                                 lift   which share of the opening is the upper lip going up
     upper, lower  how much of the teeth shows                        tongue how high it lies      full   lips pushed out (or rolled in) */
  const LOOKS = {
    closed: [0, 0, 0, .2, 0, 0, 0, 0], smile: [0, .08, .3, .2, 0, 0, 0, 0], frown: [0, -.03, -.26, .2, 0, 0, 0, 0],
    PP: [0, -.02, 0, .2, 0, 0, 0, -.5], FF: [.24, .02, 0, .8, 1, 0, 0, -.25], TH: [.32, .01, 0, .3, .6, .2, .95, 0], DD: [.33, .02, 0, .28, .8, .3, .7, 0], kk: [.4, 0, 0, .26, .6, .2, .5, 0], CH: [.3, -.17, 0, .36, .7, .5, .1, .5],
    SS: [.27, .08, 0, .42, 1, 1, 0, 0], nn: [.33, .01, 0, .28, .7, .2, .85, 0], RR: [.36, -.12, 0, .36, .4, .1, .4, .3], aa: [1.25, -.03, 0, .22, .8, .25, .4, 0], E: [.78, .07, .03, .26, 1, .3, .45, 0], I: [.46, .14, .08, .3, 1, .6, .5, 0],
    O: [.74, -.24, 0, .32, .12, 0, .2, .7], U: [.42, -.31, 0, .3, 0, 0, .1, .9]
  };
  Object.assign(LOOKS, { sil: LOOKS.closed, small: LOOKS.DD, open: LOOKS.aa, wide: [.45, .12, .07, .28, 1, .4, .45, 0], round: LOOKS.O, teeth: LOOKS.SS, ih: LOOKS.I, ee: LOOKS.I, oh: LOOKS.O, ou: LOOKS.U });
