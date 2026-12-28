// Builds the scenery of one of the newer maps and gives it the same face as world/index.js: update, setPreset, setQuality, plus dispose.
import * as T from '../track.js';
import { createKit } from './kit.js'; import { createTraffic } from './traffic.js'; import { buildAlpine } from './alpine.js'; import { buildDesert } from './desert.js'; import { buildTokyo } from './tokyo.js';
const BUILD = { alpine: buildAlpine, desert: buildDesert, tokyo: buildTokyo };
export async function createMapWorld(ctx, tex, id, progress = () => 0) {
  const t0 = performance.now(), W = createKit(ctx, tex, id), tick = async p => { await progress(p); }; let L = null; try { L = await BUILD[id](W, tick); } catch (e) { W.dispose(); throw e; } W.flush(); const traffic = createTraffic(W, { old: id === 'desert' }); await progress(1); let q = ctx.R.q;
  return { id, group: W.group, W, stats: W.stats, ms: Math.round(performance.now() - t0), route: T.ROUTE, update(f) { W.cull(f.cam, q.view); traffic.update(f); L.update(f); }, setPreset(p) { L.setPreset(p); }, setQuality(k) { q = k; L.setQuality?.(k); }, dispose() { L.dispose?.(); W.dispose(); } };
}
