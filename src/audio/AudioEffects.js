// Sound effects: table of the one-shots, their player, sustained loops (tyres, wind, brakes, rain ...) and the tunnel reverb.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, num = (x, d = 0) => Number.isFinite(x) ? x : d;
// [bus, level, number of variants, file]. bus: w = effects in the world (slow motion filter, tunnel, silent in the pause menu), e = environment in the world, x = big events (no filter), y = big environment events, u = interface, m = music
export const SHOTS = {
  pop: ['w', .42, 4], shift_v8: ['w', .34], shift_f6: ['w', .30], shift_v12: ['w', .32], shift_ev1: ['w', .20], shift_ev2: ['w', .22],
  wood: ['x', 1.15, 3], crate: ['w', .70, 2], cone: ['w', .45, 2], barrel: ['w', .62, 2], carhit: ['w', .80, 2], land: ['w', .78, 2], land_light: ['w', .60, 0, 'land0'], land_heavy: ['w', .95, 0, 'land1'], splash: ['e', .45], whoosh: ['w', .40],
  boom: ['x', 1.7], collapse: ['x', .55], thunder: ['y', .55], horn: ['e', .5],
  beep: ['u', .46], go: ['u', .62], ui_move: ['u', .22], ui_select: ['u', .30], ui_back: ['u', .28], skill: ['u', .24], bank: ['u', .40], lost: ['u', .42], checkpoint: ['u', .46], medal: ['u', .55], stinger_win: ['m', .95], stinger_ok: ['m', .95] };
export const ALIAS = { win: 'stinger_win', lose: 'stinger_ok', move: 'ui_move', select: 'ui_select', back: 'ui_back', count: 'beep', explosion: 'boom', smash: 'wood', hit: 'carhit', nearmiss: 'whoosh' };
export const SOUND_NAMES = Object.keys(SHOTS);
export function tunnelIR(ctx) {                                                    // concrete tube: dense early flutter between the walls, 2 s tail that loses its highs
  const n = 48000 * 2, b = ctx.createBuffer(2, n, 48000); let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2147483648 - 1;
  for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let l = 0, m = 0; for (let i = 0; i < n; i++) { const t = i / 48000; l += (rnd() - l) * (.10 + .55 * Math.exp(-t * 3.2)); m += (l - m) * .012; x[i] = (l - m) * Math.exp(-t * 3.1) * (1 - Math.exp(-t / .010)); } for (let k = 1; k < 13; k++) { const i = (.0124 * k + .0013 * ((k * 7 + c * 3) % 5)) * 48000 | 0, g = .9 * .76 ** k * (k + c & 1 ? 1 : -.8); for (let j = 0; j < 24; j++) x[i + j] += g * (1 - j / 24); } const e = 960; for (let i = 0; i < e; i++) x[n - 1 - i] *= i / e; } return b;
}
/** brake pads on the discs: filtered noise with the slow unevenness of a warm disc. Made here, seamless. */
export function brakeLoop(ctx) {
  const n = 48000 * 2, x = 4800, b = ctx.createBuffer(2, n, 48000); let s = 11; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2147483648 - 1;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c), t = new Float32Array(n + x); let l = 0, h = 0, p = 0, q = 0; for (let i = 0; i < n + x; i++) { const w = rnd(); l += (w - l) * .34; h += (l - h) * .10; const y = l - h; p += .27 * (y - p - .5 * q); q += .27 * p; t[i] = (y * .55 + p * .9) * (.75 + .18 * Math.sin(i / n * 2 * Math.PI * 14) + .07 * Math.sin(i / n * 2 * Math.PI * 28 + 1)); } for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = (t[i] * Math.sqrt(k) + (i < x ? t[n + i] * Math.sqrt(1 - k) : 0)) * .9; } } return b;
}
/** k: { ctx(), N(), B, G, par, set, source, slow(), onHit(name, gain) } */
export function createEffects(k) {
  const { N, B, G, par, set, source } = k, loops = new Map(), live = new Set(); let boomT = -9;
  function play(name, o = {}) {
    const ctx = k.ctx(), n = N(); if (!ctx || !n) return false; name = ALIAS[name] || name; let d = SHOTS[name], file = name; const now = ctx.currentTime;
    if (!d) { const m = /^(.*?)(\d)$/.exec(name); d = m && SHOTS[m[1]]; if (!d) return false; } else if (d[3]) file = d[3]; else if (d[2]) file = name + (o.variant ?? Math.random() * d[2] | 0) % d[2];
    if (!B[file]) return false; if (name === 'boom') { if (now - boomT < 1.5) return false; boomT = now; } k.onHit(name, clamp(num(o.gain, 1)));
    if (live.size >= 14) { let q = null; for (const l of live) if (!q || l.g < q.g) q = l; q.kill(); }
    const t = now + Math.max(0, num(o.delay)), g = ctx.createGain(); g.gain.value = d[1] * clamp(num(o.gain, 1), 0, 3); let out = g; const pan = clamp(num(o.pan), -1, 1); if (pan) { out = ctx.createStereoPanner(); out.pan.value = pan; g.connect(out); }
    const inWorld = d[0] === 'w' || d[0] === 'e'; out.connect({ w: n.fx.n, e: n.env.n, x: n.big.n, y: n.bigEnv.n, u: n.ui.n, m: n.sting.n }[d[0]]); const s = source(file, g, clamp(num(o.rate, 1), .1, 4) * (inWorld ? k.slow() : 1), t); if (!s) { out.disconnect(); return false; }
    const v = { g: g.gain.value * (d[0] === 'm' ? 9 : 1), kill() { live.delete(v); try { g.gain.setTargetAtTime(0, ctx.currentTime, .015); s.stop(ctx.currentTime + .1); } catch (e) { /* already over */ } } }; live.add(v); s.onended = () => { live.delete(v); out.disconnect(); }; return true;
  }
  /** sustained effect: its source exists only while it is audible. to = name of the bus */
  function loop(name, g, rate = 1, tc = .05, to = 'fx') {
    let l = loops.get(name); const now = k.ctx().currentTime; if (!l) { if (g < .004 || !B[name]) return; l = { g: G(0, N()[to].n), s: null, r: null, t: 0 }; loops.set(name, l); }
    if (g < .004) g = 0; if (g > 0) { l.t = now; if (!l.s) { l.s = source(name, l.g.n, rate, 0, Math.random()); l.r = l.s && par(l.s.playbackRate); } } else if (l.s && now - l.t > 1.5) { l.s.stop(); l.s.disconnect(); l.s = null; }
    set(l.g, g, tc); if (l.s) set(l.r, Math.max(.05, rate), .04);
  }
  return { play, loop, loops, live, quiet() { for (const n of loops.keys()) loop(n, 0, 1, .05); }, killAll() { for (const l of [...live]) l.kill(); }, active: () => [...loops].filter(([, l]) => l.s && l.g.v > 0).map(([n]) => n) };
}
