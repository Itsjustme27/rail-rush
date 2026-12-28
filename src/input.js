// keyboard + gamepad -> driving input and menu actions
export function createInput(on) {   // on(action, device, down)
  const K = {}, st = { steer: 0, throttle: 0, brake: 0, handbrake: false, up: false, down: false, rewind: false, look: false, device: 'kb', raw: false, rx: 0, ry: 0 }; let edge = {}, pad = {}, rep = 0, repA = null;
  const MAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', KeyQ: 'prev', KeyE: 'next', Tab: 'next', PageUp: 'prev', PageDown: 'next', KeyX: 'alt' };
  const GAME = { KeyC: 'camera', KeyP: 'photo', Escape: 'pause', KeyH: 'hud', KeyF: 'fullscreen', Backspace: 'reset', KeyM: 'mute' };
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (/^(Arrow|Space|Tab|Backspace|Page)/.test(c)) e.preventDefault(); if (/INPUT|SELECT|TEXTAREA/.test(e.target?.tagName) && e.target.type !== 'range') return; st.device = 'kb'; if (!e.repeat) { K[c] = true; if (c === 'KeyE') edge.up = true; if (c === 'KeyQ') edge.down = true; if (GAME[c]) on('game:' + GAME[c], 'kb'); } on('any', 'kb'); if (MAP[c] && (!e.repeat || /Arrow|Key[WASD]/.test(c))) on('nav:' + MAP[c], 'kb'); });
  addEventListener('keyup', e => { K[e.code] = false; }); addEventListener('blur', () => { for (const k in K) K[k] = false; });
  const PADNAV = { 0: 'ok', 1: 'back', 2: 'alt', 4: 'prev', 5: 'next', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' }, PADGAME = { 5: 'camera', 8: 'photo', 9: 'pause' }, dz = v => Math.abs(v) < .10 ? 0 : (v - Math.sign(v) * .10) / .90;
  let gp = null; const smooth = (v, t, dt, spd) => { const u = 4.2 - 2.4 * Math.min(1, spd / 75), r = v && Math.sign(t) !== Math.sign(v) ? 9 : Math.abs(t) > Math.abs(v) ? u : 6.5; return v + Math.max(-r * dt, Math.min(r * dt, t - v)); };
  return { state: st, keys: K,
    poll(dt, speed) {
      const p = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected && g.mapping === 'standard') || null; gp = p; st.rx = st.ry = 0; let gs = 0, gt = 0, gb = 0, gh = false, gr = false, gl = false;
      if (p) { const b = i => p.buttons[i]?.pressed; gs = -dz(p.axes[0] || 0); gs = Math.sign(gs) * Math.abs(gs) ** 1.35; st.rx = dz(p.axes[2] || 0); st.ry = dz(p.axes[3] || 0); gt = p.buttons[7]?.value || 0; gb = p.buttons[6]?.value || 0; gh = b(0); gr = b(3); gl = b(4);
        for (let i = 0; i < 16; i++) { const d = !!b(i); if (d && !pad[i]) { st.device = 'pad'; on('any', 'pad'); if (PADNAV[i]) on('nav:' + PADNAV[i], 'pad'); if (PADGAME[i]) on('game:' + PADGAME[i], 'pad'); if (i === 2) edge.up = true; if (i === 1) edge.down = true; } pad[i] = d; }
        const ax = Math.abs(p.axes[0]) > .6 ? (p.axes[0] > 0 ? 'right' : 'left') : Math.abs(p.axes[1]) > .6 ? (p.axes[1] > 0 ? 'down' : 'up') : null; if (ax) { if (ax !== repA) { rep = .38; on('nav:' + ax, 'pad'); } else if ((rep -= dt) < 0) { rep = .13; on('nav:' + ax, 'pad'); } } repA = ax; if (Math.abs(gs) > .2 || gt > .2 || gb > .2) st.device = 'pad'; }
      const L = K.KeyA || K.ArrowLeft, R = K.KeyD || K.ArrowRight; if (st.device === 'kb' || L || R) st.steer = smooth(st.steer, (L ? 1 : 0) - (R ? 1 : 0), dt, speed); else st.steer = gs;
      st.throttle = Math.max(K.KeyW || K.ArrowUp ? 1 : 0, gt); st.brake = Math.max(K.KeyS || K.ArrowDown ? 1 : 0, gb); st.handbrake = !!(K.Space || gh); st.rewind = !!(K.KeyR || gr); st.look = !!(K.KeyX || gl); st.up = !!edge.up; st.down = !!edge.down; edge = {}; return st; },
    rumble(a, b, ms) { try { gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, a), weakMagnitude: Math.min(1, b) }); } catch { } } };
}
