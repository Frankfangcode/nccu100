import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildJournal, journalSignature } from '../src/ui/journal/view-model.js';
import { isActorToolsEnabled } from '../src/systems/dev-tools-gate.js';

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
