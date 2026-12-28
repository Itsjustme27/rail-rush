// Skill chain: drift, air, near misses, smashing, speed, overtakes. Points x multiplier are banked after 3 calm seconds and lost in a heavy crash.
import * as T from './track.js';
const HOLD = 3.2;
export class Score {
  constructor(emit) { this.emit = emit; this.total = 0; this.best = 0; this.chain = null; this.drift = 0; this.dT = 0; this.off = 0; this.near = {}; this.speedT = 0; this.speedTier = 0; this.draftT = 0; this.sec = 0; this.clean = true; this.cleanN = 0; this.expr = false; }
  add(id, pts, tier = 0) { pts = Math.round(pts / 5) * 5; if (!this.chain) this.chain = { points: 0, mult: 1, n: 0, left: 1, t: HOLD, items: [] }; const c = this.chain; c.points += pts; c.n++; c.mult = Math.min(6, 1 + Math.floor(c.n / 2) * .5); c.t = HOLD; const it = c.items.find(x => x.id === id); if (it) { it.points += pts; c.items.push(...c.items.splice(c.items.indexOf(it), 1)); } else c.items.push({ id, points: pts }); if (c.items.length > 4) c.items.shift(); this.emit('skill', { id, points: pts, tier }); }
  lose() { this.drift = 0; if (this.chain) { this.chain = null; this.emit('lost'); } }
  bank() { const c = this.chain; if (!c) return; const p = Math.round(c.points * c.mult); this.total += p; this.best = Math.max(this.best, p); this.chain = null; this.emit('banked', { points: p }); }
  event(e, sim) { const c = sim.cars[0];
    if (e.type === 'land' && e.car === 0 && e.air > .32) { const big = e.air > 1.3; this.add(big ? 'bigair' : 'air', e.air * 420, Math.min(3, Math.floor(e.air * 1.6))); if (e.air > .9 && Math.abs(c.yaw - c.h) < .10) this.add('landing', 250, 1); }
    else if (e.type === 'smash' && e.car === 0) this.add('smash', e.kind === 'board' ? 120 : 60, e.kind === 'board' ? 1 : 0);
    else if (e.type === 'wall' && e.car === 0) { this.clean = false; if (e.imp > 7) this.lose(); }
    else if (e.type === 'crash' && e.car === 0 || e.type === 'respawn' || e.type === 'fall' && e.car === 0) { this.clean = false; this.lose(); }
    else if (e.type === 'hit' && (e.car === 0 || e.other === 0)) { const o = e.car || e.other; this.near[o] = -1.5; if (e.imp > 6) { this.clean = false; this.lose(); } } }
  update(dt, sim, frozen) {
    const c = sim.cars[0], v = c.speed, a = Math.abs(c.beta);
    if (!frozen) {
      if (c.ground && v > 13 && a > .17 && a < 1.4) { this.drift += a * 57 * v * dt * .085; this.dT += dt; this.off = 0; if (this.chain) this.chain.t = HOLD; } else if (this.drift && (this.off += dt) > .28) { if (this.dT > .55) this.add(this.drift > 420 ? 'bigdrift' : 'drift', this.drift, this.drift > 900 ? 3 : this.drift > 420 ? 2 : this.drift > 180 ? 1 : 0); this.drift = this.dT = 0; }
      for (let i = 1; i < sim.cars.length; i++) { const o = sim.cars[i], ds = o.s - c.s, k = this.near[i] || 0; if (k < 0) { this.near[i] = Math.min(0, k + dt); continue; } if (Math.abs(ds) < 2.4 && Math.abs(o.d - c.d) < 3.1 && Math.abs(c.speed - o.speed) > 4.5) { this.near[i] = -4; this.add('near', 150 + Math.abs(c.speed - o.speed) * 8, 1); } }
      if (sim.ev.express < Infinity && !this.expr) { const n = T.EXPRESS.s0 - T.EXPRESS.v * (sim.t - sim.ev.express); if (n < c.s) { this.expr = true; this.add('express', 700, 3); } }
      const tr = v > 83 ? 3 : v > 72 ? 2 : v > 61 ? 1 : 0; if (tr > this.speedTier) { this.speedT += dt; if (this.speedT > 1) { this.speedTier = tr; this.speedT = 0; this.add('speed', [0, 100, 200, 400][tr], tr); } } else { this.speedT = 0; if (v < 48) this.speedTier = 0; }
      if (c.draft > .35) { this.draftT += dt; if (this.draftT > 1.4) { this.draftT = -4; this.add('draft', 120, 0); } } else this.draftT = Math.min(0, this.draftT);
      let k = 0; while (k < T.SECTIONS.length - 1 && T.SECTIONS[k + 1].s <= c.s) k++; if (k > this.sec) { if (this.clean && sim.t > 5) { this.cleanN++; this.add('clean', 300, 1); } this.sec = k; this.clean = true; }
    }
    const q = this.chain; if (q) { q.t -= dt; q.left = Math.max(0, q.t / HOLD); if (q.t <= 0) this.bank(); }
  }
}
