// npm run build 後執行 node scripts/cloud-google-smoke.mjs。
// 加上 --production，以正式網址檢查本機打包的 OAuth 設定與首頁。
// 兩個獨立的 Chromium 環境只共用記憶體中的假 Drive，所有站外請求一律攔截。
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const production = process.argv.includes('--production');
const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const previewOrigin = new URL(server.resolvedUrls.local[0]).origin;
const origin = production ? 'https://play.gaiacraft.tw' : previewOrigin;
const url = origin + (production ? '/' : '/?googleSave=1&debug');
const marker = 'achv_drive_smoke';
const guest = JSON.stringify({ v: 1, t: 1700000000000, stories: ['name-stone'], flags: [marker], haveMap: true, spot: null });
const files = new Map(), calls = [], errors = [];
const cors = {
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Cache-Control, Pragma',
};

// 由被攔截的 GIS 指令碼載入。每次按下按鈕才決定這次所選的帳號。
function installGoogle() {
  window.google = { accounts: { oauth2: {
    initTokenClient(options) {
      window.testGoogleClient = options.client_id;
      return { requestAccessToken() {
        if (options.scope !== 'https://www.googleapis.com/auth/drive.appdata' || options.include_granted_scopes !== false) {
          throw new Error('非預期的授權範圍');
        }
        const access_token = 'mock-drive-token-' + window.testAccount;
        setTimeout(() => options.callback({ access_token, scope: options.scope, expires_in: 3600 }), 0);
      } };
    },
  } } };
}

async function drive(route, path, query) {
  const req = route.request(), method = req.method();
  if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const headers = await req.allHeaders();
  const account = /^Bearer mock-drive-token-(100|200)$/.exec(headers.authorization)?.[1];
  assert.ok(account, '缺少模擬權杖');
  assert.ok(!query.has('access_token'));
  calls.push({ account, method, path });
  const json = data => route.fulfill({ json: data, headers: cors });
  const id = 'file-' + account;
  const file = files.get(account);
  if (method === 'GET' && path === '/drive/v3/about') {
    return json({ user: { permissionId: account, emailAddress: account + '@example.test' } });
  }
  if (method === 'GET' && path === '/drive/v3/files') {
    assert.equal(query.get('spaces'), 'appDataFolder');
    assert.match(query.get('q'), /nccu100-save-v1\.json/);
    return json({ files: file ? [{ id, version: file.version, size: String(Buffer.byteLength(file.raw)) }] : [] });
  }
  if (method === 'GET' && path === '/drive/v3/files/' + id && file) {
    assert.equal(query.get('alt'), 'media');
    return route.fulfill({ body: file.raw, contentType: 'application/json', headers: cors });
  }
  if (method === 'DELETE' && path === '/drive/v3/files/' + id && file) {
    files.delete(account);
    return route.fulfill({ status: 204, headers: cors });
  }
  let raw;
  if (method === 'POST' && path === '/upload/drive/v3/files' && !file) {
    assert.equal(query.get('uploadType'), 'multipart');
    const [, boundary] = /boundary=([^;]+)/.exec(headers['content-type']);
    const parts = req.postData().split('--' + boundary);
    const meta = JSON.parse(parts[1].split('\r\n\r\n')[1]);
    assert.deepEqual(meta.parents, ['appDataFolder']);
    assert.equal(meta.name, 'nccu100-save-v1.json');
    raw = parts[2].split('\r\n\r\n')[1].trim();
  } else if (method === 'PATCH' && path === '/upload/drive/v3/files/' + id && file) {
    assert.equal(query.get('uploadType'), 'media');
    raw = req.postData();
  } else throw new Error('未預期的 Drive 操作 ' + method + ' ' + path);
  assert.doesNotMatch(raw, /mock-drive-token-|@example\.test/);
  assert.equal(JSON.parse(raw).v, 1);
  const version = String(Number(file?.version || 0) + 1);
  files.set(account, { version, raw });
  return json({ id, version });
}

async function intercept(route, context) {
  const { origin: host, pathname, search, searchParams } = new URL(route.request().url());
  try {
    if (production && host === origin) {
      // 網頁和資源都從本機 preview 提供，保留瀏覽器的正式來源，也不跟隨轉址。
      const response = await context.request.get(previewOrigin + pathname + search, {
        maxRedirects: 0, headers: { 'Accept-Encoding': 'identity' },
      });
      try { return await route.fulfill({ response }); }
      finally { await response.dispose(); }
    }
    if (host === 'https://fonts.googleapis.com') return await route.fulfill({ contentType: 'text/css', body: '' });
    if (host === 'https://accounts.google.com' && pathname === '/gsi/client') {
      calls.push({ method: 'SDK' });
      return await route.fulfill({ contentType: 'text/javascript', body: '(' + installGoogle.toString() + ')()' });
    }
    if (host === 'https://www.googleapis.com') return await drive(route, pathname, searchParams);
    throw new Error('非預期站外請求 ' + host);
  } catch (error) {
    errors.push(error.message);
    await route.abort('blockedbyclient');
  }
}

async function device(browser, initialGuest) {
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 860, height: 620 } });
  await context.route(url => url.protocol.startsWith('http') && (production || url.origin !== origin),
    route => intercept(route, context));
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  if (!production) await page.addInitScript(seed => {
    sessionStorage.setItem('nccu100.google.web-client', 'test.apps.googleusercontent.com');
    if (seed && !localStorage.getItem('nccu100-save')) localStorage.setItem('nccu100-save', seed);
  }, initialGuest);
  const dialog = page.locator('#saveDialog');
  const click = name => dialog.getByRole('button', { name, exact: true }).click();
  const heading = text => dialog.locator('#saveHeading').filter({ hasText: text }).waitFor();
  const close = async () => { await click('關閉'); await dialog.waitFor({ state: 'hidden' }); };
  const title = async () => {
    await page.waitForSelector('body:not(.loading) #intro:not(.gone) #saveLogin');
    if (!production) await page.waitForFunction(() => !!window.__game);
  };
  const reload = async name => {
    if (name) await Promise.all([page.waitForEvent('domcontentloaded'), click(name)]);
    else await page.reload({ waitUntil: 'domcontentloaded' });
    await title();
  };
  const open = () => page.locator('#saveLogin').click();
  const choices = async (top, bottom) => {
    assert.equal(await page.locator('#saveLogin strong').innerText(), top);
    assert.equal(await page.locator('#go .ready').innerText(), bottom);
    for (const selector of ['#saveLogin', '#go']) {
      assert.ok(await page.locator(selector).evaluate(node => {
        const { left, top, bottom, right } = node.getBoundingClientRect();
        return left >= 0 && top >= 0 && bottom <= innerHeight && right <= innerWidth;
      }), selector + ' 應完整顯示在畫面中');
    }
  };
  const shot = name => page.screenshot({ path: 'test-results/cloud-save/google-' + name + '.png', animations: 'disabled' });
  const authorize = async (account, reconnect = false) => {
    await page.evaluate(id => { window.testAccount = id; }, account);
    const beforeOpen = calls.length;
    await open();
    if (reconnect) await heading('重新連線 Google');
    await dialog.getByText('使用 Google 繼續').waitFor();
    if (!reconnect && initialGuest && beforeOpen === 0) {
      await shot('login');
      const privacy = dialog.getByRole('link', { name: /存檔與隱私權政策/ });
      assert.equal(await privacy.getAttribute('href'), './save-privacy.html');
      assert.equal(await privacy.getAttribute('target'), '_blank');
      assert.match(await privacy.getAttribute('rel'), /noopener/);
      const response = await context.request.get(previewOrigin + '/save-privacy.html');
      assert.ok(response.ok());
      assert.match(await response.text(), /如何登出、刪除或取消授權/);
    }
    assert.ok(calls.slice(beforeOpen).every(c => c.method === 'SDK'), '確認授權前不可呼叫 Drive');
    await click('使用 Google 繼續');
  };
  const safeStorage = async () => assert.ok(await page.evaluate(() =>
    !JSON.stringify([localStorage, sessionStorage]).includes('mock-drive-token-')), '不可儲存權杖');
  const hasProgress = () => page.evaluate(flag => __game.state.flags.has(flag) && __game.state.haveMap && __game.state.found === 1, marker);
  const before = calls.length;
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await title();
  assert.equal(calls.length, before, '選擇登入前不得載入 GIS 或呼叫 Drive');
  return { context, page, open, authorize, click, heading, close, reload, safeStorage, hasProgress, shot, choices };
}

async function productionSmoke(browser) {
  const first = await device(browser, null);
  const { page, context } = first;
  assert.equal(page.url(), 'https://play.gaiacraft.tw/');
  assert.equal(await page.evaluate(() => sessionStorage.getItem('nccu100.google.web-client')), null);
  await first.choices('使用 Google 帳號登入', '訪客遊玩');
  await page.locator('#go').click({ trial: true });
  const privacy = page.locator('#intro a[href="./save-privacy.html"]');
  assert.match(await privacy.innerText(), /隱私/);
  const blank = await privacy.getAttribute('target') === '_blank';
  const [policy] = await Promise.all([blank ? context.waitForEvent('page') : page, privacy.click()]);
  await policy.waitForURL(origin + '/save-privacy.html');
  await policy.getByRole('heading', { name: '如何登出、刪除或取消授權？' }).waitFor();
  if (blank) await policy.close();
  else await page.goBack({ waitUntil: 'domcontentloaded' });
  assert.equal(calls.length, 0, '公開首頁和隱私權頁不應載入 GIS 或呼叫 Drive');
  await first.authorize('100');
  assert.equal(await page.evaluate(() => window.testGoogleClient),
    '623885882585-2h2d1c7rk47jehoap64h3sot39fhnk6h.apps.googleusercontent.com');
  await first.click('確認存檔');
  await first.heading('存檔成功');
  assert.equal(calls.filter(c => c.method === 'POST' && c.account === '100').length, 1);
  assert.equal(JSON.parse(JSON.parse(files.get('100').raw).slots['nccu100-save']).v, 1);
  await first.safeStorage();
  await context.close();
  assert.deepEqual(errors, []);
  console.log('PASS 正式來源無測試參數，首頁訪客與隱私連結可操作，使用正式用戶端完成模擬 Google 存檔');
}

async function crossDeviceSmoke(browser) {
  const first = await device(browser, guest);
  assert.ok(await first.hasProgress());
  await first.shot('title');
  await first.authorize('100');
  await first.heading('把訪客進度存到帳號？');
  await first.click('確認存檔');
  await first.heading('存檔成功');
  await first.close();
  await first.safeStorage();
  assert.equal(await first.page.evaluate(() => localStorage.getItem('nccu100-save')), guest);
  console.log('PASS 選擇登入才載入 GIS，訪客轉存到模擬 Drive 並保留原存檔');

  // 讓訪客與帳號擁有不同進度，驗證從標題登入不會誤存訪客進度。
  await first.page.evaluate(() => {
    const local = JSON.parse(localStorage.getItem('nccu100-save'));
    local.flags = ['achv_guest_only'];
    localStorage.setItem('nccu100-save', JSON.stringify(local));
  });
  await first.open();
  await first.click('登出');
  await first.reload('存檔並登出');
  const saved = files.get('100')?.raw;
  assert.ok(JSON.parse(JSON.parse(saved).slots['nccu100-save']).flags.includes(marker));
  await first.choices('用帳號繼續冒險', '訪客繼續冒險');
  assert.match(await first.page.locator('#saveLogin small').innerText(), /登入 Google，讀取雲端存檔/);
  assert.match(await first.page.locator('#go small').innerText(), /訪客存檔，不會同步到帳號/);
  await first.shot('returning');
  await first.page.setViewportSize({ width: 390, height: 844 });
  await first.choices('用帳號繼續冒險', '訪客繼續冒險');
  await first.shot('returning-mobile');
  const beforeLogin = calls.length;
  await first.authorize('100');
  await first.heading('接續雲端進度？');
  assert.doesNotMatch(await first.page.locator('#saveDialog').innerText(), /將訪客進度存入帳號|使用裝置上的帳號進度/);
  await first.click('取消');
  assert.ok(calls.slice(beforeLogin).every(c => ['SDK', 'GET'].includes(c.method)));
  const beforeGuest = calls.length;
  await first.page.locator('#go').click();
  await first.page.waitForFunction(() => __game.state.started);
  assert.ok(await first.page.evaluate(() => __game.state.flags.has('achv_guest_only')));
  assert.equal(await first.hasProgress(), false);
  assert.equal(calls.length, beforeGuest);
  assert.equal(files.get('100').raw, saved);
  await first.context.close();
  console.log('PASS 登出後桌機與手機分開兩個入口，登入先讀帳號，訪客只接續訪客存檔');

  const second = await device(browser, null);
  await second.choices('使用 Google 帳號登入', '訪客遊玩');
  assert.equal(await second.hasProgress(), false);
  assert.equal(await second.page.evaluate(() => localStorage.getItem('nccu100-save')), null);
  await second.authorize('100');
  await second.heading('接續雲端進度');
  await second.shot('continue');
  await second.click('確認接續進度');
  await second.heading('已連線 Google');
  await second.close();
  assert.ok(await second.hasProgress());
  await second.safeStorage();
  const beforeReload = calls.length;
  await second.reload();
  await second.choices('用帳號繼續冒險', '離線繼續帳號進度');
  await second.shot('reconnect');
  await second.page.locator('#intro .sv-help').getByRole('button', { name: '存檔管理' }).click();
  await second.click('登出');
  await second.heading('僅登出此裝置？');
  await second.close();
  assert.equal(calls.length, beforeReload, '重載後未授權，不應自動連線 Google');
  assert.ok(await second.hasProgress());
  await second.safeStorage();
  console.log('PASS 新瀏覽器使用相同帳號從雲端恢復故事、旗標與地圖');

  await second.authorize('200', true);
  await second.heading('請選擇原本的帳號');
  await second.close();
  assert.ok(await second.hasProgress());
  assert.ok(!files.has('200'));
  assert.equal(files.get('100').raw, saved);
  assert.deepEqual(calls.filter(c => c.account === '200').map(c => c.method + ' ' + c.path),
    ['GET /drive/v3/about'], '選錯帳號時應在讀取存檔前停止');
  await second.authorize('100', true);
  await second.heading('已連線 Google');
  await second.close();
  await second.safeStorage();
  console.log('PASS 拒絕錯誤帳號，重新連線正確帳號後不混入其他存檔');

  await second.open();
  await second.shot('manage');
  await second.click('刪除');
  await second.click('取消');
  assert.equal(files.get('100').raw, saved);
  await second.click('刪除');
  await second.click('確認刪除');
  await second.page.locator('#saveDialog .sv-empty').waitFor();
  assert.equal(JSON.parse(files.get('100').raw).history.length, 0);
  assert.ok(await second.hasProgress());
  console.log('PASS 取消刪除與單份刪除，保留目前進度');
  await second.click('登出');
  await second.reload('存檔並登出');
  await second.choices('用帳號繼續冒險', '訪客開始新冒險');
  assert.equal(await second.page.evaluate(() => localStorage.getItem('nccu100-save')), null);
  await second.shot('returning-no-guest');
  await second.authorize('100');
  await second.click('確認接續進度');
  await second.heading('已連線 Google');
  await second.close();
  assert.ok(await second.hasProgress());
  await second.open();
  console.log('PASS 沒有訪客存檔時明示從頭開始，重新登入可接續原帳號進度');
  await second.click('刪除此帳號的全部存檔');
  await second.reload('確認刪除');
  await second.choices('使用 Google 帳號登入', '訪客遊玩');
  assert.equal(await second.hasProgress(), false);
  assert.equal(files.size, 0);
  assert.equal(calls.filter(c => c.method === 'DELETE' && c.account === '100').length, 1);
  assert.ok(await second.page.evaluate(() => ![...Object.keys(localStorage), ...Object.keys(sessionStorage)]
    .some(key => key.startsWith('nccu100.drive.') && /\.(100|account)$/.test(key))), '刪除後的本機資料或登入狀態仍存在');
  await second.safeStorage();
  await second.context.close();
  assert.deepEqual(errors, []);
  console.log('PASS 刪除本機與模擬 Drive 的帳號存檔，全程未連線真實 Google 服務');
}

let browser;
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, args: [
    '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
  ] });
  if (production) await productionSmoke(browser);
  else await crossDeviceSmoke(browser);
} finally {
  if (errors.length) console.error(errors);
  await browser?.close();
  server.httpServer.close();
}
