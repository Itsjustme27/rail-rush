// ALPINE PASS: climb through the forest - ridge - hairpin wall - wooden bridges - gallery - long descent to the village. Data only.
import { makeRoute, K } from '../track.js';
const A = K.ASPHALT, W = K.WOOD, C = K.CONCRETE;
const rows = [
  [240, 0, .012, 6.4, A],            // 0     hut at the forest edge, start grid
  [130, 1 / 120, .040, 5.8, A],      // 240
  [90, 0, .055, 5.8, A],
  [130, -1 / 90, .055, 5.8, A],      // 460
  [120, 0, .060, 5.8, A],            // 590
  [90, 0, .020, 4.9, W],             // 710   first wooden bridge
  [120, 1 / 100, .050, 5.8, A],      // 800
  [130, 0, .060, 5.8, A],            // 920
  [150, -1 / 160, .040, 5.8, A],     // 1050
  [210, 0, .020, 5.8, C],            // 1200  tunnel through the ridge
  [130, 1 / 180, .000, 5.8, A],      // 1410  cliff balcony
  [210, 0, -.030, 5.8, A],           // 1540  viewpoint, over the top
  [96, -1 / 33, -.050, 6.6, A],      // 1750  hairpin 1 right
  [170, 0, -.078, 5.8, A],           // 1846
  [98, 1 / 33, -.055, 6.6, A],       // 2016  hairpin 2 left
  [180, 0, -.080, 5.8, A],           // 2114
  [98, -1 / 33, -.055, 6.6, A],      // 2294  hairpin 3 right
  [170, 0, -.078, 5.8, A],           // 2392
  [98, 1 / 33, -.055, 6.6, A],       // 2562  hairpin 4 left
  [190, 0, -.070, 5.8, A],           // 2660
  [110, -1 / 110, -.050, 5.8, A],    // 2850
  [130, 0, -.035, 4.9, W],           // 2960  long wooden bridge over the gorge
  [120, 1 / 150, -.045, 5.8, A],     // 3090
  [190, 0, -.050, 5.8, C],           // 3210  open gallery under the rock
  [150, -1 / 130, -.055, 5.8, A],    // 3400
  [260, 0, -.062, 6.0, A],           // 3550  fast descent
  [160, 1 / 170, -.055, 6.0, A],     // 3810
  [220, 0, -.050, 6.0, A],           // 3970
  [140, -1 / 140, -.040, 6.0, A],    // 4190
  [120, 1 / 120, -.030, 6.0, A],     // 4330
  [420, 0, -.008, 6.8, A]];          // 4450  village, finish
const props = [], solids = [], rock = (s, d, k = 1) => solids.push({ s, d, hx: .75 * k, hz: .85 * k, hy: .6 * k, skin: 'rock' });
rock(1010, 4.4); rock(1016, 5.2, .7); rock(1602, -4.3, 1.1); rock(2190, 4.6, .9); rock(2458, -4.6, .9); rock(3650, 4.7, 1.1); rock(3657, 5.4, .7); rock(4055, -4.8);      // stones that came down on the road
for (const [s, d] of [[992, 4.9], [985, 5.4], [1585, -4.9], [1577, -5.3], [2174, 5.1], [2442, -5.2], [3632, 5.2], [3624, 5.6], [4038, -5.3], [4030, -5.7]]) props.push({ type: 'cone', s, d, hx: .2, hy: .38, hz: .2, m: 4 });
for (const s of [172, 176, 4500, 4504]) for (const d of [-5.7, 5.7]) props.push({ type: 'crate', s, d, hx: .5, hy: .5, hz: .5, m: 40 });
for (const [s, d] of [[205, 5.6], [206.2, 5.9], [4560, -6.1], [4561.2, -6.4]]) props.push({ type: 'barrel', s, d, hx: .3, hy: .45, hz: .3, m: 30 });
// blown snow on the road: [s0, s1, d0, d1, kind], d + = left
const S = K.SNOW, patches = [[505, 545, 1.5, 7, S], [905, 960, -7, -1.8, S], [1470, 1530, 2.0, 7, S], [1690, 1735, -7, -1.2, S], [1930, 1985, 1.8, 7, S], [2200, 2262, -7, -2.0, S], [2480, 2535, 1.6, 7, S], [2740, 2800, -7, -1.8, S], [3140, 3180, 2.0, 7, S], [3720, 3790, -7.2, -2.0, S], [4110, 4160, 2.2, 7.2, S]];
export const ALPINE = makeRoute({ id: 'alpine', rows, y0: 0, bank: .080, start: 60, finish: 4720, tunnels: [{ a: 1212, b: 1396 }, { a: 3216, b: 3394, k: .6 }], park: 1610, demo: 1450, props, solids, patches, grip: { sunrise: .93, snowfall: .84 },
  flat: s => (s > 700 && s < 806 || s > 2950 && s < 3096) ? .15 : 1,
  sections: [{ s: 0, id: 'forest', uk: 'Сосновий ліс', en: 'Pine Forest' }, { s: 710, id: 'bridge1', uk: 'Старий міст', en: 'Old Bridge' }, { s: 1200, id: 'ridge', uk: 'Хребет', en: 'The Ridge' }, { s: 1750, id: 'hairpins', uk: 'Серпантин', en: 'Hairpin Wall' }, { s: 2850, id: 'gorge', uk: 'Ущелина', en: 'The Gorge' }, { s: 3550, id: 'descent', uk: 'Спуск', en: 'Long Descent' }, { s: 4400, id: 'village', uk: 'Село', en: 'Village' }],
  probes: [30, 300, 560, 755, 960, 1180, 1300, 1420, 1600, 1790, 1930, 2070, 2200, 2340, 2480, 2620, 2780, 3020, 3160, 3305, 3500, 3700, 3950, 4200, 4450, 4720] });
