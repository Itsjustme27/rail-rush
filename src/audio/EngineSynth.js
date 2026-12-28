// Runs the engine model of one car in an AudioWorklet. One node per engine for its whole life: afterwards only parameters move.
import { dspKit } from './DspKit.js'; import { exhaustDSP } from './ExhaustAudio.js'; import { intakeDSP } from './IntakeAudio.js'; import { inductionDSP } from './InductionAudio.js'; import { transmissionDSP } from './TransmissionAudio.js'; import { backfireDSP } from './BackfireAudio.js'; import { combustionDSP } from './CombustionDsp.js'; import { electricDSP } from './ElectricDsp.js';
import { CAL } from './EngineCalibration.js'; import { LAYERS } from './VehicleAudioProfiles.js';
export const parts = { exhaust: exhaustDSP, intake: intakeDSP, induction: inductionDSP, transmission: transmissionDSP, backfire: backfireDSP };
const one = { rel: [.1, 1], on: [1, 1], off: [1, 1] };
export const calibration = id => CAL[id] || { rel: one.rel, ex: [one.on, one.off], post: [one.on, one.off], it: [one.on, one.off], co: [one.on, one.off] };
/** the same model without a browser, for the tools in tools/audio */
export const createModel = (P, C, rate, seed = 1) => (P.kind === 'electric' ? electricDSP : combustionDSP)(dspKit(), parts, P, C, rate, seed);
export const PARAMS = ['rpm', 'load', 'gear', 'cut', 'run', 'v'];
function worklet(K, parts, models, names) {
  registerProcessor('rr-engine', class extends AudioWorkletProcessor {
    static get parameterDescriptors() { return names.map(name => ({ name, defaultValue: 0, minValue: -1, maxValue: 60000, automationRate: 'k-rate' })); }
    constructor(o) { super(); const q = o.processorOptions; this.ev = q.P.kind === 'electric'; this.q = {}; this.m = models[q.P.kind](K, parts, q.P, q.C, sampleRate, q.seed); this.port.onmessage = e => this.m.hit?.(e.data); }
    process(_, out, p) { const q = this.q; for (let i = 0; i < names.length; i++) q[names[i]] = p[names[i]][0]; if (q.run < 0) return false; this.m.render(out, out[0][0].length, q); if (!this.ev) out[0][1].set(out[0][0]); return true; }
  });
}
const code = () => `(${worklet})((${dspKit})(),{exhaust:${exhaustDSP},intake:${intakeDSP},induction:${inductionDSP},transmission:${transmissionDSP},backfire:${backfireDSP}},{combustion:${combustionDSP},electric:${electricDSP}},${JSON.stringify(PARAMS)})`;
const loaded = new WeakMap();
/** resolves to true when the model can be used in this context. No worklet (old browser, blocked) = false, the sample bank plays instead. */
export function prepareSynth(ctx) {
  if (loaded.has(ctx)) return loaded.get(ctx); const p = (async () => {
    if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return false; const src = code();      // data: first: a page opened from a file may not load blob: modules here
    for (const kind of ['data', 'blob']) { const u = kind === 'data' ? 'data:text/javascript;charset=utf-8,' + encodeURIComponent(src) : URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); try { await ctx.audioWorklet.addModule(u); return true; } catch (e) { if (kind === 'blob') console.warn('audio worklet', e); } finally { if (kind === 'blob') URL.revokeObjectURL(u); } } return false;
  })(); loaded.set(ctx, p); return p;
}
let seed = 1;
export class EngineSynth {
  constructor(ctx, P) {
    this.ctx = ctx; this.n = new AudioWorkletNode(ctx, 'rr-engine', { numberOfInputs: 0, numberOfOutputs: LAYERS.length, outputChannelCount: [2, 2, 1, 1, 1, 1], processorOptions: { P: JSON.parse(JSON.stringify(P)), C: calibration(P.id), seed: seed++ } }); this.n.onprocessorerror = () => { this.failed = true; console.warn('engine model stopped'); };
    this.p = {}; for (const k of PARAMS) this.p[k] = this.n.parameters.get(k);
  }
  /** one exhaust pop */
  hit(e) { this.n.port.postMessage(e); }
  connect(layer, to) { this.n.connect(to, LAYERS.indexOf(layer)); }
  /** ends the processor at time t, so that the browser can free it */
  stop(t) { const r = this.p.run; r.cancelScheduledValues(t); r.setValueAtTime(-1, t); setTimeout(() => { try { this.n.disconnect(); } catch (e) { /* context closed */ } }, Math.max(0, t - this.ctx.currentTime) * 1000 + 200); }
}
