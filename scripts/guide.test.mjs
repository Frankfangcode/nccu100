/**
 * 誰在帶路（src/systems/guide）：先單獨測規則，再把真的任務系統、真的總機接起來跑，3D 和對話框換成替身。
 * 真的走過去、足跡的顏色、畫面，由 scripts/map-smoke.mjs 在遊戲裡驗證。
 */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { G, every, stage } from './lib/culture-harness.mjs';
import { createArbiter, samePlace } from '../src/systems/guide/arbiter.js';

/* ---------- 規則 ---------- */
const A = { room: null, x: 0, z: 0, name: '甲' }, B = { room: null, x: 60, z: 0, name: '乙' }, HILL = { room: 'uphill-teaching', x: 0, z: 0, name: '山上' };
test('最後一次按的算數：旗子、攤位後選的換掉先選的，任務只是等著', () => {
  const a = createArbiter(); assert.equal(a.lead, ''); a.setQuest(A); assert.equal(a.lead, 'quest');
  assert.equal(a.plant(B), 'flag'); assert.deepEqual([a.lead, a.own.name, a.quest.name], ['flag', '乙', '甲']); a.visit(HILL); assert.deepEqual([a.lead, a.own.kind], ['booth', 'booth']); a.plant(B); assert.equal(a.lead, 'flag');
  assert.equal(a.release().name, '乙'); assert.equal(a.lead, 'quest'); assert.equal(a.release(), null, '沒有東西可以收');
});
test('任務往前走、換一條、沒有目標，都搶不走旗子', () => {
  const a = createArbiter(); a.setQuest(A); a.plant(B); for (const next of [HILL, null, B, A]) { a.setQuest(next); assert.equal(a.lead, 'flag'); } a.release(); assert.equal(a.lead, 'quest');
});
test('選的地方就是任務要去的地方：當成任務，原本插的旗也收掉；同樣的座標在別張地圖不算', () => {
  const a = createArbiter(); a.setQuest(A); a.plant(B); assert.equal(a.plant({ ...A, x: 2.5, z: 2 }), 'quest'); assert.deepEqual([a.lead, a.own], ['quest', null]);
  assert.equal(a.plant({ ...HILL }), 'flag'); assert.equal(samePlace(A, { x: 0, z: 0 }), true, '沒寫 room 就是山下'); assert.equal(samePlace(A, null), false);
});
test('整個畫面被接管時全部收起來，結束後原樣放回；只收指定的那一種', () => {
  const a = createArbiter(); a.setQuest(A); a.plant(B); a.hold(true); assert.equal(a.lead, ''); a.hold(false); assert.equal(a.lead, 'flag');
  assert.equal(a.release('booth'), null); assert.equal(a.lead, 'flag'); assert.ok(a.release('flag')); assert.equal(a.lead, 'quest');
});

/* ---------- 跟任務系統一起跑 ---------- */
stage({
  '/src/systems/guide/flag.js': 'export const setFlag = f => { globalThis.G.post = f; }, waveFlag = () => {}, flagInfo = () => globalThis.G.post;',
  '/src/world/registry.js': `export const world = { interiors: { "siwei-hall": { name: "四維堂", entrance: { x: 0, z: -74 }, exit: { x: 300, z: 23 } }, "uphill-teaching": { name: "山上校區教學區", entrance: { x: 88, z: -210, auto: true }, exit: { x: -109, z: 142 } },
    "uphill-campus": { name: "山上校區宿舍區", entrance: { x: 32.2, z: -88.5 }, exit: { x: 5, z: 6 } } } };`,
});
const src = new URL('../src/', import.meta.url).href, load = path => import(src + path), frames = []; globalThis.requestAnimationFrame = fn => { frames.push(fn); G.frame = fn; };
const { state } = await load('core/state.js'), { pos } = await load('core/gameplay.js'), { dlg, closeDialog } = await load('ui/dialog.js'), GUIDE = await load('systems/guide/index.js'), C = await load('systems/culture/engine.js');
const T = globalThis.__culture, QUESTS = (await load('content/culture-quests.json')).default, ROUTES = (await load('systems/guide/routes.json')).default;
const turn = () => new Promise(done => setTimeout(done, 1)), until = async (ok, what) => { for (let i = 0; i < 400; i++) { if (ok()) return; await turn(); } assert.fail(`等不到：${what}`); };
let clock = 0; const step = (n = 1) => { for (let i = 0; i < n; i++) { const list = frames.splice(0); clock += 16; list.forEach(fn => fn(clock)); } };
const upTo = (chapter, id) => { const flags = []; for (const c of QUESTS.chapters) for (const s of c.steps) { if (s.flag) flags.push(s.flag); if (c.id === chapter && s.id === id) return flags; } throw Error(id); };
const goal = place => T.places[place], FAR = { name: '中正圖書館', room: null, x: -46, z: -93.5 };
function begin({ flags = upTo('m01', 'asked'), room = null, ...rest } = {}) {
  GUIDE.release(); for (const f of state.flags) state[f] = false; state.flags.clear(); flags.forEach(f => { state.flags.add(f); state[f] = true; });
  Object.assign(state, { started: true, busy: false, driving: false, holdPang: false, haveMap: true, isEagle: false, room, yaw: 0, ...rest }); Object.assign(pos, { x: 0, y: 0, z: 20 }); Object.assign(G, { said: [], toasts: [], choice: null, sheet: null, way: null });
  G.ui = async () => ({ done: true, data: {} }); C.focusChapter(null); C.followCulture(true); T.refresh(); step(2);
}
await until(() => { every.forEach(fn => fn()); return T.places.aye; }, '主線載好'); begin(); await until(() => G.navLoaded, '算路程式');
beforeEach(() => begin());

test('插旗：足跡馬上換成旗子的，任務的目標和標記都還在；改回任務就換回來', async () => {
  const mark = G.mark; assert.equal(G.nav.x, goal('octagon-view').x); assert.ok(!G.nav.own);
  assert.equal(GUIDE.plant(FAR), 'flag'); assert.deepEqual([G.nav.x, G.nav.own, G.nav.final], [FAR.x, true, true]); assert.equal(G.mark, mark, '金色標記不動'); assert.equal(C.cultureProgress().tracked.placeId, 'octagon-view');
  await until(() => G.post, '3D 的旗子'); assert.deepEqual([G.post.x, G.post.room], [FAR.x, null]); assert.match(GUIDE.ownGuide().line, /公尺$/); assert.equal(GUIDE.ownGuide(), GUIDE.ownGuide(), '字沒變就回同一個物件');
  assert.equal(GUIDE.release(), true); assert.equal(G.nav.x, goal('octagon-view').x); assert.equal(G.post, null); assert.equal(GUIDE.ownGuide(), null);
});
test('任務完成一步、切換章節、接新的，旗子都不動；放掉之後直接是最新的任務', () => {
  GUIDE.plant(FAR); state.flags.add('culture_m01_observed'); every.forEach(fn => fn()); assert.equal(C.cultureProgress().tracked.stepId, 'compared'); assert.equal(G.nav.x, FAR.x);
  C.focusChapter('m02'); T.refresh(); assert.equal(G.nav.x, FAR.x); assert.equal(GUIDE.guideLead(), 'flag'); GUIDE.release(); assert.equal(G.nav.x, goal(C.cultureProgress().tracked.placeId).x);
});
test('走到旗子旁邊自動收旗，提示一次，足跡還給任務；飛過上空、轉場中不算到', () => {
  GUIDE.plant(FAR); Object.assign(pos, { x: FAR.x + 1, z: FAR.z, y: 25 }); step(3); assert.ok(GUIDE.ownPlace(), '在天上飛過去不收'); pos.y = 0; state.busy = true; step(3); assert.ok(GUIDE.ownPlace(), '轉場或玩法中先不收');
  state.busy = false; step(3); assert.equal(GUIDE.ownPlace(), null); assert.deepEqual(G.toasts, ['到了中正圖書館，任務接著帶路']); assert.equal(G.nav.x, goal('octagon-view').x); step(5); assert.equal(G.toasts.length, 1);
});
test('從旗子旁邊的門走進那棟樓，也算到了；走進別棟不算', () => {
  GUIDE.plant({ name: '四維堂', room: null, x: 0, z: -74.8 }); pos.z = -60; step(); state.room = 'siwei-hall'; Object.assign(pos, { x: 300, z: 20 }); step(3); assert.equal(GUIDE.ownPlace(), null); assert.equal(G.toasts[0].slice(0, 5), '到了四維堂');
  state.room = null; step(); GUIDE.plant(FAR); step(); state.room = 'siwei-hall'; step(3); assert.ok(GUIDE.ownPlace()); assert.deepEqual([G.nav.leave, G.nav.own], [true, true], '先帶出門口'); state.room = null; step(2); assert.equal(G.nav.x, FAR.x);
});
test('目的地在別張地圖：先到橋頭或公車站，換了地圖自己接著帶到最後', () => {
  const bai = { name: '百年樓', room: 'uphill-teaching', x: -60.5, z: 2.5 }; GUIDE.plant(bai); assert.deepEqual([G.nav.x, G.nav.z, G.nav.final], [88, -210, false]); assert.match(GUIDE.ownGuide().line, /^先去渡賢橋/); assert.match(GUIDE.ownGuide().hint, /過渡賢橋/);
  Object.assign(pos, { x: 88, z: -209 }); step(3); assert.ok(GUIDE.ownPlace(), '到橋頭不收旗'); state.room = 'uphill-teaching'; Object.assign(pos, { x: -100, z: 128 }); step(2); assert.deepEqual([G.nav.x, G.nav.final], [bai.x, true]);
  GUIDE.plant({ name: '自強九舍', room: 'uphill-campus', x: 24, z: -27.8 }); assert.deepEqual([G.nav.x, G.nav.name], [-36.4, '公車站'], '教學區到宿舍區有直達公車'); GUIDE.plant(FAR); assert.match(GUIDE.ownGuide().line, /^先下山/);
});
test('旗子剛好插在任務的地點：就是任務，不另外插旗', () => {
  GUIDE.plant(FAR); const p = goal('octagon-view'); assert.equal(GUIDE.plant({ name: '八角亭', room: null, x: p.x + 1, z: p.z + 2 }), 'quest'); assert.equal(GUIDE.ownPlace(), null); assert.ok(!G.nav.own); assert.equal(G.nav.x, p.x);
});
test('相機玩法把畫面接管時足跡收起來，結束後還是旗子在帶路', async () => {
  GUIDE.plant(FAR); let end; G.ui = name => (name === 'runActivity' ? new Promise(done => { end = done; }) : undefined); const p = goal('octagon-view'); Object.assign(pos, { x: p.x, z: p.z, y: p.y }); const spot = (await load('core/gameplay.js')).spots.find(s => s.id === 'culture-octagon-view'); assert.ok(spot.ok()); spot.fn();
  for (let i = 0; i < 60 && !end; i++) { if (!dlg.hidden) closeDialog(); await turn(); } assert.equal(G.nav, null, '玩法中沒有足跡'); assert.ok(GUIDE.ownPlace(), '旗子沒有被取消');
  end({ done: false }); for (let i = 0; i < 60 && T.isRunning(); i++) { if (!dlg.hidden) closeDialog(); await turn(); } await turn(); step(); assert.equal(G.nav?.x, FAR.x);
});
test('包種茶節的攤位：交給同一個總機，只收自己的；沒有任務時也能帶路', () => {
  C.followCulture(false); assert.equal(G.nav, null); GUIDE.visitBooth({ name: 'D26', x: 3, z: -30 }); assert.deepEqual([G.nav.x, GUIDE.guideLead(), G.post], [3, 'booth', null]); Object.assign(pos, { x: 3, z: -30 }); step(3); assert.ok(GUIDE.ownPlace(), '攤位走到了也留著，活動地圖自己會說到了');
  GUIDE.plant(FAR); GUIDE.visitBooth(null); assert.equal(GUIDE.guideLead(), 'flag', '清除攤位不會收掉後來插的旗'); GUIDE.release(); assert.equal(G.nav, null);
});
test('換誰帶路會通知；同一時間交給算路程式的只有一個目標', () => {
  let calls = 0; const off = GUIDE.onGuide(() => { calls++; }); GUIDE.plant(FAR); assert.ok(calls > 0); const now = calls; step(5); assert.equal(calls, now, '沒有變就不通知'); off(); GUIDE.release(); assert.equal(calls, now);
});
test('先去哪裡的規則跟任務的地點表一樣，兩邊不能各寫各的', () => {
  const { routes } = JSON.parse(fs.readFileSync(new URL('../src/content/culture-places.json', import.meta.url), 'utf8'));
  for (const [id, r] of Object.entries(ROUTES)) for (const key of ['room', 'x', 'z', 'name', 'hint', 'leave']) assert.equal(r[key], routes[id][key], `${id} 的 ${key}`);
});
