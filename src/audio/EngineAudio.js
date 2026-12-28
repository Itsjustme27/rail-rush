// The engine the player hears: turns the physics state into engine revs, load and events, and mixes the five layers. Sound comes from EngineSynth or, without AudioWorklet, from EngineSamples.
import { LAYERS, VIEWS, layerLevels } from './VehicleAudioProfiles.js'; import { EngineSynth } from './EngineSynth.js'; import { doppler, distanceGain, Strip } from './SpatialAudio.js';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, num = (x, d = 0) => Number.isFinite(x) ? x : d, ease = (dt, tc) => 1 - Math.exp(-dt / tc);
/** Engine speed and load behind the wheels: starting, flywheel, clutch, rev-matching, wheelspin. No audio in here, so it can be tested in node. */
export class Powertrain {
  constructor(P, warm) { this.P = P; this.ev = P.kind === 'electric'; this.t = warm ? 99 : 0; this.r = warm ? P.idleRel : 0; this.load = 0; this.run = 0; this.cutT = 0; this.blipT = 0; this.joltT = 0; this.gear = 1; this.cut = 0; }
  jolt(k) { this.joltT = .05 + .13 * clamp(k); }
  shift(dir, r) { if (this.t < 1.2) return; if (dir > 0) this.cutT = this.P.shift; else { this.blipT = this.P.blip ? .13 : 0; this.cutT = 0; } void r; }
  step(a, dt) {
    const P = this.P, idle = P.idleRel, thr = clamp(num(a.throttle)), gnd = a.onGround !== false, brk = clamp(num(a.brake)); this.t += dt; let r = clamp(num(a.rpm), 0, 1.06), load;
    if (this.ev) load = thr > .04 ? thr ** .8 * (gnd ? 1 : .35) : -clamp(num(a.speed) / 14) * (.25 + .75 * brk);                                           // off the pedal the motors charge the battery
    else { r = Math.max(r < idle * 1.35 ? idle : 0, r); load = thr ** .75 * (gnd ? 1 : .55); }
    if (gnd) r = Math.min(r + .085 * clamp(num(a.spin)) * thr, Math.max(r, 1));                                                                                                       // spinning wheels let the engine run ahead of the road
    if (this.t < (this.ev ? .55 : 1.9)) { const t = this.t; if (this.ev) { this.run = 1; this.gear = 0; load = 0; } else if (t < .62) { this.run = 1; this.r = P.crank / P.red * clamp(t / .10); this.load = 0; this.cut = 0; return; } else { this.run = 2; const flare = idle + .17 * Math.exp(-(t - .62) / .34) * clamp((t - .62) / .10); r = mix(flare, Math.max(r, flare), clamp((t - 1.0) / .6)); load = Math.max(t < .80 ? .55 : .05, load * clamp((t - .9) / .5)); } } else { this.run = 2; this.gear = num(a.gear, 1); }
    if (this.blipT > 0) { this.blipT -= dt; load = Math.max(load, P.blip); r += .035; } if (this.joltT > 0) { this.joltT -= dt; load *= .15; r -= .035; }
    this.cut = this.cutT > 0 ? 1 : 0; if (this.cutT > 0) this.cutT -= dt;
    this.r = Math.max(this.ev ? 0 : idle * .8, this.r + (r - this.r) * ease(dt, r > this.r ? .022 : gnd && thr > .05 ? .026 : .040)); this.load += (load - this.load) * ease(dt, load > this.load ? .030 : .045);
  }
}
export class EngineAudio {
  /** kit: { ctx, G, LP, par, set, synth }, bank: function that creates the sample version, warm: engine is already running */
  constructor(kit, P, to, o = {}) {      // o.fx: bus of the pops (effects volume), o.pop(e, gain): plays a pop when only the loops are available
    this.kit = kit; this.P = P; this.id = P.id; this.pt = new Powertrain(P, o.warm); this.out = kit.G(0, to); this.strip = new Strip(kit, this.out.n); this.lv = {}; this.mask = {}; this.g = {}; this.a = null; this.pop = o.pop; this.fx = kit.G(0, o.fx || to); this.fl = kit.LP(20000, this.fx.n); this.gain = 0;
    if (kit.synth) { this.synth = new EngineSynth(kit.ctx, P); this.q = {}; for (const k in this.synth.p) this.q[k] = kit.par(this.synth.p[k]); for (const k of LAYERS) { this.g[k] = kit.G(0, k === 'backfire' ? this.fl.n : this.strip.in); this.synth.connect(k, this.g[k].n); } } else if (o.bank) this.bank = o.bank(this.strip.in);
  }
  get backend() { return this.synth ? 'live model (AudioWorklet)' : this.bank ? 'pre-rendered loops' : 'none'; }
  /** e: event of Backfire.step() */
  backfire(e) { if (this.dead || !this.P.backfire || this.gain <= 0) return; if (this.synth) this.synth.hit({ p: e.p, kind: e.kind, pitch: e.pitch * this.pitch, delay: .006 * Math.random() }); else if (this.mask.backfire !== false) this.pop?.(e, this.gain); }
  shift(dir) { this.pt.shift(dir); } jolt(k) { this.pt.jolt(k); }
  update(a, dt, gain = 1, pitch = 1) {
    const { set } = this.kit, pt = this.pt, V = VIEWS[a.view] || VIEWS.chase, c = a.cam; this.a = a; pt.step(a, dt); const far = c && (a.view === 'far' || !a.view), d = far ? num(c.dist, 6) : 6, dop = far ? doppler(num(c.rel), .8, 1.25) : 1, front = far ? num(c.front) : -1, p = pitch * dop;
    const L = layerLevels(this.P, Math.max(pt.r, this.P.idleRel), pt.load, V, this.lv), k = gain * distanceGain(d, 9, .8); this.gain = k; this.pitch = Math.max(.5, pitch); set(this.out, k, .035); set(this.fx, k, .035); set(this.fl, V.lp, .06); this.strip.set(far ? num(c.pan) * .7 : 0, Math.min(V.lp, 3000 + 17000 * distanceGain(d, 14, .9)), .06);
    if (this.synth) {
      const q = this.q, now = this.kit.ctx.currentTime; set(q.rpm, pt.r * this.P.red * p, .012); set(q.load, pt.load, .010); set(q.v, Math.abs(num(a.speed)) * p, .03); if (q.gear.v !== pt.gear) { q.gear.v = pt.gear; q.gear.p.setValueAtTime(pt.gear, now); } if (q.cut.v !== pt.cut) { q.cut.v = pt.cut; q.cut.p.setValueAtTime(pt.cut, now); } if (q.run.v !== pt.run) { q.run.v = pt.run; q.run.p.setValueAtTime(pt.run, now); }
      if (front > 0) { L.exhaust *= 1 - .35 * front; L.intake *= 1 + .5 * front; } for (const n of LAYERS) set(this.g[n], this.mask[n] === false ? 0 : L[n], .03);
    } else if (this.bank) this.bank.set(pt.r, Math.abs(pt.load), pt.run > 1 ? pt.cut ? .3 : 1 : 0, p);
  }
  stop(tc = .06) { if (this.dead) return; this.dead = true; const { ctx, set } = this.kit, t = ctx.currentTime + tc * 8; set(this.out, 0, tc); set(this.fx, 0, tc); if (this.synth) this.synth.stop(t); if (this.bank) this.bank.stop(tc); setTimeout(() => { this.strip.free(); this.out.n.disconnect(); this.fx.n.disconnect(); this.fl.n.disconnect(); }, tc * 8000 + 300); }
}
