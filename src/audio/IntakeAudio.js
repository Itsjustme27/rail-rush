// Intake layer: suction pulses of every cylinder through the runner and air-box resonances. Loud only with an open throttle.
export function intakeDSP(K, P, C, sr) {
  const X = P.intake, bank = new K.Bank(X.res, sr), hp = new K.Biquad('hp', 60, 0, .707, sr), air = new K.Biquad('bp', X.air || 2200, 0, .7, sr); let g = 1, open = 0; const o = { power: 0 };
  o.set = (rel, load) => { g = 1 / K.table(C.rel, C.it[0], C.it[1], rel, load); open = load * K.sst(.1, .9, rel) * (X.hiss || .1); };
  o.block = (x, noise, y, n) => { bank.block(x, y, .12, n); hp.block(y, n); let p = 0; for (let i = 0; i < n; i++) { p += y[i] * y[i]; y[i] *= g; } o.power += p; air.add(noise, y, open, n); };
  return o;
}
