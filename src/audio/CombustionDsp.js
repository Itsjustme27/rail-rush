// Combustion engine, cylinder by cylinder. Every cylinder fires at its real crank angle with its own strength, timing scatter and header length; nothing is looped, no two cycles are equal.
// Outputs: 0 engine core (block and combustion pressure), 1 exhaust (stereo), 2 intake, 3 boost, 4 mechanical, 5 backfire. Pulses, pipes and saturation run at twice the output rate.
export function combustionDSP(K, parts, P, C, rate, seed) {
  const sr = rate * 2, X = P.engine, n = X.angles.length, ph = X.angles.map(a => a / 720), rnd = new K.Rng(seed * 97 + 13), ex = parts.exhaust(K, P, C, rate, seed + 1), it = parts.intake(K, P, C, rate), bo = parts.induction(K, P, rate, seed + 2), tr = parts.transmission(K, P, rate, seed + 3), bf = parts.backfire(K, P, rate, seed + 4), F = k => new Float64Array(k);
  const wait = F(n).fill(-1), amp = F(n), dis = F(n).fill(9), suck = F(n).fill(X.suck), block = new K.Bank(X.block, rate), low = new K.Biquad('lp', X.blockLp, 0, .7, rate), hpc = new K.Biquad('hp', 26, 0, .7, rate), PH = F(257), Z = F(256), RZ = F(256), I = [F(256), F(256), F(256), F(256)], XB = [F(256), F(256)], SU = F(128), VA = F(128), CO = F(128), NO = F(128), MI = F(128), st = F(4), U = Float64Array.from(ph, a => (1 - a) % 1), VS = F(n);
  let phase = 0, rpm = 0, load = 0, valve = 0, lpn = 0, wander = 0, wv = 0, cutFuel = 0, e1 = 0, e2 = 0, rel = 0, run = 0, cut = 0, fired = 0, limit = 0; const dv = Math.exp(-1 / (.00028 * rate)), o = { core: 0, ex, it, rel: 0 };
  function fire(k, i, late) {
    let a = X.cyl[k] * (1 + X.jitter * (1 + .7 * (1 - load) + (rel < .16 ? .6 : 0)) * rnd.normal()); dis[k] = 0;
    if (run < 1.5) a = .10; else if (fired < n) { fired++; a = rnd.next() < .35 ? .15 : a * 1.35; }                                // cranking: only air; the first cycle catches unevenly
    else if (cut > .5 || limit && (fired++ & 3) < 2) { a *= limit && cut < .5 ? .12 : .20; cutFuel = Math.min(1, cutFuel + 1.6 / n); }                             // ignition cut: shift or limiter
    else { if (cutFuel > .05) { a *= 1 + cutFuel * X.bark; cutFuel *= .55; }
      if (load < .3 && rel > .2) { const m = rnd.next(); a *= m < X.burble ? 1.35 + .55 * rnd.next() : m > .8 ? .72 : 1; } }
    a = Math.max(.03, a); amp[k] = a * X.disp; const b = X.bank[k] * 2; I[b][i] += a * Math.pow(e1, late); I[b + 1][i] += a * Math.pow(e2, late);
  }
  /** exhaust pop: through its own layer, and a little through the pipes of the engine sound so that both blend */
  o.hit = e => { bf.hit(e); ex.bang(e.p * .6); };
  o.render = (out, len, q) => {
    const N = len * 2, dt = len / rate, target = Math.max(0, q.rpm), step = (target - rpm) / N; run = q.run; if (run < .5) fired = 0; cut = q.cut; load += (K.clamp(q.load, 0, 1) - load) * (1 - Math.exp(-dt / .014)); rel = o.rel = target / X.red;
    const f = Math.max(.12, target / 4000), ta = X.rise * 1e-3 / Math.pow(f, .45) * K.mix(2.4, 1, load), tb = X.fall * 1e-3 / Math.pow(f, .5) * K.mix(1.25, 1, load); e1 = Math.exp(-1 / (tb * sr)); e2 = Math.exp(-(1 / ta + 1 / tb) / sr);
    limit = rel > 1.004 && load > .3; wv += (rnd.bi() - wv) * dt * 9; wander += (wv - wander) * dt * 6;
    const rough = X.wander * K.mix(1, .12, K.sst(.1, .5, rel)), nb = X.noise * K.mix(.8, 1, load), sk = K.mix(.35, 1, load), ripple = run < 1.5 ? .22 : X.ripple * (1 - K.sst(.08, .4, rel)), gc = 1 / K.table(C.rel, C.co[0], C.co[1], rel, load), cy = n > 8 ? n / 2 : n, scat = X.scatter * (load > .3 ? 1 : 2) * .35 / Math.pow(f, .7), inv = 1 / 120 / sr;
    ex.set(rel, load); it.set(rel, load); bo.set(rel, load, dt, target); tr.set(rel, load, target, Math.round(q.gear), q.v, run, dt); for (const b of I) b.fill(0); SU.fill(0); VA.fill(0); MI.fill(0);
    let p = phase, w = rpm; for (let i = 0; i < N; i++) { PH[i] = p; w += step; const c = .5 + .5 * K.sin(p * cy); if (i & 1) CO[i >> 1] = c; p += w * (1 + wander * rough * .25 - ripple * (c - .5)) * inv; const z = Z[i] = rnd.bi(); lpn += (z - lpn) * .4; RZ[i] = lpn; } PH[N] = p; phase = p - Math.floor(p); rpm = target;
    for (let k = 0; k < n; k++) {
      let wk = wait[k], dk = dis[k], sk1 = suck[k] * sk; const s = X.bank[k] * 2; let u = U[k], ak = amp[k], top = VS[k] & 1, mid = VS[k] & 2;      // top, mid: this cylinder passed its firing / intake point at this sample; found by the wrap, so none can be skipped
      for (let i = 0; i < N; i++) {
        const d = PH[i + 1] - PH[i]; if (top) { top = 0; wk = (X.header[k] + Math.abs(rnd.normal()) * scat) * 1e-3 * sr; if (k & 1) VA[i >> 1] += .5; }
        if (wk >= 0) { wk -= 1; if (wk < 0) { fire(k, i, -wk); dk = 0; ak = amp[k]; } }
        if (dk < 1) { const y = ak * (.5 - .5 * K.sin(dk + .25)); dk += d * 4; XB[s >> 1][i] += y; }
        let v = u + .5; if (v >= 1) v -= 1; if (v < .30) { if (mid) { mid = 0; suck[k] = X.suck * (1 + .1 * rnd.normal()); sk1 = suck[k] * sk; VA[i >> 1] += k & 1 ? .8 : 1; } if (i & 1) { const h = v * v * 11.1 * (v < .24 ? 1 : 1 - K.sst(.24, .30, v)); SU[i >> 1] -= sk1 * h * (1 + X.rush * RZ[i] * h); } }
        const was = u; u += d; if (was < .5 && u >= .5) mid = 2; if (u >= 1) { u -= 1; top = 1; }
      }
      U[k] = u; VS[k] = top | mid; wait[k] = wk; dis[k] = dk;
    }
    let co = 0; for (let b = 0; b < 2; b++) { const x = XB[b], i1 = I[b * 2], i2 = I[b * 2 + 1]; let s1 = st[b * 2], s2 = st[b * 2 + 1]; for (let i = 0; i < N; i++) { s1 = s1 * e1 + i1[i]; s2 = s2 * e2 + i2[i]; const y = x[i] + s1 - s2; MI[i >> 1] += y * .5; x[i] = y * (1 + Z[i] * nb); } st[b * 2] = s1; st[b * 2 + 1] = s2; }
    for (let i = 0; i < len; i++) { NO[i] = Z[2 * i]; valve = valve * dv + VA[i]; VA[i] = valve; }
    ex.block(XB[0], XB[1], out[1][0], out[1][1], len); XB[0].fill(0); XB[1].fill(0); it.block(SU, NO, out[2][0], len); bo.block(out[3][0], len); tr.block(VA, CO, out[4][0], len); bf.block(out[5][0], len);
    const c = out[0][0]; block.block(MI, c, .3, len); low.block(c, len); hpc.block(c, len); for (let i = 0; i < len; i++) { co += c[i] * c[i]; c[i] *= gc; } o.core += co * 2;
  };
  return o;
}
