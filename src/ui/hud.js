// Race HUD. update(h) runs every frame: it compares with the last shown values and touches only text nodes, transforms and two small canvases.
import { icon, PAL, stations, secColor } from './art.js'; import { fmt, dlt, num } from './screens.js'; import * as T from '../track.js';
const RIV = ['#ff8748', '#4fd2f7', '#ff3b3f', '#ffd23e', '#b18cff'], TAU = Math.PI * 2, TICKS = 57, A0 = 138 / 360 * TAU, SWEEP = 264 / 360 * TAU, RANGE = 270;
export function createHud(ctx, layer) {
  const { t, mk, key, api, lang } = ctx;
  const skel = () => `<div class="hud"><div class="cine up"></div><div class="cine dn"></div><div class="flash"></div>
    <div class="hx h-tl"><div class="h-pos"><b class="pn"> </b><i class="pt"> </i><span class="pch"></span></div><div class="h-gap"><small> </small><b> </b></div><div class="h-line"><i class="rl"></i><i class="fl"></i>${stations().map((x, i) => `<i class="sn" style="left:${x}%"></i>`).join('')}<i class="fin"></i>${RIV.map(() => '<i class="mk"></i>').join('')}</div></div>
    <div class="hx h-tr"><div class="h-time"><small>${t('t')}</small><b> </b></div><div class="h-row"><span class="h-dl"><small>${t('best')}</small><b> </b></span><span class="h-sc">${icon('drift')}<b> </b></span></div></div><div class="h-fps"> </div>
    <div class="h-chain"><div class="cb"><span class="cm"><i>×</i><b> </b></span><span class="cp"> </span></div><div class="cl"><i></i></div><div class="ci"></div></div><div class="h-msg"></div><div class="h-call"></div><div class="h-live"><span></span><b> </b></div>
    <div class="hx h-map"><canvas></canvas><i class="rim"></i></div><div class="hx h-sec"></div>
    <div class="hx h-spd"><i class="bk"></i><canvas></canvas><div class="vd"><b> </b><b> </b><b> </b></div><small class="un"></small><div class="gr"><span></span><b> </b></div><i class="pb"><u></u></i><i class="pt2"><u></u></i><i class="hb">${icon('hand')}</i></div><div class="hx h-rw">${key('rewind')}${icon('rewind')}<b> </b></div>
    <div class="h-cnt"><div class="lamps"><i></i><i></i><i></i></div><b> </b></div><div class="h-wrong"><span>${icon('restart')}<b>${t('wrong')}</b></span><small>${t('wrong_s')}</small></div><div class="h-rew"><i class="fr"></i><span>${icon('rewind')}<b>${t('rewinding')}</b></span></div><div class="h-fin"></div></div>`;
  let root, E = {}, on = false, u = 1, dpr = 1, L = {}, opts = {}, timers = {}, chainMode = '', chainN = -1, chainLast = -1, hidden = false, cnt = null, n0 = true; const $ = s => root.querySelector(s);
  const build = () => {
    layer.innerHTML = skel(); root = layer.firstElementChild; L = {}; chainN = chainLast = -1; cnt = null;
    E = { pn: $('.pn'), pt: $('.pt'), pch: $('.pch'), gl: $('.h-gap small'), gv: $('.h-gap b'), gap: $('.h-gap'), pos: $('.h-pos'), fl: $('.fl'), mk: [...root.querySelectorAll('.mk')], line: $('.h-line'), time: $('.h-time b'), dl: $('.h-dl'), dv: $('.h-dl b'), sc: $('.h-sc b'), fps: $('.h-fps'), chain: $('.h-chain'), cm: $('.cm b'), cp: $('.cp'), cl: $('.cl i'), ci: $('.ci'), msg: $('.h-msg'), call: $('.h-call'), live: $('.h-live'), ln: $('.h-live span'), lv: $('.h-live b'), map: $('.h-map canvas'), sec: $('.h-sec'), g: $('.h-spd canvas'), spd: $('.h-spd'), d: [...root.querySelectorAll('.vd b')], un: $('.un'), gr: $('.gr'), gn: $('.gr b'), pb: $('.pb u'), pt2: $('.pt2 u'), rw: $('.h-rw'), rn: $('.h-rw>b:last-child'), cnt: $('.h-cnt'), cn: $('.h-cnt b'), wrong: $('.h-wrong'), rew: $('.h-rew'), fin: $('.h-fin'), flash: $('.flash') };
    for (const m of E.mk) m.w = 0; E.un.textContent = t(api.settings.units === 'mph' ? 'mph' : 'kmh'); resize();
  };
  const resize = () => { if (!root) return; const hs = api.settings.hudScale || 1; root.style.setProperty('--hs', hs); u = Math.min(innerWidth / 1920, innerHeight / 1080) * hs; dpr = Math.min(2, devicePixelRatio || 1); for (const [c, w, h] of [[E.map, 270, 270], [E.g, 440, 420]]) { c.width = Math.round(w * u * dpr); c.height = Math.round(h * u * dpr); } L.gq = L.mq = undefined; }; addEventListener('resize', resize);
  // change-only setters
  const tx = (k, e, v) => { if (L[k] !== v) { L[k] = v; const n = e.firstChild; if (n && n.nodeType === 3) n.nodeValue = v; else e.textContent = v; } }, cl = (k, e, c, v) => { if (L[k] !== v) { L[k] = v; e.classList.toggle(c, v); } }, sx = (k, e, v) => { const q = Math.round(v * 200) / 200; if (L[k] !== q) { L[k] = q; e.style.transform = `scaleX(${q})`; } };
  const again = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); }, later = (k, ms, f) => { clearTimeout(timers[k]); timers[k] = setTimeout(f, ms); };

  // ---------------------------------------------------------------- rev counter: sleepers along a bent rail
  function gauge(rpm, red, ev) {
    const lit = rpm * (TICKS - 1), q = Math.round(lit * 3) + (ev ? 1000 : 0) + Math.round(red * 100) * 2000; if (q === L.gq) return; L.gq = q;
    const c = E.g.getContext('2d'), k = u * dpr; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, 440, 420); const cx = 226, cy = 212, r1 = 196, hot = !ev && rpm >= red - .02, P = [[], [], [], []];
    for (let i = 0; i < TICKS; i++) { const f = i / (TICKS - 1), isRed = !ev && f >= red - .001, z = lit >= i + .5 || lit >= i ? 1 : 0; P[isRed ? (z ? 3 : 2) : z].push(i); }
    const draw = (a, col, w, len) => { if (!a.length) return; c.beginPath(); for (const i of a) { const t = A0 + SWEEP * i / (TICKS - 1), x = Math.cos(t), y = Math.sin(t), m = (i % 8 === 0 ? len + 9 : len); c.moveTo(cx + x * r1, cy + y * r1); c.lineTo(cx + x * (r1 - m), cy + y * (r1 - m)); } c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    draw(P[0], 'rgba(251,247,239,.26)', 5, 19); draw(P[2], 'rgba(255,59,63,.55)', 7, 22); draw(P[1], ev ? PAL.sky : hot ? PAL.red : PAL.lime, 9, 25); draw(P[3], PAL.red, 10, 29);
    c.beginPath(); c.arc(cx, cy, r1 + 8, A0 - .02, A0 + SWEEP * (ev ? 1 : red)); c.strokeStyle = 'rgba(251,247,239,.85)'; c.lineWidth = 3; c.stroke(); if (!ev) { c.beginPath(); c.arc(cx, cy, r1 + 8, A0 + SWEEP * red, A0 + SWEEP + .02); c.strokeStyle = PAL.red; c.lineWidth = 6; c.stroke(); }
  }
  // ---------------------------------------------------------------- round map, travel direction up; the route is cut into short paths once
  const CH = 160, chunks = [], rail = []; let drawn = null; const cut = () => { if (drawn === T.ROUTE) return; drawn = T.ROUTE; chunks.length = rail.length = 0; L.mq = undefined; for (let a = 0; a < T.LEN - 1; a += CH) { const p = new Path2D(); for (let s = a, n = 0; s <= Math.min(T.LEN - 1, a + CH + 4); s += 4, n++) { const i = Math.min(T.N - 1, Math.round(s)); n ? p.lineTo(T.X[i], T.Z[i]) : p.moveTo(T.X[i], T.Z[i]); } chunks.push(p); }
  if (T.ROUTE === T.RAIL) for (let a = 1300; a < 2800; a += CH) { const p = new Path2D(); for (let s = a, n = 0; s <= a + CH; s += 8, n++) { const q = T.point(Math.min(T.LEN - 1, s), T.RAIL_D + 12); n ? p.lineTo(q.x, q.z) : p.moveTo(q.x, q.z); } rail.push([a, p]); } };
  const at = {}, pq = {};
  function map(h) {
    const s = h.s || 0, me = h.cars?.find(c => c.you), d0 = me ? me.d : 0, q = Math.round(s * 4) * 64 + Math.round(d0 * 4) + (h.cars ? h.cars.reduce((a, c) => a + c.s, 0) * .37 : 0); if (q === L.mq) return; L.mq = q;
    const c = E.map.getContext('2d'), k = u * dpr, R = 135; T.at(s, at); const hh = at.h + at.curv * 20, sn = Math.sin(hh), cs = Math.cos(hh), z = R / RANGE * k, ox = R * k, oy = 176 * k; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 270 * k, 270 * k); T.point(s, d0, pq); const px = pq.x, pz = pq.z;
    // screen x = -(left . delta), y = -(forward . delta)
    const M = () => c.setTransform(-cs * z, -sn * z, sn * z, -cs * z, ox + (cs * px - sn * pz) * z, oy + (sn * px + cs * pz) * z); M(); c.lineCap = 'round'; c.lineJoin = 'round'; const a = Math.max(0, Math.floor((s - 200) / CH)), b = Math.min(chunks.length - 1, Math.floor((s + 470) / CH));
    c.lineCap = 'butt'; for (const [ra, p] of rail) if (ra + CH > s - 200 && ra < s + 470) { c.strokeStyle = 'rgba(251,247,239,.75)'; c.lineWidth = 8; c.stroke(p); c.strokeStyle = PAL.ink; c.lineWidth = 4.8; c.setLineDash([12, 12]); c.stroke(p); c.setLineDash([]); } c.lineCap = 'round';
    c.strokeStyle = PAL.ink; c.lineWidth = 33; for (let i = a; i <= b; i++) c.stroke(chunks[i]); c.strokeStyle = '#fbf7ef'; c.lineWidth = 18; for (let i = a; i <= b; i++) c.stroke(chunks[i]);
    const loc = (S, D) => { T.point(Math.min(T.LEN - 1, Math.max(0, S)), D, pq); const dx = pq.x - px, dz = pq.z - pz; return [ox - (dx * cs - dz * sn) * z, oy - (dx * sn + dz * cs) * z]; }; c.setTransform(1, 0, 0, 1, 0, 0);
    if (T.FINISH - s < 470) { const A = loc(T.FINISH, 14), B = loc(T.FINISH, -14); c.strokeStyle = PAL.ink; c.lineWidth = 9 * k; c.beginPath(); c.moveTo(...A); c.lineTo(...B); c.stroke(); c.strokeStyle = PAL.lime; c.lineWidth = 5 * k; c.stroke(); }
    for (const o of h.cars || []) { if (o.you || Math.abs(o.s - s) > 480) continue; const p = loc(o.s, o.d); c.beginPath(); c.arc(p[0], p[1], 8.500 * k, 0, TAU); c.fillStyle = o.css || RIV[1]; c.fill(); c.lineWidth = 3 * k; c.strokeStyle = PAL.ink; c.stroke(); }
    c.setTransform(k, 0, 0, k, ox, oy); c.beginPath(); c.moveTo(0, -17); c.lineTo(13, 14); c.lineTo(0, 7); c.lineTo(-13, 14); c.closePath(); c.lineWidth = 6; c.strokeStyle = PAL.ink; c.stroke(); c.fillStyle = PAL.lime; c.fill();
  }
  const cssOf = (c, i) => typeof c === 'string' ? c : typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : RIV[i % 5];
  const chip = q => `<span class="cc">${icon(q.id)}<em>${t('k_' + q.id)}</em></span>`;

  function update(h) {
    if (!on || !root) return; const kmh = api.settings.units === 'mph' ? 2.23694 : 3.6;
    // place, gap, route line
    const race = h.pos != null && (h.total || 1) > 1; cl('race', E.pos, 'no', !race); n0 = race; if (race) { if (L.pn !== undefined && L.pn !== h.pos) { again(E.pos, h.pos < L.pn ? 'gain' : 'loss'); } tx('pn', E.pn, h.pos); tx('pt', E.pt, '/' + h.total); }
    if (race) { const lead = h.pos === 1 || h.gap == null; tx('gl', E.gl, lead ? (h.pos === 1 ? t('leader') : '') : t('ahead')); tx('gv', E.gv, lead ? '' : '+' + Math.max(0, h.gap).toFixed(2)); cl('lead', E.gap, 'solo', lead); } else { tx('gl', E.gl, t('best')); tx('gv', E.gv, fmt(opts.best)); cl('ta', E.gap, 'ta', true); }
    sx('fl', E.fl, Math.min(1, Math.max(0, h.progress || 0))); const cars = h.cars || []; if (!E.lw || L.lwu !== u) { L.lwu = u; E.lw = E.line.clientWidth; }
    for (let i = 0; i < E.mk.length; i++) { const m = E.mk[i], c = cars[i], v = c ? Math.round(Math.min(1, Math.max(0, c.s / T.FINISH)) * E.lw * 2) / 2 : -1; if (c && (c.css === undefined || m.src !== c.color)) { m.src = c.color; m.css = cssOf(c.color, i); m.style.setProperty('--c', c.you ? PAL.lime : m.css); m.classList.toggle('me', !!c.you); } if (c) c.css = m.css; if (m.x !== v) { if ((m.x ?? -1) < 0 || v < 0) m.style.visibility = v < 0 ? 'hidden' : 'visible'; m.x = v; m.style.transform = `translateX(${v}px)`; } }
    // clock
    tx('time', E.time, fmt(Math.max(0, h.time || 0))); const hasD = h.delta != null; cl('dl', E.dl, 'off', !hasD); if (hasD) { tx('dv', E.dv, dlt(h.delta)); cl('dn', E.dl, 'neg', h.delta < 0); } if (L.score !== h.score) { L.score = h.score; E.sc.textContent = num(h.score || 0); }
    const f = h.fps == null ? '' : Math.round(h.fps) + ' FPS' + (h.res ? ' · ' + h.res : ''); tx('fps', E.fps, f);
    // speed, gear, revs
    const v = Math.round(Math.abs(h.speed || 0) * kmh); if (v !== L.v) { L.v = v; const q = String(v).padStart(3, '0'); for (let i = 0; i < 3; i++) { tx('d' + i, E.d[i], q[i]); cl('z' + i, E.d[i], 'z', i < 2 && v < (i ? 10 : 100)); } }
    tx('gear', E.gn, h.electric && h.gear === 1 ? 'D' : h.gear ?? 'N'); const ev = !!h.electric; cl('ev', E.gr, 'ev', ev); cl('hot', E.gr, 'hot', !ev && h.rpm >= (h.red ?? .9) - .02); gauge(Math.min(1, Math.max(0, h.rpm || 0)), h.red ?? .9, ev);
    sx('br', E.pb, h.brake || 0); sx('th', E.pt2, h.throttle || 0); cl('hb', E.spd, 'hand', !!h.handbrake); map(h);
    if (h.rewinds != null) { tx('rw', E.rn, h.rewinds === Infinity ? '∞' : '×' + h.rewinds); cl('rw0', E.rw, 'zero', h.rewinds <= 0); }
    // skill chain
    const ch = h.chain; if (ch) { if (chainMode !== 'on') { chainMode = 'on'; E.chain.className = 'h-chain on'; E.msg.classList.remove('show'); chainN = chainLast = -1; }
      tx('mu', E.cm, ch.mult % 1 ? ch.mult.toFixed(1).replace('.', lang() === 'uk' ? ',' : '.') : ch.mult); if (L.mult !== ch.mult) { if (L.mult < ch.mult) again(E.cm.parentNode, 'pop'); L.mult = ch.mult; } const pts = ch.points + 5 * Math.round((h.liveDrift || 0) / 5); if (L.cpts !== pts) { L.cpts = pts; E.cp.textContent = num(pts); } sx('left', E.cl, ch.left ?? 1); cl('low', E.chain, 'low', (ch.left ?? 1) < .3);
      const it = ch.items || [], last = it.length ? it[it.length - 1].id : ''; if (it.length !== chainN || last !== chainLast) { const add = it.length === chainN + 1 && chainN >= 0; chainN = it.length; chainLast = last; E.ci.innerHTML = it.slice(-5).map(chip).join(''); if (add || it.length === 1) E.ci.lastChild?.classList.add('new'); } }
    else if (chainMode === 'on') { chainMode = ''; E.chain.classList.remove('on'); L.low = undefined; }
    const dr = Math.abs(h.driftAngle || 0), air = h.air || 0, lv = air > .35 ? 1 : dr > 9 ? 2 : 0; if (L.lk !== lv) { L.lk = lv; E.live.classList.toggle('on', !!lv); if (lv) E.ln.innerHTML = icon(lv === 1 ? 'air' : 'drift') + t(lv === 1 ? 'in_air' : 'angle'); } if (lv) tx('lv', E.lv, lv === 1 ? air.toFixed(1) + ' ' + t('sec') : Math.round(dr) + '°');
    // states
    cl('cine', root, 'cine-on', !!h.slowmo); cl('wr', E.wrong, 'on', !!h.wrongWay && !h.rewinding); cl('re', E.rew, 'on', !!h.rewinding);
    const n = h.countdown ?? null; if (n !== cnt) { cnt = n; E.cnt.className = 'h-cnt' + (n === null ? '' : ` on n${n}`); if (n !== null) { E.cn.textContent = n > 0 ? n : t('go'); again(E.cn, 'slam'); } if (n === 0) later('cnt', 1100, () => { if (cnt === 0) E.cnt.className = 'h-cnt'; }); }
  }
  const TIER = ['t0', 't1', 't2', 't3'];
  function event(type, d) {
    if (!root) return;
    switch (type) {
      case 'skill': { const tier = d.tier || 0; E.call.innerHTML = `<div class="kl ${TIER[tier]}">${icon(d.id)}<b>${t('k_' + d.id)}</b><em>+${num(d.points || 0)}</em></div>`; later('call', 1000 + tier * 350, () => E.call.firstChild?.classList.add('bye')); break; }
      case 'banked': case 'lost': { const ok = type === 'banked'; chainMode = ''; E.chain.classList.remove('on'); L.low = undefined; E.msg.className = 'h-msg ' + (ok ? 'ok' : 'bad'); E.msg.innerHTML = `<b>${t(type)}</b>${ok ? `<em>+${num(d.points || 0)}</em>` : ''}`; again(E.msg, 'show'); later('msg', ok ? 1600 : 1300, () => E.msg.classList.remove('show')); if (ok) again(E.sc.parentNode, 'pop'); break; }
      case 'section': { const q = T.SECTIONS[d.index]; if (!q) break; E.sec.innerHTML = `<div class="sg"><i style="background:${secColor(d.index)}"><small>${t('sector')}</small>${d.index + 1}</i><b>${q[lang()]}</b></div>${d.split ? `<div class="sd"><small>${t('split')}</small><span>${fmt(d.split)}</span>${d.delta != null ? `<em class="${d.delta <= 0 ? 'up' : 'dn'}">${dlt(d.delta)}</em>` : ''}</div>` : ''}`; E.sec.classList.remove('bye'); again(E.sec, 'show'); later('sec', 3400, () => E.sec.classList.add('bye')); break; }
      case 'position': { const g = d.gained; E.pch.className = 'pch ' + (g > 0 ? 'up' : 'dn'); E.pch.innerHTML = icon(g > 0 ? 'up' : 'down') + Math.abs(g || 1); again(E.pch, 'show'); break; }
      case 'finish': E.fin.innerHTML = `<div class="fb"><i></i><i></i><i></i></div><div class="ft"><b>${t('finish')}</b><p>${d.pos && n0 ? `<span>${t('place' + d.pos)}</span>` : ''}<em>${fmt(d.time)}</em></p></div>`; E.fin.classList.add('on'); root.classList.add('over'); break;
      case 'boom': again(root, 'boom'); break; case 'rewind': E.fin.classList.remove('on'); root.classList.remove('over'); E.call.replaceChildren(); E.sec.classList.add('bye'); break;
    }
  }
  return { update, event, show(v, data) { if (v) { opts = data || {}; build(); cut(); on = true; chainMode = ''; layer.classList.add('on'); layer.classList.toggle('hidden', hidden); } else if (on) { on = false; layer.classList.remove('on'); for (const k in timers) clearTimeout(timers[k]); } }, relang() { if (on) build(); }, toggle(v) { hidden = v === undefined ? !hidden : !v; layer.classList.toggle('hidden', hidden); return !hidden; } };
}
