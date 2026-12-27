/**
 * 百年主線地點表（src/content/culture-places.json）的格式與合理性檢查，不開瀏覽器。
 * 真的走得到、畫面好不好看，由 scripts/culture-smoke.mjs 在遊戲裡驗證。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DUXIAN, MAP_BOUNDS as BOUNDS, RIV, onLine } from '../src/world/layout.js';
import { nextStop } from '../src/systems/culture/guide.js';

const load = name => JSON.parse(fs.readFileSync(new URL(`../src/content/${name}.json`, import.meta.url), 'utf8'));
const { places, routes } = load('culture-places'), quests = load('culture-quests'), npcs = [load('culture-npcs')].flat(), cast = load('npcs');
const buildings = fs.readdirSync(new URL('../src/world/buildings/', import.meta.url));
const used = new Map();   // 地點 id → 誰用到它
const use = (id, by) => { if (id) used.set(id, [...(used.get(id) || []), by]); };
for (const c of quests.chapters) for (const s of c.steps) { use(s.place, `${c.id}/${s.id}`); use(s.fallback, `${c.id}/${s.id} 備援`); }
for (const e of quests.extras || []) use(e.place, `extras/${e.id}`);
for (const n of npcs) use(n.place, `npc ${n.id}`);
const num = v => typeof v === 'number' && Number.isFinite(v);
const all = [...Object.entries(places), ...Object.entries(routes)];

test('任務、人物用到的地點都存在', () => {
  assert.ok(used.size >= 9);
  for (const [id, by] of used) assert.ok(places[id], `${by.join('、')} 用到不存在的地點「${id}」`);
});

test('每個地點與路線的數值都有效，名稱不空白', () => {
  for (const [id, p] of all) {
    assert.ok(num(p.x) && num(p.z), `${id} 的 x、z`); assert.ok(p.name?.trim(), `${id} 沒有名稱`);
    assert.ok(p.room === null || typeof p.room === 'string', `${id} 的 room`);
    for (const k of ['y', 'face', 'minY', 'maxY']) if (k in p) assert.ok(num(p[k]), `${id} 的 ${k}`);
    if ('minY' in p || 'maxY' in p) assert.ok(p.minY < p.y && p.y < p.maxY, `${id} 的樓層範圍沒有包住站位高度`);
    for (const k of ['zoom', 'zoomWide']) if (k in p) assert.ok(num(p[k]) && p[k] >= .2 && p[k] <= 1.5, `${id} 的 ${k}`);
  }
  // 半徑太小手機很難按到，太大會蓋到旁邊的互動點
  for (const [id, p] of Object.entries(places)) assert.ok(p.r >= 1.2 && p.r <= 3, `${id} 的半徑 ${p.r}`);
});

test('山下的地點在校園範圍內，而且不在溪裡', () => {
  for (const [id, p] of all) if (p.room === null) {
    assert.ok(p.x > BOUNDS.x0 && p.x < BOUNDS.x1 && p.z > BOUNDS.z1 && p.z < BOUNDS.z0, `${id} 超出校園`);
    const onBridge = Math.abs(p.x - DUXIAN.x) < 4 && p.z < DUXIAN.z0 && p.z > DUXIAN.z1;
    if (!onBridge) assert.ok(onLine(RIV, p.x, p.z)[0] > 6, `${id} 太靠近溪中央`);
  }
});

test('路過的學生搆不到任務人物：站在旁邊按「交談」，不會變成跟別人講話', () => {
  // 遊戲只挑最近的人。學生看到玩家靠近會停下來，所以他走的那條線要離任務人物至少兩個互動半徑
  const REACH = 2.4, gap = (p, [ax, az], [bx, bz]) => { const dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p.x - ax - dx * k, p.z - az - dz * k); };
  assert.ok(cast.students.paths.length > 3);
  for (const n of npcs) { const p = places[n.place]; if (p.room === null) for (const path of cast.students.paths) for (let i = 1; i < path.length; i++) assert.ok(gap(p, path[i - 1], path[i]) >= p.r + REACH, `${n.place} 離學生走的路只有 ${gap(p, path[i - 1], path[i]).toFixed(1)} 公尺`); }
});

test('時光相機的鏡頭在站位旁邊，而且有看向某個東西', () => {
  for (const c of quests.chapters) for (const s of c.steps) if (/-(frame|look)$/.test(s.activity || '')) assert.ok(places[s.place].view, `${s.activity} 的地點 ${s.place} 沒有 view`);
  for (const [id, p] of Object.entries(places)) if (p.view) {
    assert.ok(p.view.length === 6 && p.view.every(num), `${id} 的 view 要是六個數字`);
    const [x, y, z, a, b, c] = p.view;
    assert.ok(Math.hypot(x - p.x, z - p.z) < 5, `${id} 的鏡頭離站位太遠`);
    assert.ok(y - (p.y || 0) > .4 && y - (p.y || 0) < 6, `${id} 的鏡頭高度`);
    assert.ok(Math.hypot(a - x, b - y, c - z) > 1, `${id} 沒有看向任何東西`);
    assert.ok(Math.hypot(a - x, c - z) > .05, `${id} 正正朝上或朝下，鏡頭會亂轉`);
  }
});

test('不在山下的地點都有路線，而且串得回山下', () => {
  for (const [id, by] of used) {
    const seen = []; let room = places[id].room;
    while (room) {
      assert.ok(!seen.includes(room), `${id} 的路線繞圈：${seen.join(' → ')}`); seen.push(room);
      assert.ok(routes[room], `${by[0]} 在 ${room}，routes 沒有寫怎麼去`);
      assert.ok(routes[room].hint?.length >= 8, `${room} 的路線提示太短`); room = routes[room].room;
    }
    // 從山下開始，帶路一定要有東西可以指
    const stop = nextStop({ placeId: id, room: null, places, routes }); assert.ok(stop && num(stop.x) && num(stop.z), `${id} 從山下指不到路`);
  }
  for (const r of Object.keys(routes)) assert.ok(buildings.some(b => r === b || r.startsWith(b + '-')), `routes 的房間「${r}」不存在`);
});

test('互動範圍不重疊，也不擋到既有的 NPC、路人路線和水晶', () => {
  const list = Object.entries(places).filter(([id]) => used.has(id)), IX = 300;
  for (const [i, [a, p]] of list.entries()) for (const [b, q] of list.slice(i + 1)) if (p.room === q.room) {
    const d = Math.hypot(p.x - q.x, p.z - q.z); assert.ok(d > 3.5, `${a} 和 ${b} 只差 ${d.toFixed(1)} 公尺`);
  }
  const people = cast.npcs.map(n => ({ id: n.id, room: n.indoor ? 'siwei-hall' : n.room || null, x: n.home.x === 'IX' ? IX : n.home.x, z: n.home.z }));
  for (const [id, p] of list) {
    for (const n of people) if ((n.room || null) === p.room) assert.ok(Math.hypot(p.x - n.x, p.z - n.z) > 4, `${id} 太靠近 ${n.id}`);
    if (p.room === null) {
      for (const path of cast.students.paths) assert.ok(onLine(path, p.x, p.z)[0] > 3, `${id} 站在路人同學的路線上`);
      for (const s of load('stories').stories) if (!s.inside && !s.room) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > p.r + 2.1, `${id} 和水晶 ${s.id} 的範圍重疊`);
    }
  }
});
