// Driving simulation, no graphics: runs in node for tests. Fixed step 1/120 s. The player's car is a 2-axle slip-angle model with weight transfer, friction circle, gears and real flight;
// rivals follow the route with the same grip limits. The complete state is small and can be saved/restored (rewind).
import * as T from './track.js';
import { byId } from './cars_data.js'; import { PACE } from './maps/pace.js';
export const DT = 1 / 120, G = 9.81; const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, f) => a + (b - a) * f, sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const AF = 1.30, AR = 1.34, L = AF + AR, HALF_W = 1.0, HALF_L = 2.34, CG = .46, K2 = 1.75, PEAK = .165;
// ---- racing line and speed limits, shared by rivals and the autopilot ----
export let LINE, KAP; let route = null;
/** line and bends of the route in use, computed once per route */
export function prepare() {
  const R = T.ROUTE; if (route === R) return; route = R; if (R.line) { LINE = R.line; KAP = R.kap; return; } const N = T.N; LINE = R.line = new Float32Array(N); KAP = R.kap = new Float32Array(N);
  const raw = new Float32Array(N), rail = R.id === 'rail'; for (let i = 0; i < N; i++) { const s = i, hw = T.HW[i]; raw[i] = clamp(T.C[i] * 330, -1, 1) * (hw - 2.6);
    if (!rail) { let w = 0, v = 0; for (const b of T.SOLIDS) { const k = Math.exp(-(((s - b.s) / (22 + b.hz)) ** 2)); if (k < .02) continue; const a = b.d + b.hx + 1.7, c = b.d - b.hx - 1.7, up = hw - 1 - a, dn = c + hw - 1; w += k; v += k * (up > dn ? a : c); } if (w > .02) { const k = Math.min(1, w * 1.6); raw[i] += (v / w - raw[i]) * k; } continue; }
    if (s > 1500 && s < 2000) { let w = 0, v = 0; for (const b of T.SOLIDS) { const k = Math.exp(-(((s - b.s) / 26) ** 2)); w += k; v += k * (b.d > 0 ? -2.3 : 2.3); } raw[i] = v / Math.max(w, .25); if (s > 1862) raw[i] *= 1 - sst(1862, 1890, s); } if (s >= 1990 && s < 2760) raw[i] = s < 2300 ? 0 : -1.2 * sst(2300, 2420, s) * (1 - sst(2560, 2660, s)); }
  const Q = 26; for (let i = 0; i < N; i++) { let a = 0, w = 0; for (let k = -Q; k <= Q; k += 2) { const j = clamp(i + k, 0, N - 1), q = 1 + Math.cos(Math.PI * k / (Q + 1)); a += raw[j] * q; w += q; } LINE[i] = a / w; }
  for (let i = 0; i < N; i++) { const a = Math.max(0, i - 9), b = Math.min(N - 1, i + 9), d2 = (LINE[b] - 2 * LINE[i] + LINE[a]) / 81; KAP[i] = Math.abs(T.C[i] / (1 - LINE[i] * T.C[i]) + d2); }
}
/** grip of the road itself; only the surfaces of the newer maps count, so that the first map drives as it always did */
const mu0 = k => k > 4 ? T.GRIP[k] : 1;
export const lineAt = (A, s) => { const u = clamp(s, 0, T.N - 1.001), i = u | 0; return A[i] + (A[i + 1] - A[i]) * (u - i); };
export function profile(car, k = 1, wet = 1) {
  prepare(); const P = car.phys, v = new Float32Array(T.N), mu1 = Math.min(P.grip, P.gripR) * wet * .93 * k; for (let i = 0; i < T.N; i++) { const mu = mu1 * mu0(T.kindAt(i, LINE[i])), c = Math.max(KAP[i], 1e-5), den = c - mu * P.down; v[i] = Math.min(car.top * 1.02, den > 0 ? Math.sqrt(mu * G / den) : 999); }
  for (let i = T.N - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * P.brake * .72 * wet * k)); return v;
}
const mf = a => Math.sin(1.42 * Math.atan(a * 12.2)) ;                   // lateral force curve, peak 1 near .165 rad, .8 when sliding far
const newCar = (id, ai) => ({ id, ai, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, r: 0, s: 0, d: 0, u: 0, w: 0, h: 0, pitch: 0, roll: 0, pr: 0, rr: 0, heave: 0, hv: 0, susp: [0, 0, 0, 0], spin: [0, 0, 0, 0], sv: [0, 0, 0, 0], steer: 0, thr: 0, brk: 0, hb: 0, gear: 1, rpm: 0, shiftT: 0, ground: 1, air: 0, g0: 0, landT: -9, landV: 0, slipF: 0, slipR: 0, beta: 0, scrape: 0, side: 0, speed: 0, finish: 0, lat: 0, gp: 0, gr: 0, wrong: 0, stuck: 0, ghostT: 0, ax: 0, tgt: 0, draft: 0 });
const NUM = Object.keys(newCar()).filter(k => !['id', 'ai', 'susp', 'spin', 'sv'].includes(k)), ARR = ['susp', 'spin', 'sv'];
export const STATE = NUM.length + 12;
export class Sim {
  /** o: {player: carId, rivals: [ids], preset, assist 0..2, manual, difficulty 0..3, wet grip factor} */
  constructor(o) {
    prepare(); this.o = { assist: 1, manual: false, difficulty: 1, ...o }; this.t = 0; this.started = false; this.events = []; this.hits = {}; this.ev = { boom: Infinity, express: Infinity };
    this.wet = T.ROUTE.grip[o.preset] ?? (o.preset === 'storm' ? .87 : .95); this.cars = [newCar(o.player, false), ...(o.rivals || []).map(id => newCar(id, true))]; this.spec = this.cars.map(c => byId(c.id));
    const pace = PACE[T.ROUTE.id] || PACE.rail, want = pace[this.cars[0].id] * [1.17, 1.085, 1.025, .985][this.o.difficulty]; this.skill = this.cars.map((c, i) => i ? clamp((pace[c.id] / (want * (1 + [0, -.006, .004, .012, .020][i]))) ** 1.9, .5, 1.12) : 1);   // rivals are matched to the player's car
    this.prof = this.spec.map((c, i) => profile(c, i ? this.skill[i] : .97, this.wet));
    this.tun = this.spec.map(c => { const n = c.gears, P = c.power * 1000 * .88, top = c.top, g1 = n === 1 ? top * 1.05 : n === 2 ? top * .56 : 19.5, gt = Array.from({ length: n }, (_, i) => n === 1 ? g1 : g1 * (top * 1.05 / g1) ** (i / (n - 1))); return { P, gt, cd: (P / (c.mass * top) - .2) / top ** 2, drv: c.drive === 'AWD' ? 1 : .66 }; });
    // grid: player starts last in a race, alone in time attack
    const n = this.cars.length; this.cars.forEach((c, i) => { const slot = n === 1 ? 0 : i === 0 ? n - 1 : i - 1; this.place(c, T.START - 9 - slot * 8, n === 1 ? 0 : slot % 2 ? 2.6 : -2.6, 0); c.tgt = c.d; });
  }
  place(c, s, d, v) { const p = T.point(s, d), a = T.at(s); Object.assign(c, { s, d, x: p.x, y: p.y, z: p.z, g0: p.y, yaw: a.h, vx: a.tx * v, vz: a.tz * v, vy: 0, r: 0, u: v, w: 0, speed: v, ground: 1, air: 0, pitch: 0, roll: 0, pr: 0, rr: 0, heave: 0, hv: 0, gp: 0, gr: 0, stuck: 0, lat: 0, scrape: 0, beta: 0, gear: 1 }); if (v > 5) { const g = this.tun[this.cars.indexOf(c)]?.gt || []; while (c.gear < g.length && v > g[c.gear - 1] * .9) c.gear++; } }
  emit(type, o) { this.events.push({ type, t: this.t, ...o }); }
  // ---- save / restore for rewind ----
  save(out) { let k = 0; out[k++] = this.t; for (const c of this.cars) { for (const n of NUM) out[k++] = c[n]; for (const n of ARR) for (let i = 0; i < 4; i++) out[k++] = c[n][i]; } return out; }
  get size() { return 1 + this.cars.length * STATE; }
  load(a, b, f = 0) { let k = 0; const g = () => { const x = a[k], y = b ? b[k] : x; k++; return x + (y - x) * f; }; this.t = g(); for (const c of this.cars) { for (const n of NUM) c[n] = g(); for (const n of ARR) for (let i = 0; i < 4; i++) c[n][i] = g(); c.gear = Math.round(c.gear); c.ground = Math.round(c.ground); c.finish = c.finish > 0 && c.finish <= this.t ? c.finish : 0; }
    for (const id in this.hits) if (this.hits[id].t > this.t) delete this.hits[id]; for (const e in this.ev) if (this.ev[e] > this.t) this.ev[e] = Infinity; }
  /** put the player back on the road */
  reset() { const c = this.cars[0]; let s = c.s, v = 14; const rail = T.ROUTE.id === 'rail'; if (rail && s > 1955 && s < 2052) { s = 1893; v = 52; } else if (rail && s > 2675 && s < 2730) { s = 2640; v = 40; } else { s = Math.max(4, s - 4); for (const b of T.SOLIDS) if (Math.abs(s - b.s) < b.hz + 5 && Math.abs(lineAt(LINE, s) - b.d) < b.hx + 1.6) s = b.s - b.hz - 9; } this.place(c, s, T.TRAFFIC.length ? this.free(s, clamp(lineAt(LINE, s), -3, 3), 60) : clamp(lineAt(LINE, s), -3, 3), v); c.ghostT = this.t + 2; this.emit('respawn', { car: 0 }); }
  step(input) {
    const dt = DT; this.t += this.started ? dt : 0; const a = this.cars;
    if (this.started) this.player(a[0], this.spec[0], this.tun[0], input, dt); else this.idle(a[0], this.tun[0], input, dt);
    for (let i = 1; i < a.length; i++) this.rival(a[i], i, dt); this.contacts(); this.contacts(true); for (const c of a) this.inside(c); const p = a[0];
    if (this.ev.boom === Infinity && p.s > T.BOOM_S && p.s < T.BOOM_S + 172) { this.ev.boom = this.t; this.emit('boom', {}); }
    if (this.ev.express === Infinity && p.s > T.EXPRESS.trig && p.s < T.EXPRESS.trig + 350) { this.ev.express = this.t; this.emit('express', {}); }
    for (let i = 0; i < a.length; i++) if (!a[i].finish && a[i].s >= T.FINISH) { a[i].finish = this.t; this.emit('finish', { car: i }); }
  }
  idle(c, q, inp, dt) { const t = inp.throttle || 0; c.thr = t; c.rpm += ((t > .05 ? .35 + .55 * t + .04 * Math.sin(this.idleT = (this.idleT || 0) + dt * 40) : .10) - c.rpm) * Math.min(1, dt * 7); this.springs(c, 0, 0, dt, t * .4); }
  surface(c) { return T.GRIP[T.PATCHES.length ? T.kindAt(c.s, c.d) : T.at(c.s, _a).kind]; }
  /** lateral place near `want` that is free of obstacles and slower traffic over the next stretch; u = own speed, d0 = own place. this.hold = speed to brake to while the way is not free yet (0 = none) */
  free(s, want, u, d0 = want, look = 2.2) {
    this.hold = 0; const room = lineAt(T.HW, s) - .1, B = _b; let n = 0; const add = (d, hx, ds, v) => { const e = B[n++] ||= [0, 0, 0, 0]; e[0] = d - hx - 1.6; e[1] = d + hx + 1.6; e[2] = ds; e[3] = v; };
    for (const b of T.SOLIDS) { const ds = b.s - s; if (ds > -b.hz - 4 && ds < 18 + u * look) add(b.d, b.hx, ds - b.hz - 2.4, 0); }
    for (const q of T.TRAFFIC) { const ds = T.trafficS(q, this.t) - s; if (ds > -q.hz - 4 && ds < 16 + q.hz + Math.max(4, u - q.v) * (look + .4)) add(q.d, q.hx, ds - q.hz - 2.4, q.v); }
    this.busy = n; if (!n) return want; let best = 1e9, out = clamp(d0, -room, room);
    const test = d => { if (Math.abs(d) > room) return; let c = Math.abs(d - want) * .6 + Math.abs(d - d0); for (let i = 0; i < n; i++) { const b = B[i]; if (d > b[0] + .01 && d < b[1] - .01) return; if ((d0 < b[1]) !== (d < b[1]) || (d0 > b[0]) !== (d > b[0])) { const tt = b[2] / Math.max(1, u - b[3]), far = d > d0 ? b[1] - d0 : d0 - b[0]; if (tt < far / 4.6 + .25) c += 30; } } if (c < best) { best = c; out = d; } };
    test(clamp(want, -room, room)); test(out); for (let i = 0; i < n; i++) { test(B[i][0]); test(B[i][1]); }
    for (let i = 0; i < n; i++) { const b = B[i]; if (d0 <= b[0] + .65 || d0 >= b[1] - .65) continue; const tt = b[2] / Math.max(1, u - b[3]), side = best > 1e8 ? 99 : out > d0 ? b[1] - d0 : d0 - b[0]; if (tt < side / 4 + .45 && u > b[3]) { const h = Math.max(4, b[3] + Math.sqrt(12 * Math.max(0, b[2] - 2))); this.hold = this.hold ? Math.min(this.hold, h) : h; } } return out;
  }
  player(c, C, Q, inp, dt) {
    const P = C.phys, as = this.o.assist, auto = c.finish > 0; if (auto) inp = this.autopilot(0, .55);
    const thr = inp.throttle || 0, brkIn = inp.brake || 0; let st = clamp(inp.steer || 0, -1, 1); c.hb = inp.handbrake ? 1 : 0;
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw); let u = c.vx * sy + c.vz * cy, w = c.vx * cy - c.vz * sy; const au = Math.abs(u);
    // gears
    const gt = Q.gt, n = gt.length; if (c.shiftT > 0) c.shiftT -= dt; const rev = c.gear === 0;
    if (u < 1.2 && brkIn > .3 && thr < .1) c.gear = 0; else if (rev && (thr > .1 || u > 1.5)) c.gear = 1;
    if (c.gear > 0) { const rp = au / gt[c.gear - 1]; if (this.o.manual && !auto) { if (inp.up && c.gear < n) { c.gear++; c.shiftT = .09; this.emit('shift', { car: 0, dir: 1 }); } if (inp.down && c.gear > 1 && au / gt[c.gear - 2] < 1.08) { c.gear--; c.shiftT = .06; this.emit('shift', { car: 0, dir: -1 }); } }
      else if (c.shiftT <= 0) { if (rp > .975 && c.gear < n) { c.gear++; c.shiftT = .10; this.emit('shift', { car: 0, dir: 1 }); } else if (c.gear > 1 && au < gt[c.gear - 2] * (brkIn > .2 ? .88 : .70)) { c.gear--; c.shiftT = .08; this.emit('shift', { car: 0, dir: -1 }); } } }
    const rp = c.gear > 0 ? au / gt[c.gear - 1] : au / 12, rpT = C.idle ? Math.max(c.ground ? rp : Math.min(1, rp * .8 + thr * .35), .12 + thr * .10 * (au < 4 ? 4 : 0)) : rp; c.rpm += (clamp(rpT, 0, 1.03) - c.rpm) * Math.min(1, dt * (c.shiftT > 0 ? 22 : 30));
    // steering help: a part of the bend and of the heading error is steered automatically, plus a push away from the wall
    if (as && !auto && !c.hb && c.ground && u > 9 && !inp.raw) { T.at(c.s + u * .22, _a); const vh = Math.atan2(c.vx, c.vz) - c.h, eh = Math.atan2(Math.sin(vh), Math.cos(vh)), cap = P.grip * this.wet * (G + P.down * u * u), g = [0, .42, .78][as] * (1 - Math.min(.75, Math.abs(st)) ) * sst(9, 22, u), wall = lineAt(T.HW, c.s) + .2 - Math.abs(c.d + c.w * .0 + Math.sin(eh) * u * .38), sg = Math.sign(c.d + Math.sin(eh) * u * .38);
      if (Math.abs(eh) < .8) { st += g * clamp(_a.curv * u * u / cap * .95 - eh * 2.6, -.9, .9); if (wall < 1.1) st -= sg * clamp((1.1 - wall) * .55, 0, 1) * [0, .45, .85][as]; st = clamp(st, -1, 1); } }
    // steering: input is measured in front slip angle around the direction the front axle really travels, so the car self-countersteers in a slide
    const dirF = au > 2 ? Math.atan2(w + c.r * AF, au) * Math.sign(u || 1) : 0, low = 1 - sst(4, 24, au), kc = au > 2 ? [.80, .90, 1][as] : 0, lim = lerp(PEAK * (as === 2 ? 1.02 : 1.16), P.steer * .92, low), tgt = clamp(kc * dirF * (1 - low * .6) + st * lim, -P.steer, P.steer); c.steer += clamp(tgt - c.steer, -dt * 5.2, dt * 5.2);
    const gnd = c.ground, sf = this.wet * this.surface(c), sin = Math.sin, cos = Math.cos; let ax = 0, ay = 0, rdot = 0, slipR = 0, slipF = 0;
    if (gnd) {
      const load = G + P.down * u * u, tr = clamp(c.ax * CG / L, -load * .3, load * .3), Nf = load * AR / L - tr, Nr = load * AF / L + tr, muF = P.grip * sf, muR = P.gripR * sf;
      // drive and brakes, in m/s^2 per car mass
      let drive = 0; if (c.gear > 0 && !c.finish || auto) { const pc = C.idle ? .74 + .34 * sst(.18, .72, rp) - .16 * sst(.93, 1.02, rp) : 1; drive = thr * Math.min(Q.P * pc / (C.mass * Math.max(au, 7)), 21) * (c.shiftT > 0 && C.idle ? .12 : 1) * (rp > 1.02 && c.gear === n ? 0 : 1); } else if (c.gear === 0) drive = -brkIn * 5.5 * (au < 12 ? 1 : 0);
      const brake = c.gear > 0 ? brkIn * P.brake * sf * (as ? 1 : 1.06) : thr * 8; const awd = Q.drv === 1; let fxr = awd ? drive * .62 : drive, fxf = awd ? drive * .38 : 0; const capR = muR * Nr, capF = muF * Nf, capX = capR * 1.26;
      const over = Math.max(0, Math.abs(fxr) / capX - 1); const den0 = Math.max(au, 3), aR0 = Math.abs(Math.atan2(w - c.r * AR, den0)) / PEAK, sliding = Math.abs(c.beta) > .22 && as < 2, tcs = as === 0 ? .985 * (1 - .22 * Math.min(1, aR0)) : sliding ? .92 : (as === 2 ? .96 * Math.sqrt(Math.max(.04, 1 - Math.min(1, aR0 * 1.1) ** 2)) : .97 * (1 - .62 * Math.min(1, aR0))); const spinR = Math.max(0, Math.abs(fxr) - capX * .92) / capX; fxr = clamp(fxr, -capX * tcs, capX * tcs); fxf = clamp(fxf, -capF * .9, capF * .9);
      const su = Math.sign(u) * Math.min(1, au * 3), bf = Math.min(brake * .60, capF * .96), br = Math.min(brake * .40, capR * (as ? .80 : .93)), hb = c.hb ? capR * .62 : 0; fxf -= bf * su; fxr = clamp(fxr - (br + hb) * su, -capX * .985, capX * .985);
      const den = Math.max(au, 3), alF = Math.atan2(w + c.r * AF, den) - c.steer * Math.sign(u || 1), alR = Math.atan2(w - c.r * AR, den), slide = c.hb ? .52 : 1;
      const latF = Math.sqrt(Math.max(.05, 1 - (fxf / capF) ** 2)), latR = Math.sqrt(Math.max(.10, 1 - (fxr / capX) ** 2 * (as === 2 ? .55 : .82))) * slide, fyf = -capF * latF * mf(alF), fyr = -capR * latR * mf(alR) * (Math.abs(alR) > PEAK ? 1 - .10 * sst(PEAK, .6, Math.abs(alR)) * P.drift : 1);
      const drag = Q.cd * u * au * (1 - .30 * c.draft) + .2 * su; ax = fxf * cos(c.steer) - fyf * sin(c.steer) + fxr - drag; ay = fyf * cos(c.steer) + fxf * sin(c.steer) + fyr; rdot = (AF * (fyf * cos(c.steer) + fxf * sin(c.steer)) - AR * fyr) / K2 - c.r * (.9 + (as === 2 ? 1.5 : as ? .7 : 0)) ;
      const beta = Math.atan2(w, den); if (as && au > 6 && !c.hb) rdot += beta * (as === 2 ? 12 : 6.5) * sst(-.55, .05, st * Math.sign(beta));      // helps the nose back into line unless the driver holds the slide
      if (as && au > 8 && !c.hb && Math.abs(beta) > .62) rdot += beta * (as === 2 ? 9 : 5) * (Math.abs(beta) - .62) * 3;      // catches a spin
      ay -= G * c.gr; ax -= G * c.gp;
      // rolling at walking pace: kinematic, no tyre model
      const kin = 1 - sst(2, 6, au); if (kin > 0) { rdot = lerp(rdot, (u * Math.tan(c.steer) / L - c.r) / dt * .25, kin); ay = lerp(ay, -w / dt * .2, kin); if (au < .4 && thr < .05 && c.gear > 0) { ax = -u / dt * .1; } }
      slipR = clamp(Math.max(Math.abs(alR) / PEAK - .82, spinR * 1.6 + over * .25 * thr, c.hb && au > 4 ? .85 : 0), 0, 1.6); slipF = clamp(Math.max(Math.abs(alF) / PEAK - 1.12, brake > .1 && bf >= capF * .95 ? .5 : 0), 0, 1.4);
      c.w = w; c.beta = au > 4 ? beta : 0;
      const nu = u + (ax + w * c.r) * dt, nw = w + (ay - u * c.r) * dt; c.r += rdot * dt; c.yaw += c.r * dt; const s2 = Math.sin(c.yaw), c2 = Math.cos(c.yaw); c.vx = nu * s2 + nw * c2; c.vz = nu * c2 - nw * s2; u = nu; w = nw;
    } else { c.r += (clamp(st, -1, 1) * .25 - c.r * .5) * dt; c.yaw += c.r * dt; const k = 1 - .00012 * au * dt * 60 * .15; c.vx *= k; c.vz *= k; }
    c.ax += (ax - c.ax) * Math.min(1, dt * 12); c.lat = ay; c.u = u; c.slipR += (slipR - c.slipR) * Math.min(1, dt * 14); c.slipF += (slipF - c.slipF) * Math.min(1, dt * 14); c.thr = thr; c.brk = c.gear > 0 ? brkIn : 0;
    let dr = 0; for (let j = 1; j < this.cars.length; j++) { const o = this.cars[j], ds = o.s - c.s; if (ds > 4 && ds < 26 && au > 35) dr = Math.max(dr, (1 - Math.abs(o.d - c.d) / 1.6) * (1 - (ds - 4) / 30)); } c.draft += (Math.max(0, dr) - c.draft) * Math.min(1, dt * 3);
    c.x += c.vx * dt; c.z += c.vz * dt; T.project(c.x, c.z, c.s, _p); this.route(c, _p.s, _p.d); this.vertical(c, dt); this.walls(c, dt); this.objects(c, 0);
    const spd = Math.hypot(c.vx, c.vz); c.speed = spd; for (let i = 0; i < 4; i++) { const f = i < 2, r = f ? .34 : .355, spin = !f && gnd ? c.slipR * thr * 7 : 0, tv = c.hb && !f ? 0 : (u + spin) / r; c.sv[i] += (tv - c.sv[i]) * Math.min(1, dt * (gnd ? 24 : 1.2)); c.spin[i] = (c.spin[i] + c.sv[i] * dt) % (Math.PI * 200); }
    this.springs(c, gnd ? c.ax : 0, gnd ? ay : 0, dt, 0);
    // wrong way / stuck
    const hd = Math.cos(c.yaw - c.h); c.wrong = hd < -.3 && spd > 3 ? c.wrong + dt : 0; c.stuck = spd < 1.5 && thr > .5 ? c.stuck + dt : 0; if (c.stuck > 2.2) this.reset(); if (c.y < T.at(c.s, _a).y - 14 || !Number.isFinite(c.y)) { this.emit('fall', { car: 0 }); this.reset(); }
  }
  route(c, s, d) { c.s = s; c.d = d; T.at(s, _a); c.h = _a.h; }
  /** height, take-off, flight and landing */
  vertical(c, dt) {
    const cs = Math.cos(c.yaw - c.h); let hF = T.height(c.s + AF * cs, c.d), hR = T.height(c.s - AR * cs, c.d); if (hR - hF > 1) hF = -Infinity; else if (hF - hR > 1) hR = -Infinity;   // over an edge
    const ok = hF > -1e6 && hR > -1e6, g0 = ok ? (hF + hR) / 2 : hF > -1e6 ? hF : hR > -1e6 ? hR : -Infinity, gy = g0 + (ok ? Math.abs((hF - hR) / L - c.gp) * AF : 0) + Math.abs(-_a.bank * cs - c.gr) * .8;
    if (c.ground) {
      const by = c.y + c.vy * dt - .5 * G * dt * dt; if (!(gy > -1e6) || by > gy + .05 || !(hF > -1e6) && by > hR + .02) { c.ground = 0; c.air = 0; c.vy -= G * dt; c.y = by; c.pr = clamp((hF > -1e6 && hR > -1e6 ? 0 : -.02) - c.vy * .004, -.2, .2); this.emit('takeoff', { car: this.cars.indexOf(c), v: c.speed }); }
      else { const p = ok ? (hF - hR) / L : c.gp, ro = -_a.bank * cs, k = Math.min(1, dt * 30); c.gp += (p - c.gp) * k; c.gr += (ro - c.gr) * k; const y1 = g0 + Math.abs(p - c.gp) * AF + Math.abs(ro - c.gr) * .8; c.vy = clamp((g0 - c.g0) / dt, -30, 30); c.y = y1; c.g0 = g0; }
    } else {
      c.g0 = g0 > -1e6 ? g0 : 0; c.air += dt; c.vy -= G * 1.12 * dt; c.y += c.vy * dt; const ang = Math.atan2(c.vy, Math.max(8, c.speed)); c.gp += clamp(ang * .8 - c.gp, -dt * .35, dt * .35); c.gr *= 1 - dt * .8;
      if (gy > -1e6 && c.y <= gy) { const v = -c.vy; if (c.y < gy - 1.6) { c.vx *= .2; c.vz *= .2; this.emit('fall', { car: this.cars.indexOf(c) }); if (!c.ai) this.reset(); return; } c.ground = 1; c.y = gy; c.vy = 0; c.landT = this.t; c.landV = v; c.hv -= Math.min(v * .9, 5); c.pr += clamp(v * .05, 0, .5); this.emit('land', { car: this.cars.indexOf(c), v, air: c.air }); c.lastAir = c.air; c.air = 0; }
    }
  }
  walls(c, dt) {
    const ps = c.yaw - c.h, ext = Math.abs(Math.cos(ps)) * HALF_W + Math.abs(Math.sin(ps)) * HALF_L, lim = lineAt(T.HW, c.s) + 1.2 - ext; c.scrape *= 1 - Math.min(1, dt * 9);
    if (Math.abs(c.d) <= lim || c.y < T.at(c.s, _a).y - 1.4 || T.inGap(c.s)) return; const sg = Math.sign(c.d), over = Math.abs(c.d) - lim; c.x -= _a.lx * sg * over; c.z -= _a.lz * sg * over; c.d = sg * lim;
    const vl = c.vx * _a.lx + c.vz * _a.lz, vt = c.vx * _a.tx + c.vz * _a.tz; if (vl * sg > 0) { const imp = vl * sg, k = 1 - Math.min(.55, imp * .020), nv = -vl * .22; c.vx = _a.tx * vt * k + _a.lx * nv; c.vz = _a.tz * vt * k + _a.lz * nv; const turn = Math.atan2(Math.sin(ps), Math.cos(ps)); if (Math.abs(turn) < 1.2) { c.r = c.r * .4 - turn * Math.min(3.2, 1 + imp * .35); } if (imp > 1.2) this.emit('wall', { car: this.cars.indexOf(c), imp, side: sg }); }
    c.scrape = 1; c.side = sg; const f = 1 - dt * .5; c.vx *= f; c.vz *= f;
  }
  objects(c, i) {
    for (const b of T.SOLIDS) { const ds = c.s - b.s; if (Math.abs(ds) > b.hz + 3) continue; const ps = c.yaw - c.h, ex = Math.abs(Math.cos(ps)) * HALF_W + Math.abs(Math.sin(ps)) * HALF_L + b.hx, ez = Math.abs(Math.cos(ps)) * HALF_L + Math.abs(Math.sin(ps)) * HALF_W + b.hz, dd = c.d - b.d, px = ex - Math.abs(dd), pz = ez - Math.abs(ds); if (px <= 0 || pz <= 0 || c.y > (T.ROUTE.id === 'rail' ? T.DECK_Y : T.at(b.s, _a).y) + b.hy * 2) continue;
      T.at(c.s, _a); const vl = c.vx * _a.lx + c.vz * _a.lz, vt = c.vx * _a.tx + c.vz * _a.tz; if (px < pz * .8 || px < .55) { const sg = Math.sign(dd); c.x += _a.lx * sg * px; c.z += _a.lz * sg * px; c.d += sg * px; if (vl * sg < 0) { const k = 1 - Math.min(.5, -vl * sg * .03); c.vx = _a.tx * vt * k - _a.lx * vl * .25; c.vz = _a.tz * vt * k - _a.lz * vl * .25; c.r += sg * .25; if (-vl * sg > 1.2) this.emit('wall', { car: i, imp: -vl * sg, side: -sg }); } c.scrape = 1; c.side = -sg; }
      else { const sg = Math.sign(ds); c.x += _a.tx * sg * pz; c.z += _a.tz * sg * pz; c.s += sg * pz; if (vt * sg < 0) { if (Math.abs(vt) > 1.5) this.emit('crash', { car: i, imp: Math.abs(vt) }); c.vx = -_a.tx * vt * .18 + _a.lx * vl * .5; c.vz = -_a.tz * vt * .18 + _a.lz * vl * .5; c.r += (dd > 0 ? 1 : -1) * Math.min(2.2, Math.abs(vt) * .05); } } }
    // ordinary traffic: boxes that move with the road; the hit is felt relative to their speed
    for (let k = 0; k < T.TRAFFIC.length; k++) { const q = T.TRAFFIC[k], ds = c.s - T.trafficS(q, this.t); if (Math.abs(ds) > q.hz + 3.5) continue; const ps = c.yaw - c.h, ex = Math.abs(Math.cos(ps)) * HALF_W + Math.abs(Math.sin(ps)) * HALF_L + q.hx, ez = Math.abs(Math.cos(ps)) * HALF_L + Math.abs(Math.sin(ps)) * HALF_W + q.hz, dd = c.d - q.d, px = ex - Math.abs(dd), pz = ez - Math.abs(ds); if (px <= 0 || pz <= 0) continue;
      T.at(c.s, _a); let vl = c.vx * _a.lx + c.vz * _a.lz, vt = c.vx * _a.tx + c.vz * _a.tz; const rel = vt - q.v; if (px < pz * .8 || px < .5) { const sg = Math.sign(dd) || 1; c.x += _a.lx * sg * px; c.z += _a.lz * sg * px; c.d += sg * px; if (vl * sg < 0) { if (-vl * sg > 1) this.emit('wall', { car: i, imp: Math.min(12, -vl * sg), side: -sg }); vl *= -.3; c.r += sg * .2; } vt -= rel * .02; c.scrape = 1; c.side = -sg; }
      else { const sg = Math.sign(ds) || 1; c.x += _a.tx * sg * pz; c.z += _a.tz * sg * pz; c.s += sg * pz; if (rel * sg < 0) { if (Math.abs(rel) > 1.5) this.emit(Math.abs(rel) > 14 ? 'crash' : 'wall', { car: i, imp: Math.abs(rel) * .7, side: 0 }); vt = q.v - rel * .12; vl *= .6; c.r += (dd > 0 ? 1 : -1) * Math.min(1.4, Math.abs(rel) * .03); } }
      c.vx = _a.tx * vt + _a.lx * vl; c.vz = _a.tz * vt + _a.lz * vl; if (c.ai) c.u = Math.max(0, vt); }
    if (c.y > T.at(c.s, _a).y + T.ramp(c.s) + 1.2) return;
    for (const p of T.PROPS) { if (this.hits[p.id]) continue; const ds = p.s - c.s; if (ds > 4 || ds < -3) continue; const cs = Math.cos(c.yaw - c.h), sn = Math.sin(c.yaw - c.h), dx = p.d - c.d, f = ds * cs + dx * sn, l = dx * cs - ds * sn; if (Math.abs(f) > HALF_L + p.hz || Math.abs(l) > HALF_W + p.hx * .9) continue;
      const q = T.point(p.s, p.d), w = ((p.id * 7919) % 97) / 97, k = 1 - p.m / 1500; this.hits[p.id] = { t: this.t, x: q.x, y: q.y, z: q.z, vx: c.vx * (.75 + .5 * w) + _a.lx * (l * 3 + (w - .5) * 5), vy: 1.5 + c.speed * (.05 + .07 * w), vz: c.vz * (.75 + .5 * w) + _a.lz * (l * 3 + (w - .5) * 5), w }; if (!c.ai) { c.vx *= k; c.vz *= k; } this.emit('smash', { car: i, prop: p.id, kind: p.type, v: c.speed }); }
  }
  /** rivals: route follower with the same limits; lateral moves for overtaking, avoidance and contact */
  rival(c, i, dt) {
    const C = this.spec[i], Q = this.tun[i], P = C.phys, me = this.cars[0]; if (!this.started) { c.rpm = .25 + .3 * Math.abs(Math.sin(performanceT(this) * 2 + i)); this.springs(c, 0, 0, dt, 0); return; }
    const gap = me.s - c.s, band = c.finish ? 1 : 1 + clamp(gap / 520, -.10, .13) * [.9, .8, .7, .55][this.o.difficulty]; let vmax = lineAt(this.prof[i], c.s + c.u * .06) * band; if (c.finish) vmax = Math.min(vmax, Math.max(6, 60 - (c.s - T.FINISH) * .55));
    // look ahead for cars and pick a lane
    let want = lineAt(LINE, c.s + c.u * .35) + (i % 2 ? .5 : -.5); if (this.t < 6) want = lerp(c.tgt, want, sst(1.5, 6, this.t)); let block = 0;
    for (let j = 0; j < this.cars.length; j++) { if (j === i) continue; const o = this.cars[j], ds = o.s - c.s, dd = o.d - c.d; if (ds > 0 && ds < 6 + Math.max(0, c.u - o.speed) * 1.4 && Math.abs(dd) < 2.5) { const room = lineAt(T.HW, c.s) + .2, side = o.d > want + .3 ? -1 : o.d < want - .3 ? 1 : (i % 2 ? 1 : -1); want = clamp(o.d + side * 2.7, -room, room); if (ds < 6.5) block = Math.max(block, o.speed); } else if (Math.abs(ds) < 5.2 && Math.abs(dd) < 2.9) want = clamp(o.d - Math.sign(dd || 1) * 2.9 * 1, -lineAt(T.HW, c.s) - .1, lineAt(T.HW, c.s) + .1); }
    if (T.ROUTE.id !== 'rail') { want = this.free(c.s, want, c.u, c.d); if (this.hold) vmax = Math.min(vmax, this.hold); } else for (const b of T.SOLIDS) { const ds = b.s - c.s; if (ds > -b.hz - 3 && ds < 42 && Math.abs(want - b.d) < b.hx + 1.35) want = b.d + (b.d > 0 ? -1 : 1) * (b.hx + 1.5); }
    if (block) vmax = Math.min(vmax, block + .5);
    const mu = P.gripR * this.wet * mu0(T.PATCHES.length ? T.kindAt(c.s, c.d) : 0), trac = Math.min(Q.P * .96 / (C.mass * Math.max(c.u, 7)), mu * (G + P.down * c.u * c.u) * Q.drv * (.86 + .14 * this.skill[i])); let ax = c.u < vmax ? trac * clamp((vmax - c.u) * .6, 0, 1) - Q.cd * c.u * c.u : -Math.min(P.brake * .95, (c.u - vmax) * 4); if (!c.ground) ax = -.1; c.thr = ax > .5 ? 1 : 0; c.brk = ax < -2.5 ? clamp(-ax / 9, 0, 1) : 0;
    c.u = Math.max(0, c.u + ax * dt); const lim = lineAt(T.HW, c.s) + 1.2 - HALF_W; const vlT = c.ground ? clamp((want - c.d) * 1.15, -1, 1) * Math.min(5.2, c.u * .13) : c.w; c.w += clamp(vlT - c.w, -dt * 13, dt * 13); c.d = clamp(c.d + c.w * dt, -lim, lim); T.at(c.s, _a); c.s += c.u * dt / Math.max(.5, 1 - c.d * _a.curv); T.at(c.s, _a); c.h = _a.h;
    const q = T.point(c.s, c.d, _q); const ps = Math.atan2(c.w, Math.max(6, c.u)), ay = c.u * c.u * _a.curv, hot = clamp(Math.abs(ay) / (mu * G) - .72, 0, .5); c.beta = -Math.sign(ay) * hot * .30; c.yaw = _a.h + ps - c.beta; c.steer = clamp(_a.curv * L * 1.6 + ps * .5 + c.beta * .9, -.5, .5); c.slipR = hot * 1.7 * (c.ground ? 1 : 0); c.slipF = 0; c.x = q.x; c.z = q.z; c.vx = _a.tx * c.u + _a.lx * c.w; c.vz = _a.tz * c.u + _a.lz * c.w; c.speed = c.u;
    this.vertical(c, dt); if (c.y < T.at(c.s, _a).y - 12) { this.place(c, T.ROUTE.id === 'rail' ? 2062 : c.s, c.d, 40); }
    if (c.ground) this.objects(c, i);
    const gt = Q.gt; while (c.gear < gt.length && c.u > gt[c.gear - 1] * .97) c.gear++; while (c.gear > 1 && c.u < gt[c.gear - 2] * .7) c.gear--; c.rpm += (Math.max(.12, c.u / gt[c.gear - 1]) - c.rpm) * Math.min(1, dt * 18); c.ax += (ax - c.ax) * Math.min(1, dt * 10); c.lat = ay;
    for (let k = 0; k < 4; k++) { c.sv[k] = c.u / .35; c.spin[k] = (c.spin[k] + c.sv[k] * dt) % (Math.PI * 200); } this.springs(c, c.ground ? c.ax : 0, c.ground ? ay : 0, dt, 0);
  }
  /** body on its springs: heave, pitch, roll; wheel travel for the eye */
  springs(c, ax, ay, dt, shake) {
    const kp = 95, dp = 11, pt = clamp(-ax * .0030, -.032, .040), rt = clamp(ay * .0026, -.045, .045); c.pr += ((pt - c.pitch) * kp - c.pr * dp) * dt; c.pitch = clamp(c.pitch + c.pr * dt, -.09, .09); c.rr += ((rt - c.roll) * kp - c.rr * dp) * dt; c.roll = clamp(c.roll + c.rr * dt, -.09, .09);
    const ht = c.ground ? 0 : .055; c.hv += ((ht - c.heave) * 190 - c.hv * 15) * dt; c.heave = clamp(c.heave + c.hv * dt, -.075, .075); const rough = c.ground ? c.speed * .00006 : 0; for (let i = 0; i < 4; i++) { const t = (c.ground ? Math.sin(c.s * (3.1 + i * .37) + i * 2.1) * rough : -.075) ; c.susp[i] += (t - c.susp[i]) * Math.min(1, dt * 26); } void shake;
  }
  /** car against car */
  contacts(quiet) {
    const a = this.cars, n = a.length; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const p = a[i], q = a[j], dx = q.x - p.x, dz = q.z - p.z; if (dx * dx + dz * dz > 26 || Math.abs(p.y - q.y) > 1.4 || p.ghostT > this.t) continue;
      const cp = Math.cos(p.yaw), sp = Math.sin(p.yaw), cq = Math.cos(q.yaw), sq = Math.sin(q.yaw), cc = Math.abs(cp * cq + sp * sq), ss = Math.abs(sp * cq - cp * sq), RW = HALF_W + HALF_W * cc + HALF_L * ss, RL = HALF_L + HALF_L * cc + HALF_W * ss; let best = 1e9, nx = 0, nz = 0;   // two oriented boxes, axis of least overlap
      for (const [x, z, r] of [[cp, -sp, RW], [cq, -sq, RW], [sp, cp, RL], [sq, cq, RL]]) { const e = dx * x + dz * z, o = r - Math.abs(e); if (o < best) { best = o; nx = e < 0 ? -x : x; nz = e < 0 ? -z : z; } }
      if (best <= 0) continue; const mp = this.spec[i].mass, mq = this.spec[j].mass, k = mq / (mp + mq), rv = (q.vx - p.vx) * nx + (q.vz - p.vz) * nz; this.push(p, -nx * best * k, -nz * best * k); this.push(q, nx * best * (1 - k), nz * best * (1 - k)); if (rv < 0) { const imp = -rv * 1.25; this.kick(p, -nx * imp * k, -nz * imp * k, i); this.kick(q, nx * imp * (1 - k), nz * imp * (1 - k), j); if (-rv > .8 && !quiet) this.emit('hit', { car: i, other: j, imp: -rv, x: p.x + dx / 2, y: p.y + .5, z: p.z + dz / 2 }); } }
  }
  /** nobody is left standing inside a wall after a push */
  inside(c) { if (!c.ground || T.inGap(c.s)) return; const ps = c.yaw - c.h, lim = lineAt(T.HW, c.s) + 1.2 - Math.abs(Math.cos(ps)) * HALF_W - Math.abs(Math.sin(ps)) * HALF_L; T.at(c.s, _a); if (!c.ai) { const o = T.project(c.x, c.z, c.s, _p); c.d = o.d; } if (Math.abs(c.d) > lim) { const e = Math.sign(c.d) * lim - c.d; c.d += e; c.x += _a.lx * e; c.z += _a.lz * e; } }
  push(c, x, z) { if (c.ai) { T.at(c.s, _a); c.s += x * _a.tx + z * _a.tz; c.d += x * _a.lx + z * _a.lz; } c.x += x; c.z += z; }
  kick(c, x, z) { if (c.ai) { T.at(c.s, _a); c.u = Math.max(0, c.u + x * _a.tx + z * _a.tz); c.w += x * _a.lx + z * _a.lz; } else { c.r += clamp((x * Math.cos(c.yaw) - z * Math.sin(c.yaw)) * .04, -.5, .5); } c.vx += x; c.vz += z; }
  order() { return this.cars.map((c, i) => i).sort((a, b) => { const p = this.cars[a], q = this.cars[b]; return p.finish || q.finish ? (p.finish || 1e9) - (q.finish || 1e9) || q.s - p.s : q.s - p.s; }); }
  /** racing line with smooth lane changes around obstacles */
  aim(c, s2) { const w = this.free(c.s, lineAt(LINE, s2), c.speed, c.d), dt = clamp(this.t - (this.aimT ?? this.t), 0, .05), l = lineAt(LINE, s2); if (this.aimO === undefined || this.t < this.aimT) this.aimO = 0; this.aimT = this.t; this.aimO += clamp(w - l - this.aimO, -7 * dt, 7 * dt); const e = lineAt(LINE, c.s) + this.aimO - c.d; return l + this.aimO + clamp(e * .9, -2.5, 2.5); }
  /** drives car 0 with its real physics: tests, attract mode, after the finish */
  autopilot(i = 0, k = 1) {
    const c = this.cars[i], la = 5 + c.speed * .32, s2 = Math.min(T.LEN - 2, c.s + la), p = T.point(s2, c.finish ? clamp(c.d, -3, 3) : T.ROUTE.id === 'rail' ? lineAt(LINE, s2) : this.aim(c, s2), _q), dx = p.x - c.x, dz = p.z - c.z, dir = Math.atan2(dx, dz), vel = c.speed > 3 ? Math.atan2(c.vx, c.vz) : c.yaw; let e = dir - vel; e = Math.atan2(Math.sin(e), Math.cos(e)); const kap = 2 * Math.sin(e) / la, mu = this.spec[i].phys.grip * this.wet * (G + this.spec[i].phys.down * c.speed ** 2);
    let vt = Math.min(lineAt(this.prof[i], c.s + c.speed * .10), lineAt(this.prof[i], c.s + 4)) * k; if (T.ROUTE.id !== 'rail') { if (this.busy) vt *= .93; if (this.hold) vt = Math.min(vt, this.hold); } if (c.finish) vt = Math.min(24, Math.max(0, (T.LEN - 40 - c.s) * .6)); const ev = vt - c.speed; const low = 1 - sst(4, 24, c.speed); let st = low > .5 ? clamp(e * 2.2, -1, 1) : clamp(kap * c.speed ** 2 / mu * 1.25 + e * 1.6, -1, 1);
    const sl = Math.abs(c.beta) > .10 && c.ground; if (sl) st = clamp(st + c.beta * 2.4, -1, 1);
    return { throttle: clamp(ev * .5 + .15, 0, 1) * (Math.abs(st) > .85 ? .75 : 1) * (sl ? .55 : 1), brake: ev < -.8 ? clamp(-ev * .25, 0, 1) : 0, steer: st, handbrake: false };
  }
}
const _a = {}, _p = {}, _q = {}, _b = []; const performanceT = s => (s.idleT2 = (s.idleT2 || 0) + DT);
