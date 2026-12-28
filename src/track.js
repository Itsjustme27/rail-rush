// The route. Pure data + queries, no three.js, runs in node. Metres. Y up. s = distance along the centre line, d = lateral offset (+ = LEFT of travel).
// heading h: direction = (sin h, 0, cos h), left = (cos h, 0, -sin h). s=0 is at the origin heading +Z.
export const DS = 1;                                   // sample spacing
// surface kinds
export const K = { ASPHALT: 0, CONCRETE: 1, DECK: 2, RAILPLATE: 3, STONE: 4 };
//        len   1/R (left +)  grade  halfwidth kind   (transitions between rows are smoothed automatically)
const ROWS = [
  [220, 0, 0, 8.0, 1],              // 0    freight yard, start grid
  [60, 0, -.004, 6.6, 0],           // 220  tunnel mouth
  [150, 1 / 260, -.010, 6.6, 0],    // 280
  [150, -1 / 280, -.010, 6.6, 0],   // 430
  [60, 0, -.006, 6.6, 0],           // 580  tunnel exit at 640
  [90, 0, .004, 6.4, 0],            // 640  cliff road
  [120, -1 / 130, .012, 6.4, 0],    // 730
  [40, 0, .012, 6.4, 0],
  [130, 1 / 95, .020, 6.4, 0],      // 890
  [130, 0, .010, 6.4, 0],           // 1020
  [100, -1 / 75, -.006, 6.4, 0],    // 1150
  [110, 1 / 140, .004, 6.4, 0],     // 1250
  [120, 0, .010, 6.0, 0],           // 1360 straight to the loading ramp (1480)
  [510, 0, 0, 4.9, 2],              // 1480 freight decks on the viaduct, ramp lip at 1990
  [55, 0, 0, 4.9, 2],               // 1990 the broken span
  [355, 0, 0, 5.6, 3],              // 2045 receiving viaduct beside the express
  [250, -1 / 520, 0, 5.6, 3],       // 2400
  [50, 0, 0, 5.6, 3],               // 2650 second ramp, lip at 2700
  [170, 0, -.022, 7.0, 0],          // 2700 leap down to the mountain road
  [118, 1 / 52, -.040, 7.0, 0],     // 2870 left hairpin
  [95, 0, -.050, 6.4, 0],
  [112, -1 / 44, -.040, 7.0, 0],    // 3083 right hairpin
  [130, 0, -.050, 6.4, 0],
  [120, 1 / 85, -.045, 6.4, 0],     // 3325
  [40, 0, -.04, 6.4, 0],
  [110, -1 / 62, -.036, 6.6, 0],    // 3485
  [50, 0, -.03, 6.4, 0],
  [150, 1 / 115, -.022, 6.4, 0],    // 3645
  [105, 0, -.010, 6.4, 0],          // 3795
  [230, 0, 0, 6.2, 4],              // 3900 stone bridge over the river
  [140, 1 / 300, .006, 6.6, 0],     // 4130 lakeside
  [330, 0, .002, 7.2, 1],           // 4270 finish straight
];
export const TUNNEL = { a: 236, b: 640 };
export const VIADUCT1 = { a: 1470, b: 1990 }, GAP = { a: 1990, b: 2045 }, VIADUCT2 = { a: 2045, b: 2560 };
export const RAMP1 = { a: 1962, b: 1990, h: 1.95 };     // y += h*((s-a)/(b-a))^2, lip slope .139
export const RAMP2 = { a: 2682, b: 2700, h: .95 };      // lip slope .106
export const DROP2 = 3.4;                               // the road lies this far below the platform after RAMP2
export const LAND1 = -1.1;                              // receiving deck is this much lower than the first
export const BRIDGE = { a: 3900, b: 4130 };
export const START = 60, FINISH = 4430;
export const RAIL_D = 9.2;                              // centre line of the express track, left of the route, s 1400..2760 (clearance .98 m to the wall)
export const EXPRESS = { trig: 2050, s0: 2720, v: 46, len: 190 };   // when the player passes `trig` the nose is at s0 and runs towards smaller s
export const TANKER = { s: 1978, d: -8.6 };             // tank wagon beside the ramp on the neighbouring track; blows when the player passes BOOM_S
export const BOOM_S = 1868;
export const SECTIONS = [                               // names for UI, split times and music
  { s: 0, id: 'yard', uk: 'Вантажний двір', en: 'Freight Yard' }, { s: 236, id: 'tunnel', uk: 'Тунель', en: 'Tunnel' },
  { s: 640, id: 'cliff', uk: 'Скельна дорога', en: 'Cliff Road' }, { s: 1470, id: 'decks', uk: 'Вантажний потяг', en: 'Freight Decks' },
  { s: 2045, id: 'express', uk: 'Зустрічний експрес', en: 'Oncoming Express' }, { s: 2700, id: 'pass', uk: 'Мокрий серпантин', en: 'Wet Serpentine' },
  { s: 3900, id: 'lake', uk: 'Озеро', en: 'Lakeside' }];
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const LEN = ROWS.reduce((a, r) => a + r[0], 0), N = Math.round(LEN / DS) + 1;
const F = () => new Float64Array(N);
export const X = F(), Y = F(), Z = F(), H = F(), C = F(), HW = F(), BANK = F(), KIND = new Uint8Array(N);
{
  const c = F(), g = F(), w = F(); let i0 = 0, acc = 0;
  for (const r of ROWS) { acc += r[0]; const i1 = Math.min(N, Math.round(acc / DS) + 1); for (let i = i0; i < i1; i++) { c[i] = r[1]; g[i] = r[2]; w[i] = r[3]; KIND[i] = r[4]; } i0 = i1; }
  const blur = (a, R) => { const o = F(); for (let i = 0; i < N; i++) { let s = 0, q = 0; for (let k = -R; k <= R; k++) { const v = 1 + Math.cos(Math.PI * k / (R + 1)), j = clamp(i + k, 0, N - 1); s += a[j] * v; q += v; } o[i] = s / q; } return o; };
  const c2 = blur(c, 26), g2 = blur(g, 30), w2 = blur(w, 12), b2 = blur(c2, 14);
  for (let i = 0; i < N; i++) {
    C[i] = c2[i]; HW[i] = w2[i]; const s = i * DS, flat = 1 - sst(1430, 1480, s) * (1 - sst(2700, 2760, s)), br = 1 - sst(3870, 3900, s) * (1 - sst(4130, 4170, s));
    BANK[i] = clamp(b2[i] * 5.2, -.085, .085) * flat * br;                      // superelevation, surface slope towards the inside of the bend
    if (i) { const m = (C[i] + C[i - 1]) / 2 * DS; H[i] = H[i - 1] + m; const h = (H[i] + H[i - 1]) / 2; X[i] = X[i - 1] + Math.sin(h) * DS; Z[i] = Z[i - 1] + Math.cos(h) * DS; Y[i] = Y[i - 1] + (g2[i] + g2[i - 1]) / 2 * DS; }
  }
  // exact flats and steps around the rail section
  const y0 = Y[1480], ex = Y[2700];
  for (let i = 1440; i < N; i++) { const s = i * DS; if (s <= 1480) Y[i] = Y[i] + (y0 - Y[i]) * sst(1440, 1480, s); else if (s < 2700) Y[i] = y0 + (s >= GAP.a + 20 ? LAND1 : 0); else Y[i] = y0 + LAND1 - DROP2 + (Y[i] - ex); }
}
export const railD = s => RAIL_D + 4 * sst(2600, 2715, s);     // the express track swings away from the road before its tunnel
export const DECK_Y = Y[1700], PLATE_Y = Y[2200];
export const Y_RAIL = DECK_Y - 1.25;                    // rail head level on both viaducts, constant s 1400..2760; ballast top about Y_RAIL-.20. Wagon tracks at d=+-3.05, tanker at TANKER.d, express at RAIL_D
/** interpolated centre line; o: {x,y,z, h, tx,tz, lx,lz, grade, curv, hw, bank, kind} */
export function at(s, o = {}) {
  const u = clamp(s / DS, 0, N - 1.001), i = u | 0, f = u - i, j = i + 1, L = (A) => A[i] + (A[j] - A[i]) * f;
  o.x = L(X); o.z = L(Z); o.y = Math.abs(Y[j] - Y[i]) > .5 ? Y[f < .5 ? i : j] : L(Y); o.h = L(H); o.curv = L(C); o.hw = L(HW); o.bank = L(BANK); o.kind = KIND[i]; o.grade = Math.abs(Y[j] - Y[i]) > .5 ? 0 : (Y[j] - Y[i]) / DS;
  o.tx = Math.sin(o.h); o.tz = Math.cos(o.h); o.lx = o.tz; o.lz = -o.tx; o.s = s; return o;
}
export const ramp = s => s > RAMP1.a && s <= RAMP1.b ? RAMP1.h * ((s - RAMP1.a) / (RAMP1.b - RAMP1.a)) ** 2 : s > RAMP2.a && s <= RAMP2.b ? RAMP2.h * ((s - RAMP2.a) / (RAMP2.b - RAMP2.a)) ** 2 : 0;
export const inGap = s => s > GAP.a && s < GAP.b;
/** drivable height above/below the centre line: height of the surface at (s,d), or -Infinity over the broken span */
export function height(s, d) { if (inGap(s)) return -Infinity; at(s, _h); return _h.y + ramp(s) - d * _h.bank; }
const _h = {}, _p = {};
/** world point of (s,d) on the surface */
export function point(s, d, o = {}) { at(s, _p); o.x = _p.x + _p.lx * d; o.z = _p.z + _p.lz * d; o.y = _p.y + ramp(s) - d * _p.bank; o.h = _p.h; return o; }
/** nearest (s,d) to a world position. hint = previous s (searches +-40 m) or undefined for a global search */
export function project(x, z, hint, o = {}) {
  let a = 0, b = N - 1, st = 8; if (hint !== undefined) { a = Math.max(0, ((hint - 40) / DS) | 0); b = Math.min(N - 1, ((hint + 40) / DS) | 0); st = 4; }
  let q = a, m = 1e18; for (let i = a; i <= b; i += st) { const e = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (e < m) { m = e; q = i; } }
  for (let i = Math.max(0, q - st), e1 = Math.min(N - 1, q + st); i <= e1; i++) { const e = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (e < m) { m = e; q = i; } }
  const h = H[q], dx = x - X[q], dz = z - Z[q], t = dx * Math.sin(h) + dz * Math.cos(h), l = dx * Math.cos(h) - dz * Math.sin(h), k = 1 - l * C[q];
  o.s = clamp(q * DS + t / Math.max(.2, k), 0, LEN - 1); o.d = l; return o;
}
// ---------------------------------------------------------------- things standing on the route (all queried by physics, drawn by world/fx)
// type: board (barrier plank panel), cone, crate, barrel: breakable. container: solid box. half sizes hx (across) hy hz (along).
export const SOLIDS = [], PROPS = [];
const box = (s, d, hx, hz, hy, skin) => SOLIDS.push({ id: SOLIDS.length, s, d, hx, hz, hy, skin });
// 20/40 ft containers on the freight decks make a fast slalom (about 110 m apart: a lane change at 220 km/h)
box(1592, 3.2, 1.25, 6.1, 1.3, 0); box(1700, -3.2, 1.25, 6.1, 1.3, 1); box(1715, -3.2, 1.25, 3.05, 1.3, 2); box(1816, 3.3, 1.25, 6.1, 1.3, 3);
export const BARRIER_S = 1902;
for (let i = 0; i < 6; i++) PROPS.push({ id: PROPS.length, type: 'board', s: BARRIER_S, d: -4.1 + i * 1.64, hx: .8, hy: .55, hz: .12, m: 24 });
for (const [s, d] of [[118, 5.6], [122, 5.9], [126, 6.1], [178, -5.8], [183, -5.6], [188, -5.4], [700, -4.9], [706, -4.6], [712, -4.4], [1440, 4.8], [1446, 4.5], [1452, 4.3], [1440, -4.8], [1446, -4.5], [1452, -4.3], [2860, -5.6], [2868, -5.5], [2876, -5.3], [3076, 5.6], [3084, 5.5], [3092, 5.3], [4290, 5.8], [4296, 5.8], [4302, 5.8], [4290, -5.8], [4296, -5.8], [4302, -5.8]]) PROPS.push({ id: PROPS.length, type: 'cone', s, d, hx: .2, hy: .38, hz: .2, m: 4 });
for (const [s, d] of [[1540, -4.0], [1542, -3.0], [1543, -4.4], [1650, 4.3], [1652, 3.4], [1762, -4.2], [1764, -3.3], [2230, 4.1], [2232, 3.2], [2470, -4.2], [2472, -3.3]]) PROPS.push({ id: PROPS.length, type: 'crate', s, d, hx: .5, hy: .5, hz: .5, m: 40 });
for (const [s, d] of [[150, 6.6], [151.2, 7.0], [1868, 4.4], [1869.2, 4.0], [2330, 4.6], [2331.1, 4.2], [2332, 4.7]]) PROPS.push({ id: PROPS.length, type: 'barrel', s, d, hx: .3, hy: .45, hz: .3, m: 30 });
