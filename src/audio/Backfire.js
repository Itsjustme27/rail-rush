// Decides WHEN the exhaust pops. One instance per car. The same event goes to the sound (EngineAudio.backfire) and to the flame (fx/flames.js), so they always belong together.
// Two things must come first: unburnt mixture in the pipe (`wet`, collected under load) and a hot exhaust (`heat`). Each pop uses some of the mixture up, so a series dies away by itself.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export class Backfire {
  /** P: vehicle profile. P.backfire = null (electric cars) means that nothing ever happens. */
  constructor(P, seed = 1) { this.X = P.backfire || null; this.s = seed * 7919 | 1; this.out = []; this.reset(); }
  reset() { this.wet = this.heat = this.held = this.lift = this.top = 0; this.gear = -1; this.thr = 0; this.q = []; this.t = 0; this.last = -9; this.bangAt = -9; this.next = 0; this.coast = 0; this.energy = 0; this.side = 0; this.out.length = 0; }
  rnd() { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return (s >>> 0) / 4294967296; }
  /** plan one pop in `d` seconds. p: strength 0..1 */
  plan(d, p, kind, why) { this.q.push({ at: this.t + d, p, kind, why }); }
  /** several pops at irregular distances, each weaker than the one before */
  burst(d, n, p, gap, kind, why) { for (let i = 0; i < n; i++) { this.plan(d, p * (.72 + .4 * this.rnd()) * .80 ** i, kind, why); d += gap * (.45 + 1.3 * this.rnd() ** 1.5); } }
  /** a: { rpm (share of the redline), throttle, gear, speed }. Returns the pops of this frame: { p, kind 'crackle'|'pop'|'bang', why, pitch, tips, seed }; the list is reused. */
  step(a, dt) {
    const X = this.X, out = this.out; out.length = 0; if (!X || !(dt > 0)) return out; const thr = clamp(a.throttle || 0), r = clamp(a.rpm || 0, 0, 1.06), g = a.gear ?? 1; this.t += dt; this.top = Math.max(r, this.top - dt * 1.6); const high = sst(.62, .95, this.top), hot = this.heat;
    // mixture and temperature
    if (thr > .5 && r > .4) { this.held += dt; this.wet = Math.min(1, this.wet + dt * 1.5 * sst(.35, .8, r)); } else { this.wet *= Math.exp(-dt / X.linger); if (thr < .3) this.held = Math.max(0, this.held - dt * 4); } this.heat += ((thr > .5 ? sst(.3, .75, r) : 0) - this.heat) * (1 - Math.exp(-dt / (thr > .5 ? 1.1 : 3.5)));
    // aggressive lift: the throttle falls by more than half within about 0.15 s. The harder the engine was working, the stronger the answer
    this.lift = Math.max(thr, this.lift - dt * 3.3); const ready = this.wet * sst(.12, .5, hot), was = this.thr; this.thr = thr;
    if (thr < .2 && this.lift > .68 && this.top > .5) { this.lift = 0; this.coast = 0; this.next = this.t + .22; const m = ready * (.55 + .45 * high * X.highRpm); if (this.rnd() < X.lift * m * 1.25) { const big = this.top > .74 && this.t - this.bangAt > 1.1 && this.rnd() < X.bang * high * X.highRpm; if (big) this.plan(.045 + .06 * this.rnd(), .72 + .28 * this.rnd(), 'bang', 'lift'); this.burst(big ? .15 + .06 * this.rnd() : .04 + .08 * this.rnd(), 1 + (this.rnd() * X.series * (.4 + .6 * high) | 0), (.36 + .34 * high) * (.7 + .3 * m), X.gap, 'pop', 'lift'); } }
    // overrun: small crackles that get rarer while the pipe burns clean
    if (thr < .12 && r > .34 && (a.speed || 0) > 6) { this.coast += dt; if (this.t > this.next && this.rnd() < X.rate * this.wet * sst(.34, .6, r) * sst(.1, .4, hot) * dt) this.plan(0, .12 + .24 * this.rnd() * (.5 + .5 * high), 'crackle', 'overrun'); }
    // gears
    if (this.gear > 0 && g > 0 && g !== this.gear) { const m = ready;
      if (g > this.gear) { if (this.top > .74 && was > .5 && this.rnd() < X.up * m * (.5 + .5 * high * X.highRpm)) this.burst(.030 + .03 * this.rnd(), 1 + (this.rnd() * X.upSeries | 0), .22 + .30 * high, .042, this.rnd() < .5 ? 'pop' : 'crackle', 'upshift'); }
      else if (r > .42 && hot > .15 && this.rnd() < X.down * sst(.15, .5, hot) * (.55 + .45 * sst(.45, .85, r))) { this.wet = Math.max(this.wet, .3); this.burst(.05 + .05 * this.rnd(), 1 + (this.rnd() * 2 | 0), .26 + .26 * sst(.5, .9, r), .07, 'pop', 'downshift'); } } if (g > 0) this.gear = g;
    // full throttle: only when the limiter cuts the ignition
    if (thr > .7 && r > 1.004 && hot > .3 && this.rnd() < X.limiter * dt) this.plan(0, .25 + .25 * this.rnd(), 'pop', 'limiter');
    if (thr > .35) for (let i = this.q.length; i--;) if (this.q[i].why === 'lift' && this.q[i].at > this.t) this.q.splice(i, 1);                     // back on the throttle: the mixture burns in the cylinder again
    // due events. Never closer than 32 ms, and an energy budget keeps a series from getting loud
    this.energy *= Math.exp(-dt / .45); for (let i = 0; i < this.q.length; i++) { const e = this.q[i]; if (e.at > this.t || this.t - this.last < .032) continue; this.q.splice(i--, 1); const p = clamp(e.p * (1 - .55 * clamp(this.energy / 1.6)), .05, 1); this.last = this.t; this.energy += p * p + .1; this.wet *= 1 - .22 * p; if (e.kind === 'bang') this.bangAt = this.t; this.side ^= this.rnd() < .7 ? 1 : 0; out.push({ p, kind: e.kind, why: e.why, pitch: 2 ** ((this.rnd() - .5) * X.spread), tips: e.kind === 'bang' ? 2 : this.side, seed: this.rnd() }); }
    return out;
  }
}
/** share of the full flame that a pop makes, 0 = no visible flame */
export const flameOf = (X, e) => e.p < X.flame.from ? 0 : (.35 + .65 * (e.p - X.flame.from) / (1 - X.flame.from)) * (e.kind === 'bang' ? 1.15 : 1);
