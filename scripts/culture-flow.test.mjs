/**
 * 在 Node 裡把《失落的百年記憶》整條跑一遍：真的任務系統（src/systems/culture）加上正式內容檔，
 * 3D、對話框、玩法介面、存檔換成替身。幾百毫秒跑完，專抓流程與邊界：連點、被打斷、載入失敗、
 * 備援地點、信函、活動中途進出、雄鷹、重選展覽。畫面和真的走路由 culture-smoke.mjs 驗收。
 */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { G, every, stage } from './lib/culture-harness.mjs';

stage();

const src = new URL('../src/', import.meta.url).href, load = path => import(src + path);
const [{ state }, { pos, spots }, { crystals }, { dlg, openDialog, closeDialog }, { camera }, { player }, C] = [await load('core/state.js'), await load('core/gameplay.js'), await load('systems/stories.js'), await load('ui/dialog.js'), await load('core/engine.js'), await load('actors/player.js'), await load('systems/culture/engine.js')];
const QUESTS = (await load('content/culture-quests.json')).default, T = globalThis.__culture;

/* ---------- 玩家的動作 ---------- */
const turn = () => new Promise(done => setTimeout(done, 1));   // 動態 import 要等載入器回應，只讓出一輪不夠
const until = async (ok, what) => { for (let i = 0; i < 400; i++) { if (ok()) return; await turn(); } assert.fail(`等不到：${what}`); };
/** 每半秒那一次檢查 */
const tick = () => every.forEach(fn => fn());
const has = flag => state.flags.has(flag), stepOf = (c, s) => QUESTS.chapters.find(x => x.id === c).steps.find(x => x.id === s);
/** 到某一步為止都做完的旗標 */
function upTo(chapter, step) { const flags = []; for (const c of QUESTS.chapters) for (const s of c.steps) { if (s.flag) flags.push(s.flag); if (c.id === chapter && s.id === step) return flags; } throw Error(`${chapter}/${step}`); }

/** 換一個存檔重新開始 */
function begin({ flags = [], got = [], room = null, ...rest } = {}) {
  assert.equal(T.isRunning(), false, '上一個情境沒有收乾淨'); assert.ok(!G.staged, '對話的鏡頭沒有還回去');
  for (const f of state.flags) state[f] = false; state.flags.clear(); flags.forEach(f => { state.flags.add(f); state[f] = true; });
  Object.assign(state, { started: true, busy: false, bzBoothBrowsing: false, viewCam: null, driving: false, holdPang: false, haveMap: true, haveLetter: false, isEagle: false, room, yaw: 0, ...rest });
  crystals.forEach(c => { c.got = got.includes(c.id); }); pos.y = 0; camera.zoom = 1; player.visible = true;
  Object.assign(G, { said: [], toasts: [], choice: null, sheet: null, way: null, saved: null, runs: [], warmed: null });
  // 預設的玩法：馬上完成，展覽和寄語交出選擇
  G.ui = async (name, ...args) => { G.runs.push([name, args[0]?.id ?? args[0], args[1]]); if (name !== 'runActivity') return undefined;
    return { done: true, data: args[0] === 'exhibit' ? { cards: ['BLD-003', 'BLD-004', 'HIS-001'], cover: 1, note: 0 } : args[0] === 'message' ? { msg: 2 } : {} }; };
  C.focusChapter(null); C.followCulture(true); G.frame(0); T.refresh();
}
beforeEach(() => begin());

const spotAt = id => T.npcAt(id)?.spot || spots.find(s => s.id === 'culture-' + id);
const goTo = id => { const p = T.places[id], s = spotAt(id); state.room = p.room || null; G.frame(0); Object.assign(pos, { x: p.x, z: p.z, y: (T.npcAt(id)?.g.position.y) ?? p.y }); return s || spotAt(id); };
/** 走過去按互動鍵 */
function press(id) { const s = goTo(id); assert.ok(s?.ok(), `${id} 按不到`); s.fn(); }
/** 一直往下看，直到整件事結束；pick 決定每一次選項選哪個 */
async function play(pick = 0) {
  for (let i = 0; i < 200; i++) { if (!T.isRunning()) return; if (!dlg.hidden) closeDialog(); else if (G.choice) G.choice.pick(pick); else if (G.hold) return; await turn(); }
  assert.fail('流程沒有結束');
}
const act = async (id, pick) => { press(id); await play(pick); };
const goal = () => C.cultureProgress().tracked && [C.cultureProgress().tracked.chapterId, C.cultureProgress().tracked.stepId].join('/');
/** 沒有任何鎖留著 */
const assertFree = () => assert.deepEqual({ busy: state.busy, booth: state.bzBoothBrowsing, view: state.viewCam, zoom: camera.zoom, hero: player.visible, run: T.isRunning(), dlg: dlg.hidden }, { busy: false, booth: false, view: null, zoom: 1, hero: true, run: false, dlg: true });
/** 開著不動的玩法；回傳關掉它的方法 */
function holdUi({ open = true } = {}) {
  let end; G.hold = true; G.ui = name => { G.runs.push([name]); state.bzBoothBrowsing = true; state.viewCam = [1, 2, 3, 4, 5, 6]; camera.zoom = 0.3; player.visible = false;
    if (open) G.sheet = { querySelector: () => ({ click: () => { G.sheet = null; end({ done: false }); } }) }; return new Promise((done, fail) => { end = done; G.fail = fail; }); };
  return value => { G.sheet = null; G.hold = false; end(value); };
}

/* ---------- 情境 ---------- */
test('從第一句話玩到百年展：每一步都用帶路指的地方完成，兩章先後都可以', async () => {
  for (let i = 0; i < 3; i++) { tick(); await turn(); } assert.equal(G.navLoaded, undefined, '沒接任務的人不下載帶路演算法');
  for (const order of [['m01', 'm02'], ['m02', 'm01']]) {
    begin({ haveMap: false });
    assert.equal(goal(), null); assert.equal(G.mark.npc.id, 'culture-aye', '還沒接任務也看得到可以接的人'); assert.equal(G.nav, null);
    await act('aye', 1); assert.deepEqual([...state.flags], [], '婉拒不寫旗標');
    await act('aye'); assert.ok(has('culture_m00_accept')); assert.ok(G.saved.includes('culture_m00_accept'), '立刻存檔'); assert.ok(G.toasts.some(t => /接下任務/.test(t)));
    assert.equal(goal(), 'm00/map'); assert.deepEqual([G.nav.x, G.nav.final], [0, false], '先帶到四維堂門口'); assert.equal(G.mark.id, 'way');
    state.room = 'siwei-hall'; G.frame(0); assert.equal(G.mark.npc.id, 'principal', '進門之後標在校長頭上'); state.haveMap = true; state.room = null; G.frame(0);
    for (const chapter of ['m00', ...order, 'm03', 'm04']) for (const s of QUESTS.chapters.find(c => c.id === chapter).steps) if (s.flag && !has(s.flag)) {
      C.focusChapter(chapter); assert.equal(goal(), `${chapter}/${s.id}`); goTo(s.place); assert.ok(G.nav.final && (G.mark.npc?.spot || G.mark), '到了那張地圖，三個指示指同一個地方');
      await act(s.place); assert.ok(has(s.flag), s.flag); assert.ok(G.saved.includes(s.flag)); assertFree();
    }
    const end = C.cultureProgress(); assert.equal(end.finished, true); assert.equal(G.nav, null); assert.equal(G.mark, null); assert.ok(end.cards.every(c => c.state === 'deep'));
    assert.deepEqual([...state.flags].filter(f => /_(ex|cover|note|msg)_/.test(f)).sort(), ['culture_cover_1', 'culture_ex_BLD-003', 'culture_ex_BLD-004', 'culture_ex_HIS-001', 'culture_msg_2', 'culture_note_0']);
    assert.equal(G.runs.filter(r => r[0] === 'showCaseFile').length, 5, '每章一份卷宗，不多不少');
  }
});

test('玩法拿到整個地點（廣角、樓層高度都在）、已找到的卡片和上次的選擇', async () => {
  begin({ flags: upTo('m01', 'asked') }); press('octagon-view'); await until(() => G.warmed, '預先下載'); assert.deepEqual([G.warmed[0], G.runs.length], ['octagon-look', 0], '還在看對話就先下載那一種玩法'); await play(); const ctx = G.runs[0][2];
  assert.equal(ctx.place, T.places['octagon-view']); assert.ok(ctx.place.view && ctx.place.zoom && Number.isFinite(ctx.place.y)); assert.ok(ctx.haveCards.includes('BLD-001')); assert.deepEqual(ctx.saved, { cards: [], cover: null, note: null, msg: null });
  assert.deepEqual([await C.cardPic({ id: 'BLD-001' }), await C.cardPic({ id: '壞掉' })], [{ photo: 'BLD-001' }, null], '照片下載失敗就用預設圖示，不丟錯誤');
});

test('連點互動鍵：只跑一次，對話只開一次，結束後同一步不會再結算', async () => {
  begin({ flags: upTo('m00', 'stone') }); const s = goTo('aye');
  for (let i = 0; i < 6; i++) s.fn(); assert.equal(s.ok(), false, '進行中互動點先收起來'); await play();
  assert.equal(G.runs.filter(r => r[0] === 'showCaseFile').length, 1); assert.equal(G.said.filter(d => d[1] === stepOf('m00', 'complete').lines[0]).length, 1);
  G.runs = []; await act('aye'); assert.deepEqual(G.runs, [], '說過的結案不會再結一次'); assertFree();
  C.openCaseFile('m00'); C.openCaseFile('m00'); C.openExhibit(); await play(); assert.deepEqual(G.runs.map(r => r[0]), ['showCaseFile'], '手帳裡連點卷宗也只開一份'); assertFree();
});

test('玩法關掉、出錯、畫面不見、一直沒載入：都不算完成，鎖和鏡頭全部還原，可以馬上再來', async () => {
  const fresh = () => begin({ flags: upTo('m01', 'asked') });
  const start = async () => { press('octagon-view'); await until(() => { if (!dlg.hidden) closeDialog(); return G.runs.length; }, '玩法開始'); assert.equal(state.busy, true, '玩法進行中一直維持 busy，別的系統才不會插進來'); assert.deepEqual([G.nav, G.mark], [null, null], '相機畫面裡沒有標記和足跡'); };
  const over = async () => { await until(() => !T.isRunning(), '結束'); await turn(); assertFree(); assert.equal(has('culture_m01_observed'), false); assert.equal(goal(), 'm01/observed'); assert.equal(G.nav.x, T.places['octagon-view'].x, '帶路放回來'); };
  fresh(); let close = holdUi(); await start(); close({ done: false }); await over();
  fresh(); holdUi(); await start(); G.hold = false; G.fail(new Error('壞掉')); await over(); assert.match(G.toasts.at(-1), /再試一次/); assert.equal(G.sheet, null, '出錯時留著的畫面也要收掉');
  fresh(); holdUi(); await start(); tick(); G.sheet = null; tick(); assert.equal(T.isRunning(), true, '只有一次不見不算'); tick(); G.hold = false; await over();
  fresh(); holdUi({ open: false }); await start(); tick(); tick(); assert.equal(T.isRunning(), true, '還在下載就繼續等'); G.clock += 21000; tick(); tick(); G.hold = false; await over(); assert.match(G.toasts.at(-1), /沒有載入成功/);
  let closed = 0; G.sheet = { querySelector: () => ({ click: () => { closed++; G.sheet = null; } }) }; tick(); assert.equal(closed, 1, '放棄之後才開出來的畫面，沒有人在等，收起來');
  fresh(); await act('octagon-view'); assert.ok(has('culture_m01_observed')); assertFree();
});

test('下載超過三秒：先解鎖、可以繼續走，提示等一下再按；背景下載好了，再按就有。卷宗沒等到也不影響完成', async () => {
  const real = globalThis.setTimeout, warn = console.warn, warned = []; let done; const wait = () => { G.warmJob = new Promise(ok => { done = ok; }); }; console.warn = (...a) => warned.push(a.join(' '));
  globalThis.setTimeout = (fn, ms) => real(fn, ms > 2000 ? 5 : ms);   // 三秒縮成一下子
  try {
    begin({ flags: upTo('m01', 'asked') }); wait(); await act('octagon-view'); await turn(); assertFree(); assert.equal(G.toasts.at(-1), '還在下載，等一下再按一次。'); assert.deepEqual([G.runs.length, has('culture_m01_observed'), goal(), G.nav.x], [0, false, 'm01/observed', T.places['octagon-view'].x]);
    done(); await turn(); assert.equal(G.runs.length, 0, '下載好之後不會自己跳出來'); await act('octagon-view'); assert.ok(has('culture_m01_observed'));
    begin({ flags: upTo('m00', 'stone') }); wait(); await act('aye'); await turn(); assertFree(); assert.ok(has('culture_m00_complete') && G.saved.includes('culture_m00_complete')); assert.equal(G.toasts.at(-1), '卷宗還在下載，等一下從手帳看。'); done(); await C.openCaseFile('m00'); assert.deepEqual(G.runs.map(r => r[0]), ['showCaseFile']);
    assert.deepEqual(warned, [], '慢不算錯誤');
  } finally { G.warmJob = undefined; globalThis.setTimeout = real; console.warn = warn; }
});

test('玩法連續兩次沒載到：第二次就請玩家重新整理，不要一直叫人再按', async () => {
  begin({ flags: upTo('m01', 'asked') }); await act('octagon-view'); const warn = console.warn; console.warn = () => {};
  try { begin({ flags: upTo('m01', 'asked') }); G.ui = async () => { throw Error('斷線'); }; await act('octagon-view'); assert.match(G.toasts.at(-1), /沒有載入成功/); await act('octagon-view'); assert.equal(G.toasts.at(-1), '網路好像斷了，重新整理網頁再試一次。'); assertFree(); } finally { console.warn = warn; }
});

test('對話被別的系統蓋掉：等它說完就放開，進度不動；說到一半不會自己往下跑', async () => {
  begin({ flags: upTo('m00', 'complete') }); press('anan'); await turn(); openDialog('駐校警察', ['站住！']);
  tick(); tick(); tick(); assert.equal(T.isRunning(), true, '別人的話還沒說完'); closeDialog(); tick(); assert.equal(T.isRunning(), true); tick(); await until(() => !T.isRunning(), '放開');
  assertFree(); assert.equal(has('culture_m01_asked'), false); await act('anan'); assert.ok(has('culture_m01_asked'));
});

test('三水晶收齊沒有地圖：阿頁補發，不用找校長', async () => {
  begin({ haveMap: false, got: crystals.map(c => c.id), isEagle: true }); await act('aye'); assert.equal(goal(), 'm00/map'); assert.equal(G.mark.npc.id, 'culture-aye'); assert.equal(C.cultureProgress().tracked.goal, stepOf('m00', 'map').altGoal);
  await act('aye'); assert.equal(state.haveMap, true); assert.equal(goal(), 'm00/complete', '水晶撿過，拍照直接算數'); assertFree();
  G.said = []; await act('aye'); assert.deepEqual(G.said[0].slice(1), stepOf('m00', 'complete').skipLines, '沒拍過照的人，阿頁不會誇照片'); assert.ok(has('culture_m00_complete'));
});

test('跳過的觀察點還是可以玩一次：不倒退、不搶帶路、玩過就收起來', async () => {
  begin({ flags: [...upTo('m00', 'accept'), 'culture_m00_complete'], got: ['name-stone'] }); C.focusChapter('m02'); assert.ok(goTo('name-stone-view').ok()); await act('name-stone-view');
  assert.ok(has('culture_m00_stone')); assert.equal(goal(), 'm02/asked'); assert.equal(G.runs.some(r => r[0] === 'showCaseFile'), false); assert.equal(goTo('name-stone-view').ok(), false);
});

test('接了任務才撿到水晶：拍照那一步還在', async () => {
  await act('aye'); assert.ok(has('culture_m00_stone_todo') && G.saved.includes('culture_m00_stone_todo')); crystals[0].got = true; tick(); assert.equal(goal(), 'm00/stone');
});

test('終章可以在阿頁那裡完成：先問一聲，想自己走去的人不會被帶進玩法', async () => {
  begin({ flags: upTo('m04', 'asked') }); await act('aye', 1); assert.equal(G.runs.length, 0); assert.equal(has('culture_m04_complete'), false);
  G.said = []; await act('aye', 0); assert.ok(has('culture_m04_complete')); assert.deepEqual(G.said[0].slice(1), stepOf('m04', 'complete').fallbackIntro); assert.equal(G.said[0][0], '校史志工．阿頁'); assert.equal(G.runs[0][2].place, T.places.aye);
});

test('老校長的信：看過精神堡壘才出現，念過一次就收起來，信還在', async () => {
  begin({ flags: upTo('m03', 'asked'), haveLetter: true }); await act('memorial-view'); const s = goTo('memorial-view'); assert.deepEqual([s.ok(), s.label], [true, '念老校長的信']);
  await act('memorial-view'); assert.ok(has('culture_letter_delivered') && G.saved.includes('culture_letter_delivered')); assert.equal(state.haveLetter, true); assert.equal(goTo('memorial-view').ok(), false); assert.equal(goal(), 'm03/evidence');
});

test('包種茶節中途進出：標記和帶路收起來、只會閒聊，離開後從同一步繼續', async () => {
  begin({ flags: upTo('m01', 'asked') }); const before = [...state.flags]; state.flags.add('bz26_active'); tick();
  assert.deepEqual([goal(), G.nav, G.mark, spotAt('octagon-view').on, C.cultureGuide()], [null, null, null, false, null]); await act('anan'); assert.deepEqual(G.runs, []); assert.equal(G.said.length, 1);
  state.flags.delete('bz26_active'); tick(); assert.deepEqual([...state.flags], before); assert.equal(goal(), 'm01/observed'); assert.equal(G.nav.x, T.places['octagon-view'].x); await act('octagon-view'); assert.ok(has('culture_m01_observed'));
});

test('雄鷹飛在上面、開警車、抱著穿山甲都不能互動，落地或放下就可以', () => {
  begin({ flags: upTo('m01', 'asked'), isEagle: true });
  for (const id of ['octagon-view', 'anan', 'aye']) {
    const s = goTo(id), y = pos.y; assert.equal(s.ok(), true, id); pos.y = y + 1.2; assert.equal(s.ok(), true, '原地跳起來不會讓按鈕閃掉'); pos.y = y + 3; assert.equal(s.ok(), false, `${id} 飛在上面`); pos.y = y;
    for (const key of ['driving', 'holdPang']) { state[key] = true; assert.equal(s.ok(), false, key); state[key] = false; } assert.equal(s.ok(), true);
  }
});

test('同一個房間好幾層樓：站在別層樓看不到也按不到映書', () => {
  begin({ flags: upTo('m04', 'asked'), room: 'dah-hsian-2f' }); const s = goTo('yingshu'), n = T.npcAt('yingshu'); n.after(); assert.deepEqual([s.ok(), n.g.visible], [true, true]);
  pos.y = 7; n.after(); assert.deepEqual([s.ok(), n.g.visible, n.g.position.y], [false, false, T.places.yingshu.y]); assert.match(C.cultureGuide().line, /^在樓下/);
});

test('兩章同時進行：切換帶路立刻生效，三個指示一起換；做完一步就跟著那一章', async () => {
  begin({ flags: [...upTo('m00', 'complete'), 'culture_m01_asked', 'culture_m02_asked'] }); assert.equal(goal(), 'm01/observed');
  C.focusChapter('m02'); assert.equal(goal(), 'm02/creek'); assert.deepEqual([G.nav.x, G.mark.id], [T.places['creek-view'].x, 'creek-view']);
  await act('octagon-view'); assert.equal(goal(), 'm01/compared'); assert.equal(G.mark.npc.id, 'culture-anan');
});

test('目標卡切回百年秘寶：足跡和方向收起來，「！」留著；切回來從原本的目標繼續', () => {
  begin({ flags: upTo('m01', 'asked') }); C.followCulture(false); assert.deepEqual([G.nav, C.cultureGuide(), G.mark.id], [null, null, 'octagon-view']);
  C.followCulture(true); assert.equal(G.nav.x, T.places['octagon-view'].x); assert.match(C.cultureGuide().line, /公尺|就在這裡/);
});

test('重看展覽：只是看完不動存檔；重新布置就換掉舊的，寄語留著', async () => {
  const chosen = ['culture_ex_BLD-001', 'culture_ex_BLD-002', 'culture_ex_LOC-001', 'culture_cover_0', 'culture_note_1', 'culture_msg_3'];
  begin({ flags: [...upTo('m04', 'complete'), ...chosen] }); const old = C.cultureProgress(), size = state.flags.size; let view;
  G.ui = async (name, saved, ctx) => { view = { name, saved, ctx }; return null; }; await C.openExhibit(); assert.equal(C.cultureProgress(), old); assert.deepEqual([view.name, view.saved.cards.length, view.saved.msg, view.ctx.haveCards.length], ['openExhibitView', 3, 3, 7]);
  G.ui = async () => ({ cards: ['BLD-003', 'BLD-004', 'HIS-001'], cover: 1, note: 0 }); await C.openExhibit();
  assert.equal(state.flags.size, size, '總數沒變'); assert.notEqual(C.cultureProgress(), old, '還是看得出來有改'); assert.deepEqual(G.saved.filter(f => /_(ex|cover|note|msg)_/.test(f)).sort(), ['culture_cover_1', 'culture_ex_BLD-003', 'culture_ex_BLD-004', 'culture_ex_HIS-001', 'culture_msg_3', 'culture_note_0']);
  assert.equal(state['culture_ex_BLD-001'], false); assertFree();
});

test('沒有改變時：進度、帶路文字都回同一個物件，也不重擺標記', () => {
  begin({ flags: upTo('m01', 'asked') }); const now = C.cultureProgress(), way = C.cultureGuide(), nav = G.nav; G.mark = '沒被動過';
  for (let i = 0; i < 5; i++) { tick(); G.frame(i * 16); } assert.equal(C.cultureProgress(), now); assert.equal(C.cultureGuide(), way); assert.equal(G.nav, nav); assert.equal(G.mark, '沒被動過');
  pos.x += 30; assert.notEqual(C.cultureGuide(), way);
});
