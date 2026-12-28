// Game audio. Everything it plays is in assets/snd_* (made by tools/audio/build.sh); this file is the mixer: engines, tyre and wind loops, one-shots, adaptive music.
// Safe to call at any time: before init() has finished (or when a browser cannot decode Opus) every call is a silent no-op.
import { K } from '../track.js';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const num = (x, d = 0) => Number.isFinite(x) ? x : d;
const SR = 48000, C0 = 343;
// ---- one-shots: [bus, level, number of variants]. bus: w = world (slow motion filter, tunnel, silent in the pause menu), x = big events (no filter), u = interface, m = music
const SHOTS = {
  pop: ['w', .42, 4], shift_v8: ['w', .34], shift_f6: ['w', .30], shift_v12: ['w', .32], shift_ev1: ['w', .20], shift_ev2: ['w', .22],
  wood: ['x', 1.15, 3], crate: ['w', .70, 2], cone: ['w', .45, 2], barrel: ['w', .62, 2], carhit: ['w', .80, 2], land: ['w', .78, 2], land_light: ['w', .60, 0, 'land0'], land_heavy: ['w', .95, 0, 'land1'], splash: ['w', .45], whoosh: ['w', .40],
  boom: ['x', 1.7], collapse: ['x', .55], thunder: ['x', .55], horn: ['w', .5],
  beep: ['u', .46], go: ['u', .62], ui_move: ['u', .22], ui_select: ['u', .30], ui_back: ['u', .28], skill: ['u', .24], bank: ['u', .40], lost: ['u', .42], checkpoint: ['u', .46], medal: ['u', .55], stinger_win: ['m', .95], stinger_ok: ['m', .95] };
const ALIAS = { win: 'stinger_win', lose: 'stinger_ok', move: 'ui_move', select: 'ui_select', back: 'ui_back', count: 'beep', explosion: 'boom', smash: 'wood', hit: 'carhit', nearmiss: 'whoosh' };
export const COMP = { threshold: -7, knee: 6, ratio: 10, attack: .003, release: .16 };
export const SOUND_NAMES = Object.keys(SHOTS);
// ---- engines: level, off-load level, pop pitch, stereo loops come from the meta file
const ENG = { v8: { g: 1.02, off: .62, pop: .88, idle: .30, cut: 1 }, f6: { g: 1.00, off: .58, pop: 1.22, idle: .26, cut: 1 }, v12: { g: .98, off: .58, pop: 1.12, idle: .26, cut: 1 },
  ev1: { g: .86, off: .60, idle: 0, inv: [8200, [[0, .0045], [1, .003], [-1, .003]], 700] }, ev2: { g: .96, off: .62, idle: 0, inv: [4700, [[0, .010], [1, .009], [-1, .009]], 1500] } };

export function createAudio(loadAsset, opt = {}) {
  let ctx = null, meta = null, N = null, pre = null, inited = null, done = false, prog = 0, scene = 'menu', vol = { master: 1, music: 1, sfx: 1 }, engine = null, eng = null;
  const B = {}, riv = new Map(), loops = new Map(), live = new Set();
  // ---------------------------------------------------------------- loading
  async function decodeAll() {
    const dec = opt.decoder || new OfflineAudioContext(2, 128, SR), tick = () => new Promise(r => setTimeout(r));
    meta = JSON.parse(new TextDecoder().decode(await loadAsset('snd_meta.json'))); const names = Object.keys(meta.clips), total = names.reduce((a, k) => a + meta.clips[k].l, 0); let got = 0;
    for (const f of ['snd_menu.bin', 'snd_fx.bin', 'snd_race.bin']) {
      const l = names.filter(k => meta.clips[k].f === f); if (!l.length) continue; let raw; try { raw = await loadAsset(f); } catch (e) { continue; } if (!raw) continue; await tick();
      for (let i = 0; i < l.length; i += 10) { await Promise.all(l.slice(i, i + 10).map(async k => { const c = meta.clips[k]; try { const b = await dec.decodeAudioData(raw.slice(c.o, c.o + c.l)); if (c.pre) seam(b, c); B[k] = { b, c }; } catch (e) { /* codec missing: stays silent */ } got += c.l; prog = got / total; })); await tick(); if (ctx) begin(); }
    }
    done = true; if (ctx) begin();
  }
  // the coder leaves a tiny difference between the two ends of a loop: fade the last 5 ms into the pre-roll, which is the same music one loop earlier
  function seam(b, c) { const X = 240, S = c.pre, E = c.pre + c.n; if (b.length < E + 8) { c.bad = 1; return; } for (let k = 0; k < b.numberOfChannels; k++) { const x = b.getChannelData(k); for (let i = 0; i < X; i++) { const w = .5 - .5 * Math.cos(Math.PI * (i + 1) / X); x[E - X + i] += (x[S - X + i] - x[E - X + i]) * w; } for (let i = 0; i < 8; i++) x[E + i] = x[S + i]; } }
  const preload = () => pre || (pre = decodeAll().catch(e => { console.warn('audio', e); done = true; }));
  // ---------------------------------------------------------------- parameters without clicks: only moved by exponential approach, only when the target changed
  const par = p => ({ p, v: p.value }), set = (q, v, tc = .03, t = 0) => { if (!Number.isFinite(v) || (Math.abs(q.v - v) <= 1e-4 * Math.max(1, Math.abs(v)) && !t)) return; q.v = v; q.p.setTargetAtTime(v, Math.max(t, ctx.currentTime), tc); };
  const G = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); const o = par(n.gain); o.n = n; return o; };
  const LP = (f, to, q = .5) => { const n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); const o = par(n.frequency); o.n = n; return o; };
  function build() {
    N = {}; const clip = ctx.createWaveShaper(), n = 4097, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .8 ? a : .8 + .165 * Math.tanh((a - .8) / .165)); } clip.curve = cv; clip.connect(ctx.destination);      // last safety: never above .965
    const half = G(.5, clip), cmp = ctx.createDynamicsCompressor(); for (const k in COMP) cmp[k].value = COMP[k]; const mk = G(MAKEUP, half.n); cmp.connect(mk.n);
    N.master = G(0, cmp); N.mvol = G(1, N.master.n); N.svol = G(1, N.master.n); N.ui = G(1, N.svol.n); N.big = G(1, N.svol.n);
    N.scene = G(0, N.svol.n); N.wlp = LP(20000, N.scene.n); N.world = G(1, N.wlp.n); N.eng = G(1, N.world.n); N.duck = G(1, N.eng.n); N.cut = ctx.createGain(); N.cut.connect(N.duck.n);
    N.mduck = G(1, N.mvol.n); N.mlp = LP(20000, N.mduck.n); N.race = G(0, N.mlp.n); N.menu = G(0, N.mlp.n); N.sting = G(MUS, N.mvol.n);
    N.send = G(0); N.world.n.connect(N.send.n); N.conv = ctx.createConvolver(); N.conv.buffer = tunnelIR(); N.conv.connect(N.wlp.n); N.sendOn = 0; volumes(.01);
  }
  const MAKEUP = opt.makeup || .7415, MUS = .66;                       // MAKEUP undoes the automatic make-up gain that the Web Audio compressor adds with these settings (measured by tools/audio/test)
  function tunnelIR() {                                                    // concrete tube: dense early flutter between the walls, 2 s tail that loses its highs
    const n = SR * 2, b = ctx.createBuffer(2, n, SR); let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2147483648 - 1;
    for (let c = 0; c < 2; c++) { const x = b.getChannelData(c); let l = 0, m = 0; for (let i = 0; i < n; i++) { const t = i / SR; l += (rnd() - l) * (.10 + .55 * Math.exp(-t * 3.2)); m += (l - m) * .012; x[i] = (l - m) * Math.exp(-t * 3.1) * (1 - Math.exp(-t / .010)); } for (let k = 1; k < 13; k++) { const i = (.0124 * k + .0013 * ((k * 7 + c * 3) % 5)) * SR | 0, g = .9 * .76 ** k * (k + c & 1 ? 1 : -.8); for (let j = 0; j < 24; j++) x[i + j] += g * (1 - j / 24); } const e = 960; for (let i = 0; i < e; i++) x[n - 1 - i] *= i / e; } return b;
  }
  function volumes(tc = .05) { if (!N) return; set(N.master, vol.master ** 1.6, tc); set(N.mvol, vol.music ** 1.6, tc); set(N.svol, vol.sfx ** 1.6, tc); }
  // ---------------------------------------------------------------- sources
  function source(name, to, rate = 1, at = 0, off = null) {
    const q = B[name]; if (!q || q.c.bad) return null; const s = ctx.createBufferSource(); s.buffer = q.b; s.playbackRate.value = rate; s.connect(to); const a = (q.c.pre || 0) / SR;
    if (q.c.pre) { s.loop = true; s.loopStart = a; s.loopEnd = a + q.c.n / SR; } s.start(at, a + (off === null ? 0 : off * q.c.n / SR)); return s;
  }
  function play(name, o = {}) {
    if (!ctx || !N) return false; name = ALIAS[name] || name; let d = SHOTS[name], file = name; const now = ctx.currentTime;
    if (!d) { const m = /^(.*?)(\d)$/.exec(name); d = m && SHOTS[m[1]]; if (!d) return false; } else if (d[3]) file = d[3]; else if (d[2]) file = name + (o.variant ?? Math.random() * d[2] | 0) % d[2];
    if (!B[file]) return false; if (name === 'boom') { if (now - boomT < 1.5) return false; boomT = now; } if (/^(carhit|land_heavy|land1)/.test(name)) hitT = now; if (/^stinger/.test(name)) stingT = now;
    if (live.size >= 14) { let q = null; for (const l of live) if (!q || l.g < q.g) q = l; q.kill(); }
    const t = now + Math.max(0, num(o.delay)), g = ctx.createGain(); g.gain.value = d[1] * clamp(num(o.gain, 1), 0, 3); let out = g; const pan = clamp(num(o.pan), -1, 1); if (pan) { out = ctx.createStereoPanner(); out.pan.value = pan; g.connect(out); }
    out.connect({ w: N.world.n, x: N.big.n, u: N.ui.n, m: N.sting.n }[d[0]]); const s = source(file, g, clamp(num(o.rate, 1), .1, 4) * (d[0] === 'w' ? slowRate : 1), t); if (!s) return false;
    const v = { g: g.gain.value * (d[0] === 'm' ? 9 : 1), kill() { live.delete(v); try { g.gain.setTargetAtTime(0, ctx.currentTime, .015); s.stop(ctx.currentTime + .1); } catch (e) { } } }; live.add(v); s.onended = () => { live.delete(v); out.disconnect(); }; return true;
  }
  /** sustained effect that exists only while it is audible */
  function loop(name, g, rate = 1, tc = .05) {
    let l = loops.get(name); const now = ctx.currentTime; if (!l) { if (g < .004 || !B[name]) return; l = { g: G(0, N.world.n), s: null, r: null, t: 0 }; loops.set(name, l); }
    if (g < .004) g = 0; if (g > 0) { l.t = now; if (!l.s) { l.s = source(name, l.g.n, rate, 0, Math.random()); l.r = l.s && par(l.s.playbackRate); } } else if (l.s && now - l.t > 1.5) { l.s.stop(); l.s.disconnect(); l.s = null; }
    set(l.g, g, tc); if (l.s) set(l.r, Math.max(.05, rate), .04);
  }
  // ---------------------------------------------------------------- engines. All loops of an engine start together on cylinder 1 and are always sped up by the same factor, so they stay in phase while they are cross-faded.
  function bands(rel, r, w) { const n = rel.length; for (let i = 0; i < n; i++) w[i] = 0; if (r <= rel[0]) w[0] = 1; else if (r >= rel[n - 1]) w[n - 1] = 1; else { let i = 0; while (r > rel[i + 1]) i++; const f = Math.log(r / rel[i]) / Math.log(rel[i + 1] / rel[i]); w[i] = 1 - f; w[i + 1] = f; } return w; }
  class Engine {
    constructor(id, to, lite) {
      const M = meta.engines[id]; this.id = id; this.P = ENG[id]; this.lite = lite; this.ix = M.rel.map((_, i) => i).filter(i => !lite || i % 2 === (M.rel.length - 1) % 2); this.rel = this.ix.map(i => M.rel[i]); this.w = this.rel.map(() => 0); this.out = G(0, to); this.v = []; this.x = this.rel[0]; const t = ctx.currentTime + .03;
      this.ix.forEach((i, k) => { for (const on of lite ? [1] : [1, 0]) { const g = G(0, this.out.n), s = source(`e_${id}_${i}${on ? 'on' : 'off'}`, g.n, this.rel[0] / this.rel[k], t); if (s) this.v.push({ k, on, g, s, r: par(s.playbackRate) }); } });
      if (this.P.inv && !lite) this.osc = this.P.inv[1].map(([k, a]) => { const o = ctx.createOscillator(), g = G(0, this.out.n); o.frequency.value = this.P.inv[0]; o.connect(g.n); o.start(t); return { k, a, o, g, f: par(o.frequency) }; });
    }
    level(r, load) { const P = this.P; return P.g * mix(P.idle || 0, 1, P.idle ? clamp((r - .08) / .92) ** .62 : sst(0, .09, r) * (.45 + .55 * r ** .6)) * mix(P.off, 1, load); }
    set(r, load, gain, pitch = 1, tc = .025) {
      const R = Math.max(r, this.rel[0] * (this.P.idle ? .86 : .35)), w = bands(this.rel, R, this.w), l = this.lite ? 1 : sst(.02, .75, load); set(this.out, this.level(R, load) * gain, .035);
      for (const q of this.v) set(q.g, w[q.k] * (q.on ? l : 1 - l), .03);
      const x = Math.max(.012, R * pitch); if (Math.abs(x - this.x) > 1e-4 * x) { this.x = x; const now = ctx.currentTime; for (const q of this.v) q.r.p.setTargetAtTime(x / this.rel[q.k], now, tc); }      // all rates move together with one ratio and one time constant: the phase lock survives
      if (this.osc) for (const o of this.osc) { set(o.f, clamp((this.P.inv[0] + o.k * 2 * this.P.inv[2] * R) * mix(1, pitch, .8), 60, 15000), tc); set(o.g, o.a * sst(0, .05, r) * (.25 + .75 * load) * (1 - .5 * R), .05); }
    }
    stop(tc = .06) { set(this.out, 0, tc); const t = ctx.currentTime + tc * 8; for (const q of this.v) q.s.stop(t); if (this.osc) for (const o of this.osc) o.o.stop(t); const n = this.out.n, l = this.v[0]; if (l) l.s.onended = () => n.disconnect(); }
  }
  // ---------------------------------------------------------------- music
  const m = { st: null, t0: 0, menu: null, thin: 0, back: 0, q: 0, qNext: -1, sect: 0 };
  const beatLen = () => 4 * meta.q16 / SR, barLen = () => 4 * beatLen();
  function startRace(delay = 0, bar = 0) {
    if (!ctx || !N) return; if (!B.race_1 || !B.race_2 || !B.race_3) { m.want = 1; return; } m.want = 0; stopRace(.02); const t = ctx.currentTime + .04 + Math.max(0, delay), n = meta.race.bars; m.t0 = t - bar * barLen(); m.st = [1, 2, 3].map(i => { const g = G([1, 1, 0][i - 1], N.race.n); return { g, s: source('race_' + i, g.n, 1, t, (bar % n) / n) }; }); m.q = 0; m.qNext = -1; m.thin = 0; m.back = 0;
  }
  function stopRace(tc = .3) { if (!m.st) return; for (const q of m.st) { set(q.g, 0, tc); q.s.stop(ctx.currentTime + tc * 7); const n = q.g.n; q.s.onended = () => n.disconnect(); } m.st = null; }
  function startMenu(delay = 0, tc = .5) { if (m.menu || !B.menu) return; const g = G(0, N.menu.n), t = ctx.currentTime + .03 + delay; m.menu = { g, s: source('menu', g.n, 1, t), t }; set(g, 1, tc, t); }
  function stopMenu(tc = .35) { if (!m.menu) return; const q = m.menu; m.menu = null; q.g.p.cancelScheduledValues(ctx.currentTime); q.g.p.setTargetAtTime(0, ctx.currentTime, tc); q.s.stop(ctx.currentTime + tc * 7); q.s.onended = () => q.g.n.disconnect(); }
  const nextGrid = len => m.t0 + Math.ceil((ctx.currentTime + .045 - m.t0) / len) * len;
  function musicUpdate(a) {
    if (m.want && done) startRace(); if (!m.st) return; const now = ctx.currentTime, I = clamp(num(a.intensity, .6)), air = num(a.airTime) > .28 && !a.onGround, boom = num(a.boomAgo, -1), crash = now - hitT < .55, rew = a.timeScale < 0, tun = num(a.tunnel);
    // intensity rises only on a bar line, falls at once
    if (I < m.q - .02) { m.q = I; m.qNext = -1; } else if (I > m.q + .03) { if (m.qNext < 0) m.qNext = nextGrid(barLen()); else if (now >= m.qNext - .02) { m.q = I; m.qNext = -1; } } else m.qNext = -1;
    const thin = rew ? 4 : boom >= 0 && boom < 1.15 ? 3 : air ? 2 : crash ? 1 : 0, L = m.q, full = [mix(.80, 1, L) * (1 - .30 * tun), mix(.86, 1, L), sst(.22, .72, L) * (1 - .55 * tun)];
    if (thin) { m.thin = thin; m.back = 0; const g = { 4: [.20, .55, 0], 3: [.03, .30, 0], 2: [.07, 1.08, .10], 1: [.34, .9, .25] }[thin]; m.st.forEach((q, i) => set(q.g, g[i], thin === 3 ? .02 : .05)); return; }
    if (m.thin) {      // everything comes back together on the next strong beat (1 or 3)
      if (!m.back) m.back = nextGrid(beatLen() * 2); if (now < m.back - .03) return; m.st.forEach((q, i) => { q.g.v = NaN; q.g.p.setTargetAtTime(full[i], Math.max(now, m.back - .004), .003); q.g.v = full[i]; }); m.thin = 0; m.hold = m.back + .05; return;
    }
    if (now < m.hold) return; m.st.forEach((q, i) => set(q.g, full[i], .12));
  }
  // ---------------------------------------------------------------- scenes
  function begin() {      // (re)apply the scene as soon as a needed clip exists
    if (!N) return; const S = { menu: [0, 0, 1, 20000, 1], race: [1, 1, 0, 20000, 1], pause: [0, .5, .8, 620, 1], results: [.4, 0, .85, 20000, 1], photo: [.10, .5, .7, 5200, 1] }[scene];
    set(N.scene, S[0], .08); set(N.race, S[1] * MUS, scene === 'results' ? .25 : .10); set(N.menu, S[2] * MUS, .2); sceneLP = S[3]; if (scene !== 'race') set(N.mlp, sceneLP, .06);
    if (scene === 'menu' || scene === 'results' && !m.st) startMenu(scene === 'results' && ctx.currentTime - stingT < 6 ? 5 : 0, scene === 'results' ? 1.2 : .25);
    if (engine && !eng && scene !== 'menu') setCar(engine); if (scene === 'race' && !m.st && (done || B.race_3)) startRace();
  }
  function setScene(s) {
    if (!/^(menu|race|pause|results|photo)$/.test(s)) return; const was = scene; scene = s; if (!N) return;
    if (s === 'race') { stopMenu(.25); if (was === 'menu' || was === 'results' || !m.st) startRace(); } else if (s === 'menu') { stopRace(.25); express = null; quiet(); } else if (s === 'results') { stopRace(.35); if (!m.menu) { stingT = Math.max(stingT, ctx.currentTime - 1); } }
    begin();
  }
  const engReady = id => meta && meta.engines && (done ? !!B[`e_${id}_0on`] : meta.engines[id].rel.every((_, i) => B[`e_${id}_${i}on`] && B[`e_${id}_${i}off`]));
  function quiet() { for (const n of loops.keys()) loop(n, 0, 1, .05); for (const v of riv.values()) v.e.stop(); riv.clear(); if (eng && scene === 'menu') { eng.stop(); eng = null; } endExpress(); }
  function setCar(id) { if (!ENG[id]) return; engine = id; if (!N || !engReady(id)) return; if (eng) { if (eng.id === id) return; eng.stop(); } eng = scene === 'menu' ? null : new Engine(id, N.cut); }
  // ---------------------------------------------------------------- express
  let express = null, hitT = -9, stingT = -99, boomT = -9, boomed = false, slowRate = 1, sceneLP = 20000;
  function startExpress() { if (!ctx || !N) return; endExpress(); express = { t: ctx.currentTime, seen: 0, rel: 0, d: 0, horn: 0 }; }
  function endExpress() { if (!express) return; const e = express; express = null; if (!e.out) return; set(e.out, 0, .15); for (const s of e.src) try { s.stop(ctx.currentTime + 1.2); } catch (x) { } e.src[0].onended = () => e.pan.disconnect(); }
  function expressUpdate(x, dt) {
    const e = express, now = ctx.currentTime; if (!x) { if (e.seen ? now - e.seen > .25 : now - e.t > 1.5) endExpress(); return; }
    const d = Math.max(3, Math.abs(num(x.dist, 500))), rel = Number.isFinite(x.rel) ? x.rel : dt > 0 && e.d ? (e.d - d) / dt : 0; e.seen = now; e.d = d;
    if (!e.out) { if (!B.train_far || !B.train_near) return; e.pan = ctx.createStereoPanner(); e.pan.connect(N.world.n); e.lp = LP(900, e.pan); e.out = G(1, e.lp.n); e.far = G(0, e.out.n); e.near = G(0, e.out.n); e.hg = G(0, e.out.n); e.src = [source('train_far', e.far.n, 1, 0, 0), source('train_near', e.near.n, 1, 0, 0)]; e.rate = e.src.map(s => par(s.playbackRate)); e.pp = par(e.pan.pan); }
    const dop = clamp(C0 / (C0 - clamp(rel, -150, 150)), .6, 1.8) * slowRate; e.rate.forEach(r => set(r, dop, .035)); set(e.pp, clamp(num(x.pan), -1, 1), .04); set(e.lp, clamp(26000 * (14 / (d + 14)) ** .75, 700, 18000), .04);
    set(e.far, .62 * (55 / (55 + d)) ** 1.1, .05); set(e.near, 1.05 * (10 / Math.max(10, d)) ** 1.15, .035); set(e.hg, .62 * (70 / (70 + d)) ** 1.15, .05);
    const blow = () => { const s = source('horn', e.hg.n, dop, 0); if (s) { e.src.push(s); e.rate.push(par(s.playbackRate)); } }; if (e.horn === 0 && now - e.t > .35) { e.horn = 1; blow(); } if (e.horn === 1 && now - e.t > 2.6 && rel > 0 && d / rel < 2.05) { e.horn = 2; blow(); }
    if (e.rel > 5 && rel < -5 && d < 40) play('land_light', { gain: .8, rate: .75, pan: num(x.pan) * .6 }); e.rel = rel;
  }
  // ---------------------------------------------------------------- every frame
  function update(a, dt = 1 / 60) {
    if (!ctx || !N || !meta || !a) return; const now = ctx.currentTime, racing = scene === 'race' || scene === 'results' || scene === 'photo'; if (!racing) return; if (engine && !eng) setCar(engine);
    const ts = num(a.timeScale, 1), rew = ts < 0, slow = rew ? 0 : clamp((1 - ts) / .6), v = Math.abs(num(a.speed)), gnd = a.onGround === false ? 0 : 1, wet = clamp(num(a.wet)), slip = clamp(num(a.slip)), tun = clamp(num(a.tunnel)), boom = num(a.boomAgo, -1), rpm = clamp(num(a.rpm), 0, 1.08), live_ = rew ? 0 : 1; slowRate = mix(1, .62, slow);
    if (!rew && boom >= 0 && boom < .6 && !boomed) { boomed = true; play('boom'); play('collapse', { delay: 1.5, gain: .9 }); } if (boom < 0 || (rew && boom < .05)) boomed = false;
    // engine
    if (eng) {
      const air = gnd ? 1 : 1.06; eng.set(rpm, clamp(num(a.load, num(a.throttle))), live_ * air * (1 + .10 * tun), slowRate); set(N.duck, boom >= 0 && boom < .9 && !rew ? .35 : 1, boom >= 0 && boom < .2 ? .02 : .30);
      if (a.shift && live_) { if (eng.P.cut) { const g = N.cut.gain; g.cancelScheduledValues(now); g.setTargetAtTime(.20, now, .005); g.setTargetAtTime(1, now + .045, .016); play('shift_' + eng.id, { gain: .55 + .45 * rpm, rate: .8 + .25 * rpm }); } else play('shift_' + eng.id); }
      if (a.boostPop && live_ && eng.P.pop) play('pop', { gain: .55 + .5 * Math.random(), rate: eng.P.pop * (.92 + .16 * Math.random()), pan: Math.random() * .4 - .2 });
    }
    // tyres, surface, air
    const s = a.surface | 0, deck = s === K.DECK ? 1 : s === K.RAILPLATE ? .62 : 0, k = live_ * gnd, L = (n, g, r) => loop(n, g, r * slowRate);
    L('road', k * .34 * clamp(v / 55) ** 1.3 * (1 - .45 * wet) * (1 - .6 * deck), .68 + .55 * v / 70 + (s === K.STONE ? .12 : 0)); L('deck', k * .52 * deck * clamp(v / 22) ** .8, clamp(v / 62 * (s === K.RAILPLATE ? .78 : 1), .22, 1.9));
    L('gravel', k * (.5 * clamp(num(a.gravel)) + (s === K.STONE ? .09 : 0)) * clamp(v / 20), .7 + .4 * v / 50); L('wet', k * wet * (.36 * clamp(v / 48) ** 1.2 + .26 * slip * clamp(v / 14)), .78 + .38 * v / 70 + .1 * slip);
    L('squeal', k * .42 * sst(.24, .92, slip) * clamp(v / 9) * (1 - .78 * wet) * (deck ? .8 : 1), .84 + .16 * slip + .14 * clamp(v / 60)); L('wind', live_ * (.03 + .40 * clamp(v / 95) ** 1.9 + (gnd ? 0 : .16 * clamp(num(a.airTime) * 2))) * (1 - .35 * tun), .72 + .55 * v / 90);
    loop('rain', live_ * .34 * clamp(num(a.rain)) * (1 - .92 * tun)); L('scrape', live_ * .58 * clamp(num(a.scrape)) ** .7, .82 + .35 * clamp(v / 60)); loop('rewind', rew && scene === 'race' ? .62 : 0, clamp(.75 + .25 * Math.abs(ts), .6, 1.6), .04);
    // tunnel, slow motion, scene filters
    set(N.send, .62 * tun, .10); if (tun > .001) { N.sendT = now; if (!N.sendOn) { N.send.n.connect(N.conv); N.sendOn = 1; } } else if (N.sendOn && now - N.sendT > 3.5) { N.send.n.disconnect(); N.sendOn = 0; }
    set(N.wlp, boom >= 0 && boom < .5 && !rew ? 1500 : 20000 * (1300 / 20000) ** slow, boom >= 0 && boom < .5 ? .05 : .16); if (scene === 'race') { set(N.mlp, rew ? 650 : 20000 * (1700 / 20000) ** slow, .08); set(N.mduck, rew ? .6 : mix(1, .75, slow), .08); }
    // rivals: one light voice per engine type (the five cars all have different engines)
    const list = live_ && a.rivals ? a.rivals : []; for (let i = 0; i < list.length && i < 2; i++) {
      const r = list[i]; if (!r || !ENG[r.engine]) continue; let q = riv.get(r.engine); if (!q) { if (riv.size >= 3 || num(r.dist, 99) > 130 || !engReady(r.engine)) continue; const pan = ctx.createStereoPanner(); pan.connect(N.world.n); const lp = LP(6000, pan); q = { pan, pp: par(pan.pan), lp, e: new Engine(r.engine, lp.n, true) }; riv.set(r.engine, q); }
      const d = Math.max(1, num(r.dist, 60)), g = .95 * 5 / (5 + d) * sst(150, 90, d); q.t = now; q.e.set(clamp(num(r.rpm), 0, 1.05), clamp(num(r.load, .7)), g, clamp(C0 / (C0 - clamp(num(r.rel), -90, 90)), .75, 1.4) * slowRate, .04); set(q.pp, clamp(num(r.pan), -1, 1) * .9, .05); set(q.lp, 900 + 13000 * Math.exp(-d / 38) * (.6 + .4 * num(r.load, 1)), .05);
    }
    for (const [id, q] of riv) if (now - (q.t || 0) > (live_ ? .35 : .02)) { q.e.stop(.05); riv.delete(id); }
    if (express) { if (rew) { if (express.out) set(express.out, 0, .05); express.seen = now; } else { if (express.out) set(express.out, 1, .05); expressUpdate(a.express, dt); } } else if (a.express && !rew && num(a.express.dist, 999) < 760 && num(a.express.rel, 1) > 0) startExpress();
    if (scene === 'race') musicUpdate(a);
  }
  // garage: a short rev of any engine without a running race. All curves are computed in advance, no update() needed.
  function rev(id = engine) {
    if (!ctx || !N || !ENG[id] || !engReady(id)) return false; if (revving) revving.stop(.04); const e = revving = new Engine(id, N.ui.n), n = 150, T = 2.5, t0 = ctx.currentTime + .03, low = e.P.idle ? e.rel[0] : .04, c = {}, W = e.rel.map(() => 0); let r = low, l = 0;
    const put = (k, i, x) => { (c[k] || (c[k] = new Float32Array(n)))[i] = x; }; for (let i = 0; i < n; i++) { const t = i / (n - 1) * T, gas = (t > .12 && t < .42) || (t > .62 && t < 1.12); r += ((gas ? .80 : low) - r) * (T / n) / (gas ? .20 : .30); l += ((gas ? 1 : 0) - l) * .35; const w = bands(e.rel, Math.max(r, e.rel[0] * .5), W); put('o', i, e.level(r, l) * .55 * sst(0, .06, t) * sst(T, T - .7, t)); e.v.forEach((q, j) => { put('g' + j, i, w[q.k] * (q.on ? l : 1 - l)); put('r' + j, i, r / e.rel[q.k]); }); }
    e.out.p.setValueCurveAtTime(c.o, t0, T); e.v.forEach((q, j) => { q.g.p.setValueCurveAtTime(c['g' + j], t0, T); q.r.p.setValueCurveAtTime(c['r' + j], t0, T); q.s.stop(t0 + T + .02); }); if (e.osc) for (const o of e.osc) o.o.stop(t0 + T); e.v[0].s.onended = () => { if (revving === e) revving = null; e.out.n.disconnect(); }; e.stop = tc => { e.out.p.cancelScheduledValues(ctx.currentTime); e.out.p.setTargetAtTime(0, ctx.currentTime, tc); }; return true;
  }
  let revving = null;
  function init() {
    if (inited) return inited; if (!opt.context) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return inited = Promise.resolve(); try { ctx = new A({ sampleRate: SR, latencyHint: 'interactive' }); } catch (e) { try { ctx = new A(); } catch (e2) { return inited = Promise.resolve(); } } if (ctx.state === 'suspended') ctx.resume().catch(() => { }); } else ctx = opt.context;
    build(); begin(); return inited = preload().then(() => { if (engine && !eng) setCar(engine); begin(); });
  }
  return {
    init, preload, play, setCar, setScene, update, startExpress, rev,
    resume() { return ctx && ctx.state !== 'running' && ctx.resume ? ctx.resume().catch(() => { }) : Promise.resolve(); }, suspend() { return ctx && ctx.state === 'running' && !opt.context ? ctx.suspend().catch(() => { }) : Promise.resolve(); },
    setVolumes(q = {}) { for (const k of ['master', 'music', 'sfx']) if (Number.isFinite(q[k])) vol[k] = clamp(q[k]); volumes(); },
    stopAll() { if (!N) return; quiet(); for (const l of [...live]) l.kill(); stopRace(.05); stopMenu(.05); if (eng) { eng.stop(); eng = null; } },
    music: { restart(o = {}) { startRace(num(o.delay), num(o.bar)); }, beat() { const p = !!(ctx && m.st), b = p ? Math.max(0, (ctx.currentTime - m.t0) / beatLen()) : 0, n = meta && meta.race ? meta.race.bars * 4 : 176, q = b % n; return { playing: p, beat: q, bar: q / 4 | 0, inBar: q % 4 | 0, phase: q % 1, bpm: 140.597 }; } },
    get ready() { return done && !!N; }, get progress() { return prog; }, get context() { return ctx; }, stats: () => ({ engine: eng ? eng.v.length : 0, rivals: [...riv.values()].reduce((s, q) => s + q.e.v.length, 0), loops: [...loops.values()].filter(l => l.s).length, shots: live.size, music: (m.st ? 3 : 0) + (m.menu ? 1 : 0), express: express && express.src ? express.src.length : 0 })
  };
}
