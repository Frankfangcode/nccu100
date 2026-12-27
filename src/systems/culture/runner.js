/**
 * 任務的對話、選項與玩法：把「說完才往下走」寫成 await，並保證任何時候都不會卡住。
 *
 *   - 一次只跑一件事（exclusive）：連點、同時按到兩個互動點，第二個直接忽略。
 *   - 對話被別的系統蓋掉、玩法畫面不見了：watch() 每半秒看一次，連續兩次不在就取消，不留半套狀態。
 *   - 玩法的程式第一次用到才下載。下載失敗、等太久、玩法出錯，都會收掉畫面、解開輸入鎖並提示。
 *   - 下載超過三秒就先放手，玩家可以繼續走動；背景接著下載，下次按就有了。
 */
import { state } from '../../core/state.js';
import { camera } from '../../core/engine.js';
import { resetHeldInput } from '../../core/input.js';
import { vel } from '../../core/gameplay.js';
import { player } from '../../actors/player.js';
import { fill } from '../../content/index.js';
import { dlg, openDialog, toast } from '../../ui/dialog.js';
import { openChoice } from '../../ui/choice.js';
import { lines } from './progress.js';
import { gaze, stage, unstage } from './stage.js';

const LOAD_TIMEOUT = 20000, PATIENCE = 3000;
class Cancelled extends Error {}

let running = false, waiting = null;
/** 有任務對話或玩法正在進行 */
export const isRunning = () => running;

export async function exclusive(fn) {
  if (running) return false;
  running = true;
  try { await fn(); return true; }
  catch (error) {
    if (!(error instanceof Cancelled)) { if (!error.slow) console.warn('[culture]', error); toast(error.userMessage || '剛剛沒有完成，再試一次就好。'); }
    return false;
  } finally { running = false; waiting = null; unstage(); }
}

/** 等一個畫面的結果。alive 說明畫面還在不在，連續兩次不在就當作被打斷；gone 是被打斷時要丟的錯誤 */
function wait(start, alive, gone = () => new Cancelled()) {
  return new Promise((resolve, reject) => {
    const mine = waiting = { alive, missed: 0, cancel: () => reject(gone()) };
    const end = settle => value => { if (waiting === mine) waiting = null; settle(value); };
    start(end(resolve), end(reject));
  });
}
/** 每半秒檢查一次等待中的畫面 */
export function watch() {
  if (abandoned && !running && sheet()) { abandoned = false; closeSheet(); }
  if (!waiting) return;
  waiting.missed = waiting.alive() ? 0 : waiting.missed + 1;
  if (waiting.missed >= 2) { const w = waiting; waiting = null; w.cancel(); }
}

/** 說幾句話；沒有台詞就直接往下。npc 是說話的人，鏡頭會先移到兩個人旁邊（stage.js）；look 是自己寫的鏡頭，看著台詞在講的那樣東西 */
export async function say(title, list, npc, look) {
  const words = lines(list).map(fill); if (!words.length) return;
  if (look) await gaze(look, npc); else if (npc) await stage(npc);
  await wait(done => { openDialog(title, words, () => done()); if (npc) state.talkFocus = { x: npc.g.position.x, z: npc.g.position.z }; }, () => !dlg.hidden);
}
export const choose = options => wait(done => openChoice(options, done), () => !!document.getElementById('choice'));

/* ---------- 玩法介面：src/ui/culture/index.js，第一次用到才下載 ---------- */
/** 開著的玩法畫面（ui/culture/shell.js）；收起來的動畫中會是 inert，不算 */
const sheet = () => document.querySelector('#culture-sheet:not([inert])');
const closeSheet = () => sheet()?.querySelector('.cu-close')?.click();

let job = null, misses = 0, abandoned = false;   // job：玩法介面的下載；misses：連續幾次沒載到；abandoned：等太久而放棄的玩法，之後才載入完的話由 watch 收掉
function fail(message, cause) { const e = new Error(message, { cause }); e.userMessage = message; return e; }
/** 有些瀏覽器會記住失敗的下載，再按幾次都一樣，所以第二次就直接請玩家重新整理 */
const notLoaded = cause => fail(++misses < 2 ? '玩法沒有載入成功。檢查網路，或重新整理再試一次。' : '網路好像斷了，重新整理網頁再試一次。', cause);
/** 下載玩法介面。重複叫會等同一次下載；失敗了下次叫會再試 */
export const loadUi = () => (job ||= import('../../ui/culture/index.js').catch(error => { job = null; throw error; }));
/** 最多等到 until；還沒好就先放手，下載在背景繼續 */
function patient(work, until) {
  let timer; const late = new Promise((_, reject) => { timer = setTimeout(() => reject(Object.assign(fail('還在下載，等一下再按一次。'), { slow: true })), Math.max(0, until - performance.now())); });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}
/** 每一種畫面還要下載自己那一包：warm() 要的參數 */
const warmFor = { runActivity: (id, ctx) => [id, false, ctx?.spec, ctx?.plays], showCaseFile: () => ['', true], openExhibitView: () => ['exhibit'] };
/**
 * 叫出玩法介面的某個功能，等它收起來。
 * 從下載到收起來都維持 state.busy：警察、下雨、路人這些系統看到就不會插進來，互動鍵也會收著。
 * 結束後不管成功、關掉或出錯，都把畫面、輸入鎖、鏡頭、主角和按住的鍵還原成開始前的樣子。
 */
export async function callUi(name, ...args) {
  const lock = !!state.bzBoothBrowsing, view = state.viewCam ?? null, zoom = camera.zoom, hero = player.visible, began = performance.now();
  let seen = false;
  const open = () => { const on = !!sheet(); seen ||= on; return on; };
  const slow = setTimeout(() => { if (!open()) toast('準備中，等一下下。'); }, 600);
  state.busy = true; vel.set(0, 0, 0);
  try {
    const until = began + PATIENCE, parts = await patient(loadUi(), until); await patient(parts.warm?.(...warmFor[name]?.(...args) || []), until);
    // 都下載好了才打開；萬一畫面還是一直沒出現，也要有期限
    const result = await wait((done, error) => Promise.resolve(parts[name](...args)).then(done, error),
      () => open() || (!seen && performance.now() - began < LOAD_TIMEOUT), () => (seen ? new Cancelled() : notLoaded()));
    misses = 0; return result;
  } catch (error) {
    open(); abandoned = !seen && !error.slow;
    throw seen || error.userMessage || error instanceof Cancelled ? error : notLoaded(error);
  } finally {
    clearTimeout(slow); closeSheet();
    state.busy = false; state.bzBoothBrowsing = lock; state.viewCam = view; player.visible = hero;
    if (camera.zoom !== zoom) { camera.zoom = zoom; camera.updateProjectionMatrix(); }
    resetHeldInput(); vel.set(0, 0, 0);
  }
}
