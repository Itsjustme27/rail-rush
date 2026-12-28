// Trains and effects: everything that rolls, burns, breaks, sprays or falls from the sky. See DESIGN.md for the contract.
import { noise2D, billow3D, puffAtlas, markTexture } from './noise.js';
import { materials } from './mat.js';
import { createGlows } from './glow.js';
import { createDecks } from './decks.js';
import { createProps } from './props.js';
import { createBoom } from './boom.js';
import { createExpress, expressS } from './express.js';
import { createTyres } from './tyres.js';
import { createFlames } from './flames.js';
import { createWeather, lightningAt } from './weather.js';
export { expressS, lightningAt };
export async function createFx(ctx, progress) {
  const { R, THREE } = ctx, step = async p => { await progress?.(p); }, t0 = performance.now(), log = {}; let tl = t0; const lap = n => { const t = performance.now(); log[n] = Math.round(t - tl); tl = t; };
  const tex = { noise: noise2D(), marks: markTexture() }; lap('noise'); const vol = billow3D(); lap('vol'); tex.puff = puffAtlas(R.gl, vol); vol.dispose(); lap('atlas'); await step(.15);
  const before = new Set(R.scene.children), mats = materials(ctx, tex), glows = createGlows(R); const decks = await createDecks(ctx, mats, glows); lap('decks'); await step(.4);
  const props = createProps(ctx, mats, glows); lap('props'); await step(.55); const boom = await createBoom(ctx, mats, glows, tex); lap('boom'); await step(.7); const express = await createExpress(ctx, mats, glows, tex); lap('express'); await step(.85);
  const rail = [decks, props, boom, express], railObj = R.scene.children.filter(o => !before.has(o));      // these belong to the first map: put aside while another one is driven
  const halo = createGlows(R, 64), tyres = createTyres(ctx, tex), flames = createFlames(ctx, tex, halo, tyres), weather = createWeather(ctx, tex); lap('particles'); await step(1);
  const all = [flames, tyres, weather]; let parts = [...rail, ...all], mine = null, q = R.q, pre = 'golden', keep = null; log.total = Math.round(performance.now() - t0);
  const F = { log, tex, decks, props, boom, express, tyres, flames, weather, expressS, lightningAt, get parts() { return parts; },
    /** after T.use(route): the breakable things of that route; the trains only roll on the first map */
    useMap(id) {
      const on = id === 'rail'; if (keep && on) { keep.forEach(([o, v]) => { o.visible = v; }); keep = null; } else if (!on && !keep) { keep = railObj.map(o => [o, o.visible]); railObj.forEach(o => { o.visible = false; }); }
      if (mine) { mine.dispose(); mine.halo.dispose(); mine = null; } if (!on) { const h = createGlows(R, 32); mine = createProps(ctx, mats, h); mine.halo = h; mine.setQuality(q); } F.props = mine || props; parts = on ? [...rail, ...all] : [mine, ...all]; weather.useMap(id); tyres.reset();
    },
    update(f) { for (const p of parts) p.update?.(f); }, setPreset(id) { pre = id; mats.U.uGlow.value = /night|^neon/.test(id) ? 1 : id === 'storm' ? .75 : .5; for (const p of parts) p.setPreset?.(id); }, setQuality(k) { q = k; for (const p of [...rail, ...all, ...(mine ? [mine] : [])]) p.setQuality?.(q); }, reset() { for (const p of parts) p.reset?.(); } };
  return F;
}
