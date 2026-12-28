// Engine from pre-rendered loops (tools/audio/engines.py; these are renderings of a physical model, not recordings). Cheap: used for rivals and when the browser has no AudioWorklet.
// All loops of an engine start together on cylinder 1 and are always sped up by the same factor, so they stay in phase while they are cross-faded.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ENG = { v8: { g: 1.02, off: .62, pop: .88, idle: .30, cut: 1 }, f6: { g: 1.00, off: .58, pop: 1.22, idle: .26, cut: 1 }, v12: { g: .98, off: .58, pop: 1.12, idle: .26, cut: 1 },
  ev1: { g: .86, off: .60, idle: 0, inv: [8200, [[0, .0045], [1, .003], [-1, .003]], 700] }, ev2: { g: .96, off: .62, idle: 0, inv: [4700, [[0, .010], [1, .009], [-1, .009]], 1500] } };
function bands(rel, r, w) { const n = rel.length; for (let i = 0; i < n; i++) w[i] = 0; if (r <= rel[0]) w[0] = 1; else if (r >= rel[n - 1]) w[n - 1] = 1; else { let i = 0; while (r > rel[i + 1]) i++; const f = Math.log(r / rel[i]) / Math.log(rel[i + 1] / rel[i]); w[i] = 1 - f; w[i + 1] = f; } return w; }
export class EngineSamples {
  /** kit: { ctx, G, par, set, source }, rel: relative revs of the loops */
  constructor(kit, rel, id, to, lite) {
    const { ctx, G, par, source } = this.kit = kit; this.id = id; this.P = ENG[id]; this.lite = lite; this.ix = rel.map((_, i) => i).filter(i => !lite || i % 2 === (rel.length - 1) % 2); this.rel = this.ix.map(i => rel[i]); this.w = this.rel.map(() => 0); this.out = G(0, to); this.v = []; this.x = this.rel[0]; const t = ctx.currentTime + .03;
    this.ix.forEach((i, k) => { for (const on of lite ? [1] : [1, 0]) { const g = G(0, this.out.n), s = source(`e_${id}_${i}${on ? 'on' : 'off'}`, g.n, this.rel[0] / this.rel[k], t); if (s) this.v.push({ k, on, g, s, r: par(s.playbackRate) }); } });
    if (this.P.inv && !lite) this.osc = this.P.inv[1].map(([k, a]) => { const o = ctx.createOscillator(), g = G(0, this.out.n); o.frequency.value = this.P.inv[0]; o.connect(g.n); o.start(t); return { k, a, o, g, f: par(o.frequency) }; });
  }
  level(r, load) { const P = this.P; return P.g * mix(P.idle || 0, 1, P.idle ? clamp((r - .08) / .92) ** .62 : sst(0, .09, r) * (.45 + .55 * r ** .6)) * mix(P.off, 1, load); }
  set(r, load, gain, pitch = 1, tc = .025) {
    const { ctx, set } = this.kit, R = Math.max(r, this.rel[0] * (this.P.idle ? .86 : .35)), w = bands(this.rel, R, this.w), l = this.lite ? 1 : sst(.02, .75, load); set(this.out, this.level(R, load) * gain, .035);
    for (const q of this.v) set(q.g, w[q.k] * (q.on ? l : 1 - l), .03);
    const x = Math.max(.012, R * pitch); if (Math.abs(x - this.x) > 1e-4 * x) { this.x = x; const now = ctx.currentTime; for (const q of this.v) q.r.p.setTargetAtTime(x / this.rel[q.k], now, tc); }      // all rates move together with one ratio and one time constant: the phase lock survives
    if (this.osc) for (const o of this.osc) { set(o.f, clamp((this.P.inv[0] + o.k * 2 * this.P.inv[2] * R) * mix(1, pitch, .8), 60, 15000), tc); set(o.g, o.a * sst(0, .05, r) * (.25 + .75 * load) * (1 - .5 * R), .05); }
  }
  stop(tc = .06) { this.kit.set(this.out, 0, tc); const t = this.kit.ctx.currentTime + tc * 8; for (const q of this.v) q.s.stop(t); if (this.osc) for (const o of this.osc) o.o.stop(t); const n = this.out.n, l = this.v[0]; if (l) l.s.onended = () => n.disconnect(); }
}
