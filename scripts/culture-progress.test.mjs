/** 《失落的百年記憶》的進度推算、帶路與選擇旗標。用合約格式的小份假內容，不受正式台詞修改影響；最後一組再拿正式內容檔走一遍。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createProgress, deriveCulture, normalizeContent } from '../src/systems/culture/progress.js';
import { arrow, guideLine, nextStop, sameFloor } from '../src/systems/culture/guide.js';
import { choiceFlags, readChoices } from '../src/systems/culture/choices.js';

const talk = (chapter, id, place, extra = {}) => ({ id, kind: 'talk', flag: `culture_${chapter}_${id}`, place, goal: `${chapter} ${id}`, hint: '提示', lines: ['話'], ...extra });
const play = (chapter, id, place, extra = {}) => ({ ...talk(chapter, id, place, extra), kind: 'activity', activity: 'x' });
const content = {
  quests: {
    rumor: '有人在找校牌',
    chapters: [
      { id: 'm00', title: '序章', requires: [], steps: [talk('m00', 'accept', 'aye'), { id: 'map', kind: 'map', fallback: 'aye', goal: '拿地圖', hint: '校長那裡', altGoal: '跟阿頁拿', altHint: '校長在忙' }, play('m00', 'stone', 'name-stone-view', { doneIf: { story: 'name-stone' } }), talk('m00', 'complete', 'aye', { skipGoal: '回去找阿頁', skipHint: '他在等你' })] },
      { id: 'm01', title: '一', requires: ['m00'], steps: [talk('m01', 'asked', 'anan'), play('m01', 'observed', 'octagon-view'), talk('m01', 'complete', 'anan')] },
      { id: 'm02', title: '二', requires: ['m00'], steps: [talk('m02', 'asked', 'linbo'), talk('m02', 'complete', 'linbo')] },
      { id: 'm03', title: '三', requires: ['m01', 'm02'], steps: [talk('m03', 'asked', 'ruozhu'), play('m03', 'memorial', 'memorial-view'), play('m03', 'complete', 'ruozhu')] },
      { id: 'm04', title: '終', requires: ['m03'], steps: [talk('m04', 'asked', 'aye'), play('m04', 'complete', 'yingshu', { fallback: 'aye' })] },
    ],
    extras: [{ id: 'letter', flag: 'culture_letter_delivered', chapter: 'm03', place: 'memorial-view', needs: ['haveLetter', 'culture_m03_memorial'], lines: ['念信'] }],
  },
  cards: [
    { id: 'BLD-001', title: '校名碑', rumor: '紅色的', reveal: ['story:name-stone', 'culture_m00_stone'], deep: ['culture_m00_complete'] },
    { id: 'BLD-003', title: '八角亭', reveal: ['culture_m01_observed'], deep: ['culture_m01_complete'] },
    { id: 'HIS-002', title: '精神堡壘', reveal: ['culture_m03_memorial'], deep: ['culture_m03_complete'] },
  ],
};
const STORIES = ['name-stone', 'zuimeng-creek', 'siwei-hall'];
const run = ({ flags = [], got = [], ...rest } = {}, from = content) => deriveCulture({ flags: new Set(flags), stories: STORIES.map(id => ({ id, got: got.includes(id) })), content: from, ...rest });
const M00 = ['culture_m00_accept', 'culture_m00_stone', 'culture_m00_complete'], M01 = ['asked', 'observed', 'complete'].map(s => 'culture_m01_' + s), M02 = ['asked', 'complete'].map(s => 'culture_m02_' + s), M03 = ['asked', 'memorial', 'complete'].map(s => 'culture_m03_' + s);
const statuses = c => c.chapters.map(x => x.status).join(' ');

test('全新玩家：只有序章能接，還不帶路，圖鑑全部不提示', () => {
  const c = run();
  assert.equal(statuses(c), 'open locked locked locked locked');
  assert.equal(c.accepted, false); assert.equal(c.tracked, null);
  assert.deepEqual(c.offers.map(o => [o.stepId, o.placeId]), [['accept', 'aye']]);
  assert.ok(c.cards.every(x => x.state === 'hidden'));
});

test('答應阿頁之後：沒有地圖先找校長，拿到地圖才去校名碑', () => {
  const before = run({ flags: ['culture_m00_accept'] });
  assert.deepEqual([before.tracked.stepId, before.tracked.placeId, before.tracked.hint], ['map', 'principal', '校長那裡']);
  assert.equal(before.cards[0].state, 'rumor');
  const after = run({ flags: ['culture_m00_accept'], haveMap: true });
  assert.deepEqual([after.tracked.stepId, after.tracked.placeId], ['stone', 'name-stone-view']);
});

test('舊玩家有地圖、撿過校名碑水晶：接下任務後直接回報，不用重做', () => {
  const old = run({ haveMap: true, got: ['name-stone'] });
  assert.equal(old.accepted, false); assert.equal(old.cards[0].state, 'found', '撿過的水晶直接算進圖鑑');
  assert.equal(run({ haveMap: true, got: ['name-stone'], flags: ['culture_m00_accept'] }).tracked.stepId, 'complete');
});

test('靠水晶跳過拍照的人沒有照片可以交：目標換成 skip 那一組；自己拍過的照原本的', () => {
  const old = run({ haveMap: true, got: ['name-stone'], flags: ['culture_m00_accept'] });
  assert.deepEqual([old.tracked.goal, old.tracked.hint, old.offers[0].skipped], ['回去找阿頁', '他在等你', true]);
  const shot = run({ haveMap: true, got: ['name-stone'], flags: ['culture_m00_accept', 'culture_m00_stone'] });
  assert.deepEqual([shot.tracked.goal, shot.offers[0].skipped], ['m00 complete', false]);
});

test('接了任務才撿到水晶：拍照那一步還在；接之前就撿過的才算數', () => {
  const fresh = run({ flags: ['culture_m00_accept'] });
  assert.deepEqual(fresh.todo, ['culture_m00_stone_todo'], '一接下就記住，拿地圖的路上撿到水晶也一樣');
  const flags = ['culture_m00_accept', ...fresh.todo], after = run({ flags, haveMap: true, got: ['name-stone'] });
  assert.deepEqual([after.tracked.stepId, after.todo.length], ['stone', 0]); assert.equal(after.cards[0].state, 'found', '圖鑑照樣收進來');
  assert.equal(run({ flags: [...flags, 'culture_m00_stone'], haveMap: true, got: ['name-stone'] }).tracked.stepId, 'complete');
  assert.deepEqual(run({ got: ['name-stone'], flags: ['culture_m00_accept'] }).todo, []); assert.deepEqual(run().todo, [], '還沒接任務不寫任何旗標');
});

test('三水晶收齊或已變雄鷹、但沒有地圖：改由阿頁補發', () => {
  for (const extra of [{ got: STORIES }, { got: STORIES, isEagle: true }, { isEagle: true }]) {
    const c = run({ flags: ['culture_m00_accept'], ...extra });
    assert.deepEqual([c.tracked.stepId, c.tracked.placeId], ['map', 'aye']);
    assert.deepEqual([c.offers[0].kind, c.tracked.goal, c.tracked.hint], ['map', '跟阿頁拿', '校長在忙']);
  }
  assert.deepEqual([run({ flags: ['culture_m00_accept'] }).tracked.goal, run({ flags: ['culture_m00_accept'] }).tracked.placeId], ['拿地圖', 'principal'], '平常還是找校長');
  assert.equal(run({ flags: ['culture_m00_accept'], got: STORIES, isEagle: true, haveMap: true }).tracked.stepId, 'complete');
});

test('兩章自由選：可以指定帶路哪一章，沒指定時跟著已經開始的那一章', () => {
  const open = run({ flags: M00, haveMap: true });
  assert.equal(statuses(open), 'done open open locked locked'); assert.equal(open.offers.length, 2); assert.equal(open.tracked.chapterId, 'm01');
  assert.equal(run({ flags: M00, focus: 'm02' }).tracked.chapterId, 'm02');
  assert.equal(run({ flags: [...M00, 'culture_m02_asked'] }).tracked.chapterId, 'm02');
  assert.equal(run({ flags: [...M00, ...M02], focus: 'm02' }).tracked.chapterId, 'm01', '做完的章節不再帶路');
  assert.equal(run({ flags: [...M00, ...M01, ...M02] }).tracked.chapterId, 'm03');
});

test('全部完成：沒有帶路的事，圖鑑都是完整內容', () => {
  const c = run({ flags: [...M00, ...M01, ...M02, ...M03, 'culture_m04_asked', 'culture_m04_complete'], haveMap: true });
  assert.equal(c.finished, true); assert.equal(c.tracked, null); assert.deepEqual(c.offers, []); assert.ok(c.cards.every(x => x.state === 'deep'));
});

test('只剩較後面旗標的存檔：前面都算做過，不會退回也不會卡住', () => {
  const late = run({ flags: ['culture_m03_memorial'] });
  assert.equal(statuses(late), 'done done done active locked'); assert.equal(late.tracked.stepId, 'complete');
  assert.equal(late.cards.find(c => c.id === 'BLD-003').state, 'deep', '走過的章節，圖鑑也要補上，策展才有卡片可選');
  const end = run({ flags: ['culture_m04_complete'] });
  assert.equal(end.finished, true);
  const middle = run({ flags: ['culture_m01_complete'] });
  assert.equal(statuses(middle), 'done done open locked locked');
  assert.deepEqual(run({ flags: ['culture_unknown', 'gymWon'] }).accepted, false);
});

test('包種茶節進行中：進度還在，但不能接、不帶路', () => {
  const c = run({ flags: ['culture_m00_accept'], festival: true });
  assert.equal(c.paused, true); assert.deepEqual(c.offers, []); assert.deepEqual(c.extras, []); assert.equal(c.tracked, null);
  assert.equal(c.chapters[0].status, 'active');
});

test('老校長的信：拿到信、看過精神堡壘才出現，送過就收起來，不影響主線', () => {
  assert.deepEqual(run({ haveLetter: true }).extras, []);
  assert.deepEqual(run({ flags: M03.slice(0, 2) }).extras, []);
  const ready = run({ haveLetter: true, flags: M03.slice(0, 2) });
  assert.deepEqual(ready.extras.map(e => [e.id, e.placeId]), [['letter', 'memorial-view']]);
  const sent = run({ haveLetter: true, flags: [...M03.slice(0, 2), 'culture_letter_delivered'] });
  assert.deepEqual(sent.extras, []); assert.equal(sent.tracked.stepId, 'complete');
  assert.equal(run({ flags: ['culture_letter_delivered'] }).accepted, false);
});

test('找東西寫 order：照順序帶下一個還沒找到的；先做了後面的也算數', () => {
  const steps = order => [{ id: 'move', kind: 'find', flag: 'culture_h_move', ...(order && { order }), items: ['one', 'two', 'three'].map(id => ({ id, place: id })) }], more = order => ({ ...content, quests: { chapters: [{ id: 'h', side: true, steps: steps(order) }] } });
  const see = (flags, order = true) => { const t = run({ flags: flags.map(f => 'culture_h_move_' + f), focus: 'h' }, more(order)); return [t.tracked?.placeId, t.tracked?.places, t.offers[0]?.items.map(i => i.id)]; };
  assert.deepEqual(see([]), ['one', undefined, ['one', 'two', 'three']], '三個都按得到，只是先帶去第一個'); assert.deepEqual(see(['one']), ['two', undefined, ['two', 'three']]); assert.deepEqual(see(['three']), ['one', undefined, ['one', 'two']]); assert.deepEqual(see(['one', 'three']), ['two', undefined, ['two']]);
  assert.deepEqual(see(['one'], false), ['two', ['two', 'three'], ['two', 'three']], '沒寫就給全部，由引擎挑最近的'); assert.equal(run({ flags: ['one', 'two', 'three'].map(f => 'culture_h_move_' + f) }, more(true)).chapters[0].status, 'done');
});

test('額外的小事可以寫 unless：那件事做完就不再出現', () => {
  const more = { ...content, quests: { ...content.quests, extras: [{ flag: 'culture_x', chapter: 'm00', place: 'roof', unless: ['culture_m00_complete'], lines: ['看到了'] }] } };
  assert.equal(run({}, more).extras.length, 1); assert.equal(run({ flags: ['culture_x'] }, more).extras.length, 0); assert.equal(run({ flags: ['culture_m00_complete'] }, more).extras.length, 0);
});

test('第一步原本就做過（doneIf）：還是要接，從第二步開始；做完第二步才算接下', () => {
  const side = { id: 's', side: true, title: '支線', steps: [talk('s', 'a', 'p1', { doneIf: { flag: 'eagle' } }), { id: 'b', kind: 'find', flag: 'culture_s_b', items: [{ id: 'x', place: 'p2' }, { id: 'y', place: 'p3' }] }] }, more = { ...content, quests: { chapters: [side] } };
  const c = run({ flags: ['eagle'] }, more); assert.deepEqual([c.chapters[0].status, c.chapters[0].current, c.offers[0].items.length, c.started, c.finished], ['open', 'b', 2, false, false]);
  const next = run({ flags: ['eagle', 'culture_s_b_x'] }, more); assert.deepEqual([next.chapters[0].status, next.tracked.placeId], ['active', 'p3']);
});

test('只加 JSON 就能長出支線：沒接之前不佔目標卡、不影響主線完成，接了才帶路', () => {
  const side = { id: 's01', side: true, title: '支線', requires: ['m00'], steps: [talk('s01', 'asked', 'cat'), talk('s01', 'complete', 'cat')] };
  const more = { ...content, quests: { ...content.quests, chapters: [...content.quests.chapters, side] } }, main = [...M00, ...M01, ...M02, ...M03, 'culture_m04_asked', 'culture_m04_complete'];
  assert.equal(statuses(run({}, more)), 'open locked locked locked locked locked');
  const early = run({ flags: M00 }, more); assert.equal(early.tracked.chapterId, 'm01'); assert.deepEqual(early.offers.map(o => o.chapterId), ['m01', 'm02', 's01']);
  const end = run({ flags: main }, more); assert.equal(end.finished, true); assert.equal(end.tracked, null); assert.deepEqual(end.offers.map(o => o.placeId), ['cat']);
  assert.equal(run({ flags: main, focus: 's01' }, more).tracked.stepId, 'asked', '玩家自己點帶路就帶');
  assert.equal(run({ flags: [...main, 'culture_s01_asked'] }, more).tracked.stepId, 'complete');
  assert.equal(run({ flags: [...M00, 'culture_m02_asked', 'culture_s01_asked'] }, more).tracked.chapterId, 'm02', '主線也在進行時先帶主線');
  assert.equal(run({ flags: [...main, 'culture_s01_asked', 'culture_s01_complete'] }, more).offers.length, 0);
});

test('備援地點會一起列出來', () => {
  const c = run({ flags: [...M03, 'culture_m04_asked'] });
  assert.deepEqual(c.offers.map(o => [o.placeId, o.fallback]), [['yingshu', 'aye']]);
});

test('內容缺欄位、寫錯前置章節都不會讓遊戲停下來', () => {
  assert.equal(deriveCulture({}).available, false);
  for (const bad of [null, {}, { quests: null }, { quests: { chapters: 'x' }, cards: 3 }, { quests: { chapters: [null, {}, { id: 'a' }, { id: 'b', steps: [] }] } }]) {
    const c = run({}, bad); assert.equal(c.available, false); assert.equal(c.tracked, null); assert.equal(c.finished, false); assert.deepEqual(c.todo, []);
  }
  const loose = { quests: { chapters: [{ id: 'z', requires: ['z', 'nope'], steps: [null, {}, { activity: 'x' }] }] }, cards: [{ id: 'C' }, {}] };
  const c = run({}, loose);
  assert.equal(c.chapters[0].status, 'open'); assert.deepEqual(c.chapters[0].steps.map(s => [s.kind, !!s.flag]), [['talk', true], ['activity', true]]);
  assert.equal(c.cards.length, 1); assert.equal(c.cards[0].title, 'C');
  assert.equal(deriveCulture({ content }).chapters.length, 5, '沒有旗標也能算');
});

test('只讀不寫：輸入凍結也能用，結果一樣；內容只整理一次', () => {
  const flags = Object.freeze(new Set(M00)), stories = Object.freeze([Object.freeze({ id: 'name-stone', got: true })]);
  const a = deriveCulture({ flags, stories, content }), b = deriveCulture({ flags, stories, content });
  assert.deepEqual(a, b); assert.notDeepEqual(a, run()); assert.equal(flags.size, 3);
  assert.equal(normalizeContent(content), normalizeContent(content));
});

test('沒有改變就回同一個物件；任何一樣輸入變了才重新推算', () => {
  const stories = STORIES.map(id => ({ id, got: false })), input = { flags: new Set(['culture_m00_accept']), stories, haveMap: false, haveLetter: false, isEagle: false, festival: false, focus: null, version: 0 };
  const read = createProgress(content); let last = read(input);
  const changed = (what, change) => { assert.equal(read(input), last, `${what}之前沒有變`); change(); const next = read(input); assert.notEqual(next, last, what); assert.equal(read(input), next); last = next; };
  changed('旗標', () => input.flags.add('culture_m00_stone')); changed('撿到水晶', () => { stories[0].got = true; }); changed('拿到地圖', () => { input.haveMap = true; });
  changed('拿到信', () => { input.haveLetter = true; }); changed('變成雄鷹', () => { input.isEagle = true; }); changed('活動開始', () => { input.festival = true; }); changed('換帶路的章節', () => { input.focus = 'm02'; });
  // 展覽重選：旗標總數一樣，要靠 version
  input.flags.add('culture_ex_A'); last = read(input);
  input.flags.delete('culture_ex_A'); input.flags.add('culture_ex_B'); assert.equal(read(input), last); changed('展覽重選', () => { input.version++; });
});

const places = { near: { room: null, x: 0, z: -40, r: 2 }, memorial: { room: 'uphill', x: -48, z: 14, name: '精神堡壘' }, shelf: { room: 'lib-2f', x: 1, z: 2, y: 5, minY: 4, maxY: 7 }, lost: { room: 'nowhere', x: 0, z: 0 } };
const routes = { uphill: { room: null, x: 88, z: -210, name: '渡賢橋', hint: '過橋上山' }, 'lib-2f': { room: 'lib', x: 3, z: 3, name: '圖書館大門' }, lib: { room: null, x: 5, z: 6, name: '公車站' } };
const interiors = { hall: { name: '四維堂', entrance: { x: 0, z: -74 }, exit: { x: 300, z: 23 } }, uphill: { name: '山上校區', exit: { x: 1, z: 1 } }, lib: { name: '圖書館', exit: { x: 2, z: 2 } } };
const stop = (placeId, room) => nextStop({ placeId, room, places, routes, interiors });

test('帶路：同一張地圖直接指，跨地圖一段一段接，不相干的室內先請人出去', () => {
  assert.deepEqual([stop('near', null).final, stop('near', undefined).z], [true, -40]);
  assert.deepEqual([stop('memorial', null).name, stop('memorial', null).final, stop('memorial', null).hint], ['渡賢橋', false, '過橋上山']);
  assert.equal(stop('shelf', null).name, '公車站'); assert.equal(stop('shelf', 'lib').name, '圖書館大門'); assert.equal(stop('shelf', 'lib-2f').final, true);
  assert.deepEqual([stop('memorial', 'hall').leave, stop('memorial', 'hall').x], [true, 300]); assert.equal(stop('near', 'uphill').leave, true);
  assert.equal(stop('nope', null), null); assert.equal(stop('lost', null), null); assert.equal(nextStop({ placeId: 'near', room: null }), null);
  assert.equal(nextStop({ placeId: 'a', room: null, places: { a: { room: 'p', x: 0, z: 0 } }, routes: { p: { room: 'q', x: 0, z: 0 }, q: { room: 'p', x: 0, z: 0 } } }), null, '路線寫成一圈也不會卡住');
});

test('方向以鏡頭為準：正前方是上，轉身之後跟著換', () => {
  assert.equal(arrow(0, -10, 0), '↑'); assert.equal(arrow(10, -10, 0), '↗'); assert.equal(arrow(10, 0, 0), '→'); assert.equal(arrow(0, 10, 0), '↓'); assert.equal(arrow(-10, -10, 0), '↖');
  assert.equal(arrow(0, -10, Math.PI), '↓'); assert.equal(arrow(0, -10, Math.PI / 2), '→');
});

test('目標卡那一行：距離、到了、先去哪裡、樓上樓下', () => {
  const at = { x: 0, y: 0, z: 0 };
  assert.equal(guideLine(stop('near', null), at, 0), '↑ 40 公尺'); assert.equal(guideLine(stop('near', null), { x: 0, y: 0, z: -39 }, 0), '就在這裡');
  assert.match(guideLine(stop('memorial', null), at, 0), /^先去渡賢橋　. \d+ 公尺$/); assert.match(guideLine(stop('memorial', 'hall'), at, 0), /^先離開四維堂　/);
  assert.match(guideLine(stop('shelf', 'lib-2f'), at, 0), /^在樓上　/); assert.match(guideLine(stop('shelf', 'lib-2f'), { x: 0, y: 12, z: 0 }, 0), /^在樓下　/);
  assert.equal(guideLine(null, at, 0), ''); assert.equal(sameFloor({ x: 0 }, 99), true); assert.equal(sameFloor({ y: 5 }, 60), true, '只寫高度、沒寫樓層範圍的地點，雄鷹飛在上面也算數'); assert.equal(sameFloor({ y: 5, minY: 4, maxY: 7 }, 5.2), true); assert.equal(sameFloor({ minY: 4 }, 0), false);
});

test('「選一個」的玩法：記住選了哪個，重選只換掉同一個玩法的，名字開頭一樣的別的玩法不受影響', () => {
  const pick = (id, option, flags) => { const { clear, set } = choiceFlags({ pick: { id, option } }, new Set(flags)); return [...flags.filter(f => !clear.includes(f)), ...set]; };
  const old = ['culture_pick_tea_red', 'culture_pick_tea-2_red', 'culture_life_asked', 'culture_ex_BLD-001'], next = pick('tea', 'green', old);
  assert.deepEqual([...next].sort(), ['culture_ex_BLD-001', 'culture_life_asked', 'culture_pick_tea-2_red', 'culture_pick_tea_green']);
  assert.deepEqual(readChoices(new Set(next)).pick, { tea: 'green', 'tea-2': 'red' }); assert.deepEqual(readChoices(new Set(pick('a_b', 'x', []))).pick, { a_b: 'x' }); assert.equal(readChoices(new Set()).pick, undefined);
  for (const bad of [null, {}, { id: 'tea' }, { id: 'tea', option: '<b>' }]) assert.deepEqual(choiceFlags({ pick: bad }, new Set(old)), { clear: [], set: [] });
});

test('展覽與寄語的選擇：重選會換掉舊的，沒提到的類別不動，亂寫的值不收', () => {
  const flags = new Set(['culture_m03_complete', 'culture_msg_2']);
  const apply = data => { const { clear, set } = choiceFlags(data, flags); clear.forEach(f => flags.delete(f)); set.forEach(f => flags.add(f)); };
  apply({ cards: ['BLD-001', 'BLD-003', 'HIS-001'], cover: 1, note: 0 });
  assert.deepEqual(readChoices(flags), { cards: ['BLD-001', 'BLD-003', 'HIS-001'], cover: 1, note: 0, msg: 2 });
  apply({ cards: ['HIS-002', 'BLD-003', 'BLD-004'], cover: 0, note: 3 });
  assert.deepEqual(readChoices(flags), { cards: ['BLD-003', 'HIS-002', 'BLD-004'], cover: 0, note: 3, msg: 2 });
  apply({ msg: 0, cover: 'a b<', cards: ['<x>'] });
  assert.deepEqual(readChoices(flags), { cards: [], cover: 0, note: 3, msg: 0 }); assert.ok(flags.has('culture_m03_complete'));
  assert.deepEqual(choiceFlags(undefined, flags), { clear: [], set: [] }); assert.deepEqual(readChoices(), { cards: [], cover: null, note: null, msg: null });
});

const read = name => { const url = new URL(`../src/content/culture-${name}.json`, import.meta.url); return existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : null; };
test('正式內容：從頭照著帶路一步一步做，每一步都走得到，最後一定完成', { skip: !read('quests') || !read('places') || !read('npcs') }, () => {
  const real = { quests: read('quests'), cards: read('cards') || [] }, spots = { principal: { room: null, x: 0, z: 0 }, ...read('places').places }, standing = new Set((read('npcs').npcs ?? read('npcs')).map(n => n.place));
  for (const order of [null, 'm02']) {
    const flags = new Set(); let haveMap = false, focus = null, left = 60;
    for (;;) {
      const c = deriveCulture({ flags, haveMap, stories: STORIES.map(id => ({ id, got: false })), content: real, focus });
      if (c.finished) break;
      assert.ok(left-- > 0, '步驟做不完');
      const o = c.offers[0]; assert.ok(o, '沒有下一步'); assert.ok(spots[o.placeId], `地點表沒有 ${o.placeId}`);
      if (o.kind === 'talk') assert.ok(standing.has(o.placeId), `${o.placeId} 沒有人可以說話`);
      if (c.accepted) assert.ok(c.tracked.goal && c.tracked.hint, `${o.chapterId}.${o.stepId} 沒有目標或提示`);
      if (o.kind === 'map') haveMap = true; else flags.add(c.chapters.find(x => x.id === o.chapterId).steps.find(s => s.id === o.stepId).flag);
      focus = c.chapters.find(x => x.id === order)?.status === 'open' ? order : null;
    }
    const end = deriveCulture({ flags, haveMap, content: real });
    assert.deepEqual(end.cards.filter(c => c.state !== 'deep').map(c => c.id), [], '走完主線，七張卡都要有完整內容');
  }
});
