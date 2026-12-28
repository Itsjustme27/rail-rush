// Road surface ribbons exactly on height(s,d), one material per surface kind.
import * as THREE from 'three';
import * as T from '../track.js';
import * as H from './height.js';
/** surface code 0 asphalt, 1 concrete, 3 rail plate, 4 setts for a stretch; the freight decks 1480..1990 and the gap are not drawn here */
const RUNS = [[0, 214, 1], [214, 1480, 0], [2045, 2700, 3], [2700, 3900, 0], [3900, 4130, 4], [4130, 4270, 0], [4270, T.LEN - 1.01, 1]];
const CHEV = [[796, 846], [872, 900], [1150, 1180], [2862, 2892], [3074, 3104], [3470, 3500]];
export function buildRoad(W) {
  const vq = {}; let tris = 0;
  const mesh = (kind, P, U, C, A, I, name) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(C), 4, true)); g.setAttribute('aR', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, W.mats['road' + kind]); m.name = name; W.add(m, 1.7); tris += I.length / 3; };
  const chev = s => { let v = 0; for (const [a, b] of CHEV) if (s > a && s < b) v = 1; return v; };
  for (const [a, b, kind] of RUNS) {
    const cuts = [a]; let s = Math.ceil((a + 1) / 380) * 380; for (; s < b - 80; s += 380) cuts.push(s); cuts.push(b);
    for (let c = 0; c < cuts.length - 1; c++) {
      const P = [], U = [], C = [], A = [], I = [], s0 = cuts[c], s1 = cuts[c + 1]; let row = 0, prev = -1;
      const S = []; for (let q = s0; q < s1 - .01;) { S.push(q); const curv = Math.abs(T.at(q).curv) + Math.abs(T.at(Math.min(T.LEN - 2, q + 6)).curv), fine = curv > .002 || (q > 2670 && q < 2705) || (q > 1430 && q < 1482) || q > 4120 && q < 4180 || (q > 2700 && q < 2790) || (q > H.TA - 12 && q < H.TB + 12) || W.lampAt(q, 0) > .02; q = Math.min(s1, Math.floor(q / 2 + 1e-6) * 2 + (fine ? 2 : 6)); } S.push(s1);
      for (const q of S) {
        const e = q === s0 ? 1e-4 : q === s1 ? -1e-4 : 0, sq = q + e, r = T.at(sq), w = r.hw + 1.2, tun = sq > H.TA && sq < H.TB ? 1 : 0, hz = H.hzAt(r.x, r.z), D = [-w, -r.hw + .4, -r.hw * .5, 0, r.hw * .5, r.hw - .4, w], base = P.length / 3;
        for (const d of D) { T.point(sq, d, vq); P.push(vq.x, vq.y, vq.z); U.push(d, sq); const edge = Math.abs(d) > r.hw ? .72 : 1; C.push(255 * edge, 255 * (tun ? tunLight(sq, d) : W.lampAt(sq, d)), 255 * Math.min(1, W.hzS(sq) / .85), 255 * chev(sq)); A.push(r.hw, tun, r.tx, r.tz); }
        if (row++) for (let k = 0; k < D.length - 1; k++) I.push(prev + k, base + k, prev + k + 1, prev + k + 1, base + k, base + k + 1); prev = base;
      }
      mesh(kind, P, U, C, A, I, 'road ' + s0);
    }
  }
  // tail beyond the last station and the apron behind the grid (never driven on, but seen)
  for (const [s, dir, len, kind] of [[T.LEN - 1.02, 1, 74, 1], [.01, -1, 64, 1]]) { const P = [], U = [], C = [], A = [], I = [], r = T.at(s), w = r.hw + 1.2; for (let i = 0; i <= 8; i++) for (const [k, d] of [-w, 0, w].entries()) { const t = dir * len * i / 8; P.push(r.x + r.lx * d + r.tx * t, r.y - d * r.bank, r.z + r.lz * d + r.tz * t); U.push(d, s + t); C.push(255, 0, 255 * Math.min(1, W.hzS(s) / .85), 0); A.push(r.hw, 0, r.tx, r.tz); if (i && k) { const q = i * 3 + k; if (dir > 0) I.push(q - 4, q - 1, q - 3, q - 3, q - 1, q); else I.push(q - 4, q - 3, q - 1, q - 3, q, q - 1); } } mesh(kind, P, U, C, A, I, 'tail'); }
  W.stats.road = tris;
}
/** tunnel lamps: pairs every 16 m, first at s 244; baked light 0..1 (stored as square root) */
export const TUN0 = 244, TSTEP = 16;
export const tunLight = (s, d, y = 0) => { let l = 0; const n = Math.round((s - TUN0) / TSTEP); for (let i = n - 2; i <= n + 2; i++) { const a = TUN0 + i * TSTEP; if (a < H.TA + 2 || a > H.TB - 2) continue; for (const q of [2.9, -2.9]) { const e = (s - a) ** 2 + (d - q) ** 2 + (6.35 - y) ** 2; l += 8.5 / (e + 6) * Math.min(1, (6.8 - y) * .22 + .12); } } return Math.sqrt(Math.min(1, .10 + l * .62)); };
