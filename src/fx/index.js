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
  const mats = materials(ctx, tex), glows = createGlows(R); const decks = await createDecks(ctx, mats, glows); lap('decks'); await step(.4);
  const props = createProps(ctx, mats, glows); lap('props'); await step(.55); const boom = await createBoom(ctx, mats, glows, tex); lap('boom'); await step(.7); const express = await createExpress(ctx, mats, glows, tex); lap('express'); await step(.85); const tyres = createTyres(ctx, tex), flames = createFlames(ctx, tex, glows, tyres), weather = createWeather(ctx, tex); lap('particles'); await step(1);
  const parts = [decks, props, boom, express, flames, tyres, weather]; log.total = Math.round(performance.now() - t0);
  return { log, parts, tex, decks, props, boom, express, tyres, flames, weather, expressS, lightningAt,
    update(f) { for (const p of parts) p.update?.(f); }, setPreset(id) { mats.U.uGlow.value = id === 'night' ? 1 : id === 'storm' ? .75 : .5; for (const p of parts) p.setPreset?.(id); }, setQuality(q) { for (const p of parts) p.setQuality?.(q); }, reset() { for (const p of parts) p.reset?.(); } };
}
