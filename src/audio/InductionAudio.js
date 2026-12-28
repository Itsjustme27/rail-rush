// Forced induction. type 'turbo': rotor with inertia, whistle, compressor hiss, blow-off or wastegate flutter. type 'super': rotors geared to the crank, whine with load, bypass hiss.
// None of the five cars has one (all combustion engines here breathe naturally); a profile switches it on with `boost: {...}`.
export function inductionDSP(K, P, sr, seed) {
  const X = P.boost, o = { boost: 0 }; if (!X) { o.set = () => { }; o.block = (y, n) => { for (let i = 0; i < n; i++) y[i] = 0; }; return o; }
  const r = new K.Rng(seed), hiss = new K.Biquad('bp', 3800, 0, .8, sr), valve = new K.Biquad('bp', 1500, 0, .7, sr); let spin = 0, f = 0, a = 0, h = 0, p = 0, q = 0, dump = 0, was = 0, fl = 0, ord = 0;
  o.set = (rel, load, dt, rpm) => {
    if (X.type === 'super') { ord = X.order * rpm / 60; a = X.whine * (.25 + .75 * load) * K.sst(.08, .7, rel); h = .10 * load * rel; o.boost = load * rel; return; }
    const want = load * K.sst(X.from || .22, X.full || .5, rel); spin += (want - spin) * (1 - Math.exp(-dt / (want > spin ? X.lag || .32 : .75))); o.boost = spin * load; f = K.mix(X.low || 1800, X.high || 9000, Math.pow(spin, .8)); a = X.whine * spin * spin * (.35 + .65 * load); h = (X.hiss || .2) * spin * spin * load;
    if (was > .45 && load < .2 && spin > .35) { dump = spin; was = 0; } was = load > was ? load : was * .9; dump *= Math.exp(-dt / (X.flutter ? .16 : .11));
  };
  const tick = () => {
    const n = r.bi(); if (X.type === 'super') { p += ord / sr; if (p > 1e6) p -= 1e6; return (K.sin(p) + .5 * K.sin(p * 2) + .22 * K.sin(p * 3 + .2) + .14 * K.sin(p * 1.5)) * a + hiss.run(n) * h; }
    p += f / sr; if (p > 1e6) p -= 1e6; q += 24 / sr; fl = X.flutter ? .25 + .75 * Math.max(0, K.sin(q)) : 1; return (K.sin(p + .04 * K.sin(p * .031)) + .25 * K.sin(p * 2.01)) * a + hiss.run(n) * h + valve.run(n) * dump * fl * (X.valve || .5);
  };
  o.block = (y, n) => { for (let i = 0; i < n; i++) y[i] = tick(); }; return o;
}
