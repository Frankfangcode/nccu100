/**
 * 冒險手帳的瀏覽器驗收：全新玩家、舊玩家、無地圖存檔、有地圖存檔、包種茶節直接入場，
 * 以及手機直式、手機橫式、電腦。先 npm run build，再執行：
 *   PLAYWRIGHT_CHANNEL=chrome node scripts/journal-smoke.mjs [情境名稱]
 * 截圖在 test-results/journal/。這是模擬觸控，不能代替真機。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { openJournalTab, closeJournal } from './journal-helpers.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = process.env.JOURNAL_DIST || path.join(root, 'dist');
const out = path.join(root, 'test-results/journal'); fs.mkdirSync(out, { recursive: true });
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', wasm: 'application/wasm', mp3: 'audio/mpeg', webmanifest: 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let file = path.join(dist, decodeURIComponent(req.url.split('?')[0])); if (file.endsWith('/')) file += 'index.html';
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', MIME[file.split('.').pop()] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const PORT = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, LAND = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };
const SMALL = { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }, DESK = { viewport: { width: 1280, height: 720 } };
const KEY = 'nccu100-save', MAP_SAVE = { v: 1, haveMap: true, haveBadge: true, stories: ['name-stone'], flags: ['gymWon', 'eagleMissing', 'achv_connector'], spot: null };
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const failures = [];

async function start(options, { save, query = '?debug&smoke', festival = false } = {}) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(120000); page.on('pageerror', e => errors.push(String(e)));
  if (save) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(save)]);
  await page.goto(base + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && !document.body.classList.contains('loading'));
  await page.locator(festival ? '#bzGo' : '#go').click();
  await page.waitForFunction(() => window.__game.state.started);
  await page.waitForTimeout(3500);   // 等地區橫幅與開始動畫結束
  return { page, context, errors, tap: async s => (options.hasTouch ? page.locator(s).tap() : page.locator(s).click()) };
}
const goalText = page => page.locator('#quest .q').textContent();
const shown = (page, s) => page.locator(s).isVisible();

/** 觸控目標至少 44 px；上方的介面不可壓到搖桿、跳躍鍵 */
async function checkLayout(page, touch) {
  const r = await page.evaluate(() => {
    const box = id => { const e = document.getElementById(id); if (!e || e.hidden) return null; const b = e.getBoundingClientRect(); return b.width ? { id, x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height } : null; };
    return { w: innerWidth, h: innerHeight, hud: ['mapQuick', 'rescueOpen', 'hudMenu', 'quest', 'mini'].map(box).filter(Boolean), pads: ['stick', 'jump'].map(box).filter(Boolean) };
  });
  for (const a of r.hud) {
    assert.ok(a.x >= 0 && a.r <= r.w + .5, `${a.id} 超出畫面`);
    if (a.id !== 'mini') assert.ok(a.w >= 44 && a.h >= 44, `${a.id} 小於 44 px：${a.w}×${a.h}`);
    for (const b of [...(touch ? r.pads : []), ...r.hud.filter(o => o.id !== a.id)]) assert.ok(a.r <= b.x + .5 || b.r <= a.x + .5 || a.b <= b.y + .5 || b.b <= a.y + .5, `${a.id} 壓到 ${b.id}`);
  }
}
/** 手帳五頁：分類只換頁、按鈕夠大、不能左右捲動，並各留一張截圖 */
async function tour(page, tap, name, touch) {
  await tap('#hudMenu'); await page.locator('#journal').waitFor({ state: 'visible' });
  for (const tab of ['quest', 'map', 'collection', 'wardrobe', 'settings']) {
    await tap(`#journal-tab-${tab}`);
    assert.ok(await shown(page, `#journal-page-${tab}`), `${tab} 沒有換頁`);
    assert.ok(await shown(page, '#journal'), '點分類不應關閉手帳');
    const bad = await page.evaluate(() => {
      const main = document.querySelector('.j-main'), list = [];
      if (main.scrollWidth > main.clientWidth + 1) list.push('左右超出');
      for (const e of document.querySelectorAll('#journal button:not(.cm-nm), #journal select')) {   // 地圖上的地名是給鍵盤用的，手指點的是整棟樓
        const b = e.getBoundingClientRect(); if (b.width && (b.width < 44 || b.height < 44)) list.push(`${e.id || e.textContent} ${b.width}×${b.height}`); }
      return list;
    });
    if (touch) assert.deepEqual(bad, [], `${tab} 版面`);
    await page.waitForTimeout(250); await page.screenshot({ path: path.join(out, `${name}-${tab}.png`) });
  }
  await closeJournal(page);
}
async function talkToPrincipal(page, tap, touch) {
  await page.evaluate(() => window.__game.enterRoom('siwei-hall'));
  await page.waitForFunction(() => window.__game.state.room === 'siwei-hall' && !window.__game.state.busy);
  await page.evaluate(() => { const s = window.__game.spots.find(s => s.id === 'principal' || s.npcId === 'principal') || window.__game.spots.filter(s => s.room === 'siwei-hall' && s.label === '交談')[0]; window.__game.teleport(s.x, s.z + 1.2); });
  await page.waitForFunction(() => !document.getElementById('act').hidden);
  if (touch) await tap('#act'); else await page.keyboard.press('e');
  await page.locator('#dlg').waitFor({ state: 'visible' });
  await page.locator('#dlg').click(); await page.waitForFunction(() => window.__game.state.haveMap);
}

const CASES = {
  '全新玩家-手機直式': async () => {
    const { page, context, errors, tap } = await start(PORT);
    assert.equal(await goalText(page), '前往四維堂，拜訪校長李蔡彥'); assert.ok(await shown(page, '#quest'));
    await checkLayout(page, true); await page.screenshot({ path: path.join(out, 'new-port-goal.png') });
    // 還沒有秘寶地圖：地圖按鈕一樣打開校園地圖，金色標出四維堂，不透露故事位置；手帳裡是同一張
    const marks = () => page.evaluate(() => { const m = window.__map(); return [m.goal?.title, m.things.filter(k => k !== 'frog')]; });
    await tap('#mapQuick'); await page.locator('#mapHost .cm-nm.on').first().waitFor({ state: 'visible' }); assert.equal(await shown(page, '#journal'), false); assert.deepEqual(await marks(), ['前往四維堂，拜訪校長李蔡彥', []]);
    assert.equal(await page.locator('#mapItem').isHidden(), true); await page.screenshot({ path: path.join(out, 'new-port-map.png') }); await tap('#mapClose'); await page.locator('#mapw').waitFor({ state: 'hidden' });
    await openJournalTab(page, 'map'); await page.locator('.j-campus .cm-nm.on').first().waitFor({ state: 'visible' }); assert.match(await page.locator('#journal-page-map').innerText(), /還沒取得/); assert.deepEqual((await marks())[1], []); await tap('.j-close');
    assert.equal(await page.evaluate(() => !!window.__game.state.bzBoothBrowsing), false, '關閉後要解除輸入鎖');
    await talkToPrincipal(page, tap, true);
    await page.waitForFunction(() => /尋找校園故事/.test(document.querySelector('#quest .q').textContent));
    assert.equal(await goalText(page), '尋找校園故事　0／3'); assert.ok(await shown(page, '#mapHint')); assert.match(await page.locator('#mapHint').textContent(), /點這裡/);
    assert.match(await page.locator('#hudMenu').getAttribute('class'), /new/, '拿到道具要亮紅點');
    await page.waitForTimeout(3000); await page.screenshot({ path: path.join(out, 'new-port-hint.png') });
    await tap('#mapHint'); await page.locator('#mapw').waitFor({ state: 'visible' }); await tap('#mapClose');
    await tap('#mapQuick'); await page.locator('#mapw').waitFor({ state: 'visible' }); await tap('#mapClose');
    assert.equal(await shown(page, '#mapHint'), false, '打開過地圖就不再提示');
    await tap('#hudMenu'); assert.match(await page.locator('#journal-tab-collection').getAttribute('class'), /new/); await tap('#journal-tab-collection');
    assert.doesNotMatch(await page.locator('#journal-tab-collection').getAttribute('class'), /new/); assert.ok(await shown(page, '#mapItem'));
    // 真正的功能鈕才關閉手帳
    await tap('#mapItem'); assert.equal(await shown(page, '#journal'), false); assert.ok(await shown(page, '#mapw')); await tap('#mapClose');
    // 存檔格式不變
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    const saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY); assert.equal(saved.v, 1); assert.equal(saved.haveMap, true);
    assert.deepEqual(Object.keys(saved).filter(k => /journal|goal|quest/i.test(k)), []);
    return { context, errors };
  },
  '舊玩家有地圖-手機直式': async () => {
    const { page, context, errors, tap } = await start(PORT, { save: MAP_SAVE });
    assert.equal(await goalText(page), '尋找校園故事　1／3'); assert.equal(await shown(page, '#mapHint'), false, '舊玩家不重播地圖提示');
    assert.equal(await page.locator('.hud-round.new').count(), 0, '讀檔恢復的道具不算新項目');
    assert.equal(await page.locator('#actor-parts-open').count(), 0, '玩家介面沒有開發工具');
    await tour(page, tap, 'save-port', true);
    await openJournalTab(page, 'collection'); await tap('#journal-page-collection .j-stamp.got'); assert.match(await page.locator('.j-story-text').innerText(), /紅色花崗岩/);
    assert.match(await page.locator('#journal-page-collection').innerText(), /人脈串接王/); assert.ok(await shown(page, '#towelItem'));
    await tap('#journal-tab-wardrobe'); await tap('#game-wardrobe-open'); await page.locator('#game-wardrobe-panel').waitFor({ state: 'visible' });
    assert.equal(await shown(page, '.wardrobe-actors'), false, '衣櫃只換主角'); assert.equal(await shown(page, '#game-wardrobe-advanced'), false);
    await page.waitForTimeout(1500); await page.screenshot({ path: path.join(out, 'wardrobe-port.png') });
    await page.keyboard.press('Escape'); await page.locator('#game-wardrobe-panel').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => document.activeElement.id), 'hudMenu', '焦點回到選單鈕'); assert.equal(await page.evaluate(() => !!window.__game.state.bzBoothBrowsing), false);
    // 救援在外面，不用先開選單
    await tap('#rescueOpen'); await page.locator('#recoveryDialog').waitFor({ state: 'visible' }); await tap('#rescueCancel');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'rescueOpen');
    return { context, errors };
  },
  '無地圖存檔-手機橫式': async () => {
    const { page, context, errors, tap } = await start(LAND, { save: { v: 1, haveMap: false, haveBadge: false, stories: [], flags: ['missionaryMet'], spot: null } });
    assert.equal(await goalText(page), '前往四維堂，拜訪校長李蔡彥'); await checkLayout(page, true); await page.screenshot({ path: path.join(out, 'land-goal.png') });
    await tour(page, tap, 'land', true); return { context, errors };
  },
  '小手機直式': async () => {
    const { page, context, errors, tap } = await start(SMALL, { save: MAP_SAVE });
    await checkLayout(page, true); await page.screenshot({ path: path.join(out, 'small-goal.png') }); await tour(page, tap, 'small', true); return { context, errors };
  },
  '電腦': async () => {
    const { page, context, errors, tap } = await start(DESK, { save: MAP_SAVE });
    await checkLayout(page, false); await page.screenshot({ path: path.join(out, 'desk-goal.png') });
    await page.keyboard.press('j'); await page.locator('#journal').waitFor({ state: 'visible' });
    const at = await page.evaluate(() => window.__game.pos.toArray()); await page.keyboard.down('w'); await page.waitForTimeout(500); await page.keyboard.up('w');
    assert.deepEqual(await page.evaluate(() => window.__game.pos.toArray()), at, '開著手帳時角色不動');
    await page.keyboard.press('ArrowDown'); assert.ok(await shown(page, '#journal-page-map')); assert.equal(await page.evaluate(() => document.activeElement.id), 'journal-tab-map');
    await page.locator('#map-place').selectOption('library'); assert.equal(await page.locator('.cm-pick b').textContent(), await page.evaluate(() => window.__game.world.buildings.find(b => b.id === 'library').name)); assert.ok(await shown(page, '.cm-go'));
    await page.keyboard.press('Escape'); await page.locator('#journal').waitFor({ state: 'hidden' });
    await page.keyboard.press('m'); await page.locator('#mapw').waitFor({ state: 'visible' }); await page.keyboard.press('Escape'); await page.locator('#mapw').waitFor({ state: 'hidden' });
    await tour(page, tap, 'desk', false);
    // 音量與靜音：靜音是開關，不關手帳；音量設定是功能，會關
    await openJournalTab(page, 'settings'); const before = await page.locator('#snd').getAttribute('aria-pressed'); await tap('#snd');
    assert.notEqual(await page.locator('#snd').getAttribute('aria-pressed'), before); assert.ok(await shown(page, '#journal')); await tap('#snd');
    await tap('#sndSettings'); assert.equal(await shown(page, '#journal'), false); await page.locator('#audioSettings').waitFor({ state: 'visible' }); await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'hudMenu');
    return { context, errors };
  },
  '窄視窗-電腦': async () => {
    const { page, context, errors, tap } = await start({ viewport: { width: 390, height: 844 } });
    await checkLayout(page, false); await tour(page, tap, 'narrow', false); return { context, errors };
  },
  '包種茶節直接入場-手機直式': async () => {
    const { page, context, errors, tap } = await start(PORT, { festival: true });
    await page.waitForFunction(() => window.__game.state.flags.has('bz26_active')); await page.waitForTimeout(1500);
    while (await shown(page, '#dlg')) { await page.locator('#dlg').click(); await page.waitForTimeout(600); }
    assert.equal(await shown(page, '#quest'), false, '直接入場不出現一般新手目標'); assert.equal(await shown(page, '#mapHint'), false);
    await page.screenshot({ path: path.join(out, 'festival-port.png') }); await tour(page, tap, 'festival', true);
    for (const [name, panel] of [['活動地圖', '#bz-activity-map'], ['茶香探索護照', '#bz-passport-overlay']]) {
      await openJournalTab(page, 'quest'); await page.locator('#journal-page-quest').getByRole('button', { name, exact: true }).tap();
      await page.locator(panel).waitFor({ state: 'visible' }); assert.equal(await shown(page, '#journal'), false);
      await page.locator(panel).getByRole('button', { name: /^關閉/ }).first().tap(); await page.locator(panel).waitFor({ state: 'hidden' });
      assert.equal(await page.evaluate(() => !!window.__game.state.busy), false);
    }
    return { context, errors };
  },
  '開發工具參數-電腦': async () => {
    const { page, context, errors, tap } = await start(DESK, { save: MAP_SAVE, query: '?debug&smoke&actorTools=1' });
    await openJournalTab(page, 'settings'); await tap('#actor-parts-open'); await page.locator('#actor-parts-panel').waitFor({ state: 'visible' }); await page.keyboard.press('Escape');
    await openJournalTab(page, 'wardrobe'); await tap('#game-wardrobe-open'); assert.ok(await shown(page, '.wardrobe-actors')); assert.ok(await shown(page, '#game-wardrobe-advanced'));
    return { context, errors };
  },
};
const only = process.argv[2];
for (const [name, run] of Object.entries(CASES)) {
  if (only && !name.includes(only)) continue;
  try { const { context, errors } = await run(); assert.deepEqual(errors, []); await context.close(); console.log('通過：', name); }
  catch (error) { failures.push(name); console.error('失敗：', name, '\n', error.stack || error); for (const c of browser.contexts()) { try { await c.pages()[0].screenshot({ path: path.join(out, `failure-${name}.png`) }); } catch {} await c.close(); } }
}
await browser.close(); server.close();
if (failures.length) process.exit(1);
console.log('冒險手帳驗收通過 ✓（模擬觸控，仍需真機確認）');
