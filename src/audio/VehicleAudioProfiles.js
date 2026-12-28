// ALL vehicle-specific sound settings. One profile per car, built on the data in cars_data.js (idle, redline, gears). To add a car: copy the nearest profile, then run `node tools/audio/calibrate.mjs`.
// engine/exhaust/intake: combustion model. motor: electric model. boost: null = no turbo or supercharger. trans: gearbox. backfire: exhaust pops and flames, see below. mix: loudness of the layers. gain/idle/off: loudness overall, at idle, without load.
import { CARS } from '../cars_data.js';
const even = n => Array.from({ length: n }, (_, i) => i * 720 / n);
export const LAYERS = ['core', 'exhaust', 'intake', 'boost', 'mech', 'backfire'];
// backfire  when: lift, up, down = chance of a pop when the throttle closes, at an upshift, at a downshift. bang = chance that a lift at high revs starts with a deep bang. series, upSeries = most pops in a row. rate = crackles per second on the overrun. limiter = pops per second on the limiter. gap = seconds between pops. linger = seconds the mixture stays in the pipe. highRpm = how much more happens near the redline.
//           sound: level, body (Hz), ring (s), width (ms), tear (ms), bright (Hz), bass and treble (dB), tube = echo of the pipe, spread = random pitch in octaves. tips = ends of the tailpipes in the car model [x, y, z] in metres.
//           flame: from = weakest pop that shows one, len, rad (m), time (s), col = main colour, tip = colour of the hottest part at the pipe, blue = share of it, sparks = most sparks of a bang.
export const PROFILES = {
  // Cross-plane V8: firing is even overall but uneven in each bank (1-8-4-3-6-5-7-2). That half-order beat is the rumble. Long pipes, late valve, heavy low end.
  ridgeback: { arch: 'V8', kind: 'combustion', bank_: 'v8', note: 'Cross-plane V8: uneven bank firing, deep half-order rumble, lazy valve, loud overrun',
    engine: { angles: even(8), bank: [0, 1, 1, 0, 1, 0, 0, 1], cyl: [1, .92, 1.06, .95, 1.03, .90, 1.05, .97], header: [0, .55, .20, .75, .35, .10, .60, .30], rise: .23, fall: 1.75, disp: .42, noise: .121, jitter: .055, scatter: .105, burble: .16, bark: 1.0, suck: .30, rush: .36, wander: 1.4, ripple: .05, block: [[62, 1.1, 1], [118, 1.4, .9], [205, 1.8, .5], [410, 2, .22]], blockLp: 620 },
    exhaust: { pipe: [2.35, 2.62], refl: [.40, .20], cross: .16, loss: .30, drive: [1.9, 1.1], edge: .45, lp: [7200, 2900], asym: .48, eq: [['hp', 46, 0, .7], ['ls', 130, -3, .7], ['pk', 250, 2.5, .9], ['pk', 520, 6, .9], ['pk', 1150, 6, .9], ['pk', 2500, 6, .8], ['hs', 6500, -3, .7]] },
    intake: { res: [[190, 2.2, .9], [390, 2.6, .6], [900, 2, .25]], air: 1500, hiss: .16 }, boost: null,
    trans: { teeth: [14, 17, 20, 23, 26, 29, 31], whine: .050, bright: .4, final: 39, finalG: .024, clunk: [[92, 3, 1.4], [240, 4, .9], [760, 5, .5]], engage: 1.1, valve: .30, starter: 132 },
    backfire: { lift: .85, up: .45, down: .55, bang: .50, series: 4, upSeries: 2, rate: 4, limiter: 5, gap: .105, linger: 1.1, highRpm: .9, level: .95, body: 74, ring: .050, width: 2.6, tear: 11, bright: 900, bass: 5, treble: -5, tube: .42, spread: .45,
      tips: [[.53, .325, -2.46], [.40, .325, -2.46], [-.53, .325, -2.46], [-.40, .325, -2.46]], flame: { from: .30, len: .62, rad: .095, time: .125, col: [1, .27, .03], tip: [.25, .40, 1], blue: .18, sparks: 9 } },
    mix: { core: .46, exhaust: 1, intake: 1.25, boost: 0, mech: 1 }, gain: .78, idle: .34, off: .60, shift: .095, blip: .85, crank: 210 },
  // Flat six: even 120 degrees, banks take turns, short equal pipes, metallic 1.6 and 3 kHz edge, open trumpets, straight-cut racing gears.
  valko: { arch: 'Flat-6', kind: 'combustion', bank_: 'f6', note: 'Boxer six: hollow, metallic wail, strong intake bark, straight-cut gear whine, instant response',
    engine: { angles: even(6), bank: [0, 1, 0, 1, 0, 1], cyl: [1, .95, 1.04, .98, 1.02, .94], header: [.05, .12, 0, .20, .10, .16], rise: .10, fall: .95, disp: .26, noise: .154, jitter: .055, scatter: .066, burble: .096, bark: 1.3, suck: .55, rush: .6, wander: 1.1, ripple: .06, block: [[105, 1.6, .7], [210, 2.4, 1], [430, 2.6, .8], [820, 3, .4]], blockLp: 1300 },
    exhaust: { pipe: [1.25, 1.31], refl: [.34, .26], cross: .10, loss: .52, drive: [2.4, 1.3], edge: .6, lp: [9500, 3400], asym: .62, eq: [['ls', 110, -1, .7], ['pk', 300, 3.5, .9], ['pk', 760, 2.5, 1.2], ['pk', 1650, 5, 1.5], ['pk', 3100, 4.5, 1.6], ['hs', 8000, -3, .7]] },
    intake: { res: [[310, 2.6, .8], [640, 3, 1], [1380, 2.6, .55], [2700, 2.2, .3]], air: 2600, hiss: .30 }, boost: null,
    trans: { teeth: [13, 16, 19, 22, 25, 28], whine: .070, bright: 1, final: 34, finalG: .030, clunk: [[310, 5, 1], [840, 7, 1], [1900, 8, .8]], engage: 1.5, valve: .22, starter: 118 },
    backfire: { lift: .95, up: .80, down: .75, bang: .28, series: 6, upSeries: 3, rate: 7.5, limiter: 9, gap: .062, linger: .9, highRpm: 1.15, level: .80, body: 138, ring: .026, width: 1.25, tear: 5.5, bright: 2300, bass: -2, treble: 4, tube: .30, spread: .55,
      tips: [[.10, .495, -2.235], [-.10, .495, -2.235]], flame: { from: .26, len: .74, rad: .070, time: .080, col: [1, .37, .05], tip: [.16, .36, 1], blue: .45, sparks: 6 } },
    mix: { core: .34, exhaust: .88, intake: 1.5, boost: 0, mech: 1 }, gain: .80, idle: .30, off: .56, shift: .060, blip: 1, crank: 240 },
  // V12: two even straight sixes, 60 degrees apart. Dense high orders, almost no roughness, scream above 6000.
  aurel: { arch: 'V12', kind: 'combustion', bank_: 'v12', note: 'V12: twelve even pulses, smooth and dense, singing 2-4 kHz scream near the redline',
    engine: { angles: even(12), bank: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], cyl: [1, .98, 1.02, .97, 1.01, .99, 1.02, .98, 1, .97, 1.03, .99], header: [.02, 0, .05, .03, 0, .04, .01, .05, .03, .02, .04, 0], rise: .085, fall: .62, disp: .30, noise: .0825, jitter: .032, scatter: .042, burble: .048, bark: .9, suck: .42, rush: .44, wander: .6, ripple: .025, block: [[140, 1.8, .6], [290, 2.2, .9], [560, 2.6, .9], [1050, 3, .45]], blockLp: 1700 },
    exhaust: { pipe: [1.62, 1.70], refl: [.32, .24], cross: .22, loss: .55, drive: [2.2, 1.2], edge: 1.1, lp: [11000, 3800], asym: .60, eq: [['ls', 120, -2, .7], ['pk', 280, 2, 1.1], ['pk', 950, 1, 1.2], ['pk', 1900, 4.5, 1.2], ['pk', 3400, 5, 1.3], ['hs', 9000, -3, .7]] },
    intake: { res: [[260, 2.4, .7], [560, 2.8, .9], [1250, 2.6, .6], [2400, 2.2, .3]], air: 3100, hiss: .20 }, boost: null,
    trans: { teeth: [15, 18, 21, 24, 27, 30, 33], whine: .048, bright: .5, final: 37, finalG: .020, clunk: [[180, 4, .9], [520, 6, .9], [1400, 7, .6]], engage: 1.1, valve: .18, starter: 141 },
    backfire: { lift: .70, up: .50, down: .60, bang: .30, series: 4, upSeries: 3, rate: 4.5, limiter: 7, gap: .078, linger: .8, highRpm: 1.4, level: .78, body: 108, ring: .034, width: 1.7, tear: 7.5, bright: 1600, bass: 1, treble: 1, tube: .36, spread: .40,
      tips: [[.10, .495, -2.235], [-.10, .495, -2.235]], flame: { from: .32, len: .90, rad: .085, time: .100, col: [1, .30, .06], tip: [.12, .30, 1], blue: .75, sparks: 4 } },
    mix: { core: .30, exhaust: .92, intake: 1.25, boost: 0, mech: 1 }, gain: .84, idle: .29, off: .56, shift: .075, blip: .9, crank: 225 },
  // Grand tourer with two motors: soft hum, clear quiet gear whine, air. [order, under load, coasting, recuperating]
  lumen: { arch: 'Electric, 2 motors', kind: 'electric', bank_: 'ev1', note: 'Two motors: refined hum, clean gear tone, two-speed gearbox, 8.2 kHz inverter',
    motor: { units: [[1, -.35], [.931, .35]], orders: [[1, .55, .30, .35], [2, .85, .47, .60], [3, .48, .26, .30], [4, .55, .30, .50], [6, .30, .16, .30], [8, .22, .12, .20], [9.4, .62, .22, .50], [12, .56, .46, .60], [18.8, .28, .10, .24], [24, .30, .14, .22], [36, .06, .03, .06]], res: [[310, 1.6, .9], [720, 2.2, 1], [1500, 2.4, .75], [2900, 2.5, .4], [5200, 2, .18]], fm: .35, drive: 0, poles: 4, sw: 8200, inverter: .010, air: .030, airF: 1500, chime: .055 }, boost: null, backfire: null,      // no fuel, no tailpipe in the model: nothing to burn
    trans: { teeth: [23, 17], whine: .050, bright: .2, final: 41, finalG: .028, clunk: [[150, 4, 1], [430, 5, .7], [1250, 6, .5]], engage: .9, valve: 0, starter: 1 },
    mix: { core: 1, exhaust: 0, intake: 1, boost: 1, mech: 1 }, gain: .86, idle: .20, off: .55, shift: 0, blip: 0, crank: 0 },
  // Hypercar with four motors: slightly different ratios growl against each other, hard metallic whine, coarse inverter.
  arktis: { arch: 'Electric, 4 motors', kind: 'electric', bank_: 'ev2', note: 'Four motors: beating growl, hard rising whine, 4.7 kHz inverter, fierce recuperation',
    motor: { units: [[1, -.6], [1.021, .6], [.943, -.25], [.962, .25]], orders: [[1, .5, .22, .30], [2, .8, .36, .60], [3, .7, .31, .55], [5, .42, .19, .40], [6, .75, .34, .70], [7, .3, .13, .30], [12, .55, .24, .60], [18, .32, .08, .35], [24, .34, .13, .30], [30, .13, .08, .15]], res: [[240, 1.5, .9], [560, 2, 1], [1250, 2.6, 1.1], [2350, 2.8, 1], [3900, 2.6, .75], [6200, 2.2, .4]], fm: .9, drive: .75, poles: 5, sw: 4700, inverter: .024, air: .040, airF: 2300, chime: .075 }, boost: null, backfire: null,
    trans: { teeth: [27], whine: .055, bright: .8, final: 47, finalG: .030, clunk: [[210, 5, 1], [690, 6, .9], [2100, 7, .6]], engage: 1.1, valve: 0, starter: 1 },
    mix: { core: 1, exhaust: 0, intake: 1, boost: 1, mech: 1 }, gain: .84, idle: .20, off: .58, shift: 0, blip: 0, crank: 0 },
  // Not a car of the game: shows the turbo part of the engine model in the sound lab, ready for a future car.
  reference_turbo4: { lab: true, arch: 'Inline-4 turbo', kind: 'combustion', bank_: null, note: 'Test engine, not in the game: turbo spool, whistle, intake suction, wastegate flutter', idle_: 950, red_: 7800, gears_: 6,
    engine: { angles: even(4), bank: [0, 0, 0, 0], cyl: [1, .95, 1.05, .97], header: [.1, .35, .25, .05], rise: .16, fall: 1.3, disp: .40, noise: .176, jitter: .05, scatter: .09, burble: .176, bark: 1.4, suck: .4, rush: .64, wander: 1.2, ripple: .07, block: [[90, 1.5, .8], [180, 2, 1], [360, 2.4, .6]], blockLp: 900 },
    exhaust: { pipe: [1.9, 1.9], refl: [.30, .16], cross: 0, loss: .30, drive: [2.6, 1.3], edge: .25, lp: [5200, 2300], asym: .9, eq: [['ls', 100, 1, .7], ['pk', 210, 3, 1], ['pk', 640, 3.5, 1.1], ['pk', 1500, 2, 1.2], ['hs', 5500, -4, .7]] },
    intake: { res: [[240, 2.2, .8], [520, 2.6, .8], [1100, 2.4, .5]], air: 2400, hiss: .4 }, boost: { type: 'turbo', whine: .055, hiss: .3, lag: .34, from: .22, full: .5, low: 2100, high: 9500, flutter: true, valve: .55 },
    trans: { teeth: [13, 17, 21, 24, 27, 30], whine: .030, bright: .3, final: 38, finalG: .015, clunk: [[140, 4, 1], [420, 5, .7], [1100, 6, .5]], engage: 1, valve: .10, starter: 125 },
    backfire: { lift: .95, up: .85, down: .6, bang: .45, series: 5, upSeries: 2, rate: 11, limiter: 9, gap: .085, linger: 1.3, highRpm: 1, level: .85, body: 96, ring: .036, width: 2, tear: 9, bright: 1300, bass: 2, treble: 0, tube: .3, spread: .5, tips: [], flame: { from: 1.1 } },
    mix: { core: .42, exhaust: .9, intake: 1.1, boost: 1, mech: 1 }, gain: .58, idle: .30, off: .55, shift: .09, blip: .8, crank: 230 }
};
for (const id in PROFILES) { const P = PROFILES[id], c = CARS.find(c => c.id === id) || { name: 'Reference: turbo inline-4', idle: P.idle_, red: P.red_, gears: P.gears_ }; P.id = id; P.name = c.name; P.gears = c.gears; P.red = c.red; P.idleRel = c.idle / c.red; (P.engine || P.motor).red = c.red; }
/** accepts a car id or an old engine id (v8, f6, v12, ev1, ev2) */
export const profileOf = id => PROFILES[id] || Object.values(PROFILES).find(p => p.bank_ && p.bank_ === id) || null;

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
/** where the listener is: how much of each layer arrives */
export const VIEWS = { chase: { core: 1, exhaust: 1, intake: .75, boost: .9, mech: .8, lp: 20000 }, far: { core: .9, exhaust: 1, intake: .55, boost: .7, mech: .6, lp: 16000 }, hood: { core: 1.25, exhaust: .72, intake: 1.45, boost: 1.3, mech: 1.15, lp: 20000 }, cockpit: { core: 1.45, exhaust: .62, intake: 1.05, boost: 1, mech: 1.35, lp: 6500 }, garage: { core: 1, exhaust: 1, intake: .9, boost: 1, mech: 1, lp: 20000 } };
/** loudness of every layer for relative revs r, load -1..1. Written into `o` so that nothing is allocated per frame. */
export function layerLevels(P, r, load, V, o) {
  const L = clamp(load), D = Math.abs(load), ev = P.kind === 'electric', x = clamp((r - P.idleRel) / (1 - P.idleRel)), all = P.gain * mix(P.idle, 1, ev ? Math.min(1, r / .09) * (.42 + .58 * r ** .6) : x ** .62), work = all * mix(P.off, 1, ev ? D : L), M = P.mix;
  o.core = M.core * V.core * work * (ev ? 1 : mix(1, .75, x)); o.exhaust = M.exhaust * V.exhaust * work; o.intake = M.intake * V.intake * (ev ? 1 : all * mix(.10, 1, L) * (.45 + .55 * x)); o.boost = M.boost * V.boost * P.gain; o.mech = M.mech * V.mech * P.gain; o.backfire = P.backfire ? .5 + .5 * V.exhaust : 0; return o;
}
