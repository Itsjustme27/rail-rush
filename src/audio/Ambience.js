// Air and ground of the newer maps: seamless loops made here from noise and sines (nothing is recorded). Each map only makes the loops that it needs, once.
const SR = 48000, TAU = Math.PI * 2, mk = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2147483648 - 1;
/** two-pole state variable filter; mode 0 low, 1 band */
const svf = (q, mode) => { let l = 0, b = 0; const k = 1 / q; return (x, hz) => { const f = 2 * Math.sin(Math.PI * Math.min(hz, 7600) / SR); l += f * b; const h = x - l - k * b; b += f * h; return mode ? b * k : l; }; };
/** fn(c) -> (t, i) => sample. The end is blended into the start with equal power, so the loop has no seam */
function loop(ctx, sec, x, fn, peak, soft = 20000) {
  const n = Math.round(sec * SR), m = Math.round(x * SR), b = ctx.createBuffer(2, n, SR); let top = 0;
  for (let c = 0; c < 2; c++) { const f = fn(c), t = new Float32Array(n + m), d = b.getChannelData(c); const k1 = 1 - Math.exp(-TAU * soft / SR); let y1 = 0, y2 = 0; for (let i = 0; i < n + m; i++) { y1 += (f(i / SR, i) - y1) * k1; y2 += (y1 - y2) * k1; t[i] = y2; } for (let i = 0; i < n; i++) { const k = i < m ? i / m : 1; d[i] = t[i] * Math.sqrt(k) + (i < m ? t[n + i] * Math.sqrt(1 - k) : 0); top = Math.max(top, Math.abs(d[i])); } }
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), g = peak / (top || 1); for (let i = 0; i < n; i++) d[i] *= g; } return { b, c: { n, pre: 0, loop: 1 } };
}
const bump = (t, at, w) => { const u = (t - at) / w; return u > -3 && u < 3 ? Math.exp(-u * u) : 0; };
const MAKE = {
  // far traffic: a low rumble, cars passing on wet streets, two distant horns, the soft chirp of a crossing
  amb_city: ctx => loop(ctx, 12, 1, c => { const r = mk(31 + c * 7), lo = svf(.8, 0), hi = svf(.9, 1), hn = svf(1.2, 0), P = Array.from({ length: 9 }, (_, i) => [.6 + i * 1.33 + r() * .4, .55 + .35 * Math.abs(r()), .4 + .6 * Math.abs(r()), 900 + 900 * Math.abs(r())]);
    return t => { const w = r(); let a = 0, hz = 0; for (const p of P) { const k = bump(t, p[0] + c * .12, p[1]) * p[2]; a += k; hz += k * p[3]; } const h = (bump(t, 3.4, .16) + .8 * bump(t, 3.85, .12)) * .05 + bump(t, 9.1, .30) * .035, s = Math.sin(TAU * 392 * t) + Math.sin(TAU * 494 * t) * .8 + .4 * Math.sin(TAU * 784 * t), ch = t % 1.5 < .09 && t > 5.5 && t < 8.6 ? Math.sin(TAU * 1480 * t) * Math.sin(Math.PI * (t % 1.5) / .09) * .02 : 0; return lo(w, 150 + 40 * Math.sin(TAU * t / 6)) * 2.6 + hi(w, hz / (a + .05) + 300) * a * .55 + hn(s, 1400) * h + ch; }; }, .8, 1500),
  // mountain wind: gusts that move a wide resonance, with a thin whistle on the crests
  amb_wind: ctx => loop(ctx, 12, 1.5, c => { const r = mk(57 + c * 5), a = svf(1.6, 1), b = svf(9, 1), l = svf(.7, 0); return t => { const w = r(), g = .55 + .28 * Math.sin(TAU * t / 12 * 2 + c * .5) + .17 * Math.sin(TAU * t / 12 * 5 + 1 + c); return a(w, 240 + 420 * g) * g * 1.6 + b(w, 760 + 520 * g) * g * g * .34 + l(w, 110) * .9; }; }, .8, 2200),
  // forest: needles in the wind and a few birds
  amb_forest: ctx => loop(ctx, 14, 1, c => { const r = mk(83 + c * 3), a = svf(.8, 1), b = svf(.7, 0), B = [[1.2, 3100, .8], [1.5, 3500, .7], [4.6, 4200, .5], [4.8, 3900, .5], [5.0, 4300, .5], [8.3, 2700, .8], [8.75, 2500, .8], [11.4, 3700, .5], [11.6, 3900, .45]]; return t => { const w = r(), g = .55 + .3 * Math.sin(TAU * t / 14 * 3 + c) + .15 * Math.sin(TAU * t / 14 * 7); let s = 0; for (const [at, hz, v] of B) { const u = (t - at) / .13; if (u > 0 && u < 1) s += Math.sin(TAU * (hz * t + 26 * Math.sin(TAU * 11 * t))) * Math.sin(Math.PI * u) ** 2 * v * (c === (hz > 3600 ? 1 : 0) ? .10 : .05); } return a(w, 3400 + 900 * g) * g * .42 + b(w, 260) * .5 * g + s; }; }, .7, 3600),
  // desert: a dry low wind, grains hissing over the ground
  amb_desert: ctx => loop(ctx, 12, 1.5, c => { const r = mk(101 + c * 9), a = svf(1.3, 1), h = svf(.9, 1), l = svf(.7, 0); return t => { const w = r(), g = .5 + .32 * Math.sin(TAU * t / 12 + c * .6) + .18 * Math.sin(TAU * t / 12 * 4 + 2), z = Math.max(0, g - .35); return a(w, 160 + 260 * g) * g * 1.7 + h(w, 5200 + 1200 * z) * z * z * .9 * (.7 + .3 * Math.sin(TAU * 9 * t + 3 * Math.sin(TAU * t / 3))) + l(w, 80) * 1.1; }; }, .8, 3200),
  // tyres in loose snow: soft and full of small crunches
  roll_snow: ctx => loop(ctx, 2, .15, c => { const r = mk(131 + c), a = svf(.8, 0), b = svf(2.2, 1); let e = 0, hz = 900; return () => { const w = r(); if (r() > .9925) { e = Math.min(1.6, e + .5 + .6 * Math.abs(r())); hz = 700 + 1500 * Math.abs(r()); } e *= .9968; return a(w, 620) * .9 + b(w, hz) * e * .8; }; }, .8),
  // tyres in sand: a dry hiss with grit
  roll_sand: ctx => loop(ctx, 2, .15, c => { const r = mk(151 + c), a = svf(.7, 1), b = svf(3, 1); let e = 0; return () => { const w = r(); if (r() > .990) e = Math.min(1.2, e + .7 * Math.abs(r())); e *= .990; return a(w, 2600) * .7 + b(w, 5200) * e * .8; }; }, .8, 5200),
  // planks: every board gives a knock, the hollow deck answers
  roll_wood: ctx => loop(ctx, 2, .05, c => { const r = mk(171 + c), a = svf(5, 1), b = svf(3, 1), n = svf(.7, 0); let k = 0, g = 1; return (t, i) => { if (i % 6000 === 0) { k = 1; g = .75 + .25 * Math.abs(r()); } const w = r(), p = w * k * g; k *= .9984; return a(p, 150) * 3 + b(p, 420) * 1.5 + n(w, 500) * .22; }; }, .85) };
const NEED = { tokyo: ['amb_city', 'amb_wind'], alpine: ['amb_wind', 'amb_forest', 'roll_snow', 'roll_wood'], desert: ['amb_desert', 'roll_sand'] };
/** makes the missing loops of this map and puts them among the sounds B */
export function prepareAmbience(ctx, B, map) { if (ctx) for (const n of NEED[map] || []) B[n] ||= MAKE[n](ctx); }
export const LOOPS = Object.keys(MAKE);
const cl = x => x < 0 ? 0 : x > 1 ? 1 : x, st = { city: 0, wind: 0, forest: 0, wall: 0, sand: 0 }, ORDER = Object.keys(st);
/** once per frame. a: the frame of AudioManager.update, live: 0 while rewinding. Returns how close the walls are (echo) */
export function ambience(fx, K, a, dt, v, live, gnd, tun, slow) {
  const p = a.place || [0, 0, 0, 0, 0], k = 1 - Math.exp(-dt * 1.4); ORDER.forEach((n, i) => { st[n] += (p[i] - st[n]) * k; }); const out = live * (1 - .93 * tun), des = a.map === 'desert' ? 1 : 0, L = (n, g, r) => fx.loop(n, g, r * slow, .08, 'env');
  L('amb_city', out * .40 * st.city, 1); L('amb_wind', out * .34 * (1 - des) * st.wind * (a.stormy ? 1.35 : 1), 1 + .1 * cl(v / 90)); L('amb_forest', out * .30 * st.forest, 1); L('amb_desert', out * des * (.26 * st.wind + .34 * st.sand), 1 + .12 * st.sand);
  const s = a.surface | 0, g = live * gnd; L('roll_snow', s === K.SNOW ? g * .62 * cl(v / 26) ** .8 : 0, .75 + .6 * cl(v / 60)); L('roll_sand', s === K.SAND ? g * .55 * cl(v / 26) ** .8 : 0, .8 + .5 * cl(v / 70)); L('roll_wood', s === K.WOOD ? g * .60 * cl(v / 14) ** .7 : 0, Math.min(2.4, .25 + v / 24)); return st.wall * (1 - tun);
}
