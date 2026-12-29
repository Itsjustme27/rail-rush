// Race cameras: chase near/far, bonnet, cockpit, plus the cinematic jump orbit, finish orbit, title fly-by and photo mode.
import * as THREE from 'three'; import * as T from './track.js';
const V = THREE.Vector3, UP = new V(0, 1, 0), clamp = THREE.MathUtils.clamp, lerp = (a, b, f) => a + (b - a) * f, sst = THREE.MathUtils.smoothstep, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)); const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const p = new V(), q = new V(), f = new V(), l = new V(), o = {}, a = {}, m = new THREE.Matrix4(), Q = new THREE.Quaternion();
const hoodCam = m => { const H = m.hoodY; let y = 0; for (let k = 50; k < 64; k++) y = Math.max(y, (H[k] || 0) - (k - 50) * -.004); return [y + .13, 1.0]; };   // just above the bonnet, in front of the windscreen base
export class Rig {
  constructor(cam) { this.cam = cam; this.mode = 0; this.names = ['near', 'far', 'hood', 'cockpit']; this.reset(); this.pos = new V(); this.at = new V(); this.orbit = { yaw: .7, pitch: .16, dist: 5.6, fov: 42, h: .62 }; }
  reset() { this.fresh = true; this.imp = 0; this.kx = 0; this.kv = 0; this.jump = 0; this.fov = 60; this.t = 0; this.dist = 0; this.shT = 0; }
  kick(v) { this.kv -= Math.min(6, v); }
  /** c: interpolated car {x,y,z,yaw,beta,speed,ax,s,d,ground,air,pitch,roll,view} */
  race(c, dt, o_) {
    const cam = this.cam, look = o_.look ? Math.PI : 0, fr = this.fresh; this.fresh = false; const k = Math.min(dt, .05); this.t += k; const v = c.speed, m_ = this.mode;
    this.kv += (-this.kx * 260 - this.kv * 20) * k; this.kx = clamp(this.kx + this.kv * k, -.25, .25);
    const psi = c.yaw + clamp(c.beta, -.7, .7) * -0 + clamp(Math.atan2(c.w, Math.max(6, Math.abs(c.u))), -.8, .8) * .55; this.psi = fr ? psi : this.psi + wrap(psi - this.psi) * (1 - Math.exp(-(c.ground ? 8.5 : 3.5) * k));
    this.cy = fr ? c.y : damp(this.cy, c.y, c.ground ? 16 : 11, k); this.dist = fr ? 0 : damp(this.dist, clamp(c.ax * .035, -.55, .55), 3.2, k);
    if (m_ < 2) {
      const back = (m_ ? 6.9 : 5.35) + this.dist + sst(v, 20, 95) * .55, up = (m_ ? 2.15 : 1.52) + (c.ground ? 0 : .25), h = this.psi + look; p.set(c.x - Math.sin(h) * back, this.cy + up + this.kx * .8, c.z - Math.cos(h) * back);
      T.at(c.s + v * .35, a); const ant = clamp(a.curv * 22, -1, 1) * 1.1 * (look ? 0 : 1); q.set(c.x + Math.sin(h) * 5 + a.lx * ant, this.cy + .92, c.z + Math.cos(h) * 5 + a.lz * ant); this.confine(p, c.s);
      this.fov = fr ? 58 : damp(this.fov, (m_ ? 55 : 58) + 19 * sst(v, 10, 95), 4, k); this.up(cam, p, q, clamp(-c.lat * .0011, -.02, .02), this.fov, .25);
    } else {
      const s = c.view, mw = s.body.matrixWorld; if (m_ === 2) { const y = s.model.hoodCam || (s.model.hoodCam = hoodCam(s.model)); p.set(0, y[0], y[1]); q.set(0, y[0] - .62, 12); } else { const w = s.model.steer.p, e = s.model.steer.e; if (e) p.set(...e); else p.set(w[0], w[1] + (s.model.box[1][1] > 1.25 ? .30 : .335), w[2] - (s.model.box[1][1] > 1.25 ? .50 : .60)); q.set(w[0] * .92, p.y - .55, 12); }
      if (o_.look) q.z = -12; p.applyMatrix4(mw); q.applyMatrix4(mw); this.fov = fr ? 62 : damp(this.fov, (m_ === 2 ? 62 : 64) + 14 * sst(v, 10, 95), 4, k); UP.set(0, 1, 0); f.set(0, 1, 0).transformDirection(mw).lerp(UP, .35); this.upv(cam, p, q, f, this.fov, m_ === 3 ? .06 : .10); }
    const sh = o_.shake * (sst(v, 45, 100) * .0035 + (this.imp = Math.max(0, this.imp - k * 1.6)) * .035); if (sh > 0) { const t = this.t; cam.rotation.x += sh * Math.sin(t * 47) * Math.sin(t * 13.1); cam.rotation.y += sh * .7 * Math.sin(t * 41 + 1) * Math.sin(t * 11.7); }
  }
  /** big jump: swing from behind through the profile to the front quarter and back */
  fly(c, u, dt) { const e = sst(u, 0, .36) * .84 + .16 * u, h = c.yaw, az = Math.PI - e * 2.42 * (this.flySide || 1), R = lerp(5.6, 7.4, Math.sin(Math.PI * Math.min(1, e * 1.1))); p.set(c.x + Math.sin(h + az) * R, c.y + lerp(1.5, .55, sst(u, .05, .4)), c.z + Math.cos(h + az) * R); q.set(c.x + Math.sin(h) * .3, c.y + .72, c.z + Math.cos(h) * .3); this.up(this.cam, p, q, -.03 * Math.sin(Math.PI * e), lerp(this.fov, 46, sst(u, 0, .3)), .25); this.fresh = false; this.cy = c.y; this.psi = h; }
  confine(p, s) { T.project(p.x, p.z, s, o); T.at(o.s, a); const lim = a.hw + .75, d = clamp(o.d, -lim, lim); if (d !== o.d) { p.x += a.lx * (d - o.d); p.z += a.lz * (d - o.d); } const g = T.height(o.s, d); if (g > -1e6) p.y = Math.max(p.y, g + .45); if (T.tunnelAt(s, 1, 8) > 0) p.y = Math.min(p.y, a.y + 4.2); }
  /** free orbit around a car: menu, garage, photo mode, results */
  around(c, dt, g, off = 0, drop = 0) { const b = g || this.orbit, h = c.yaw + b.yaw, cp = Math.cos(b.pitch); p.set(c.x + Math.sin(h) * cp * b.dist, c.y + b.h + Math.sin(b.pitch) * b.dist, c.z + Math.cos(h) * cp * b.dist); q.set(c.x, c.y + b.h, c.z); if (b.free !== true) { T.project(p.x, p.z, c.s, o); const gy = T.height(o.s, o.d); if (gy > -1e6 && Math.abs(o.d) < T.at(o.s, a).hw + 1.2) p.y = Math.max(p.y, gy + .22); }
    if (off || drop) { l.subVectors(q, p).cross(UP).normalize(); q.addScaledVector(l, off * b.dist); q.y -= drop * b.dist; } this.up(this.cam, p, q, b.tilt || 0, b.fov, .08); }
  /** road-side television cameras for the title screen and the finish */
  tv(c, dt) { const cell = Math.floor((c.s + 40) / 150); if (cell !== this.cell || this.fresh) { this.cell = cell; this.cutNow = true; this.fresh = cell % 3 === 1; const s = Math.min(T.LEN - 5, cell * 150 + 48), sd = cell % 2 ? 1 : -1; T.at(s, a); this.tvd = cell % 3; const d = sd * (a.hw + .4); T.point(s, d, o); this.pos.set(o.x, (T.inGap(s) ? T.DECK_Y : o.y) + [1.0, 2.6, .55][this.tvd], o.z); this.tvs = s; }
    if (this.tvd === 1) { const m = this.mode; this.mode = 1; this.race(c, dt, { shake: 0 }); this.mode = m; return; } q.set(c.x, c.y + .6, c.z); const L = this.pos.distanceTo(q); this.up(this.cam, this.pos, q, 0, clamp(2 * Math.atan(3.4 / Math.max(L, 3)) * 57.3, 12, 58), .25); }
  up(cam, p, q, roll, fov, near) { this.upv(cam, p, q, UP.set(0, 1, 0), fov, near); if (roll) cam.rotateZ(roll); }
  upv(cam, p, q, u, fov, near) { cam.up.copy(u); cam.position.copy(p); cam.lookAt(q); cam.fov = fov; cam.near = near; }
}
