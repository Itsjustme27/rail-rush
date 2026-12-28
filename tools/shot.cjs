// node tools/shot.cjs <dev.html> <outdir> '<json array of shots, each with "name">'   (NODE_PATH=$(npm root -g))
const { chromium } = require('playwright'), fs = require('fs'); const [, , html, out, js] = process.argv; const shots = JSON.parse(fs.existsSync(js) ? fs.readFileSync(js) : js);
(async () => { fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', m => { const t = m.text(); if (/error|warn|THREE|fail/i.test(m.type() + t) && !/GPU stall|swiftshader/i.test(t)) console.log('[page]', t.slice(0, 900)); }); p.on('pageerror', e => console.log('[pageerror]', (e.stack || e.message).slice(0, 900)));
  await p.goto('file://' + html); console.log('init ms', await p.evaluate(() => dev.init()));
  for (const s of shots) { const t = Date.now(), r = await p.evaluate(s => { const r = dev.shot(s); r.img = dev.R.gl.domElement.toDataURL('image/' + (s.png ? 'png' : 'jpeg'), .9); return r; }, s); fs.writeFileSync(`${out}/${s.name}.${s.png ? 'png' : 'jpg'}`, Buffer.from(r.img.split(',')[1], 'base64')); delete r.img; console.log(s.name, JSON.stringify(r), Date.now() - t + 'ms'); }
  await b.close(); })().catch(e => { console.error(e); process.exit(1); });
