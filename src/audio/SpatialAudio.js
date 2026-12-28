// Distance, direction and movement: the same rules for the player seen from outside, rivals and the express train.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x; export const SOUND_SPEED = 343;
/** pitch factor for a closing speed in m/s (positive = coming nearer) */
export const doppler = (closing, lo = .75, hi = 1.4) => clamp(SOUND_SPEED / (SOUND_SPEED - clamp(closing, -150, 150)), lo, hi);
/** inverse distance law, 1 inside `ref` metres */
export const distanceGain = (d, ref = 6, power = 1) => (ref / Math.max(ref, d)) ** power;
/** air and obstacles swallow the highs */
export const airCutoff = (d, load = 1) => 900 + 13000 * Math.exp(-d / 38) * (.6 + .4 * load);
/** pan + low-pass, the end of every moving source */
export class Strip {
  constructor(kit, to) { this.pan = kit.ctx.createStereoPanner(); this.pan.connect(to); this.pp = kit.par(this.pan.pan); this.lp = kit.LP(20000, this.pan); this.in = this.lp.n; this.kit = kit; }
  set(pan, cutoff, tc = .05) { this.kit.set(this.pp, clamp(pan, -1, 1), tc); this.kit.set(this.lp, cutoff, tc); }
  free() { this.pan.disconnect(); }
}
