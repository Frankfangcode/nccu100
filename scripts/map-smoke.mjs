/**
 * 校園地圖與插旗帶路的瀏覽器驗收：真的遊戲、真的碰撞。先 npm run build，再執行：
 *   PLAYWRIGHT_CHANNEL=chrome node scripts/map-smoke.mjs [情境名稱]
 * 截圖在 test-results/map/。這是模擬觸控，不能代替真機。
 *
 * 門口：四張地圖上每一個地點，從校門（或下車的地方）都算得出一條路。
 * 走過去：手機直式，打開地圖、點圖書館、按「帶我去」、跟著紅色足跡走到、自動收旗、任務的金色足跡回來。
 * 空地：點草地插旗、點溪中間（走不到）不插；點金色的「！」就是改回任務。
 * 過橋：目的地在教學區，先帶到渡賢橋，換了地圖接著帶。
 * 沒有任務系統：網址加 ?culture=0，旗子照樣帶路。
 * 圖載不到：用簡圖，照樣點得到、帶得到。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(root, 'dist'), out = path.join(root, 'test-results/map'); fs.mkdirSync(out, { recursive: true });
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', webp: 'image/webp', wasm: 'application/wasm', mp3: 'audio/mpeg', webmanifest: 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let file = path.join(dist, decodeURIComponent(req.url.split('?')[0])); if (file.endsWith('/')) file += 'index.html';
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', MIME[file.split('.').pop()] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(done => server.on('listening', done));
const PORT = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, SMALL = { viewport: { width: 480, height: 320 } };
const QUEST = { v: 1, haveMap: true, haveBadge: false, stories: [], flags: ['culture_m00_accept', 'culture_m00_stone', 'culture_m00_complete', 'culture_m01_asked', 'missionaryMet'], spot: null };
const PLACES = JSON.parse(fs.readFileSync(path.join(root, 'src/ui/map/places.json'), 'utf8')), START = { campus: [0, 5], 'uphill-teaching': [-100.6, 128.2], 'uphill-campus': [2, 8.2] };
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const failures = [];

async function start(options, { save = null, query = '?debug' } = {}) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = []; page.setDefaultTimeout(120000); page.on('pageerror', e => errors.push(String(e)));
  if (save) await page.addInitScript(s => localStorage.setItem('nccu100-save', s), JSON.stringify(save));
  await page.goto(`http://127.0.0.1:${server.address().port}/${query}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__game && !document.body.classList.contains('loading'));
  await page.evaluate(() => document.getElementById('go').click()); await page.waitForFunction(() => window.__game.state.started); await page.waitForTimeout(1500); return { context, page, errors };
}
const quiet = page => page.waitForFunction(() => { const d = document.getElementById('dlg'); if (!d.hidden) d.click(); return d.hidden && !window.__game.state.busy; }, null, { polling: 500 });   // 路上可能有人找玩家說話
const openMap = async page => { await quiet(page); await page.evaluate(() => document.getElementById('mapQuick').click()); await page.waitForFunction(() => window.__map && document.querySelector('#mapHost .cm-nm.on')); };
const pick = async (page, value) => { await page.locator('#map-place').selectOption(value); await page.waitForFunction(() => window.__map().mine?.done); };
const card = page => page.locator('#goalBox').innerText();
/** 像玩家一樣走：看著足跡的下一個轉角，推著搖桿往前 */
async function walk(page, until, limit = 240000) {
  await page.evaluate(() => {
    const S = window.__game.state, P = window.__game.pos;
    window.__walker = setInterval(() => {
      const n = window.__guide.nav(); if (!n.ready || n.pts.length < 2) { S.stickV = { x: 0, y: 0 }; return; }
      let k = 1; while (k < n.pts.length - 1 && Math.hypot(n.pts[k][0] - P.x, n.pts[k][1] - P.z) < 1.2) k++;
      const x = n.pts[k][0] - P.x, z = n.pts[k][1] - P.z; S.yaw = Math.atan2(-x, -z); S.stickV = { x: 0, y: Math.hypot(x, z) < 2 ? 0.6 : 1 };
    }, 60);
  });
  try { await page.waitForFunction(until, null, { timeout: limit, polling: 200 }); } finally { await page.evaluate(() => { clearInterval(window.__walker); window.__game.state.stickV = { x: 0, y: 0 }; }); }
}

const CASES = {
  門口: async () => {
    const { context, page, errors } = await start(SMALL, { query: '?debug&culture=0' }); let count = 0;
    for (const [id, from] of Object.entries(START)) {
      if (id !== 'campus') { await page.evaluate(id => window.__game.enterRoom(id), id); await page.waitForFunction(id => window.__game.state.room === id && !window.__game.state.busy, id); await page.waitForTimeout(1200); }
      const bad = await page.evaluate(async ([list, from, room]) => {
        const plan = await window.__guide.planner(), bad = [];
        for (const p of list) { const way = plan(room, { x: from[0], z: from[1] }, { x: p.d[0], z: p.d[1] }); while (!way.step(200)) await new Promise(done => setTimeout(done)); const end = way.pts.at(-1); if (way.none || way.straight || Math.hypot(end[0] - p.d[0], end[1] - p.d[1]) > 0.8) bad.push(`${p.n}（${p.d}）${way.none ? '走不到' : `停在 ${end}`}`); }
        return bad;
      }, [PLACES[id].places, from, id === 'campus' ? null : id]);
      assert.deepEqual(bad, [], `${id} 有門口走不到，重跑 scripts/map-shots.mjs`); count += PLACES[id].places.length;
    }
    console.log(`  ${count} 個門口都走得到`); return { context, errors };
  },
  走過去: async () => {
    const { context, page, errors } = await start(PORT, { save: QUEST }); await page.waitForFunction(() => window.__guide.nav().ready); const quest = await page.locator('#quest .q').textContent();
    await openMap(page); await page.waitForFunction(() => window.__map().waits?.done); const at = await page.evaluate(() => { const s = window.__map(); return s.at(-46, -93.5); }); await page.touchscreen.tap(...at); await page.waitForFunction(() => window.__map().mine?.done);
    assert.equal(await page.locator('.cm-pick b').textContent(), '中正圖書館'); assert.match(await page.locator('.cm-pick span').textContent(), /^沿路 \d+ 公尺$/); await page.screenshot({ path: path.join(out, 'pick.png') });
    const small = await page.evaluate(() => [...document.querySelectorAll('#mapw button:not(.cm-nm), #mapw select')].filter(e => e.offsetParent).map(e => [e.textContent || e.id, e.getBoundingClientRect()]).filter(([, b]) => b.width < 44 || b.height < 44).map(([n, b]) => `${n} ${b.width}×${b.height}`)); assert.deepEqual(small, [], '按鈕小於 44 像素');
    await page.locator('.cm-go').tap(); assert.equal(await page.locator('#mapw').isVisible(), false); await page.waitForFunction(() => window.__guide.nav().ready && window.__guide.lead() === 'flag'); const text = await card(page);
    assert.match(text, /紅旗帶路中/); assert.match(text, /前往中正圖書館/); assert.match(text, /任務先等你/); assert.ok(text.includes(quest)); await page.screenshot({ path: path.join(out, 'red.png') });
    await walk(page, () => !window.__guide.own()); assert.equal(await page.locator('#toast').textContent(), '到了中正圖書館，任務接著帶路'); await page.waitForFunction(() => window.__guide.nav().ready); assert.equal(await page.evaluate(() => window.__guide.lead()), 'quest'); assert.equal(await page.locator('#quest .q').textContent(), quest); assert.equal(await page.locator('#goalWait').isVisible(), false);
    // 再插一支，按「改回任務」：地圖打開時角色不動，關掉馬上能走
    await openMap(page); await pick(page, 'gym'); await page.locator('.cm-go').tap(); await page.locator('#goalWait button').tap(); assert.equal(await page.evaluate(() => window.__guide.lead()), 'quest'); await page.screenshot({ path: path.join(out, 'back.png') }); return { context, errors };
  },
  空地: async () => {
    const { context, page, errors } = await start({ viewport: { width: 1280, height: 720 } }, { save: QUEST }); await openMap(page); const tap = async (x, z) => page.mouse.click(...await page.evaluate(([x, z]) => window.__map().at(x, z), [x, z]));
    await tap(-60, -66); await page.waitForFunction(() => window.__map().mine?.done); const got = await page.evaluate(() => window.__map().pick); assert.deepEqual([got.kind, got.name], ['spot', '你選的位置']); await page.locator('.cm-go').click(); const own = await page.evaluate(() => window.__guide.own()); assert.ok(Math.hypot(own.x + 60, own.z + 66) < 3.1, `旗子插在 ${own.x}, ${own.z}`);
    await openMap(page); await tap(-115, -143); await page.waitForFunction(() => document.querySelector('.cm-say').textContent === '這裡走不到'); assert.equal(await page.evaluate(() => window.__map().pick), null, '走不到的地方不插旗，原本的旗還在'); assert.ok(await page.evaluate(() => window.__guide.own()));
    // 圖釘：支線起點寫傳聞，不說出名字；任務的金色「！」是黃色按鈕，按了就是改回任務
    const gold = await page.evaluate(() => { const s = window.__map(); return s.at(s.goal.x, s.goal.z); }); await page.mouse.click(gold[0], gold[1] - 18); await page.waitForFunction(() => window.__map().pick?.kind === 'goal'); assert.match(await page.locator('.cm-go').getAttribute('class'), /gold/); await page.locator('.cm-go').click(); assert.equal(await page.evaluate(() => window.__guide.lead()), 'quest'); return { context, errors };
  },
  過橋: async () => {
    const { context, page, errors } = await start(PORT, { save: { ...QUEST, spot: { room: null, x: 88, z: -198, yaw: 0, pitch: 0.3 } } }); await openMap(page); await pick(page, 'uphill-teaching/comm'); assert.match(await page.locator('.cm-pick span').textContent(), /先到渡賢橋/); await page.locator('.cm-go').tap();
    assert.match(await card(page), /先去渡賢橋/); await walk(page, () => window.__game.state.room === 'uphill-teaching' && !window.__game.state.busy); await page.waitForFunction(() => window.__guide.nav().ready); assert.match(await card(page), /前往傳播學院/); assert.doesNotMatch(await card(page), /先去/);
    await walk(page, () => !window.__guide.own()); assert.match(await page.locator('#toast').textContent(), /到了傳播學院/); await openMap(page); assert.equal(await page.evaluate(() => window.__map().map), 'uphill-teaching', '打開就是玩家在的那一張'); await page.screenshot({ path: path.join(out, 'hill.png') }); return { context, errors };
  },
  沒有任務系統: async () => {
    const { context, page, errors } = await start(SMALL, { query: '?debug&culture=0' }); await openMap(page); await pick(page, 'admin-building'); await page.locator('.cm-go').click(); await page.waitForFunction(() => window.__guide.nav().ready); assert.equal(await page.evaluate(() => window.__culture), undefined); assert.match(await card(page), /前往行政大樓/);
    await page.evaluate(() => window.__game.teleport(26, -73)); await page.waitForFunction(() => !window.__guide.own()); assert.match(await page.locator('#toast').textContent(), /^到了行政大樓$/); return { context, errors };
  },
  圖載不到: async () => {
    const { context, page, errors } = await start(SMALL, { save: QUEST }); await context.route('**/maps/**', r => r.abort()); await openMap(page); await page.waitForTimeout(1500); assert.equal(await page.evaluate(() => window.__map().photo), false); await pick(page, 'library'); await page.screenshot({ path: path.join(out, 'plain.png') });
    await page.locator('.cm-go').click(); await page.waitForFunction(() => window.__guide.nav().ready); assert.ok(await page.locator('#minic').evaluate(cv => cv.getContext('2d').getImageData(128, 200, 1, 1).data[3] > 0)); return { context, errors };
  },
};
const only = process.argv[2];
for (const [name, run] of Object.entries(CASES)) if (!only || name === only) {
  const t = Date.now(); try { const { context, errors } = await run(); assert.deepEqual(errors, [], '頁面錯誤'); await context.close(); console.log(`通過  ${name}（${((Date.now() - t) / 1000).toFixed(0)} 秒）`); } catch (error) { failures.push(name); console.error(`失敗  ${name}\n${error.stack}`); }
}
await browser.close(); server.close(); process.exit(failures.length ? 1 : 0);
