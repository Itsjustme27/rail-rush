// The mixer: loading, buses and volumes, scenes, and the translation of one game state per frame into engines, effects, environment and music.
// Safe to call at any time: before init() has finished (or when a browser cannot decode Opus) every call is a silent no-op.
//   engines ---- duck -- [engine volume] --+
//   tyres, hits, brakes - [effects volume] -+-- world (tunnel, slow motion) -- scene --+
//   road, wind, rain, train [environment] --+                                          +-- gate -- [master] -- compressor -- limiter
//   interface, explosion - [effects volume] --- music - [music volume] ----------------+
import { K } from '../track.js'; import { prepareAmbience, ambience } from './Ambience.js'; import { profileOf, LAYERS } from './VehicleAudioProfiles.js'; import { prepareSynth } from './EngineSynth.js'; import { EngineSamples } from './EngineSamples.js'; import { EngineAudio } from './EngineAudio.js'; import { Backfire } from './Backfire.js'; import { createEffects, tunnelIR, brakeLoop } from './AudioEffects.js'; import { createMusic } from './MusicPlayer.js'; import { doppler, distanceGain, airCutoff, Strip } from './SpatialAudio.js';
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, num = (x, d = 0) => Number.isFinite(x) ? x : d, SR = 48000;
export const COMP = { threshold: -7, knee: 6, ratio: 10, attack: .003, release: .16 }; export const VOLUMES = ['master', 'engine', 'ambient', 'sfx', 'music'];

export function createAudio(loadAsset, opt = {}) {
  let ctx = null, meta = null, N = null, pre = null, inited = null, done = false, prog = 0, scene = 'menu', car = null, eng = null, synth = false, warm = false, garage = null, bench = null; const vol = { master: 1, music: 1, sfx: 1, engine: 1, ambient: 1 }, B = {}, riv = new Map();
  // ---------------------------------------------------------------- loading
  const RACE = 'snd_race.bin', late = !!opt.lateRace; let raceP = null, raceIn = false;      // lateRace: the race music is fetched by loadRace(), everything else at once
  async function decodeAll() {
    const dec = opt.decoder || new OfflineAudioContext(2, 128, SR), tick = () => new Promise(r => setTimeout(r));
    meta = JSON.parse(new TextDecoder().decode(await loadAsset('snd_meta.json'))); const names = Object.keys(meta.clips).filter(k => !late || meta.clips[k].f !== RACE), total = names.reduce((a, k) => a + meta.clips[k].l, 0); let got = 0;
    for (const f of ['snd_menu.bin', 'snd_fx.bin', 'snd_race.bin']) {
      const l = names.filter(k => meta.clips[k].f === f); if (!l.length) continue; let raw; try { raw = await loadAsset(f); } catch (e) { continue; } if (!raw) continue; await tick();
      for (let i = 0; i < l.length; i += 10) { await Promise.all(l.slice(i, i + 10).map(async k => { const c = meta.clips[k]; try { const b = await dec.decodeAudioData(raw.slice(c.o, c.o + c.l)); if (c.pre) seam(b, c); B[k] = { b, c }; } catch (e) { /* codec missing: stays silent */ } got += c.l; prog = got / total; })); await tick(); if (ctx) begin(); }
    }
    done = true; if (ctx) { B.brake ||= { b: brakeLoop(ctx), c: { n: SR * 2, pre: 0, loop: 1 } }; begin(); }
  }
  /** race music. Resolves to true when it can play; a race that is already running then starts it by itself. After a failure the next call tries again */
  function loadRace() {
    if (!late) return preload().then(() => true); return raceP ||= (async () => {
      const [raw] = await Promise.all([loadAsset(RACE), preload()]); if (!raw || !meta) return false; const dec = opt.decoder || new OfflineAudioContext(2, 128, SR);
      await Promise.all(Object.keys(meta.clips).filter(k => meta.clips[k].f === RACE).map(async k => { const c = meta.clips[k]; try { const b = await dec.decodeAudioData(raw.slice(c.o, c.o + c.l)); if (c.pre) seam(b, c); B[k] = { b, c }; } catch (e) { /* codec missing: stays silent */ } }));
      raceIn = true; if (ctx) begin(); return true;
    })().catch(e => { console.warn('race music', e); return false; }).then(ok => { if (!ok) raceP = null; return ok; });
  }
  // the coder leaves a tiny difference between the two ends of a loop: fade the last 5 ms into the pre-roll, which is the same music one loop earlier
  function seam(b, c) { const X = 240, S = c.pre, E = c.pre + c.n; if (b.length < E + 8) { c.bad = 1; return; } for (let k = 0; k < b.numberOfChannels; k++) { const x = b.getChannelData(k); for (let i = 0; i < X; i++) { const w = .5 - .5 * Math.cos(Math.PI * (i + 1) / X); x[E - X + i] += (x[S - X + i] - x[E - X + i]) * w; } for (let i = 0; i < 8; i++) x[E + i] = x[S + i]; } }
  const preload = () => pre || (pre = decodeAll().catch(e => { console.warn('audio', e); done = true; }));
  // ---------------------------------------------------------------- parameters without clicks: only moved by exponential approach, only when the target changed
  const par = p => ({ p, v: p.value }), set = (q, v, tc = .03, t = 0) => { if (!Number.isFinite(v) || (Math.abs(q.v - v) <= 1e-4 * Math.max(1, Math.abs(v)) && !t)) return; q.v = v; q.p.setTargetAtTime(v, Math.max(t, ctx.currentTime), tc); };
  const G = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); const o = par(n.gain); o.n = n; return o; };
  const LP = (f, to, q = .5) => { const n = ctx.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); const o = par(n.frequency); o.n = n; return o; };
  function build() {
    N = {}; const clip = ctx.createWaveShaper(), n = 4097, cv = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < .8 ? a : .8 + .165 * Math.tanh((a - .8) / .165)); } clip.curve = cv; clip.connect(ctx.destination); N.out = clip;      // last safety: never above .965
    const half = G(.5, clip), cmp = ctx.createDynamicsCompressor(); for (const k in COMP) cmp[k].value = COMP[k]; const mk = G(MAKEUP, half.n); cmp.connect(mk.n);
    N.master = G(0, cmp); N.gate = G(1, N.master.n); N.mvol = G(1, N.gate.n); N.svol = G(1, N.gate.n); N.ui = G(1, N.svol.n); N.big = G(1, N.svol.n); N.avol = G(1, N.gate.n); N.bigEnv = G(1, N.avol.n); N.bench = G(1, N.master.n); N.benchFx = G(1, N.master.n); N.show = G(1, N.gate.n);
    N.scene = G(0, N.gate.n); N.wlp = LP(20000, N.scene.n); N.world = G(1, N.wlp.n); N.vEng = G(1, N.world.n); N.duck = G(1, N.vEng.n); N.fx = G(1, N.world.n); N.pops = G(1, N.world.n); N.elp = LP(20000, N.world.n); N.env = G(1, N.elp.n);
    N.mduck = G(1, N.mvol.n); N.mlp = LP(20000, N.mduck.n); N.race = G(0, N.mlp.n); N.menu = G(0, N.mlp.n); N.sting = G(MUS, N.mvol.n);
    N.send = G(0); N.world.n.connect(N.send.n); N.conv = ctx.createConvolver(); N.conv.buffer = tunnelIR(ctx); N.conv.connect(N.wlp.n); N.sendOn = 0;
    N.echo = G(0); N.vEng.n.connect(N.echo.n); N.pops.n.connect(N.echo.n); const elp = LP(1300, N.wlp.n); for (const [t, p] of [[.173, -.8], [.291, .8]]) { const d = ctx.createDelay(.5), q = ctx.createStereoPanner(); d.delayTime.value = t; q.pan.value = p; N.echo.n.connect(d); d.connect(q); q.connect(elp.n); }      // the valley answers: two late dull reflections of the engine
    volumes(.01);
  }
  const MAKEUP = opt.makeup || .7415, MUS = .66;                       // MAKEUP undoes the automatic make-up gain that the Web Audio compressor adds with these settings (measured by tools/audio/test)
  function volumes(tc = .05) { if (!N) return; const g = k => vol[k] ** 1.6; set(N.master, g('master'), tc); set(N.mvol, g('music'), tc); set(N.svol, g('sfx'), tc); set(N.fx, g('sfx'), tc); set(N.pops, g('sfx'), tc); set(N.vEng, g('engine'), tc); set(N.show, g('engine'), tc); set(N.bench, g('engine'), tc); set(N.benchFx, g('sfx'), tc); set(N.env, g('ambient'), tc); set(N.avol, g('ambient'), tc); }
  // ---------------------------------------------------------------- sources
  function source(name, to, rate = 1, at = 0, off = null) {
    const q = B[name]; if (!q || q.c.bad) return null; const s = ctx.createBufferSource(); s.buffer = q.b; s.playbackRate.value = rate; s.connect(to); const a = (q.c.pre || 0) / SR;
    if (q.c.pre || q.c.loop) { s.loop = true; s.loopStart = a; s.loopEnd = a + q.c.n / SR; } s.start(at, a + (off === null ? 0 : off * q.c.n / SR)); return s;
  }
  // ---------------------------------------------------------------- engines
  const kit = { get ctx() { return ctx; }, get synth() { return synth; }, G, LP, par, set, source }, loopsKit = { get ctx() { return ctx; }, synth: false, G, LP, par, set, source };
  const engReady = id => !!id && meta && meta.engines && (done ? !!B[`e_${id}_0on`] : meta.engines[id].rel.every((_, i) => B[`e_${id}_${i}on`] && B[`e_${id}_${i}off`]));
  /** one engine; null while neither the live model nor the loops are ready */
  function makeEngine(P, to, o = {}) { if (synth && !o.loops) try { return new EngineAudio(kit, P, to, { fx: N.pops.n, ...o }); } catch (e) { console.warn('engine model', e); synth = false; } return engReady(P.bank_) ? new EngineAudio(loopsKit, P, to, { pop: (e, g) => popSample(P, e, g), ...o, bank: d => new EngineSamples(loopsKit, meta.engines[P.bank_].rel, P.bank_, d) }) : null; }
  /** pop from the sample bank: rivals, and the player without AudioWorklet */
  function popSample(P, e, gain, pan = 0, pitch = 1) { const X = P.backfire; if (gain > .02) play('pop', { gain: gain * X.level * (.25 + 1.1 * e.p), rate: clamp((X.body / 95) ** .7 * e.pitch * pitch * (e.kind === 'bang' ? .68 : e.kind === 'pop' ? 1 : 1.35), .4, 2.4), pan }); }
  /** e: event of Backfire.step(). from: nothing = the player's car, else { id, dist, pan, rel } = a rival */
  function backfire(e, from) {
    if (!ctx || !N || bench || !/^(race|results)$/.test(scene)) return; if (!from) { eng?.backfire(e); return; } const P = profileOf(from.id); if (P?.backfire && from.dist < 90 && e.p > .2) popSample(P, e, .9 * distanceGain(from.dist, 5, 1.1), num(from.pan) * .9, doppler(num(from.rel)));
  }
  function setCar(id) { const P = profileOf(id); if (!P || P.lab) return; if (car !== P.id) warm = false; car = P.id; if (!N || scene === 'menu') { if (eng) { eng.stop(); eng = null; } return; } if (eng) { if (eng.id === P.id && !eng.synth?.failed) return; eng.stop(); eng = null; } eng = makeEngine(P, N.duck.n, { warm }); warm = true; }
  function quiet() { fx.quiet(); for (const v of riv.values()) { v.e.stop(); setTimeout(() => v.strip.free(), 900); } riv.clear(); if (eng && scene === 'menu') { eng.stop(); eng = null; } endGarage(); endExpress(); }
  // garage: starts the engine and gives it two short bursts of throttle
  function rev(id = car) { const P = profileOf(id); if (!ctx || !N || !P || bench) return false; endGarage(); const e = makeEngine(P, N.show.n); if (!e) return false; garage = { e, t: 0, r: P.idleRel }; return true; }
  function endGarage(tc = .05) { if (garage) { garage.e.stop(tc); garage = null; } }
  function garageStep(dt) { const q = garage, ev = !q.e.P.idleRel; q.t += dt; const t = q.t - (ev ? .7 : 1.75), thr = t > 0 && t < .24 ? .7 : t > .55 && t < 1.05 ? 1 : 0; q.r += ((thr ? (ev ? .55 : .80) * thr : q.e.P.idleRel) - q.r) * (1 - Math.exp(-dt / (thr ? .22 : .30))); q.e.update({ rpm: q.r, throttle: thr, gear: 0, speed: 0, view: 'garage' }, dt, .8); if (t > 2.6) endGarage(.18); }
  // ---------------------------------------------------------------- effects and music
  const fx = createEffects({ ctx: () => ctx, N: () => N, B, G, par, set, source, slow: () => slowRate, onHit(name, g) { if (/^(carhit|land_heavy|land1)/.test(name)) hitT = ctx.currentTime; if (/^(carhit|land_heavy|wood)/.test(name)) eng?.jolt(g); if (/^stinger/.test(name)) stingT = ctx.currentTime; } }), mus = createMusic({ ctx: () => ctx, meta: () => meta, N: () => N, B, G, set, source, done: () => done, hits: () => hitT }), play = (n, o) => fx.play(n, o);
  // ---------------------------------------------------------------- scenes
  function begin() {      // (re)apply the scene as soon as a needed clip exists
    if (!N) return; const S = { menu: [0, 0, 1, 20000, 1], race: [1, 1, 0, 20000, 1], pause: [0, .5, .8, 620, 1], results: [.4, 0, .85, 20000, 1], photo: [.10, .5, .7, 5200, 1] }[scene];
    set(N.scene, S[0], .08); set(N.race, S[1] * MUS, scene === 'results' ? .25 : .10); set(N.menu, S[2] * MUS, .2); sceneLP = S[3]; if (scene !== 'race') set(N.mlp, sceneLP, .06);
    if (scene === 'menu' || scene === 'results' && !mus.m.st) mus.startMenu(scene === 'results' && ctx.currentTime - stingT < 6 ? 5 : 0, scene === 'results' ? 1.2 : .25);
    if (car && !eng && scene !== 'menu') setCar(car); if (scene === 'race' && !mus.m.st && (done || B.race_3)) mus.startRace();
  }
  function setScene(s) {
    if (!/^(menu|race|pause|results|photo)$/.test(s)) return; const was = scene; scene = s; if (!N) return;
    if (s === 'race') { mus.stopMenu(.25); if (was === 'menu' || was === 'results' || !mus.m.st) mus.startRace(); } else if (s === 'menu') { mus.stopRace(.25); express = null; quiet(); } else if (s === 'results') { mus.stopRace(.35); if (!mus.m.menu) { stingT = Math.max(stingT, ctx.currentTime - 1); } }
    begin();
  }
  // ---------------------------------------------------------------- express
  let express = null, hitT = -9, stingT = -99, boomed = false, slowRate = 1, sceneLP = 20000;
  function startExpress() { if (!ctx || !N) return; endExpress(); express = { t: ctx.currentTime, seen: 0, rel: 0, d: 0, horn: 0 }; }
  function endExpress() { if (!express) return; const e = express; express = null; if (!e.out) return; set(e.out, 0, .15); for (const s of e.src) try { s.stop(ctx.currentTime + 1.2); } catch (x) { } e.src[0].onended = () => e.pan.disconnect(); }
  function expressUpdate(x, dt) {
    const e = express, now = ctx.currentTime; if (!x) { if (e.seen ? now - e.seen > .25 : now - e.t > 1.5) endExpress(); return; }
    const d = Math.max(3, Math.abs(num(x.dist, 500))), rel = Number.isFinite(x.rel) ? x.rel : dt > 0 && e.d ? (e.d - d) / dt : 0; e.seen = now; e.d = d;
    if (!e.out) { if (!B.train_far || !B.train_near) return; e.pan = ctx.createStereoPanner(); e.pan.connect(N.env.n); e.lp = LP(900, e.pan); e.out = G(1, e.lp.n); e.far = G(0, e.out.n); e.near = G(0, e.out.n); e.hg = G(0, e.out.n); e.src = [source('train_far', e.far.n, 1, 0, 0), source('train_near', e.near.n, 1, 0, 0)]; e.rate = e.src.map(s => par(s.playbackRate)); e.pp = par(e.pan.pan); }
    const dop = doppler(rel, .6, 1.8) * slowRate; e.rate.forEach(r => set(r, dop, .035)); set(e.pp, clamp(num(x.pan), -1, 1), .04); set(e.lp, clamp(26000 * (14 / (d + 14)) ** .75, 700, 18000), .04);
    set(e.far, .62 * (55 / (55 + d)) ** 1.1, .05); set(e.near, 1.05 * (10 / Math.max(10, d)) ** 1.15, .035); set(e.hg, .62 * (70 / (70 + d)) ** 1.15, .05);
    const blow = () => { const s = source('horn', e.hg.n, dop, 0); if (s) { e.src.push(s); e.rate.push(par(s.playbackRate)); } }; if (e.horn === 0 && now - e.t > .35) { e.horn = 1; blow(); } if (e.horn === 1 && now - e.t > 2.6 && rel > 0 && d / rel < 2.05) { e.horn = 2; blow(); }
    if (e.rel > 5 && rel < -5 && d < 40) fx.play('land_light', { gain: .8, rate: .75, pan: num(x.pan) * .6 }); e.rel = rel;
  }
  // ---------------------------------------------------------------- every frame
  function update(a, dt = 1 / 60) {
    if (!ctx || !N || !meta || !a) return; if (garage) garageStep(dt); const now = ctx.currentTime, racing = scene === 'race' || scene === 'results' || scene === 'photo'; if (!racing) return; if (car && !eng) setCar(car);
    const ts = num(a.timeScale, 1), rew = ts < 0, slow = rew ? 0 : clamp((1 - ts) / .6), v = Math.abs(num(a.speed)), gnd = a.onGround === false ? 0 : 1, wet = clamp(num(a.wet)), slip = clamp(num(a.slip)), tun = clamp(num(a.tunnel)), boom = num(a.boomAgo, -1), rpm = clamp(num(a.rpm), 0, 1.08), live = rew ? 0 : 1, inside = a.view === 'cockpit' ? 1 : 0; slowRate = mix(1, .62, slow);
    if (!rew && boom >= 0 && boom < .6 && !boomed) { boomed = true; play('boom'); play('collapse', { delay: 1.5, gain: .9 }); } if (boom < 0 || (rew && boom < .05)) boomed = false;
    // engine
    if (eng) {
      if (a.shift && live) eng.shift(a.shift < 0 ? -1 : 1); eng.update(a, dt, live * (1 + .10 * tun), slowRate); set(N.duck, boom >= 0 && boom < .9 && !rew ? .35 : 1, boom >= 0 && boom < .2 ? .02 : .30);
      if (eng.bank && live && a.shift > 0) play('shift_' + eng.P.bank_, { gain: .55 + .45 * rpm, rate: .8 + .25 * rpm });      // the live model makes it by itself
    }
    // tyres, brakes, surface, air
    const s = a.surface | 0, deck = s === K.DECK ? 1 : s === K.RAILPLATE ? .62 : 0, k = live * gnd, L = (n, g, r, to) => fx.loop(n, g, r * slowRate, .05, to), brk = clamp(num(a.brake));
    if (a.map && a.map !== mapNow) { mapNow = a.map; prepareAmbience(ctx, B, mapNow); } const loose = s === K.SNOW || s === K.SAND ? 1 : 0, wall = ambience(fx, K, a, dt, v, live, gnd, tun, slowRate);
    L('road', (1 - .65 * loose) * k * .34 * clamp(v / 55) ** 1.3 * (1 - .45 * wet) * (1 - .6 * deck) * (1 + .3 * inside), .68 + .55 * v / 70 + (s === K.STONE ? .12 : 0), 'env'); L('deck', k * .52 * deck * clamp(v / 22) ** .8, clamp(v / 62 * (s === K.RAILPLATE ? .78 : 1), .22, 1.9), 'env');
    L('gravel', k * (.5 * clamp(num(a.gravel)) + (s === K.STONE ? .09 : 0)) * clamp(v / 20), .7 + .4 * v / 50, 'env'); L('wet', k * wet * (.36 * clamp(v / 48) ** 1.2 + .26 * slip * clamp(v / 14)), .78 + .38 * v / 70 + .1 * slip, 'env');
    L('squeal', k * .42 * Math.max(sst(.24, .92, slip), .30 * sst(.75, 1, brk) * sst(8, 25, v)) * clamp(v / 9 + .8 * clamp(num(a.spin))) * (1 - .78 * wet) * (deck ? .8 : 1), .84 + .16 * slip + .14 * clamp(v / 60)); L('brake', k * .20 * sst(.25, 1, brk) * clamp(v / 9) * (.5 + .5 * clamp(v / 50)) * (1 - .3 * wet), .55 + .75 * clamp(v / 80));
    L('wind', live * (.03 + .40 * clamp(v / 95) ** 1.9 + (gnd ? 0 : .16 * clamp(num(a.airTime) * 2))) * (1 - .35 * tun), .72 + .55 * v / 90, 'env');
    fx.loop('rain', live * .34 * clamp(num(a.rain)) * (1 - .92 * tun), 1, .05, 'env'); L('scrape', live * .58 * clamp(num(a.scrape)) ** .7, .82 + .35 * clamp(v / 60)); fx.loop('rewind', rew && scene === 'race' ? .62 : 0, clamp(.75 + .25 * Math.abs(ts), .6, 1.6), .04);
    // tunnel, valley echo, cabin, slow motion, scene filters
    set(N.send, (a.map === 'tokyo' ? .86 : .62) * tun, .10); set(N.echo, (.11 + .26 * wall) * (1 - tun) * (inside ? .4 : 1), .2); set(N.elp, inside ? 2600 : 20000, .06); if (tun > .001) { N.sendT = now; if (!N.sendOn) { N.send.n.connect(N.conv); N.sendOn = 1; } } else if (N.sendOn && now - N.sendT > 3.5) { N.send.n.disconnect(); N.sendOn = 0; }
    set(N.wlp, boom >= 0 && boom < .5 && !rew ? 1500 : 20000 * (1300 / 20000) ** slow, boom >= 0 && boom < .5 ? .05 : .16); if (scene === 'race') { set(N.mlp, rew ? 650 : 20000 * (1700 / 20000) ** slow, .08); set(N.mduck, rew ? .6 : mix(1, .75, slow), .08); }
    // rivals: one light voice from the loops per engine type (the five cars all have different engines)
    const list = live && a.rivals ? a.rivals : []; for (let i = 0; i < list.length && i < 2; i++) {
      const r = list[i], id = r && profileOf(r.engine)?.bank_; if (!id) continue; let q = riv.get(id); if (!q) { if (riv.size >= 3 || num(r.dist, 99) > 130 || !engReady(id)) continue; const strip = new Strip(loopsKit, N.vEng.n); q = { strip, e: new EngineSamples(loopsKit, meta.engines[id].rel, id, strip.in, true) }; riv.set(id, q); }
      const d = Math.max(1, num(r.dist, 60)), ld = clamp(num(r.load, .7)); q.t = now; q.e.set(clamp(num(r.rpm), 0, 1.05), ld, .95 * 5 / (5 + d) * sst(150, 90, d), doppler(num(r.rel)) * slowRate, .04); q.strip.set(num(r.pan) * .9, airCutoff(d, ld));
    }
    for (const [id, q] of riv) if (now - (q.t || 0) > (live ? .35 : .02)) { q.e.stop(.05); setTimeout(() => q.strip.free(), 700); riv.delete(id); }
    if (express) { if (rew) { if (express.out) set(express.out, 0, .05); express.seen = now; } else { if (express.out) set(express.out, 1, .05); expressUpdate(a.express, dt); } } else if (a.express && !rew && num(a.express.dist, 999) < 760 && num(a.express.rel, 1) > 0) startExpress();
    if (scene === 'race') mus.musicUpdate(a);
  }
  // ---------------------------------------------------------------- sound lab (AudioLab.js): meters for the game, and a bench that plays any engine by itself
  let benchFire = null, taps = null; const tap = n => { const q = ctx.createAnalyser(); q.fftSize = 2048; q.smoothingTimeConstant = 0; n.connect(q); return { q, n, b: new Float32Array(2048) }; }, untap = t => { try { t.n.disconnect(t.q); } catch (e) { /* source is gone */ } }, read = t => { t.q.getFloatTimeDomainData(t.b); let s = 0, p = 0; for (const x of t.b) { s += x * x; p = Math.max(p, Math.abs(x)); } return [Math.sqrt(s / 2048), p]; };
  const lab = {
    get engine() { return bench || garage?.e || eng; }, get benchOn() { return !!bench; }, get canSynth() { return synth; },
    meters(on) { if (!on) { if (taps) { Object.values(taps.bus).forEach(untap); Object.values(taps.layer).forEach(untap); } taps = null; } else if (N && !taps) taps = { bus: { engine: tap(N.vEng.n), environment: tap(N.elp.n), effects: tap(N.fx.n), pops: tap(N.pops.n), interface: tap(N.svol.n), music: tap(N.mvol.n), output: tap(N.out) }, layer: {}, of: null }; },
    /** plays one engine alone and silences the game; null = back to the game */
    bench(id, o = {}) { if (bench) { bench.stop(.04); bench = null; } const P = id && profileOf(id); if (!N) return false; set(N.gate, P ? 0 : 1, .05); if (P) { endGarage(); bench = makeEngine(P, N.bench.n, { fx: N.benchFx.n, ...o }); benchFire = new Backfire(P, 3); } return !!bench; },
    step(a, dt) { if (!bench) return; if (a.shift) bench.shift(a.shift); bench.update({ view: 'garage', ...a }, dt, .85); if (a.fresh) benchFire.reset(); for (const e of benchFire.step(a, dt)) { bench.backfire(e); lab.onPop?.(e); } },
    solo(layers) { const e = lab.engine; if (e) for (const k of LAYERS) e.mask[k] = !layers || layers.includes(k); },
    read() {
      const e = lab.engine, o = { car: e ? e.P.name : '-', id: e?.id, arch: e?.P.arch, note: e?.P.note, backend: e ? e.backend : '-', context: ctx ? ctx.state : 'not started', layers: {}, levels: {}, loops: fx.active(), rivals: [...riv.keys()], nodes: stats() }; if (!e) return o;
      if (taps && taps.of !== e) { Object.values(taps.layer).forEach(untap); taps.layer = {}; taps.of = e; if (e.synth) for (const k of LAYERS) taps.layer[k] = tap(e.g[k].n); } const p = e.pt, a = e.a || {}; Object.assign(o, { rpm: p.r * e.P.red, red: e.P.red, rel: p.r, throttle: num(a.throttle), load: p.load, gear: p.gear, state: ['off', e.P.idleRel ? 'starter' : 'power-up', 'running'][p.run], cut: !!p.cut, view: a.view || 'chase', gain: e.gain });
      if (e.synth) for (const k of LAYERS) o.layers[k] = { gain: e.g[k].v, on: e.mask[k] !== false, level: taps ? read(taps.layer[k])[0] : 0 }; if (taps) for (const k in taps.bus) o.levels[k] = read(taps.bus[k]); return o;
    }
  };
  const stats = () => ({ engine: eng ? eng.synth ? 1 : eng.bank ? eng.bank.v.length : 0 : 0, garage: garage ? 1 : 0, bench: bench ? 1 : 0, rivals: [...riv.values()].reduce((s, q) => s + q.e.v.length, 0), loops: [...fx.loops.values()].filter(l => l.s).length, shots: fx.live.size, music: (mus.m.st ? 3 : 0) + (mus.m.menu ? 1 : 0), express: express && express.src ? express.src.length : 0 });
  let mapNow = 'rail'; function prepareMap(id) { if (!ctx) return; mapNow = id; prepareAmbience(ctx, B, id); }
  function init() {
    if (inited) return inited; if (!opt.context) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return inited = Promise.resolve(); try { ctx = new A({ sampleRate: SR, latencyHint: 'interactive' }); } catch (e) { try { ctx = new A(); } catch (e2) { return inited = Promise.resolve(); } } if (ctx.state === 'suspended') ctx.resume().catch(() => { }); } else ctx = opt.context;
    build(); begin(); const model = (opt.loops ? Promise.resolve(false) : prepareSynth(ctx)).then(ok => { synth = ok; if (car && !eng) setCar(car); }); return inited = Promise.all([preload(), model]).then(() => { B.brake ||= { b: brakeLoop(ctx), c: { n: SR * 2, pre: 0, loop: 1 } }; if (car && !eng) setCar(car); begin(); });
  }
  return {
    init, preload, loadRace, prepareMap, play, setCar, setScene, update, startExpress, rev, backfire, profile: profileOf, lab,
    resume() { return ctx && ctx.state !== 'running' && ctx.resume ? ctx.resume().catch(() => { }) : Promise.resolve(); }, suspend() { return ctx && ctx.state === 'running' && !opt.context ? ctx.suspend().catch(() => { }) : Promise.resolve(); },
    /** all 0..1. engine and ambient follow sfx when they are not given */
    setVolumes(q = {}) { for (const k of VOLUMES) { const v = q[k] ?? (k === 'engine' || k === 'ambient' ? q.sfx : undefined); if (Number.isFinite(v)) vol[k] = clamp(v); } volumes(); },
    stopAll() { if (!N) return; quiet(); fx.killAll(); mus.stopRace(.05); mus.stopMenu(.05); if (eng) { eng.stop(); eng = null; } warm = false; },
    music: { restart(o = {}) { mus.startRace(num(o.delay), num(o.bar)); }, beat() { const m = mus.m, p = !!(ctx && m.st), b = p ? Math.max(0, (ctx.currentTime - m.t0) / mus.beatLen()) : 0, n = meta && meta.race ? meta.race.bars * 4 : 176, q = b % n; return { playing: p, beat: q, bar: q / 4 | 0, inBar: q % 4 | 0, phase: q % 1, bpm: 140.597 }; } },
    get ready() { return done && !!N; }, get progress() { return prog; }, get raceReady() { return late ? raceIn : done; }, get context() { return ctx; }, stats
  };
}
