/**
 * 任務系統的入口（src/systems/culture/index.js）：沒載好、下載失敗、裡面丟錯，都不可以連累手帳和原本的百年秘寶。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { G, stage } from './lib/culture-harness.mjs';

stage();
const src = new URL('../src/systems/culture/index.js', import.meta.url).href, { state } = await import(new URL('../src/core/state.js', import.meta.url).href);
Object.assign(state, { flags: new Set(), started: true });
const settle = () => new Promise(done => setImmediate(() => setImmediate(done))), warned = []; console.warn = (...a) => { warned.push(a.map(String).join(' ')); };
const timers = []; globalThis.setTimeout = (fn, ms) => { timers.push([fn, ms]); };   // 重試的計時器由測試自己按
const EMPTY = { cultureProgress: null, cultureLines: [], cultureGuide: null, culturePlace: null };

test('還沒載好：當作沒有任務；載好之後才有；裡面丟錯也只回傳安全值，同一處只警告一次', async () => {
  let ready; G.engine = () => new Promise(done => { ready = done; }); const C = await import(src + '?a');
  for (const [name, none] of Object.entries(EMPTY)) assert.deepEqual(C[name]('x'), none, name); assert.equal(await C.openLine('life'), false); assert.equal(await C.cardPic({}), null); C.focusChapter('life'); C.followCulture(true); await C.openExhibit();
  const progress = {}; let boom = false; const fn = value => () => { if (boom) throw Error('內容壞了'); return value; };
  ready({ cultureProgress: fn(progress), cultureLines: fn([1]), cultureGuide: fn({ line: '↑' }), culturePlace: fn({ x: 1 }), openLine: async () => fn(true)(), cardPic: async () => fn('照片')(), focusChapter: fn(), followCulture: fn(), openCaseFile: async () => fn()(), openExhibit: async () => fn()() }); await settle();
  assert.equal(C.cultureProgress(), progress, '同一個物件'); assert.deepEqual(C.cultureLines(), [1]); assert.equal(await C.openLine('life'), true); assert.equal(await C.cardPic({}), '照片'); assert.deepEqual(warned, []);
  boom = true; for (let i = 0; i < 5; i++) for (const [name, none] of Object.entries(EMPTY)) assert.deepEqual(C[name]('x'), none, name);
  assert.equal(await C.openLine('life'), false); assert.equal(await C.cardPic({}), null); C.focusChapter('life'); C.followCulture(false); await C.openCaseFile('life'); await C.openExhibit();
  assert.equal(warned.length, 10, '十個函式各警告一次，不洗版'); boom = false; assert.equal(C.cultureProgress(), progress, '好了就恢復');
});

test('下載失敗會再試，愈隔愈久；失敗兩次請玩家重新整理，只說一次', async () => {
  warned.length = 0; G.toasts = []; let tries = 0; G.engine = async () => { tries++; throw Error('斷線'); }; const C = await import(src + '?b'); await settle();
  assert.deepEqual([tries, timers.at(-1)[1], G.toasts.length], [1, 2000, 0], '第一次先不打擾'); for (let i = 0; i < 6; i++) { timers.at(-1)[0](); await settle(); }
  assert.equal(tries, 7); assert.equal(timers.at(-1)[1], 60000, '最久一分鐘一次'); assert.deepEqual(G.toasts, ['校園任務沒有載入。網路好像斷了，重新整理網頁再試一次。']); assert.equal(C.cultureProgress(), null);
  G.engine = async () => ({ cultureProgress: () => 1 }); timers.at(-1)[0](); await settle(); assert.equal(C.cultureProgress(), 1, '網路回來就接上');
});

test('?culture=0：什麼都不下載', async () => {
  location.search = '?culture=0'; let tries = 0; G.engine = async () => { tries++; return {}; }; const C = await import(src + '?c'); await settle(); assert.equal(C.cultureEnabled, false); assert.equal(tries, 0); assert.equal(C.cultureProgress(), null); location.search = '';
});
