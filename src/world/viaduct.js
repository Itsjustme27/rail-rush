// Railway: the two masonry viaducts with their torn ends, the narrow express viaduct across the gap, tracks, overhead line; and the stone road bridge.
import * as THREE from 'three';
import * as T from '../track.js';
import * as H from './height.js';
import { sweep, STONE } from './furniture.js';
const { PITCH, PIER1, PIER2, clamp } = H, YT = T.Y_RAIL - .62, D0 = -11, D1 = 11.6, D2 = -8.5;     // masonry top (under the ballast) and faces
const F = (b, s) => { const r = T.at(s); return b.fr([r.x, 0, r.z], [r.lx, 0, r.lz], [0, 1, 0], [r.tx, 0, r.tz]); };
/**
 * one arch between pier centres s0,s1, drawn for a <= s <= b only. yc = crown of the intrados, rise, hp = half pier thickness at the springing, d0..d1 = faces.
 * v = axis across, y up; ring stones stand .1 m proud with radial uvs
 */
function bay(W, s0, s1, yt, yc, rise, hp, d0, d1, o = {}) {
  const a = o.a ?? s0, b = o.b ?? s1, sc = (s0 + s1) / 2, R = (s1 - s0) / 2 - hp, ys = yc - rise, n = o.n || 14, m = W.mb('mason', sc, 0), sun = W.hzS(sc), rd = o.ring || .85; m.env(sun, 1); m.sun = sun;
  const P = []; for (let i = 0; i <= n; i++) { const w = Math.PI * i / n; P.push([sc - R * Math.cos(w), ys + rise * Math.sin(w), -Math.sin(w) * R, Math.cos(w) * rise]); }
  const V = (s, d, y, nd, ny, ns, u, v, ao) => { F(m, s); return m.v(d, y, 0, nd, ny, ns, u, v, ao); }, S = P.filter(p => p[0] >= a && p[0] <= b); if (a > s0 + .1) { const x = (a - sc) / R; if (Math.abs(x) < 1) S.unshift([a, ys + rise * Math.sqrt(1 - x * x), -Math.sqrt(1 - x * x) * R, -x * rise]); } if (b < s1 - .1) { const x = (b - sc) / R; if (Math.abs(x) < 1) S.push([b, ys + rise * Math.sqrt(1 - x * x), -Math.sqrt(1 - x * x) * R, -x * rise]); }
  m.col(...STONE); const mid = (d0 + d1) / 2; let L = 0, pr = null;
  for (let i = 0; i < S.length; i++) { const p = S[i], l = Math.hypot(p[2], p[3]) || 1, ny = p[2] / l, ns = -p[3] / l * -1 * (p[0] < sc ? 1 : 1); if (i) L += Math.hypot(p[0] - S[i - 1][0], p[1] - S[i - 1][1]); const N = [p[0] < sc ? Math.abs(p[3] / l) : -Math.abs(p[3] / l)]; const q = [V(p[0], d0, p[1], 0, ny, N[0], 0, L, .75), V(p[0], mid, p[1], 0, ny, N[0], d1 - mid, L, .42), V(p[0], d1, p[1], 0, ny, N[0], d1 - d0, L, .75)]; if (pr) for (let k = 0; k < 2; k++) m.q(pr[k], pr[k + 1], q[k + 1], q[k]); pr = q; }
  for (const [d, sd] of [[d0, -1], [d1, 1]]) {       // spandrel + ring
    const Q = (p, q, r, s) => { if (sd > 0) m.q(q, p, s, r); else m.q(p, q, r, s); }; m.col(...STONE); const cols = [...S.map(p => [p[0], p[1]])]; if (a <= s0 + .1) cols.unshift([s0, ys]); if (b >= s1 - .1) cols.push([s1, ys]);
    for (let i = 0; i < cols.length - 1; i++) { const [x, y] = cols[i], [X, Y] = cols[i + 1]; Q(V(x, d, y, sd, 0, 0, x, y, .9), V(X, d, Y, sd, 0, 0, X, Y, .9), V(X, d, yt, sd, 0, 0, X, yt, .8), V(x, d, yt, sd, 0, 0, x, yt, .8)); }
    m.col(.215, .205, .188); let l = 0; const e = d + sd * .10; for (let i = 0; i < S.length - 1; i++) { const p = S[i], q = S[i + 1], g = (z) => { const k = Math.hypot((z[0] - sc) / R, 1e-6 + (z[1] - ys) / rise) || 1; return [z[0] + (z[0] - sc) / R / k * rd, z[1] + (z[1] - ys) / rise / k * rd]; }, u = g(p), v = g(q), dl = Math.hypot(p[0] - q[0], p[1] - q[1]); Q(V(p[0], e, p[1], sd, 0, 0, 0, l), V(q[0], e, q[1], sd, 0, 0, 0, l + dl), V(Math.min(b, v[0]), e, v[1], sd, 0, 0, rd, l + dl), V(Math.max(a, u[0]), e, u[1], sd, 0, 0, rd, l)); Q(V(u[0], e, u[1], 0, 1, 0, 0, l), V(v[0], e, v[1], 0, 1, 0, 0, l + dl), V(v[0], d, v[1], 0, 1, 0, .1, l + dl), V(u[0], d, u[1], 0, 1, 0, .1, l)); l += dl; }
  }
}
/** battered pier from the springing down to the ground, with impost and tier bands */
function pier(W, s, ys, hp, d0, d1, o = {}) {
  const m = F(W.mb('mason', s, 0), s); m.sun = W.hzS(s); let g = 1e9; const p = {}; for (const d of [d0, d1]) for (const q of [-4, 4]) { T.point(s + q, d, p); g = Math.min(g, H.terrainHeight(p.x, p.z)); } const tb = ys - g, tiers = tb > 60 ? [ys, ys - 22, ys - 48, ys - 76, g - 3] : tb > 28 ? [ys, ys - 20, g - 3] : [ys, g - 3]; const bk = o.bk ?? 1 / 34, z = y => hp + (ys - y) * bk, x = y => (ys - y) * bk * .6; let ex = 0;
  for (let i = 0; i < tiers.length - 1; i++) { const y1 = tiers[i], y0 = tiers[i + 1]; if (y0 >= y1) break; m.col(...STONE); const A = [d0 - x(y1) - ex, z(y1) + ex], B = [d0 - x(y0) - ex, z(y0) + ex], C = d1 + x(y1) + ex, D = d1 + x(y0) + ex, uv = (u0, u1, w0, w1) => [[u0, y0], [u1, y0], [w1, y1], [w0, y1]], ao = [.75, .75, .95, .95];
    m.quad([D, y0, B[1]], [D, y0, -B[1]], [C, y1, -A[1]], [C, y1, A[1]], { n: [1, 0, 0], uv: uv(B[1], -B[1], A[1], -A[1]).map((q, k) => q), ao }); m.quad([B[0], y0, -B[1]], [B[0], y0, B[1]], [A[0], y1, A[1]], [A[0], y1, -A[1]], { n: [-1, 0, 0], uv: uv(-B[1], B[1], -A[1], A[1]), ao });
    for (const k of [1, -1]) m.quad([B[0], y0, k * B[1]], [D, y0, k * B[1]], [C, y1, k * A[1]], [A[0], y1, k * A[1]], { n: [0, .03, k], uv: uv(B[0], D, A[0], C), ao: [.6, .6, .8, .8] });
    m.col(.205, .195, .178); const h = i ? .32 : .22; m.box(A[0] - .22, y1 - .34, -A[1] - .22, C + .22, y1 + h, A[1] + .22, i ? '' : ''); ex += .22; }
}
/** ballast strips, rails; list of [d(s), from, to] */
function track(W, dOf, s0, s1, o = {}) {
  const yb = T.Y_RAIL - .20, st = o.step || 8, base = s => dOf(s);
  if (!o.noBed) sweepAbs(W, 'ballast', s0, s1, base, [[-(o.in ?? 2.0), yb - .42], [-1.62, yb], [1.62, yb], [(o.out ?? 2.0), yb - .42]], { col: [1, 1, 1, .35], step: st, view: 1.8, sleepers: 1 });
  for (const k of [-.7535, .7535]) { sweepAbs(W, 'kit', s0, s1, base, [[k - .036, T.Y_RAIL - .012], [k - .036, T.Y_RAIL], [k + .036, T.Y_RAIL], [k + .036, T.Y_RAIL - .012]], { col: [.42, .41, .40], mat: [.22, 1], step: st, view: 1.8 }); sweepAbs(W, 'kit', s0, s1, base, [[k - .07, yb - .02], [k - .03, T.Y_RAIL - .012]], { col: [.095, .060, .040], mat: [.6], step: st, view: .8 }); sweepAbs(W, 'kit', s0, s1, base, [[k + .03, T.Y_RAIL - .012], [k + .07, yb - .02]], { col: [.095, .060, .040], mat: [.6], step: st, view: .8 }); }
}
/** like furniture.sweep but with absolute heights and lateral positions; profile runs from small d to large d with the upper side visible */
export function sweepAbs(W, mat, s0, s1, dOf, prof, o = {}) {
  const n = Math.max(1, Math.round((s1 - s0) / (o.step || 8))); let prev = null, b0 = null; const N = prof.slice(1).map((p, k) => { const a = p[0] - prof[k][0], b = p[1] - prof[k][1], l = Math.hypot(a, b) || 1; return [-b / l, a / l]; });
  const ring = (b, s) => { F(b, s); b.col(...(o.col || STONE)); b.mat(...(o.mat || [.8])); const d = dOf(s); b.env(W.hzS(s), 1, W.lampAt(s, d)); const R = []; let L = 0; for (let k = 0; k < prof.length - 1; k++) { const l = Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]); for (const j of [k, k + 1]) R.push(b.v(d + prof[j][0], prof[j][1], 0, N[k][0], N[k][1], 0, o.sleepers ? prof[j][0] : s, o.sleepers ? s : o.vy ? prof[j][1] : L + (j > k ? l : 0))); L += l; } return R; };
  const link = (b, p, c) => { for (let k = 0; k < prof.length - 1; k++) b.q(p[k * 2], c[k * 2], c[k * 2 + 1], p[k * 2 + 1]); };
  for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, b = W.mb(mat, Math.min(s, s1 - .1), o.view, o.len); if (b0 && b0 !== b) { link(b0, prev, ring(b0, s)); prev = ring(b, s); } else { const c = ring(b, s); if (prev) link(b, prev, c); prev = c; } b0 = b; }
}
const cst = d => () => d;
export function buildViaducts(W) {
  const yc = YT - 1.45, hp = 1.85, R = PITCH / 2 - hp;
  for (let k = 0; k < 19; k++) bay(W, PIER1 - (k + 1) * PITCH, PIER1 - k * PITCH, YT, yc, R, hp, D0, D1); bay(W, PIER1, PIER1 + PITCH, YT, yc, R, hp, D0, D1, { b: 1990 });
  for (let k = 0; k < 19; k++) bay(W, PIER2 + k * PITCH, PIER2 + (k + 1) * PITCH, YT, yc, R, hp, D2, D1); bay(W, PIER2 - PITCH, PIER2, YT, yc, R, hp, D2, D1, { a: 2045 });
  for (let k = 0; k <= 19; k++) { pier(W, PIER1 - k * PITCH, yc - R, hp, D0, D1); pier(W, PIER2 + k * PITCH, yc - R, hp, D2, D1); }
  // narrow express viaduct through the gap
  bay(W, PIER1, PIER1 + PITCH, YT, yc, R, hp, 7.2, D1, { a: 1990 }); bay(W, PIER1 + PITCH, PIER1 + 2 * PITCH, YT, yc, R, hp, 7.2, D1); bay(W, PIER1 + 2 * PITCH, PIER2, YT, yc, R, hp, 7.2, D1, { b: 2045 }); for (const k of [1, 2]) pier(W, PIER1 + k * PITCH, yc - R, hp, 7.2, D1);
  // abutments
  for (const [a, b, d0] of [[H.V1a - 6, PIER1 - 19 * PITCH, D0], [PIER2 + 19 * PITCH, H.V2b + 7, D2]]) { sweepAbs(W, 'mason', a, b, cst(0), [[d0, -26], [d0, YT]], { step: 5, view: 0, vy: true }); sweepAbs(W, 'mason', a, b, cst(0), [[D1, YT], [D1, -26]], { step: 5, view: 0, vy: true }); const m = F(W.mb('mason', a + 3, 0), a < 2000 ? b : a); m.col(...STONE).quad([d0, -26, 0], [D1, -26, 0], [D1, YT, 0], [d0, YT, 0], { n: [0, 0, a < 2000 ? 1 : -1], uv: [[0, -26], [22, -26], [22, YT], [0, YT]] }); }
  // cornice + parapet along both faces; the inner parapet of the narrow span is only a kerb
  const par = (s0, s1, d, sd, h) => { const P = [[.30, YT], [.30, YT + h], [.24, YT + h], [.24, YT + h + .16], [-.30, YT + h + .16], [-.30, YT + .02], [-.42, YT + .02], [-.42, YT - .34], [-.0, YT - .5]].map(([e, y]) => [-sd * e, y]); if (sd > 0) sweepAbs(W, 'mason', s0, s1, cst(d), P, { step: 8, view: 0, vy: true, col: [.19, .182, .168] }); else sweepAbs(W, 'mason', s0, s1, cst(d), P.reverse(), { step: 8, view: 0, vy: true, col: [.19, .182, .168] }); };
  par(H.V1a - 6, H.V2b + 7, D1, 1, 1.0); par(H.V1a - 6, 1990, D0, -1, 1.0); par(2045, H.V2b + 7, D2, -1, .95); par(1990, 2045, 7.2, -1, .42);
  // corbels under the cornice and pilaster strips over the piers
  for (const [a, b, d, sd] of [[H.V1a, H.V2b, D1, 1], [H.V1a, 1990, D0, -1], [2045, H.V2b, D2, -1]]) for (let s = a + 1; s < b; s += 2.2) { const m = F(W.mb('mason', s, 1), s); m.sun = W.hzS(s); m.col(.20, .19, .175).box(d - sd * .05, YT - .95, -.28, d + sd * .36, YT - .40, .28, sd > 0 ? 'xY' : 'XY', .7); }
  for (const [p0, dir, d0] of [[PIER1, -1, D0], [PIER2, 1, D2]]) for (let k = 0; k <= 19; k++) { const s = p0 + dir * k * PITCH, m = F(W.mb('mason', s, 0), s); m.sun = W.hzS(s); m.col(.185, .178, .164); for (const [d, sd] of [[d0, -1], [D1, 1]]) m.box(d - sd * .05, yc - R, -1.3, d + sd * .26, YT - .34, 1.3, (sd > 0 ? 'x' : 'X') + 'yY'); }
  // formation, ballast, rails
  const bed = (s0, s1, a, b) => sweepAbs(W, 'ballast', s0, s1, cst(0), [[a, T.Y_RAIL - .40], [b, T.Y_RAIL - .40]], { step: 12, view: 1.8, col: [.8, .8, .8, .25] });
  bed(H.V1a + 9, 1990, D0 + .28, D1 - .28); bed(1990, 2045, 7.5, D1 - .28); bed(2045, H.V2b + 7, D2 + .28, D1 - .28); bed(1398, H.V1a + 9, 7.6, 11.9); sweepAbs(W, 'ballast', H.V2b + 7, 2716, T.railD, [[-2.5, T.Y_RAIL - .55], [-2.0, T.Y_RAIL - .40], [2.4, T.Y_RAIL - .40], [3.2, T.Y_RAIL - .9]], { step: 6, view: 1.8, col: [.8, .8, .8, .25] });
  track(W, T.railD, 1390, 2716); track(W, cst(T.TANKER.d), 1486, 1990); track(W, cst(3.05), 1481, 1990); track(W, cst(-3.05), 1481, 1990);
  rampHead(W); railPortal(W); overhead(W); ramp2(W); torn(W); roadBridge(W);
}
/** concrete head of the loading ramp at s 1470..1480: the road runs level onto the wagon decks */
function rampHead(W) {
  const m = W.frame(W.mb('kit', 1479, 1.8), 1480, 0, 0, 0), y = T.DECK_Y - .012, w = 7.2; m.col(.19, .186, .178).mat(.75); m.box(-w, YT - .1, -14, w, y - .05, -.03, 'yY', .6); for (let i = -7; i < 7; i++) m.col(...(i & 1 ? [.55, .36, .03] : [.03, .03, .032])).quad([i * 1.02, y - .42, 0], [i * 1.02 + 1.02, y - .42, 0], [i * 1.02 + 1.02, y - .02, 0], [i * 1.02, y - .02, 0], { n: [0, 0, 1] });
  // buffer stops on the tanker track
  m.o = [T.at(1487).x, 0, T.at(1487).z]; const d = T.TANKER.d; m.col(.36, .04, .025).mat(.5).box(d - 1.25, T.Y_RAIL + .85, -.2, d + 1.25, T.Y_RAIL + 1.2, .1, ''); for (const k of [-.75, .75]) { m.col(.08, .08, .085).box(d + k - .08, T.Y_RAIL - .1, -.1, d + k + .08, T.Y_RAIL + .9, .06, 'y'); m.tube([d + k, T.Y_RAIL + .9, 0], [d + k, T.Y_RAIL - .1, -1.7], .07, .07, 4); m.tube([d + k * 1.1, T.Y_RAIL + 1.05, .1], [d + k * 1.1, T.Y_RAIL + 1.05, .45], .16, .16, 8, true); }
}
/** single-track portal the express disappears into, s 1398, left of the road */
function railPortal(W) {
  const s = 1398, m = F(W.mb('mason', s + 1, 0), s), c = T.RAIL_D, w = 1.84, y0 = T.Y_RAIL - .5, sp = T.Y_RAIL + 3.2, tp = T.Y_RAIL + 5.6, yt = T.Y_RAIL + 8.6, z = .0; m.sun = W.hzS(s + 12); m.col(...STONE); const A = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; A.push([c + w * Math.cos(a), sp + (tp - sp) * Math.sin(a)]); }
  const n = [0, 0, 1], q = (a, b, c2, d) => m.quad([...a, z], [...b, z], [...c2, z], [...d, z], { n, uv: [a, b, c2, d] }); q([c + w, y0], [c + 9, y0], [c + 9, yt - 1.6], [c + w, yt]); q([7.24, y0], [c - w, y0], [c - w, yt], [7.24, yt]); for (let i = 0; i < 10; i++) q(A[i], [A[i][0], yt], [A[i + 1][0], yt], A[i + 1]);
  m.col(.215, .205, .188); for (let i = 0; i < 10; i++) { const a = A[i], b = A[i + 1], g = p => [c + (p[0] - c) * 1.32, sp + (p[1] - sp) * 1.22], u = g(a), v = g(b); if (u[0] > 7.3 || v[0] > 7.3) m.quad([...a, z + .1], [Math.max(7.24, u[0]), u[1], z + .1], [Math.max(7.24, v[0]), v[1], z + .1], [...b, z + .1], { n, uv: [[0, i * .6], [.6, i * .6], [.6, i * .6 + .6], [0, i * .6 + .6]] }); }
  m.box(7.24, yt - .1, -.5, c + 5, yt + .45, .35, 'y'); m.col(.05, .048, .045); m.sun = .85; for (let i = 0; i < 10; i++) m.quad([...A[i], 0], [...A[i + 1], 0], [...A[i + 1], -14], [...A[i], -14], { n: [0, -1, 0], ao: [.5, .5, .02, .02] }); for (const k of [1, -1]) m.quad([c + k * w, y0, 0], [c + k * w, sp, 0], [c + k * w, sp, -14], [c + k * w, y0, -14], { n: [-k, 0, 0], ao: [.6, .5, .02, .02] }); m.col(0, 0, 0).quad([c - w, y0, -14], [c + w, y0, -14], [c + w, tp, -14], [c - w, tp, -14], { n: [0, 0, 1], ao: [0, 0, 0, 0] });
}
const wires = [];
function overhead(W) {
  const steel = [.20, .21, .22], yw = T.Y_RAIL + 5.5, wire = (a, b, r) => wires.push([a, b, r]);
  const pt = (s, d, y) => { const p = T.at(s); return [p.x + p.lx * d, y, p.z + p.lz * d]; };
  const cant = (m, d0, dir, y) => { m.tube([d0, y + 1.25, 0], [d0 - dir * 2.5, y + 1.05, 0], .035, .03, 4); m.tube([d0, y + .1, 0], [d0 - dir * 2.5, y + 1.05, 0], .03, .03, 4); m.tube([d0 - dir * .4, y + .3, 0], [d0 - dir * 2.7, y + .12, 0], .02, .02, 4); m.col(.30, .10, .05).tube([d0 - dir * .12, y + 1.24, 0], [d0 - dir * .42, y + 1.21, 0], .075, .075, 6); m.tube([d0 - dir * .12, y + .14, 0], [d0 - dir * .40, y + .24, 0], .075, .075, 6); m.col(...steel); };
  const S = []; for (let k = 18; k >= 1; k -= 2) S.push(PIER1 - k * PITCH + 0); S.push(PIER1 + PITCH - 13); for (let k = 2; k <= 20; k += 2) S.push(PIER2 + k * PITCH - 6); S.push(2700); S.unshift(1412, 1455);
  for (const s of S) { const gan = s > 1480 && s < 1960, dl = T.railD(s) + 2.75, m = F(W.mb('kit', s, 1.8), s); m.env(W.hzS(s), 1); m.col(...steel).mat(.5, 1);
    const mast = (d, h) => { for (const [x, z] of [[-.11, -.11], [.11, -.11], [-.11, .11], [.11, .11]]) m.tube([d + x, YT - .2, z], [d + x * .7, T.Y_RAIL + h, z * .7], .028, .024, 3); for (let y = 0; y < h; y += 1.1) { const a = y & 1 ? 1 : -1; m.tube([d - .11 * a, T.Y_RAIL + y, -.11], [d + .11 * a, T.Y_RAIL + y + 1.1, -.11], .014, .014, 3); m.tube([d - .11 * a, T.Y_RAIL + y, .11], [d + .11 * a, T.Y_RAIL + y + 1.1, .11], .014, .014, 3); } m.box(d - .3, YT - .3, -.3, d + .3, YT + .35, .3, 'y'); };
    if (gan) { mast(dl, 8.7); mast(-10.6, 8.7); for (const [y, z] of [[7.9, -.2], [7.9, .2], [8.6, 0]]) m.tube([-10.6, T.Y_RAIL + y, z], [dl, T.Y_RAIL + y, z], .04, .04, 4); for (let x = -10.4; x < dl - .5; x += 1.4) { m.tube([x, T.Y_RAIL + 7.9, -.2], [x + .7, T.Y_RAIL + 8.6, 0], .016, .016, 3); m.tube([x + .7, T.Y_RAIL + 8.6, 0], [x + 1.4, T.Y_RAIL + 7.9, .2], .016, .016, 3); } cant(m, -10.6, -1, yw - 0); } else mast(dl, 7.2); cant(m, dl, 1, yw); }
  const run = (L, dOf) => { for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], n = 6; for (let k = 0; k < n; k++) { const u = k / n, v = (k + 1) / n, su = a + (b - a) * u, sv = a + (b - a) * v, sag = x => yw + 1.0 - (b - a > 40 ? .85 : .3) * 4 * x * (1 - x) * .9; wire(pt(su, dOf(su) + .1, yw), pt(sv, dOf(sv) + .1, yw), .010); wire(pt(su, dOf(su) + .1, sag(u)), pt(sv, dOf(sv) + .1, sag(v)), .009); if (k) wire(pt(su, dOf(su) + .1, yw), pt(su, dOf(su) + .1, sag(u)), .005); } } };
  run([1398, ...S.slice(0), 2716], T.railD); run(S.filter(s => s > 1480 && s < 1960), cst(T.TANKER.d)); wireMesh(W);
}
function wireMesh(W) {   // ribbons, widened in the vertex shader; one mesh per ~330 m
  const G = new Map(); for (const w of wires) { const k = Math.floor(w[0][2] / 640); if (!G.has(k)) G.set(k, []); G.get(k).push(w); }
  for (const L of G.values()) { const P = [], C = [], A = [], I = []; for (const [a, b, r] of L) { const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...t), i = P.length / 3; for (const [p, k] of [[a, 0], [a, 1], [b, 0], [b, 1]]) { P.push(...p); C.push(.03, .032, .035, k); A.push(t[0] / l, t[1] / l, t[2] / l, r); } I.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aux', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, W.mats.wire); m.name = 'wires'; m.renderOrder = 5; W.add(m, 1.3); }
}
/** end wall of the platform after the second ramp: 3.4 m retaining wall with a steel lip */
function ramp2(W) {
  // back wall of the express hood: closes the gallery against the rock
  { const m = F(W.mb('mason', H.HOOD_B, 0), H.HOOD_B); m.sun = W.hzS(2760); m.col(...STONE).box(8.62, T.Y_RAIL - 4.6, -.75, 17.95, T.Y_RAIL + 9.05, .75, 'y'); }
  const r = T.at(2699.98), m = F(W.mb('mason', 2699, 0), 2700), yl = T.PLATE_Y, yb = T.at(2700.2).y - .8; m.sun = W.hzS(2712); m.col(...STONE); const L = -7.1, R = T.railD(2700) - 2.2, z = -.02; m.quad([L, yb, z], [R, yb, z], [R, yl - .45, z], [L, yl - .45, z], { n: [0, 0, 1], uv: [[L, yb], [R, yb], [R, yl], [L, yl]] }); m.quad([L, yb, z], [L, yb, -4], [L, yl - .3, -4], [L, yl - .3, z], { n: [-1, 0, 0] });
  const k = F(W.mb('kit', 2699, 1.8), 2700), y1 = T.height(2700, 0); k.sun = m.sun; k.col(.19, .186, .178).mat(.7).quad([-6.8, yl - .45, 0], [6.8, yl - .45, 0], [6.8, y1 - .16, 0], [-6.8, y1 - .16, 0], { n: [0, 0, 1] }); for (let i = 0; i < 16; i++) k.col(...(i & 1 ? [.55, .36, .03] : [.03, .03, .032])).quad([-6.8 + i * .85, y1 - .30, .012], [-5.95 + i * .85, y1 - .30, .012], [-5.95 + i * .85, y1 - .015, .012], [-6.8 + i * .85, y1 - .015, .012], { n: [0, 0, 1] });
  for (const sd of [1, -1]) for (let i = 0; i < 6; i++) { const s0 = 2682 + i * 3, a = T.ramp(s0 + .001), b = T.ramp(s0 + 3); F(k, 2700); const z0 = s0 - 2700, z1 = z0 + 3, x = sd * 6.8; k.col(.19, .186, .178).quad([x, yl - .3, z0], [x, yl - .3, z1], [x, yl + b, z1], [x, yl + a, z0], { n: [sd, 0, 0] }); }
}
/** ragged masonry, bent rails and hanging bars at both ends of the gap; shown only once the span is gone (update in index.js) */
export let tornMesh = null;
function torn(W) {
  const r = H.rng(41), yc = YT - 1.45, hp = 1.85, R = PITCH / 2 - hp, keep = W.B; W.B = new Map(); const b = W.mb('mason', 1990, 0), k = W.mb('kit', 1990, 0);
  for (const [s, dir, p0, d0] of [[1990, 1, PIER1, D0], [2045, -1, PIER2, D2]]) { const sc = p0 + dir * PITCH / 2, yi = q => yc - R + R * Math.sqrt(Math.max(0, 1 - ((q - sc) / R) ** 2)); b.sun = k.sun = W.hzS(s);
    for (let d = d0; d < 6.9; d += 1.15) for (let y = yi(s) + .1; y < YT - .2; y += .62) { const l = .25 + 2.3 * r() ** 2.2, top = Math.min(YT - .06, y + .62), z1 = Math.min(l, 3); if (r() < .12) continue; F(b, s); const v = .75 + .5 * r(); b.col(.20 * v, .19 * v, .172 * v).box(d + .02 + (y * 1.6 % 1) * .5, Math.max(y, yi(s + dir * z1) + .02), -dir * .6, Math.min(6.9, d + 1.12 + (y * 1.6 % 1) * .5), top, dir * z1, dir > 0 ? 'z' : 'Z', .7); }
    // crumbled fill
    for (let i = 0; i < 26; i++) { const d = d0 + .6 + r() * (6 - d0), q = .15 + .35 * r(), z = dir * (r() * 1.6 - .5), y = YT + .02; F(b, s); b.col(.12, .115, .105).box(d - q, y - .1, z - q, d + q, y + q * .9, z + q, 'y', .6); }
    // rails: straight to the edge, then bent down and sideways
    F(k, s); for (const [d, bend] of [[T.TANKER.d - .75, .8], [T.TANKER.d + .75, 1.2], [-3.8, 1], [-2.3, 1.5], [2.3, .9], [3.8, 1.35]]) { if (s > 2000 && d < -8) continue; let p = [d, T.Y_RAIL - .12, -dir * .3]; const side = (r() - .5) * 1.4; for (let i = 1; i <= 7; i++) { const u = i / 7, n = [d + side * u * u * 2, T.Y_RAIL - .12 - 3.4 * bend * u * u * u, dir * (u * (3.6 + bend) - .9 * u * u)]; k.col(.12, .075, .05).mat(.45, 1).tube(p, n, .062, .062, 4, i === 7); p = n; } }
    // reinforcing bars and cables out of the broken slab
    for (let i = 0; i < 34; i++) { const d = d0 + .5 + r() * (6.2 - d0), y = yi(s) + .3 + r() * (YT - yi(s) - .5), L = .6 + 2.4 * r(), dr = .3 + 1.9 * r(), sw = (r() - .5) * 1.2; let p = [d, y, 0]; k.col(.10, .052, .03).mat(.7); for (let j = 1; j <= 3; j++) { const u = j / 3, n = [d + sw * u * u, y - dr * u * u, dir * L * (u - .25 * u * u)]; k.tube(p, n, .016, .014, 3); p = n; } }
    for (let i = 0; i < 3; i++) { const d = -6 + i * 5 + r() * 2; let p = [d, YT - .1, dir * .1]; k.col(.02, .02, .022).mat(.6); for (let j = 1; j <= 5; j++) { const u = j / 5, n = [d + Math.sin(u * 3 + i) * .4, YT - .1 - (5 + 4 * i) * u, dir * (.9 * Math.sin(u * 2))]; k.tube(p, n, .035, .035, 4); p = n; } } }
  const g = new THREE.Group(); g.name = 'torn'; g.visible = false; for (const q of [b, k]) { const m = new THREE.Mesh(q.geo(), W.mats[q === b ? 'mason' : 'kit']); m.matrixAutoUpdate = false; g.add(m); } W.group.add(g); tornMesh = g; W.B = keep;
}
/** the old road bridge: ten low arches, cutwaters, refuges and parapets */
function roadBridge(W) {
  const a = T.BRIDGE.a, b = T.BRIDGE.b, n = 10, P = (b - a) / n, yd = T.at(a + 60).y, yt = yd - .28, w = T.at(4000).hw + 1.2, D = w + .5, hp = 1.75, yc = yt - 1.0, rise = 6.6;
  for (let i = 0; i < n; i++) bay(W, a + i * P, a + (i + 1) * P, yt, yc, rise, hp, -D, D, { n: 12, ring: .62 });
  for (let i = 1; i < n; i++) { const s = a + i * P; pier(W, s, yc - rise, hp, -D, D, { bk: 1 / 60 }); const m = F(W.mb('mason', s, 0), s), y0 = H.LAKE - 7, y1 = yc - rise + 2.6; m.sun = W.hzS(s); m.col(.18, .172, .158); for (const sd of [1, -1]) { const A = [sd * D, 0], tip = [sd * (D + 2.3), 0]; for (const z of [1, -1]) { m.quad([sd * D, y0, z * hp], [tip[0], y0, 0], [tip[0], y1 - .8, 0], [sd * D, y1, z * hp], { n: [sd * .6, 0, z * .8], uv: [[0, y0], [2.9, y0], [2.9, y1 - .8], [0, y1]], ao: [.6, .6, 1, 1] }); } m.quad([sd * D, y1, hp], [tip[0], y1 - .8, 0], [sd * D, y1, -hp], [sd * D, y1 + 1.6, 0], { n: [sd * .7, .7, 0] }); m.box(sd * (D - .05), yc - rise + 1, -1.05, sd * (D + .30), yt + .1, 1.05, (sd > 0 ? 'x' : 'X') + 'yY'); } }
  for (const sd of [1, -1]) { sweep(W, 'mason', a - 6, b + 6, sd, [[0, -.12], [0, .86], [-.03, .86], [-.03, 1.04], [.56, 1.04], [.56, .86], [.50, .86], [.50, .0], [.72, -.06], [.72, -.42], [.50, -.55]], { view: 0, step: 7, vy: true, col: [.185, .177, .163] }); }
  for (const [s, dir] of [[a, -1], [b, 1]]) for (const sd of [1, -1]) sweepAbs(W, 'mason', Math.min(s, s + dir * 10), Math.max(s, s + dir * 10), cst(sd * D), sd > 0 ? [[0, yt], [0, yt - 12]] : [[0, yt - 12], [0, yt]], { step: 5, view: 0, vy: true });
}
