/**
 * 百年主線《失落的百年記憶》的端到端驗收：用玩家真的會按的按鈕，從序章玩到百年展。
 * 先 npm run build，再執行（可以只跑名稱符合的情境，用逗號分開；--list 只列名稱）：
 *   PLAYWRIGHT_CHANNEL=chrome node scripts/culture-smoke.mjs [情境名稱]
 *   CULTURE_DIST=<資料夾> 可以指定別的打包結果；截圖在 test-results/culture/。
 *
 * 大部分情境直接移動到目標旁邊，再用互動鍵完成；「走路」和「整條走完」從頭到尾都用方向鍵或搖桿走，不跳關。
 * CULTURE_FILM=1 會把「整條走完」的每一步拍下來，存在截圖資料夾的 film/（list.txt 可以直接給 ffmpeg 接成影片）。
 * 平常不畫 3D（模擬、碰撞、按鍵照常），只在截圖時畫幾幀：沒有顯示卡的機器才跑得到正常速度。
 * 這是模擬觸控與軟體繪圖，不能代替真機。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { closeJournal, openJournalTab } from './journal-helpers.mjs';
import { cancelActivity, caseOpen, checkLayout, closeCase, openName, playActivity, tap, waitSheet } from './culture-play.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = process.env.CULTURE_DIST || path.join(root, 'dist');
const out = process.env.CULTURE_SHOTS || path.join(root, 'test-results/culture'); fs.mkdirSync(out, { recursive: true });
const load = name => JSON.parse(fs.readFileSync(path.join(root, `src/content/${name}.json`), 'utf8'));
const { chapters, rumor } = load('culture-quests'), { places } = load('culture-places'), stories = load('stories').stories.map(s => s.id);
const PORT = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, LAND = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true };
const SMALL = { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true }, DESK = { viewport: { width: 1280, height: 720 } };
const KEY = 'nccu100-save', FIELDS = ['v', 't', 'haveMap', 'haveBadge', 'haveLetter', 'dogTalked', 'isEagle', 'wenzCaught', 'stories', 'flags', 'spot'].sort();
let browser, base;

/* ---------- 進度的捷徑 ---------- */
const save = (o = {}) => ({ v: 1, haveMap: false, haveBadge: false, stories: [], flags: [], spot: null, ...o });
/** 到某一步為止都做完的旗標，例如 upTo('m02', 'creek') 包含 m00、m01 與 m02 前兩步 */
function upTo(chapter, step) {
  const flags = [];
  for (const c of chapters) for (const s of c.steps) { if (s.flag) flags.push(s.flag); if (c.id === chapter && s.id === step) return flags; }
  throw Error(`沒有 ${chapter}/${step}`);
}
const chapterOf = id => chapters.find(c => c.id === id);
const only = (chapter, step) => chapterOf(chapter).steps.find(s => s.id === step);

/* ---------- 開遊戲 ---------- */
/** 畫不畫 3D。關掉只是不送進顯示卡，遊戲本身照跑 */
const draw = (g, on) => g.page.evaluate(on => {
  // 只略過遊戲主畫面那一次（和它後面同一口氣做的後製）；卡片、玩法裡的小照片是另外畫的，要真的畫，不然會洗成全黑
  const R = window.__game.renderer, eye = window.__game.camera; R.realRender ||= R.render; let skip = false;
  R.render = on ? R.realRender : (scene, cam, ...more) => { if (cam === eye) { skip = true; queueMicrotask(() => { skip = false; }); } if (!skip) R.realRender.call(R, scene, cam, ...more); };
}, on);
const frames = (g, n) => g.page.evaluate(n => new Promise(done => { const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : done()); tick(); }), n);

/**
 * 在頁面裡走路：window.__go(aim, …) 每一幀問 aim() 要往哪裡走。aim 回傳 [往右, 往前, 要不要跑]，或回傳字串表示走完了。
 * 觸控裝置推左下角的搖桿，電腦按 W、A、S、D 與 Shift。頂到東西就跟真人一樣往旁邊讓一步，並記下地點。
 */
const WALKER = touch => {
  const held = new Set(), stick = () => document.getElementById('stick'); let down = false;
  const key = (c, on) => { if (on === held.has(c)) return; if (on) held.add(c); else held.delete(c); window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c, bubbles: true })); };
  const finger = (type, x = 0, y = 0) => stick().dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, bubbles: true }));
  const push = (s, f, fast) => {
    if (!touch) { key('KeyW', f > .38); key('KeyS', f < -.38); key('KeyD', s > .38); key('KeyA', s < -.38); key('ShiftLeft', fast); return; }
    const b = stick().getBoundingClientRect(), far = fast ? 60 : 36; finger(down ? 'pointermove' : 'pointerdown', b.left + b.width / 2 + s * far, b.top + b.height / 2 - f * far); down = true;
  };
  const release = () => { [...held].forEach(c => key(c, false)); if (down) finger('pointerup'); down = false; };
  /** 在 3D 畫面上拖一下，把鏡頭往右轉 angle（弧度） */
  window.__turn = angle => {
    const cv = window.__game.renderer.domElement, y = innerHeight * .55, drag = (type, x) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 11, pointerType: touch ? 'touch' : 'mouse', clientX: x, clientY: y, bubbles: true }));
    drag('pointerdown', 200); for (let i = 1; i <= 8; i++) drag('pointermove', 200 + angle / .0055 * i / 8); drag('pointerup', 200 + angle / .0055);
  };
  window.__go = (aim, { max, pause }) => new Promise(done => {
    const S = window.__game.state, P = window.__game.pos, room = S.room || null, t0 = S.time, stuck = []; let far = 0, was = P.clone(), last = P.clone(), lt = t0, side = 1, dodge = 0;
    const finish = (why, keep) => { if (!keep) release(); done({ why, sec: S.time - t0, far, stuck, at: [P.x, P.y, P.z].map(v => +v.toFixed(1)), room: S.room || null }); };
    const tick = () => {
      if ((S.room || null) !== room) return finish('換場景'); if (S.time - t0 > max) return finish('逾時'); if (pause && S.time - t0 > pause) return finish('還在走', true);
      far += Math.hypot(P.x - was.x, P.z - was.z); was.copy(P);
      if (S.time - lt > 1.5) { if (P.distanceTo(last) < .4) { stuck.push([+P.x.toFixed(1), +P.z.toFixed(1)]); if (stuck.length > 6) return finish('卡住'); side = -side; dodge = S.time + .6; } last = P.clone(); lt = S.time; }
      const to = aim(); if (typeof to === 'string') return finish(to);
      const [s, f, fast] = to; if (S.time < dodge) push(f * side, -s * side, false); else push(s, f, fast); requestAnimationFrame(tick);
    }; tick();
  });
};

async function start(options, { save: data, query = '?debug&smoke', festival = false } = {}) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = []; await page.addInitScript(WALKER, !!options.hasTouch);
  if (options.deviceScaleFactor > 1) await page.addInitScript(() => Object.defineProperty(window, 'devicePixelRatio', { get: () => 1 }));   // 字要清楚，3D 維持一倍就好，不然畫太久
  page.setDefaultTimeout(60000); page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (/\[culture\]/.test(m.text())) errors.push(m.text()); });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());   // 字型、統計都不等
  if (data) await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(data)]);
  const g = { page, context, errors, touch: !!options.hasTouch };
  /** 按互動鍵。人物開口之前鏡頭會先移到兩個人旁邊（systems/culture/stage.js），拍影片時那一段要真的畫 */
  g.press = async () => {
    if (g.film) await draw(g, true);
    await (g.touch ? tap(g, '#act') : page.keyboard.press('e')); if (!g.film) return;
    await page.waitForFunction(() => window.__game.state.busy || !document.getElementById('dlg').hidden || document.querySelector('#choice, #culture-sheet, .dah-transit-menu'), null, { timeout: 30000 }); await draw(g, false);
  };
  g.boot = async (go = '#go') => {
    await page.waitForFunction(() => window.__game && !document.body.classList.contains('loading'), null, { timeout: 180000 }); await draw(g, false);   // 機器忙的時候載入很慢
    await page.locator(go).click(); await page.waitForFunction(() => window.__game.state.started && !window.__game.state.busy && (window.__culture?.lines()[0].ready || /culture=0/.test(location.search))); await page.waitForTimeout(700);   // 任務系統和主線內容在開場之後才下載
  };
  await page.goto(base + query, { waitUntil: 'domcontentloaded' }); await g.boot(festival ? '#bzGo' : '#go');
  return g;
}
const reload = async g => { await g.page.reload({ waitUntil: 'domcontentloaded' }); await g.boot(); };
const shown = (g, s) => g.page.locator(s).first().isVisible();
/** 截圖：等鏡頭停好，畫幾幀，再停下來拍 */
async function shot(g, name, { settle = 700 } = {}) {
  await g.page.waitForTimeout(settle); await draw(g, true); await frames(g, 4); await draw(g, false);
  await g.page.screenshot({ path: path.join(out, `${name}.png`) });
}
const saved = g => g.page.evaluate(k => { window.dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem(k)); }, KEY);
const cultureFlags = async g => (await saved(g)).flags.filter(f => f.startsWith('culture_'));
const has = async (g, flag) => (await saved(g)).flags.includes(flag);
const progress = g => g.page.evaluate(() => { const c = window.__culture.progress(); return { ...c, chapters: c.chapters.filter(x => !x.side) }; });   // 只看主線；支線由 culture-lines-smoke.mjs 驗收
const goal = g => g.page.evaluate(() => { const q = document.getElementById('quest'), t = c => { const n = q.querySelector(c); return n && !n.hidden ? n.textContent : ''; }; return q.hidden ? null : { tag: t('.tag'), title: t('.q'), hint: t('.h'), way: t('.d') }; });
async function waitGoal(g, title) {
  await g.page.waitForFunction(t => !document.getElementById('quest').hidden && document.querySelector('#quest .q').textContent === t, title, { timeout: 15000 })
    .catch(async () => assert.fail(`目標卡應該是「${title}」，現在是 ${JSON.stringify(await goal(g))}`));
}

/** 沒有任何鎖留著：角色真的可以走（達賢的鏡頭自己會改 zoom，那裡不比） */
async function assertFree(g, note = '') {
  await g.page.waitForFunction(() => !window.__game.state.busy && !document.getElementById('culture-sheet'), null, { timeout: 15000 }).catch(() => assert.fail(`${note} 一直停在忙碌中，或玩法介面沒有收乾淨`));
  const lock = await g.page.evaluate(() => ({ booth: !!window.__game.state.bzBoothBrowsing, view: window.__game.state.viewCam ?? null, busy: !!window.__game.state.busy, zoom: /^dah-hsian/.test(window.__game.state.room || '') ? 1 : window.__game.camera.zoom, offset: !!window.__game.camera.view?.enabled, run: window.__culture?.isRunning() || false,
    dlg: document.getElementById('dlg').hidden, open: document.querySelectorAll('dialog[open]').length, inert: [...document.body.children].filter(n => n.inert).length }));
  assert.deepEqual(lock, { booth: false, view: null, busy: false, zoom: 1, offset: false, run: false, dlg: true, open: 0, inert: 0 }, `${note} 有東西沒關好`);
  const moves = await g.page.evaluate(() => {
    const S = window.__game.state, P = window.__game.pos, from = P.clone(), ways = [[0, -1, false], [-1, 0, false], [1, 0, false], [0, 1, false]]; let k = 0, t = S.time;
    return window.__go(() => { if (Math.hypot(P.x - from.x, P.z - from.z) > .3) return '會動'; if (S.time - t > .5) { k++; t = S.time; } return ways[k] || '不會動'; }, { max: 6 }).then(r => r.why);
  });
  assert.equal(moves, '會動', `${note} 角色不能動，輸入卡死`);
}

/* ---------- 移動與對話 ---------- */
async function toRoom(g, room) {
  const now = await g.page.evaluate(() => window.__game.state.room || null); if (now === (room || null)) return;
  await g.page.evaluate(r => { const G = window.__game; if (r) G.enterRoom(r); else G.exitRoom(); }, room);
  await g.page.waitForFunction(([r, now]) => !window.__game.state.busy && (r ? window.__game.state.room === r : (window.__game.state.room || null) !== now), [room, now]);
  if (!room) return toRoom(g, null);   // 達賢 2 樓要出兩次門
}
/** 站到某個地點旁邊，等互動鍵出現 */
async function goTo(g, placeId) {
  const p = places[placeId]; await toRoom(g, p.room);
  await g.page.waitForFunction(id => window.__culture.npcAt(id) || window.__game.spots.some(s => s.id === 'culture-' + id), placeId, { timeout: 5000 });
  await g.page.evaluate(([id, p]) => { const G = window.__game, n = window.__culture.npcAt(id), x = n ? n.g.position.x : p.x, z = n ? n.g.position.z : p.z; G.teleport(x, z + (n ? (p.room === 'dah-hsian-2f' ? -1.2 : 1.2) : 0)); }, [placeId, p]);
  await g.page.waitForFunction(id => { const n = window.__game.state.near; return n && !document.getElementById('act').hidden && (n.id === 'culture-' + id || n === window.__culture.npcAt(id)?.spot); }, placeId, { timeout: 10000 })
    .catch(async () => assert.fail(`站在 ${placeId} 旁邊，互動鍵不是它：${JSON.stringify(await g.page.evaluate(id => { const G = window.__game, s = G.state.near, n = window.__culture.npcAt(id); return { at: G.pos.toArray().map(v => +v.toFixed(1)), near: s && [s.id || '', s.label], npc: n && [n.g.position.x, n.g.position.z, n.state, n.g.visible] }; }, placeId))}`));
}
/** 把對話看完；停在選項或玩法畫面就回來 */
async function readAll(g) {
  for (let i = 0; i < 120; i++) {
    if (await shown(g, '#dlg')) {
      if (g.film) {   // 字還在一個一個跳，就先點一下讓整句出來再拍
        const text = () => g.page.locator('#dtext').textContent(), was = await text(); await g.page.waitForTimeout(100); if (await text() !== was) await tap(g, '#dlg', { timeout: 5000 }).catch(() => {}); await g.film('對話');
      }
      await tap(g, '#dlg', { timeout: 5000 }).catch(() => {}); await g.page.waitForTimeout(40); continue;
    }
    if (await shown(g, '#choice') || await openName(g)) return;
    if (!await g.page.evaluate(() => window.__culture.isRunning() || window.__game.state.busy)) return;
    await g.page.waitForTimeout(80);
  }
  throw Error('對話一直沒有結束');
}

/** 走過去、說話、有選項就選（預設答應）、有玩法就玩完、有卷宗就關掉。at：改在別的地點做；via：人已經走到了 */
async function doStep(g, chapter, step, { at, via, choice, look = g.film } = {}) {
  const s = only(chapter, step), place = at || s.place, options = g.page.locator('#choice button');
  if (!via) await goTo(g, place);
  await g.film?.('走到'); await g.press(); await readAll(g);
  if (at && at !== s.place && s.fallback === at) { await tap(g, options.nth(0)); await readAll(g); }
  if (s.choices) { await options.first().waitFor(); await g.film?.('選項'); await tap(g, options.nth(choice ?? s.choices.accept)); await readAll(g); }
  if (s.kind === 'activity') { await playActivity(g, s.activity, { look }); await readAll(g); }
  if (s.closing) await closeCase(g, { look });
  await assertFree(g, `${chapter}/${step}`);
  if (s.flag && (choice === undefined || choice === s.choices?.accept)) assert.ok(await has(g, s.flag), `${s.flag} 沒有記下來`);
}
async function talkToPrincipal(g) {
  await toRoom(g, 'siwei-hall');
  await g.page.evaluate(() => { const s = window.__game.spots.filter(s => s.room === 'siwei-hall' && s.label === '交談')[0]; window.__game.teleport(s.x, s.z + 1.2); });
  await g.page.waitForFunction(() => window.__game.state.near?.label === '交談' && !document.getElementById('act').hidden);
  await g.press(); await g.page.locator('#dlg').waitFor(); await tap(g, '#dlg'); await g.page.waitForFunction(() => window.__game.state.haveMap); await toRoom(g, null);
}
async function playChapter(g, id, { skip = [], look } = {}) { for (const s of chapterOf(id).steps) if (s.kind !== 'map' && !skip.includes(s.id)) await doStep(g, id, s.id, { look }); }
/** 舊進度的欄位一個都不能變 */
async function assertOldProgress(g, before) {
  const now = await saved(g); assert.equal(now.v, 1); assert.deepEqual(Object.keys(now).sort(), FIELDS, '存檔欄位變了');
  for (const k of ['haveMap', 'haveBadge', 'haveLetter', 'isEagle']) assert.equal(now[k], !!before[k], `${k} 變了`);
  assert.deepEqual([...now.stories].sort(), [...(before.stories || [])].sort(), '收集到的水晶變了');
  for (const f of before.flags || []) assert.ok(now.flags.includes(f), `旗標 ${f} 不見了`);
  assert.deepEqual(now.flags.filter(f => !f.startsWith('culture_') && !(before.flags || []).includes(f)), [], '多了不是 culture_ 開頭的旗標');
  assert.equal(new Set(now.flags).size, now.flags.length, '旗標重複');
}

/* ---------- 真的用走的 ---------- */
/** 一段路走到底；要拍影片時每走兩秒停下來拍一張。parts 是每一小段的結果，回傳合起來的 */
async function legs(g, part, max) {
  const all = { sec: 0, far: 0, stuck: [], turns: [] };
  for (;;) {
    const r = await part(g.film ? 2 : 0); all.sec += r.sec; all.far += r.far; all.stuck.push(...r.stuck); all.turns.push(...r.turns || []); all.first ||= r.first; Object.assign(all, { why: r.why, at: r.at, room: r.room, line: r.line, act: r.act });
    if (r.why !== '還在走') break; if (all.sec > max) { all.why = '逾時'; break; } await g.film('走路');
  }
  await g.page.waitForFunction(() => !window.__game.state.busy); await g.page.waitForTimeout(150); return all;
}
/** 依序走過路標（目標卡還沒開始帶路的時候用） */
async function walk(g, points, { max = 90 } = {}) {
  let rest = points;
  const r = await legs(g, async pause => {
    const part = await g.page.evaluate(([pts, max, pause]) => {
      const S = window.__game.state, P = window.__game.pos; let i = 0;
      return window.__go(() => {
        while (i < pts.length && Math.hypot(pts[i][0] - P.x, pts[i][1] - P.z) < (i === pts.length - 1 ? .45 : .6)) i++;
        if (i >= pts.length) return '走到'; const dx = pts[i][0] - P.x, dz = pts[i][1] - P.z, d = Math.hypot(dx, dz), y = S.yaw;
        return [(Math.cos(y) * dx - Math.sin(y) * dz) / d, (-Math.sin(y) * dx - Math.cos(y) * dz) / d, d > 2.2];
      }, { max, pause }).then(r => ({ ...r, i }));
    }, [rest, max, pause]);
    rest = rest.slice(part.i); return part;
  }, max);
  assert.equal(r.why, '走到', `走不到 ${JSON.stringify(points.at(-1))}：${JSON.stringify(r)}`); return r;
}
/**
 * 只看目標卡走：箭頭指哪裡就往哪裡走，跟玩家一樣。want 是要走到的地方：地點 id、互動鍵上的字，或 'room'（走到換場景為止）。
 * 順便記下走了多久、多遠、有沒有卡住、箭頭有沒有突然掉頭。
 */
async function follow(g, name, want, { max = 100 } = {}) {
  const r = await legs(g, pause => g.page.evaluate(([want, max, pause, look]) => {
    const RING = '↑↗→↘↓↙←↖', S = window.__game.state, P = window.__game.pos, line = document.querySelector('#quest .d'), act = document.getElementById('act'), text = document.getElementById('actText'), turns = [];
    let arrow = '', at = 0, first = 0, wrong = 0;
    // 拿手機的人會先把鏡頭轉向要去的地方
    if (look) { const side = RING.indexOf((line.textContent.match(/[↑↗→↘↓↙←↖]/) || ['↑'])[0]); if (side > 0) window.__turn((side > 4 ? side - 8 : side) * Math.PI / 4); }
    return window.__go(() => {
      if (!act.hidden && (S.near?.id === 'culture-' + want || text.textContent.includes(want))) return '走到';
      if (line.textContent === '就在這裡' && !act.hidden) { wrong ||= S.time; if (S.time - wrong > 4) return `按鍵被別人搶走：${text.textContent}（${S.near?.id || '路人'}）`; } else wrong = 0;
      const now = (line.textContent.match(/[↑↗→↘↓↙←↖]/) || [''])[0], left = +(line.textContent.match(/(\d+) 公尺/) || [0, 0])[1], a = RING.indexOf(now) * Math.PI / 4; if (!first) { const way = window.__culture.nav(); if (way.ready) first = way.meters; }
      if (now !== arrow) { const d = Math.abs(RING.indexOf(now) - RING.indexOf(arrow)); if (now && arrow && Math.min(d, 8 - d) >= 3 && S.time - at < .8) turns.push(`${P.x.toFixed(1)} ${P.z.toFixed(1)} ${arrow}${now}`); arrow = now; at = S.time; }
      return now ? [Math.sin(a), Math.cos(a), left > 5] : [0, 0, false];
    }, { max, pause }).then(r => ({ ...r, first, turns, line: line.textContent, act: act.hidden ? '' : text.textContent }));
  }, [want, max, pause, !!g.film]), max);
  if (want === 'room' && r.why === '換場景') r.why = '走到';
  walkLog.push(`${name} ${r.sec.toFixed(1)} 秒、${Math.round(r.far)} 公尺（目標卡說 ${r.first || '直線'}）${r.stuck.length ? `，頂到東西 ${JSON.stringify(r.stuck)}` : ''}${r.turns.length ? `，箭頭急轉 ${r.turns.length} 次：${r.turns.join('、')}` : ''}`);
  assert.equal(r.why, '走到', `${name}：照著箭頭走不到，${JSON.stringify(r)}`); assert.ok(r.stuck.length < 3 && r.turns.length < 6, `${name}：${walkLog.at(-1)}`);
}
/** 走到門口按互動鍵，等換好場景 */
async function enter(g, room) { await g.press(); await g.page.waitForFunction(r => (window.__game.state.room || null) === r && !window.__game.state.busy, room); await g.page.waitForTimeout(300); }
const near = async (g, label) => { await g.page.waitForFunction(() => !document.getElementById('act').hidden, null, { timeout: 10000 }); if (label) assert.equal(await g.page.locator('#actText').textContent(), label); };
/** 人已經走到旁邊了，做這一步 */
const here = (g, chapter, step) => doStep(g, chapter, step, { via: 'walk' });
/** 上一章剛做完的存檔，人站在 at */
const after = (chapter, at, o) => ({ save: save({ haveMap: true, flags: upTo(chapter, 'complete'), spot: { yaw: 0, ...at }, ...o }) });

/** 五章真的走一遍的走法：人從上一章結束的地方出發，做完停在原地 */
const JOURNEY = {
  async m00(g) {
    // 這時目標卡還沒有箭頭，只說沿著四維道走到底；阿頁就站在路的盡頭
    await walk(g, [[-1.5, -9], [6.5, -31], [2, -58], [2.4, -68.6]]); await near(g, '交談'); await here(g, 'm00', 'accept');
    await follow(g, '阿頁到四維堂門口', '進入四維堂'); await enter(g, 'siwei-hall'); await follow(g, '門口到校長', '交談'); await g.press(); await g.page.locator('#dlg').waitFor(); await readAll(g); assert.equal(await g.page.evaluate(() => window.__game.state.haveMap), true);
    await follow(g, '校長到門口', '離開四維堂'); await enter(g, null); await follow(g, '四維堂到校名碑', 'name-stone-view'); await here(g, 'm00', 'stone'); await follow(g, '校名碑到阿頁', 'aye'); await here(g, 'm00', 'complete');
  },
  async m01(g) {
    await follow(g, '阿頁到阿楠', 'anan'); await here(g, 'm01', 'asked'); await follow(g, '走進亭子', 'octagon-view'); await here(g, 'm01', 'observed');
    await follow(g, '走回阿楠', 'anan'); await here(g, 'm01', 'compared'); await follow(g, '再找阿楠', 'anan'); await here(g, 'm01', 'complete');
  },
  async m02(g) {
    await follow(g, '阿楠到林伯', 'linbo'); await here(g, 'm02', 'asked'); await follow(g, '林伯到溪邊', 'creek-view'); await here(g, 'm02', 'creek');
    for (const step of ['bridge', 'plaque', 'complete']) { await follow(g, '走回林伯', 'linbo'); await here(g, 'm02', step); }
  },
  async m03(g) {
    await follow(g, '林伯到渡賢橋', 'room'); await follow(g, '上山到若竹', 'ruozhu'); await here(g, 'm03', 'asked'); await follow(g, '若竹到精神堡壘前', 'memorial-view'); await here(g, 'm03', 'memorial');
    for (const step of ['evidence', 'complete']) { await follow(g, '走回若竹', 'ruozhu'); await here(g, 'm03', step); }
  },
  async m04(g) {
    await follow(g, '若竹到山上橋頭', 'room'); await follow(g, '橋頭到阿頁', 'aye'); await here(g, 'm04', 'asked');
    await follow(g, '阿頁到公車站', '搭公車'); await g.press(); await g.film?.('公車'); await tap(g, g.page.locator('.dah-transit-menu button', { hasText: '達賢' })); await g.page.waitForFunction(() => window.__game.state.room === 'dah-hsian' && !window.__game.state.busy);
    await follow(g, '下車到達賢大門', '進入達賢'); await enter(g, 'dah-hsian-2f'); await follow(g, '大門到映書', 'yingshu'); await here(g, 'm04', 'complete'); assert.ok((await progress(g)).finished);
  },
};
/** 把每一步拍下來：3D 看得到的時候先畫幾幀，對話和玩法開著時後面的 3D 本來就停住。list.txt 是給 ffmpeg 的播放順序 */
function film(g) {
  const dir = path.join(out, 'film'), list = []; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  g.film = async kind => {
    const open = await g.page.evaluate(() => !document.getElementById('dlg').hidden || !!document.getElementById('choice') || !!document.querySelector('#culture-sheet:not(.see), dialog[open]')), file = `${String(list.length / 2 + 1).padStart(3, '0')}-${kind.replace(/[^\p{L}\p{N}]/gu, '')}.jpg`;
    if (!open) { await draw(g, true); await frames(g, kind === '走路' ? 2 : 4); await draw(g, false); } else if (kind !== '對話') await g.page.waitForTimeout(450);
    await g.page.screenshot({ path: path.join(dir, file), type: 'jpeg', quality: 88 }); list.push(`file '${file}'`, `duration ${kind === '走路' ? .35 : kind === '對話' ? 1.6 : 1.4}`); fs.writeFileSync(path.join(dir, 'list.txt'), list.join('\n'));
  };
}

/* ---------- 情境 ---------- */
const FIRST = '前往四維堂，拜訪校長李蔡彥', walkLog = [], closeLog = [];
const CASES = {
  '沒接任務-手機直式': async () => {
    const g = await start(PORT);
    assert.deepEqual(await goal(g), { tag: '目前目標', title: FIRST, hint: '沿紅磚的四維道走到底，門口有人在找一塊校牌', way: '' }, '目標還是找校長，只多一句門口有人');
    assert.equal(await g.page.evaluate(() => window.__culture.guide()), null); assert.deepEqual(await cultureFlags(g), []);
    await openJournalTab(g.page, 'quest'); const quest = await g.page.locator('#journal-page-quest').innerText();
    assert.match(quest, new RegExp(rumor)); for (const c of chapters) assert.doesNotMatch(quest, new RegExp(c.title), '沒接之前不透露章節');
    await closeJournal(g.page); await assertOldProgress(g, {}); await shot(g, 'port-before'); return g;
  },
  '關閉百年主線-電腦': async () => {
    const before = save({ haveMap: true, stories: ['name-stone'], flags: ['gymWon', ...upTo('m01', 'observed')] });
    const g = await start(DESK, { save: before, query: '?debug&smoke&culture=0' });
    assert.deepEqual(await goal(g), { tag: '目前目標', title: '尋找校園故事　1／3', hint: '按 M 打開地圖，看故事藏在哪裡', way: '' });
    const trace = await g.page.evaluate(() => { const names = []; window.__game.scene.traverse(o => { if (/^culture/.test(o.name)) names.push(o.name); });
      return { names, spots: window.__game.spots.filter(s => /^culture/.test(s.id || '')).length, debug: !!window.__culture, files: performance.getEntriesByType('resource').map(r => r.name).filter(n => /culture/.test(n)) }; });
    assert.deepEqual(trace, { names: [], spots: 0, debug: false, files: [] }, '關掉之後不能留下任何東西');
    await openJournalTab(g.page, 'quest'); assert.doesNotMatch(await g.page.locator('#journal-page-quest').innerText(), /百年記憶|找一塊校牌/);
    await openJournalTab(g.page, 'collection'); assert.doesNotMatch(await g.page.locator('#journal-page-collection').innerText(), /百年圖鑑/); await closeJournal(g.page);
    await assertOldProgress(g, before); return g;
  },
  '新站位沒有蓋住原本的互動-電腦': async () => {
    // 接到最後一章，每個新人物都在場；站在附近 15 公尺內每一個原本的互動點正中間，按到的都要是原本的東西
    const g = await start(DESK, { save: save({ haveMap: true, flags: upTo('m03', 'complete') }) });
    const taken = await g.page.evaluate(async places => {
      const G = window.__game, news = Object.values(places).filter(p => !p.room), out = [], wait = ms => new Promise(r => setTimeout(r, ms)); let seen = 0;
      for (const s of G.spots.filter(s => !s.room && !/^culture/.test(s.id || '') && Number.isFinite(s.x) && s.ok() && !s.auto && news.some(p => Math.hypot(p.x - s.x, p.z - s.z) < 15))) {
        G.teleport(s.x, s.z); await wait(120); seen++; const n = G.state.near; if (/^culture/.test(n?.id || '')) out.push(`${s.id || s.label} 被 ${n.id} 蓋住`);
      }
      return { seen, out };
    }, places);
    assert.ok(taken.seen >= 3, `只檢查到 ${taken.seen} 個`); assert.deepEqual(taken.out, []);
    // 從正面走上台階，四維堂的門一樣進得去
    await g.page.evaluate(() => window.__game.teleport(0, -66)); await walk(g, [[0, -72.8]]); await near(g, '進入四維堂'); await enter(g, 'siwei-hall'); return g;
  },
  '從頭玩到尾-手機直式': async () => {
    const g = await start(PORT);
    // 婉拒不寫旗標，之後還能再接
    await doStep(g, 'm00', 'accept', { choice: 1 }); assert.deepEqual(await cultureFlags(g), []); assert.equal((await goal(g)).title, FIRST);
    await doStep(g, 'm00', 'accept'); await waitGoal(g, '拿到百年秘寶地圖');
    await talkToPrincipal(g); await waitGoal(g, only('m00', 'stone').goal); assert.match((await goal(g)).way, /公尺|就在這裡/);
    await doStep(g, 'm00', 'stone'); await doStep(g, 'm00', 'complete');
    for (const id of ['m02', 'm01', 'm03', 'm04']) await playChapter(g, id);   // 兩章順序自由：先做第二章
    // 全部完成：圖鑑、可以重看展覽，目標卡還給校園故事
    const state = await progress(g); assert.ok(state.finished); assert.ok(state.chapters.every(c => c.status === 'done')); await waitGoal(g, '尋找校園故事　0／3');
    const now = await saved(g); assert.equal(now.flags.filter(f => f.startsWith('culture_ex_')).length, 3); for (const k of ['cover', 'note', 'msg']) assert.equal(now.flags.filter(f => f.startsWith(`culture_${k}_`)).length, 1, k);
    await assertOldProgress(g, { haveMap: true });
    await openJournalTab(g.page, 'collection'); assert.match(await g.page.locator('#journal-page-collection').innerText(), /百年圖鑑　[67]／7/); await shot(g, 'port-atlas');
    await openJournalTab(g.page, 'quest'); await tap(g, g.page.getByRole('button', { name: '重看百年展' })); await waitSheet(g, 'exhibit-view'); await shot(g, 'port-exhibit-view'); await cancelActivity(g); await assertFree(g, '重看展覽');
    return g;
  },
  '有地圖和一顆水晶的舊存檔-手機橫式': async () => {
    const before = save({ haveMap: true, haveBadge: true, stories: ['name-stone'], flags: ['gymWon', 'eagleMissing', 'achv_connector'] }), g = await start(LAND, { save: before });
    assert.equal((await goal(g)).title, '尋找校園故事　1／3'); await doStep(g, 'm00', 'accept');
    await waitGoal(g, only('m00', 'complete').goal); await shot(g, 'land-goal');   // 地圖、校名碑都直接算數
    await doStep(g, 'm00', 'complete'); await assertOldProgress(g, before);
    // 跳過的觀察點之後還是可以去玩，不會倒退
    await goTo(g, 'name-stone-view'); await g.press(); await readAll(g); await playActivity(g, 'stone-frame'); await readAll(g); await assertFree(g, '補拍校名碑'); assert.equal((await progress(g)).chapters[0].status, 'done');
    // 目標卡可以切回百年秘寶
    await openJournalTab(g.page, 'quest'); await tap(g, g.page.getByRole('button', { name: '目標卡改顯示這一條' })); await closeJournal(g.page); await waitGoal(g, '尋找校園故事　1／3'); return g;
  },
  '三水晶收齊但沒地圖-手機直式': async () => {
    const before = save({ stories }), g = await start(SMALL, { save: before });
    await doStep(g, 'm00', 'accept'); await g.page.waitForFunction(() => /地圖/.test(document.querySelector('#quest .q').textContent)); await shot(g, 'small-goal');
    await goTo(g, 'aye'); await g.press(); await readAll(g); await g.page.waitForFunction(() => window.__game.state.haveMap);
    await waitGoal(g, only('m00', 'complete').goal); await doStep(g, 'm00', 'complete'); await assertOldProgress(g, { ...before, haveMap: true }); return g;
  },
  '已變雄鷹-電腦': async () => {
    const before = save({ haveMap: true, haveBadge: true, isEagle: true, stories, flags: ['gymWon'] }), g = await start(DESK, { save: before });
    await playChapter(g, 'm00', { skip: ['stone'] }); await playChapter(g, 'm01'); await assertOldProgress(g, before);
    await g.page.keyboard.down(' '); await g.page.waitForTimeout(1200); assert.ok(await g.page.evaluate(() => window.__game.pos.y - window.__game.heightAt(window.__game.pos.x, window.__game.pos.z)) > .5, '做完任務還會飛'); await g.page.keyboard.up(' '); return g;
  },
  '雄鷹沒地圖-電腦': async () => {
    const before = save({ isEagle: true, stories }), g = await start(DESK, { save: before });
    await doStep(g, 'm00', 'accept'); await goTo(g, 'aye'); await g.press(); await readAll(g); await g.page.waitForFunction(() => window.__game.state.haveMap); await doStep(g, 'm00', 'complete'); await assertOldProgress(g, { ...before, haveMap: true }); return g;
  },
  '有信函-手機直式': async () => {
    const before = save({ haveMap: true, haveLetter: true, stories: ['name-stone'], flags: upTo('m03', 'asked') }), g = await start(PORT, { save: before });
    await doStep(g, 'm03', 'memorial'); assert.equal(await has(g, 'culture_letter_delivered'), false);
    await goTo(g, 'memorial-view'); await near(g, '念老校長的信'); await g.press(); await readAll(g); await assertFree(g, '送信');
    assert.ok(await has(g, 'culture_letter_delivered')); await assertOldProgress(g, before);
    await openJournalTab(g.page, 'quest'); assert.match(await g.page.locator('#journal-page-quest').innerText(), /已經送到精神堡壘/); await closeJournal(g.page);
    await doStep(g, 'm03', 'evidence'); await doStep(g, 'm03', 'complete'); return g;
  },
  '包種茶節中途進出-手機直式': async () => {
    const before = save({ haveMap: true, stories: ['name-stone'], flags: upTo('m01', 'asked') }), g = await start(PORT, { save: before }), host = { x: -2, z: 17 };
    const invite = async text => { await toRoom(g, null); await g.page.evaluate(p => window.__game.teleport(p.x, p.z + 1.2), host); await g.page.waitForFunction(() => window.__game.state.near?.label === '交談' && !document.getElementById('act').hidden); await g.press(); await tap(g, '#dlg'); await tap(g, g.page.locator('#choice button', { hasText: text })); await g.page.waitForTimeout(300); while (await shown(g, '#dlg')) { await tap(g, '#dlg'); await g.page.waitForTimeout(100); } };
    await waitGoal(g, only('m01', 'observed').goal); await invite('好，我要參加'); await g.page.waitForFunction(() => window.__game.state.flags.has('bz26_active')); await g.page.waitForTimeout(1500);
    assert.deepEqual(await g.page.evaluate(() => { const c = window.__culture.progress(); return [c.paused, c.offers.length, window.__culture.markInfo()]; }), [true, 0, null], '活動中暫停，不出現標記');
    assert.notEqual((await goal(g))?.title, only('m01', 'observed').goal); await shot(g, 'festival-goal');
    // 活動中，山下原本的人物都會先收起來（venue-focus.js），任務人物也一樣：看不到、按不到；觀察點也不能用
    const people = () => g.page.evaluate(() => ['aye', 'anan', 'linbo'].map(id => { const n = window.__culture.npcAt(id); return n.g.visible && window.__game.spots.includes(n.spot); }));
    assert.deepEqual(await people(), [false, false, false], '活動中任務人物要收起來');
    await g.page.evaluate(p => window.__game.teleport(p.x, p.z), places['octagon-view']); await g.page.waitForTimeout(400); assert.equal(await g.page.evaluate(() => window.__game.state.near), null, '活動中觀察點不能用');
    await openJournalTab(g.page, 'quest'); assert.match(await g.page.locator('#journal-page-quest').innerText(), /活動結束之後可以繼續/); await closeJournal(g.page);
    await reload(g); assert.deepEqual(await g.page.evaluate(() => { const c = window.__culture.progress(); return [c.paused, window.__culture.markInfo()]; }), [true, null], '活動中重新整理也一樣暫停'); await assertFree(g, '活動中');
    await invite('離開會場'); await g.page.waitForFunction(() => !window.__game.state.flags.has('bz26_active')); await waitGoal(g, only('m01', 'observed').goal); assert.deepEqual(await people(), [true, true, true], '散場後回到原位');
    await doStep(g, 'm01', 'observed'); return g;
  },
  // 每一章：玩法或對話開到一半就重新整理，不算完成、也不倒退，接著可以繼續
  ...Object.fromEntries([['m00', 'accept', 'stone'], ['m01', 'observed', 'compared'], ['m02', 'creek', 'bridge'], ['m03', 'asked', 'memorial'], ['m04', 'asked', 'complete']].map(([chapter, done, next]) => [`中途重新整理 ${chapter}-手機直式`, async () => {
    const before = save({ haveMap: true, flags: upTo(chapter, done).filter(f => chapter !== 'm02' || !/m01/.test(f)) }), g = await start(PORT, { save: before });
    await waitGoal(g, only(chapter, next).goal); const flags = await cultureFlags(g);
    await goTo(g, only(chapter, next).place); await g.press(); await readAll(g); await waitSheet(g, only(chapter, next).activity); await reload(g);
    assert.deepEqual(await cultureFlags(g), flags, '重新整理後進度變了'); await waitGoal(g, only(chapter, next).goal); await assertFree(g, '重新整理');
    await doStep(g, chapter, next); return g;
  }])),
  '連點與關閉重開-手機直式': async () => {
    const g = await start(PORT, { save: save({ haveMap: true, flags: upTo('m00', 'accept') }) });
    // 玩法中途關掉：不算完成、可以馬上重來
    for (let i = 0; i < 2; i++) { await goTo(g, 'name-stone-view'); await g.press(); await readAll(g); await cancelActivity(g); await assertFree(g, '關掉玩法'); assert.equal(await has(g, 'culture_m00_stone'), false); }
    await doStep(g, 'm00', 'stone');
    // 連點互動鍵：只跑一次，只開一份卷宗
    await goTo(g, 'aye'); await g.page.evaluate(() => { for (let i = 0; i < 6; i++) document.getElementById('act').click(); }); await readAll(g); await closeCase(g, { mash: true }); await assertFree(g, '連點結案');
    const flags = (await saved(g)).flags; assert.equal(flags.filter(f => f === 'culture_m00_complete').length, 1);
    await goTo(g, 'aye'); await g.press(); await readAll(g); assert.equal(await caseOpen(g), false, '說過的結案不會再結一次'); await assertFree(g, '結案後閒聊'); assert.deepEqual((await saved(g)).flags, flags);
    // 卷宗可以從手帳再看，看完一樣能走
    await openJournalTab(g.page, 'quest'); await tap(g, g.page.getByRole('button', { name: /看「.+」的卷宗/ }).first()); await closeCase(g); await assertFree(g, '重看卷宗'); return g;
  },
  '對話中途被打斷，鏡頭會還回來-手機直式': async () => {
    const before = save({ haveMap: true, stories: ['name-stone'], flags: upTo('m01', 'asked') }), g = await start(PORT, { save: before });
    /** 按下交談，等到鏡頭移好、對話也打開。慢的機器上移鏡頭會超過一秒，所以等條件，不數時間 */
    const talk = async id => { await goTo(g, id); await g.press(); await g.page.waitForFunction(() => !document.getElementById('dlg').hidden && Array.isArray(window.__game.state.viewCam) && !window.__game.state.bzBoothBrowsing, null, { timeout: 30000 }); };
    /** 別的系統把對話蓋掉：校門口茶香邀請人的對話直接開在上面 */
    const cut = async text => {
      await g.page.evaluate(() => window.__game.spots.find(s => !s.room && s.label === '交談' && Math.hypot(s.x + 2, s.z - 17) < 1.5).fn()); await tap(g, '#dlg'); await tap(g, g.page.locator('#choice button', { hasText: text })); await g.page.waitForTimeout(300);
      while (await shown(g, '#dlg')) { await tap(g, '#dlg'); await g.page.waitForTimeout(100); }
      await g.page.waitForFunction(() => !window.__culture.isRunning(), null, { timeout: 15000 });
    };
    await talk('aye'); await cut(/不|下次|再說|先/); await assertFree(g, '對話被別人蓋掉');
    await talk('anan'); await reload(g); await assertFree(g, '對話中重新整理'); assert.equal(await has(g, 'culture_m01_compared'), false);
    await talk('linbo'); await cut('好，我要參加'); await g.page.waitForFunction(() => window.__game.state.flags.has('bz26_active')); await assertFree(g, '對話中途包種茶節開始'); assert.equal(await has(g, 'culture_m02_asked'), false);
    return g;
  },
  '貼著人說話也看得到臉-手機直式': async () => {
    // 玩家常常跑到貼著人才按交談：主角會退到 1.25 公尺（stage.js），對方的臉不能被自己的頭擋住，也不能退進牆裡或踩空
    const g = await start(PORT, { save: save({ haveMap: true }) }), bad = [], HEAD = 1.2, HALF = .36;
    for (const [id, chapter, step] of [['aye'], ['anan', 'm00', 'complete'], ['linbo', 'm01', 'complete'], ['ruozhu', 'm02', 'complete'], ['yingshu', 'm04', 'asked']]) {
      if (chapter) await g.page.evaluate(flags => { flags.forEach(f => { window.__game.state.flags.add(f); window.__game.state[f] = true; }); window.__culture.refresh(); }, upTo(chapter, step));
      const p = places[id]; await toRoom(g, p.room); await g.page.waitForFunction(id => window.__culture.npcAt(id), id);
      for (let k = 0; k < 4; k++) {
        const note = `${id} 從${['正面', '右邊', '背後', '左邊'][k]}`;
        await g.page.evaluate(([id, a]) => { const G = window.__game, n = window.__culture.npcAt(id).g.position; G.teleport(n.x + Math.sin(a) * .6, n.z + Math.cos(a) * .6); G.state.yaw = a; G.state.pitch = .3; }, [id, p.face + k * Math.PI / 2]);
        await g.page.waitForFunction(id => window.__game.state.near === window.__culture.npcAt(id).spot && !document.getElementById('act').hidden, id, { timeout: 10000 }); await g.page.waitForTimeout(400);
        // 量的是畫面上的模型，不是座標：座標退開了、模型沒跟上，玩家看到的還是貼在一起
        const from = await g.page.evaluate(() => { const G = window.__game, scene = G.state.room ? G.rooms[G.state.room].scene : G.scene; window.__hero = scene.children.find(o => o.isGroup && o.children.length && o.position.distanceTo(G.pos) < 1e-6); return window.__hero && G.pos.toArray(); });
        assert.ok(from, `${note}：找不到主角的模型`); await draw(g, true); await frames(g, 2); await g.press();
        await g.page.waitForFunction(() => !document.getElementById('dlg').hidden && !window.__game.state.bzBoothBrowsing, null, { timeout: 30000 }); await draw(g, false); await g.page.waitForTimeout(500); await g.page.screenshot({ path: path.join(out, `close-${id}-${k + 1}.png`) });
        const seen = await g.page.evaluate(([id, HEAD, HALF]) => {
          const G = window.__game, C = G.camera, n = window.__culture.npcAt(id).g.position, P = window.__hero.position, wide = Math.tan(C.fov * Math.PI / 360) * C.aspect; C.updateMatrixWorld(true);
          const head = q => { const v = P.clone().set(q.x, q.y + HEAD, q.z), far = -v.clone().applyMatrix4(C.matrixWorldInverse).z; v.project(C); return { x: v.x, y: v.y, r: HALF / (far * wide) }; }, me = head(P), you = head(n);
          return { gap: Math.hypot(P.x - n.x, P.z - n.z), at: P.toArray(), left: P.distanceTo(G.pos), staged: Array.isArray(G.state.viewCam), hidden: Math.max(0, (me.r + you.r - Math.abs(me.x - you.x)) / (2 * you.r)), out: [me, you].some(h => Math.abs(h.x) + h.r > 1.02 || Math.abs(h.y) > 1), drop: P.y - G.heightAt(P.x, P.z) };
        }, [id, HEAD, HALF]);
        closeLog.push(`${note}：退到 ${seen.gap.toFixed(2)} 公尺，臉被擋住 ${(seen.hidden * 100).toFixed(0)}%，高低差 ${(seen.at[1] - from[1]).toFixed(2)} 公尺${seen.staged ? '' : '，沒有運鏡'}`);
        if (!seen.staged || seen.hidden > .05 || seen.left > .02 || seen.out || Math.abs(seen.at[1] - from[1]) > .35) bad.push(`${closeLog.at(-1)} ${JSON.stringify(seen)}`);
        await readAll(g); if (await shown(g, '#choice')) { await tap(g, g.page.locator('#choice button').last()); await readAll(g); } if (await openName(g)) await cancelActivity(g);
        await assertFree(g, note);
      }
    }
    assert.deepEqual(bad, []); return g;
  },
  '接任務之後才撿到校名碑水晶-手機直式': async () => {
    // 拍照那一步不能被水晶跳過，重新整理之後也一樣
    const before = save({ haveMap: true, flags: upTo('m00', 'accept') }), g = await start(PORT, { save: before }), stone = load('stories').stories.find(s => s.id === 'name-stone');
    await waitGoal(g, only('m00', 'stone').goal); await g.page.evaluate(p => window.__game.teleport(p.x, p.z), stone); await near(g, '拾取'); await g.press(); await tap(g, '#dlg'); await g.page.waitForTimeout(700);
    assert.deepEqual((await saved(g)).stories, ['name-stone']); await waitGoal(g, only('m00', 'stone').goal); await reload(g); await waitGoal(g, only('m00', 'stone').goal);
    await doStep(g, 'm00', 'stone'); await doStep(g, 'm00', 'complete'); await assertOldProgress(g, { ...before, stories: ['name-stone'] }); return g;
  },
  '玩法下載失敗-手機直式': async () => {
    const g = await start(PORT, { save: save({ haveMap: true, flags: upTo('m01', 'observed') }) }), block = r => r.abort();
    await g.page.route(/\/assets\/(?!index|humanoid).*\.js/, block); await goTo(g, 'anan'); await g.press(); await readAll(g);
    await g.page.waitForFunction(() => /沒有載入成功|再試一次/.test(document.getElementById('toast').textContent), null, { timeout: 25000 }); await assertFree(g, '下載失敗'); assert.equal(await has(g, 'culture_m01_compared'), false);
    await g.page.unroute(/\/assets\/(?!index|humanoid).*\.js/, block); g.errors.length = 0; await doStep(g, 'm01', 'compared'); return g;
  },
  // 時光相機要疊在真的 3D 上，四種畫面各拍一輪；其他玩法在快速測試頁檢查
  ...Object.fromEntries([['直式', PORT], ['小手機', SMALL], ['橫式', LAND], ['電腦', DESK]].map(([name, size]) => [`時光相機-${name}`, async () => {
    const g = await start(size, { save: save({ haveMap: true, flags: upTo('m00', 'accept') }) }), bad = [];
    for (const [chapter, step] of [['m00', 'stone'], ['m01', 'observed'], ['m02', 'creek'], ['m03', 'memorial']]) {
      await g.page.evaluate(flags => { flags.forEach(f => { window.__game.state.flags.add(f); window.__game.state[f] = true; }); window.__culture.refresh(); }, upTo(chapter, step).slice(0, -1)); let n = 0;
      await doStep(g, chapter, step, { look: async stage => { await shot(g, `${only(chapter, step).activity}-${name}-${++n}-${stage}`, { settle: 500 }); await checkLayout(g, `${chapter} ${stage}`).catch(e => bad.push(e.message.slice(0, 400))); } });
    }
    assert.deepEqual(bad, []); return g;
  }])),
  '映書不在時由阿頁代辦-電腦': async () => {
    const g = await start(DESK, { save: save({ haveMap: true, flags: upTo('m04', 'asked') }) }); await doStep(g, 'm04', 'complete', { at: 'aye' });
    assert.ok((await progress(g)).finished); return g;
  },
  // 全程用走的：每一段都只看目標卡的箭頭
  '走路 m00-電腦': async () => { const g = await start(DESK, { query: '?debug' }); await JOURNEY.m00(g); return g; },   // 不加 smoke：對話一句一句看，跟玩家一樣
  '走路 m01-電腦': async () => { const g = await start(DESK, after('m00', { x: 3, z: -68.8 })); await JOURNEY.m01(g); return g; },
  '走路 m02-電腦': async () => { const g = await start(DESK, after('m01', { x: 43.5, z: -141.4 })); await JOURNEY.m02(g); return g; },
  '走路 m03 過橋上山-電腦': async () => { const g = await start(DESK, after('m02', { x: -36, z: -150.2 })); await JOURNEY.m03(g); return g; },
  '走路 m04 下山、搭公車去達賢-電腦': async () => {
    const g = await start(DESK, after('m03', { x: -47.5, z: 21, room: 'uphill-teaching' })); assert.equal(await g.page.evaluate(() => window.__game.state.room), 'uphill-teaching'); await JOURNEY.m04(g); return g;
  },
  '整條走完不跳關-手機直式': async () => {
    // 全新玩家，推搖桿從校門走到百年展，中間沒有任何跳關
    const g = await start({ ...PORT, deviceScaleFactor: process.env.CULTURE_FILM ? 2 : 1 }, { query: '?debug' }); if (process.env.CULTURE_FILM) film(g);
    await g.film?.('走路'); for (const c of chapters) await JOURNEY[c.id](g);
    assert.ok((await progress(g)).finished); await assertOldProgress(g, { haveMap: true }); await openJournalTab(g.page, 'collection'); assert.match(await g.page.locator('#journal-page-collection').innerText(), /百年圖鑑　7／7/); await g.film?.('圖鑑'); await closeJournal(g.page); await assertFree(g, '全部走完'); return g;
  },
};

/* ---------- 執行 ---------- */
const args = process.argv.slice(2), names = args.filter(a => !a.startsWith('--')).join(',').split(',').filter(Boolean);
const list = Object.keys(CASES).filter(name => !names.length || names.some(n => name.includes(n)));
if (args.includes('--list')) { console.log(list.join('\n')); process.exit(0); }
const MIME = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', wasm: 'application/wasm', mp3: 'audio/mpeg', webmanifest: 'application/manifest+json' };
const server = http.createServer((req, res) => {
  let file = path.join(dist, decodeURIComponent(req.url.split('?')[0])); if (file.endsWith('/')) file += 'index.html';
  if (!file.startsWith(dist) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', MIME[file.split('.').pop()] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(r => server.on('listening', r)); base = `http://127.0.0.1:${server.address().port}/`;
browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const failures = [];
for (const name of list) {
  const t = Date.now(), took = () => `${Math.round((Date.now() - t) / 1000)} 秒`;
  try { const g = await CASES[name](); assert.deepEqual(g.errors, [], '遊戲有錯誤訊息'); await g.context.close(); console.log(`通過： ${name}（${took()}）`); }
  catch (error) {
    failures.push(name); console.error(`失敗： ${name}（${took()}）\n`, error.stack || error);
    for (const c of browser.contexts()) { try { await shot({ page: c.pages()[0] }, `failure-${name}`, { settle: 0 }); } catch { /* 畫面已關 */ } await c.close(); }
  }
}
if (walkLog.length) console.log(`走路：\n  ${walkLog.join('\n  ')}`);
if (closeLog.length) console.log(`貼著人說話：\n  ${closeLog.join('\n  ')}`);
await browser.close(); server.close();
if (failures.length) { console.error(`失敗 ${failures.length} 個：${failures.join('、')}`); process.exit(1); }
console.log('百年主線驗收通過 ✓（模擬觸控，仍需真機確認）');
