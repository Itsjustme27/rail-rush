// Breakable things (track.js PROPS): barrier boards, crates, cones, barrels. Every fragment is a rigid piece; a hit is simulated once with a fixed step into key frames,
// afterwards the pose is a pure function of (f.t - hit.t), so rewinding plays it backwards.
import * as THREE from 'three';
import * as T from '../track.js';
import { Geo, Pieces, rng, clamp } from './geo.js';
import { ID } from './mat.js';
const KEYS = 150, KD = 1 / 30, SUB = 2, H = KD / SUB, G = 9.81, ONE = new THREE.Vector3(1, 1, 1);
const WOOD = [[.30, .19, .095], [.26, .165, .085], [.33, .22, .115]], FRESH = [.50, .36, .19];
/** plank along x with torn ends. l, r: arrays of end offsets per row (metres) or 0 for a straight cut */
function plank(g, x0, x1, y0, y1, th, l, r, id, col) {
  const n = l || r ? 5 : 1, L = i => x0 + (l ? l[i] : 0), Q = i => x1 + (r ? r[i] : 0), y = i => y0 + (y1 - y0) * i / n, z = th / 2;
  for (let i = 0; i < n; i++) { const a = y(i), b = y(i + 1), uv = [[L(i), a], [Q(i), a], [Q(i + 1), b], [L(i + 1), b]]; g.set(col, id).quad([L(i), a, z], [Q(i), a, z], [Q(i + 1), b, z], [L(i + 1), b, z], uv); g.quad([Q(i), a, -z], [L(i), a, -z], [L(i + 1), b, -z], [Q(i + 1), b, -z], [uv[1], uv[0], uv[3], uv[2]]);
    g.set(FRESH, ID.wood).quad([Q(i), a, z], [Q(i), a, -z], [Q(i + 1), b, -z], [Q(i + 1), b, z]).quad([L(i), a, -z], [L(i), a, z], [L(i + 1), b, z], [L(i + 1), b, -z]); }
  g.set(col, id).quad([L(n), y1, z], [Q(n), y1, z], [Q(n), y1, -z], [L(n), y1, -z], [[L(n), y1], [Q(n), y1], [Q(n), y1 + th], [L(n), y1 + th]]).quad([L(0), y0, -z], [Q(0), y0, -z], [Q(0), y0, z], [L(0), y0, z], [[L(0), y0], [Q(0), y0], [Q(0), y0 + th], [L(0), y0 + th]]);
}
const jag = (R, a) => Array.from({ length: 6 }, (_, i) => (R() - .5) * a + (i & 1 ? a * .35 : -a * .35));
export function createProps(ctx, mats, glows) {
  const { R } = ctx, defs = [], M = new THREE.Matrix4(), clusters = [];   // defs: c rest offset, e half extents, up: axis that settles vertically | -1 roller | -2 cone
  const P = T.PROPS.map(p => ({ ...p, _p: [] })), byId = Object.fromEntries(P.map(p => [p.id, p])), sorted = [...P].sort((a, b) => a.s - b.s); let g = null, last = -1e9, cl = null;
  // geometry is written in prop space and shifted so that the piece origin is its centre
  const add = (p, c, e, up, f) => { g.piece = defs.length; g.at(new THREE.Matrix4().makeTranslation(-c[0], -c[1], -c[2]), f); p._p.push(defs.length); defs.push({ c, e, up }); };
  for (const p of sorted) { const Rn = rng(p.id * 97 + 13); if (p.s - last > 70 || !g) { g = new Geo(); cl = { g, p: [], s0: p.s, s1: p.s }; clusters.push(cl); } last = cl.s1 = p.s; cl.p.push(p);
    if (p.type === 'board') {
      for (let r = 0; r < 3; r++) { const y0 = .16 + r * .33, y1 = y0 + .25, cut = r === 1 ? [-.8, -.8 + .55 + Rn() * .5, .8] : [-.8, -.45 + Rn() * .25, .18 + Rn() * .3, .8], J = cut.map((_, i) => i && i < cut.length - 1 ? jag(Rn, .11) : 0); for (let i = 0; i < cut.length - 1; i++) { const a = cut[i] + (i ? 0 : .005), b = cut[i + 1] - (i === cut.length - 2 ? .005 : 0); add(p, [(a + b) / 2, (y0 + y1) / 2, -.055], [(b - a) / 2, .125, .02], 2, () => g.mv(0, 0, -.055, () => plank(g, a, b, y0, y1, .038, J[i], J[i + 1], ID.board, [.5, .5, .5]))); } }
      for (const s of [-1, 1]) add(p, [s * .6, .55, 0], [.045, .55, .05], 0, () => { g.set([.33, .32, .30], ID.paint).box(s * .6 - .035, s * .6 + .035, .03, 1.12, -.033, .035, 'lrtfk'); g.box(s * .6 - .035, s * .6 + .035, 0, .06, -.42, .42); });
      if (p.id % 2 === 0) add(p, [0, 1.20, -.02], [.10, .13, .09], 1, () => { g.set([.55, .36, .02], ID.paint).box(-.10, .10, 1.07, 1.21, -.08, .06); g.set([14, 5.2, .4], ID.lamp).cyl('y', [0, 1.21, -.01], .07, .13, 8); });
      for (let i = 0; i < 4; i++) { const x = -.6 + Rn() * 1.2, y = .28 + (i % 3) * .33, l = .10 + Rn() * .16; add(p, [x, y, -.055], [l, .012, .008], 2, () => { g.set(FRESH, ID.wood).box(x - l, x + l, y - .012, y + .012, -.063, -.047); }); }
    } else if (p.type === 'crate') { const c0 = WOOD[p.id % 3], k = .5;
      for (let f = 0; f < 4; f++) for (let r = 0; r < 3; r++) { const y0 = .03 + r * .315, y1 = y0 + .30, side = f < 2, s = f & 1 ? 1 : -1, w = side ? k : k - .05, ym = (y0 + y1) / 2, a = s > 0 ? k - .04 : -k, b = s > 0 ? k : -k + .04; add(p, side ? [0, ym, s * (k - .02)] : [s * (k - .02), ym, 0], side ? [w, .15, .02] : [.02, .15, w], side ? 2 : 0, () => { g.set(c0.map(v => v * (.8 + Rn() * .4)), ID.wood); side ? g.box(-w, w, y0, y1, a, b) : g.box(a, b, y0, y1, -w, w); }); }
      for (const s of [-1, 1]) add(p, [s * .25, .985, 0], [.24, .02, .5], 1, () => g.set(c0, ID.wood).box(s * .25 - .24, s * .25 + .24, .97, 1.0, -.5, .5));
      for (const s of [-1, 1]) add(p, [s * .455, .5, 0], [.04, .48, .5], 0, () => { g.set(c0.map(v => v * .8), ID.wood); for (const e of [-1, 1]) { g.box(s * .455 - .03, s * .455 + .03, .02, .97, e * .455 - .03, e * .455 + .03, 'lrfkt'); g.box(s * .515 - .012, s * .515 + .012, .02, .98, e * .44 - .05, e * .44 + .05); } });
    } else if (p.type === 'cone') add(p, [0, .30, 0], [.2, .30, .2], -2, () => { g.set([.62, .11, .012], ID.cone).lathe('y', [0, 0, 0], [[.145, .035], [.03, .74], [0, .745]], 10); g.set([.03, .03, .03], ID.dark).box(-.2, .2, 0, .038, -.2, .2, 'lrtfk'); });
    else add(p, [0, .45, 0], [.3, .45, .3], -1, () => { g.set(p.id % 2 ? [.55, .20, .015] : [.03, .14, .30], ID.paint).lathe('y', [0, 0, 0], [[.285, 0], [.285, .29], [.30, .30], [.285, .31], [.285, .59], [.30, .60], [.285, .61], [.285, .88], [.30, .90], [.27, .89], [.26, .87], [0, .87]], 14); });
  }
  const pcs = new Pieces(defs.length), mat = mats.piece(pcs), n = defs.length, keys = new Float32Array(n * KEYS * 7), rest = new Float32Array(n * 16), pt = {}, tv = new THREE.Vector3();
  for (const p of P) { T.point(p.s, p.d, pt); p.w = { x: pt.x, y: pt.y, z: pt.z }; p.st = -1; p.key = null; p.R0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pt.h + (p.type === 'board' ? 0 : p.type === 'crate' ? ((p.id * 37) % 11 - 5) * .06 : p.id)); const b = T.at(p.s).bank; if (b) p.R0.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.sin(pt.h), 0, Math.cos(pt.h)), -Math.atan(b)));
    for (const i of p._p) { tv.fromArray(defs[i].c).applyQuaternion(p.R0); M.compose(tv.set(tv.x + pt.x, tv.y + pt.y, tv.z + pt.z), p.R0, ONE).toArray(rest, i * 16); } }
  for (const c of clusters) { const m = new THREE.Mesh(c.g.build(true), mat), ctr = new THREE.Vector3(); for (const p of c.p) ctr.add(tv.set(p.w.x, p.w.y, p.w.z)); ctr.divideScalar(c.p.length); m.geometry.boundingSphere = new THREE.Sphere(ctr, (c.s1 - c.s0) / 2 + 60); m.matrixAutoUpdate = false; m.name = 'props' + (c.s0 | 0); c.o = m; R.scene.add(m); R.addCaster(m); }
  const lamps = P.filter(p => p.type === 'board' && p.id % 2 === 0).map(p => [p, glows.add(null, p.w.x, p.w.y + 1.28, p.w.z, 1, .42, .05, 1.0, p.id * .33)]);
  // ---- simulation ----
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), w = new THREE.Vector3(), qu = new THREE.Quaternion(), dq = new THREE.Quaternion(), ax = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), rv = new THREE.Vector3(), pr = {}, A = {}, el = new THREE.Matrix4();
  const groundAt = (x, z, hint) => { T.project(x, z, hint, pr); T.at(pr.s, A); if (T.inGap(pr.s)) return -1e4; const e = A.hw + 1.2, ad = Math.abs(pr.d); if (ad <= e + .15) return T.height(pr.s, pr.d); return A.kind >= 2 ? -1e4 : T.height(pr.s, Math.sign(pr.d) * e) - .1 - Math.max(0, ad - e - 1.5) * .55; };
  function simulate(p, h) {
    const Rn = rng((h.w * 1e6 | 0) + p.id * 131), hv = Math.hypot(h.vx, h.vz) || 1;
    for (const i of p._p) { const d = defs[i], e = d.e, o = i * KEYS * 7; M.fromArray(rest, i * 16); pos.setFromMatrixPosition(M); qu.copy(p.R0); const k = p.type === 'board' || p.type === 'crate' ? .24 + .56 * Rn() : .72 + .1 * Rn(), small = e[0] * e[1] * e[2] < 6e-5;
      rv.set(pos.x - h.x, pos.y - h.y - .35, pos.z - h.z); const spr = p.type === 'board' ? 4.5 : p.type === 'crate' ? 5.5 : 1.5; vel.set(h.vx * k + rv.x * spr + (Rn() - .5) * hv * .10, h.vy * (.6 + .9 * Rn()) + rv.y * spr * .8 + Rn() * hv * .05 + (small ? 2 : 0), h.vz * k + rv.z * spr + (Rn() - .5) * hv * .10);
      const sp = (p.type === 'cone' ? 9 : p.type === 'barrel' ? 7 : 11) * (.4 + Rn()) * clamp(hv / 30, .3, 1.4); w.set(Rn() - .5, (Rn() - .5) * .7, Rn() - .5).normalize().multiplyScalar(sp); w.add(ax.set(h.vz / hv, 0, -h.vx / hv).multiplyScalar(sp * .6 + 2));
      let hint = p.s, gy = 0, gt = 0, still = 0, inside = true; const air = small ? .9 : .12;
      for (let s = 0; s < KEYS * SUB; s++) {
        if (s % SUB === 0) { const j = o + (s / SUB) * 7; keys[j] = pos.x; keys[j + 1] = pos.y; keys[j + 2] = pos.z; keys[j + 3] = qu.x; keys[j + 4] = qu.y; keys[j + 5] = qu.z; keys[j + 6] = qu.w; }
        if (still > 8 || pos.y < p.w.y - 170) continue;
        if (gt-- <= 0) { gy = groundAt(pos.x, pos.z, hint); hint = pr.s; gt = 2; const ed = A.hw + 1.2, over = Math.abs(pr.d) > ed;           // kerb / guard rail
          if (over && inside && !T.inGap(pr.s) && pos.y - T.height(pr.s, Math.sign(pr.d) * ed) < .42) { const sd = Math.sign(pr.d), vl = vel.x * A.lx + vel.z * A.lz; if (vl * sd > 0) { vel.x -= 1.45 * vl * A.lx; vel.z -= 1.45 * vl * A.lz; pos.x -= sd * .12 * A.lx; pos.z -= sd * .12 * A.lz; vel.multiplyScalar(.85); gy = T.height(pr.s, sd * ed); } } else if (over) inside = false; }
        vel.y -= G * H; vel.multiplyScalar(Math.exp(-air * H * (1 + vel.length() * .03))); pos.addScaledVector(vel, H); const wl = w.length(); if (wl > 1e-4) { dq.setFromAxisAngle(ax.copy(w).divideScalar(wl), wl * H); qu.premultiply(dq).normalize(); }
        el.makeRotationFromQuaternion(qu); const E = el.elements, ext = d.up === -1 ? Math.hypot(E[1], E[9]) * e[0] + Math.abs(E[5]) * e[1] : Math.abs(E[1]) * e[0] + Math.abs(E[5]) * e[1] + Math.abs(E[9]) * e[2];
        if (pos.y - ext < gy) { if (pos.y < gy - 1.2) { inside = false; continue; } pos.y = gy + ext; const hs = Math.hypot(vel.x, vel.z); if (vel.y < -.9) { vel.y *= -(.22 + .20 * Rn()); vel.x *= .80; vel.z *= .80; w.x += (Rn() - .5) * hs * .22; w.z += (Rn() - .5) * hs * .22; } else vel.y = 0;
          const roll = d.up === -1, fr = Math.exp(-(roll ? .35 : 3.6) * H); vel.x *= fr; vel.z *= fr; w.lerp(ax.set(vel.z, 0, -vel.x).divideScalar(Math.max(ext, .12)), roll ? .25 : clamp(hs * .02, 0, .16));
          if (hs < 3.5) { if (!roll) w.multiplyScalar(.86); let b = 0;                                                                               // lie down on the flat side
            if (d.up >= 0) { rv.set(E[d.up * 4], E[d.up * 4 + 1], E[d.up * 4 + 2]); if (rv.y < 0) rv.negate(); ax.crossVectors(rv, up); b = Math.asin(clamp(ax.length())); }
            else { rv.set(E[4], E[5], E[6]); const t = d.up === -2 ? .24 : 0; ax.set(rv.x, 0, rv.z); if (ax.length() < .01) ax.set(1, 0, 0); ax.normalize().multiplyScalar(Math.sqrt(1 - t * t)); ax.y = t; b = rv.angleTo(ax); ax.crossVectors(rv, tv.copy(ax)); }
            if (b > 1e-3) { dq.setFromAxisAngle(ax.normalize(), Math.min(b, (1.2 + b * 6) * H)); qu.premultiply(dq).normalize(); } if (hs < .12 && b < .02) still++; } }
      } }
  }
  let far = 450; const same = (a, b) => a && a.t === b.t && a.x === b.x && a.vx === b.vx && a.vy === b.vy && a.vz === b.vz && a.w === b.w, q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), out = new Float32Array(16);
  const pose = (p, age) => { const u = clamp(age / KD, 0, KEYS - 1.001), k = u | 0, f = u - k; for (const i of p._p) { const a = (i * KEYS + k) * 7, b = a + 7; pos.set(keys[a] + (keys[b] - keys[a]) * f, keys[a + 1] + (keys[b + 1] - keys[a + 1]) * f, keys[a + 2] + (keys[b + 2] - keys[a + 2]) * f); q0.set(keys[a + 3], keys[a + 4], keys[a + 5], keys[a + 6]); q1.set(keys[b + 3], keys[b + 4], keys[b + 5], keys[b + 6]); M.compose(pos, q0.slerp(q1, f), ONE); pcs.set(i, M.toArray(out)); } };
  return { defs, pcs, P, clusters, dispose() { for (const c of clusters) { R.dropCasters(c.o); R.scene.remove(c.o); c.o.geometry.dispose(); } mat.dispose(); pcs.tex.dispose(); },
    setQuality(q) { far = clamp(q.view * .75, 300, 620); },
    update(f) { for (const c of clusters) { const b = c.o.geometry.boundingSphere; c.o.visible = b.center.distanceTo(f.cam) < far + b.radius - 60; } for (const p of P) { const h = f.hits && f.hits[p.id]; if (!h || f.t < h.t) { if (p.st !== 0) { for (const i of p._p) pcs.set(i, rest.subarray(i * 16, i * 16 + 16)); p.st = 0; } continue; } if (!same(p.key, h)) { simulate(p, h); p.key = { ...h }; p.st = 1; } const age = f.t - h.t; if (age >= KEYS * KD) { if (p.st !== 2) { pose(p, 99); p.st = 2; } } else { pose(p, age); p.st = 1; } } pcs.commit();
      for (const [p, i] of lamps) { const on = p.st ? 0 : .45 + .55 * Math.max(0, Math.sin(f.t * 6.5 + p.id * 2)); glows.set(i, p.w.x, p.w.y + 1.28, p.w.z, on, .42 * on, .05 * on, 1.0); } } };
}
