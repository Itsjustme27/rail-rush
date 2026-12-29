// Adaptive music: three synchronous stems in the race, one piece in the menu. Changes happen on the beat.
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, num = (x, d = 0) => Number.isFinite(x) ? x : d;
/** k: { ctx(), meta(), N(), B, G, set, source, done(), hits() } */
export function createMusic(k) {
  const { N, B, G, set, source, hits } = k, SR = 48000;
  const m = { st: null, t0: 0, menu: null, thin: 0, back: 0, q: 0, qNext: -1, sect: 0 };
  const beatLen = () => 4 * k.meta().q16 / SR, barLen = () => 4 * beatLen();
  function startRace(delay = 0, bar = 0) {
    if (!N()) return; if (!B.race_1 || !B.race_2 || !B.race_3) { m.want = 1; return; } m.want = 0; stopRace(.02); const t = k.ctx().currentTime + .04 + Math.max(0, delay), n = k.meta().race.bars; m.t0 = t - bar * barLen(); m.st = [1, 2, 3].map(i => { const g = G([1, 1, 0][i - 1], N().race.n); return { g, s: source('race_' + i, g.n, 1, t, (bar % n) / n) }; }); m.q = 0; m.qNext = -1; m.thin = 0; m.back = 0;
  }
  function stopRace(tc = .3) { m.want = 0; if (!m.st) return; for (const q of m.st) { set(q.g, 0, tc); q.s.stop(k.ctx().currentTime + tc * 7); const n = q.g.n; q.s.onended = () => n.disconnect(); } m.st = null; }
  function startMenu(delay = 0, tc = .5) { if (m.menu || !B.menu) return; const g = G(0, N().menu.n), t = k.ctx().currentTime + .03 + delay; m.menu = { g, s: source('menu', g.n, 1, t), t }; set(g, 1, tc, t); }
  function stopMenu(tc = .35) { if (!m.menu) return; const q = m.menu; m.menu = null; q.g.p.cancelScheduledValues(k.ctx().currentTime); q.g.p.setTargetAtTime(0, k.ctx().currentTime, tc); q.s.stop(k.ctx().currentTime + tc * 7); q.s.onended = () => q.g.n.disconnect(); }
  const nextGrid = len => m.t0 + Math.ceil((k.ctx().currentTime + .045 - m.t0) / len) * len;
  function musicUpdate(a) {
    if (m.want && k.done()) startRace(); if (!m.st) return; const now = k.ctx().currentTime, I = clamp(num(a.intensity, .6)), air = num(a.airTime) > .28 && !a.onGround, boom = num(a.boomAgo, -1), crash = now - hits() < .55, rew = a.timeScale < 0, tun = num(a.tunnel);
    // intensity rises only on a bar line, falls at once
    if (I < m.q - .02) { m.q = I; m.qNext = -1; } else if (I > m.q + .03) { if (m.qNext < 0) m.qNext = nextGrid(barLen()); else if (now >= m.qNext - .02) { m.q = I; m.qNext = -1; } } else m.qNext = -1;
    const thin = rew ? 4 : boom >= 0 && boom < 1.15 ? 3 : air ? 2 : crash ? 1 : 0, L = m.q, full = [mix(.80, 1, L) * (1 - .30 * tun), mix(.86, 1, L), sst(.22, .72, L) * (1 - .55 * tun)];
    if (thin) { m.thin = thin; m.back = 0; const g = { 4: [.20, .55, 0], 3: [.03, .30, 0], 2: [.07, 1.08, .10], 1: [.34, .9, .25] }[thin]; m.st.forEach((q, i) => set(q.g, g[i], thin === 3 ? .02 : .05)); return; }
    if (m.thin) {      // everything comes back together on the next strong beat (1 or 3)
      if (!m.back) m.back = nextGrid(beatLen() * 2); if (now < m.back - .03) return; m.st.forEach((q, i) => { q.g.v = NaN; q.g.p.setTargetAtTime(full[i], Math.max(now, m.back - .004), .003); q.g.v = full[i]; }); m.thin = 0; m.hold = m.back + .05; return;
    }
    if (now < m.hold) return; m.st.forEach((q, i) => set(q.g, full[i], .12));
  }
  return { m, startRace, stopRace, startMenu, stopMenu, musicUpdate, beatLen };
}
