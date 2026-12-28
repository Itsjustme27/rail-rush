// "RUSH" — the game's own display face: heavy condensed squarish capitals (Latin, Ukrainian, digits, signs), drawn here as outlines with rounded corners.
// At start they are packed into TrueType in memory (FontFace), so every label looks the same on Windows, macOS and Linux and nothing is downloaded.
// Units: 1000 per em, capitals 720 high. A contour is a list of [x, y, cornerRadius]; h:1 marks a counter (hole).
const H = 720, UPM = 1000;
const WEIGHTS = { 900: { t: 152, b: 126, R: 96, r: 34, sb: 24, k: 1 }, 600: { t: 104, b: 90, R: 100, r: 44, sb: 32, k: .955 } };

function glyphs({ t, b, R, r, k: kw }) {
  const M = 372, bm = b * .92, G = {}, W = w => Math.round(w * kw), f = Math.round(t * .8);
  const P = (...p) => ({ p }), O = (...p) => ({ p, h: 1 }), box = (x0, y0, x1, y1, q = 0) => P([x0, y0, q], [x0, y1, q], [x1, y1, q], [x1, y0, q]), hole = (x0, y0, x1, y1, a = r, c = r) => O([x0, y0, a], [x0, y1, a], [x1, y1, c], [x1, y0, c]);
  const set = (chars, w, ...c) => { for (const ch of chars) G[ch] = { w, c: c.flat() }; };
  const flip = (c, w) => c.map(o => ({ ...o, p: o.p.map(([x, y, q]) => [w - x, y, q]) })), turn = (c, w) => c.map(o => ({ ...o, p: o.p.map(([x, y, q]) => [w - x, H - y, q]) }));
  let w, s, k, a;
  // A V Λ-shapes: k = slope of the legs, s = horizontal thickness
  { w = W(482); s = t * .95; a = t * .58; k = (w / 2 - a) / H; const y0 = 122, y1 = y0 + b * .86, L = y => s + k * y, ya = (w / 2 - s) / k;
    set('AА', w, P([0, 0], [w / 2 - a, H], [w / 2 + a, H], [w, 0], [w - s, 0], [w - L(y0), y0], [L(y0), y0], [s, 0]), O([L(y1), y1], [w / 2, ya], [w - L(y1), y1]));
    set('V', w, P([0, H], [s, H], [w / 2, H - ya], [w - s, H], [w, H], [w / 2 + a, 0], [w / 2 - a, 0])); }
  w = W(424); const notch = (x0, x1) => [[x0, M + 58, 44], [x1 - t * .3, M + 4], [x1, M - 50, 44]];
  set('BВ', w, P([0, 0], [0, H], [w - 10, H, R], ...notch(w - 10, w), [w, 0, R]), hole(t, M + bm / 2, w - 10 - t, H - b, 0), hole(t, b, w - t, M - bm / 2, 0));
  const low = [[t, M + 62], [w, M + 62, R], [w, 0, R]], lowH = hole(t, b, w - t, M + 62 - b, 0);
  set('Б', w, P([0, 0], [0, H], [w - 24, H], [w - 24, H - b], [t, H - b], ...low), lowH); set('Ь', w, P([0, 0], [0, H], [t, H], ...low), lowH);
  w = W(338); set('ГГ', w, P([0, 0], [0, H], [w, H], [w, H - b], [t, H - b], [t, 0])); set('Ґ', w, P([0, 0], [0, H], [w - f, H], [w - f, H + 120], [w, H + 120], [w, H - b], [t, H - b], [t, 0]));
  w = W(424); const C = [[0, 0, R], [0, H, R], [w, H, R], [w, H - 222], [w - t, H - 222], [w - t, H - b, r], [t, H - b, r], [t, b, r], [w - t, b, r], [w - t, 222], [w, 222], [w, 0, R]];
  set('CС', w, P(...C)); set('Є', w, P(...C), box(t - 2, M - 10 - bm / 2, w - 74, M - 10 + bm / 2));
  set('G', w, P(...C.slice(0, 9), [w - t, 292 - b * .16], [w * .53, 292 - b * .16], [w * .53, 292 + b * .84], [w, 292 + b * .84], [w, 0, R]));
  set('D', w, P([0, 0], [0, H], [w, H, R * 1.25], [w, 0, R * 1.25]), hole(t, b, w - t, H - b, 0, r * 1.5));
  w = W(364); const E = P([0, 0], [0, H], [w, H], [w, H - b], [t, H - b], [t, M + bm / 2], [w - 34, M + bm / 2], [w - 34, M - bm / 2], [t, M - bm / 2], [t, b], [w, b], [w, 0]);
  set('EЕ', w, E); set('F', w - 8, P([0, 0], [0, H], [w - 8, H], [w - 8, H - b], [t, H - b], [t, M + bm / 2 - 14], [w - 42, M + bm / 2 - 14], [w - 42, M - bm / 2 - 14], [t, M - bm / 2 - 14], [t, 0]));
  w = W(428); set('HН', w, P([0, 0], [0, H], [t, H], [t, M + bm / 2], [w - t, M + bm / 2], [w - t, H], [w, H], [w, 0], [w - t, 0], [w - t, M - bm / 2], [t, M - bm / 2], [t, 0]));
  set('IІ', t, box(0, 0, t, H)); { const q = f * .84, g = Math.max(46, 250 - 2 * q - 30); w = 2 * q + g; set('Ї', w, box((w - t) / 2, 0, (w + t) / 2, H), box(0, H + 44, q, H + 44 + q * .95), box(w - q, H + 44, w, H + 44 + q * .95)); }
  w = W(352); set('J', w, P([w - t, H], [w, H], [w, 0, R], [0, 0, R], [0, 214], [t * .94, 214], [t * .94, b, r], [w - t, b, r]));
  // arms of K and Ж, growing right from a stem whose right side is at x0
  const arms = (x0, x1) => { const s = t * 1.1, e = x1 - 6, yA = 226, m = (H - yA) / (e - x0), yB = H - m * (e - s - x0), xl = x0 + t * .1, yl = yA + m * (xl - x0), q = (x1 - s - xl) / yl, yr = (yA + m * (x1 - x0)) / (1 + m * q), xr = x1 - q * yr;
    return [P([x0 - 3, yA], [x0 - 3, yB], [e - s, H], [e, H]), P([x1 - s, 0], [x1, 0], [xr, yr], [xr - 14, yr + 30], [xl, yl + 26])]; };
  w = W(446); set('KК', w, box(0, 0, t, H), arms(t, w)); { w = W(676); const c = w / 2, q = t * .47, A = arms(c + q, w); set('Ж', w, box(c - q, 0, c + q, H), A, flip(A, w)); }
  w = W(344); set('L', w, P([0, 0], [0, H], [t, H], [t, b], [w, b], [w, 0]));
  w = W(430); { const d = 58, o = d * (H - b) / H; set('Л', w, P([0, 0], [d, H], [w, H], [w, 0], [w - t, 0], [w - t, H - b], [t * .96 + o, H - b], [t * .96, 0])); }
  w = W(508); { const x0 = 40, d = 58, x1 = w - 36, y = b, X = q => x0 + t * .94 + d * (q - b) / (H - b); set('Д', w, P([0, -118], [0, b], [x0, b], [x0 + d, H], [x1, H], [x1, b], [w, b], [w, -118], [w - f, -118], [w - f, 0], [f, 0], [f, -118]), O([X(y), y], [X(H - b), H - b], [x1 - t, H - b], [x1 - t, y])); }
  w = W(566); set('MМ', w, box(0, 0, t * .95, H), box(w - t * .95, 0, w, H), P([0, H], [t * 1.12, H], [w / 2, 372], [w - t * 1.12, H], [w, H], [w / 2 + t * .4, 118], [w / 2 - t * .4, 118]));
  w = W(442); s = t * 1.06; const N = [box(0, 0, t * .97, H), box(w - t * .97, 0, w, H), P([0, H], [s, H], [w, 0], [w - s, 0])]; set('N', w, N); set('И', w, flip(N, w)); set('Й', w, flip(N, w), P([w * .2, H + 128], [w * .2 + 74, H + 128], [w * .2 + 88, H + 104, 10], [w * .8 - 88, H + 104, 10], [w * .8 - 74, H + 128], [w * .8, H + 128], [w * .8 - 28, H + 36, 34], [w * .2 + 28, H + 36, 34]));
  w = W(424); const ring = (x0, y0, x1, y1, T = t, B = b, q = R, i = r) => [box(x0, y0, x1, y1, q), hole(x0 + T, y0 + B, x1 - T, y1 - B, i, i)]; set('OО', w, ring(0, 0, w, H)); set('Q', w, ring(0, 0, w, H), P([w * .52, 170], [w * .52 + t * .9, 170], [w + 34, -34], [w + 34 - t * .95, -34]));
  set('ПП', w, P([0, 0], [0, H], [w, H], [w, 0], [w - t, 0], [w - t, H - b], [t, H - b], [t, 0]));
  w = W(416); const bowl = [P([0, 0], [0, H], [w, H, R], [w, M - bm / 2 - 34, R], [t, M - bm / 2 - 34], [t, 0]), hole(t, M + bm / 2 - 34, w - t, H - b, 0)]; set('PР', w, bowl); { const rr = [P([0, 0], [0, H], [w, H, R], [w, M - bm / 2 - 14, R], [t, M - bm / 2 - 14], [t, 0]), hole(t, M + bm / 2 - 14, w - t, H - b, 0), P([w + 12 - t * 1.08, 0], [w + 12, 0], [w - 42, M - 40], [w - 42 - t * 1.08, M - 40])]; set('R', w + 12, rr); set('Я', w + 12, flip(rr, w + 12)); }
  w = W(416); const S5 = (x) => [[w, M + 62 - (x ? 0 : 0), R], [w, 0, R], [0, 0, R], [0, 212], [t, 212], [t, b, r], [w - t, b, r], [w - t, M + 62 - b, r]];
  set('S', w, P([0, H, R], [w - 4, H, R], [w - 4, H - 212], [w - 4 - t, H - 212], [w - 4 - t, H - b, r], [t, H - b, r], [t, M + 62, r], ...S5(0), [0, M + 62 - b, R]));
  w = W(404); set('TТ', w, P([(w - t) / 2, 0], [(w - t) / 2, H - b], [0, H - b], [0, H], [w, H], [w, H - b], [(w + t) / 2, H - b], [(w + t) / 2, 0]));
  w = W(424); set('U', w, P([0, H], [t, H], [t, b, r], [w - t, b, r], [w - t, H], [w, H], [w, 0, R], [0, 0, R]));
  { w = W(486); s = t * .98; const k = .295, m = (w - 2 * s) / 2 / k, x = y => w - s - k * (H - y), y0 = H - (w - s) / 2 / k; set('У', w, P([0, H], [s, H], [w / 2, H - m], [w - s, H], [w, H], [w - k * H, 0, R * .9], [34, 0], [34, b], [x(b), b, r], [x(y0), y0])); }
  { w = W(716); s = t * .92; const c = w / 2, a = t * .5, x = w * .27; set('W', w, P([0, H], [s, H], [x + 8, 268], [c - a * .98, H], [c + a * .98, H], [w - x - 8, 268], [w - s, H], [w, H], [w - x + a * 1.02, 0], [w - x - a * 1.05, 0], [c, 404], [x + a * 1.05, 0], [x - a * 1.02, 0])); }
  w = W(470); s = t * 1.1; set('XХ', w, P([0, 0], [s, 0], [w - 6, H], [w - 6 - s, H]), P([w - s, 0], [w, 0], [6 + s, H], [6, H]));
  w = W(474); s = t; set('Y', w, P([0, H], [s, H], [w / 2, 424], [w - s, H], [w, H], [(w + t) / 2, 262], [(w + t) / 2, 0], [(w - t) / 2, 0], [(w - t) / 2, 262]));
  w = W(394); s = t * 1.1; set('Z', w, P([0, H], [w, H], [w, H - b * .96], [s * 1.02, b], [w, b], [w, 0], [0, 0], [0, b * .96], [w - s * 1.02, H - b], [0, H - b]));
  w = W(420); set('Ч', w, P([0, H], [t, H], [t, M - 40 + bm / 2, r], [w - t, M - 40 + bm / 2], [w - t, H], [w, H], [w, 0], [w - t, 0], [w - t, M - 40 - bm / 2], [0, M - 40 - bm / 2, R]));
  w = W(424); set('Ц', w + 40, P([0, H], [t, H], [t, b], [w - t, b], [w - t, H], [w, H], [w, b], [w + 40, b], [w + 40, -118], [w + 40 - f, -118], [w + 40 - f, 0], [0, 0]));
  { w = W(644); const c = w / 2, q = t * .47, sh = [P([0, H], [t * .95, H], [t * .95, b], [c - q, b], [c - q, H], [c + q, H], [c + q, b], [w - t * .95, b], [w - t * .95, H], [w, H], [w, 0], [0, 0])]; set('Ш', w, sh); set('Щ', w + 40, sh, P([w - 5, b], [w + 40, b], [w + 40, -118], [w + 40 - f, -118], [w + 40 - f, 2], [w - 5, 2])); }
  w = W(632); set('Ю', w, box(0, 0, t, H), box(t - 2, M - 10 - bm / 2, w - W(414) + 8, M - 10 + bm / 2), ring(w - W(414), 0, w, H));
  w = W(588); set('Ф', w, ring(0, 104, w, H - 96, t * .92, b * .94), box((w - t * .94) / 2, -14, (w + t * .94) / 2, H + 14));
  // digits share one width, so times and speed never jump
  w = W(412); set('0', w, ring(0, 0, w, H)); { const x = (w - t) / 2 + 34; set('1', w, P([x, 0], [x, H - 176], [x - 116, H - 226], [x - 116, H - 226 + b * 1.02], [x + 24, H], [x + t, H], [x + t, 0])); }
  set('2', w, P([0, 494], [0, H, R], [w, H, R], [w, 404, 74], [t * 1.2, b], [w, b], [w, 0], [0, 0], [0, b * 1.12, 30], [w - t, 452, 36], [w - t, H - b, r], [t, H - b, r], [t, 494]));
  const Z3 = P([0, H, R], [w - 8, H, R], ...notch(w - 8, w), [w, 0, R], [0, 0, R], [0, 212], [t, 212], [t, b, r], [w - t, b, r], [w - t, M - bm / 2, r], [104, M - bm / 2], [104, M + bm / 2], [w - 8 - t, M + bm / 2, r], [w - 8 - t, H - b, r], [t, H - b, r], [t, H - 206], [0, H - 206]); set('3З', w, Z3);
  s = t * 1.02; set('4', w, P([0, 132], [0, 132 + b * .98], [150, H], [150 + s, H], [s * .98, 130 + b], [w, 130 + b], [w, 132]), box(w - t - 44, 0, w - 44, 446));
  set('5', w, P([6, H], [w - 14, H], [w - 14, H - b], [t, H - b], [t, M + 62], ...S5(1), [6, M + 62 - b]));
  const six = [P([0, 0, R], [0, H, R], [w - 4, H, R], [w - 4, H - 196], [w - 4 - t, H - 196], [w - 4 - t, H - b, r], [t, H - b, r], [t, M + 58], [w, M + 58, R], [w, 0, R]), hole(t, b, w - t, M + 58 - b)]; set('6', w, six); set('9', w, turn(six, w));
  set('7', w, P([0, H], [w, H], [w, H - b * .92], [t * 1.42, 0], [t * .34, 0], [w - t * 1.08, H - b], [0, H - b]));
  set('8', w, P([8, H, R], [w - 8, H, R], ...notch(w - 8, w), [w, 0, R], [0, 0, R], ...notch(w - 8, w).reverse().map(([x, y, q]) => [w - x, y, q])), hole(t + 4, M + bm / 2, w - t - 4, H - b), hole(t, b, w - t, M - bm / 2));
  // signs
  const d = t * .98; set('.', d, box(0, 0, d, d * .94)); const tail = (y, z = d) => P([0, y], [0, y + d * .94], [z, y + d * .94], [z, y + 6], [z * .62, y - 104], [z * .02, y - 104], [z * .3, y]); set(',', d, tail(0)); set(':', d, box(0, 86, d, 86 + d * .94), box(0, 418, d, 418 + d * .94)); set(';', d, tail(86), box(0, 418, d, 418 + d * .94));
  set('!', d, box(0, 0, d, d * .88), P([d * .16, 210], [0, H], [d, H], [d * .84, 210])); w = W(384); set('?', w, P([0, 500], [0, H, R], [w, H, R], [w, 340, R], [w * .5 + t * .42, 340, 20], [w * .5 + t * .42, 208], [w * .5 - t * .56, 208], [w * .5 - t * .56, 340 + b * .94, R * .5], [w - t, 340 + b * .94, r], [w - t, H - b, r], [t, H - b, r], [t, 500]), box(w * .5 - t * .56, 0, w * .5 + t * .42, d * .88));
  const bar = b * .9, y = 318; set('-‑', 236, box(0, y, 236, y + bar)); set('–', 380, box(0, y, 380, y + bar)); set('—', 620, box(0, y, 620, y + bar)); w = 384; const c = y + bar / 2; set('−', w, box(0, y, w, y + bar)); set('+', w, P([0, c - bar / 2], [0, c + bar / 2], [w / 2 - bar / 2, c + bar / 2], [w / 2 - bar / 2, c + w / 2], [w / 2 + bar / 2, c + w / 2], [w / 2 + bar / 2, c + bar / 2], [w, c + bar / 2], [w, c - bar / 2], [w / 2 + bar / 2, c - bar / 2], [w / 2 + bar / 2, c - w / 2], [w / 2 - bar / 2, c - w / 2], [w / 2 - bar / 2, c - bar / 2]));
  { w = 372; const q = bar * .74, v = (a, e) => [w / 2 + a, c - 20 + e]; const l = w / 2; set('×', w, P(v(-l, -l + q), v(-l + q, -l), v(l, l - q), v(l - q, l)), P(v(l - q, -l), v(l, -l + q), v(-l + q, l), v(-l, l - q))); }
  w = 372; set('/', w, P([0, -40], [t * .86, -40], [w, H + 20], [w - t * .86, H + 20])); set('|', t * .5, box(0, -60, t * .5, H + 30)); set('=', 384, box(0, y - 90, 384, y - 90 + bar), box(0, y + 90, 384, y + 90 + bar));
  { w = 676; const u = 262, tt = t * .62, bb = b * .64; set('%', w, ring(0, H - 330, u, H, tt, bb, R * .72, r * .7), ring(w - u, 0, w, 330, tt, bb, R * .72, r * .7), P([w / 2 - 172, 0], [w / 2 - 172 + t * .74, 0], [w / 2 + 172, H], [w / 2 + 172 - t * .74, H])); }
  set('°', 220, ring(0, H - 230, 220, H, 62, 62, 80, 34)); set('·', d * .8, box(0, 300, d * .8, 300 + d * .78)); set('•', 210, box(0, 254, 210, 464, 100)); { const q = d * .92, a = P([q * .1, H - 230], [0, H], [q, H], [q * .74, H - 230]); set('\'’ʼ‘', q, a); set('"“”', q * 2 + 34, a, { p: a.p.map(([x, y]) => [x + q + 34, y]) }); }
  { const g = (x) => P([x, 330], [x + 134, 556], [x + 134 + t * .82, 556], [x + t * .84, 330], [x + 134 + t * .82, 104], [x + 134, 104]), q = 134 + t * .82, e = q * .82, L = [g(0), g(e)], w = q + e; set('«', w, L); set('»', w, flip(L, w)); set('‹<', q, g(0)); set('›>', q, flip([g(0)], q)); }
  { const q = P([t * .9, -70, 0], [0, 40, 60], [0, H - 20, 60], [t * .9, H + 80, 0], [t * 1.55, H + 80], [t * .98, H - 60, 50], [t * .98, 70, 50], [t * 1.55, -70]); w = t * 1.55; set('(', w, q); set(')', w, flip([q], w)); }
  { const base = N, w = W(442); set('№', w + 300, base, ring(w + 46, 250, w + 300, 620, t * .6, b * .62, R * .7, r * .7), box(w + 46, 96, w + 300, 96 + b * .7)); }
  { w = 560; const q = 300, aa = P([w, q], [w - 270, q + 270], [w - 270 - t * 1.1, q + 270], [w - 60 - t * 1.1 - b / 2, q + b / 2 + 0], [0, q + b / 2], [0, q - b / 2], [w - 60 - t * 1.1 - b / 2, q - b / 2], [w - 270 - t * 1.1, q - 270], [w - 270, q - 270]); set('→', w, aa); set('←', w, flip([aa], w)); }
  set('…', d * 3 + 120, box(0, 0, d, d * .94), box(d + 60, 0, d * 2 + 60, d * .94), box(d * 2 + 120, 0, d * 3 + 120, d * .94)); G[' '] = { w: 170, c: [] }; G['\u00a0'] = G[' '];
  return G;
}
const cache = {}; const face = w => cache[w] ||= glyphs(WEIGHTS[w]);
// rounded contour -> [{x,y,on}] with one quadratic per corner (gives the squircle look)
function trace(o, slant) {
  let p = o.p.map(([x, y, q = 0]) => [x, y, q]); let A = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; A += a[0] * b[1] - b[0] * a[1]; } if ((A > 0) !== !!o.h) p.reverse();   // fills clockwise, holes the other way
  const out = [], n = p.length, pt = (x, y, on) => out.push({ x: Math.round(x + y * slant), y: Math.round(y), on });
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], c = p[i], b = p[(i + 1) % n], la = Math.hypot(a[0] - c[0], a[1] - c[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]), ra = Math.min(c[2], a[2] ? la * .5 : la), rb = Math.min(c[2], b[2] ? lb * .5 : lb), q = Math.min(ra, rb);
    if (q < 3) { pt(c[0], c[1], 1); continue; }
    pt(c[0] + (a[0] - c[0]) * q / la, c[1] + (a[1] - c[1]) * q / la, 1); pt(c[0], c[1], 0); pt(c[0] + (b[0] - c[0]) * q / lb, c[1] + (b[1] - c[1]) * q / lb, 1);
  }
  return out;
}
export const SLANT = .176;                              // tan 10 deg, the angle of every slanted edge in the interface
/** outline of a line of text as an SVG path (y down, capitals from y=0 to y=720), used by the logo: {d, w} */
export function textPath(text, { weight = 900, slant = 0, track = 0, x = 0, y = 0, size = H } = {}) {
  const G = face(weight), sb = WEIGHTS[weight].sb, z = size / H; let d = '', cx = 0;
  for (const ch of text) { const g = G[ch] || G['-']; cx += sb; for (const c of g.c) { const p = trace(c, slant), n = p.length, X = q => +(x + (q.x + cx) * z).toFixed(1), Y = q => +(y + (H - q.y) * z).toFixed(1); for (let i = 0; i < n; i++) { const q = p[i]; d += !i ? `M${X(q)} ${Y(q)}` : q.on ? `L${X(q)} ${Y(q)}` : `Q${X(q)} ${Y(q)} ${X(p[++i % n])} ${Y(p[i % n])}`; } d += 'Z'; } cx += g.w + sb + track; }
  return { d, w: (cx - track) * z };
}
// ------------------------------------------------------------------ minimal TrueType writer
function ttf(weight, italic) {
  const G = face(weight), { sb } = WEIGHTS[weight], sl = italic ? SLANT : 0, list = Object.keys(G), gl = [{ w: 300, c: [{ p: [[0, 0], [0, H], [300, H], [300, 0]] }] }], ids = new Map(), seen = new Map();
  for (const ch of list) { const g = G[ch]; if (!seen.has(g)) { seen.set(g, gl.length); gl.push(g); } ids.set(ch.codePointAt(0), seen.get(g)); const lo = ch.toLowerCase(); if (lo !== ch && lo.length === 1) ids.set(lo.codePointAt(0), seen.get(g)); }
  const buf = () => { const a = []; const o = { a, u8: v => a.push(v & 255), u16: (...v) => { for (const x of v) a.push(x >> 8 & 255, x & 255); return o; }, u32: (...v) => { for (const x of v) a.push(x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255); return o; }, str: s => { for (const c of s) a.push(c.charCodeAt(0)); return o; } }; return o; };
  const glyf = buf(), loca = buf(), hmtx = buf(); let xMin = 1e9, yMin = 1e9, xMax = -1e9, yMax = -1e9, mp = 0, mc = 0, adv = 0;
  for (const g of gl) {
    loca.u32(glyf.a.length); const cs = g.c.map(c => trace(c, sl).map(p => ({ ...p, x: p.x + sb - (italic ? 62 : 0) }))), all = cs.flat(), aw = Math.round(g.w + 2 * sb); adv = Math.max(adv, aw);
    if (!all.length) { hmtx.u16(aw, 0); continue; }
    const x0 = Math.min(...all.map(p => p.x)), x1 = Math.max(...all.map(p => p.x)), y0 = Math.min(...all.map(p => p.y)), y1 = Math.max(...all.map(p => p.y)); xMin = Math.min(xMin, x0); xMax = Math.max(xMax, x1); yMin = Math.min(yMin, y0); yMax = Math.max(yMax, y1); mp = Math.max(mp, all.length); mc = Math.max(mc, cs.length);
    hmtx.u16(aw, x0); glyf.u16(cs.length, x0, y0, x1, y1); let e = -1; for (const c of cs) glyf.u16(e += c.length); glyf.u16(0); all.forEach((p, i) => glyf.u8(p.on | (i ? 0 : 64)));   // 64: overlapping contours are allowed
    let q = 0; for (const p of all) { glyf.u16(p.x - q); q = p.x; } q = 0; for (const p of all) { glyf.u16(p.y - q); q = p.y; } while (glyf.a.length & 3) glyf.u8(0);
  }
  loca.u32(glyf.a.length);
  const codes = [...ids.keys()].sort((a, b) => a - b), n = codes.length + 1, p2 = 2 ** Math.floor(Math.log2(n)), cm = buf().u16(0, 1, 3, 1).u32(12).u16(4, 16 + 8 * n, 0, n * 2, p2 * 2, Math.log2(p2), (n - p2) * 2);
  cm.u16(...codes, 0xffff); cm.u16(0); cm.u16(...codes, 0xffff); cm.u16(...codes.map(c => ids.get(c) - c & 0xffff), 1); cm.u16(...codes.map(() => 0), 0);
  // kerning of the open pairs
  const pairs = new Map(), kern = (L, Rr, v) => { for (const l of L) for (const q of Rr) if (G[l] && G[q]) pairs.set(seen.get(G[l]) << 16 | seen.get(G[q]), v); };
  kern('ГҐТTУYVPРF', 'АAЛДJ', -56); kern('ГҐТTУYVPРF', '.,…', -84); kern('АA', 'ТTУYVЧ', -50); kern('L', 'TYV', -56); kern('КKЖХX', 'ОOСCЄGQФ', -22); kern('ГҐТTУY', 'ОOСCЄ', -22); kern('ОODЮФЬ', 'АAЛДУXХЖYV', -16); kern('7', '.,/4', -50); kern('ЬЛ', 'ТTЧ', -34);
  const ks = [...pairs].sort((a, b) => a[0] - b[0]), kn = ks.length, k2 = 2 ** Math.floor(Math.log2(kn)), kt = buf().u16(0, 1, 0, 14 + kn * 6, 1, kn, k2 * 6, Math.log2(k2), (kn - k2) * 6); for (const [q, v] of ks) { kt.u32(q); kt.u16(v); }
  const names = [[1, 'Rush Display'], [2, italic ? 'Italic' : 'Regular'], [3, 'RushDisplay' + weight + +italic], [4, 'Rush Display ' + weight], [5, 'Version 1.0'], [6, 'RushDisplay-' + weight + (italic ? 'I' : 'R')]], nm = buf().u16(0, names.length, 6 + 12 * names.length); let off = 0; for (const [id, s] of names) { nm.u16(3, 1, 0x409, id, s.length * 2, off); off += s.length * 2; } for (const [, s] of names) for (const c of s) nm.u16(c.charCodeAt(0));
  const asc = 900, desc = -200, T = {
    'OS/2': buf().u16(4, 520, weight, 3, 0, 650, 600, 0, 75, 650, 600, 0, 350, 60, 300, 0).a.concat(Array(10).fill(0), [0, 0, 2, 3], Array(12).fill(0), [82, 85, 83, 72], buf().u16(italic ? 1 : 64, 32, codes.at(-1), asc, desc, 0, 940, 260).u32(5, 0).u16(H, H, 0, 32, 2).a),
    cmap: cm.a, glyf: glyf.a, head: buf().u32(0x10000, 0x10000, 0, 0x5F0F3CF5).u16(11, UPM).u32(0, 0, 0, 0).u16(xMin, yMin, xMax, yMax, italic ? 2 : 0, 8, 2, 1, 0).a,
    hhea: buf().u16(1, 0, asc, desc, 0, adv, xMin, 0, xMax, 1, 0, 0, 0, 0, 0, 0, 0, gl.length).a, hmtx: hmtx.a, kern: kt.a, loca: loca.a, maxp: buf().u16(1, 0, gl.length, mp, mc, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0).a, name: nm.a, post: buf().u32(0x30000, italic ? -10 * 65536 : 0).u16(-100, 50).u32(0, 0, 0, 0, 0).a };
  const tags = Object.keys(T).sort((a, b) => a < b ? -1 : 1), nt = tags.length, pw = 2 ** Math.floor(Math.log2(nt)), hd = buf().u32(0x10000).u16(nt, pw * 16, Math.log2(pw), (nt - pw) * 16), sum = a => { let s = 0; for (let i = 0; i < a.length; i += 4) s = (s + ((a[i] << 24 | a[i + 1] << 16 | a[i + 2] << 8 | a[i + 3]) >>> 0)) >>> 0; return s; };
  let at = 12 + nt * 16, headAt = 0, body = []; for (const g of tags) { const a = T[g].slice(), len = a.length; while (a.length & 3) a.push(0); if (g === 'head') headAt = at; hd.str(g).u32(sum(a), at, len); at += a.length; body.push(a); }
  const out = Uint8Array.from([hd.a, ...body].flat()); new DataView(out.buffer).setUint32(headAt + 8, 0xB1B0AFBA - sum(out) >>> 0); return out;
}
export const buildFont = ttf;
/** registers the four cuts as font-family "Rush"; resolves false when the browser refuses (CSS then falls back to the system stack) */
export async function installFont() {
  try { const F = await Promise.all([[900, 0], [900, 1], [600, 0], [600, 1]].map(([w, i]) => new FontFace('Rush', ttf(w, !!i).buffer, { weight: String(w), style: i ? 'italic' : 'normal' }).load())); F.forEach(f => document.fonts.add(f)); return true; } catch (e) { console.warn('display face not available', e); return false; }
}
