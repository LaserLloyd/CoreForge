import { radiusOf as ml } from './moves.mjs';
const mm = (v) => v / 1000;
/* Radii in metres on a figure of 1.7, and how far the tip goes up and down against the trunk: [from, to] in mm. Of ordinary sizes these are what was measured on people,
   or close to it where nobody has; of the large ones shares of the radius, slower and heavier with size (README.md). side: shares of up and down. still: how long after a dead stop in a run until
   it stays within 1 mm: it swings on two or three times, longer the larger it is, and neither stops dead nor rings on. */
export const FIGURES = {
  normal: {
    bust: { R: ml(350), walk: [15, 38], run: [45, 80], side: [.25, .9], still: [.3, 1] }, buttocks: { R: ml(450), walk: [7, 15], run: [13, 25], side: [.15, .8], still: [.15, .7] },
    thigh: { R: ml(300), walk: [5, 13], run: [6, 15], still: [.04, .3] }, belly: { R: ml(80), walk: [3, 9], run: [6, 13], still: [.1, .6] }
  },
  athletic: {
    bust: { R: mm(130), walk: [22, 70], run: [55, 140], side: [.2, .9], still: [.8, 2.2] }, buttocks: { R: mm(120), walk: [14, 42], run: [26, 66], side: [.15, .9], still: [.4, 1.5] },
    thigh: { R: ml(450), walk: [2, 11], run: [3, 13], still: [.03, .3] }, belly: { R: ml(50), walk: [1, 5], run: [2, 9], still: [.05, .5] }
  },
  anime: {
    bust: { R: mm(240), walk: [34, 105], run: [70, 190], side: [.15, .9], still: [1.1, 3.2] }, buttocks: { R: mm(170), walk: [20, 60], run: [34, 94], side: [.15, .9], still: [.8, 3.2] },
    thigh: { R: ml(400), walk: [2, 11], run: [3, 13], still: [.03, .3] }, belly: { R: ml(50), walk: [1, 5], run: [2, 9], still: [.05, .5] }
  }
};
/* What it does by itself once the trunk stands: how many swings after the first can be seen (2 % of its radius or more) after a hop, chest and buttocks. */
export const AFTER = { bare: { bust: [2, 5], buttocks: [1, 4] }, tight: { bust: [1, 3] }, bra: { bust: [1, 3] }, sport: { bust: [0, 1] } };
/* A weight on a spring comes after what carries it, by less than half a swing of its own; and a chest falls faster than it rises, as measured on people. */
export const COMES = { late: [20, .5], falls: 1.04 };
