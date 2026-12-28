// Small DSP toolbox for the engine model. SELF-CONTAINED: the functions in DspKit, ExhaustAudio, IntakeAudio, InductionAudio, TransmissionAudio, CombustionDsp and ElectricDsp
// are turned into text and run inside the AudioWorklet (see EngineSynth.js), so they must not use anything from outside their own body except their arguments.
export function dspKit() {
  const N = 4096, SIN = new Float32Array(N + 1); for (let i = 0; i <= N; i++) SIN[i] = Math.sin(2 * Math.PI * i / N);
  const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  /** sine by table, argument in turns */
  const sin = p => { p -= Math.floor(p); const x = p * N, i = x | 0; return SIN[i] + (SIN[i + 1] - SIN[i]) * (x - i); };
  function Rng(seed) { this.s = (seed | 0) || 1; }
  Rng.prototype.next = function () { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return (s >>> 0) / 4294967296; };
  Rng.prototype.bi = function () { return this.next() * 2 - 1; };
  Rng.prototype.normal = function () { return (this.next() + this.next() + this.next() + this.next() + this.next() + this.next() - 3) * 1.414; };
  function Biquad(kind, f, db, q, sr) { this.x = this.y = 0; this.set(kind, f, db, q, sr); }
  Biquad.prototype.set = function (kind, f, db, q, sr) {
    const A = Math.pow(10, db / 40), w = 2 * Math.PI * Math.min(f, sr * .46) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), s = 2 * Math.sqrt(A) * al; let b0, b1, b2, a0, a1, a2;
    if (kind === 'pk') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = b1; a2 = 1 - al / A; }
    else if (kind === 'ls') { b0 = A * (A + 1 - (A - 1) * c + s); b1 = 2 * A * (A - 1 - (A + 1) * c); b2 = A * (A + 1 - (A - 1) * c - s); a0 = A + 1 + (A - 1) * c + s; a1 = -2 * (A - 1 + (A + 1) * c); a2 = A + 1 + (A - 1) * c - s; }
    else if (kind === 'hs') { b0 = A * (A + 1 + (A - 1) * c + s); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - s); a0 = A + 1 - (A - 1) * c + s; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - s; }
    else { a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; if (kind === 'bp') { b0 = al; b1 = 0; b2 = -al; } else if (kind === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else { b1 = -1 - c; b0 = b2 = -b1 / 2; } }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0;
  };
  Biquad.prototype.run = function (x) { const y = this.b0 * x + this.x; this.x = this.b1 * x - this.a1 * y + this.y; this.y = this.b2 * x - this.a2 * y; return y; };
  Biquad.prototype.block = function (b, n) { const c0 = this.b0, c1 = this.b1, c2 = this.b2, d1 = this.a1, d2 = this.a2; let p = this.x, q = this.y; for (let i = 0; i < n; i++) { const x = b[i], y = c0 * x + p; p = c1 * x - d1 * y + q; q = c2 * x - d2 * y; b[i] = y; } this.x = p; this.y = q; };
  Biquad.prototype.add = function (b, o, g, n) { const c0 = this.b0, c1 = this.b1, c2 = this.b2, d1 = this.a1, d2 = this.a2; let p = this.x, q = this.y; for (let i = 0; i < n; i++) { const x = b[i], y = c0 * x + p; p = c1 * x - d1 * y + q; q = c2 * x - d2 * y; o[i] += y * g; } this.x = p; this.y = q; };
  /** series of filters: [[kind, f, dB, q], ...] */
  function Chain(list, sr) { this.f = list.map(l => new Biquad(l[0], l[1], l[2], l[3], sr)); }
  Chain.prototype.run = function (x) { const f = this.f; for (let i = 0; i < f.length; i++) x = f[i].run(x); return x; };
  Chain.prototype.block = function (b, n) { for (const f of this.f) f.block(b, n); };
  /** parallel resonances: [[f, q, gain], ...] */
  function Bank(list, sr) { this.f = list.map(l => new Biquad('bp', l[0], 0, l[1], sr)); this.g = list.map(l => l[2]); }
  Bank.prototype.run = function (x) { let y = 0; const f = this.f, g = this.g; for (let i = 0; i < f.length; i++) y += f[i].run(x) * g[i]; return y; };
  /** o = dry * b + resonances of b */
  Bank.prototype.block = function (b, o, dry, n) { for (let i = 0; i < n; i++) o[i] = b[i] * dry; for (let i = 0; i < this.f.length; i++) this.f[i].add(b, o, this.g[i], n); };
  /** two samples in, one out: half-band filter that keeps the folding of the saturation out of the audible range */
  function Half() { this.b = new Float32Array(64); this.i = 0; const M = 15, h = []; let s = .5; for (let k = 1; k <= M; k += 2) { const v = Math.sin(Math.PI * k / 2) / (Math.PI * k) * (.54 + .46 * Math.cos(Math.PI * k / (M + 1))); h.push(v); s += 2 * v; } this.h = h.map(v => v / s); this.c = .5 / s; }
  Half.prototype.push = function (x) { this.b[this.i = (this.i + 1) & 63] = x; };
  Half.prototype.out = function () { const b = this.b, i = this.i + 64 - 15, h = this.h; let y = this.c * b[i & 63]; for (let k = 0; k < h.length; k++) { const d = 2 * k + 1; y += h[k] * (b[(i - d) & 63] + b[(i + d) & 63]); } return y; };
  /** 2n samples in, n samples out */
  Half.prototype.block = function (b, o, n) { const B = this.b, h = this.h, c = this.c, H = h.length; let i = this.i; for (let k = 0; k < n; k++) { B[(i + 1) & 63] = b[2 * k]; i = (i + 2) & 63; B[i] = b[2 * k + 1]; const j = i + 49; let y = c * B[j & 63]; for (let m = 0; m < H; m++) { const d = 2 * m + 1; y += h[m] * (B[(j - d) & 63] + B[(j + d) & 63]); } o[k] = y; } this.i = i; };
  /** table over relative revs x load (index 0 = load, 1 = no load) */
  function table(rel, on, off, r, load) { let i = 0; while (i < rel.length - 2 && r > rel[i + 1]) i++; const t = clamp((r - rel[i]) / (rel[i + 1] - rel[i]), 0, 1), a = Math.log(on[i]) * (1 - t) + Math.log(on[i + 1]) * t, b = Math.log(off[i]) * (1 - t) + Math.log(off[i + 1]) * t; return Math.exp(b + (a - b) * load); }
  return { clamp, mix, sst, sin, Rng, Biquad, Chain, Bank, Half, table };
}
