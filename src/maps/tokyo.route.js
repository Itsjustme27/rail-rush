// NEON TOKYO: elevated expressway - neon canyon - underground - street level - bay bridge - inner loop. Data only, runs in node.
import { makeRoute, K } from '../track.js';
const A = K.ASPHALT, C = K.CONCRETE;
//  len  1/R (left +)  grade  halfwidth  kind
const rows = [
  [430, 0, 0, 7.2, A],               // 0     bayside deck, start grid
  [270, -1 / 310, .004, 7.0, A],     // 430   fast right
  [120, 0, .010, 7.0, A],            // 700
  [270, 1 / 190, .006, 7.0, A],      // 820   long left between the towers
  [230, 0, 0, 7.0, A],               // 1090  neon canyon
  [165, -1 / 105, -.010, 7.0, A],    // 1320  sharp right
  [110, 0, -.045, 7.0, A],           // 1485
  [340, 1 / 420, -.062, 6.8, A],     // 1595  dive to the tunnel
  [260, 1 / 230, -.030, 6.6, C],     // 1935  underground
  [240, 0, 0, 6.6, C],               // 2195
  [210, -1 / 150, 0, 6.6, C],        // 2435
  [200, 0, .012, 6.6, C],            // 2645
  [190, 1 / 210, .074, 6.8, A],      // 2845  up to the street
  [420, 0, .0006, 7.4, A],            // 3035  boulevard with crossings and traffic lights
  [120, -1 / 90, .012, 7.2, A],      // 3455  right at the station
  [300, 0, .060, 7.0, A],            // 3575  ramp
  [560, -1 / 1400, .004, 7.0, A],    // 3875  bay bridge
  [110, 0, -.020, 7.0, A],           // 4435
  [120, -1 / 85, -.028, 7.0, A],     // 4545  loop right
  [70, 0, -.02, 7.0, A],
  [135, 1 / 80, -.014, 7.0, A],      // 4735  loop left
  [110, 0, 0, 7.0, A],
  [200, -1 / 240, 0, 7.2, A],        // 4980
  [430, 0, 0, 7.6, A]];              // 5180  finish straight
const cones = [], cone = (s, d) => cones.push({ type: 'cone', s, d, hx: .2, hy: .38, hz: .2, m: 4 });
for (let i = 0; i < 7; i++) { cone(1486 + i * 9, 6.6 - i * .55); cone(4452 + i * 8, -6.4 + i * .5); } for (let i = 0; i < 5; i++) cone(2470 + i * 10, 6.0 - i * .4);
for (const [s, d] of [[3060, 6.9], [3300, -6.9], [3452, 6.8]]) for (let i = 0; i < 3; i++) cones.push({ type: 'crate', s: s + i * 1.3, d: d - (i % 2) * .5, hx: .4, hy: .4, hz: .4, m: 18 });
const solids = [{ s: 1562, d: 5.2, hx: 1.2, hz: 3.8, hy: 1.35, skin: 'works' }, { s: 2532, d: 5.0, hx: 1.2, hz: 3.8, hy: 1.35, skin: 'works' }, { s: 4524, d: -5.0, hx: 1.2, hz: 3.8, hy: 1.35, skin: 'works' }];
// ordinary traffic in three lanes: [start, lane, speed, kind 0 taxi 1 saloon 2 van 3 truck 4 bus]
const DIM = [[.90, 2.20, .75], [.92, 2.35, .72], [.98, 2.50, 1.05], [1.22, 4.60, 1.60], [1.25, 5.40, 1.60]], traffic = [];
{ let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; let last = 0; for (let i = 0; i < 34; i++) { const s = 330 + i * 98 + rnd() * 40, k = [0, 1, 2, 1, 3, 0, 1, 4, 2, 1][i % 10]; let lane = Math.floor(rnd() * 3) - 1; if (lane === last) lane = (lane + 2) % 3 - 1; last = lane; const [hx, hz, hy] = DIM[k]; traffic.push({ s, d: lane * 4.1, v: 18 + (lane + 1) * 1.6 + rnd() * 1.2, hx, hz, hy, kind: k, skin: Math.floor(rnd() * 6) }); } }
export const TOKYO = makeRoute({ id: 'tokyo', rows, y0: 15, bank: .075, start: 60, finish: 5470, tunnels: [{ a: 1916, b: 2852 }], park: 1150, demo: 900, props: cones, solids, traffic, grip: { neon: .90, neonnight: .94 },
  sections: [{ s: 0, id: 'bay', uk: 'Естакада', en: 'Bayside Deck' }, { s: 820, id: 'canyon', uk: 'Неоновий каньйон', en: 'Neon Canyon' }, { s: 1595, id: 'under', uk: 'Підземка', en: 'Underground' }, { s: 2900, id: 'street', uk: 'Бульвар', en: 'Boulevard' }, { s: 3700, id: 'bridge', uk: 'Міст над затокою', en: 'Bay Bridge' }, { s: 4480, id: 'loop', uk: 'Внутрішнє кільце', en: 'Inner Loop' }],
  probes: [30, 260, 520, 760, 1000, 1200, 1400, 1640, 1860, 1990, 2300, 2620, 2830, 2960, 3200, 3460, 3700, 3950, 4200, 4480, 4700, 4900, 5200, 5460] });
