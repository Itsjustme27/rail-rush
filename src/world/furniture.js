// Everything beside the carriageway: parapets, guard rails, barriers, retaining walls, chevrons, signs, snow poles, street lamps.
import * as T from '../track.js';
import * as H from './height.js';
const hwAt = s => T.at(s).hw + 1.2;
/**
 * Sweep a profile along the route. prof = [[e, y], ...] with e = metres outward from the wall face (|d| = hw+1.2 + e), walked from the inner foot over the top to the outer foot.
 * y may be a function of s for every point: o.h(s) multiplies points whose third entry is 1.
 */
export function sweep(W, mat, s0, s1, side, prof, o = {}) {
  let cm = 0; for (let s = s0; s <= s1; s += 6) cm = Math.max(cm, Math.abs(T.at(s).curv)); const step = Math.min(o.step || 4, Math.sqrt(.20 / (cm + 1e-5))), base = o.base || hwAt, n = Math.max(1, Math.round((s1 - s0) / step)); let L = [0]; for (let k = 1; k < prof.length; k++) L.push(L[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]));
  const N = prof.slice(1).map((p, k) => { const a = p[0] - prof[k][0], b = p[1] - prof[k][1], l = Math.hypot(a, b) || 1; return [-b / l, a / l]; }); let prev = null, b = null, chunk = null;
  for (let i = 0; i <= n; i++) {
    const s = s0 + (s1 - s0) * i / n, r = T.at(s), w = base(s), y0 = o.y ? o.y(s) : r.y - side * Math.max(-r.hw - 1.2, Math.min(r.hw + 1.2, w)) * r.bank, hm = o.h ? o.h(s) : 1; const ring = () => { const R = []; for (let k = 0; k < prof.length - 1; k++) for (const j of [k, k + 1]) { const p = prof[j], v = p[2] ? p[1] * hm : p[1]; R.push(b.v(side * (w + p[0]), v, 0, side * N[k][0], N[k][1], 0, s, (o.vy ? v : L[j]), o.ao ? o.ao(k, j) : 1)); } return R; };
    const set = q => { b = q; if (o.col) b.col(...(typeof o.col === 'function' ? o.col(s, i) : o.col)); if (o.mat) b.mat(...o.mat); b.fr([r.x, y0, r.z], [r.lx, 0, r.lz], [0, 1, 0], [r.tx, 0, r.tz]); b.env(W.hzS(s), 1, W.lampAt(s, side * w)); };
    const q = W.mb(mat, Math.min(s, s1 - .1), o.view, o.len); if (q !== b && b && i) { set(b); const end = ring(); link(b, prev, end); set(q); prev = ring(); continue; }
    if (o.flat && i) { const c = typeof o.col === 'function' ? o.col(s - step * .5, i - 1) : o.col; set(b); b.col(...c); const end = ring(); link(b, prev, end); set(q); prev = ring(); continue; }
    set(q); const cur = ring(); if (prev) link(b, prev, cur); prev = cur;
  }
  function link(b, p, c) { for (let k = 0; k < prof.length - 1; k++) { const a = p[k * 2], d = p[k * 2 + 1], e = c[k * 2], f = c[k * 2 + 1]; if (side > 0) b.q(a, e, f, d); else b.q(e, a, d, f); } }
}
export const STONE = [.172, .165, .153], CONC = [.19, .186, .178], STEEL = [.34, .35, .36], WHITE = [.62, .61, .58], RED = [.46, .035, .022], ORNG = [.62, .20, .02], BLACK = [.02, .02, .022];
// ---- barrier runs: [s0, s1, side, type]
const RUNS = [
  [0, 197, 1, 'jersey'], [0, 197, -1, 'jersey'], [678, 1170, 1, 'low'], [1240, 1336, 1, 'low'], [662, 905, -1, 'stone'], [905, 1138, -1, 'rail'], [1138, 1262, -1, 'stone'], [1262, 1440, -1, 'rail'], [1400, 1440, 1, 'rail'], [1440, 1480, 1, 'jersey'], [1440, 1480, -1, 'jersey'],
  [2045, 2700, 1, 'deck'], [2045, 2700, -1, 'deck'], [2716, 2868, 1, 'rail'], [2700, 2856, -1, 'rail'], [2856, 3010, -1, 'stone'], [2868, 2932, 1, 'low'], [2988, 3066, 1, 'rail'], [3010, 3094, -1, 'rail'], [3066, 3206, 1, 'stone'], [3182, 3310, -1, 'rail'], [3206, 3350, 1, 'rail'], [3310, 3452, -1, 'stone'], [3434, 3468, 1, 'rail'],
  [3452, 3510, -1, 'rail'], [3468, 3606, 1, 'stone'], [3584, 3628, -1, 'rail'], [3606, 3900, 1, 'rail'], [3628, 3806, -1, 'stone'], [3806, 3900, -1, 'rail'], [4130, 4290, 1, 'rail'], [4130, 4290, -1, 'stone'], [4290, T.LEN - 1.1, 1, 'jersey'], [4290, T.LEN - 1.1, -1, 'jersey']];
// ---- street lamps: d = pole, out = offset of the head towards the road, h = height, k = strength
export const LAMPS = [];
{ const lamp = (s, sd, h = 6.6, kind = 0) => { const w = hwAt(s); LAMPS.push({ s, sd, d: sd * (w + .62), out: -sd * 2.1, h, k: h > 8 ? 1.0 : 1.5, kind }); };
  for (let s = 14; s < 196; s += 30) { lamp(s, 1, 8.2, 1); lamp(s + 15, -1, 8.2, 1); } for (let s = 652; s < 1470; s += 34) lamp(s, 1); for (let s = 2740; s < 3890; s += 34) { const c = T.at(s).curv; lamp(s, Math.abs(c) < .003 ? (Math.floor(s / 340) % 2 ? 1 : -1) : c > 0 ? 1 : -1); } for (let s = 4146; s < 4270; s += 31) lamp(s, 1); for (let s = 4286; s < 4590; s += 28) { lamp(s, 1, 8.2, 1); lamp(s, -1, 8.2, 1); }
  for (let s = 3923; s < 4110; s += 23) for (const sd of [1, -1]) LAMPS.push({ s, sd, d: sd * (hwAt(s) + .25), out: 0, h: 3.6, k: .75, kind: 2 }); }
const CHEV = [[800, 838, -1], [858, 884, -1], [930, 1012, -1], [1166, 1238, 1], [2884, 2990, -1], [3096, 3196, 1], [3350, 3436, -1], [3506, 3590, 1], [3680, 3770, -1]];
const nearRamp = s => Math.min(1, Math.max(0, (s - 1440) / 6)) ;
export function buildFurniture(W) {
  for (const [a, b, sd, ty] of RUNS) {
    if (ty === 'stone') { const valley = sd < 0 || a > 2800; sweep(W, 'mason', a, b, sd, [[0, -.1], [0, .78], [-.03, .78], [-.03, .93], [.50, .93], [.50, .78], [.46, .78], [.46, valley ? -2.2 : -.3]], { col: STONE, view: 2.4, step: 5, vy: true }); }
    else if (ty === 'low') sweep(W, 'mason', a, b, sd, [[0, -.1], [0, .46], [-.03, .46], [-.03, .56], [.40, .56], [.40, .0]], { col: STONE, view: 1.8, step: 5, vy: true });
    else if (ty === 'jersey') sweep(W, 'kit', a, b, sd, [[0, 0], [.0, .10], [.13, .34], [.20, .86], [.36, .86], [.43, .34], [.56, .0]], { col: (s, i) => (a > 1400 && a < 1500 || a < 10 && s < 60 || s > 4400 && s < 4470) ? (i & 1 ? RED : WHITE) : CONC, mat: [.7], flat: true, view: 1.8, step: 5 });
    else if (ty === 'deck') { sweep(W, 'kit', a, b, sd, [[0, -.2], [0, .30], [.26, .30], [.26, -.5]], { col: (s, i) => i % 3 ? CONC : [.50, .33, .03], flat: true, mat: [.65], view: 1.8, step: 5 }); for (const y of [.62, 1.02]) sweep(W, 'kit', a, b, sd, [[.08, y - .035], [.08, y + .035], [.15, y + .035], [.15, y - .035]], { col: [.30, .045, .02], mat: [.45], view: 1.0, step: 5 }); }
    else if (ty === 'rail') { sweep(W, 'kit', a, b, sd, [[.04, .44], [0, .50], [0, .55], [.06, .60], [0, .65], [0, .70], [.04, .77]], { col: STEEL, mat: [.42, 1], view: 1.6, step: 4 }); sweep(W, 'kit', a, b, sd, [[.09, .77], [.09, .44]], { col: STEEL, mat: [.5, 1], view: 1.6, step: 4 }); }
    // posts and reflectors
    const n = Math.round((b - a) / (ty === 'deck' ? 2.5 : 4)); if (ty === 'rail' || ty === 'deck') for (let i = 0; i <= n; i++) { const s = a + (b - a) * i / n, w = hwAt(s), m = W.frame(W.mb('kit', s, .7), s, sd * (w + .14)); if (ty === 'deck') { m.col(.30, .045, .02).mat(.45).box(-.035, .28, -.04, .035, 1.05, .04, 'y'); continue; } m.col(.27, .28, .29).mat(.5, 1).box(-.045, -.5, -.06, .045, .74, .06, 'y'); }
    if (ty !== 'deck') for (let s = a + 4; s < b; s += 16) { const w = hwAt(s), y = ty === 'stone' ? .62 : ty === 'low' ? .36 : ty === 'jersey' ? .70 : .60, m = W.frame(W.mb('kit', s, .6), s, sd * (w + (ty === 'jersey' ? .16 : ty === 'rail' ? .05 : 0))); m.col(...(sd > 0 ? WHITE : ORNG)).mat(.3).box(sd * -.03, y - .05, -.05, sd * .03, y + .05, .05, ''); }
  }
  // retaining walls: battered coursed stone, coping, weep holes
  for (const [a, b, sd, h] of H.RETAIN) { const top = s => Math.max(.62, H.wallH(s, sd) + .30); sweep(W, 'mason', a, b, sd, [[0, -.1], [.02, .30], [.05, 1, 1], [.0, 1.001, 1], [.0, 1.06, 1], [.62, 1.06, 1], [.62, .6, 1]], { col: STONE, view: 2.2, step: 4, h: top, vy: true }); for (let s = a + 3; s < b - 2; s += 5) { const m = W.frame(W.mb('kit', s, .5), s, sd * hwAt(s)); m.col(.03, .03, .03).mat(.8).box(sd * -.012, .55, -.07, sd * .1, .68, .07, 'y'); } }
  // short retaining wall under the railway beside the drop
  sweep(W, 'mason', 2700.05, 2717, 1, [[0, -.2], [.05, 1, 1], [.0, 1.0, 1], [.0, 1.08, 1], [.7, 1.08, 1]], { col: STONE, view: 2.2, step: 4, h: s => Math.max(1, T.Y_RAIL - .35 - T.height(s, hwAt(s))), vy: true });
  sweep(W, 'mason', 1398, 1470, 1, [[.45, .02], [.47, -.05], [.5, -1.6]], { col: STONE, view: 1.2, step: 6, vy: true });
  // chevron boards on the outside of the bends
  for (const [a, b, sd] of CHEV) for (let s = a; s <= b; s += 11) { const w = hwAt(s), m = W.frame(W.mb('kit', s, 1), s, sd * (w + .62)); const c = Math.cos(.35), q = Math.sin(.35) * sd, L = T.at(s), X = [L.lx * c - L.tx * q, 0, L.lz * c - L.tz * q], Z = [L.tx * c + L.lx * q, 0, L.tz * c + L.lz * q]; m.fr(m.o, X, [0, 1, 0], Z);
    m.col(.25, .26, .27).mat(.5, 1).box(-.04, -.6, .03, .04, 1.95, .1, 'y'); m.col(.55, .05, .025).mat(.4).box(-.42, 1.02, -.02, .42, 1.92, .03, ''); m.col(.80, .79, .75).mat(.35); const t = -sd; for (const o of [-.02]) m.quad(...(t > 0 ? [[.16, 1.86, -.03], [-.06, 1.86, -.03], [-.30, 1.47, -.03], [-.08, 1.47, -.03]] : [[.06, 1.86, -.03], [-.16, 1.86, -.03], [.08, 1.47, -.03], [.30, 1.47, -.03]]), { n: [0, 0, -1] }), m.quad(...(t > 0 ? [[-.08, 1.47, -.03], [-.30, 1.47, -.03], [-.06, 1.08, -.03], [.16, 1.08, -.03]] : [[.30, 1.47, -.03], [.08, 1.47, -.03], [-.16, 1.08, -.03], [.06, 1.08, -.03]]), { n: [0, 0, -1] }); }
  // snow poles
  for (const [a, b] of [[680, 1430], [2760, 3890]]) for (let s = a; s < b; s += 26) for (const sd of [1, -1]) { if (H.wallH(s, sd) > .1) continue; const m = W.frame(W.mb('kit', s, .6), s, sd * (hwAt(s) + .75)); for (let k = 0; k < 4; k++) m.col(...(k & 1 ? [.68, .60, .10] : RED)).mat(.5).tube([0, -.5 + (k ? .5 + k * .62 : 0), 0], [0, .62 + k * .62, 0], .028, .028, 4); }
  // lamps
  for (const q of LAMPS) { const { s, sd, h, kind } = q, m = W.frame(W.mb('kit', s, 1.2), s, q.d), g = W.frame(W.mb('glow', s, 2.5, 700), s, q.d), u = -sd; m.lamp *= .4;
    if (kind === 2) { m.col(.045, .05, .055).mat(.45).tube([0, .9, 0], [0, 3.0, 0], .055, .04, 6); m.box(-.17, 3.02, -.17, .17, 3.08, .17, ''); m.box(-.21, 3.52, -.21, .21, 3.60, .21, ''); m.tube([0, 3.6, 0], [0, 3.8, 0], .14, .01, 4); for (const x of [-.15, .15]) for (const z of [-.15, .15]) m.box(x - .015, 3.06, z - .015, x + .015, 3.54, z + .015, 'yY'); g.col(1, 1, 1); g.w = .5; g.box(-.12, 3.08, -.12, .12, 3.50, .12, 'yY'); continue; }
    m.col(.16, .17, .175).mat(.45, 1).tube([0, -.6, 0], [0, h - .9, 0], .085, .06, 6); let p = [0, h - .9, 0]; for (let k = 1; k <= 3; k++) { const a = k / 3 * Math.PI / 2, n = [u * (1.75 * (1 - Math.cos(a))), h - .9 + 1.0 * Math.sin(a), 0]; m.tube(p, n, .05, .045, 5); p = n; } m.col(.10, .105, .11).mat(.4).box(u * 1.7, h + .02, -.13, u * 2.45, h + .14, .13, ''); g.col(1, 1, 1); g.w = .5; g.quad([1.78 * u, h + .012, -.10], [2.38 * u, h + .012, -.10], [2.38 * u, h + .012, .10], [1.78 * u, h + .012, .10], { n: [0, -1, 0] }); g.quad([1.78 * u, h + .012, .10], [2.38 * u, h + .012, .10], [2.38 * u, h + .012, -.10], [1.78 * u, h + .012, -.10], { n: [0, -1, 0] }); }
  // road signs (invented, plain): triangle = bend, disc = limit, square blue = tunnel, plates at the sections
  const sign = (s, sd, kind) => { const m = W.frame(W.mb('kit', s, 1), s, sd * (hwAt(s) + .75)), z = -.045; m.col(.25, .26, .27).mat(.5, 1).tube([0, -.6, 0], [0, 2.9, 0], .035, .035, 5); m.mat(.4); const poly = (n, r, a0, y, zz, c) => { m.col(...c); const p = [m.v(0, y, zz, 0, 0, -1)]; for (let i = 0; i <= n; i++) { const a = a0 + i / n * 6.28318; p.push(m.v(Math.cos(a) * r, y + Math.sin(a) * r, zz, 0, 0, -1)); } for (let i = 1; i <= n; i++) m.I.push(p[0], p[i + 1], p[i]); };
    if (kind === 'bend') { poly(3, .52, Math.PI / 2, 2.45, z, RED); poly(3, .36, Math.PI / 2, 2.45, z - .008, WHITE); m.col(...BLACK); const t = T.at(s + 60).curv > 0 ? 1 : -1; m.quad([t * -.07, 2.30, z - .016], [t * -.13, 2.30, z - .016], [t * -.13 + .0, 2.48, z - .016], [t * -.07, 2.48, z - .016], { n: [0, 0, -1] }); m.quad([t * .12, 2.62, z - .016], [t * -.13, 2.48, z - .016], [t * -.07, 2.46, z - .016], [t * .15, 2.57, z - .016], { n: [0, 0, -1] }); }
    if (kind === 'limit') { poly(14, .42, 0, 2.45, z, RED); poly(14, .32, 0, 2.45, z - .008, WHITE); m.col(...BLACK); for (const [x0, y0, x1, y1] of [[.17, .16, .02, .11], [.17, -.02, .02, .03], [.17, -.16, .02, -.11], [.17, .16, .12, 0], [.07, 0, .02, -.16], [-.03, .16, -.18, .11], [-.03, -.16, -.18, -.11], [-.03, .16, -.08, -.16], [-.13, .16, -.18, -.16]]) m.quad([x0, 2.45 + y0, z - .016], [x1, 2.45 + y0, z - .016], [x1, 2.45 + y1, z - .016], [x0, 2.45 + y1, z - .016], { n: [0, 0, -1] }); }
    if (kind === 'tunnel') { m.col(.03, .10, .36).box(-.45, 2.0, -.05, .45, 2.9, 0, ''); m.col(...WHITE); m.quad([.3, 2.12, -.06], [-.3, 2.12, -.06], [-.3, 2.62, -.06], [.3, 2.62, -.06], { n: [0, 0, -1] }); m.col(...BLACK).quad([.17, 2.12, -.066], [-.17, 2.12, -.066], [-.17, 2.48, -.066], [.17, 2.48, -.066], { n: [0, 0, -1] }); } };
  sign(176, -1, 'tunnel'); sign(178, 1, 'limit'); for (const [s, sd] of [[694, -1], [868, -1], [1118, 1], [2838, -1], [3058, 1], [3300, -1], [3468, 1], [3630, -1]]) sign(s, sd, 'bend'); sign(1300, -1, 'limit'); sign(2790, 1, 'limit'); sign(4140, 1, 'limit');
}
