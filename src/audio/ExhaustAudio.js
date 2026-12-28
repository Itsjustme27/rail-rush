// Exhaust layer: two bank pipes as lossy waveguides with a cross-over, a valve that opens with load, saturation of the steep wave fronts, tail-pipe tone and overrun crackle.
// Pipes and saturation run at twice the output rate `rate`, the linear tone shaping behind them at `rate`.
export function exhaustDSP(K, P, C, rate, seed) {
  const X = P.exhaust, sr = rate * 2, r = new K.Rng(seed), B = 8192, m = B - 1, pipes = [0, 1].map(() => ({ p: new Float32Array(B), q: new Float32Array(B), s: 0, u: 0, d: 400, t: new Float64Array(256), out: new Float64Array(128), hpA: new K.Biquad('hp', 24, 0, .707, sr), hpB: new K.Biquad('hp', 380, 0, .707, sr), hpC: new K.Biquad('hp', 1500, 0, .55, sr), half: new K.Half(), lp: new K.Biquad('lp', 4000, 0, .8, rate), eq: new K.Chain(X.eq, rate) })), h = new Float64Array(256), side = new K.Biquad('hp', 260, 0, .6, rate), sd = new Float64Array(128);
  const er = new Float32Array(1024), taps = []; { const t = new K.Rng(seed * 31 + 7); for (let i = 0; i < 6; i++) { const d = 29 + t.next() * 400; taps.push([d | 0, d + 3 + t.next() * 10 | 0, t.bi() * .5 * Math.exp(-d / rate / .005)]); } }      // reflections from road and bodywork, 1-9 ms
  let w = 0, g = 1, gp = 1, drive = 1, bias = .1, th = 1, edge = 0, pop = 0, e = 0, temp = 0; const popD = Math.exp(-1 / (.0055 * sr)), o = { power: 0, pre: 0 };
  /** unburnt mixture lights up in the pipe */
  o.bang = a => { pop = Math.min(3, pop + a); };
  o.set = (rel, load) => {
    temp += ((load > .2 ? 1 : 0) - temp) * .004; const cs = K.mix(470, 545, temp), open = K.sst(.15, .85, load * .75 + rel * .4); g = 1 / K.table(C.rel, C.ex[0], C.ex[1], rel, load); gp = 1 / K.table(C.rel, C.post[0], C.post[1], rel, load); drive = K.mix(X.drive[1], X.drive[0], load); bias = K.mix(.1, .22, load); th = 1 / Math.tanh(drive); edge = X.edge * K.mix(.5, 1, load);
    const f = K.mix(X.lp[1], X.lp[0], open) * (.55 + .45 * Math.min(1, rel * 1.25)); pipes.forEach((q, i) => { q.d = 2 * X.pipe[i] / cs * sr; q.lp.set('lp', f, 0, .8, rate); });
  };
  /** a, b: pulses of the two banks (2n samples), L, R: output (n samples) */
  o.block = (a, b, L, R, n) => {
    const N = 2 * n, c = X.cross; if (pop > .0004) for (let i = 0; i < N; i++) { const z = r.bi() * pop * 1.5 / g; if (r.s & 256) a[i] += z; else b[i] += z; pop *= popD; } else pop = 0;
    for (let k = 0; k < 2; k++) {
      const Q = pipes[k], p = Q.p, q = Q.q, t = Q.t, x = k ? b : a, y = k ? a : b, ls = X.loss, lu = X.loss * .8, r0 = X.refl[0], r1 = X.refl[1], d = Q.d, e2 = d * .37, di = Math.ceil(d), df = di - d, ei = Math.ceil(e2), ef = ei - e2; let s = Q.s, u = Q.u, pre = 0;
      for (let i = 0; i < N; i++) { const j = w + i, z = j - di + B, zz = j - ei + B; s += (p[z & m] * (1 - df) + p[(z + 1) & m] * df - s) * ls; const v = x[i] * (1 - c) + y[i] * c - r0 * s; p[j & m] = v; u += (q[zz & m] * (1 - ef) + q[(zz + 1) & m] * ef - u) * lu; t[i] = q[j & m] = v + r1 * u; }
      Q.s = s; Q.u = u; Q.hpA.block(t, N); for (let i = 0; i < N; i++) { pre += t[i] * t[i]; h[i] = t[i] *= g; } o.pre += pre; Q.hpB.block(h, N); const A = Math.tanh(bias); for (let i = 0; i < N; i++) h[i] = t[i] = (Math.tanh((t[i] * .55 + h[i] * .45) * .8 * drive + bias) - A) * th; Q.hpC.block(h, N); for (let i = 0; i < N; i++) t[i] += h[i] * edge; Q.half.block(t, Q.out, n); Q.lp.block(Q.out, n); Q.eq.block(Q.out, n);
    }
    w = (w + N) & m; const l = pipes[0].out, k = pipes[1].out, as = X.asym; for (let i = 0; i < n; i++) sd[i] = l[i] - k[i] * as; side.block(sd, n); let pw = 0;
    for (let i = 0; i < n; i++) { const mid = l[i] + k[i] * as, s = sd[i] * .45; let x = mid + s, y = mid - s; e = (e + 1) & 1023; er[e] = mid; for (let j = 0; j < 6; j++) { const t = taps[j]; x += er[(e - t[0]) & 1023] * t[2]; y += er[(e - t[1]) & 1023] * t[2]; } pw += x * x + y * y; L[i] = x * gp; R[i] = y * gp; } o.power += pw;
  };
  return o;
}
