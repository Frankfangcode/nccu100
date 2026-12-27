import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildJournal, journalSignature } from '../src/ui/journal/view-model.js';
import { isActorToolsEnabled } from '../src/systems/dev-tools-gate.js';
import { deriveCulture } from '../src/systems/culture/progress.js';

const json = f => JSON.parse(readFileSync(new URL(`../src/content/${f}.json`, import.meta.url), 'utf8'));
const STORIES = json('stories').stories;
const buildings = [{ id: 'siwei-hall', name: '四維堂', map: [{ draw() {} }, { x: 0, z: -95, label: '四維堂' }] }, { id: 'arch', name: '牌坊', map: [{ draw() {} }] }, { id: 'none', name: '沒有圖示' }];
function world({ got = [], flags = [], ...state } = {}, touch = false) {
  return { state: Object.freeze({ haveMap: false, haveBadge: false, haveLetter: false, isEagle: false, flags: new Set(flags), ...state }),
    stories: STORIES.map(s => ({ ...s, name: s.title, got: got.includes(s.id) })), buildings, touch,
    achievements: Object.entries(json('achievements')).map(([id, a]) => ({ id, ...a })) };
}
const ALL = STORIES.map(s => s.id);

test('全新玩家的目標是拜訪校長，地點用既有建築 id 找到', () => {
  const j = buildJournal(world());
  assert.equal(j.goal.title, '前往四維堂，拜訪校長李蔡彥');
  assert.deepEqual(j.target, { id: 'siwei-hall', name: '四維堂', x: 0, z: -95 });
  assert.equal(j.features.treasureMap, false);
});

test('目標對照的人物、建築與故事都是內容檔裡真的存在的 id', () => {
  assert.ok(json('npcs').npcs.some(n => n.id === 'principal'));
  assert.ok(readFileSync(new URL('../src/world/buildings/siwei-hall/index.js', import.meta.url), 'utf8').includes("id: 'siwei-hall'"));
  assert.deepEqual(ALL, ['name-stone', 'zuimeng-creek', 'siwei-hall']);
});

test('拿到地圖後改成找三個故事，手機與電腦提示不同', () => {
  const pc = buildJournal(world({ haveMap: true })), phone = buildJournal(world({ haveMap: true }, true));
  assert.equal(pc.goal.title, '尋找校園故事　0／3');
  assert.match(pc.goal.hint, /按 M/); assert.doesNotMatch(phone.goal.hint, /M/); assert.match(phone.goal.hint, /右上角的地圖/);
  assert.equal(pc.main.steps[0].done, true);
});

test('舊存檔：故事進度照存檔顯示，不會退回第一步', () => {
  const j = buildJournal(world({ haveMap: true, got: ['name-stone', 'siwei-hall'] }));
  assert.equal(j.goal.title, '尋找校園故事　2／3');
  assert.deepEqual(j.stories.map(s => s.got), [true, false, true]);
});

test('三個故事找齊後回四維堂；變成雄鷹後不再提示主線', () => {
  assert.equal(buildJournal(world({ haveMap: true, got: ALL })).goal.id, 'report');
  assert.equal(buildJournal(world({ got: ALL })).goal.id, 'report', '沒拿地圖也能交故事，跟校長的對話條件一致');
  const done = buildJournal(world({ haveMap: true, got: ALL, isEagle: true }));
  assert.equal(done.goal, null); assert.ok(done.main.steps.every(s => s.done));
});

test('包種茶節進行中不出現一般新手目標，離場後恢復原本進度', () => {
  assert.equal(buildJournal(world({ flags: ['bz26_active'] })).goal, null);
  assert.equal(buildJournal(world({ flags: ['bz26_active'], haveMap: true })).goal, null);
  assert.equal(buildJournal(world({ flags: ['bz26_st_D26'] })).goal.id, 'visit');
});

test('沒找到的故事不透露名稱與內容，找到的用原本的文字', () => {
  const j = buildJournal(world({ got: ['name-stone'] }));
  assert.deepEqual(j.stories[1], { id: 'zuimeng-creek', got: false, title: '還沒找到', lines: [] });
  assert.equal(j.stories[0].title, '校名碑'); assert.deepEqual(j.stories[0].lines, STORIES[0].lines);
});

test('支線與成就只看既有旗標，沒接到的不預告', () => {
  const none = buildJournal(world()); assert.deepEqual(none.side, []); assert.deepEqual(none.achievements, []);
  const j = buildJournal(world({ haveLetter: true, flags: ['eagleMissing', 'bizHuangAsked', 'achv_connector', 'achv_unknown'] }));
  assert.deepEqual(j.side.map(s => [s.id, s.done]), [['eagle', false], ['letter', false], ['business', false]]);
  assert.deepEqual(j.achievements.map(a => a.title), ['人脈串接王']);
  assert.equal(buildJournal(world({ flags: ['bizHuangAsked', 'bizLiangGoing'] })).side[0].done, true);
});

test('只讀不寫：輸入凍結也能用，連續推算結果相同', () => {
  const input = world({ haveMap: true, got: ['name-stone'] }); input.stories.forEach(Object.freeze);
  assert.equal(journalSignature(buildJournal(input)), journalSignature(buildJournal(input)));
  assert.notEqual(journalSignature(buildJournal(input)), journalSignature(buildJournal(world({ haveMap: true }))));
});

test('角色開發工具只收明確的 actorTools=1', () => {
  assert.equal(isActorToolsEnabled('?actorTools=1'), true);
  for (const s of ['', '?actorTools', '?actorTools=true', '?actorTools=0', '?actorTools=1&actorTools=1', undefined]) assert.equal(isActorToolsEnabled(s), false);
});

/* ---------- 百年主線《失落的百年記憶》 ---------- */
const CULTURE = { quests: { rumor: '有人在找一塊校牌', chapters: [
  { id: 'm00', kicker: '序章', title: '卡片', summary: '前情', requires: [], steps: [{ id: 'accept', kind: 'talk', flag: 'culture_m00_accept', place: 'aye', goal: '找阿頁', hint: '四維堂前' }, { id: 'map', kind: 'map', place: 'aye', goal: '拿地圖', hint: '找校長' }, { id: 'complete', kind: 'talk', flag: 'culture_m00_complete', place: 'aye', goal: '回報', hint: '找阿頁' }] },
  { id: 'm01', kicker: '第一章', title: '消失的校園', summary: '亭子', requires: ['m00'], steps: [{ id: 'asked', kind: 'talk', flag: 'culture_m01_asked', place: 'anan', goal: '找阿楠', hint: '八角亭' }] },
] }, cards: [{ id: 'BLD-001', title: '校名碑', rumor: '紅色的石頭', reveal: ['story:name-stone'], deep: ['culture_m00_complete'], found: ['紅色'], deepText: ['門牌'], related: [{ id: 'BLD-003', why: '都在校園裡' }] }, { id: 'BLD-003', title: '八角亭', rumor: '白色的亭子', reveal: ['culture_m01_asked'] }] };
function withCulture(input, track) {
  const { state, stories } = input;
  return buildJournal({ ...input, track, culture: deriveCulture({ flags: state.flags, haveMap: state.haveMap, haveLetter: state.haveLetter, isEagle: state.isEagle, stories, festival: state.flags.has('bz26_active'), content: CULTURE }) });
}

test('沒接百年主線：目標、主線進度、支線都跟以前一樣，只有第一個目標的提示多一句、手帳多一句傳聞', () => {
  assert.equal(buildJournal(world()).goal.hint, '沿紅磚的四維道走到底');   // 關閉百年主線（?culture=0）時
  for (const input of [world(), world({ haveMap: true, got: ['name-stone'], flags: ['eagleMissing'] }), world({ haveMap: true, got: ALL }), world({ haveMap: true, got: ALL, isEagle: true }), world({ flags: ['bz26_active'] })]) {
    const { culture: none, ...before } = buildJournal(input), { culture, ...after } = withCulture(input);
    if (before.goal?.id === 'visit') before.goal.hint += '，門口有人在找一塊校牌';
    assert.deepEqual(after, before); assert.equal(none, null);
    assert.equal(culture.accepted, false); assert.equal(culture.goal, null); assert.equal(culture.rumor, '有人在找一塊校牌');
  }
});

test('接了百年主線：目標卡顯示目前步驟，可以切回百年秘寶；活動中與完成後不催', () => {
  const input = world({ haveMap: true, flags: ['culture_m00_accept'] });
  assert.deepEqual([withCulture(input).goal.id, withCulture(input).goal.title, withCulture(input).goal.label, withCulture(input).goal.placeId], ['culture', '回報', '序章．卡片', 'aye']);
  assert.equal(withCulture(input, 'main').goal.title, '尋找校園故事　0／3'); assert.equal(withCulture(input).main.goal.id, 'stories');
  assert.equal(withCulture(world({ haveMap: true, got: ALL, isEagle: true, flags: ['culture_m00_accept'] }), 'main').goal.id, 'culture', '變雄鷹後舊主線沒有目標，照樣顯示百年記憶');
  const busy = withCulture(world({ haveMap: true, flags: ['culture_m00_accept', 'bz26_active'] })); assert.equal(busy.goal, null); assert.equal(busy.culture.paused, true);
  const done = withCulture(world({ haveMap: true, flags: ['culture_m00_accept', 'culture_m00_complete', 'culture_m01_asked'] })); assert.equal(done.culture.finished, true); assert.equal(done.goal.id, 'stories');
  assert.notEqual(journalSignature(withCulture(input)), journalSignature(withCulture(world({ haveMap: true, flags: ['culture_m00_accept', 'culture_m00_complete'] }))));
});

test('還沒解鎖的章節與還沒找到的卡片不透露名稱；找到後才列內容與關聯', () => {
  const early = withCulture(world({ haveMap: true, flags: ['culture_m00_accept'] })).culture;
  assert.deepEqual(early.chapters.map(c => [c.title, c.status]), [['卡片', 'active'], ['？？？', 'locked']]);
  assert.deepEqual(early.cards.map(c => [c.title, c.rumor, c.lines.length]), [['還沒找到', '紅色的石頭', 0], ['還沒找到', '白色的亭子', 0]]);
  const old = withCulture(world({ got: ['name-stone'] })).culture;
  assert.deepEqual([old.found, old.total, old.cards[0].title], [1, 2, '校名碑']); assert.deepEqual(old.cards[0].lines, ['紅色']); assert.equal(old.cards[0].story, 'name-stone', '插圖沒下載時用水晶的圖示'); assert.equal(old.cards[1].rumor, '', '沒接任務不給線索'); assert.deepEqual(old.cards[0].related, []);
  const end = withCulture(world({ haveMap: true, flags: ['culture_m00_complete', 'culture_m01_asked'] })).culture;
  assert.deepEqual(end.cards[0].lines, ['紅色', '門牌']); assert.equal(end.cards[0].related[0].title, '八角亭');
});

test('支線章節：沒接之前手帳不預告，接了才列在章節裡；主線完成照樣算完成', () => {
  const side = { id: 's01', side: true, kicker: '支線', title: '杯蓋', requires: ['m00'], steps: [{ id: 'asked', kind: 'talk', flag: 'culture_s01_asked', place: 'aye', goal: '找杯蓋', hint: '四維堂前' }, { id: 'complete', kind: 'talk', flag: 'culture_s01_complete', place: 'aye', goal: '還杯蓋', hint: '四維堂前' }] };
  const content = { ...CULTURE, quests: { ...CULTURE.quests, chapters: [...CULTURE.quests.chapters, side] } }, main = ['culture_m00_accept', 'culture_m00_complete', 'culture_m01_asked'];
  const see = flags => { const input = world({ haveMap: true, flags }); return buildJournal({ ...input, culture: deriveCulture({ flags: input.state.flags, haveMap: true, stories: input.stories, content }) }); };
  assert.deepEqual(see(main).culture.chapters.map(c => c.id), ['m00', 'm01']); assert.equal(see(main).culture.finished, true); assert.equal(see(main).goal.id, 'stories');
  const taken = see([...main, 'culture_s01_asked']); assert.deepEqual(taken.culture.chapters.map(c => [c.id, c.note]), [['m00', '前情'], ['m01', '亭子'], ['s01', '還杯蓋']]);
  assert.equal(taken.goal.title, '還杯蓋'); assert.equal(taken.culture.finished, true, '重看百年展的按鈕還在');
});

test('老校長的信送到之後，支線改成已完成', () => {
  assert.equal(buildJournal(world({ haveLetter: true })).side[0].done, false);
  assert.equal(buildJournal(world({ haveLetter: true, flags: ['culture_letter_delivered'] })).side[0].done, true);
});

/* ---------- 六條支線 ---------- */
const SIDE = { ...CULTURE, quests: { ...CULTURE.quests, chapters: [...CULTURE.quests.chapters.map(c => ({ ...c, line: 'main' })), { id: 'life', line: 'life', side: true, kicker: '支線', title: '青春政大', summary: '一把鑰匙', requires: [], steps: [
  { id: 'asked', part: '失物招領', kind: 'talk', flag: 'culture_life_asked', place: 'board', goal: '找阿晴', hint: '風雩樓前' },
  { id: 'keys', part: '宿舍', kind: 'find', flag: 'culture_life_keys', goal: '找鑰匙', hint: '床邊', items: [{ id: 'a', place: 'bed' }, { id: 'b', place: 'desk' }] },
  { id: 'complete', part: '宿舍', kind: 'talk', flag: 'culture_life_complete', place: 'board', goal: '還鑰匙', hint: '風雩樓前' }] }] },
  cards: [...CULTURE.cards.map(c => ({ ...c, line: 'main' })), { id: 'LIFE-01', line: 'life', title: '鑰匙', rumor: '很多把', photo: 'life-room#key', reveal: ['culture_life_keys'], deep: ['culture_life_complete'], found: ['一串'] }, { id: 'LIFE-02', line: 'life', title: '寢室', rumor: '四個人', reveal: ['culture_life_complete'], deep: [] }] };
const META = [{ id: 'main', main: true, title: '失落的百年記憶', prefix: 'culture_m0', ready: true }, { id: 'life', title: '青春政大', prefix: 'culture_life_', rumor: '有人撿到一把鑰匙', start: { name: '風雩樓前' }, ready: true }, { id: 'eco', title: '指南山守護者', prefix: 'culture_eco_', rumor: '三種腳印', start: { name: '涼亭' }, ready: false }];
function withLines(flags, { track, focus = null, ...state } = {}) { const input = world({ haveMap: true, flags, ...state }); return buildJournal({ ...input, track, lines: META, culture: deriveCulture({ flags: input.state.flags, haveMap: true, stories: input.stories, festival: input.state.flags.has('bz26_active'), content: SIDE, focus }) }); }
const card = (j, id) => j.culture.lines.find(l => l.id === id);

test('支線小卡：還沒接只有一句傳聞，不說出名字；沒下載的線不列圖鑑數字', () => {
  const j = withLines([]); assert.deepEqual(j.culture.lines.map(l => [l.id, l.status, l.title, l.note, l.from]), [['life', 'new', '？？？', '有人撿到一把鑰匙', '風雩樓前'], ['eco', 'new', '？？？', '三種腳印', '涼亭']]);
  assert.doesNotMatch(JSON.stringify(j.culture.lines), /青春政大|守護者/); assert.deepEqual(j.culture.atlas.map(g => [g.id, g.found, g.total]), [['main', 0, 2]]); assert.equal(j.culture.more, true); assert.equal(j.goal.id, 'stories', '主線的提示不變');
});

test('進行中：目前目標、第幾段、進度點點；存檔接過、內容還沒下載好的說正在翻開', () => {
  const j = withLines(['culture_life_asked', 'culture_life_keys_a', 'culture_eco_asked']), life = card(j, 'life');
  assert.deepEqual([life.status, life.title, life.note, life.part, life.dots, life.tracked], ['active', '青春政大', '找鑰匙　1／2', '第 2 段．宿舍', [2, 1, 0], true]); assert.deepEqual([card(j, 'eco').status, card(j, 'eco').title], ['loading', '指南山守護者']);
  assert.deepEqual([j.goal.label, j.goal.title, j.goal.side, j.goal.placeId], ['支線．青春政大', '找鑰匙　1／2', true, 'desk'], '只接支線時，目標卡帶支線'); assert.equal(j.culture.accepted, false); assert.equal(j.culture.main, null); assert.equal(j.main.goal.id, 'stories', '百年秘寶照舊');
  assert.deepEqual(j.culture.atlas.map(g => [g.title, g.found, g.total]), [['百年記憶', 0, 2], ['青春政大', 0, 2]]); assert.equal(j.culture.atlas[0].cards[0].rumor, '', '沒接主線，不給主線卡片的線索'); assert.equal(j.culture.atlas[1].cards[0].rumor, '很多把');
});

test('一次只追一條：百年秘寶、百年記憶、支線可以互相切換，沒追蹤的那幾條照樣看得到自己的目標', () => {
  const flags = ['culture_m00_accept', 'culture_life_asked'], memory = withLines(flags), side = withLines(flags, { focus: 'life' }), old = withLines(flags, { track: 'main' });
  assert.deepEqual([memory.goal.chapterId, side.goal.chapterId, old.goal.id], ['m00', 'life', 'stories']); assert.equal(card(memory, 'life').tracked, false); assert.equal(card(side, 'life').tracked, true);
  assert.deepEqual([side.culture.main.title, side.culture.main.label], ['回報', '序章．卡片'], '追蹤支線時，百年記憶的卡片還是寫自己的目標'); assert.notEqual(journalSignature(memory), journalSignature(side));
});

test('還沒接就按「去看看」：目標卡帶路到起點，但不先說出名字；完成之後只剩卷宗；活動中暫停', () => {
  const going = withLines([], { focus: 'life' }); assert.deepEqual([going.goal.label, going.goal.title, card(going, 'life').status, card(going, 'life').tracked, card(going, 'life').title], ['支線．校園傳聞', '找阿晴', 'new', true, '？？？']);
  const done = withLines(['culture_life_complete']); assert.deepEqual([card(done, 'life').status, card(done, 'life').note, card(done, 'life').dots], ['done', '一把鑰匙', []]); assert.equal(done.goal.id, 'stories'); assert.deepEqual(done.culture.atlas[1].cards.map(c => [c.got, c.photo]), [[true, 'life-room#key'], [true, undefined]]);
  const busy = withLines(['culture_life_asked', 'bz26_active']); assert.deepEqual([busy.goal, busy.culture.paused, card(busy, 'life').status], [null, true, 'active']);
});

test('失蹤的雄鷹：把牠找回來之後，手帳那一列才改成已完成', () => {
  const row = flags => buildJournal(world({ flags })).side.find(q => q.id === 'eagle'); assert.deepEqual([row(['eagleMissing']).done, row(['eagleMissing']).note], [false, '']);
  assert.deepEqual([row(['eagleMissing', 'culture_sport_photo']).done, row(['eagleMissing', 'culture_sport_photo']).note], [true, '牠回來了，站在體育館大廳。']); assert.equal(row(['culture_sport_photo']), undefined, '沒接過那件事的人不會多一列');
});
