// World entry: everything that does not move by itself. Built once at load, chunked for culling; see DESIGN.md for the contract.
import * as TRI from 'three';
import * as H from './height.js'; import { bakeTextures } from './tex.js'; import { makeMats } from './mats.js'; import { MB } from './geo.js';
import { buildTerrain } from './terrain.js'; import { buildRoad } from './road.js'; import { LAMPS, buildFurniture } from './furniture.js';
import { buildTunnel } from './tunnel.js'; import * as V from './viaduct.js'; import { buildViaducts } from './viaduct.js'; import { buildPlaces } from './places.js'; import { buildForest } from './forest.js';
const LAMP_REACH = 26;
export async function createWorld({ R, U, THREE, T, lit }, progress = () => 0) {
  const now = () => performance.now(), log = {}, group = new THREE.Group(); group.name = 'world'; group.matrixAutoUpdate = false; R.scene.add(group);
  const uni = { uLampC: { value: new THREE.Vector3() }, uTunC: { value: new THREE.Vector3(1.0, .62, .32) }, uWinC: { value: new THREE.Vector3() }, uSnow: { value: new THREE.Vector2(190, 330) } };
  let t0 = now(), last = t0; const mark = k => { const t = now(); log[k] = Math.round(t - last); last = t; }, tick = async p => { if (p !== undefined) await progress(p); };
  H.build(); mark('height'); await tick(.25); H.buildMaps(); mark('maps'); await tick(.38);
  const tex = bakeTextures(R.gl); mark('tex'); const mats = makeMats(lit, tex, uni);
  const meshes = [];      // {o, view: factor of the quality view distance (0 = always)}
  const lod = [], bv = new TRI.Vector3(); const W = { lod, R, U, T, H, lit, tex, uni, mats, group, stats: {}, log, tick: () => tick(),
    /** register a static mesh. view: hidden beyond view * R.q.view metres from the camera (0 = never) */
    add(o, view = 0) { o.matrixAutoUpdate = false; o.updateMatrix(); group.add(o); if (view) meshes.push({ o, view, c: o.geometry.boundingSphere.center, r: o.geometry.boundingSphere.radius }); return o; },
    /** street light arriving at (s,d), 0..1 */
    lampAt(s, d) { let l = 0; for (const q of LAMPS) { const a = q.s - s; if (a > LAMP_REACH || a < -LAMP_REACH) continue; const b = q.d + q.out - d, e = (a * a + b * b) / (q.h * q.h); l += q.k / ((1 + e) * Math.sqrt(1 + e)); } return Math.min(1, l * .5); },
    /** mesh builders per material and 160 m of route */
    B: new Map(), mb(mat, s, view = 1.1, len = 0) { view = view ? view <= 1 ? .8 : view < 2.3 ? 1.5 : 2.1 : 2.1; len = len || (view < 1 ? 200 : view < 2 ? 300 : 440); const k = mat + '|' + Math.floor(s / len) + '|' + len + '|' + view; let b = W.B.get(k); if (!b) { W.B.set(k, b = new MB(1024)); b.view = view; b.mk = mat; } return b; },
    /** frame at route station s, lateral d, height above the road surface */
    frame(b, s, d = 0, up = 0, abs) { const r = T.at(s), y = abs ?? r.y - T.at(s).bank * Math.max(-r.hw - 1.2, Math.min(r.hw + 1.2, d)); b.fr([r.x + r.lx * d, y + up, r.z + r.lz * d], [r.lx, 0, r.lz], [0, 1, 0], [r.tx, 0, r.tz]); b.env(W.hzS(s), 1, W.lampAt(s, d)); return b; },
    hzS(s) { return hz[Math.max(0, Math.min(hz.length - 1, s / 8 | 0))]; },
    flush() { for (const [k, b] of W.B) { if (!b.I.length) continue; const m = new THREE.Mesh(b.geo(), mats[b.mk]); m.name = k; W.add(m, b.view); if (b.mk === 'kit' || b.mk === 'mason') R.addCaster(m, { plain: true }); if (b.mk === 'sign') R.addCaster(m, {}); W.stats[b.mk] = (W.stats[b.mk] || 0) + b.tris; } W.B.clear(); } };
  const hz = Float32Array.from({ length: Math.ceil(T.LEN / 8) + 1 }, (_, i) => { const r = T.at(Math.min(T.LEN - 1, i * 8)); return H.horizon(r.x, r.y + 1.5, r.z, 20); });
  await buildTerrain(W, tick); mark('terrain'); await tick(.55);
  buildRoad(W); mark('road'); buildFurniture(W); mark('furniture'); await tick(.63);
  buildTunnel(W); buildViaducts(W); mark('rail'); await tick(.72);
  buildPlaces(W); W.flush(); mark('places'); await tick(.8);
  const forest = await buildForest(W, tick); mark('forest'); await tick(1); log.total = Math.round(now() - t0);
  const pv = {}; let preset = 'golden', q = R.q;
  return {
    group, stats: W.stats, log, W,
    update(f) { const c = f.cam; V.tornMesh.visible = f.t > f.ev.boom + .4; for (const m of meshes) { const d = Math.hypot(m.c.x - c.x, m.c.y - c.y, m.c.z - c.z) - m.r; m.o.visible = d < m.view * q.view; } bv.copy(c); for (const m of lod) { if (m.any) { m.o.visible = m.any.some(a => a.o.visible); continue; } const d = m.box ? m.box.distanceToPoint(bv) : bv.distanceTo(m.o.geometry.boundingSphere.center) - m.o.geometry.boundingSphere.radius, v = d < m.far; m.o.visible = v; if (m.alt) m.alt.visible = !v; } forest.update(f); },
    setPreset(id) { preset = id; const n = id === 'night' ? 1 : id === 'storm' ? .42 : .10; uni.uLampC.value.set(1.0, .60, .30).multiplyScalar(n * .95); uni.uWinC.value.set(1.0, .55, .22).multiplyScalar(id === 'night' ? .9 : id === 'storm' ? .8 : .35); uni.uTunC.value.set(1.0, .62, .32).multiplyScalar(id === 'night' ? .42 : 1); uni.uSnow.value.set(id === 'storm' ? 230 : 190, id === 'storm' ? 380 : 330); },
    setQuality(k) { q = k; forest.setQuality(k); },
    terrainHeight: (x, z) => H.terrainHeight(x, z),
  };
}
