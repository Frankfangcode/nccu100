/**
 * 支線的引擎：任務線用到才下載、找東西（find）、借用原本的人物（adopt）、道具與房間（sets.js）、好幾條線一起玩。
 * 主線用正式內容，支線用兩條假的（aa、bb），不受各支線內容修改影響。替身在 lib/culture-harness.mjs。
 */
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { G, every, stage } from './lib/culture-harness.mjs';

stage({
  '/src/systems/culture/lines.js': null,   // 用真的
  '/src/core/engine.js': 'const box = () => ({ children: [], add(o) { o.parent = this; this.children.push(o); } }); export const scene = box(), camera = { zoom: 1, position: { x: 0, y: 3, z: 0 }, updateProjectionMatrix() {} };',
  '/src/core/gameplay.js': 'export const pos = { x: 0, y: 0, z: 0 }, vel = { set() {} }, spots = [], groundH = () => 0.5, enterRoom = id => { globalThis.G.entered = id; }, exitRoom = () => { globalThis.G.entered = null; };',
  '/src/core/collision.js': 'export const colliders = [];',
  '/src/core/rooms.js': 'export const rooms = { gym: { scene: { add(o) { o.parent = this; } }, colliders: [] } }, registerRoom = def => { rooms[def.id] = { def, scene: { add(o) { o.parent = this; } }, colliders: [] }; };',
  '/src/render/kit.js': 'export const block = () => "方塊";',
});
globalThis.matchMedia = () => ({ matches: false });

/* ---------- 兩條假的支線 ---------- */
const talk = (line, id, place, more) => ({ id, flag: `culture_${line}_${id}`, kind: 'talk', part: '前段', place, goal: `${line} ${id}`, hint: '提示', lines: [`${line} ${id} 說話`], ...more });
const closing = { stamp: '蓋章', facts: ['事實'], fiction: '虛構', sources: [] };
const AA = {
  chapters: [{ id: 'aa', side: true, kicker: '支線', title: '阿阿的線', summary: '摘要', requires: [], steps: [
    talk('aa', 'asked', 'aa-who', { choices: { options: ['好', '等等'], accept: 0, decline: ['好吧。'] } }),
    { id: 'prints', flag: 'culture_aa_prints', kind: 'find', part: '後段', goal: '找腳印', hint: '山路旁', need: 2, found: '找到一種腳印', after: ['都找到了。'], outroLook: [1, 2, 3, 4, 5, 6], items: [
      { id: 'a', place: 'aa-1', label: '看腳印', speaker: '步道旁', lines: ['一個腳印。'], after: ['好小。'] }, { id: 'b', place: 'aa-2', lines: ['另一個。'], activity: 'aa-play' }, { id: 'c', place: 'aa-3', lines: ['第三個。'] }] },
    { id: 'nest', flag: 'culture_aa_nest', kind: 'find', part: '後段', goal: '找鳥巢', hint: '樹林裡', place: 'aa-yard', items: [{ id: 'x', place: 'aa-x', lines: ['找到了。'] }, { id: 'y', place: 'aa-y', lines: ['在房間裡。'] }] },
    talk('aa', 'complete', 'aa-who', { closing: true, look: [9, 9, 9, 8, 8, 8] })], closing }],
  npcs: [{ id: 'culture-aa', name: '阿阿', tag: '阿阿', place: 'aa-who', chapters: ['aa'], idle: [['閒聊。']], doneIdle: [['謝謝。']] },
    { id: 'culture-aa-later', name: '阿阿', tag: '阿阿', place: 'aa-later', chapters: ['aa'], idle: [['換我在這裡。']], when: ask => ask.step('aa') === 'done' }, { id: 'culture-aa-up', name: '阿阿', tag: '阿阿', place: 'aa-up', chapters: ['aa'], idle: [['樓上。']], when: ask => ask.has('culture_aa_prints') }],
  places: { 'aa-later': { room: null, x: 90, y: 0, z: 30, r: 2.4, name: '另一棵樹下' }, 'aa-up': { room: 'gym', x: 20, y: 4, z: 0, minY: 3, maxY: 6, r: 2.4, name: '二樓' }, 'aa-who': { room: null, x: 100, y: 0, z: 0, r: 2.4, name: '樹下' }, 'aa-1': { room: null, x: 130, y: 0, z: 0, r: 1.5, name: '一號', look: [128, 1, 0, 130, 0, 0] }, 'aa-2': { room: null, x: 110, y: 0, z: 0, r: 1.5, name: '二號' }, 'aa-3': { room: null, x: 120, y: 0, z: 10, r: 1.5, name: '三號' },
    'aa-yard': { room: null, x: 150, y: 0, z: 0, r: 8, name: '樹林' }, 'aa-x': { room: null, x: 152, y: 0, z: 3, r: 1.5, name: '樹上' }, 'aa-y': { room: 'aa-room', x: 5, y: 0, z: 5, r: 1.5, name: '房間裡' } },
  cards: [{ id: 'AA-01', title: '腳印', rumor: '誰走過', reveal: ['culture_aa_prints'], deep: ['culture_aa_complete'] }],
  activities: { 'aa-play': { type: 'aa-type', title: '玩一下' } },
};
const BB = {
  chapters: [{ id: 'bb', side: true, kicker: '支線', title: '比比的線', summary: '摘要', requires: [], steps: [
    talk('bb', 'asked', 'bb-captain'), talk('bb', 'shoot', 'bb-captain', { doneIf: { flag: 'gymWon' }, lines: ['先贏我。'] }), talk('bb', 'two', 'bb-captain', { doneIf: { flags: ['f1', 'f2', 'f3'], count: 2 }, lines: ['兩個就好。'] }), talk('bb', 'complete', 'aye', { closing: true })], closing }],
  npcs: [{ id: 'captain', adopt: true, place: 'bb-captain', title: '隊長', chapters: ['bb'], label: '問雄鷹', instead: ask => (ask.has('culture_bb_complete') && ask.has('gymWon') ? ['找回來了！'] : null) }],
  places: { 'bb-captain': { room: null, x: 60, y: 0, z: 60, r: 2.4, name: '球場' } }, cards: [], activities: {},
};
const built = [], ticks = [];
const thing = id => ({ position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } }, rotation: { y: 0 }, userData: {}, visible: true, id, isObject3D: true });
const PROPS = [
  { id: 'aa-stone', place: 'aa-1', y: 0.2, solid: 0.5, build: kit => { built.push(['aa-stone', !!kit.THREE, kit.block()]); return thing('aa-stone'); }, when: ask => ask.step('aa') === 'prints' && !ask.got('culture_aa_prints', 'a'), tick: (o, t) => ticks.push(t) },
  { id: 'aa-table', room: null, x: 1, z: 2, face: Math.PI / 2, solid: [1, 0.5], build: () => thing('aa-table') },
  { id: 'aa-flag', room: null, x: 5, z: 5, now: true, when: ask => ask.has('culture_aa_prints_a'), build: () => thing('aa-flag') }, { id: 'aa-kite', room: null, x: 6, z: 6, when: () => pos.x > 40 && pos.x < 60, build: () => thing('aa-kite') },
  { id: 'aa-bad', room: null, x: 0, z: 0, build: () => { throw Error('蓋壞了'); } },
];
const ROOM = { id: 'aa-room', name: '小房間', spawn: { x: 0, z: 0 }, entrance: { x: 105, z: 5, when: ask => ask.has('culture_aa_prints') }, exit: { x: 0, z: 2 }, returnTo: { x: 105, z: 6 } };
G.metas = {
  './lines/bb/meta.json': { id: 'bb', order: 2, title: '比比的線', prefix: 'culture_bb_', rumor: '有人在球場', start: { room: null, x: 60, z: 60, name: '球場' } },
  './lines/main/meta.json': { id: 'main', main: true, order: 0, title: '失落的百年記憶', prefix: 'culture_m0' },
  './lines/cc/meta.json': { id: 'cc', order: 3, title: '很遠的線', prefix: 'culture_cc_', rumor: '很遠', start: { room: null, x: -900, z: 0, name: '很遠' } },
  './lines/dd/meta.json': { id: 'dd', order: 4, title: '會壞的線', prefix: 'culture_dd_', rumor: '會壞', start: { room: null, x: -900, z: 900, name: '很遠' } },
  './lines/aa/meta.json': { id: 'aa', order: 1, title: '阿阿的線', prefix: 'culture_aa_', rumor: '樹下有人', start: { room: null, x: 100, z: 0, name: '樹下' } },
};
// 排隊蓋的道具：每一件花 5 毫秒
const slow = (id, x, more) => ({ id, room: null, x, z: -500, solid: 1, build: () => { G.clock += 5; built.push([id]); return thing(id); }, ...more });
const DD = { content: { chapters: [{ id: 'dd', side: true, title: '會壞的線', steps: [talk('dd', 'asked', 'dd-look', { label: '看一看' }), talk('dd', 'complete', 'dd-who')] }], npcs: [{ id: 'culture-dd', name: '丁丁', place: 'dd-who', chapters: ['dd'], look: { boom: true } }], cards: [{ id: 'DD-01', title: '壞' }], activities: { 'dd-play': {} },
  places: { 'dd-look': { room: null, x: 0, y: 0, z: -500, r: 2, name: '布告' }, 'dd-who': { room: null, x: 10, y: 0, z: -500, r: 2, name: '丁丁' } }, routes: { 'dd-room': { room: null, x: 0, z: 0, name: '門' } } },
  props: [slow('dd-c', 30), slow('dd-a', 5), slow('dd-b', 15), slow('dd-far', 200), { ...slow('dd-world', 0), z: 0 }, slow('dd-now', 60, { now: true, when: ask => ask.has('culture_dd_asked') })], rooms: [{ id: 'dd-room', name: '房', spawn: { x: 0, z: 0 }, entrance: { x: 0, z: 0, when: () => { throw Error('門壞了'); } }, exit: { x: 0, z: 0 } }] };
const got = []; let broken = {};
const pack = (id, get) => [`./lines/${id}/index.js`, async () => { got.push(id); if (broken[id]) throw Error('斷線'); return get(); }];
G.packs = Object.fromEntries([pack('main', () => import('../src/systems/culture/lines/main/index.js')), pack('aa', () => ({ content: AA, props: PROPS, rooms: [ROOM], plays: { 'aa-type': [async () => {}, 'openAa'] } })), pack('bb', () => ({ content: BB })), pack('cc', () => ({ content: { chapters: [{ ...BB.chapters[0], id: 'cc', steps: [talk('cc', 'asked', 'aye'), { id: 'move', kind: 'find', flag: 'culture_cc_move', goal: '走三站', hint: '照順序', order: true, items: ['one', 'two', 'three'].map(id => ({ id, place: `cc-${id}`, lines: [id] })) }, talk('cc', 'complete', 'aye')] }],
  places: Object.fromEntries([['one', 450], ['two', 400], ['three', 430]].map(([id, x]) => [`cc-${id}`, { room: null, x, y: 0, z: 0, r: 2, name: id }])) } })), pack('dd', () => DD)]);

const src = new URL('../src/', import.meta.url).href, load = path => import(src + path);
const [{ state }, { pos, spots }, { dlg, closeDialog }, { scene }, { colliders }, { world }, { NPCS, addNPC }] = [await load('core/state.js'), await load('core/gameplay.js'), await load('ui/dialog.js'), await load('core/engine.js'), await load('core/collision.js'), await load('world/registry.js'), await load('actors/npc.js')];
Object.assign(state, { flags: new Set(), started: false, room: null, haveMap: true });
const captain = addNPC({ id: 'captain', title: '雄鷹隊長', home: { x: 60, z: 60 } }); captain.spot.label = '聊聊'; const player9 = addNPC({ id: 'player9', title: '練球的人', home: { x: 61, z: 61 } }); const usual = []; captain.spot.fn = () => usual.push('原本的對話');
broken = { aa: true };
const C = await load('systems/culture/engine.js'), T = globalThis.__culture;
const real = console.warn, warned = []; console.warn = (...a) => { if (/^\[culture\]/.test(a[0])) warned.push(a.join(' ')); else real(...a); };

/* ---------- 玩家的動作 ---------- */
const turn = () => new Promise(done => setTimeout(done, 1)), tick = () => every.forEach(fn => fn()), settle = async () => { for (let i = 0; i < 12; i++) await turn(); };
const until = async (ok, what) => { for (let i = 0; i < 400; i++) { if (ok()) return; await turn(); } assert.fail(`等不到：${what}`); };
const ready = id => C.cultureLines().find(l => l.id === id).ready, has = f => state.flags.has(f), now = () => C.cultureProgress(), chapter = id => now().chapters.find(c => c.id === id);
function begin({ flags = [], room = null, at = [500, 500], ...rest } = {}) {
  assert.equal(T.isRunning(), false, '上一個情境沒有收乾淨');
  for (const f of state.flags) state[f] = false; state.flags.clear(); flags.forEach(f => { state.flags.add(f); state[f] = true; });
  Object.assign(state, { started: true, busy: false, bzBoothBrowsing: false, viewCam: null, driving: false, holdPang: false, haveMap: true, haveLetter: false, isEagle: false, room, yaw: 0, ...rest });
  Object.assign(pos, { x: at[0], y: 0, z: at[1] }); usual.length = 0;
  Object.assign(G, { said: [], toasts: [], choice: null, sheet: null, saved: null, runs: [], warmed: null }); G.ui = async (name, id, ctx) => { G.runs.push([name, id?.id ?? id, ctx]); return name === 'runActivity' ? { done: true, data: {} } : undefined; };
  C.focusChapter(null); C.followCulture(true); G.frame(0); T.refresh();
}
const spotAt = id => T.npcAt(id)?.spot || spots.find(s => s.id === 'culture-' + id);
function press(id) { const p = T.places[id]; state.room = p.room || null; Object.assign(pos, { x: p.x, z: p.z, y: 0 }); G.frame(0); const s = spotAt(id); assert.ok(s?.ok(), `${id} 按不到`); s.fn(); }
async function act(id, pick = 0) { press(id); for (let i = 0; i < 300 && T.isRunning(); i++) { if (!dlg.hidden) closeDialog(); else if (G.choice) G.choice.pick(pick); await turn(); } assert.equal(T.isRunning(), false); }
const said = () => G.said.map(([, ...l]) => l.join('')), goal = () => now().tracked && `${now().tracked.chapterId}/${now().tracked.stepId}`, find = () => chapter('aa').steps[1];
const nodeOf = id => T.prop(id), hinted = () => G.hints.map(h => h.npc?.id || h.id).filter(id => id !== 'dd-look');   // dd 那條線只給前面的下載測試用

/* ---------- 下載（照順序跑，一開始只有主線） ---------- */
test('一開始只載主線；開始畫面的鏡頭停在支線起點旁邊也不會先下載', async () => {
  await until(() => ready('main'), '主線'); assert.deepEqual(got, ['main']); Object.assign(pos, { x: 100, z: 0 }); tick(); await settle(); assert.deepEqual(got, ['main'], '還沒按開始');
  assert.deepEqual(C.cultureLines().map(l => [l.id, l.ready, l.chapters.length]), [['main', true, 5], ['aa', false, 0], ['bb', false, 0], ['cc', false, 0], ['dd', false, 0]], '照 order 排');
  begin({ at: [300, 0] }); tick(); await settle(); assert.deepEqual(got, ['main'], '離起點很遠'); assert.equal(now().finished, false);
});

test('走到起點附近才下載；沒下載到會再試，而且愈隔愈久；手帳按「去看看」馬上試', async () => {
  begin({ at: [60, 0] }); G.clock = 100000; tick(); await settle(); assert.deepEqual(got, ['main', 'aa', 'bb']); assert.equal(ready('bb'), true); assert.equal(ready('aa'), false); assert.ok(warned.some(w => /任務線 aa/.test(w)));
  tick(); await settle(); assert.equal(got.length, 3, '剛失敗不會每半秒重抓'); G.clock += 4100; tick(); await settle(); assert.equal(got.length, 4); G.clock += 4100; tick(); await settle(); assert.equal(got.length, 4, '第二次要等八秒'); G.clock += 4100; tick(); await settle(); assert.equal(got.length, 5);
  assert.equal(await C.openLine('aa'), false, '按了還是沒網路，說得出來'); assert.equal(got.length, 6); assert.equal(await C.openLine('沒有這條'), false);
  broken = {}; const twice = [C.openLine('aa'), C.openLine('aa')]; assert.deepEqual(await Promise.all(twice), [true, true]); assert.equal(got.length, 7, '連按兩下只抓一次'); assert.equal(ready('aa'), true);
  assert.equal(await C.openLine('aa'), true); G.clock += 1e6; tick(); await settle(); assert.equal(got.length, 7, '載好就不再抓');
  assert.equal(world.interiors['aa-room'], undefined, '還不能進去的房間，遊戲裡先沒有'); assert.equal(NPCS.filter(n => n.id === 'culture-aa').length, 1);
});

test('存檔裡有某條線的旗標：不管人在哪裡，一開始就載；沒載到也會一直再試。活動中走過起點不下載新的', async () => {
  broken = { cc: true }; const n = got.length; begin({ at: [-890, 0], flags: ['bz26_active'] }); tick(); await settle(); assert.equal(got.length, n);
  begin({ flags: ['gymWon', 'culture_cc_asked'] }); tick(); await settle(); assert.deepEqual([got.length, got.at(-1), ready('cc')], [n + 1, 'cc', false]); broken = {}; G.clock += 4100; tick(); await settle(); assert.equal(ready('cc'), true, '旗標的數量沒變，還是記得要載'); assert.equal(chapter('cc').status, 'active'); assert.equal(goal(), 'cc/move');
});

test('接到一半出錯：全部拿掉、不算載好；再試一次還是不行就不再自己試；修好之後照樣裝得起來', async () => {
  begin({ at: [0, -500] }); const count = () => [spots.length, NPCS.length, Object.keys(T.places).length, Object.keys(T.routes).length, now().chapters.length, now().cards.length], before = count(), n = got.length, line = () => C.cultureLines().find(l => l.id === 'dd'); G.boom = true;
  assert.equal(await C.openLine('dd'), false); assert.deepEqual(count(), before, '什麼都沒留下'); assert.deepEqual([line().ready, line().stuck, line().chapters], [false, false, []]); assert.equal(world.interiors['dd-room'], undefined); G.frame(0); assert.equal(T.prop('dd-a'), null);
  assert.equal(await C.openLine('dd'), false); assert.equal(line().stuck, true, '失敗兩次，手帳改請玩家重新整理'); assert.deepEqual(count(), before); assert.equal(now().chapters.some(c => c.id === 'dd'), false); assert.equal(got.length, n + 2);
  begin({ flags: ['gymWon', 'f1', 'culture_dd_asked'] }); G.clock += 1e7; tick(); await settle(); assert.equal(got.length, n + 2, '內容壞掉就不一直重抓'); G.boom = false;
  begin({ at: [0, -500] }); assert.equal(await C.openLine('dd'), true); assert.deepEqual([line().ready, line().stuck], [true, false]); assert.equal(NPCS.filter(x => x.id === 'culture-dd').length, 1); assert.equal(now().chapters.filter(c => c.id === 'dd').length, 1);
});

test('道具分幾幀蓋：一幀最多六毫秒、近的先蓋、太遠的先不蓋，碰撞跟著那一件；還沒蓋好也能做任務', () => {
  const order = () => built.map(b => b[0]).filter(id => id.startsWith('dd-')), walls = () => colliders.filter(c => c.c && c.z === -500).map(c => c.x).sort((a, b) => a - b); assert.deepEqual(order(), [], '剛接上的那一刻什麼都不蓋'); assert.equal(T.building(), 4);
  assert.equal(spotAt('dd-look').ok(), true, '布告還沒蓋出來，互動點已經能按'); G.frame(16); assert.deepEqual([order(), walls(), T.building()], [['dd-a', 'dd-b'], [5, 15], 2]); assert.deepEqual(T.missing(), ['aa-bad', 'dd-c', 'dd-world'], '還沒蓋的、蓋壞的，說得出是哪幾件'); G.frame(32); assert.deepEqual([order(), walls(), T.building()], [['dd-a', 'dd-b', 'dd-c', 'dd-world'], [5, 15, 30], 0], '原點寫 (0, 0) 的不看距離，不會永遠蓋不出來'); assert.deepEqual(T.missing(), ['aa-bad']);
  for (let i = 0; i < 5; i++) { tick(); G.frame(48 + i); } assert.equal(order().length, 4, '兩百公尺外的不蓋'); pos.x = 150; tick(); G.frame(80); assert.equal(order().at(-1), 'dd-far');
  state.flags.add('culture_dd_asked'); T.refresh(); assert.equal(order().at(-1), 'dd-now', '寫了 now 的不排隊'); assert.equal(spots.find(s => s.id === 'dd-room-enter'), undefined, '入口的條件丟錯，當作不能進，遊戲不會停住');
});

/* ---------- 只接支線 ---------- */
test('只接支線、沒接主線：標記是藍色的，接下之後自動帶這一條，主線還是沒接', async () => {
  begin(); assert.equal(now().tracked, null); assert.equal(G.mark.npc.id, 'culture-aye', '金色留給主線的人'); assert.deepEqual(hinted(), ['culture-aa', 'captain']);
  await act('aa-who', 1); assert.deepEqual([...state.flags], [], '婉拒不寫旗標'); assert.equal(now().started, false);
  await act('aa-who'); assert.ok(G.toasts.includes('接下任務：阿阿的線')); assert.deepEqual([now().accepted, now().started, goal(), chapter('aa').status], [false, true, 'aa/prints', 'active']);
  assert.deepEqual(hinted(), ['culture-aye', 'captain'], '追蹤中的改成金色，其他的（包括主線）是藍色'); assert.equal(now().cards.find(c => c.id === 'AA-01').state, 'rumor'); assert.equal(now().cards.find(c => c.id === 'BLD-001').state, 'hidden', '沒接主線，主線的卡片不給線索');
});

test('手帳按「去看看」：還沒接也帶路到起點；選別條就換掉，一次只有一條', () => {
  begin(); C.focusChapter('bb'); assert.equal(goal(), 'bb/asked'); assert.equal(G.nav.x, 60); assert.equal(chapter('bb').status, 'open'); assert.equal(now().started, false); assert.equal(G.mark.npc.id, 'captain'); assert.deepEqual(hinted(), ['culture-aye', 'culture-aa']);
  C.focusChapter('aa'); assert.equal(goal(), 'aa/asked'); C.focusChapter(null); assert.equal(goal(), null);
});

/* ---------- find ---------- */
test('找東西：順序不拘、先帶去最近的、找到一樣說一樣，夠了就算完成', async () => {
  begin({ flags: ['culture_aa_asked'], at: [111, 0] }); assert.equal(goal(), 'aa/prints'); assert.equal(now().tracked.goal, '找腳印　0／2'); assert.equal(G.nav.x, 110, '最近的那一樣'); assert.equal(G.mark.id, 'aa-2', '標記跟足跡指同一個');
  assert.equal(spotAt('aa-1').label, '看腳印'); assert.equal(spotAt('aa-3').label, '看一看');
  G.looks = []; await act('aa-1'); assert.deepEqual(said(), ['一個腳印。', '好小。']); assert.deepEqual(G.looks, [T.places['aa-1'].look, T.places['aa-1'].look], '說話時鏡頭看著腳印'); assert.deepEqual(G.toasts, ['找到一種腳印　1／2']); assert.ok(G.saved.includes('culture_aa_prints_a')); assert.equal(has('culture_aa_prints'), false); assert.equal(now().tracked.goal, '找腳印　1／2');
  G.frame(0); assert.equal(spotAt('aa-1').ok(), false, '找過的收起來');
  G.said = []; G.looks = []; await act('aa-2'); assert.deepEqual(G.looks, [[1, 2, 3, 4, 5, 6]], '沒寫 look 就照原本的鏡頭；outroLook 只換結尾'); assert.deepEqual(G.runs.map(r => r.slice(0, 2)), [['runActivity', 'aa-play']]); assert.deepEqual([G.runs[0][2].spec.type, !!G.runs[0][2].plays['aa-type'], G.runs[0][2].place.name], ['aa-type', true, '二號']); assert.deepEqual(said(), ['另一個。', '都找到了。']);
  assert.ok(has('culture_aa_prints_b') && has('culture_aa_prints')); assert.equal(goal(), 'aa/nest', '第三樣不用找'); G.frame(0); assert.equal(spotAt('aa-3').on, false);
});

test('找東西寫了 order：足跡、標記照順序帶，不管哪一個比較近；先做了後面的也算數', async () => {
  begin({ flags: ['gymWon', 'culture_cc_asked'], at: [401, 0] }); assert.equal(goal(), 'cc/move'); assert.deepEqual([G.nav.x, G.mark.id], [450, 'cc-one'], '旁邊就是第二站，還是先指第一站'); assert.equal(spotAt('cc-two').ok(), true, '不擋人');
  await act('cc-two'); assert.ok(has('culture_cc_move_two')); assert.deepEqual([G.nav.x, now().tracked.goal], [450, '走三站　1／3']); await act('cc-one'); assert.deepEqual([G.nav.x, G.mark.id], [430, 'cc-three'], '跳過已經做過的第二站'); await act('cc-three'); assert.equal(goal(), 'cc/complete');
});

test('找東西的小玩法自己關掉：不算找到，可以再來', async () => {
  begin({ flags: ['culture_aa_asked'] }); G.ui = async () => ({ done: false }); await act('aa-2'); assert.deepEqual([...state.flags], ['culture_aa_asked']); assert.equal(find().count, 0); assert.equal(spotAt('aa-2').ok(), true);
});

test('找到一半關掉網頁：重讀之後接著找；只剩找到一樣的旗標，也知道這條線開始了', () => {
  begin({ flags: ['culture_aa_asked', 'culture_aa_prints_c'] }); assert.deepEqual([find().count, find().need, find().items.map(i => i.got)], [1, 2, [false, false, true]]); assert.equal(goal(), 'aa/prints');
  begin({ flags: ['culture_aa_prints_c'] }); assert.deepEqual([chapter('aa').status, chapter('aa').steps[0].done, goal()], ['active', true, 'aa/prints']);
  begin({ flags: ['culture_aa_prints_a', 'culture_aa_prints_b'] }); assert.equal(goal(), 'aa/nest', '兩樣都有、整步的旗標沒記到，也算找齊');
  begin({ flags: ['culture_aa_nest'] }); assert.ok(find().items.every(i => i.got), '後面的步驟做過了，前面一律算做過'); assert.equal(goal(), 'aa/complete');
});

test('藏在一帶（area）：只帶到附近，不標出位置；跨房間的東西也找得到', async () => {
  begin({ flags: ['culture_aa_prints'], at: [100, 0] }); assert.equal(goal(), 'aa/nest'); assert.equal(G.nav.x, 150); assert.equal(G.mark, null, '不能把答案標出來'); assert.equal(now().tracked.places, undefined);
  Object.assign(pos, { x: 149, z: 0 }); assert.equal(C.cultureGuide().line, '就在這附近，找找看'); assert.equal(spotAt('aa-x').on, true); assert.equal(spotAt('aa-yard'), undefined, '那一帶本身不是互動點');
  await act('aa-y'); assert.equal(state.room, 'aa-room'); assert.equal(now().tracked.goal, '找鳥巢　1／2'); assert.deepEqual([G.nav.leave, G.nav.x], [true, 0], '人在房間裡，先帶他出去'); assert.equal(G.mark.id, 'way');
  await act('aa-x'); assert.equal(goal(), 'aa/complete'); G.said = []; G.looks = []; await act('aa-who'); assert.deepEqual(G.looks, [[9, 9, 9, 8, 8, 8]], '步驟自己寫了 look，有人物也照那個拍'); assert.deepEqual(G.runs.at(-1).slice(0, 2), ['showCaseFile', 'aa']); assert.equal(chapter('aa').status, 'done'); assert.equal(now().finished, false); assert.equal(goal(), null);
});

/* ---------- doneIf ---------- */
test('原本遊戲裡做過就直接算數：一個旗標，或幾個裡面有幾個；接了之後才做到也算', () => {
  begin({ flags: ['culture_bb_asked'] }); assert.equal(goal(), 'bb/shoot'); state.flags.add('gymWon'); assert.equal(goal(), 'bb/two', '接了之後才贏，也接得上');
  state.flags.add('f1'); assert.equal(goal(), 'bb/two'); state.flags.add('f3'); assert.equal(goal(), 'bb/complete');
  begin({ flags: ['gymWon', 'f1', 'f2'] }); assert.equal(chapter('bb').status, 'open', '做過那些事不等於接了任務'); assert.equal(now().started, false); assert.deepEqual(now().offers.find(o => o.chapterId === 'bb').stepId, 'asked'); assert.deepEqual(now().todo, []);
});

/* ---------- 好幾條線一起 ---------- */
test('主線和兩條支線同時進行：最後碰的那一條追蹤中；主線做完一章，接著帶主線', () => {
  const M = ['accept', 'stone', 'complete'].map(s => 'culture_m00_' + s), sides = ['culture_aa_asked', 'culture_bb_asked'];
  begin({ flags: ['culture_m00_accept', ...sides] }); assert.deepEqual(now().active, ['m00', 'aa', 'bb']); assert.equal(goal(), 'm00/stone'); C.focusChapter('bb'); assert.equal(goal(), 'bb/shoot'); assert.equal(now().offers.length, 5);
  begin({ flags: [...M, ...sides] }); assert.equal(goal(), 'aa/prints', '重新打開，先帶正在做的'); C.focusChapter('m00'); assert.equal(goal(), 'm01/asked', '剛做完序章的人繼續主線，不會跳去支線');
  begin({ flags: [...M, 'culture_aa_complete', 'culture_bb_asked'] }); C.focusChapter('aa'); assert.equal(goal(), 'bb/shoot', '支線做完，接手邊其他的');
  begin({ flags: [...M, 'culture_aa_complete', 'culture_bb_complete'] }); assert.equal(goal(), 'm01/asked');
});

/* ---------- 借用人物 ---------- */
test('借用原本的人物：有事才說這條線的，按鈕的字跟著換，沒事就是原本的對話', async () => {
  begin(); assert.equal(captain.spot.label, '問雄鷹'); assert.equal(captain.title, '雄鷹隊長', '原本的名字不動'); await act('bb-captain'); assert.deepEqual([G.said[0], usual], [['雄鷹隊長', 'bb asked 說話'], []]);
  begin({ flags: ['culture_bb_two'] }); assert.equal(goal(), 'bb/complete'); assert.equal(captain.spot.label, '聊聊'); press('bb-captain'); assert.deepEqual([usual, G.said, T.isRunning()], [['原本的對話'], [], false]);
  begin({ flags: ['bz26_active'] }); assert.equal(captain.spot.label, '聊聊', '活動中照原本的'); press('bb-captain'); assert.equal(usual.length, 1);
  begin({ flags: ['culture_bb_complete'] }); press('bb-captain'); assert.deepEqual([usual.length, G.said.length], [1, 0]); begin({ flags: ['culture_bb_complete', 'gymWon'] }); await act('bb-captain'); assert.deepEqual([usual.length, said()], [0, ['找回來了！']], '原本的對話說不通時，改說這條線給的');
  begin({ at: [61, 61] }); assert.deepEqual([captain.spot.ok(), player9.spot.ok()], [true, false], '有事找隊長、人也在旁邊：路人先讓開，按鍵才不會被搶走'); pos.x = 64; assert.equal(player9.spot.ok(), true, '離隊長遠一點就照原本的'); begin({ flags: ['culture_bb_complete'], at: [61, 61] }); assert.equal(player9.spot.ok(), true, '沒有事要找隊長，完全不影響');
  assert.equal(NPCS.filter(n => n.id === 'captain').length, 1, '沒有多蓋一個');
  // 主線的人也可以直接用地點借：阿頁幫 bb 收尾
  begin({ flags: ['culture_bb_two', 'culture_m00_complete'] }); await act('aye'); assert.ok(has('culture_bb_complete')); assert.equal(G.runs.at(-1)[1], 'bb');
});

test('人物也可以看進度出現（when）：不在的時候看不到、按不到；好幾層樓的要在同一層才看得到', () => {
  begin({ flags: ['culture_aa_asked'], at: [90, 30] }); const later = T.npcAt('aa-later'); assert.deepEqual([later.g.visible, later.spot.ok()], [false, false]);
  begin({ flags: ['culture_aa_complete'], at: [90, 30] }); assert.deepEqual([later.g.visible, later.spot.ok()], [true, true]);
  begin({ flags: ['culture_aa_asked'], room: 'gym', at: [20, 0] }); const up = T.npcAt('aa-up'); pos.y = 4; up.after(); assert.deepEqual([up.g.visible, up.spot.ok()], [false, false]);
  state.flags.add('culture_aa_prints'); T.refresh(); assert.deepEqual([up.g.visible, up.spot.ok()], [true, true]); pos.y = 0; up.after(); assert.deepEqual([up.g.visible, up.spot.ok()], [false, false]);
});

/* ---------- 道具與房間 ---------- */
test('道具：when 成立才蓋出來、不成立就收起來，牆跟著開關；壞掉的只少那一個', () => {
  begin(); assert.ok(!nodeOf('aa-stone')?.visible, '還沒接，看不到'); const table = nodeOf('aa-table'); assert.deepEqual([table.name, table.position.y, table.rotation.y, table.parent === scene], ['culture-prop-aa-table', 0.5, Math.PI / 2, true]);
  const wall = colliders.find(c => c.obb); assert.deepEqual([wall.cx, wall.cz, wall.hx, wall.hz, Math.round(wall.cs), Math.round(wall.sn)], [1, 2, 1, 0.5, 0, 1]); assert.equal(warned.filter(w => /道具 aa-bad/.test(w)).length, 1, '只試一次，不會每次都丟錯誤');
  const round = () => colliders.filter(c => c.c && c.x === 130).length;
  begin({ flags: ['culture_aa_asked'], at: [131, 0] }); const stone = nodeOf('aa-stone'); assert.deepEqual([stone.visible, stone.position.y, round()], [true, 0.2, 1]); assert.deepEqual(built.at(-1), ['aa-stone', true, '方塊']);
  ticks.length = 0; G.frame(1000); G.frame(1016); assert.equal(ticks.length, 2); pos.x = 500; G.frame(1032); assert.equal(ticks.length, 2, '離很遠就不動');
  state.flags.add('culture_aa_prints_a'); tick(); assert.deepEqual([stone.visible, round()], [false, 0]); G.frame(1048); assert.equal(ticks.length, 2);
  begin({ flags: ['culture_aa_asked'] }); assert.deepEqual([nodeOf('aa-stone') === stone, stone.visible, round()], [true, true, 1], '再出現時用同一個，不重蓋'); assert.equal(built.filter(b => b[0] === 'aa-stone').length, 1);
});

test('道具和人物的 when 每半秒重看一次；說話說到一半先不換，講完才換；寫了 now 的馬上換', async () => {
  begin({ flags: ['culture_aa_asked'], at: [131, 0] }); const stone = nodeOf('aa-stone'), flag = nodeOf('aa-flag'); assert.deepEqual([stone.visible, flag?.visible ?? false], [true, false]);
  press('aa-1'); for (let i = 0; i < 200 && !has('culture_aa_prints_a'); i++) { if (!dlg.hidden) closeDialog(); await turn(); } await until(() => !dlg.hidden, '找到之後的話'); assert.equal(T.isRunning(), true); tick(); assert.deepEqual([stone.visible, nodeOf('aa-flag').visible], [true, true], '石頭等講完才收，寫了 now 的馬上出現');
  while (T.isRunning()) { if (!dlg.hidden) closeDialog(); await turn(); } await turn(); assert.equal(stone.visible, false);
  begin({ at: [0, 0] }); const kite = () => !!nodeOf('aa-kite')?.visible; assert.equal(kite(), false); pos.x = 50; tick(); assert.equal(kite(), true, '走遠了才出現，進度沒變也會重看'); pos.x = 0; tick(); assert.equal(kite(), false);
});

test('自己的小房間：入口可以看旗標，走得進去也走得出來', () => {
  begin({ flags: ['culture_aa_prints'] }); assert.equal(world.interiors['aa-room'], ROOM, '可以進去了才登記'); const enter = spots.find(s => s.id === 'aa-room-enter'), exit = spots.find(s => s.id === 'aa-room-exit'); assert.deepEqual([enter.label, enter.room, enter.ok(), exit.room], ['進入小房間', null, true, 'aa-room']);
  begin(); assert.equal(enter.ok(), false); begin({ flags: ['culture_aa_prints'] }); assert.equal(enter.ok(), true); enter.fn(); assert.equal(G.entered, 'aa-room'); state.driving = true; assert.equal(enter.ok(), false); state.driving = false;
});

/* ---------- 包種茶節 ---------- */
test('包種茶節：不能接、不帶路、沒有標記，山下的道具先收起來；離開之後從同一步繼續', () => {
  begin({ flags: ['culture_aa_asked', 'bz26_active'], at: [130, 0] }); assert.equal(now().paused, true); assert.equal(goal(), null); assert.deepEqual([G.nav, G.mark, G.hints], [null, null, []]); for (const id of ['aa-1', 'aa-2']) assert.equal(spotAt(id).on, false); assert.equal(nodeOf('aa-table').visible, false); assert.equal(colliders.filter(c => c.obb).length, 0);
  state.flags.delete('bz26_active'); state.bz26_active = false; tick(); assert.equal(goal(), 'aa/prints'); assert.equal(nodeOf('aa-table').visible, true); assert.equal(colliders.filter(c => c.obb).length, 1);
});

test('沒有改變時什麼都不重算、不重擺', () => {
  begin({ flags: ['culture_aa_asked'] }); const p = now(), mark = G.mark, hints = G.hints; for (let i = 0; i < 5; i++) { tick(); G.frame(i * 16); } assert.equal(now(), p); assert.equal(G.mark, mark); assert.equal(G.hints, hints);
});
