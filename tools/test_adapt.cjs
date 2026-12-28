// The quality control against imitated machines (frame times come from a formula, not from this computer). node tools/test_adapt.cjs page.html
const { chromium } = require('playwright'), [, , html] = process.argv;
(async () => { const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + html); for (let i = 0; i < 400 && !(await p.evaluate(() => !!window.__game?.ready)); i++) await new Promise(r => setTimeout(r, 150));
  const r = await p.evaluate(async () => { const G = __game, R = G.R, out = []; G.manual = true; G.toMenu(); const cost = { low: .5, medium: 1, high: 1.7, ultra: 4 }; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const run = (name, tier, frames, ms, check) => { G.fixed = true; localStorage.removeItem('railrush.auto'); G.settings.quality = 'auto'; G.settings.quality = tier.auto ? 'auto' : tier.t; R.setTier(tier.t); R.scale = 1; Object.assign(G.perf, { avg: 16.7, vr: 0, n: 0, bad: 0, good: 0, from: 0, tried: 0, cap: 0, want: 0 }); G.fixed = false; let sum = 0, m = 0; for (let i = 0; i < frames; i++) { const t = ms(cost[R.tier] * R.scale * R.scale) + (rnd() - .5) * .6; if (i > frames - 600) { sum += t; m++; } G.adapt(t); } G.fixed = true; const o = { tier: R.tier, scale: +R.scale.toFixed(2), fps: Math.round(1000 / (sum / m)) }; out.push([check(o) ? 'ok  ' : 'FAIL', name, JSON.stringify(o)]); };
    const vs = (hz, t) => { const q = 1000 / hz; return Math.max(1, Math.ceil(t / q - .02)) * q; }, A = t => ({ t, auto: true });
    run('fast machine stays on high', A('high'), 6000, k => vs(60, 5 * k), o => o.tier === 'high' && o.scale === 1 && o.fps >= 59);
    run('integrated graphics, medium a bit too heavy', A('medium'), 9000, k => vs(60, 4 + 17 * k), o => o.fps >= 56);
    run('weak integrated graphics', A('medium'), 9000, k => vs(60, 4 + 34 * k), o => o.fps >= 50);
    run('starts far too high', A('ultra'), 14000, k => vs(60, 3 + 12 * k), o => o.fps >= 56);
    run('50 Hz panel, plenty of power', A('medium'), 12000, k => vs(50, 5 * k), o => o.tier === 'medium' && o.scale === 1);
    run('30 fps battery saver, plenty of power', A('medium'), 12000, k => vs(30, 5 * k), o => o.tier === 'medium' && o.scale === 1);
    run('30 fps battery saver, tier fixed by the player', { t: 'high' }, 12000, k => vs(30, 5 * k), o => o.tier === 'high' && o.scale === 1);
    run('144 Hz panel', A('high'), 6000, k => vs(144, 5 * k), o => o.tier === 'high' && o.scale === 1); return out; });
  r.forEach(x => console.log(...x)); console.log('page errors', errs.length); await b.close(); process.exit(r.some(x => x[0] === 'FAIL') || errs.length ? 1 : 0); })().catch(e => { console.error(e.message.slice(0, 600)); process.exit(1); });
