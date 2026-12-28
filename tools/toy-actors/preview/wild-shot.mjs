/** node preview/wild-shot.mjs 輸出.png '清單 JSON 或 檔名' 欄數 寬 高 */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const ROOT = path.resolve(new URL('../../..', import.meta.url).pathname), { chromium } = createRequire(process.env.PW || ROOT + '/')('playwright'), T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript' };
const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); s.end(); return; } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); }).listen(0);
const [out, list, cols = 4, w = 400, h = 400] = process.argv.slice(2), b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 1200, height: 800 } });
pg.on('pageerror', e => console.log('錯誤', e.message)); pg.on('console', m => { if (['error', 'warning'].includes(m.type())) console.log(m.text().slice(0, 500)); });
await pg.goto(`http://localhost:${srv.address().port}/tools/toy-actors/preview/wild.html`); await pg.waitForFunction('window.ready', null, { timeout: 60000 });
await pg.evaluate(([l, c, w, h]) => window.shoot(l, c, w, h), [JSON.parse(fs.existsSync(list) ? fs.readFileSync(list, 'utf8') : list), +cols, +w, +h]);
const url = await pg.evaluate(() => window.cv.toDataURL('image/png')); fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close(); srv.close();
