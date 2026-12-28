// DESERT HIGHWAY: endless straight - dune sweepers - red canyon - high bridge - ghost town - storm flats. Data only.
import { makeRoute, K } from '../track.js';
const A = K.ASPHALT, C = K.CONCRETE;
const rows = [
  [900, 0, .002, 8.0, A],            // 0     fuel station, start grid, first long straight
  [420, 1 / 620, .014, 7.6, A],      // 900   dune sweeper left
  [260, 0, .034, 7.6, A],            // 1320  over the crest
  [380, -1 / 480, -.024, 7.6, A],    // 1580  sweeper right
  [300, 0, -.026, 7.6, A],           // 1960
  [220, 1 / 210, .020, 7.0, A],      // 2260  canyon entry
  [150, 0, .014, 7.0, A],            // 2480
  [200, -1 / 150, .006, 7.0, A],     // 2630
  [110, 0, 0, 7.0, A],               // 2830
  [190, 1 / 140, -.006, 7.0, A],     // 2940
  [130, 0, .004, 7.0, A],            // 3130
  [420, 0, 0, 6.8, C],               // 3260  high bridge over the gorge
  [240, -1 / 320, .006, 7.4, A],     // 3680
  [1050, 0, -.006, 8.0, A],          // 3920  ghost-town straight
  [330, 1 / 360, 0, 7.6, A],         // 4970  storm flats
  [240, 0, .006, 7.6, A],            // 5300
  [280, -1 / 260, .004, 7.6, A],     // 5540
  [760, 0, 0, 8.2, A]];              // 5820  finish straight
const props = [], solids = [], S = K.SAND, wreck = (s, d) => solids.push({ s, d, hx: 1.0, hz: 2.2, hy: .7, skin: 'wreck' });
wreck(1478, 6.0); wreck(4410, -6.2); wreck(5390, 5.9); solids.push({ s: 2560, d: -5.8, hx: .9, hz: 1.1, hy: .7, skin: 'rock' }, { s: 2566, d: -6.6, hx: .7, hz: .7, hy: .5, skin: 'rock' }, { s: 3070, d: 5.9, hx: .9, hz: 1.0, hy: .7, skin: 'rock' }, { s: 5000, d: 6.4, hx: .8, hz: .9, hy: .6, skin: 'rock' });
for (const [s, d] of [[1460, 6.5], [1452, 7.0], [4394, -6.7], [4386, -7.1], [5374, 6.4], [3246, 6.6], [3246, -6.6], [3252, 6.6], [3252, -6.6]]) props.push({ type: 'cone', s, d, hx: .2, hy: .38, hz: .2, m: 4 });
for (const [s, d] of [[140, 7.6], [141.2, 7.9], [142.1, 7.5], [4090, 7.4], [4091.2, 7.7], [4300, -7.4], [4301.1, -7.8]]) props.push({ type: 'barrel', s, d, hx: .3, hy: .45, hz: .3, m: 30 }); for (const [s, d] of [[4130, 7.2], [4132, 6.4], [4133, 7.6], [4520, 7.3]]) props.push({ type: 'crate', s, d, hx: .5, hy: .5, hz: .5, m: 40 });
const patches = [[640, 730, -9, -2.5, S], [1130, 1230, 2.2, 9, S], [1690, 1780, -9, -2.0, S], [2060, 2150, 1.8, 9, S], [2390, 2440, -8.5, -3, S], [3790, 3860, 2.4, 9, S], [4230, 4330, -9.2, -2.4, S], [4660, 4760, 2.6, 9.2, S], [5040, 5150, -9, -1.6, S], [5200, 5290, 2.0, 9, S], [5470, 5530, -9, -2.2, S]];
// slow lorries and old cars to overtake: lane right of the centre line
const traffic = [], DIM = [[.92, 2.35, .72], [1.0, 2.6, .95], [1.25, 6.2, 1.75]]; [[560, 0], [820, 2], [1180, 1], [1560, 2], [1990, 0], [2330, 1], [2900, 0], [3360, 2], [3720, 1], [3990, 0], [4180, 2], [4420, 0], [4650, 2], [4900, 1]].forEach(([s, k], i) => { const [hx, hz, hy] = DIM[k]; traffic.push({ s, d: -3.6, v: 19 + i % 4, hx, hz, hy, kind: k, skin: i % 6 }); }); [[1900, 1], [3500, 0], [5200, 2]].forEach(([s, k], i) => { const [hx, hz, hy] = DIM[k]; traffic.push({ s, d: 3.6, v: 24 + i, hx, hz, hy, kind: k, skin: i + 2 }); });
export const DESERT = makeRoute({ id: 'desert', rows, y0: 0, h0: .4, bank: .070, start: 60, finish: 6400, tunnels: [], park: 1500, demo: 1900, props, solids, patches, traffic, grip: { sunset: 1, sandstorm: .93 },
  flat: s => s > 3240 && s < 3690 ? .1 : 1,
  sections: [{ s: 0, id: 'flats', uk: 'Пряма до обрію', en: 'Horizon Straight' }, { s: 900, id: 'dunes', uk: 'Дюни', en: 'Dune Sweepers' }, { s: 2260, id: 'canyon', uk: 'Червоний каньйон', en: 'Red Canyon' }, { s: 3260, id: 'bridge', uk: 'Високий міст', en: 'High Bridge' }, { s: 3920, id: 'ghost', uk: 'Місто-привид', en: 'Ghost Town' }, { s: 4970, id: 'storm', uk: 'Піщана рівнина', en: 'Storm Flats' }],
  probes: [30, 450, 900, 1200, 1500, 1800, 2150, 2400, 2560, 2740, 2890, 3040, 3200, 3470, 3780, 4150, 4500, 4900, 5200, 5600, 6000, 6400] });
