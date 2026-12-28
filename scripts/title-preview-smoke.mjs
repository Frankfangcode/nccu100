// npm run build 後執行 node scripts/title-preview-smoke.mjs，--fail 模擬選單下載失敗，--mobile 測觸控，--shots 留圖。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

const fail = process.argv.includes('--fail');
const mobile = process.argv.includes('--mobile');
const shots = process.argv.includes('--shots');
const html = readFileSync('dist/index.html', 'utf8');
const entry = html.match(/<script\b[^>]*type="module"[^>]*src="([^"]+)"/)?.[1];
assert.ok(entry, '請先建置遊戲');
const assets = readdirSync('dist/assets').filter(file => file.endsWith('.js'));
const boot = readFileSync(new URL(entry, new URL('../dist/index.html', import.meta.url)), 'utf8');
const main = assets.find(file => file.startsWith('main-') && boot.includes(file));
const menu = assets.find(file => readFileSync('dist/assets/' + file, 'utf8').includes('saveLogin'));
assert.ok(menu, '找不到登入選單');

// 從 HTML 開始解析就逐幀檢查，避免只在下載停住的兩個時點檢查而漏掉交接閃現。
function watchTitle() {
  const audit = window.titleAudit = { frames: 0, covered: 0, first: null, issue: null };
  const visible = el => !!el?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  const sample = () => {
    if (!document.body) return requestAnimationFrame(sample);
    audit.frames++;
    const loading = document.body.classList.contains('loading');
    const loader = document.querySelector('body > #introLoading');
    const rect = loader?.getBoundingClientRect();
    const covered = visible(loader) && rect.left <= 0 && rect.top <= 0 &&
      rect.right >= innerWidth - 1 && rect.bottom >= innerHeight - 1;
    if (covered) audit.covered++;
    const card = document.querySelector('#intro .card');
    const go = document.getElementById('go');
    const login = document.getElementById('saveLogin');
    const record = note => {
      audit.issue ??= { note, frame: audit.frames, loading, covered, text: visible(card) ? card.innerText : '' };
    };
    if (loading || !audit.covered || visible(loader)) {
      if (visible(card) || [...document.querySelectorAll('#intro button, #intro a, #hud button, #jump')].some(visible)) {
        record('載入完成前露出選單');
      }
      if (loading && !covered && document.readyState !== 'loading') record('載入畫面未覆蓋視窗');
    }
    if (visible(document.querySelector('#intro .howto')) ||
        (visible(card) && /PRESS\s+START|^(開始冒險|繼續冒險|暫時遊玩（不存檔）|載入中)$/im.test(card.innerText))) {
      record('出現舊入口');
    }
    if (visible(go) && !audit.first) {
      audit.first = {
        label: go.querySelector('.ready')?.innerText,
        login: visible(login) && login.querySelector('strong')?.innerText,
        ready: !loading && !!loader?.hidden && card?.hidden === false,
      };
    }
    if (!audit.done) requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}

async function checkAudit(page, ready = false) {
  const audit = await page.evaluate(() => new Promise(done => requestAnimationFrame(() => done(window.titleAudit))));
  assert.ok(audit.covered > 0, '未記錄到全畫面載入層');
  assert.equal(audit.issue, null, JSON.stringify(audit.issue));
  assert.deepEqual(audit.first, ready ? { label: '訪客遊玩', login: '使用 Google 帳號登入', ready: true } : null);
}

async function checkLoading(page, stage, failed = false) {
  const loader = page.locator('body > #introLoading');
  await loader.waitFor();
  if (!failed) {
    await loader.locator('.chase').waitFor();
    assert.equal(await loader.locator('.runner').count(), 2);
    assert.equal(await loader.locator('.dots i').count(), 3);
    assert.ok((await loader.locator('.load-caption span').innerText()).trim());
  }
  const visible = await page.locator('#go:visible, .howto:visible, #bzGo:visible, #newGame:visible, #saveLogin:visible').count();
  assert.equal(visible, 0, stage + '不應出現舊選單或可操作的按鈕');
  await checkAudit(page);
}

async function checkChase(page) {
  // 主程式尚未下載也要能跑。只比較姿勢有沒有改變，不假設測試機的幀率。
  const moving = '#introLoading .runner .leg, #introLoading .dots i';
  const before = await page.locator(moving).evaluateAll(parts => parts.map(p => getComputedStyle(p).transform));
  assert.equal(before.length, 7);
  await page.waitForFunction(({ moving, before }) => {
    const parts = [...document.querySelectorAll(moving)];
    return parts.slice(0, 4).every((p, i) => getComputedStyle(p).transform !== before[i]) &&
      parts.slice(4).some((p, i) => getComputedStyle(p).transform !== before[4 + i]);
  }, { moving, before }, { timeout: 5000 });
}

async function checkOrbit(page) {
  // 只採計主場景以遊戲相機實際畫出的不同位置，不以影格率為門檻。
  await page.evaluate(() => {
    const { scene, camera } = window.__game;
    const original = scene.onAfterRender;
    const samples = window.titleSamples = [];
    scene.onAfterRender = function (renderer, world, view) {
      original?.apply(this, arguments);
      if (view !== camera || __game.state.started) return;
      if (samples.every(p => p.distanceTo(view.position) > 0.00001)) samples.push(view.position.clone());
      if (samples.length === 3) scene.onAfterRender = original;
    };
  });
  await page.waitForFunction(() => window.titleSamples.length === 3);
}

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const origin = server.resolvedUrls.local[0];
// 入口分離時讓 boot 正常下載，攔停它實際要求的遊戲主程式。
const mainUrl = new URL(main ? 'assets/' + main : entry, origin).href;
const menuUrl = new URL('assets/' + menu, origin).href;
const mainGate = Promise.withResolvers(), menuGate = Promise.withResolvers(), fontsGate = Promise.withResolvers();
let browser;
try {
  assert.notEqual(mainUrl, menuUrl, '主程式與選單必須能分別攔截');
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1024, height: 700 },
    hasTouch: mobile, isMobile: mobile, reducedMotion: 'no-preference',
  });
  const press = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click();
  const shot = stage => shots && page.screenshot({
    path: 'test-results/cloud-save/title-' + (mobile ? 'mobile' : 'desktop') + '-' + stage + '.png',
  });
  page.setDefaultTimeout(120000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(watchTitle);
  await page.route('**/*', async route => {
    const url = route.request().url();
    // 外部字型的樣式表就算遲遲沒回應，也要能進動畫、切換選單。
    if (url.startsWith('https://fonts.googleapis.com/')) await fontsGate.promise;
    if (!url.startsWith(origin)) return route.abort('blockedbyclient');
    if (url === mainUrl) await mainGate.promise;
    if (url === menuUrl) {
      await menuGate.promise;
      if (fail) return route.abort('failed');
    }
    return route.continue();
  });

  await Promise.all([page.waitForRequest(mainUrl), page.goto(origin + '?savePreview=1&debug', { waitUntil: 'commit' })]);
  await page.waitForFunction(() => document.readyState !== 'loading');
  await checkLoading(page, '主程式下載中');
  await checkChase(page);
  if (shots) {
    // 截圖工具會自行等候所有字型。無截圖的測試則讓字型一路等到選單可用。
    fontsGate.resolve();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.querySelector('#introLoading').getAnimations({ subtree: true })
      .every(animation => animation.playState === 'paused'));
    await page.evaluate(() => {
      for (const a of document.querySelector('#introLoading').getAnimations({ subtree: true })) a.currentTime = 0;
    });
    await shot('loading');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  const menuRequest = page.waitForRequest(menuUrl);
  mainGate.resolve();
  await menuRequest;
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  await checkLoading(page, '選單下載中');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => __game.state.started), false);
  menuGate.resolve();

  if (fail) {
    const retry = page.locator('#introLoading a');
    await retry.waitFor();
    assert.equal(await retry.innerText(), '重新載入');
    await checkLoading(page, '選單下載失敗', true);
  } else {
    await page.locator('#saveLogin').waitFor();
    await page.locator('#go').waitFor();
    assert.equal(await page.locator('#intro .sv-friend, #intro img[alt="小穿"]').count(), 0);
    assert.equal(await page.locator('#introLoading').isVisible(), false);
    await checkAudit(page, true);
    await checkOrbit(page);
    await shot('ready');
    await checkAudit(page, true);
    await page.evaluate(() => { window.titleAudit.done = true; });
    if (mobile) {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: 844, height: 390 });
      const frame = await page.evaluate(() => __game.renderer.info.render.frame);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(last => __game.renderer.info.render.frame > last, frame);
      await page.waitForFunction(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
      const pos = await page.evaluate(() => __game.camera.position.toArray());
      await page.evaluate(() => new Promise(done => {
        let n = 12;
        function step() { if (--n) requestAnimationFrame(step); else done(); }
        requestAnimationFrame(step);
      }));
      assert.deepEqual(await page.evaluate(() => __game.camera.position.toArray()), pos);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await checkOrbit(page);
    }
    await press('#saveLogin');
    await page.locator('#saveDialog').getByRole('button', { name: '模擬帳號 A' }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#saveDialog').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => __game.state.started), false);
    await press('#go');
    await page.waitForFunction(() => __game.state.started && !__game.state.bzBoothBrowsing);
  }
  assert.deepEqual(errors, []);
  console.log(fail ? 'PASS 選單失敗時保持隱藏並提供重新載入' : 'PASS 分段載入、首頁鏡頭移動、登入視窗與訪客啟動');
} finally {
  fontsGate.resolve();
  mainGate.resolve();
  menuGate.resolve();
  await browser?.close();
  server.httpServer.close();
}
