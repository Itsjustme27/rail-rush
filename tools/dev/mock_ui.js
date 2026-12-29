export function createUI(root, api) { const o = { log: [], show(s) { o.screen = s; o.log.push(s); }, hud(h) { o.h = h; }, event(t, d) { o.log.push(t); }, nav() { return false; }, setProgress() { }, setDevice() { }, busy() { } }; return o; }
export const levelOf = x => ({ level: 1 + Math.floor((x || 0) / 1000) });
