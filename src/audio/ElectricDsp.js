// Electric drive: every motor is a unit with its own small speed offset (different reduction ratios beat against each other), magnetic orders, inverter switching, reduction gears, cooling.
// Outputs: 0 motors, 1 (no exhaust), 2 cooling air and pumps, 3 inverter, 4 gears and contactors, 5 (no backfire). load < 0 = recuperation.
export function electricDSP(K, parts, P, C, sr, seed) {
  const X = P.motor, r = new K.Rng(seed * 57 + 5), tr = parts.transmission(K, P, sr, seed + 3), res = [new K.Bank(X.res, sr), new K.Bank(X.res, sr)], air = new K.Biquad('bp', X.airF, 0, .6, sr), duct = new K.Biquad('bp', 420, 0, .8, sr); let pu = 0, pi = 0, pj = 0, rpm = 0, load = 0, on = 0, w0 = 0, w1 = 0, swell = 0, was = 0, sw = 0; const o = { core: 0, rel: 0 }, zero = new Float32Array(128);
  const T = []; for (const u of X.units) for (const h of X.orders) T.push({ u: u[0], k: h[0], p: r.next(), pan: K.clamp(.5 + u[1] * (h[0] < 3 ? .2 : .5), 0, 1), on: h[1], off: h[2], re: h[3], fm: r.next(), g: 0, d: 0, L: 0, R: 0 });
  o.render = (out, len, q) => {
    const dt = len / sr, target = Math.max(0, q.rpm), run = q.run; load += (K.clamp(q.load, -1, 1) - load) * (1 - Math.exp(-dt / .018)); const rel = o.rel = target / X.red, up = Math.max(0, load), re = Math.max(0, -load), step = (target - rpm) / len; on += ((run > .5 ? 1 : 0) - on) * (1 - Math.exp(-dt / .25));
    if (run > .5 && was < .5) swell = 1; was = run; swell *= Math.exp(-dt / .55); w0 += (r.bi() - w0) * dt * 5; w1 += (w0 - w1) * dt * 4; const wob = 1 + w1 * .012, gc = 1 / K.table(C.rel, C.co[0], C.co[1], Math.max(rel, C.rel[0]), Math.max(up, re)) * K.sst(0, C.rel[0], rel);
    for (const t of T) { const f = target / 60 * t.u * t.k * wob; t.d = f / sr; t.g = K.mix(K.mix(t.off, t.on, up), t.re, re) * K.sst(15500, 11000, f); t.L = Math.cos(t.pan * Math.PI / 2); t.R = Math.sin(t.pan * Math.PI / 2); }
    // the inverter works at a fixed switching frequency at low speed and locks to the motor in steps when the speed rises
    const el = target / 60 * X.poles, m = Math.max(3, Math.min(27, Math.round(X.sw / Math.max(60, el) / 3) * 3)), lock = K.sst(.22, .3, rel); sw += (K.mix(X.sw, K.clamp(el * m, X.sw * .6, X.sw * 1.5), lock) - sw) * .3; const gi = X.inverter * (.10 * on + K.sst(0, .06, rel) * (.25 + .75 * Math.max(up, re)) * (1 - .55 * rel)); tr.set(rel, load, target, Math.round(q.gear), q.v, 2, dt);
    const ga = X.air * (.10 * on + K.sst(.05, 1, rel) * (.4 + .6 * up)), gs = swell * on;
    for (let i = 0; i < len; i++) {
      rpm += step; const n = r.bi(); let l = 0, k = 0, L = 0, R = 0; for (let j = 0; j < T.length; j++) { const t = T[j]; if (t.g < 1e-4) continue; t.p += t.d; if (t.p > 1) t.p -= 1; t.fm += t.d / t.k * .5; if (t.fm > 1) t.fm -= 1; const y = K.sin(t.p + X.fm * .16 * K.sin(t.fm)) * t.g; if (t.k < 9) { l += y * t.L; k += y * t.R; } else { L += y * t.L; R += y * t.R; } }
      if (X.drive) { l = Math.tanh(l * X.drive * (.4 + .6 * up)) * 1.5; k = Math.tanh(k * X.drive * (.4 + .6 * up)) * 1.5; } l += L; k += R; l = res[0].run(l) + .22 * l; k = res[1].run(k) + .22 * k; o.core += l * l + k * k;
      out[0][0][i] = l * gc; out[0][1][i] = k * gc; pi += sw / sr; pj += el / sr; pu += 46 / sr; if (pi > 1e6) pi -= 1e6; if (pj > 1e6) pj -= 1e6; if (pu > 1e6) pu -= 1e6;
      const c = K.sin(pi), s2 = 2 * K.sin(pj); out[3][0][i] = (c * (.35 + .65 * s2 * .5) + .35 * K.sin(pi * 2) * s2 * .5) * gi + (K.sin(pi * .0625 * (1 - .5 * gs)) * .5 + K.sin(pi * .09375) * .3) * gs * X.chime;
      out[2][0][i] = air.run(n) * ga * 3 + duct.run(n) * ga + (K.sin(pu) + .4 * K.sin(pu * 2)) * .02 * on; out[1][0][i] = out[1][1][i] = out[5][0][i] = 0;
    }
    tr.block(zero, zero, out[4][0], len); rpm = target;
  };
  return o;
}
