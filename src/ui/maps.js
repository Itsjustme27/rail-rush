// Map selection: a large picture of the map in focus, its description, and one card per map. Pictures are assets map_ID.webp; moods.webp holds one square per weather of the newer maps.
import { icon, outline } from './art.js'; import { MAPS, mapById } from '../maps/info.js'; import { ROUTES } from '../maps/routes.js'; import { asset, has } from '../core/assets.js';
const url = {}, wait = {}; const MOODN = ['neon', 'neonnight', 'sunrise', 'snowfall', 'sunset', 'sandstorm'];
const get = n => url[n] ? Promise.resolve(url[n]) : wait[n] ||= (has(n) ? asset(n) : Promise.reject(Error(n))).then(b => url[n] = URL.createObjectURL(new Blob([b], { type: 'image/webp' }))).finally(() => { delete wait[n]; });
/** fills every [data-pic] below node when its picture has arrived; until then the colour of the map shows */
export function pictures(node) { node?.querySelectorAll('[data-pic]').forEach(e => { const n = e.dataset.pic, set = u => { e.style.backgroundImage = `url("${u}")`; e.classList.add('ok'); }; if (url[n]) set(url[n]); else get(n).then(set, () => { }); }); }
export const pic = (id, cls = '') => `<i class="mpic ${cls}" data-pic="map_${id}.webp" style="--mc:${mapById(id).col}"></i>`;
export const moodPic = m => `<i class="mpic mood-p" data-pic="moods.webp" style="background-position:${MOODN.indexOf(m) * 20}% 88%"></i>`;
/** length, height range and number of real bends of a route */
const facts = {}; export function factsOf(id) { return facts[id] ||= (() => { const r = ROUTES[id]; let a = 1e9, b = -1e9, n = 0, on = 0; for (let s = r.start; s < r.finish; s += 4) { const y = r.Y[s | 0], c = r.C[s | 0], k = Math.abs(c) > 1 / 650 ? Math.sign(c) : 0; a = Math.min(a, y); b = Math.max(b, y); if (k && k !== on) n++; on = k; } return { km: (r.finish - r.start) / 1000, up: Math.round(b - a), bends: n }; })(); }
export function createMaps(ctx, h) {
  const { api, t, lang, sfx, go } = ctx, { pick, fmt, dec, i } = h, L = o => o[lang()] || o.en, rec = (m, c) => api.rec?.(m, c) || {};
  const mpip = n => `<span class="mpip">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')}</span>`;
  let flip = 0; const S = {
    keep: false, first: () => 'map:' + pick.map,
    html(d) { if (d.mode) pick.mode = d.mode; return `<div class="mp-bg"><div></div><div></div></div><div class="shade l"></div><div class="shade b"></div><header class="mp-h a"><b>${t('maps')}</b><span>${t(pick.mode === 'time' ? 'time_l' : 'race')}</span></header><div class="mp-i"></div><div class="mp-r"></div>
      <nav class="mp-c">${MAPS.map((m, n) => `<button class="mcard a" data-a="map:${m.id}" data-wrap="m" data-quiet style="--i:${3 + n};--mc:${m.col}"><span class="in">${pic(m.id)}<span class="tx"><b>${L(m.name)}</b>${mpip(m.diff)}</span><i class="tick">${icon('check')}</i></span></button>`).join('')}</nav>`; },
    mount(n) { pictures(n); this.fill(n); },
    fill(n) {
      const m = mapById(pick.map), f = factsOf(m.id), r = rec(m.id, pick.car), best = pick.mode === 'time' ? r.time : r.race, q = s => n.querySelector(s), was = ctx.cur?.f?.dataset.a; n.style.setProperty('--mc', m.col); n.querySelectorAll('.mcard').forEach(e => e.classList.toggle('sel', e.dataset.a === 'map:' + m.id));
      const bg = q('.mp-bg').children, a = bg[flip ^= 1], b = bg[flip ^ 1]; a.innerHTML = pic(m.id); a.className = 'on'; b.className = ''; pictures(a);
      q('.mp-i').innerHTML = `<p class="mp-pl a">${icon('flag')}${L(m.place)}</p><h1 class="a" ${i(1)}>${L(m.name)}</h1><p class="mp-tx a" ${i(2)}>${L(m.text)}</p>
        <dl class="a" ${i(3)}><div><dt>${t('mdiff')}</dt><dd>${mpip(m.diff)}<em>${t('md' + m.diff)}</em></dd></div><div><dt>${t('traits')}</dt><dd>${L(m.traits).map(x => `<span class="chip"><b>${x}</b></span>`).join('')}</dd></div><div><dt>${t('cond')}</dt><dd>${m.moods.map(x => icon(h.MI[x])).join('')}<em>${L(m.cond)}</em></dd></div></dl>
        <div class="mp-b a" ${i(4)}><button class="btn" data-a="pick">${icon('lines')}<b>${t('select')}</b></button><button class="btn lime" data-a="play">${icon('play')}<b>${t('play')}</b></button></div>`;
      q('.mp-r').innerHTML = `<div class="mp-o a" ${i(2)}>${outline(ROUTES[m.id], 470, 330, m.col)}</div><div class="mp-f a" ${i(3)}><div><b>${dec(f.km.toFixed(1))}<small>${t('km')}</small></b><span>${t('length')}</span></div><div><b>${f.up}<small>${t('m')}</small></b><span>${t('climb')}</span></div><div><b>${f.bends}</b><span>${t('bends')}</span></div><div><b>${best ? fmt(best) : '–'}</b><span>${t('best')}</span></div></div>`;
      if (was === 'pick' || was === 'play') { ctx.cur.f = null; ctx.focus(`[data-a="${was}"]`); }
    },
    choose(id) { if (id === pick.map) return; pick.map = id; api.pickMap?.(id); if (ctx.cur?.node) this.fill(ctx.cur.node); },
    onFocus(e, a, p, quiet) { if (a === 'map' && !quiet && !ctx.hover) this.choose(p); },      // the mouse only passes over the cards on its way to the buttons: it has to click
    act(a, p) { if (a === 'map') { if (p !== pick.map) { this.choose(p); sfx('move'); return; } sfx('select'); a = 'pick'; } if (a === 'pick') { api.pickMap?.(pick.map); go('setup', { mode: pick.mode }); } else if (a === 'play') { api.pickMap?.(pick.map); ctx.wipe(() => api.startEvent?.(h.event())); } },
    tab(d) { const k = (MAPS.findIndex(m => m.id === pick.map) + d + MAPS.length) % MAPS.length; sfx('move'); this.choose(MAPS[k].id); const f = ctx.cur.f?.dataset.a; if (f?.startsWith('map:')) ctx.focus(`[data-a="map:${MAPS[k].id}"]`); }, start() { sfx('go'); this.act('play'); },
    hints: () => [['prev+next', 'change'], ['ok', 'select'], ['start', 'play'], ['back', 'back']] };
  return S;
}
