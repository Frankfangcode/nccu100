/**
 * 產生三張戶外地圖互相看得到的「遠看版」：npm run far，或 node scripts/far-bake.mjs
 *
 * 山下、教學區、宿舍區各是一張獨立的地圖，一次只畫一張。這支把每張地圖照原本的模型縮成一小份，
 * 放在 public/far/，從另外兩張地圖望過去時畫出來（src/world/far/）。建築、道路、樹改了就重跑一次，大約三到五分鐘。
 *
 *   --draft          少拍一些角度，試做時用
 *   --keep=資料夾     把頁面烘出來的中間資料留一份，只調減面時可以用 --from=資料夾 跳過瀏覽器
 *   環境變數 CHROME   瀏覽器的位置（預設用 playwright 的，找不到再試系統的 Chrome）
 * 需要 playwright 的瀏覽器（npx playwright install chromium）。同樣的模型每次得到同樣的檔案。
 */
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { assemble, simplifier } from './far/mesh.mjs'; import { stamp } from './far/stamp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = k => process.argv.find(a => a.startsWith(`--${k}`)), val = k => arg(k)?.split('=')[1], t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(0) + ' 秒';
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'];
async function launch(chromium) { for (const executablePath of [process.env.CHROME, undefined, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']) { try { return await chromium.launch({ executablePath: executablePath || undefined, args: GL }); } catch { /* 換下一個 */ } } throw new Error('找不到瀏覽器：npx playwright install chromium，或用環境變數 CHROME 指定'); }

async function photograph() {
  const { createServer } = await import('vite'), { chromium } = await import('playwright'); const server = await createServer({ root, logLevel: 'warn', server: { port: 0, host: '127.0.0.1', hmr: false, watch: null } }); await server.listen(); const { port } = server.httpServer.address(), browser = await launch(chromium);
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } }), bad = []; page.on('pageerror', e => bad.push(e.message)); page.on('console', m => { if (m.text().startsWith('> ')) console.log('  ' + m.text().slice(2)); });
    // 亂數固定種子，場景每次蓋出來都一樣
    await page.addInitScript(() => { let s = 20270520; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; });
    await page.goto(`http://127.0.0.1:${port}/?debug&culture=0&far=0&oldactors`, { waitUntil: 'domcontentloaded', timeout: 180000 }); await page.waitForFunction(() => document.querySelector('#go') && !document.querySelector('#go').disabled, null, { timeout: 300000 });
    await page.evaluate(() => { window.requestAnimationFrame = () => 0; }); console.log('場景蓋好了，' + sec());
    const r = await page.evaluate(async o => { const m = await import('/scripts/far/page.js'); window.__far = await m.bake(o); window.__far.eyes = m.eyeList(o.draft); return JSON.stringify(window.__far); }, { draft: !!arg('draft') }); if (bad.length) throw new Error('頁面出錯：' + bad[0]); return JSON.parse(r);
  } finally { await browser.close(); await server.close(); }
}

const from = val('from'), keep = val('keep'), baked = from ? JSON.parse(fs.readFileSync(path.join(from, 'baked.json'), 'utf8')) : await photograph();
if (keep) { fs.mkdirSync(keep, { recursive: true }); fs.writeFileSync(path.join(keep, 'baked.json'), JSON.stringify(baked)); }
console.log('拍完了，' + sec()); const out = path.join(root, 'public/far'); fs.mkdirSync(out, { recursive: true }); const size = {};
for (const [k, { bytes, stats }] of Object.entries(assemble(await simplifier(), baked, baked.eyes))) { const z = zlib.gzipSync(bytes, { level: 9 }); z[9] = 255; fs.writeFileSync(path.join(out, k + '.bin'), z); size[k] = z.length; console.log(`${k}.bin ${(z.length / 1024).toFixed(0)} KB（解開 ${(bytes.length / 1024).toFixed(0)} KB）`, JSON.stringify(stats)); }
stamp(root, size); console.log('完成，' + sec());
