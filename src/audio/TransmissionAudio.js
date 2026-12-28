// Mechanical layer: gear mesh of the engaged pair (follows the input shaft), final drive (follows the wheels), dog and clutch engagement, valve train, starter motor.
export function transmissionDSP(K, P, sr, seed) {
  const X = P.trans, r = new K.Rng(seed), o = {}, knock = X.clunk.map(c => new K.Biquad('bp', c[0], 0, c[1], sr)), seat = new K.Biquad('bp', 4800, 0, .5, sr), body = new K.Biquad('bp', 900, 0, .7, sr);
  let p = 0, q = 0, s = 0, mesh = 0, fin = 0, a = 0, b = 0, last = -1, hit = 0, st = 0, sf = 0, eng = 0, wob = 0;
  o.set = (rel, load, rpm, gear, v, run, dt) => {
    const drag = Math.abs(load), t = X.teeth[Math.min(X.teeth.length, Math.max(1, gear)) - 1]; mesh += (rpm / 60 * t - mesh) * .5; fin = v / 2.2 * X.final; eng += ((gear === last ? 1 : 0) - eng) * .3;
    a = X.whine * (.30 + .70 * drag) * K.sst(.12, .85, rel) * eng; b = X.finalG * (.35 + .65 * drag) * K.sst(4, 60, v); if (gear !== last) { if (last >= 0 && run > 1.5) hit = 1; last = gear; }
    st += ((run > .5 && run < 1.5 ? 1 : 0) - st) * (1 - Math.exp(-dt / .012)); sf = rpm / 60 * X.starter; wob = r.bi() * .02;
  };
  /** valve = envelope of the valve seats, comp = compression ripple of the crank 0..1 */
  const tick = (valve, comp) => {
    p += mesh / sr; q += fin / sr; if (p > 1e6) p -= 1e6; if (q > 1e6) q -= 1e6; const n = r.bi(); let y = 0, h = 0; if (hit > .001) { h = n * hit; hit *= .994; } h += 1e-18; for (let i = 0; i < knock.length; i++) y += knock[i].run(h) * X.clunk[i][2];
    const side = 1 + .18 * K.sin(p / X.teeth[0]); y = y * X.engage + (K.sin(p) + X.bright * (.55 * K.sin(2 * p + .1) + .3 * K.sin(3 * p + .3))) * a * side + (K.sin(q) + .4 * K.sin(2 * q)) * b + seat.run(n * valve) * X.valve;
    if (st > .001) { s += sf * (1 - .30 * comp + wob) / sr; const w = s - Math.floor(s); y += st * ((w * 2 - 1) * .10 + K.sin(s * .5) * .09 + body.run(n) * .22) * (1 - .55 * comp); } return y;
  };
  o.block = (valve, comp, y, n) => { for (let i = 0; i < n; i++) y[i] = tick(valve[i], comp[i]); }; return o;
}
