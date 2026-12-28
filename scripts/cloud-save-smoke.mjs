// npm run build 後以 node scripts/cloud-save-smoke.mjs 驗證本機模擬，使用全新瀏覽器資料。
import assert from 'node:assert/strict';
import { loadEnv, preview } from 'vite';
import { chromium } from 'playwright';
import { validClientId } from '../src/systems/cloud-save/config.js';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const origin = server.resolvedUrls.local[0];
const url = origin + '?savePreview=1&debug';
const errors = [];
function watch(page) {
  page.setDefaultTimeout(90000);
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  page.on('request', r => { if (/accounts\.google|googleapis\.com\/(drive|oauth)|google\.com\/gsi/.test(r.url())) errors.push(r.url()); });
  page.on('requestfailed', r => { if (r.url().startsWith(origin)) console.warn(r.url(), r.failure()); });
}

async function testMobile(browser) {
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  watch(mobile);
  await mobile.goto(url, { waitUntil: 'domcontentloaded' });
  await mobile.waitForSelector('body:not(.loading) #saveLogin');
  for (const [width, height] of [[390,844], [844,390], [640,360], [320,568]]) {
    const before = await mobile.evaluate(() => ({ width: innerWidth, frame: __game.renderer.info.render.frame }));
    await mobile.setViewportSize({ width, height });
    if (width !== before.width) {
      await mobile.waitForFunction(old => __game.renderer.info.render.frame > old, before.frame);
    }
    await mobile.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await mobile.screenshot({ path: 'test-results/cloud-save/mobile-' + width + '.png', animations: 'disabled' });
    for (const selector of ['#saveLogin', '#go', '#bzGo']) {
      const b = await mobile.locator(selector).boundingBox();
      assert.ok(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height,
        width + 'px ' + selector + ' ' + JSON.stringify(b));
    }
  }
  await mobile.locator('#saveLogin').tap();
  await mobile.getByRole('button', { name: '模擬帳號 B' }).tap();
  await mobile.getByRole('button', { name: '確認存檔' }).tap();
  await mobile.getByRole('heading', { name: '存檔成功 ・ 模擬帳號 B' }).waitFor();
  await mobile.keyboard.press('Escape');
  await mobile.waitForSelector('#saveDialog', { state: 'hidden' });
  assert.match(await mobile.locator('#saveLogin').innerText(), /模擬帳號 B/);
  await mobile.locator('#saveLogin').tap();
  const row = mobile.locator('.sv-files .sv-file').first();
  const remove = row.getByRole('button', { name: '刪除' });
  const r = await remove.boundingBox();
  const other = await row.getByRole('button', { name: '還原' }).boundingBox();
  assert.ok(r.width >= 44 && r.height >= 44 && r.x >= other.x + other.width && r.x + r.width <= 320);
  await mobile.screenshot({ path: 'test-results/cloud-save/mobile-management.png' });
  await remove.tap();
  await mobile.keyboard.press('Escape');
  await mobile.waitForSelector('#saveDialog', { state: 'hidden' });
  const versions = () => mobile.evaluate(() => JSON.parse(localStorage.getItem('nccu100.preview.B')).history.length);
  assert.equal(await versions(), 1);
  await mobile.locator('#saveLogin').tap();
  await remove.tap();
  await mobile.getByRole('button', { name: '確認刪除' }).tap();
  assert.equal(await versions(), 0);
  await mobile.reload({ waitUntil: 'domcontentloaded' });
  await mobile.locator('body:not(.loading) #saveLogin').tap();
  await mobile.locator('.sv-empty').waitFor();
  assert.equal(await versions(), 0);
  await mobile.close();
  console.log('PASS 手機觸控、直橫向及模擬帳號 B');
}

async function testDesktop(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  watch(page);
  const shot = name => page.screenshot({ path: 'test-results/cloud-save/' + name + '.png', animations: 'disabled' });
  const click = name => page.getByRole('button', { name, exact: true }).click();
  const dialog = page.locator('#saveDialog');
  const title = async () => {
    await page.waitForSelector('body:not(.loading) #intro:not(.gone) #saveLogin');
    await page.waitForFunction(() => !!window.__game);
  };
  const reload = async action => {
    await Promise.all([page.waitForEvent('domcontentloaded'), action()]);
    await title();
  };
  const journal = async () => {
    await page.locator('#hudMenu').click();
    await page.locator('#journal .sv-card').waitFor();
  };
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await title();
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  await shot('01-title');
  await click('存檔說明');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await page.locator('#saveLogin').click();
  await shot('02-account');
  await click('稍後再說');
  assert.equal(await page.evaluate(() => localStorage.getItem('nccu100.preview.A')), null);
  await page.locator('#go').click();
  await page.waitForFunction(() => __game.state.started && !__game.state.busy);
  await journal();
  await shot('03-journal');
  await click('登入 Google 存檔');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => !!__game.state.bzBoothBrowsing), false);
  await journal();
  await click('登入 Google 存檔');
  await click('模擬帳號 A');
  await click('確認存檔');
  await shot('04-linked');
  await click('繼續冒險');
  const guest = await page.evaluate(() => localStorage.getItem('nccu100-save'));
  assert.equal(JSON.parse(guest).v, 1);
  assert.equal(await page.evaluate(() => __game.state.started), true);
  console.log('PASS 標題、取消、Esc、手帳與遊戲內轉登入');
  await page.evaluate(() => { __game.state.flags.add('achv_preview'); });
  await journal();
  await click('立即存檔');
  await click('繼續冒險');
  await journal();
  await click('存檔管理');
  await shot('05-history');
  await click('登出模擬帳號');
  await reload(() => click('存檔並登出'));
  assert.equal(await page.evaluate(() => localStorage.getItem('nccu100-save')), guest);
  assert.equal(await page.evaluate(() => __game.state.flags.has('achv_preview')), false);
  assert.equal(await page.locator('#saveLogin strong').innerText(), '用帳號繼續冒險');
  assert.equal(await page.locator('#go .ready').innerText(), '訪客繼續冒險');
  await shot('06-returning');
  await page.locator('#saveLogin').click();
  await click('模擬帳號 A');
  await click('返回');
  await click('模擬帳號 A');
  await shot('06-account-confirm');
  await reload(() => click('確認接續進度'));
  assert.equal(await page.evaluate(() => __game.state.flags.has('achv_preview')), true);
  assert.equal(await page.locator('#newGame').count(), 0);
  await page.locator('#saveLogin').click();
  await dialog.locator('.sv-file').last().getByRole('button', { name: '還原' }).click();
  await reload(() => click('確認還原'));
  assert.equal(await page.evaluate(() => __game.state.flags.has('achv_preview')), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('nccu100-save')), guest);
  console.log('PASS 登出、選擇帳號、返回、接續與還原不混入舊旗標');
  await page.locator('#saveLogin').click();
  const removeOld = () => dialog.locator('.sv-file').last().getByRole('button', { name: '刪除' }).click();
  const active = () => page.evaluate(() => localStorage.getItem('nccu100.preview.A'));
  const before = await active();
  await removeOld();
  await shot('07-delete');
  await click('取消');
  assert.equal(await active(), before);
  await removeOld();
  await click('確認刪除');
  assert.equal(JSON.parse(await active()).history.length, JSON.parse(before).history.length - 1);
  await click('刪除此帳號的全部存檔');
  await shot('08-delete-account');
  await reload(() => click('確認刪除'));
  assert.equal(await active(), null);
  assert.equal(await page.evaluate(() => localStorage.getItem('nccu100-save')), guest);
  await page.locator('#newGame').click();
  await click('取消');
  assert.equal(await page.evaluate(() => localStorage.getItem('nccu100-save')), guest);
  await page.locator('#go').click();
  await journal();
  await click('存檔管理');
  await dialog.getByRole('button', { name: '刪除訪客存檔' }).click();
  await shot('09-delete-guest');
  await reload(() => click('確認刪除'));
  assert.equal(await page.evaluate(() => localStorage.getItem('nccu100-save')), null);
  assert.equal(await page.locator('#newGame').count(), 0);
  console.log('PASS 單筆、帳號與遊玩中訪客刪除、取消及離頁防回寫');
  await page.goto(origin, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('body:not(.loading) #go');
  const clientId = loadEnv('production', process.cwd()).VITE_GOOGLE_CLIENT_ID?.trim();
  if (validClientId(clientId)) {
    await page.locator('#saveLogin').waitFor();
    assert.match(await page.locator('#saveLogin').innerText(), /存到自己的 Google 雲端硬碟/);
  } else assert.equal(await page.locator('#saveLogin').count(), 0);
  await page.close();
}

let browser;
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await testMobile(browser);
  if (!process.argv.includes('--mobile-only')) await testDesktop(browser);
  assert.deepEqual(errors, []);
  console.log('PASS 無 Google 登入或雲端請求');
} finally {
  await browser?.close();
  server.httpServer.close();
}
