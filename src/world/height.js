// Terrain height model. No three.js here, runs in node. macro() = art-directed landforms around the route, then two rounds of droplet erosion
// (32 m grid for the ranges, 8 m grid around the route), then engineered() cuts the road bench, tunnel cover, railway formation and river beds.
import * as T from '../track.js';
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, f) => a + (b - a) * f, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); }, smax = (a, b, k) => -smin(-a, -b, k);
// ---- noise ----
const P = new Uint8Array(1024), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = rng(7), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 1024; i++) P[i] = a[i & 255]; for (let i = 0; i < 256; i++) { const w = i / 256 * 6.28318; GX[i] = Math.cos(w); GY[i] = Math.sin(w); } }
/** gradient noise, about -1..1 */
export function gn(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), I = i & 255, J = j & 255, a = P[P[I] + J], b = P[P[I + 1] + J], c = P[P[I] + J + 1], d = P[P[I + 1] + J + 1];
  const p = GX[a] * f + GY[a] * g, q = GX[b] * (f - 1) + GY[b] * g, r = GX[c] * f + GY[c] * (g - 1), s = GX[d] * (f - 1) + GY[d] * (g - 1), k = p + (q - p) * u; return (k + (r + (s - r) * u - k) * v) * 1.5;
}
export function fbm(x, y, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * gn(x, y); const t = 1.6 * x + 1.2 * y + 7.3; y = -1.2 * x + 1.6 * y + 3.1; x = t; a *= .5; } return s; }
export function ridged(x, y, o = 4) { let s = 0, a = .5, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(gn(x, y)); n *= n; s += a * n * w; w = clamp(n * 1.4); const t = 1.6 * x + 1.2 * y + 7.3; y = -1.2 * x + 1.6 * y + 3.1; x = t; a *= .5; } return s; }
export const vn = (x, y) => clamp(gn(x, y) * .5 + .5);
// ---- route helpers: envelope of the route per z, blurred road height ----
const EZ0 = -1400, EDZ = 8, EN = 900, XA = new Float32Array(EN), XB = new Float32Array(EN);
{
  XA.fill(1e9); XB.fill(-1e9); for (let i = 0; i < T.N; i += 4) { const k = Math.round((T.Z[i] - EZ0) / EDZ); for (let j = k - 2; j <= k + 2; j++) { XA[j] = Math.min(XA[j], T.X[i]); XB[j] = Math.max(XB[j], T.X[i]); } }
  let a = 0; while (XA[a] > 1e8) a++; let b = EN - 1; while (XA[b] > 1e8) b--; for (let i = 0; i < EN; i++) { if (i < a) { XA[i] = XA[a]; XB[i] = XB[a]; } if (i > b) { XA[i] = XA[b]; XB[i] = XB[b]; } }
  for (const A of [XA, XB]) for (let q = 0; q < 3; q++) { const o = A.slice(); for (let i = 5; i < EN - 5; i++) { let s = 0; for (let j = -5; j <= 5; j++) s += o[i + j]; A[i] = s / 11; } }
}
const tab = (A, z) => { const u = clamp((z - EZ0) / EDZ, 0, EN - 1.001), i = u | 0; return A[i] + (A[i + 1] - A[i]) * (u - i); };
export const xMin = z => tab(XA, z), xMax = z => tab(XB, z);
const BD = 32, BX = -1088, BZ = -704, BNX = 69, BNZ = 176, BH = new Float32Array(BNX * BNZ);   // inverse-distance blend of the road heights
{ const S = []; for (let i = 0; i < T.N; i += 20) S.push(T.X[i], T.Z[i], Math.min(T.Y[i], 2.6)); for (let j = 0, k = 0; j < BNZ; j++) for (let i = 0; i < BNX; i++, k++) { const x = BX + i * BD, z = BZ + j * BD; let a = 0, b = 0; for (let q = 0; q < S.length; q += 3) { const d = (S[q] - x) ** 2 + (S[q + 1] - z) ** 2 + 900, w = 1 / (d * d); a += w; b += w * S[q + 2]; } BH[k] = b / a; } }
const bil = (A, n, m, u, v) => { u = clamp(u, 0, n - 1.001); v = clamp(v, 0, m - 1.001); const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * n + i; return (A[k] * (1 - f) + A[k + 1] * f) * (1 - g) + (A[k + n] * (1 - f) + A[k + n + 1] * f) * g; };
const baseH = (x, z) => bil(BH, BNX, BNZ, (x - BX) / BD, (z - BZ) / BD);
// ---- water ----
export const LAKE = -52, GX0 = 1925;                                                              // lake level, z of the gorge axis at the viaduct
export const riverZ = x => GX0 + 46 * Math.sin(x / 150 + .9) + 24 * Math.sin(x / 61 + 2.2) + (x < -260 ? (x + 260) * .10 : 0);   // river on the floor of the deep gorge
export const riverY = x => -122 + .055 * Math.max(0, x + 20) + .010 * Math.min(0, x + 20);
export const brookZ = x => 3556 + 15 * Math.sin(x / 47 + 5.6) * sst(-225, -120, x) + .10 * Math.max(0, x + 120);                                            // river under the stone bridge
export const brookY = x => LAKE + .05 * Math.max(0, x + 165) + 17 * sst(-92, -86, x) + .06 * Math.max(0, x + 60);
const outX = z => -640 + 55 * Math.sin(z / 230 + 1) + 22 * Math.sin(z / 84);                                                           // lake outlet running south to the gorge
export const outletX = outX, outletY = z => mix(-125.5, LAKE - .4, sst(2050, 3330, z));
// ---- landforms ----
const PEAKS = [[560, 6750, 1650, 1750], [-820, 6500, 1250, 1500], [1750, 5300, 1300, 1500], [2050, 3300, 1150, 1500], [1500, 1750, 880, 1050], [1450, 350, 820, 1000], [2900, 900, 1300, 1700], [-2900, 4700, 980, 1500], [-3300, 2700, 760, 1500], [-3000, 900, 640, 1500], [-1300, 5250, 620, 900], [-4700, 3700, 1300, 2000], [-4600, 1500, 900, 2000], [300, -1500, 620, 1200], [-1500, -2300, 520, 1500], [3600, 4600, 1500, 1900]];
const RISE = (e, k) => 560 * (1 - Math.exp(-Math.max(0, e) * k / 560));
export function macro(x, z, rd = 1e4) {
  const wx = 34 * gn(x / 210, z / 210) + 13 * gn(x / 74 + 9, z / 74), wz = 34 * gn(x / 230 + 40, z / 230 + 17), b0 = baseH(x, z), ex = Math.min(x - xMax(z), rd - 7), wq = Math.min(xMin(z) - x, rd - 7), far = sst(30, 260, Math.max(ex, wq)), ee = ex + wx * far, ew = wq + wz * far;
  const yard = sst(-190, -120, z) * (1 - sst(190, 236, z)), lake = sst(3330, 3480, z), end = sst(3690, 3830, z), pass = sst(2520, 2650, z) * (1 - lake);
  // east: mountain flank
  const e0 = 7 + 46 * yard + 22 * pass + 60 * sst(3560, 3760, z) + 215 * end, ke = .74 + .30 * gn(z / 330 + 3, x / 900) - .24 * pass - .28 * end; let h = b0 + RISE(ee - e0, ke);
  h += (end * .035 + pass * .10) * Math.max(0, Math.min(ex, e0)) + 7 * sst(6, 60, ee - e0) * gn(x / 46, z / 46);
  // west: fall to the valley floor / lake
  const V = mix(mix(-117, -45, sst(2420, 3260, z)), -74, sst(3370, 3440, z)), w0 = 5 + 47 * yard + 20 * pass + 14 * lake + 14 * end, wl = mix(mix(235, 300, pass), 95, lake) * (1 + .25 * gn(z / 160, 4)), t = clamp((ew - w0) / wl), pr = 1 - (1 - t) ** (2.3 - .5 * pass);
  h -= Math.max(0, b0 - V) * pr;
  const fl = sst(wl * .8, wl * 1.6, ew - w0); h += fl * (9 * gn(x / 120, z / 120) + 4);
  // spur over the tunnel
  const sp = sst(212, 318, z + wz * .25) * (1 - sst(548, 662, z + wz * .25)) * sst(-265, -20, x + wx); h += sp * (74 + 16 * gn(x / 90, z / 90));
  // ranges
  const eF = ee - e0 - 60, wF = ew - 760, nF = z - 4950 - .15 * Math.max(0, -x - 300), sF = -210 - z, m = Math.max(sst(80, 1500, eF), sst(0, 1500, wF), sst(0, 1300, nF), sst(0, 1300, sF));
  if (wF > 0) h += RISE(wF, .42) * .62; if (nF > 0) h += RISE(nF, .5) * .9 * (1 - .5 * sst(0, 900, ex)); if (sF > 0) h += RISE(sF, .62) * .8;
  if (m > 0) { const r = ridged(x / 1500 + 3.1, z / 1500 + 1.7, 5), r2 = ridged(x / 520, z / 520 + 5, 4); let p = 0; for (const [px, pz, ph, pr] of PEAKS) { const dx = x - px, dz = z - pz, d = Math.sqrt(dx * dx + dz * dz); if (d < pr) { const q = 1 - d / pr, a = Math.atan2(dz, dx); p = Math.max(p, ph * Math.pow(q, 1.12) * (1 + .16 * Math.sin(a * 3 + px) * sst(0, .4, 1 - q))); } }
    const sw = 1 - .55 * sst(.2, .95, (-x * .788 + (1800 - z) * .616) / (Math.hypot(x, z - 1800) + 1)); const r3 = ridged(x / 230 + 7, z / 230, 3), mm = m * sst(0, .5, m); h += m * (340 * (r - .35) + 150 * (r2 - .4)) * sw; h = smax(h, p * (.52 + .85 * r) * m + 20 * m, 70) + mm * ((r2 - .42) * (90 + .22 * p) + (r3 - .42) * (46 + .09 * p)) * sw; }
  // the deep gorge under the viaducts
  const gz = GX0 + (x > 60 ? (x - 60) * .10 : 0), inner = sst(30, 190, Math.abs(x + 60)), wS = mix(1, .50, sst(40, 900, x)) * (1 + .35 * sst(-140, -520, x)), dz = z - gz + (28 * gn(x / 170, z / 170) + 10 * gn(x / 60, z / 60)) * mix(.35, 1, inner), g = Math.abs(dz) / wS;
  if (g < 1300) { const A = g < 150 ? 5 * (g / 150) ** 2 : g < 330 ? 5 + 23 * ((g - 150) / 180) ** 1.6 : g < 470 ? 28 + 58 * ((g - 330) / 140) ** 1.25 : g < 560 ? 86 + 78 * (g - 470) / 90 : 164 + (g - 560) * 1.1 + .0035 * (g - 560) ** 2, fy = riverY(x) + 6 + .06 * Math.max(0, x - 350); h = smin(h, fy + A + 3 * gn(x / 40, z / 40) * sst(20, 80, g), 14); }
  // the ravine under the stone bridge
  if (z > 3300 && z < 4100 && x > -520 && x < 900) { const g2 = Math.abs(z - brookZ(x) + 6 * gn(x / 34, z / 34)), nr = sst(-215, -110, x), hw = mix(46, 13, nr), a = Math.max(0, g2 - hw), A = a < 45 ? a * mix(.20, 1.25, nr) : a * mix(.20, 1.25, nr) + (a - 45) * .4; h = smin(h, brookY(x) - 4 + A, mix(3, 8, nr)); }
  // lake bed shelves
  return h;
}
// ---- droplet erosion on a regular grid (heights in cells) ----
export function erode(H, n, m, cell, drops, seed, { life = 34, inertia = .06, cap = 5, er = .32, dep = .22, mask } = {}) {
  const r = rng(seed), F = new Float32Array(n * m), ik = 1 / cell;
  for (let q = 0; q < drops; q++) {
    let x = 2 + r() * (n - 5), y = 2 + r() * (m - 5), dx = 0, dy = 0, v = 1, w = 1, sed = 0;
    for (let l = 0; l < life; l++) {
      const i = x | 0, j = y | 0, f = x - i, g = y - j, k = j * n + i, a = H[k], b = H[k + 1], c = H[k + n], d = H[k + n + 1], gx = ((b - a) * (1 - g) + (d - c) * g) * ik, gy = ((c - a) * (1 - f) + (d - b) * f) * ik, h0 = (a * (1 - f) + b * f) * (1 - g) + (c * (1 - f) + d * f) * g;
      dx = dx * inertia - gx * (1 - inertia); dy = dy * inertia - gy * (1 - inertia); const len = Math.sqrt(dx * dx + dy * dy); if (len < 1e-6) break; dx /= len; dy /= len; x += dx; y += dy; if (x < 2 || y < 2 || x > n - 3 || y > m - 3) break;
      const i2 = x | 0, j2 = y | 0, f2 = x - i2, g2 = y - j2, k2 = j2 * n + i2, h1 = (H[k2] * (1 - f2) + H[k2 + 1] * f2) * (1 - g2) + (H[k2 + n] * (1 - f2) + H[k2 + n + 1] * f2) * g2, dh = (h1 - h0) * ik, C = Math.max(-dh, .012) * v * w * cap, M = mask ? mask[k] : 1; F[k] += w;
      if (sed > C || dh > 0) { const u = (dh > 0 ? Math.min(dh, sed) : (sed - C) * dep), e = u * cell; sed -= u; H[k] += e * (1 - f) * (1 - g); H[k + 1] += e * f * (1 - g); H[k + n] += e * (1 - f) * g; H[k + n + 1] += e * f * g; }
      else { const u = Math.min((C - sed) * er, -dh) * M, e = u * cell; sed += u; const c1 = e * .5, c2 = e * .125; H[k] -= c1 * (1 - f) * (1 - g); H[k + 1] -= c1 * f * (1 - g); H[k + n] -= c1 * (1 - f) * g; H[k + n + 1] -= c1 * f * g; H[k - 1] -= c2; H[k + 2] -= c2; H[k - n] -= c2; H[k + 2 * n] -= c2; }
      v = Math.sqrt(Math.max(0, v * v - dh * 4)); v = Math.min(v, 6); w *= .982;
    }
  }
  return F;
}
// ---- grids ----
export const G0 = { x0: -7680, z0: -5600, d: 40, n: 385, m: 385, H: null }, G1 = { x0: -960, z0: -640, d: 8, n: 241, m: 681, H: null, F: null };
const cubic = (g, A, x, z) => { const u = clamp((x - g.x0) / g.d, 1, g.n - 2.001), v = clamp((z - g.z0) / g.d, 1, g.m - 2.001), i = u | 0, j = v | 0, f = u - i, e = v - j, n = g.n;
  const a0 = f * (-.5 + f * (1 - .5 * f)), a1 = 1 + f * f * (-2.5 + 1.5 * f), a2 = f * (.5 + f * (2 - 1.5 * f)), a3 = f * f * (-.5 + .5 * f), b0 = e * (-.5 + e * (1 - .5 * e)), b1 = 1 + e * e * (-2.5 + 1.5 * e), b2 = e * (.5 + e * (2 - 1.5 * e)), b3 = e * e * (-.5 + .5 * e), k = (j - 1) * n + i - 1, l = k + n, o = l + n, p = o + n;
  return b0 * (a0 * A[k] + a1 * A[k + 1] + a2 * A[k + 2] + a3 * A[k + 3]) + b1 * (a0 * A[l] + a1 * A[l + 1] + a2 * A[l + 2] + a3 * A[l + 3]) + b2 * (a0 * A[o] + a1 * A[o + 1] + a2 * A[o + 2] + a3 * A[o + 3]) + b3 * (a0 * A[p] + a1 * A[p + 1] + a2 * A[p + 2] + a3 * A[p + 3]); };
export const sample = (g, A, x, z) => bil(A, g.n, g.m, (x - g.x0) / g.d, (z - g.z0) / g.d);
// nearest route sample per 8 m cell (for project hints) and the distance to it
const RI = new Int16Array(G1.n * G1.m).fill(-1), RD = new Float32Array(G1.n * G1.m).fill(1e4);
{ const R = 14, d = G1.d; for (let i = 0; i < T.N; i += 6) { const a = Math.round((T.X[i] - G1.x0) / d), b = Math.round((T.Z[i] - G1.z0) / d); for (let v = Math.max(0, b - R); v <= Math.min(G1.m - 1, b + R); v++) for (let u = Math.max(0, a - R); u <= Math.min(G1.n - 1, a + R); u++) { const q = (G1.x0 + u * d - T.X[i]) ** 2 + (G1.z0 + v * d - T.Z[i]) ** 2, k = v * G1.n + u; if (q < RD[k]) { RD[k] = q; RI[k] = i; } } } for (let k = 0; k < RD.length; k++) RD[k] = Math.sqrt(RD[k]); }
const RQ = { s: 0, d: 1e4 };
/** route coordinates of a point: {s,d}; |d| = 1e4 when further than ~100 m */
export function route(x, z, o = RQ) {
  const a = Math.round((x - G1.x0) / G1.d), b = Math.round((z - G1.z0) / G1.d); o.d = 1e4; o.s = 0; if (a < 0 || b < 0 || a >= G1.n || b >= G1.m) return o; const c = RI[b * G1.n + a]; if (c < 0) return o;
  let q = c, m = 1e18; for (let i = Math.max(0, c - 14), e = Math.min(T.N - 1, c + 14); i <= e; i++) { const w = (T.X[i] - x) ** 2 + (T.Z[i] - z) ** 2; if (w < m) { m = w; q = i; } }
  const h = T.H[q], sn = Math.sin(h), cs = Math.cos(h), dx = x - T.X[q], dz = z - T.Z[q], t = dx * sn + dz * cs, l = dx * cs - dz * sn; o.s = q + t / Math.max(.2, 1 - l * T.C[q]); o.d = l; o.over = o.s < 0 ? -o.s : o.s > T.LEN - 1 ? o.s - T.LEN + 1 : 0; o.s = clamp(o.s, 0, T.LEN - 1.01); return o;
}
export const routeDist = (x, z) => { const q = route(x, z); return q.d > 9e3 ? 1e4 : q.over ? Math.hypot(q.d, q.over) : Math.abs(q.d); };
// ---- engineered forms ----
export const TA = T.TUNNEL.a, TB = T.TUNNEL.b, WALL = s => T.at(s, _w).hw + 1.2; const _w = {}, _a = {};
/** viaduct bays: pier centres at PIER1 - k*PITCH and PIER2 + k*PITCH, two missing piers in the gap */
export const PITCH = 79 / 3, PIER1 = 1978, PIER2 = 2057, V1a = 1470, V2b = 2562, BRa = T.BRIDGE.a, BRb = T.BRIDGE.b;
/** stone retaining walls on the cut side: [s0, s1, side, height] */
export const RETAIN = [[1172, 1238, 1, 4.6], [1338, 1398, 1, 6.5], [2934, 2986, 1, 2.6], [3096, 3180, -1, 3.2], [3352, 3432, 1, 2.8], [3512, 3582, -1, 3.0], [640, 676, 1, 7.5], [196, 236, 1, 6.5], [196, 236, -1, 6.5], [640, 662, -1, 4.0]];
export const HOOD_A = 2716, HOOD_B = 2746.5;      // hood of the express tunnel (built by fx/express.js)
export const wallH = (s, sd) => { let h = 0; for (const [a, b, q, H] of RETAIN) if (q === sd && s > a && s < b) { const e = Math.min(sst(a, a + (a === TB ? .01 : 14), s), 1 - sst(b - (b === TA || b === 1398 ? .01 : 14), b, s)); h = Math.max(h, H * e); } return h; };
const cliffy = s => Math.max(sst(640, 690, s) * (1 - sst(1330, 1420, s)), .5 * sst(3860, 3900, s) * (1 - sst(4130, 4170, s)));
/** left edge of the railway formation at s (0 = none) */
export const formEdge = s => s > 1398 && s < 2764 ? T.railD(s) + 2.7 : 0;
export function engineered(x, z, h, q = route(x, z)) {
  if (q.d < 9e3) {
    const s = q.s, sd = q.d > 0 ? 1 : -1, r = T.at(s, _a), hw = r.hw + 1.2, ad = Math.abs(q.d), via = (s > V1a && s < V2b) || (s > BRa + 3 && s < BRb - 3);
    if (s > TA && s < TB && !q.over) {           // cover over the bore
      const c = r.y + 9.6 + 9 * Math.min(sst(TA, TA + 34, s), 1 - sst(TB - 34, TB, s)); if (ad < 60) h = Math.max(h, mix(c + .5 * gn(x / 9, z / 9), h, sst(15, 60, ad)));
    } else if (via) { const lim = s > 2000 && s < 3000 ? -8.6 : -11.4, form = s < 3000, top = form ? T.Y_RAIL - 1.7 : r.y - 3.2, e = form ? (q.d > 0 ? q.d - 12.2 : -q.d + lim) : ad - hw - 1; const en = form ? Math.min(s - V1a, V2b - s) : Math.min(s - BRa, BRb - s); h = Math.min(h, top - Math.min(en * .8, 9) + Math.max(0, e) * 1.1); }
    else {
      const fe = sd > 0 ? formEdge(s) : 0, y0 = r.y - clamp(q.d, -hw, hw) * r.bank, over = q.over || 0; let e = ad - hw, y = y0; if (fe && s < 2716 && ad > hw) { e = Math.max(ad - fe, Math.min(e, .3)); y = ad > hw + .35 ? T.Y_RAIL - .62 : y0; } if (fe && s >= 2700) y = Math.min(y, y0);
      const n1 = gn(x / 13, z / 13), n2 = gn(x / 37 + 5, z / 37), ck = cliffy(s), W = wallH(s, sd);
      let up, lo; const c = Math.max(0, e - .8 - .5 * n1);
      up = y - .05 + (e < .8 ? 0 : 1.05 * c * (1 + .5 * n1) + ck * (1.9 * c / (1 + c * .055) * (1 + .5 * n2) + 1.5 * sst(.5, 3, c)) + .02 * c * c); if (W > 0 && e > .45) up = Math.max(up, y + W + .7 * (e - .45));
      const f = Math.max(0, e - .9 - .4 * n1); lo = y - .06 - (e < .9 ? 0 : (.62 + 2.6 * sst(.2, 1, ck)) * (f + 1.6 * n1 * sst(0, 4, f)));
      if (over) { const o = Math.max(0, over - (s < 9 ? 70 : 170)); up += o * .8; lo -= o * .3; }
      if (s < 236) { up = mix(up, Math.min(up, y - .05 + .02 * Math.max(0, e)), 1 - sst(150, 232, s) - sst(34, 60, ad) > 0 ? clamp(1 - sst(150, 200, s) - sst(34, 60, ad)) : 0); if (e < 44 && s < 190) lo = Math.max(lo, y - .06 - .03 * e); }
      if (s > 4262) { const k = sst(4262, 4312, s), E = sd > 0 ? 52 : 15, m = Math.max(0, e - E); up = mix(up, Math.min(up, y - .05 + .018 * Math.max(0, e) + .5 * m), k); lo = mix(lo, Math.max(lo, y - .06 - .018 * e - (sd > 0 ? .28 : 1.3) * m), k); }
      if (e < 0) h = y0 - (e < -.25 ? .45 : .10); else h = clamp(h, lo, up);
      if (fe && ad > hw && e < 0) h = y;
      // rock spur around the express portal: beside the hood (s 2716..2746, d 8.3..17.8) it rises from the far wall, behind it from the road
      if (sd > 0 && s > HOOD_A - 16 && s < 2870) { const k = s > HOOD_B ? 1 : sst(HOOD_A + 6, HOOD_B - 2, s), p1 = clamp((ad - 17.9) / 10) ** .6, p2 = ad > (s > HOOD_B ? 9.7 : 17.9) ? clamp((ad - 9.7) / 14) ** .75 : 0, w = sst(HOOD_A - 14, HOOD_A + 6, s) * (1 - sst(2785, 2868, s)) * (1 - sst(40, 96, ad)), tp = T.Y_RAIL + 12 + 3.2 * gn(x / 17, z / 17) + 1.4 * gn(x / 6, z / 6) - .03 * (s - HOOD_A); h += Math.max(0, tp - h) * mix(p1, p2, k) * w; }
    }
  }
  return h;
}
const relief = (x, z, st) => { const a = gn(x / 17, z / 17), b = 1 - Math.abs(gn(x / 27 + 3, z / 27)), c = gn(x / 6.3, z / 6.3); return a * (.5 + 2.2 * st) + (b - .6) * 5.5 * st + c * (.12 + .75 * st); };
export let forced = null;
export function build() {
  const t0 = globalThis.performance?.now() ?? 0, g = G0, M0 = new Float32Array(g.n * g.m); for (let j = 0, k = 0; j < g.m; j++) for (let i = 0; i < g.n; i++, k++) M0[k] = macro(g.x0 + i * g.d, g.z0 + j * g.d);
  g.H = M0.slice(); g.F = erode(g.H, g.n, g.m, g.d, 46000, 11, { life: 30, cap: 4.5, er: .26 }); const D0 = M0; for (let k = 0; k < D0.length; k++) D0[k] = g.H[k] - D0[k]; g.D = D0; const t1 = globalThis.performance?.now() ?? 0;
  const q = G1, H = q.H = new Float32Array(q.n * q.m), mk = new Float32Array(q.n * q.m);
  for (let j = 0, k = 0; j < q.m; j++) for (let i = 0; i < q.n; i++, k++) { const x = q.x0 + i * q.d, z = q.z0 + j * q.d, rd = Math.min(RD[k], 1e3), w = sst(14, 110, rd), ed = Math.min(i, j, q.n - 1 - i, q.m - 1 - j) * q.d; const e = sst(0, 130, ed); mk[k] = (.15 + .85 * w) * e; H[k] = macro(x, z, RD[k] > 9e3 ? 1e4 : RD[k]) + cubic(g, D0, x, z) * mix(1, w, e) + w * e * (13 * (ridged(x / 105, z / 105, 3) - .45) + 4 * gn(x / 33, z / 33)); }
  q.F = erode(H, q.n, q.m, q.d, 95000, 5, { life: 36, cap: 4.2, mask: mk });
  // rock terraces on steep ground: ledges and risers
  for (let j = 1, k; j < q.m - 1; j++) for (let i = 1; i < q.n - 1; i++) { k = j * q.n + i; const sx = (H[k + 1] - H[k - 1]) / 16, sz = (H[k + q.n] - H[k - q.n]) / 16, st = sst(.75, 1.25, Math.sqrt(sx * sx + sz * sz)) * mk[k]; if (st > .01) { const x = q.x0 + i * 8, z = q.z0 + j * 8, p = 21 + 7 * gn(x / 300, z / 300), u = (H[k] + 9 * gn(x / 95, z / 95)) / p, f = u - Math.floor(u); H[k] += (sst(.28, .72, f) - f) * p * .62 * st; } }
  build.ms = [t1 - t0, (globalThis.performance?.now() ?? 0) - t1];
}
/** natural ground without road works */
export function natural(x, z) {
  if (x < G1.x0 + 8 || z < G1.z0 + 8 || x > G1.x0 + (G1.n - 2) * 8 || z > G1.z0 + (G1.m - 2) * 8) return cubic(G0, G0.H, x, z);
  const h = cubic(G1, G1.H, x, z), u = (x - G1.x0) / 8 | 0, v = (z - G1.z0) / 8 | 0, k = v * G1.n + u, A = G1.H, sx = (A[k + 1] - A[k]) / 8, sz = (A[k + G1.n] - A[k]) / 8, st = sst(.45, 1.15, Math.sqrt(sx * sx + sz * sz)); return h + relief(x, z, st);
}
export function terrainHeight(x, z, q) { return beds(x, z, engineered(x, z, natural(x, z), q)); }
/** signed distance into the lake (m, + = inside) */
export function lakeSD(x, z, rd = routeDist(x, z)) { const a = (x + 520) / 400, b = (z - 4110) / 740, e = (1 - Math.sqrt(a * a + b * b)) * 400 + 26 * gn(x / 95, z / 95) + 7 * gn(x / 31, z / 31), k = quay(z), xl = z > 3680 ? x - (xMin(z) + xMax(z)) / 2 : -1; if (xl > 0) return Math.min(e, -6 - .7 * xl); return rd < 200 && z > 3680 ? Math.min(e, rd - 26 - 7 * k + 5 * (1 - k) * gn(x / 23, z / 23)) : e; }
const quay = z => sst(3795, 3840, z);
/** river beds cut last so that the water always lies in them */
function beds(x, z, h) {
  if (z > 1500 && z < 2350 && x > -960 && x < 960) { const g = Math.abs(z - riverZ(x)), y = riverY(x); if (g < 60) h = Math.min(h, y - 2.4 + Math.max(0, g - 8) * .55); }
  if (z > 3380 && z < 3800 && x > -330 && x < 700) { const g = Math.abs(z - brookZ(x)), y = brookY(x), w = mix(26, 5, sst(-215, -130, x)); if (g < 60) h = Math.min(h, y - 1.8 + Math.max(0, g - w) * .8); }
  if (z > 1900 && z < 3420 && x < -480 && x > -820) { const g = Math.abs(x - outX(z)); if (g < 60) h = Math.min(h, outletY(z) - 2.2 + Math.max(0, g - 8) * .5); }
  if (z > 3330 && z < 4900 && x < 20 && x > -960) { const rd = routeDist(x, z), g = lakeSD(x, z, rd), k = quay(z) * (1 - sst(44, 80, rd)); if (g > -70) h = Math.min(h, LAKE - (g > 0 ? Math.min(12, g * .28) : g * mix(.34, 1.5, k) - .012 * g * g)); if (g < 0 && g > -30) h = Math.max(h, LAKE + .15); }
  return h;
}

// ---- derived maps ----
const box = (A, n, m, R) => { const o = new Float32Array(A.length), t = new Float32Array(A.length), w = 1 / (2 * R + 1); for (let j = 0; j < m; j++) { let s = 0; const r = j * n; for (let i = -R; i <= R; i++) s += A[r + clamp(i, 0, n - 1)]; for (let i = 0; i < n; i++) { t[r + i] = s * w; s += A[r + Math.min(n - 1, i + R + 1)] - A[r + Math.max(0, i - R)]; } }
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -R; j <= R; j++) s += t[clamp(j, 0, m - 1) * n + i]; for (let j = 0; j < m; j++) { o[j * n + i] = s * w; s += t[Math.min(m - 1, j + R + 1) * n + i] - t[Math.max(0, j - R) * n + i]; } } return o; };
const SUNX = -.795, SUNZ = -.607;
/** sine of the elevation of the terrain horizon towards the (common) sun azimuth */
export function horizon(x, y, z, t0 = 14) { let m = 0; for (let t = t0; t < 5200; t *= 1.24) { const X = x + SUNX * t, Z = z + SUNZ * t, h = X > G1.x0 && Z > G1.z0 && X < G1.x0 + (G1.n - 1) * 8 && Z < G1.z0 + (G1.m - 1) * 8 ? sample(G1, G1.HN, X, Z) : sample(G0, G0.H, X, Z), e = (h - y - 2) / t; if (e > m) m = e; } return m / Math.sqrt(1 + m * m); }
export const TREEL = 235;
/** forest density 0..1 */
export function forestAt(x, z, h, ny, wet = 0) {
  if (h > TREEL + 90 || ny < .60) return 0; if (z > 3300 && lakeSD(x, z) > -5) return 0; const c = fbm(x / 260 + 3, z / 260 + 8, 3), e = clamp(x - xMax(z)), vil = sst(3690, 3830, z) * sst(-60, 20, x - xMin(z)) * (1 - sst(230, 330, x - xMax(z)));
  let f = sst(.60, .74, ny) * (1 - sst(TREEL - 90, TREEL + 50, h + 70 * c)) * sst(-.34, .02, c + .12 * gn(x / 60, z / 60) + .30 * sst(-20, 60, h) * e + .16 * sst(2550, 2700, z) * (1 - sst(3400, 3700, z)) - .10 * (1 - sst(-100, -40, h))); f *= 1 - .92 * vil; f *= 1 - .8 * wet; return f; }
export function buildMaps() {
  const g = G1, n = g.n, m = g.m, HN = g.HN = new Float32Array(n * m); for (let j = 0, k = 0; j < m; j++) for (let i = 0; i < n; i++, k++) HN[k] = terrainHeight(g.x0 + i * 8, g.z0 + j * 8);
  for (const [G, A] of [[g, HN], [G0, G0.H]]) { const d = G.d, N = G.n, M = G.m, tx = G.tx = new Uint8Array(N * M * 4), hz = G.hz = new Float32Array(N * M), ao = G.ao = new Float32Array(N * M), b1 = box(A, N, M, 2), b2 = box(A, N, M, 7), near = G === g;
    for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < N; i++, k++) { const x = G.x0 + i * d, z = G.z0 + j * d, a = i ? k - 1 : k, b = i < N - 1 ? k + 1 : k, c = j ? k - N : k, e = j < M - 1 ? k + N : k, gx = (A[b] - A[a]) / ((b - a) * d), gz = (A[e] - A[c]) / ((e - c) / N * d), l = 1 / Math.sqrt(1 + gx * gx + gz * gz), wet = sst(near ? 14 : 16, near ? 80 : 90, G.F[k]);
      tx[k * 4] = 127.5 - gx * l * 127; tx[k * 4 + 1] = 127.5 - gz * l * 127; tx[k * 4 + 2] = 255 * forestAt(x, z, A[k], l, wet); tx[k * 4 + 3] = 255 * wet;
      ao[k] = clamp(.86 + (A[k] - b1[k]) * .9 / d + (A[k] - b2[k]) * .32 / d, .30, 1); hz[k] = horizon(x, A[k], z, near ? 16 : 50); } }
}
/** per-point lookups for placed things */
export const aoAt = (x, z) => inG1(x, z) ? sample(G1, G1.ao, x, z) : sample(G0, G0.ao, x, z), hzAt = (x, z) => inG1(x, z) ? sample(G1, G1.hz, x, z) : sample(G0, G0.hz, x, z);
export const inG1 = (x, z) => x > G1.x0 + 8 && z > G1.z0 + 8 && x < G1.x0 + (G1.n - 2) * 8 && z < G1.z0 + (G1.m - 2) * 8;

// ---- visibility of far ground from the route: polar horizon profiles around a few viewpoints ----
const VP = [], VA = 720, VR = 72; let VD = null;
const anyH = (x, z) => inG1(x, z) ? sample(G1, G1.HN, x, z) : sample(G0, G0.H, x, z);
export function buildVis() { VD = Float32Array.from({ length: VR }, (_, i) => 24 * Math.pow(1.0868, i)); for (let s = 0; s <= T.LEN; s += 180) { const r = T.at(Math.min(s, T.LEN - 2)), y = r.y + 14, m = new Float32Array(VA * VR); for (let a = 0; a < VA; a++) { const c = Math.cos(a / VA * 6.283185), n = Math.sin(a / VA * 6.283185); let t = -9; for (let i = 0; i < VR; i++) { m[a * VR + i] = t; const d = VD[i], e = (anyH(r.x + c * d, r.z + n * d) - y) / d; if (e > t) t = e; } } VP.push({ x: r.x, y, z: r.z, m }); } }
/** can a ground cell (centre x,z, size w, top height h) be seen from anywhere along the route? */
export function seen(x, z, w, h) { for (const v of VP) { const dx = x - v.x, dz = z - v.z, d = Math.hypot(dx, dz); if (d < w * 2 + 60) return true; const a = Math.round(Math.atan2(dz, dx) / 6.283185 * VA + VA) % VA, i = Math.min(VR - 1, Math.max(0, Math.floor(Math.log((d - w * .7) / 24) / Math.log(1.0868)) - 1)), e = (h - v.y) / (d - w * .5) + .006 + 5 / d; const k = Math.ceil(w * .5 / d / 6.283185 * VA); for (let q = -k; q <= k; q += Math.max(1, k)) if (e > v.m[((a + q + VA) % VA) * VR + i]) return true; } return false; }
