// Which language a new player, an old save and a player who picked one get. node tools/test_lang.cjs page.html
const { chromium } = require('playwright'), html = process.argv[2];
(async () => { const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0; const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  const open = async () => { for (let i = 0; i < 400 && !(await p.evaluate(() => !!window.__game?.ready)); i++) await new Promise(r => setTimeout(r, 150)); return p.evaluate(() => [document.querySelector('#ui .rr').dataset.lang, __game.api.lang, __game.profile.xp].join()); };
  const ok = (n, v, w) => { if (v !== w) bad++; console.log(v === w ? 'ok  ' : 'FAIL', n, v); };
  await p.goto('file://' + html); ok('new player', await open(), 'en,en,0');
  await p.evaluate(() => localStorage.setItem('railrush.profile', JSON.stringify({ xp: 777, lang: 'uk' }))); await p.reload(); ok('old Ukrainian save keeps progress', await open(), 'en,en,777');
  await p.evaluate(() => __game.api.set('lang', 'uk')); await p.reload(); ok('Ukrainian picked in Settings is remembered', await open(), 'uk,uk,777');
  await p.evaluate(() => __game.api.set('lang', 'en')); await p.reload(); ok('and back to English', await open(), 'en,en,777'); await b.close(); process.exit(bad); })().catch(e => { console.error(e.message.slice(0, 400)); process.exit(1); });
