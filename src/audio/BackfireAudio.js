// Backfire layer: every pop is computed from scratch: pressure step, burst of torn air, body of the pipe, short rattle, and for pops and bangs a second pressure pulse at a random distance. No two are equal. Runs in the worklet, so it may only use its arguments.
export function backfireDSP(K, P, sr, seed) {
  const X = P.backfire, o = {}; if (!X) { o.hit = () => { }; o.block = (y, n) => { for (let i = 0; i < n; i++) y[i] = 0; }; return o; }
  const r = new K.Rng(seed), V = Array.from({ length: 6 }, () => ({ on: 0, t: 0, a: 0, w: 1, f: 80, bd: .04, nd: .01, wait: 0, ph: 0, cr: 0, kind: 0, b: 1, c: 1, t2: 0, a2: 0, bp: new K.Biquad('bp', 1200, 0, .8, sr), z: 0 })), B = 4096, L = new Float32Array(B), len = [0, 1].map(i => 2 * P.exhaust.pipe[i] / 545 * sr), hs = new K.Biquad('hs', 2600, X.treble, .7, sr), ls = new K.Biquad('ls', 150, X.bass, .7, sr), hp = new K.Biquad('hp', 32, 0, .7, sr); let w = 0, lp = 0, live = 0;
  o.hit = e => {
    let v = V[0]; for (const q of V) if (!q.on) { v = q; break; } else if (q.a < v.a) v = q; const k = e.kind === 'bang' ? 2 : e.kind === 'pop' ? 1 : 0, p = e.p; live = sr * .7 | 0;
    v.on = 1; v.t = 0; v.kind = k; v.wait = (e.delay || 0) * sr; v.a = X.level * (.20 + .80 * p) * [.62, .85, 1][k]; v.w = X.width * 1e-3 * [.6, 1, 1.9][k] * (.8 + .5 * r.next()); v.f = X.body * e.pitch * [1.7, 1.15, .72][k]; v.bd = X.ring * [.35, .7, 1.4][k] * (.8 + .4 * r.next()); v.nd = X.tear * 1e-3 * [.5, 1, 2.2][k] * (.75 + .6 * r.next()); v.ph = .3 * r.next(); v.b = [.22, .5, .62][k] * (.6 + .7 * r.next()); v.c = [2.1, 2.3, 3.4][k] * (.75 + .5 * r.next()); v.t2 = (.007 + .024 * r.next()) * sr | 0; v.a2 = k ? (.25 + .65 * r.next()) * (r.next() < .5 ? -1 : 1) : 0; v.cr = k ? .35 + .5 * r.next() : 0; v.bp.set('bp', X.bright * e.pitch * [1.35, 1, .7][k] * (.85 + .35 * r.next()), 0, .75, sr);
  };
  o.block = (y, n) => {
    if (live <= 0) { for (let i = 0; i < n; i++) y[i] = 0; return; } live -= n; for (let i = 0; i < n; i++) y[i] = 0;
    for (const v of V) { if (!v.on) continue; for (let i = 0; i < n; i++) {
      if (v.wait > 0) { v.wait--; continue; } const t = v.t / sr, u = t / v.w; v.t++; let s = u < 1 ? (1 - 1.75 * u) * Math.min(1, t * 9000) : -.75 * Math.exp(-(u - 1) * 1.4); if (v.a2 && v.t > v.t2) { const q = (v.t - v.t2) / sr / v.w; s += v.a2 * (q < 1 ? (1 - 1.75 * q) * Math.min(1, q * 8) : -.75 * Math.exp(-(q - 1) * 1.4)); } const nz = r.bi(); if (r.next() < .0016) v.z = v.cr * Math.exp(-t / (v.nd * 5)); v.z *= .992;      // z: rattle of late burning pockets
      s = s * .95 + v.bp.run(nz) * (Math.exp(-t / v.nd) * v.c + v.z * 1.3); v.ph += v.f * (1 + .7 * Math.exp(-t / .012)) / sr; s += K.sin(v.ph) * Math.exp(-t / v.bd) * Math.min(1, t * 900) * v.b; y[i] += s * v.a; } if (v.t > sr * Math.max(.12, v.bd * 7)) v.on = 0; }
    for (let i = 0; i < n; i++) { w = (w + 1) & (B - 1); const d0 = L[(w - (len[0] | 0)) & (B - 1)], d1 = L[(w - (len[1] | 0)) & (B - 1)]; lp += ((d0 + d1) * .5 - lp) * P.exhaust.loss; const x = y[i] - X.tube * lp + 1e-18; L[w] = x; y[i] = hp.run(ls.run(hs.run(x))); y[i] = .92 * Math.tanh(y[i] * 1.15); }      // the pipe of this car colours the pop; the curve holds overlapping pops down
  };
  return o;
}
