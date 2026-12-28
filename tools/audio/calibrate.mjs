// Measures the raw level of every engine layer over revs and load and writes src/audio/EngineCalibration.js, so that the model can hold an even level everywhere.
// Run after every change of an engine, motor, exhaust or intake section in VehicleAudioProfiles.js:  node tools/audio/calibrate.mjs
import { writeFileSync } from 'node:fs'; import { PROFILES } from '../../src/audio/VehicleAudioProfiles.js'; import { dspKit } from '../../src/audio/DspKit.js'; import { createModel } from '../../src/audio/EngineSynth.js';
const K = dspKit(), RATE = 48000, LEVEL = .13, out = {}, buf = () => [0, 1, 2, 3, 4, 5].map(() => [new Float32Array(128), new Float32Array(128)]), round = a => a.map(v => +Math.max(1e-5, v).toPrecision(4));
for (const [id, P] of Object.entries(PROFILES)) {
  const ev = P.kind === 'electric', rel = ev ? [.02, .05, .1, .18, .3, .45, .62, .8, 1] : [P.idleRel * .8, P.idleRel, .18, .27, .38, .5, .62, .75, .88, 1.0].map(v => +v.toFixed(4)), one = rel.map(() => 1), C = { rel, ex: [one, one], post: [one, one], it: [one, one], co: [one, one] };
  const run = (r, load, C2) => {      // loudness (K-weighted RMS) of the layers
    const m = createModel(P, C2, RATE, 5), b = buf(), q = { rpm: r * P.red, load, gear: 3, cut: 0, run: 2, v: 30 }, warm = .5 * RATE / 128 | 0, N = 1.6 * RATE / 128 | 0, w = [0, 1, 2, 3].map(() => [new K.Biquad('hs', 1500, 4, .7, RATE), new K.Biquad('hp', 60, 0, .5, RATE)]), p = [0, 0, 0, 0], x = new Float64Array(128);
    for (let i = 0; i < warm + N; i++) { m.render(b, 128, q); if (i === warm - 1 && !ev) m.ex.pre = 0; [b[0][0], b[1][0], b[1][1], b[2][0]].forEach((o, j) => { x.set(o); for (const f of w[j]) f.block(x, 128); if (i >= warm) for (const v of x) p[j] += v * v; }); }
    const n = N * 128; return { co: Math.sqrt(p[0] / n), pre: ev ? 1 : Math.sqrt(m.ex.pre / n / 4), post: Math.sqrt((p[1] + p[2]) / n / 2), it: Math.sqrt(p[3] / n) }; };
  const A = [1, 0].map(l => rel.map(r => run(r, l, C))); C.co = A.map(l => round(l.map(v => v.co / LEVEL)));
  if (!ev) { C.it = A.map(l => round(l.map(v => v.it / LEVEL))); C.ex = A.map(l => round(l.map(v => v.pre))); C.post = [1, 0].map(l => round(rel.map(r => run(r, l, C).post / LEVEL))); }
  out[id] = C; console.log(id, JSON.stringify(C));
}
writeFileSync(new URL('../../src/audio/EngineCalibration.js', import.meta.url), '// Made by tools/audio/calibrate.mjs. Do not edit.\nexport const CAL = ' + JSON.stringify(out) + ';\n');
