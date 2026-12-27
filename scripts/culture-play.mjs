/**
 * 測試共用：把主線和支線的玩法介面（src/ui/culture）真的按完。
 *
 * 只用介面約定的掛勾：#culture-sheet[data-name]、.cu-close、[data-cu="next"]、[data-cu="pick"][data-id]，
 * 正確答案一律從內容檔讀，不看畫面上的提示，也不寫死。主線的在 src/content/culture-play-*.json；
 * 支線的由呼叫的人先交過來：addActivities(line.activities)，自己寫的玩法另外給按法：addPlays({ 'tea-table': async (g, spec, look) => {…} })。
 * g 是 { page, touch, keys, mash }：3D 冒煙測試（culture-smoke.mjs）和不開 3D 的快速測試頁都用同一份；
 * keys 是只用鍵盤玩，mash 是每顆按鈕都連點三下。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';

const load = name => JSON.parse(fs.readFileSync(new URL(`../src/content/${name}.json`, import.meta.url), 'utf8'));
export const activities = Object.assign({}, ...['camera', 'desk', 'exhibit'].map(n => load(`culture-play-${n}`).activities));
/** 把一條支線的玩法加進來；代號不可以跟別人重複 */
export function addActivities(list) { for (const [id, spec] of Object.entries(list || {})) { assert.ok(!(id in activities), `玩法代號重複：${id}`); activities[id] = spec; } }
/** 支線自己寫的玩法怎麼按 */
export const addPlays = list => { Object.assign(PLAY, list); };

/** 開著的那一張（關閉動畫中的不算） */
const LIVE = '#culture-sheet.on';
export async function tap(g, target, o) {
  const l = typeof target === 'string' ? g.page.locator(target).first() : target;
  if (g.mash) { await l.click({ trial: true, ...o }); return l.evaluate(n => { n.click(); n.click(); n.click(); }); }   // 手快的人：同一顆連點三下
  if (!g.keys) return g.touch ? l.tap(o) : l.click(o);
  // 只用鍵盤：按 Tab 走到那顆按鈕，再按 Enter（還沒出現的就等一下再走一輪）
  await l.waitFor();
  for (let i = 0; i < 90; i++) { if (await l.evaluate(n => n === document.activeElement)) return g.page.keyboard.press('Enter'); await g.page.keyboard.press('Tab'); if (i % 15 === 14) await g.page.waitForTimeout(800); }
  throw Error(`Tab 走不到 ${target}`);
}
/** 現在開著哪一張；沒有就是空字串 */
export const openName = g => g.page.evaluate(s => document.querySelector(s)?.dataset.name || '', LIVE);
export const activityOpen = async g => (await openName(g)) in activities;
export const caseOpen = g => g.page.evaluate(s => !!document.querySelector(s)?.classList.contains('case'), LIVE);
export const waitSheet = (g, name) => g.page.locator(name ? `${LIVE}[data-name="${name}"]` : LIVE).waitFor({ timeout: 30000 });
const waitClosed = (g, name) => g.page.locator(`${LIVE}[data-name="${name}"]`).waitFor({ state: 'detached', timeout: 15000 });

const hook = (kind, id) => `${LIVE} [data-cu="${kind}"]${id === undefined ? '' : `[data-id="${id}"]`}`;
const pick = (g, id) => tap(g, hook('pick', id));
const next = g => tap(g, `${hook('next')}:not(:disabled)`);
/** 畫面上可以選的東西，照順序 */
const choices = (g, extra = '') => g.page.evaluate(s => [...document.querySelectorAll(s)].filter(n => !n.disabled && n.getClientRects().length).map(n => n.dataset.id), hook('pick') + extra);
/** 還是空殼：沒有任何掛勾，只有一顆「完成」 */
const isShell = g => g.page.evaluate(s => { const n = document.querySelector(s); return !!n && !n.querySelector('[data-cu]') && [...n.querySelectorAll('.cu-foot button')].some(b => b.textContent === '完成'); }, LIVE);

/** 把一個玩法玩完；回到遊戲之後才結束。look(名稱) 會在每個階段被叫一次，用來截圖或檢查版面 */
export async function playActivity(g, id, { look = async () => {} } = {}) {
  await waitSheet(g, id); const spec = activities[id]; assert.ok(spec, `內容檔沒有 ${id}`);
  if (await isShell(g)) { await look('空殼'); await tap(g, `${LIVE} .cu-foot button`); return waitClosed(g, id); }
  const play = PLAY[spec.type]; assert.ok(play, `${id} 的玩法 ${spec.type} 還沒有測試`);
  await play(g, spec, look);
  await waitClosed(g, id);
}
/** 玩到一半自己關掉 */
export async function cancelActivity(g) { await waitSheet(g); const name = await openName(g); await tap(g, `${LIVE} .cu-close`); await waitClosed(g, name); }

const PLAY = {
  /** 時光相機：data-phase 說現在到哪一步。對準用「幫我對準」，滑桿與紙船用方向鍵，數屋頂一面一面點 */
  async frame(g, spec, look) {
    const at = () => g.page.evaluate(s => document.querySelector(s)?.dataset.phase || '', LIVE), ready = kind => g.page.locator(`${hook(kind)}:not(:disabled)`).first().isVisible();
    let last = '';
    for (const end = Date.now() + 150000; Date.now() < end;) {   // 機器忙的時候動畫會變慢，所以算時間、不算次數
      const now = await at(); if (!now) return;   // 關掉了
      if (now !== last) { last = now; await look(now); }
      if (now === 'count') for (const id of await choices(g)) await pick(g, id);
      const bar = g.page.locator(`${LIVE} [role="slider"]`).first();
      if (await bar.isVisible() && !await ready('next')) { await bar.focus(); for (let k = 0; k < 12; k++) await g.page.keyboard.press(now === 'trace' ? 'ArrowDown' : 'ArrowLeft'); await g.page.waitForTimeout(200); if (await ready('next')) await look(`${now}-到底`); }
      if (await ready('next')) { if (await at() !== last) continue; await next(g); await g.page.waitForTimeout(150); }   // 剛好換到下一段的話，先回去看那一段，不要搶著按掉
      else if (now === 'aim' && await ready('aim')) { await tap(g, hook('aim'), { timeout: 4000 }).catch(() => {}); await g.page.waitForTimeout(400); }   // 一按下去按鈕就會收走，工具可能以為沒按到：等短一點，下一輪再看
      else await g.page.waitForTimeout(250);
    }
    throw Error(`時光相機停在 ${last}`);
  },
  /** 證據板：每一張都點開，找到該找的地方，再挑出能當證據的 */
  async evidence(g, spec, look) {
    await look('板子');
    for (const item of spec.items) {
      await pick(g, item.id);
      for (const s of item.spots) if (s.find) await pick(g, s.id);
      await look(item.id); await next(g);
    }
    for (const id of spec.answer) await pick(g, id);
    await look('挑好證據'); await next(g); await look('證據成立'); await next(g);
  },
  /** 舊地圖：拉回最早的那一年，點出答案在哪一區（可能不只一個） */
  async mappin(g, spec, look) {
    await look('打開'); if (spec.years?.length > 1) { await tap(g, hook('year', spec.years[0].id)); await look(spec.years[0].id); }
    for (const id of [spec.answer].flat()) await pick(g, id);
    await look('找到'); await next(g);
  },
  /** 年代軸：點兩張交換，排好之後檢查；中間有空白的那一段要走過去 */
  async timeline(g, spec, look) {
    await look('打散');
    for (const [i, want] of spec.answer.entries()) {
      const now = await choices(g); if (now[i] === want) continue;
      await pick(g, now[i]); await pick(g, want);
      await g.page.waitForFunction(([s, i, want]) => document.querySelectorAll(s)[i]?.dataset.id === want, [hook('pick'), i, want], { timeout: 5000 });
    }
    await look('排好'); await next(g);
    if (spec.gap) {
      await look('中間空白'); await next(g);
      const done = g.page.locator(`${hook('next')}:not(:disabled)`), forward = g.page.locator(hook('walk')), from = Date.now(); let seen = false;
      while (Date.now() - from < 30000 && !await done.isVisible()) { if (await forward.isVisible()) await tap(g, forward, { timeout: 2000 }).catch(() => {}); await g.page.waitForTimeout(120); if (!seen && Date.now() - from > 1500) { seen = true; await look('走過空白'); } }
    }
    await look('完成'); await next(g);
  },
  /** 寄語：挑一張明信片，貼郵票、寄出 */
  async message(g, spec, look) {
    await look('攤開'); await pick(g, 0); for (const step of ['挑好', '翻面', '貼郵票', '貼到牆上']) { await look(step); await next(g); }
  },
  /** 百年展：三張卡、封面、結語，把歪掉的框扶正，開燈 */
  async exhibit(g, spec, look) {
    await look('挑卡'); for (const id of (await choices(g)).slice(0, 3)) await pick(g, id); await look('挑好三張'); await next(g);
    await look('封面'); await pick(g, 1); await next(g);
    await look('結語'); await pick(g, 0); await next(g);
    await look('歪掉的框'); for (const id of await choices(g, '[data-crooked]')) await pick(g, id); await look('扶正'); await next(g);
    await look('開燈'); await g.page.waitForFunction(s => /完成/.test(document.querySelector(s)?.textContent || ''), hook('next'), { timeout: 15000 }); await look('完成'); await next(g);
  },
  /** 配對：左邊一張、右邊一張。先故意配錯一次，確認彈得回來 */
  async pair(g, spec, look) {
    await look('散開'); const list = Object.entries(spec.answer); if (list.length > 1) { await pick(g, list[0][0]); await pick(g, list[1][1]); await look('配錯'); }
    for (const [i, [l, r]] of list.entries()) { await pick(g, l); await pick(g, r); await g.page.locator(`${hook('pick', l)}[aria-disabled="true"]`).waitFor({ timeout: 5000 }); await g.page.waitForTimeout(320); if (!i) await look('合起一對'); }
    await look('全部合起來'); await next(g);
  },
  /** 拼圖：一塊一塊放回自己的格子；歪的在格子裡點到轉正 */
  async assemble(g, spec, look) {
    await look('散開'); const total = (spec.cols || 2) * (spec.rows || 2);
    for (let i = 0; i < total; i++) {
      const part = g.page.locator(`${hook('pick', i)}`), done = () => part.evaluate(n => n.classList.contains('in')); await pick(g, i); await tap(g, hook('slot', i));
      for (let k = 0; k < 4 && !await done(); k++) await pick(g, i);
      assert.ok(await done(), `第 ${i} 塊放不進去`); if (i === total >> 1) await look('拼到一半');
    }
    await look('拼好了'); await next(g);
  },
  /** 分類：一次一張，丟進對的籃子。第一張先丟錯一次，確認彈得回來 */
  async bins(g, spec, look) {
    await look('第一張'); const ready = id => g.page.waitForFunction(([s, id]) => { const n = document.querySelector(s); return n && n.dataset.id === id && !n.classList.contains('fly'); }, [hook('card'), id], { timeout: 8000 });
    for (const [i, card] of spec.cards.entries()) {
      await ready(card.id); if (!i) { await tap(g, hook('bin', spec.bins.find(b => b.id !== card.bin).id)); await g.page.waitForTimeout(300); await ready(card.id); await look('丟錯'); }
      await tap(g, hook('bin', card.bin)); if (i === 1) await look('丟對');
    }
    await g.page.locator(`${hook('next')}:not(:disabled)`).waitFor({ timeout: 8000 }); await look('分好了'); await next(g);
  },
  /** 選一個：每個都對，選第一個 */
  async choose(g, spec, look) { await look('攤開'); await pick(g, spec.options[0].id); await look('選好'); await next(g); await look('蓋章'); await next(g); },
};

/** 結案卷宗：看完收起來。mash：連點好幾下，只會關一次 */
export async function closeCase(g, { mash = false, look = async () => {} } = {}) {
  await waitSheet(g); const name = await openName(g); await look('卷宗');
  if (await isShell(g)) await tap(g, `${LIVE} .cu-foot button`);
  else if (mash) await g.page.evaluate(s => { const b = document.querySelector(s); for (let i = 0; i < 5; i++) b.click(); }, hook('next'));
  else await next(g);
  await waitClosed(g, name);
}

/** 版面檢查：按得到（觸控至少 44 px、正中間沒有被別的東西蓋住）、沒有超出畫面、沒有左右捲動、字沒有被切掉也不會太小 */
export async function checkLayout(g, note) {
  const bad = await g.page.evaluate(([s, touch]) => {
    const root = document.querySelector(s), list = []; if (!root) return list;   // 剛好收起來了
    const W = innerWidth, H = innerHeight, main = root.querySelector('.cu-main'), scroll = main && main.scrollHeight > main.clientHeight + 1;
    const name = n => `${n.tagName.toLowerCase()}${typeof n.className === 'string' && n.className ? '.' + n.className.trim().split(/\s+/).join('.') : ''}「${(n.getAttribute('aria-label') || n.textContent || '').trim().slice(0, 12)}」`;
    if (main && main.scrollWidth > main.clientWidth + 1) list.push(`內容左右超出 ${main.scrollWidth}／${main.clientWidth}`);
    const card = root.querySelector('.cu-card').getBoundingClientRect(); if (!root.classList.contains('see') && (card.top < -1 || card.bottom > H + 1 || card.left < -1 || card.right > W + 1)) list.push('卡片超出畫面');
    for (const n of root.querySelectorAll('button,a[href],input,[tabindex="0"]')) {
      const b = n.getBoundingClientRect(), style = getComputedStyle(n), inMain = scroll && main.contains(n); if (!b.width || style.visibility === 'hidden' || style.pointerEvents === 'none' || n.disabled || n.closest('[inert],[hidden]')) continue;
      if (touch && (b.width < 43.5 || b.height < 43.5)) list.push(`${name(n)} 太小 ${Math.round(b.width)}×${Math.round(b.height)}`);
      if (b.left < -1 || b.right > W + 1 || (!inMain && (b.top < -1 || b.bottom > H + 1))) list.push(`${name(n)} 超出畫面`);
      const x = b.left + b.width / 2, y = b.top + b.height / 2, box = main?.getBoundingClientRect(); if (x < 0 || y < 0 || x >= W || y >= H || (inMain && (y < box.top || y > box.bottom))) continue;
      const top = document.elementFromPoint(x, y); if (top && !n.contains(top) && !top.contains(n)) list.push(`${name(n)} 正中間被 ${name(top)} 蓋住`);
    }
    for (const n of root.querySelectorAll('*')) {
      if (n.closest('svg') || ![...n.childNodes].some(c => c.nodeType === 3 && c.data.trim())) continue;
      const style = getComputedStyle(n), b = n.getBoundingClientRect(); if (!b.width || style.visibility === 'hidden') continue;
      if (/hidden|clip/.test(style.overflow + style.overflowX + style.overflowY) && (n.scrollWidth > n.clientWidth + 2 || n.scrollHeight > n.clientHeight + 3)) list.push(`${name(n)} 字被切掉`);
      if (parseFloat(style.fontSize) < 11.5) list.push(`${name(n)} 字太小 ${style.fontSize}`);
    }
    return [...new Set(list)];
  }, [LIVE, g.touch]);
  assert.equal(bad.join('；'), '', `${note} 版面`);
}
