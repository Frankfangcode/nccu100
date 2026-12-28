/**
 * 支線的端到端驗收：照 lines/<代號>/line.json 的步驟，把一條線從頭玩到尾。資料驅動，加了新支線不用改這裡。
 *
 *   node scripts/culture-lines-smoke.mjs --line life              一條線，電腦大小
 *     --line life,eco 或 --line all                               好幾條
 *     --size port,small,land,desk                                 手機直式 390×844、小手機 360×640、手機橫式 844×390、電腦 1280×720；可以寫好幾個
 *     --step bed                                                  從這一步開始（前面的旗標直接補上）；--until desk 做完這一步就停
 *     --shots                                                     每一步、玩法的每個階段都截圖
 *     --walk                                                      不瞬間移動，照著目標卡的箭頭真的走過去（慢，換地圖的時候還是用跳的）
 *     --keys                                                      玩法只用鍵盤玩
 *   CULTURE_BASE=http://127.0.0.1:5500/   直接跑開發伺服器，不用先打包；不寫就用 dist/（先 npm run build）
 *   CULTURE_BROWSER=/usr/bin/google-chrome 指定瀏覽器；CULTURE_SHOTS=<資料夾> 截圖放哪裡（預設 test-results/culture-lines/）
 *
 * 每一步都檢查：帶路指得到、互動鍵是它、旗標立刻存好、玩完沒有東西卡住、玩法版面沒有超出或蓋住。
 * 途中（找東西找到一半，沒有的話就是最後）會重新整理一次，看進度還在不在。最後看手帳、重看卷宗。
 * 玩法用 culture-play.mjs 玩；這條線自己的玩法（plays），請在 lines/<代號>/smoke.mjs 匯出按法：export const plays = { 種類: async (g, spec, look) => { … } }，
 * 要用的 tap 等工具從 '../../../../../scripts/culture-play.mjs' 匯入。smoke.mjs 不會打包進遊戲。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { closeJournal, openJournalTab } from './journal-helpers.mjs';
import { addActivities, addPlays, checkLayout, closeCase, openName, playActivity, tap } from './culture-play.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = process.env.CULTURE_DIST || path.join(root, 'dist'), out = process.env.CULTURE_SHOTS || path.join(root, 'test-results/culture-lines');
const dir = process.env.CULTURE_LINES || path.join(root, 'src/systems/culture/lines'), json = f => JSON.parse(fs.readFileSync(f, 'utf8')), content = name => json(path.join(root, `src/content/${name}.json`));
const args = process.argv.slice(2), opt = name => { const i = args.indexOf(`--${name}`); return i < 0 ? '' : args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true; };
const SIZES = { port: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, small: { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }, land: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, desk: { viewport: { width: 1280, height: 720 } } };
const KEY = 'nccu100-save', FLOORS = /^dah-hsian/;
let browser, current = [], base = process.env.CULTURE_BASE || '';

/* ---------- 讀一條線 ---------- */
const main = { id: 'main', meta: { id: 'main', title: '失落的百年記憶', main: true }, chapters: content('culture-quests').chapters, places: content('culture-places').places, npcs: content('culture-npcs'), activities: {} };
const ids = () => fs.readdirSync(dir).filter(id => fs.existsSync(path.join(dir, id, 'line.json')));
function readLine(id) { if (id === 'main') return main; const l = json(path.join(dir, id, 'line.json')); return { id, meta: json(path.join(dir, id, 'meta.json')), ...l, places: { ...main.places, ...l.places } }; }
const flagOf = (c, s) => s.flag || (s.kind === 'map' ? '' : `culture_${c.id}_${s.id}`), itemFlag = (c, s, it) => `${flagOf(c, s)}_${it.id}`;

/* ---------- 開遊戲 ---------- */
const draw = (g, on) => g.page.evaluate(on => {   // 不送進顯示卡，遊戲照跑；沒有顯示卡的機器才跑得到正常速度
  // 只略過遊戲主畫面那一次（和它後面同一口氣做的後製）；卡片、玩法裡的小照片是另外畫的，要真的畫，不然會洗成全黑
  const R = window.__game.renderer, eye = window.__game.camera; R.realRender ||= R.render; let skip = false;
  R.render = on ? R.realRender : (scene, cam, ...more) => { if (cam === eye) { skip = true; queueMicrotask(() => { skip = false; }); } if (!skip) R.realRender.call(R, scene, cam, ...more); };
}, on);
const frames = (g, n) => g.page.evaluate(n => new Promise(done => { const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : done()); tick(); }), n);
async function start(line, size, flags) {
  const options = SIZES[size], context = await browser.newContext(options), page = await context.newPage(), errors = [];
  page.setDefaultTimeout(60000); page.on('pageerror', e => errors.push(String(e.stack || e).slice(0, 600))); page.on('console', m => { const t = m.text(), other = t.match(/任務線 ([a-z]+) /)?.[1]; if (/\[culture\]/.test(t) && (!other || other === line.id)) errors.push(t.slice(0, 600)); });   // 開發伺服器上，別條線寫到一半會載不進來，不算這條線的錯
  await page.addInitScript(() => { const hide = () => { const s = document.createElement('style'); s.textContent = 'vite-error-overlay{display:none!important}'; document.documentElement.append(s); }; if (document.documentElement) hide(); else addEventListener('DOMContentLoaded', hide); });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify({ v: 1, haveMap: true, haveBadge: false, stories: [], flags: ['missionaryMet', ...flags], spot: null })]);   // 四維道的學生傳教士每個存檔會主動來搭訕一次，跟支線無關，測試裡當作已經聊過
  current = errors;
  const g = { page, context, errors, touch: !!options.hasTouch, keys: !!opt('keys'), line, size, shots: 0 };
  await page.goto(base + '?debug&smoke', { waitUntil: 'domcontentloaded' }); await boot(g); return g;
}
async function boot(g) {
  await g.page.waitForFunction(() => window.__game && !document.body.classList.contains('loading'), null, { timeout: 240000 }); await draw(g, false);
  await g.page.locator('#go').click(); await g.page.waitForFunction(() => window.__game.state.started && !window.__game.state.busy); await g.page.waitForTimeout(500);
}
async function reload(g) { await saved(g); await g.page.reload({ waitUntil: 'domcontentloaded' }); await boot(g); await loaded(g); }
const loaded = (g, ms = 60000) => g.page.waitForFunction(id => window.__culture.lines().find(l => l.id === id)?.ready, g.line.id, { timeout: ms }).catch(() => assert.fail(`任務線 ${g.line.id} 沒有下載`));
const saved = g => g.page.evaluate(k => { window.dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem(k)).flags; }, KEY);
const progress = g => g.page.evaluate(() => { const c = window.__culture.progress(); return { tracked: c.tracked, chapters: c.chapters, cards: c.cards.map(x => [x.id, x.state]) }; });
const chapterNow = async (g, id) => (await progress(g)).chapters.find(c => c.id === id);
async function shot(g, name) {
  if (!opt('shots')) return; await g.page.waitForFunction(() => !window.__culture?.building(), null, { timeout: 20000 }).catch(() => {}); await g.page.waitForTimeout(350);   // 道具是分幾幀蓋的，蓋完再拍
  await draw(g, true); await frames(g, 3); await draw(g, false);
  const at = path.join(out, g.line.id); fs.mkdirSync(at, { recursive: true }); await g.page.screenshot({ path: path.join(at, `${g.size}-${String(++g.shots).padStart(2, '0')}-${name.replace(/[^\p{L}\p{N}-]/gu, '')}.png`) });
}
const layout = [];
/** 等卡片飛完再量位置；一直重複的動畫不等 */
const still = g => g.page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity), null, { timeout: 2500 }).catch(() => {});
const looker = (g, at) => async stage => { await shot(g, `${at}-${stage}`); if (!await openName(g)) return; await still(g); await checkLayout(g, `${g.line.id} ${g.size} ${at}／${stage}`).catch(e => { if (e.actual) layout.push(`${at}／${stage}：${e.actual}`); }); };   // 畫面剛好收掉就不算

/** 沒有任何鎖留著 */
async function assertFree(g, note) {
  await g.page.waitForFunction(() => !window.__game.state.busy && !window.__culture.isRunning() && !document.getElementById('culture-sheet'), null, { timeout: 15000 }).catch(() => assert.fail(`${note} 之後一直停在忙碌中，或玩法畫面沒有收乾淨`));
  const lock = await g.page.evaluate(() => ({ booth: !!window.__game.state.bzBoothBrowsing, view: window.__game.state.viewCam ?? null, dlg: document.getElementById('dlg').hidden, open: document.querySelectorAll('dialog[open]').length, inert: [...document.body.children].filter(n => n.inert).length }));
  assert.deepEqual(lock, { booth: false, view: null, dlg: true, open: 0, inert: 0 }, `${note} 之後有東西沒關好`);
}

/* ---------- 移動 ---------- */
async function toRoom(g, room) {
  for (let i = 0; i < 4; i++) {
    const now = await g.page.evaluate(() => window.__game.state.room || null); if (now === (room || null)) return;
    await g.page.evaluate(r => { const G = window.__game; if (r) G.enterRoom(r); else G.exitRoom(); }, room);
    await g.page.waitForFunction(now => !window.__game.state.busy && (window.__game.state.room || null) !== now, now);
  }
  assert.fail(`進不去 ${room}`);
}
/** 帶路算得出一條走得到的路（同一張地圖、不是好幾層樓的達賢） */
async function reachable(g, placeId) {
  const p = g.line.places[placeId]; if (FLOORS.test(p.room || '')) return;
  await g.page.waitForFunction(() => { const c = window.__culture; return !c.guide() || /就在|樓上|樓下/.test(c.guide().line) || c.nav().ready; }, null, { timeout: 12000 })
    .catch(async () => assert.fail(`帶路算不出怎麼走到 ${placeId}（被圍住了，或從這裡走不到）：${JSON.stringify(await g.page.evaluate(() => ({ at: window.__game.pos.toArray().map(v => +v.toFixed(1)), room: window.__game.state.room, guide: window.__culture.guide() })))}`));
}
const isNear = id => { const n = window.__game.state.near; return !!n && !document.getElementById('act').hidden && (n.id === 'culture-' + id || n === window.__culture.npcAt(id)?.spot); };
/** 照目標卡的箭頭走到互動鍵出現為止；電腦按鍵，手機推搖桿 */
const WALK = ([id, touch, src]) => new Promise(done => {
  const near = eval(`(${src})`), RING = '↑↗→↘↓↙←↖', S = window.__game.state, P = window.__game.pos, held = new Set(), stick = document.getElementById('stick'), t0 = S.time; let down = false, last = P.clone(), lt = t0, dodge = 0, side = 1, stuck = 0;
  const key = (c, on) => { if (on === held.has(c)) return; if (on) held.add(c); else held.delete(c); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  const finger = (type, x = 0, y = 0) => stick.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
  const push = (s, f, fast) => {
    if (!touch) { key('KeyW', f > .38); key('KeyS', f < -.38); key('KeyD', s > .38); key('KeyA', s < -.38); key('ShiftLeft', fast); return; }
    const b = stick.getBoundingClientRect(), far = fast ? 60 : 36; finger(down ? 'pointermove' : 'pointerdown', b.left + b.width / 2 + s * far, b.top + b.height / 2 - f * far); down = true;
  };
  const end = why => { [...held].forEach(c => key(c, false)); if (down) finger('pointerup'); done({ why, sec: +(S.time - t0).toFixed(1), at: [P.x, P.y, P.z].map(v => +v.toFixed(1)), line: window.__culture.guide()?.line, act: document.getElementById('actText').textContent }); };
  const tick = () => {
    if (near(id)) return end('走到'); if (S.time - t0 > 120) return end('逾時');
    if (S.time - lt > 1.5) { if (P.distanceTo(last) < .4) { if (++stuck > 5) return end('卡住'); side = -side; dodge = S.time + .6; } last = P.clone(); lt = S.time; }
    const line = window.__culture.guide()?.line || '', a = RING.indexOf((line.match(/[↑↗→↘↓↙←↖]/) || ['x'])[0]), left = +(line.match(/(\d+) 公尺/) || [0, 0])[1], s = a < 0 ? 0 : Math.sin(a * Math.PI / 4), f = a < 0 ? 0 : Math.cos(a * Math.PI / 4);
    if (S.time < dodge) push(f * side, -s * side, false); else push(s, f, left > 5); requestAnimationFrame(tick);
  }; tick();
});
async function walkTo(g, placeId) { const r = await g.page.evaluate(WALK, [placeId, g.touch, String(isNear)]); assert.equal(r.why, '走到', `照著箭頭走不到 ${placeId}：${JSON.stringify(r)}`); console.log(`      走到 ${placeId}：${r.sec} 秒`); }
/** 站到地點旁邊，等互動鍵變成它。aimed：目標卡正指著它，先確認帶路算得出來 */
async function goTo(g, placeId, aimed) {
  const p = g.line.places[placeId]; assert.ok(p, `沒有地點 ${placeId}`); await toRoom(g, p.room || null);
  await g.page.waitForFunction(id => window.__culture.npcAt(id) || window.__game.spots.some(s => s.id === 'culture-' + id), placeId, { timeout: 15000 }).catch(() => assert.fail(`${placeId} 沒有互動點，也沒有人物`));
  if (aimed) await reachable(g, placeId);
  if (aimed && opt('walk') && !FLOORS.test(p.room || '')) await walkTo(g, placeId);
  else for (const [turn, far] of [[0, 1.3], [0.7, 1], [-0.7, 1], [0, 0.8], [Math.PI, 1]]) {   // 站到人物正前方；旁邊剛好有路人比較近，就換個位置站
    await g.page.evaluate(([id, p, turn, far]) => {
      const G = window.__game, n = window.__culture.npcAt(id), a = n ? n.g.rotation.y + turn : 0, x = n ? n.g.position.x + Math.sin(a) * far : p.x, z = n ? n.g.position.z + Math.cos(a) * far : p.z;
      if (Number.isFinite(p.y)) G.pos.y = p.y; G.teleport(x, z); if (Number.isFinite(p.y) && Math.abs(G.pos.y - p.y) > 1) G.pos.y = p.y;
    }, [placeId, p, turn, far]);
    if (await g.page.waitForFunction(isNear, placeId, { timeout: 2500 }).then(() => true, () => false)) break;
  }
  await g.page.waitForFunction(isNear, placeId, { timeout: 12000 }).catch(async () => assert.fail(`站在 ${placeId} 旁邊，互動鍵不是它：${JSON.stringify(await g.page.evaluate(id => { const G = window.__game, s = G.state.near, n = window.__culture.npcAt(id); return { at: G.pos.toArray().map(v => +v.toFixed(1)), near: s && [s.id || '', s.label, s.x, s.z], npc: n && [n.g.position.x, n.g.position.y, n.g.position.z, n.state, n.g.visible], offer: window.__culture.offerAt(id) }; }, placeId))}`));
}

/** 走到了，附近該有的道具都要蓋好。步驟不等道具，所以道具不見了步驟照樣會過，要另外看 */
async function dressed(g, at) {
  // 瞬間移動之後，要等下一次半秒檢查才會把剛進到範圍的道具排進去，所以等到一件都不缺為止
  await g.page.waitForFunction(() => !window.__culture.building() && !window.__culture.missing().length, null, { timeout: 12000 }).catch(() => {}); const gone = await g.page.evaluate(() => window.__culture.missing()); assert.deepEqual(gone, [], `${at}：這些道具應該看得到，卻沒有蓋出來`);
}

/* ---------- 對話與玩法 ---------- */
const press = g => (g.touch ? tap(g, '#act') : g.page.keyboard.press('e')), shown = (g, s) => g.page.locator(s).first().isVisible();
/** 把對話看完；停在選項或玩法畫面就回來 */
async function readAll(g, at) {
  for (let i = 0; i < 160; i++) {
    if (await shown(g, '#dlg')) { if (at) { await shot(g, `${at}-對話`); at = ''; } await tap({ ...g, keys: false }, '#dlg', { timeout: 5000 }).catch(() => {}); await g.page.waitForTimeout(40); continue; }
    if (await shown(g, '#choice') || await openName(g)) return;
    if (!await g.page.evaluate(() => window.__culture.isRunning() || window.__game.state.busy)) return;
    await g.page.waitForTimeout(80);
  }
  throw Error('對話一直沒有結束');
}
/** 按互動鍵。人物開口之前鏡頭會先移到旁邊（systems/culture/stage.js），要截圖時那一段得真的畫 */
async function act(g) {
  if (!opt('shots')) return press(g);
  await draw(g, true); await press(g); await g.page.waitForFunction(() => window.__game.state.busy || !document.getElementById('dlg').hidden || document.querySelector('#choice, #culture-sheet'), null, { timeout: 30000 }).catch(() => {}); await draw(g, false);
}
/** 走過去、說話、有選項就答應、有玩法就玩完 */
async function visit(g, placeId, { at, choice, activity, aimed = true }) {
  await goTo(g, placeId, aimed); await dressed(g, at); await shot(g, `${at}-走到`); await act(g); await readAll(g, at);
  if (choice !== undefined) { const b = g.page.locator('#choice button').nth(choice); await b.waitFor(); await shot(g, `${at}-選項`); await tap({ ...g, keys: false }, b); await readAll(g); }
  // 機器很忙、下載超過三秒的時候，遊戲會請玩家等一下再按一次（runner.js）
  for (let i = 0; activity && i < 12 && !await openName(g) && !await g.page.evaluate(() => window.__culture.isRunning()); i++) { console.log('      還在下載，再按一次'); await g.page.waitForTimeout(2500); await act(g); await readAll(g); }
  if (activity) { await playActivity(g, activity, { look: looker(g, at) }); await readAll(g); }
}
async function doStep(g, c, s, middle) {
  const at = s.id, before = await chapterNow(g, c.id), now = before.steps.find(x => x.id === s.id), flag = flagOf(c, s); if (now.done) { console.log(`    ${at} 已經算做過，跳過`); return; }
  assert.equal(before.current, s.id, `${at} 還輪不到`); if (s.kind === 'map') return;
  if (s.kind === 'find') {
    const need = s.need ?? s.items.length; let n = now.count;
    for (const it of s.items) {
      if (n >= need) break; if (now.items.find(x => x.id === it.id).got) continue;
      if (s.place) { await toRoom(g, g.line.places[s.place].room || null); await reachable(g, s.place); }
      await visit(g, it.place, { at: `${at}-${it.id}`, activity: it.activity, aimed: false }); if (++n >= need) break;
      await assertFree(g, `${at}/${it.id}`); assert.ok((await saved(g)).includes(itemFlag(c, s, it)), `${itemFlag(c, s, it)} 沒有記下來`);
      if (middle.once) { middle.once = false; await reload(g); }   // 找到一半重新整理
      const back = (await chapterNow(g, c.id)).steps.find(x => x.id === s.id); assert.deepEqual([back.count, back.current], [n, true], `${at} 找到第 ${n} 樣之後，進度不對`);
    }
  } else await visit(g, s.place, { at, activity: s.activity, choice: s.choices ? s.choices.accept ?? 0 : undefined });
  if (s.closing && !await openName(g) && !await g.page.evaluate(() => window.__culture.isRunning())) { await openJournalTab(g.page, 'quest'); await tap({ ...g, keys: false }, g.page.getByRole('button', { name: `看「${c.title}」的卷宗` })); }   // 卷宗還在下載：從手帳看
  if (s.closing) await closeCase(g, { look: looker(g, `${at}-卷宗`) });
  if (s.achieve) { const ok = g.page.locator('#achv.on button'); await ok.waitFor({ timeout: 15000 }); await shot(g, `${at}-成就`); await tap({ ...g, keys: false }, ok); }   // 做完拿到成就的，把那張卡片收起來
  await assertFree(g, at); assert.ok((await saved(g)).includes(flag), `${flag} 沒有記下來`);
}

/* ---------- 一條線從頭到尾 ---------- */
const known = new Set();
async function run(id, size) {
  const line = readLine(id), all = line.chapters.flatMap(c => c.steps.map(s => ({ c, s }))), from = opt('step') ? all.findIndex(x => x.s.id === opt('step')) : 0, to = opt('until') ? all.findIndex(x => x.s.id === opt('until')) : all.length - 1; assert.ok(from >= 0 && to >= from, '沒有這一步');
  const flags = all.slice(0, from).flatMap(({ c, s }) => [flagOf(c, s), ...(s.items || []).map(it => itemFlag(c, s, it))]).filter(Boolean), g = await start(line, size, flags), own = path.join(dir, id, 'smoke.mjs'), middle = { once: size === sizes[0] };   // 好幾種大小一起跑，重新整理只試一次
  if (!known.has(id)) { known.add(id); addActivities(line.activities); if (fs.existsSync(own)) addPlays((await import(own)).plays); }
  if (!flags.length && !line.meta.main) {   // 還沒接：走到起點附近才下載，那裡看得到藍色的「！」
    const s = line.meta.start; await toRoom(g, s.room || null); await g.page.evaluate(s => { if (Number.isFinite(s.y)) window.__game.pos.y = s.y; window.__game.teleport(s.x + 3, s.z + 8); window.__game.state.yaw = Math.atan2(3, 8); }, s); await loaded(g); await g.page.waitForTimeout(600);
    assert.ok((await g.page.evaluate(() => window.__culture.hintInfo())).list.length, '起點沒有藍色的「！」'); await shot(g, '起點');
    // 從手帳按「去看看」：還沒接也會帶路到起點
    await openJournalTab(g.page, 'quest'); await tap({ ...g, keys: false }, g.page.locator(`.j-line[data-line="${id}"] .j-side`)); await g.page.waitForFunction(id => !document.getElementById('journal').open && window.__culture.progress().tracked?.chapterId === id, id, { timeout: 15000 }).catch(() => assert.fail('手帳的「去看看」沒有開始帶路'));
  } else await loaded(g);
  for (const { c, s } of all.slice(from, to + 1)) { const t = Date.now(); await doStep(g, c, s, middle); console.log(`    ${c.id}/${s.id}（${Math.round((Date.now() - t) / 1000)} 秒）`); }
  if (to === all.length - 1) {
    const c = line.chapters.at(-1); assert.equal((await chapterNow(g, c.id)).status, 'done'); for (const card of line.cards || []) assert.equal((await progress(g)).cards.find(([x]) => x === card.id)[1], 'deep', `${card.id} 還沒有完整內容`);
    // 手帳：完成的支線可以重看卷宗，圖鑑收進這條線的卡片
    await openJournalTab(g.page, 'collection'); await g.page.evaluate(() => [...document.querySelectorAll('.j-atlas h5, .j-atlas')].at(-1).scrollIntoView());
    await g.page.waitForFunction(() => [...document.querySelectorAll('.j-plate.got .cu-photo')].every(n => n.matches('.on, .blank')), null, { timeout: 20000 }).catch(() => {}); await g.page.waitForTimeout(1500); await shot(g, '圖鑑'); const atlas = await g.page.locator('#journal-page-collection').innerText(); for (const card of line.cards || []) assert.ok(atlas.includes(card.title), `圖鑑裡沒有「${card.title}」`);
    await openJournalTab(g.page, 'quest'); await shot(g, '手帳'); await tap({ ...g, keys: false }, g.page.getByRole('button', { name: `看「${c.title}」的卷宗` })); await closeCase(g); await assertFree(g, '重看卷宗');
    await closeJournal(g.page); if (middle.once) { await reload(g); assert.equal((await chapterNow(g, c.id)).status, 'done', '重新整理之後不是完成'); }   // 找東西的時候試過就不用再試
  }
  assert.deepEqual(g.errors, [], '遊戲有錯誤訊息'); await g.context.close();
}

/* ---------- 執行 ---------- */
const lines = opt('line') === 'all' || !opt('line') ? ids() : String(opt('line')).split(','), sizes = opt('size') ? String(opt('size')).split(',') : ['desk'];
if (args.includes('--list')) { for (const id of ids()) console.log(id, readLine(id).chapters[0].steps.map(s => s.id).join(' ')); process.exit(0); }
let server;
if (!base) {
  const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', wasm: 'application/wasm', mp3: 'audio/mpeg' };
  server = http.createServer((req, res) => {
    let file = path.join(dist, decodeURIComponent(req.url.split('?')[0])); if (file.endsWith('/')) file += 'index.html'; if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.setHeader('Content-Type', MIME[file.split('.').pop()] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
  }).listen(0, '127.0.0.1');
  await new Promise(r => server.on('listening', r)); base = `http://127.0.0.1:${server.address().port}/`;
}
browser = await chromium.launch({ executablePath: process.env.CULTURE_BROWSER || undefined, channel: process.env.PLAYWRIGHT_CHANNEL || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const failures = [];
for (const id of lines) for (const size of sizes) {
  const t = Date.now(), took = () => `${Math.round((Date.now() - t) / 1000)} 秒`; console.log(`${id}（${size}）`); layout.length = 0;
  try { await run(id, size); console.log(`走完了： ${id}（${size}，${took()}）`); }
  catch (error) {
    failures.push(`${id}（${size}）`); console.error(`失敗： ${id}（${size}，${took()}）\n`, error.stack || error); if (current.length) console.error(`遊戲裡的錯誤訊息：\n  ${current.join('\n  ')}`);
    for (const c of browser.contexts()) {
      try { const g = { page: c.pages()[0] }, at = path.join(out, `failure-${id}-${size}.png`); await draw(g, true); await frames(g, 4); await draw(g, false); fs.mkdirSync(out, { recursive: true }); await g.page.screenshot({ path: at }); console.error(`當時的畫面：${at}`); } catch { /* 畫面已關 */ }
      await c.close();
    }
  }
  if (layout.length) { failures.push(`${id}（${size}）的版面`); console.error(`版面有問題：\n  ${layout.join('\n  ')}`); }
}
await browser.close(); server?.close();
if (failures.length) { console.error(`失敗 ${failures.length} 個：${failures.join('、')}`); process.exit(1); }
console.log('支線驗收通過 ✓（模擬觸控，仍需真機確認）');
