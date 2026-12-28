// Seconds the test driver needs with every car on every map (golden / first condition). Made by tools/maps/pace.mjs. Rivals are matched with it and medals are set from it.
export const PACE = {
  rail: { ridgeback: 95.3, lumen: 97.9, valko: 83.9, arktis: 84.3, aurel: 87, veyra: 86.8, torrent: 86.8, aether: 85.4, solenne: 89.2, corvane: 86, kaisen: 92 },
  tokyo: { ridgeback: 123.3, lumen: 126.1, valko: 108.1, arktis: 108.5, aurel: 112.7, veyra: 113.2, torrent: 109, aether: 107.5, solenne: 114.3, corvane: 108.7, kaisen: 115.9 },
  alpine: { ridgeback: 119.4, lumen: 120.7, valko: 102.9, arktis: 106.1, aurel: 109.6, veyra: 105.8, torrent: 107.4, aether: 108, solenne: 110.7, corvane: 107.7, kaisen: 113.7 },
  desert: { ridgeback: 109.6, lumen: 115.4, valko: 92.9, arktis: 94.6, aurel: 97.2, veyra: 97.4, torrent: 97.7, aether: 95.4, solenne: 103.1, corvane: 96.4, kaisen: 106.1 }
};
const OLD = { ridgeback: 101, lumen: 104, valko: 90, arktis: 90, aurel: 93 };
/** gold time of the time attack */
export const parOf = (map, car) => map === 'rail' && OLD[car] || Math.round((PACE[map]?.[car] || PACE.rail[car] || 95) * 1.065);
