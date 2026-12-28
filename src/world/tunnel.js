// Road tunnel: lined bore with ribs, cable trays, lamp pairs every 16 m (light baked per vertex) and two masonry portals.
import * as T from '../track.js';
import * as H from './height.js';
import { tunLight, TUN0, TSTEP } from './road.js';
import { sweep } from './furniture.js';
const A = H.TA, B = H.TB, SPR = 3.5, TOP = 7.35;
/** bore outline as [d, y]: wall (vertical at hw+1.2), springing 3.5 m, crown 7.35 m */
const outline = w => { const p = [[w, -.05], [w, 1.2], [w, 2.4], [w, SPR]]; for (let i = 1; i < 10; i++) { const a = i / 10 * Math.PI; p.push([w * Math.cos(a), SPR + (TOP - SPR) * Math.sin(a) ** .92]); } p.push([-w, SPR], [-w, 2.4], [-w, 1.2], [-w, -.05]); return p; };
const STONE = [.175, .168, .156];
export function buildTunnel(W) {
  const hwAt = s => T.at(s).hw + 1.2;
  for (let c = 0; c < 2; c++) {                                     // lining
    const s0 = A + (B - A) * c / 2, s1 = A + (B - A) * (c + 1) / 2, n = Math.round((s1 - s0) / 3.2), b = W.mb('bore', (s0 + s1) / 2, .8, 210); let prev = null; b.mat(.8);
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, w = hwAt(s), O = outline(w), cur = []; W.frame(b, s); const bk = T.at(s).bank, day = Math.max(Math.exp(-(s - A) / 11), Math.exp(-(B - s) / 11)); let L = 0;
      for (let k = 0; k < O.length; k++) { const [d, y] = O[k], pv = O[Math.max(0, k - 1)], nx = O[Math.min(O.length - 1, k + 1)], tx = nx[0] - pv[0], ty = nx[1] - pv[1], l = Math.hypot(tx, ty) || 1; if (k) L += Math.hypot(d - pv[0], y - pv[1]); const tile = y < 2.45 ? .0 : .0; b.col(...(y < 2.5 ? [.30, .29, .265] : [.20, .19, .175]), y < 2.5 ? 1 : .75 + tile); b.lamp = tunLight(s, d * .97, y); b.sun = day * .85; cur.push(b.v(d, y - d * bk * (y < 1 ? 1 : 0), 0, -ty / l, tx / l, 0, s, L)); }
      if (prev) for (let k = 0; k < O.length - 1; k++) b.q(prev[k], cur[k], cur[k + 1], prev[k + 1]); prev = cur; } }
  // ribs every 8 m, dado band, cable trays, emergency niches
  for (let s = A + 4; s < B - 2; s += 8) { const w = hwAt(s), O = outline(w), b = W.frame(W.mb('bore', s, .8, 210), s), z = .30, dp = .16; b.col(.17, .16, .15, .85); for (let k = 3; k < O.length - 4; k++) { const p = O[k], q = O[k + 1], In = (e) => { const f = 1 - dp / Math.hypot(e[0], e[1] - SPR + 3); return [e[0] * (Math.abs(e[0]) > w - .01 ? 1 - .02 : f), SPR + (e[1] - SPR) * f]; }, pi = In(p), qi = In(q), lt = y => tunLight(s, p[0] * .9, y), nx = -(p[0] + q[0]) / 2, ny = -((p[1] + q[1]) / 2 - 2), l = Math.hypot(nx, ny); b.lamp = lt((p[1] + q[1]) / 2);
      b.quad([pi[0], pi[1], -z], [qi[0], qi[1], -z], [qi[0], qi[1], z], [pi[0], pi[1], z], { n: [nx / l, ny / l, 0] }); b.quad([p[0], p[1], -z], [q[0], q[1], -z], [qi[0], qi[1], -z], [pi[0], pi[1], -z], { n: [0, 0, -1] }); b.quad([pi[0], pi[1], z], [qi[0], qi[1], z], [q[0], q[1], z], [p[0], p[1], z], { n: [0, 0, 1] }); } }
  for (const sd of [1, -1]) { const opt = (y) => ({ mat: [.7], view: 1, step: 6, len: 100 }); for (const [y, h, e, c] of [[.0, .95, .0, [.36, .345, .31, 1]], [2.92, .10, -.085, [.06, .06, .062, 1]], [3.12, .06, -.07, [.10, .055, .03, 1]]]) tsweep(W, sd, y, h, e, c); }
  // lamps: housing + tube, pairs at d = +-2.9
  for (let s = TUN0; s < B - 2; s += TSTEP) for (const d of [2.9, -2.9]) { const w = hwAt(s), y = SPR + (TOP - SPR) * Math.sqrt(1 - (d / w) ** 2) - .12, g = W.frame(W.mb('glow', s, 1, 700), s, 0, 0), m = W.frame(W.mb('kit', s, .8), s, 0, 0); g.col(1, .92, .80); g.w = .1; g.quad([d - .13, y - .16, -.75], [d + .13, y - .16, -.75], [d + .13, y - .16, .75], [d - .13, y - .16, .75], { n: [0, -1, 0] }); m.sun = .85; m.ao = .5; m.col(.09, .09, .095).mat(.6).box(d - .18, y - .15, -.85, d + .18, y + .06, .85, 'y'); }
  portal(W, A, -1); portal(W, B, 1);
  // exit signs and emergency boxes: small green lights on the walls
  for (let s = A + 40; s < B - 30; s += 64) for (const sd of [1, -1]) { const w = hwAt(s), g = W.frame(W.mb('glow', s, 1, 700), s, 0, 0); g.col(.05, .55, .22); g.w = .1; const x = sd * (w - .04); g.quad(...(sd > 0 ? [[x, 1.55, .3], [x, 1.55, -.3], [x, 1.85, -.3], [x, 1.85, .3]] : [[x, 1.55, -.3], [x, 1.55, .3], [x, 1.85, .3], [x, 1.85, -.3]])); }
}
function tsweep(W, sd, y, h, e, c) { // thin shelf along the tunnel wall with baked lamp light
  let prev = null, b0 = null; for (let s = A + .5; s < B - .4; s += 5.35) { const w = T.at(s).hw + 1.2, b = W.mb('bore', s, .8, 210); const ring = m => { W.frame(m, s); m.col(...c); m.mat(.7); m.lamp = tunLight(s, sd * w * .96, y + h); m.sun = 0; const X = sd * (w + e - (e < 0 ? 0 : .06)), o = []; const pts = [[X, y], [X, y + h], [sd * w, y + h]]; o.push(m.v(...pts[0], 0, -sd, 0, 0, s, 0), m.v(...pts[1], 0, -sd, 0, 0, s, h), m.v(...pts[1], 0, 0, 1, 0, s, 0), m.v(...pts[2], 0, 0, 1, 0, s, .1), m.v(...pts[0], 0, 0, -1, 0, s, 0), m.v(sd * w, y, 0, 0, -1, 0, s, .1)); return o; };
    if (b0 && b0 !== b && prev) { const c2 = ring(b0); lk(b0, prev, c2); prev = ring(b); b0 = b; continue; } const cur = ring(b); if (prev) lk(b, prev, cur); prev = cur; b0 = b; }
  function lk(b, p, c) { for (let k = 0; k < 6; k += 2) { const f = (k === 4) !== (sd > 0); if (f) b.q(p[k], c[k], c[k + 1], p[k + 1]); else b.q(c[k], p[k], p[k + 1], c[k + 1]); } }
}
function portal(W, s, dir) { // dir -1: seen when driving in, +1: seen when looking back
  const r = T.at(s + dir * .02), w = r.hw + 1.2, b = W.frame(W.mb('mason', s + dir, 2.6), s, 0), O = outline(w), z = dir * .55, HH = 11.4, WW = 17; b.col(...STONE); b.env(W.hzS(s - 12), .95); if (dir > 0) b.sun = W.hzS(s + 20);
  const F = (pts, n) => { const v = pts.map(p => b.v(p[0], p[1], p[2], ...n, p[0], p[1], p[3] ?? 1)); if (dir > 0) v.reverse(); for (let i = 1; i < v.length - 1; i++) b.I.push(v[0], v[i], v[i + 1]); }, top = x => HH - Math.max(0, Math.abs(x) - 10.5) * .55;
  const n = [0, 0, dir], ring = .75, OO = O.slice(3, -3).map(([d, y]) => { const f = Math.hypot(d, y - SPR + 2.2); return [d + d / f * ring, y + (y - SPR + 2.2) / f * ring * .8]; }), IN = O.slice(3, -3);
  // front wall with the opening: strips from the arch ring up to the parapet, then the two wings
  F([[WW, -1, z], [WW, top(WW), z], [w + ring, top(w + ring), z], [w + ring, -1, z]].reverse(), n); F([[-w - ring, -1, z], [-w - ring, top(w), z], [-WW, top(WW), z], [-WW, -1, z]].reverse(), n);
  for (let k = 0; k < OO.length - 1; k++) { const p = OO[k], q = OO[k + 1], X = k ? p[0] : w + ring, X2 = k === OO.length - 2 ? -w - ring : q[0]; F([[X, p[1], z], [X, HH, z], [X2, HH, z], [X2, q[1], z]].reverse(), n); }
  // voussoir ring, proud of the wall, uv turned so that the stones are radial
  const zr = z + dir * .14; b.col(.215, .205, .188); let L = 0; for (let k = 0; k < OO.length - 1; k++) { const a = OO[k], c = OO[k + 1], p = IN[k], q = IN[k + 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]); const V = (P, u, v) => b.v(P[0], P[1], zr, ...n, u, v), v = [V(p, 0, L), V(a, ring, L), V(c, ring, L + l), V(q, 0, L + l)]; if (dir > 0) b.q(...v); else b.q(v[3], v[2], v[1], v[0]); // reveal
    const R = [b.v(p[0], p[1], zr, -p[0] / w, -.4, 0, 0, L), b.v(q[0], q[1], zr, -q[0] / w, -.4, 0, 0, L + l), b.v(q[0], q[1], 0, -q[0] / w, -.4, 0, .7, L + l, .4), b.v(p[0], p[1], 0, -p[0] / w, -.4, 0, .7, L, .4)]; if (dir > 0) b.q(...R); else b.q(R[3], R[2], R[1], R[0]); const T1 = [b.v(a[0], a[1], zr, 0, 1, 0, 0, L), b.v(a[0], a[1], z, 0, 1, 0, .2, L), b.v(c[0], c[1], z, 0, 1, 0, .2, L + l), b.v(c[0], c[1], zr, 0, 1, 0, 0, L + l)]; if (dir > 0) b.q(...T1); else b.q(T1[3], T1[2], T1[1], T1[0]); L += l; }
  for (const sd of [1, -1]) { const x0 = sd * (w), x1 = sd * (w + ring); b.box(x0, -.2, z - .55 * dir, x1, SPR, zr, 'yY'); b.col(.19, .182, .168); b.box(sd * (w + 1.6), -.5, z - dir * .1, sd * (w + 3.3), HH - .7, z + dir * .42, 'yY'); b.box(sd * (w + 1.45), HH - .7, z - dir * .1, sd * (w + 3.45), HH + .9, z + dir * .58, 'y'); b.col(.215, .205, .188); }
  // cornice, parapet, keystone plate, wing returns
  b.box(-w - 1.5, HH - .55, z - dir * .3, w + 1.5, HH - .15, z + dir * .34, ''); b.box(-w - 1.5, HH - .15, z - dir * .8, w + 1.5, HH + .55, z + dir * .1, 'y'); b.box(-.55, TOP - .1, z, .55, TOP + 1.35, z + dir * .42, 'z'); for (const sd of [1, -1]) b.box(sd * (w + 3.4), top(WW) - .3, z - dir * .5, sd * WW, top(WW) + .02 + 0, z + dir * .12, 'y');
  const m = W.frame(W.mb('kit', s + dir, 1.4), s, 0); m.sun = b.sun; m.col(.03, .045, .06).mat(.4).box(-2.6, HH - 2.35, z, 2.6, HH - 1.25, z + dir * .1, ''); m.col(.55, .53, .47); for (let i = -4; i <= 4; i++) { const x = i * .52, k = Math.abs(i * 7 % 3); m.box(x - .16, HH - 2.05, z, x + .16, HH - 1.55, z + dir * .115, ''); m.col(.03, .045, .06); if (k !== 1) m.box(x - .07, HH - 1.95, z, x + .07, HH - 1.65, z + dir * .12, ''); m.col(.55, .53, .47); }
}
