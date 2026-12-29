// RAIL RUSH interface: screens over the live 3D picture. No key listeners here: the game maps keyboard and gamepad to nav().
import css from './ui.css'; import { makeT } from './i18n.js'; import { installFont } from './font.js'; import { topo, icon } from './art.js'; import { createScreens } from './screens.js'; import { createHud } from './hud.js';
export { levelOf } from './screens.js';
const KB = { ok: 'Enter', back: 'Esc', prev: 'Q', next: 'E', alt: 'X', start: 'Space', rewind: 'R', photo: 'P', gdown: 'Q', gup: 'E' }, PAD = { ok: 'A', back: 'B', prev: 'LB', next: 'RB', alt: 'X', start: '@lines', rewind: 'Y', photo: '@panes', gdown: 'X', gup: 'B' };
const ALIAS = { menu: 'main', home: 'main', event: 'setup', hud: 'race' }, CHILD = { garage: 1, setup: 1, maps: 1, settings: 1, controls: 1, credits: 1 };
export function createUI(root, api) {
  const lang = () => api.lang === 'uk' ? 'uk' : 'en', t = makeT(lang), mk = h => { const x = document.createElement('template'); x.innerHTML = h.trim(); return x.content.firstElementChild; }, sfx = n => { try { api.sfx?.(n); } catch { } };
  const st = document.createElement('style'); st.textContent = css.replace(/(-?\d*\.?\d+)u\b/g, 'calc(var(--u)*$1)'); document.head.append(st); installFont();
  document.documentElement.lang = lang();
  const el = mk(`<div class="rr" data-dev="kb" data-lang="${lang()}"><div class="hudl"></div><div class="scrs"></div><div class="hints"></div><div class="toasts" aria-live="polite"></div><div class="busy car" role="status"></div><div class="busy snd" role="status"></div><div class="wipe"><i></i><i></i><i></i></div></div>`); root.append(el); el.style.setProperty('--topo', topo());
  const [hudl, scrs, hintsEl, toasts, busyCar, busySnd, wipeEl] = el.children; let cur = null, stack = [], dev = 'kb', gone = null; const mem = {};
  const key = a => { const v = (dev === 'pad' ? PAD : KB)[a] || a, ic = v[0] === '@' ? v.slice(1) : a === 'nav' ? (dev === 'pad' ? 'dpad' : 'arrows') : null; return `<b class="k ${dev}${v.length > 2 ? ' w' : ''}" data-k="${a}">${ic ? ctx.icon(ic) : v}</b>`; };
  const ctx = { api, t, lang, el, mk, sfx, key, go: (n, d, o) => go(n, d, o), back: () => back(), focus: s => { const e = cur?.node?.querySelector(s); if (e) setF(e, true); }, get cur() { return cur; }, get stack() { return stack; }, hints: () => drawHints(), toast, wipe, confirm, refresh: () => { document.documentElement.lang = el.dataset.lang = lang(); render(true); }, icon };
  const screens = createScreens(ctx), hud = createHud(ctx, hudl);

  // ---------------------------------------------------------------- screens
  function render(keep) {
    const old = cur.node, id = keep && cur.f?.dataset.a; cur.node = null; cur.f = null; const d = cur.def, html = d.html?.(cur.data); if (html) { cur.node = mk(`<section class="scr s-${cur.name}${keep ? ' still' : ''}">${html}</section>`); scrs.append(cur.node); }
    if (old) old.remove(); d.mount?.(cur.node, cur.data); if (cur.node) { const want = id || mem[cur.name] || d.first?.(cur.data); let f = want && cur.node.querySelector(`[data-a="${want}"]`); if (!f || f.dataset.off !== undefined) f = list()[0]; if (f) setF(f, true); } drawHints();
  }
  function go(name, data = {}, o = {}) {
    name = ALIAS[name] || name; if (cur) { if (cur.f && cur.def.keep !== false) mem[cur.name] = cur.f.dataset.a; cur.def.leave?.(cur.node, name); gone?.remove(); if (cur.node) { gone = cur.node; const g = gone; g.classList.add('out'); g.inert = true; setTimeout(() => g.remove(), 170); } }
    modal?.remove(); modal = null; const prev = cur?.name || null; if (o.root) stack = CHILD[name] ? [{ name: 'main', data: {} }, ...(name === 'setup' ? [{ name: 'maps', data: {} }] : [])] : []; if (!o.back) { stack.push({ name, data }); delete mem[name]; } const def = name && screens[name];
    if (!def) { cur = null; stack = []; hud.show(false); hintsEl.replaceChildren(); el.dataset.scr = ''; api.onScreen?.(null, prev); return; }
    cur = { name, def, data: data || {}, node: null, f: null }; el.dataset.scr = name; el.classList.toggle('playing', name === 'race'); hud.show(name === 'race', data); render(); api.onScreen?.(name, prev);
  }
  function back() {
    if (!cur) return false; if (modal) { closeModal(); sfx('back'); return true; } const r = cur.def.back?.(); if (r !== undefined) { if (r) sfx('back'); return r; }
    if (stack.length < 2) return false; sfx('back'); stack.pop(); const s = stack.at(-1); go(s.name, s.data, { back: true }); return true;
  }
  // ---------------------------------------------------------------- focus
  let modal = null; const scope = () => modal || cur?.node, vis = e => e.dataset.off === undefined && e.offsetWidth > 0, list = () => scope() ? [...scope().querySelectorAll('[data-a]')].filter(vis) : [];
  function setF(e, quiet) { if (!cur || e === cur.f) return; cur.f?.classList.remove('f'); cur.f = e; e.classList.add('f'); if (!quiet) sfx('move'); if (e.closest('.scroll')) e.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); if (!modal) cur.def.onFocus?.(e, ...e.dataset.a.split(':'), quiet); }
  function move(dir) {
    const f = cur.f?.isConnected ? cur.f : null, L = list(); if (!L.length) return false; if (!f || !scope().contains(f)) { setF(L[0]); return true; }
    const R = f.getBoundingClientRect(), H = dir === 'left' || dir === 'right', s = dir === 'left' || dir === 'up' ? -1 : 1, cx = (R.left + R.right) / 2, cy = (R.top + R.bottom) / 2; let best = null, m = 1e9;
    for (const e of L) { if (e === f) continue; const q = e.getBoundingClientRect(), x = (q.left + q.right) / 2, y = (q.top + q.bottom) / 2, a = H ? (x - cx) * s : (y - cy) * s, lim = Math.min(H ? q.width : q.height, H ? R.width : R.height) * .4; if (a < Math.max(4, lim)) continue; const gap = H ? Math.max(0, q.top - R.bottom, R.top - q.bottom) : Math.max(0, q.left - R.right, R.left - q.right), side = Math.abs(H ? y - cy : x - cx), edge = Math.max(0, H ? (s > 0 ? q.left - R.right : R.left - q.right) : (s > 0 ? q.top - R.bottom : R.top - q.bottom)); const c = edge + gap * 3 + side * .35 + (H && gap > 0 ? 1e4 : 0); if (c < m) { m = c; best = e; } }
    if (!best && f.dataset.wrap !== undefined && H) { const g = L.filter(e => e.dataset.wrap === f.dataset.wrap); best = s > 0 ? g[0] : g.at(-1); if (best === f) best = null; } if (best) setF(best); return true;
  }
  function press(e) { if (!e || e.dataset.off !== undefined) return; const [a, p] = e.dataset.a.split(':'); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); if (modal) { const fn = modal.fn; closeModal(); sfx(a === 'yes' ? 'select' : 'back'); if (a === 'yes') fn(); return; } if (e.dataset.adj !== undefined) { cur.def.adj(p, 1, e, true); return; } if (e.dataset.quiet === undefined) sfx(a === 'back' ? 'back' : a === 'go' ? 'go' : 'select'); cur.def.act?.(a, p, e); }
  function nav(a) {
    if (!cur) return false; if (wiping && cur.name !== 'race') return true; const d = cur.def; if (!modal && d.nav) { const r = d.nav(a); if (r !== undefined) return r; } if (!cur.node) return false;
    switch (a) {
      case 'up': case 'down': return move(a);
      case 'left': case 'right': if (cur.f?.dataset.adj !== undefined && !modal) { d.adj(cur.f.dataset.a.split(':')[1], a === 'left' ? -1 : 1, cur.f); return true; } return move(a);
      case 'ok': press(cur.f); return true; case 'back': return back();
      case 'prev': case 'next': if (d.tab && !modal) { d.tab(a === 'prev' ? -1 : 1); return true; } return true;
      case 'alt': if (d.alt && !modal) d.alt(); return true; case 'start': if (modal) return true; if (d.start) d.start(); else press(cur.f); return true;
    } return false;
  }
  function confirm(text, fn) { modal = mk(`<div class="modal"><div class="mbox"><p>${t(text)}</p><div class="mbtn"><button class="btn" data-a="no">${t('no')}</button><button class="btn red" data-a="yes">${t('yes')}</button></div></div></div>`); modal.fn = fn; cur.node.append(modal); modal.back = cur.f; setF(modal.querySelector('[data-a=no]'), true); drawHints(); }
  function closeModal() { const b = modal.back; modal.remove(); modal = null; if (b?.isConnected) setF(b, true); drawHints(); }

  // ---------------------------------------------------------------- mouse and touch
  let drag = null, lx = 0, ly = 0; const hit = e => e.target.closest?.('[data-a]'), inScope = b => b && scope()?.contains(b) && vis(b);
  el.addEventListener('pointermove', e => {
    if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.n += Math.abs(dx) + Math.abs(dy); if (drag.sl) slide(e); else drag.fn?.(dx, dy); return; }
    if (Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly) < 2) return; lx = e.clientX; ly = e.clientY; const b = hit(e); if (inScope(b) && b !== cur.f) { ctx.hover = true; try { setF(b); } finally { ctx.hover = false; } }
  });
  const slide = e => { const r = drag.sl.getBoundingClientRect(); cur.def.slide?.(drag.sl.dataset.sl, Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), drag.sl); };
  el.addEventListener('pointerdown', e => {
    if (!cur || e.button) return; const sl = e.target.closest('[data-sl]'), b = hit(e), n = e.target.closest('[data-nav]'), z = !b && !n && cur.def.drag; if (sl && inScope(b)) { setF(b, true); drag = { x: e.clientX, y: e.clientY, sl, n: 0 }; slide(e); } else if (z) drag = { x: e.clientX, y: e.clientY, fn: z, n: 0 }; if (drag) try { el.setPointerCapture(e.pointerId); } catch { }
  });
  const up = () => { if (drag?.sl) sfx('tick'); drag = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('click', e => {
    if (!cur || wiping) return; const n = e.target.closest('[data-nav]'); if (n) { nav(n.dataset.nav); return; } if (e.target.closest('[data-sl]')) return; const b = hit(e); if (!inScope(b)) { if (cur.def.anyClick) cur.def.act('any'); return; }
    setF(b, true); const s = e.target.closest('[data-step]'); if (s && b.dataset.adj !== undefined) { cur.def.adj(b.dataset.a.split(':')[1], +s.dataset.step, b); return; } if (b.dataset.adj !== undefined && !s) { if (b.querySelector('[data-sl]')) return; } press(b);
  });
  el.addEventListener('wheel', e => { cur?.def.wheel?.(Math.sign(e.deltaY)); }, { passive: true }); el.addEventListener('contextmenu', e => e.preventDefault());

  // ---------------------------------------------------------------- prompts, messages, transitions
  function drawHints() { const h = modal ? [['ok', 'ok'], ['back', 'back']] : cur?.def.hints?.() || []; hintsEl.innerHTML = h.map(([a, s]) => `<span class="hint"${a === 'nav' ? '' : ` data-nav="${a.split('+')[0]}"`}>${a.split('+').map(key).join('')}<em>${t(s)}</em></span>`).join(''); hintsEl.classList.toggle('none', !h.length); }
  function toast(text, ico = 'check') { const e = mk(`<div class="toast">${ctx.icon(ico)}<span></span></div>`); e.lastChild.textContent = text; toasts.replaceChildren(e); setTimeout(() => e.classList.add('bye'), 2300); setTimeout(() => e.remove(), 2700); }
  /** small label for a download that goes on behind the picture: 'car' in the menu and garage, 'snd' in the race. No text: hidden. p: 0..1 */
  function busy(k, text, p) { const e = k === 'car' ? busyCar : busySnd; e.textContent = text ? t(text) + (p === undefined ? '' : ` ${Math.floor(p * 100)}%`) : ''; }
  /** covers the whole screen with slanted bands, calls fn while everything is hidden, then opens again */
  let wiping = false, wipeN = 0; function wipe(fn, hold = 60) {
    if (wiping) return Promise.resolve(fn?.()); wiping = true; const me = ++wipeN;   // inside another wipe the picture is covered already
    const b = [...wipeEl.children], ms = 420, off = [0, 70, 140], ez = 'cubic-bezier(.65,0,.2,1)'; wipeEl.style.visibility = 'visible'; const a = b.map((x, i) => x.animate([{ transform: 'translateX(-130%) skewX(-10deg)' }, { transform: 'translateX(0) skewX(-10deg)' }], { duration: ms, delay: off[i], easing: ez, fill: 'both' }));
    return new Promise(done => setTimeout(async () => { try { await fn?.(); } catch (e) { console.error(e); } finally { wiping = false; setTimeout(() => { a.forEach(x => x.cancel()); const o = b.map((x, i) => x.animate([{ transform: 'translateX(0) skewX(-10deg)' }, { transform: 'translateX(130%) skewX(-10deg)' }], { duration: ms, delay: off[2 - i], easing: ez, fill: 'both' })); setTimeout(() => { if (me === wipeN) wipeEl.style.visibility = ''; o.forEach(x => x.cancel()); done(); }, ms + 150); }, hold); } }, ms + 150));
  }
  const setDevice = d => { if (d === dev) return; dev = d === 'pad' ? 'pad' : 'kb'; el.dataset.dev = dev; for (const k of el.querySelectorAll('.k[data-k]')) k.outerHTML = key(k.dataset.k); cur?.def.device?.(dev); drawHints(); };
  return {
    show(name, data) { go(name && name !== 'none' ? name : null, data, { root: true }); }, nav, setDevice, wipe, busy,
    hud(h) { hud.update(h); }, event(type, data) { if (type === 'toast') toast(t(data?.text ?? data ?? ''), data?.icon); else hud.event(type, data || {}); },
    setProgress(p, id) { screens.loading.progress(p, id); }, toggleHud: v => hud.toggle(v), get device() { return dev; },
    relang() { document.documentElement.lang = el.dataset.lang = lang(); if (cur) render(true); hud.relang(); }, get screen() { return cur?.name || null; }, el,
    /** part of the picture (0..1, y down) that this screen leaves free, for centring the car */
    free() { return cur?.def.free || { x0: 0, y0: 0, x1: 1, y1: 1 }; } };
}
