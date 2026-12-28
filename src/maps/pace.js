// Seconds the test driver needs with every car on every map (golden / first condition). Made by tools/maps/pace.mjs. Rivals are matched with it and medals are set from it.
export const PACE = {
  rail: { ridgeback: 95.3, lumen: 97.9, valko: 83.9, arktis: 84.3, aurel: 87, veyra: 86.8, torrent: 86.8, aether: 85.4, solenne: 89.2, corvane: 86, kaisen: 92 },
  tokyo: { ridgeback: 111.1, lumen: 114.6, valko: 95.6, arktis: 97.4, aurel: 100.9, veyra: 99.1, torrent: 99.7, aether: 98.9, solenne: 103.7, corvane: 99.3, kaisen: 107.1 },
  alpine: { ridgeback: 119.4, lumen: 120.7, valko: 102.9, arktis: 106.1, aurel: 109.6, veyra: 105.8, torrent: 107.4, aether: 108, solenne: 110.7, corvane: 107.7, kaisen: 113.7 },
  desert: { ridgeback: 108.1, lumen: 113.9, valko: 91.4, arktis: 92.5, aurel: 96.5, veyra: 95.3, torrent: 96.7, aether: 94.1, solenne: 101.6, corvane: 95.5, kaisen: 105.4 }
};
const OLD = { ridgeback: 101, lumen: 104, valko: 90, arktis: 90, aurel: 93 };
/** gold time of the time attack */
export const parOf = (map, car) => map === 'rail' && OLD[car] || Math.round((PACE[map]?.[car] || PACE.rail[car] || 95) * 1.065);
