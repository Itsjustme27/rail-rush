// Renders one car (or all) outside the browser through the same Powertrain, model and layer levels as the game: nine conditions, one stereo f32 file each + speed test.
// node tools/audio/bench.mjs <outdir> [car ...]      then  python3 tools/audio/bench_report.py <outdir>
import { writeFileSync, mkdirSync } from 'node:fs'; import { PROFILES, LAYERS, VIEWS, layerLevels } from '../../src/audio/VehicleAudioProfiles.js'; import { createModel, calibration } from '../../src/audio/EngineSynth.js'; import { testCases } from '../../src/audio/TestCases.js'; import { Powertrain } from '../../src/audio/EngineAudio.js';
const R = 48000, dir = process.argv[2], ids = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(PROFILES); mkdirSync(dir, { recursive: true });
const only = process.env.TESTS?.split(',');
const rows = {}; for (const id of ids) {
  const P = PROFILES[id]; for (const [name, [T, f]] of Object.entries(testCases(P))) { if (only && !only.includes(name)) continue;
    const m = createModel(P, calibration(id), R, 3), pt = new Powertrain(P, name !== 'start'), N = T * R / 128 | 0, b = LAYERS.map(() => [new Float32Array(128), new Float32Array(128)]), out = new Float32Array(N * 256), g = {}, s = {}, pw = {}, lv = {}; let shifted = 0, cpu = 0; for (const k of LAYERS) s[k] = pw[k] = 0; let a = f(0); pt.r = Math.max(a.rpm, name === 'start' ? 0 : P.idleRel); if (name === 'start') pt.r = 0;
    for (let i = 0; i < N; i++) { const t = i * 128 / R; if (i % 6 === 0) { a = f(t); if (t >= (a.shiftAt ?? 99) && !shifted) { shifted = 1; pt.shift(a.dir); } pt.step(a, 768 / R); layerLevels(P, Math.max(pt.r, P.idleRel), pt.load, VIEWS.chase, lv); } const t0 = performance.now(); m.render(b, 128, { rpm: pt.r * P.red, load: pt.load, gear: pt.gear, cut: pt.cut, run: pt.run, v: a.speed }); cpu += performance.now() - t0;
      LAYERS.forEach((k, j) => { const st = k === 'exhaust' || k === 'core' && P.kind === 'electric'; for (let n = 0; n < 128; n++) { s[k] += (lv[k] - s[k]) * .0007; const l = b[j][0][n] * s[k], r = st ? b[j][1][n] * s[k] : l; out[(i * 128 + n) * 2] += l; out[(i * 128 + n) * 2 + 1] += r; pw[k] += l * l + r * r; } }); }
    writeFileSync(`${dir}/${id}__${name}.f32`, out); (rows[id] ||= {})[name] = { cpu: +(cpu / (T * 10)).toFixed(1), layers: Object.fromEntries(LAYERS.map(k => [k, +(10 * Math.log10(pw[k] / N / 256 + 1e-12)).toFixed(1)])) };
  } const q = rows[id]; if (!only) console.log(id.padEnd(17), 'CPU % of real time', Math.max(...Object.values(q).map(v => v.cpu)), ' layers dB at mid', JSON.stringify(q.mid.layers), ' high', JSON.stringify(q.high.layers), ' decel', JSON.stringify(q.decel.layers), ' idle', JSON.stringify(q.idle.layers));
}
writeFileSync(`${dir}/bench.json`, JSON.stringify(rows));
