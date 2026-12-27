/**
 * 百年主線的帶路演算法（src/systems/culture/nav/）：格子、距離場、拉直。用隨機的人造小地圖，不開瀏覽器。
 * 格子跟遊戲自己的碰撞判定（core/collision.js）逐格對照，距離場跟最單純的 Dijkstra 逐格對照。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { colliders as campus, isPositionClear, resetCollisionHistory, resolve } from '../src/core/collision.js';
import { arrow, guideLine, nextStop } from '../src/systems/culture/guide.js';
import { CELL, LANE, NEAR, WALL, createGrid } from '../src/systems/culture/nav/grid.js';
import { FAR, SLANT, STRAIGHT, createFlow } from '../src/systems/culture/nav/flow.js';
import { createPath } from '../src/systems/culture/nav/path.js';

/* ---------- 工具 ---------- */
let seed = 7;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, between = (a, b) => a + (b - a) * random();
const box = (x0, x1, z0, z1, top) => ({ x0, x1, z0, z1, top }), circle = (x, z, r) => ({ c: true, x, z, r });
const turned = (cx, cz, hx, hz, th, top) => ({ obb: true, cx, cz, hx, hz, cs: Math.cos(th), sn: Math.sin(th), top });
const SIZE = 20, bounds = { x0: 0, x1: SIZE, z0: 0, z1: SIZE };
const shapes = n => Array.from({ length: n }, () => {
  const x = between(-1, SIZE + 1), z = between(-1, SIZE + 1), a = between(.05, 2.5), b = between(.05, 2.5), kind = random();
  return kind < .35 ? circle(x, z, a) : kind < .65 ? box(x - a, x + a, z - b, z + b) : turned(x, z, a, b, between(0, Math.PI));
});
const build = o => { const grid = createGrid({ bounds, colliders: [], ...o }); while (!grid.paint(3)); return grid; };
const each = (grid, fn) => { for (let j = 1; j < grid.h - 1; j++) for (let i = 1; i < grid.w - 1; i++) fn(j * grid.w + i); };
const solve = (grid, from, to, n = Infinity) => { const flow = createFlow(grid), cell = grid.nearest(from[0], from[1], 2), goal = grid.nearest(to[0], to[1], 3); flow.start(goal, cell); flow.run(n, cell); return { flow, cell, goal, path: createPath(grid, flow) }; };
/** 最單純的 Dijkstra：每次整張找最小的，拿來當標準答案 */
function plain(grid, goal) {
  const { w, cells, open } = grid, cost = new Map([[goal, 0]]), done = new Map();
  while (cost.size) {
    let c = -1, d = Infinity; for (const [k, v] of cost) if (v < d) { c = k; d = v; }
    cost.delete(c); done.set(c, d);
    for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
      const n = c + i + j * w; if ((!i && !j) || done.has(n) || !open(n) || (i && j && (!open(c + i) || !open(c + j * w)))) continue;
      const v = d + (i && j ? SLANT : STRAIGHT)[cells[n] & 3]; if (v < (cost.get(n) ?? Infinity)) cost.set(n, v);
    }
  }
  return done;
}

/* ---------- 格子 ---------- */
test('三種形狀、任意角度：每一格擋不擋，都跟遊戲的碰撞判定一樣', () => {
  const rule = { colliders: null, validate: () => true }; let walls = 0;
  for (let round = 0; round < 60; round++) {
    const colliders = shapes(8), grid = build({ colliders }); rule.colliders = colliders;
    each(grid, c => { const clear = isPositionClear({ x: grid.xOf(c), y: 0, z: grid.zOf(c) }, .4, rule), v = grid.cells[c]; if (!clear) walls++; assert.equal(!!(v & WALL), !clear, `第 ${round} 張 (${grid.xOf(c)}, ${grid.zOf(c)})`); });
  }
  assert.ok(walls > 5000, `只測到 ${walls} 格牆`);
});
test('再細的柱子、再薄的牆也不會漏掉', () => {
  for (let k = 0; k < 400; k++) { const x = between(2, 18), z = between(2, 18), grid = build({ colliders: [circle(x, z, .01)] }); let hit = 0; each(grid, c => { if (grid.cells[c] & WALL) hit++; }); assert.ok(hit > 0, `(${x}, ${z}) 的細柱子沒有塗到`); }
  const wall = build({ colliders: [turned(10, 10, 14, .02, .7)] }), { flow, cell } = solve(wall, [2, 17], [17, 2]); assert.equal(flow.dist[cell], FAR, '斜的薄牆不能穿過去');
});
test('靠牆一圈代價高一點，車道也是；最外圍一定是牆', () => {
  const grid = build({ colliders: [box(9, 11, 9, 11)], lanes: [{ pts: [[0, 3], [20, 3]], half: 1 }] });
  assert.equal(grid.cells[grid.at(10, 11.5)] & 7, NEAR); assert.equal(grid.cells[grid.at(10, 12.5)] & 7, 0); assert.equal(grid.cells[grid.at(5, 3)] & 7, LANE); assert.equal(grid.cells[grid.at(5, 4.5)] & 7, 0);
  for (let i = 0; i < grid.w; i++) assert.ok(grid.cells[i] & WALL && grid.cells[(grid.h - 1) * grid.w + i] & WALL);
  for (let j = 0; j < grid.h; j++) assert.ok(grid.cells[j * grid.w] & WALL && grid.cells[j * grid.w + grid.w - 1] & WALL);
  assert.equal(grid.at(-3, 5), -1); assert.equal(grid.at(NaN, 5), -1);
});
test('有高度豁免的碰撞體：碰到那一格才問地面高度，而且只問一次', () => {
  let asked = 0; const ground = x => { asked++; return x > 10 ? 3 : 0; };
  const grid = build({ colliders: [box(4, 6, 0, 20, 2), box(14, 16, 0, 20, 2), box(14, 16, 8, 9, 5)], ground });
  assert.equal(asked, 0, '畫格子時不問高度');
  const low = grid.at(5, 4), high = grid.at(15, 4), both = grid.at(15, 8.5);
  assert.equal(grid.open(low), false); assert.equal(grid.open(high), true, '站在比 top 高的地方就不擋'); assert.equal(grid.open(both), false, '兩個疊在一起時看比較高的那個');
  grid.open(low); grid.open(high); grid.open(both); assert.equal(asked, 3);
});
test('場景自己的規則與高低差：不能站的格子、太陡的落差都不走', () => {
  let asked = 0; const grid = build({ valid: (x, z) => { asked++; return !(x > 9 && x < 11 && z < 15); } }), a = solve(grid, [3, 3], [17, 3]);
  assert.ok(a.path.trace(3, 3, a.cell, 17, 3)); assert.ok(a.path.length > 24, '要從下面繞過去'); const once = asked; solve(grid, [3, 3], [17, 3]); assert.equal(asked, once, '問過的格子記住了');
  const cliff = build({ climb: .5, ground: x => (x > 10 ? 2 : 0) }), b = solve(cliff, [3, 10], [17, 10]); assert.equal(b.flow.dist[b.cell], FAR, '兩公尺的坎上不去');
  const slope = build({ climb: .5, ground: x => x * .4 }), c = solve(slope, [3, 10], [17, 10]); assert.ok(c.flow.dist[c.cell] < FAR, '緩坡走得上去');
  // 中間一段是側斜的草坡（往旁邊斜，往前走不會變高），旁邊有平的路：寧可走平的
  const bank = build({ climb: .5, ground: (x, z) => Math.max(0, 9 - z) * .5 }), d = solve(bank, [2, 8], [18, 8]); d.path.trace(2, 8, d.cell, 18, 8);
  let flat = 0; for (let k = 0; k <= 16; k++) { const q = {}; d.path.along(d.path.length * k / 16, q); if (q.z >= 8.9) flat++; } assert.ok(flat >= 11, `只有 ${flat} 點走在平的路上`);
});

/* ---------- 距離場 ---------- */
test('不切過牆角：兩個對角相碰的方塊中間過不去', () => {
  const grid = build({ colliders: [box(0, 9.7, 10.3, 20), box(10.3, 20, 0, 9.7)] });   // 中間只剩一條斜縫
  const { flow, cell } = solve(grid, [3, 3], [17, 17]); assert.equal(flow.dist[cell], FAR);
});
test('桶式佇列跟單純的 Dijkstra 逐格一樣：三百張隨機地圖', () => {
  let blocked = 0;
  for (let round = 0; round < 300; round++) {
    const grid = build({ bounds: { x0: 0, x1: 9, z0: 0, z1: 9 }, colliders: shapes(14).map(c => (c.c ? circle(c.x / 2, c.z / 2, c.r / 2.5) : c.obb ? turned(c.cx / 2, c.cz / 2, c.hx / 2, c.hz / 4, round) : box(c.x0 / 2, c.x1 / 2, c.z0 / 2, c.z1 / 2))), lanes: [{ pts: [[0, 4], [9, 5]], half: .8 }] });
    const goal = grid.nearest(between(1, 8), between(1, 8), 9), cell = grid.nearest(between(1, 8), between(1, 8), 9); if (goal < 0) continue;
    const answer = plain(grid, goal), flow = createFlow(grid); flow.start(goal, cell); flow.run(Infinity, cell);
    assert.equal(flow.dist[cell], answer.get(cell) ?? FAR); if (!answer.has(cell)) blocked++;
    // 先算到玩家為止，算定的格子已經是最後答案；再擴到底，每一格都要一樣
    each(grid, c => { if (flow.known(c) && flow.dist[c] < FAR) assert.equal(flow.dist[c], answer.get(c)); });
    flow.run(Infinity, 0); each(grid, c => assert.equal(flow.dist[c], answer.get(c) ?? FAR, `第 ${round} 張`));
  }
  assert.ok(blocked > 5, `也要測到走不到的情況，只有 ${blocked} 次`);
});
test('接著擴的結果跟一次算完一樣，切成一小段一小段也一樣', () => {
  for (let round = 0; round < 40; round++) {
    const colliders = shapes(10), grid = build({ colliders }), goal = grid.nearest(10, 10, 20), cells = Array.from({ length: 5 }, () => grid.nearest(between(0, SIZE), between(0, SIZE), 20));
    const steps = createFlow(grid); steps.start(goal, cells[0]);
    for (const cell of cells) { let turns = 0; while (!steps.run(7, cell)) assert.ok(++turns < 5000); const once = createFlow(grid); once.start(goal, cell); once.run(Infinity, cell); assert.equal(steps.dist[cell], once.dist[cell]); }
  }
});
test('一段最多只處理指定的格數；玩家在算過的範圍裡就不用再算', () => {
  const grid = build({}), flow = createFlow(grid), cell = grid.at(1, 1); flow.start(grid.at(19, 10), cell);
  assert.equal(flow.run(1, cell), false); let seen = 0; each(grid, c => { if (flow.dist[c] < FAR) seen++; }); assert.ok(seen <= 9, `只處理一格卻碰了 ${seen} 格`);
  assert.equal(flow.run(Infinity, cell), true); assert.equal(flow.run(0, cell), true, '算定了就直接回來');
  let touched = 0; each(grid, c => { if (flow.dist[c] < FAR) touched++; }); assert.ok(touched < grid.cells.length * .75, `往玩家那邊擴，不用整張算完（${touched}）`);
});
test('目標被圍住：擴完就停，路線回報走不到', () => {
  const grid = build({ colliders: [box(8, 12, 8, 8.2), box(8, 12, 11.8, 12), box(8, 8.2, 8, 12), box(11.8, 12, 8, 12)] }), { flow, cell, path } = solve(grid, [2, 2], [10, 10]);
  assert.equal(flow.run(Infinity, cell), true); assert.equal(flow.dist[cell], FAR); assert.equal(path.trace(2, 2, cell, 10, 10), false); assert.equal(path.n, 0);
});

/* ---------- 拉直成一條路 ---------- */
test('拉直的路：每一段都直直走得過去，頭尾正確，不比一格一格走遠', () => {
  let bends = 0, routes = 0;
  for (let round = 0; round < 120; round++) {
    const colliders = shapes(9), grid = build({ colliders }), from = [between(1, 19), between(1, 19)], to = [between(1, 19), between(1, 19)], home = grid.nearest(...from, 1), goal = grid.nearest(...to, 1); if (home < 0 || goal < 0) continue;
    from[0] = grid.xOf(home); from[1] = grid.zOf(home); to[0] = grid.xOf(goal); to[1] = grid.zOf(goal);
    const { flow, cell, path } = solve(grid, from, to); if (!path.trace(...from, cell, ...to)) { assert.equal(flow.dist[cell], FAR); continue; }
    const p = path.pts, rule = { colliders, validate: () => true }; routes++; bends += path.n - 2;
    assert.deepEqual([p[0], p[1]], from.map(Math.fround)); assert.deepEqual([p[path.n * 2 - 2], p[path.n * 2 - 1]], to.map(Math.fround));
    assert.ok(path.length >= Math.hypot(to[0] - from[0], to[1] - from[1]) - 1e-4); assert.ok(path.length <= flow.dist[cell] / 5 * CELL * 1.02 + .1, '比一格一格走還遠');
    for (let d = 0; d <= path.length; d += .1) { const q = {}; path.along(d, q); assert.ok(isPositionClear({ ...q, y: 0 }, .05, rule), `第 ${round} 張 ${JSON.stringify(q)} 穿過牆`); }
    const look = {}; path.ahead(8, look); for (let t = 0; t <= 1; t += .02) assert.ok(isPositionClear({ x: from[0] + (look.x - from[0]) * t, y: 0, z: from[1] + (look.z - from[1]) * t }, .05, rule), `第 ${round} 張的箭頭指著牆`);
  }
  assert.ok(routes > 60 && bends > 60);
});
test('空地上是一條直線；轉角離牆至少 0.6 公尺；會換場景的地方繞開', () => {
  const free = solve(build({}), [2, 3], [18, 14]); free.path.trace(2, 3, free.cell, 18, 14); assert.equal(free.path.n, 2); assert.ok(Math.abs(free.path.length - Math.hypot(16, 11)) < 1e-3);
  const block = box(6, 14, 6, 14), around = solve(build({ colliders: [block] }), [3, 10], [17, 10]); around.path.trace(3, 10, around.cell, 17, 10); assert.ok(around.path.n >= 4);
  for (let k = 1; k < around.path.n - 1; k++) { const x = around.path.pts[k * 2], z = around.path.pts[k * 2 + 1]; assert.ok(Math.hypot(Math.max(6 - x, 0, x - 14), Math.max(6 - z, 0, z - 14)) >= .6, `轉角 (${x}, ${z}) 太貼牆`); }
  const door = { x: 10, z: 10, r: 3 }, gate = solve(build({ avoid: [door] }), [2, 10], [18, 10]); gate.path.trace(2, 10, gate.cell, 18, 10);
  for (let d = 0; d < gate.path.length; d += .1) { const q = {}; gate.path.along(d, q); assert.ok(Math.hypot(q.x - 10, q.z - 10) > 2.6, '踩進自動傳送的範圍'); }
});
test('沿路取點與反查：腳印踩在路上，離開路線就查不到', () => {
  const { path, cell } = solve(build({ colliders: [box(9, 11, 0, 14)] }), [3, 5], [17, 5]); path.trace(3, 5, cell, 17, 5);
  for (let d = 0; d < path.length; d += .7) { const q = {}, turn = path.along(d, q); assert.ok(Number.isFinite(turn)); assert.ok(Math.abs(path.offset(q.x, q.z, 99) - d) < .75, `沿路 ${d} 公尺`); }
  assert.equal(path.offset(3, 18, 99), -1); const end = {}; path.along(999, end); assert.deepEqual([Math.round(end.x), Math.round(end.z)], [17, 5]);
});

/* ---------- 目標卡上的字 ---------- */
test('目標卡用沿路的方向與距離；還沒算好就用直線；箭頭不會來回跳', () => {
  const stop = { x: 0, z: -40, r: 2.4, final: true }, at = { x: 0, y: 0, z: 0 };
  assert.equal(guideLine(stop, at, 0, { ready: true, arrow: '→', meters: 63 }), '→ 63 公尺'); assert.equal(guideLine(stop, at, 0, { ready: false, arrow: '→', meters: 63 }), '↑ 40 公尺'); assert.equal(guideLine(stop, at, 0), '↑ 40 公尺');
  assert.equal(guideLine({ ...stop, final: false, name: '渡賢橋' }, at, 0, { ready: true, arrow: '↗', meters: 156 }), '先去渡賢橋　↗ 156 公尺'); assert.equal(guideLine(stop, { x: 0, y: 0, z: -39 }, 0, { ready: true, arrow: '→', meters: 9 }), '就在這裡');
  const turn = (deg, was) => arrow(Math.sin(deg * Math.PI / 180), -Math.cos(deg * Math.PI / 180), 0, was);
  assert.equal(turn(24), '↗'); assert.equal(turn(24, '↑'), '↑', '剛過一半先不換'); assert.equal(turn(36, '↑'), '↗'); assert.equal(turn(-170, '↓'), '↓'); assert.equal(turn(-24, '↑'), '↑'); assert.equal(turn(150, '↑'), '↘');
});

test('算不了路的室內照 via 的轉角走；人在目標另一邊、在別層樓、或有路線時不理它', () => {
  const stop = { x: -10.45, z: 2.85, minY: -0.5, maxY: 1.5, r: 1.8, final: true, via: [[-13.2, -11.4], [-12.7, -6.2], [-10.5, -4.4]] }, say = (x, z, y = 0, way) => guideLine(stop, { x, y, z }, 0, way);
  assert.equal(say(-19.5, -11.4), '→ 22 公尺', '從大門：先去第一個轉角，公尺數沿著轉角加起來'); assert.equal(say(-13.2, -10.9), '↓ 15 公尺', '到了就換下一個'); assert.equal(say(-12.6, -5.8), '↘ 10 公尺'); assert.equal(say(-10.5, -4), '↓ 7 公尺', '轉角都過了就指目標');
  assert.equal(say(-10, 15), '↑ 12 公尺', '目標另一邊過來的人不用繞'); assert.equal(say(-19.5, -11.4, 7), '在樓下　↘ 17 公尺'); assert.equal(say(-19.5, -11.4, 0, { ready: true, arrow: '←', meters: 5 }), '← 5 公尺'); assert.equal(say(-10.5, 1.5), '就在這裡');
});

test('要先離開的地方，routes 寫了 leave 就用那句短的，沒寫就是「先離開＋名字」', () => {
  const o = { placeId: 'aye', room: 'hill', places: { aye: { room: null, x: 0, z: 0 } }, interiors: { hill: { name: '山上校區教學區', exit: { x: 0, z: 46 } } } }, say = routes => guideLine(nextStop({ ...o, routes }), { x: 0, y: 0, z: 0 }, 0);
  assert.equal(say({ hill: { room: null, x: 88, z: -210, leave: '先下山' } }), '先下山　↓ 46 公尺'); assert.equal(say({}), '先離開山上校區教學區　↓ 46 公尺');
});

/* ---------- 只看箭頭走 ---------- */
// 端到端測試（只看目標卡的箭頭、按 WASD 走）抓過的一段：渡賢橋回阿頁，箭頭急轉十次。這裡是那條路旁邊 5 公尺內真的碰撞體，
// 圓 [x, z, 半徑]、方塊 [x0, x1, z0, z1]、旋轉方塊 [cx, cz, hx, hz, 角度]。
const WAY = {
  route: [[88, -200.8], [86.5, -192], [86, -191.5], [84.5, -191], [76.5, -190.5], [75, -189], [71.5, -188], [65, -186], [62, -185.5], [61.5, -185], [57, -183.5], [53.5, -182.5], [50.5, -181.5], [47, -180.5], [35.5, -173], [35, -172.5], [32.5, -169], [31.5, -158], [29.5, -150], [19.5, -132.5], [17, -130], [16.5, -74.5], [16, -74], [7, -72], [5.5, -70.5]],
  circles: [[6.5, -73.5, .18], [84.9, -192.85, .6], [91.1, -192.85, .6], [79.49, -203.99, 4.3], [82.35, -201.92, 1.7], [34, -168.5, .42], [33, -160, .42], [31, -150, .42], [63, -180.63, .15], [42, -174.18, .15], [15.7, -104.4, .3], [18.3, -104.4, .3], [15.7, -107.96, .3], [18.3, -107.96, .3], [15.7, -111.52, .3], [18.3, -111.52, .3], [15.7, -115.09, .3], [18.3, -115.09, .3], [15.7, -118.65, .3], [18.3, -118.65, .3], [15.7, -122.21, .3], [18.3, -122.21, .3], [15.7, -125.77, .3], [18.3, -125.77, .3], [15.7, -129.34, .3], [18.3, -129.34, .3], [15.7, -132.9, .3], [18.3, -132.9, .3], [15.7, -136.46, .3], [18.3, -136.46, .3], [18.3, -140.03, .3], [33.64, -177.61, .3], [37.04, -178.72, .3], [39.85, -181.72, .3], [40.46, -179.81, .3], [43.29, -182.81, .3], [43.89, -180.9, .3], [46.73, -183.88, .3], [47.32, -181.97, .3], [50.16, -184.93, .3], [50.75, -183.02, .3], [53.6, -185.97, .3], [54.18, -184.06, .3], [57.03, -187.01, .3], [57.6, -185.09, .3], [60.45, -188.04, .3], [61.03, -186.13, .3], [63.87, -189.08, .3], [64.45, -187.16, .3], [67.27, -190.11, .3], [67.86, -188.2, .3], [70.64, -191.17, .3], [71.25, -189.26, .3], [74.05, -192.25, .3], [74.65, -190.34, .3], [15.4, -71.6, .25], [18.6, -71.6, .25], [15.4, -75.2, .25], [18.6, -75.2, .25], [15.4, -78.8, .25], [18.6, -78.8, .25], [15.4, -82.4, .25], [18.6, -82.4, .25], [15.4, -86, .25], [18.6, -86, .25], [15.4, -89.6, .25], [18.6, -89.6, .25], [15.4, -93.2, .25], [18.6, -93.2, .25], [15.4, -96.8, .25], [18.6, -96.8, .25], [15.4, -100.4, .25], [18.6, -100.4, .25], [14.6, -76, .4], [14.6, -84, .4], [14.6, -92, .4], [14.6, -100, .4]],
  boxes: [[84.65, 85.15, -213, -193.2], [90.85, 91.35, -213, -193.2], [18.9, 19.6, -116, -108], [18.9, 19.6, -130, -120], [18.9, 19.6, -144.5, -134.5], [-12, 12, -126, -111], [7.5, 10.5, -70.8, -70.2], [9.9, 13.1, -68.55, -67.45], [4.9, 8.1, -68.55, -67.45], [-14.2, 14.2, -107, -76], [12.9, 13.1, -153, -129], [2.5, 13, -129.1, -128.9]],
  turned: [[20.6, -84, .95, 2.1, 0], [20.6, -92, .95, 2.1, 0], [20.6, -99, .95, 2.1, 0], [20.6, -107, .95, 2.1, 0], [20.6, -121, .95, 2.1, 0], [20.6, -129, .95, 2.1, 0], [36.9, -172.04, .9, .24, .31], [38.42, -172.54, .9, .24, .31], [39.93, -173.03, .9, .24, .31], [41.45, -173.52, .9, .24, .31], [42.96, -174, .9, .24, .31], [44.48, -174.48, .89, .24, .31], [46, -174.96, .9, .24, .3], [47.52, -175.43, .9, .24, .3], [49.04, -175.9, .9, .24, .3], [50.56, -176.37, .9, .24, .3], [52.08, -176.84, .9, .24, .3], [53.61, -177.3, .9, .24, .29], [55.13, -177.77, .9, .24, .29], [56.66, -178.23, .9, .24, .29], [58.19, -178.69, .9, .24, .29], [59.72, -179.15, .9, .24, .29], [61.25, -179.61, .9, .24, .29], [62.78, -180.08, .9, .24, .29], [64.31, -180.54, .9, .24, .29], [65.84, -181, .9, .24, .29], [67.37, -181.47, .9, .24, .29], [68.91, -181.93, .9, .24, .3], [70.45, -182.41, .91, .24, .3], [71.98, -182.89, .9, .24, .3], [73.52, -183.37, .9, .24, .31], [75.04, -183.86, .9, .24, .31], [76.56, -184.34, .9, .24, .31], [78.08, -184.82, .89, .24, .31], [79.59, -185.3, .89, .24, .3], [81.1, -185.76, .89, .24, .3], [82.61, -186.22, .89, .24, .29], [84.12, -186.66, .88, .24, .28], [85.62, -187.08, .88, .24, .27], [87.14, -187.49, .89, .24, .26], [88.68, -187.9, .9, .24, .26], [90.22, -188.31, .89, .24, .26], [76.19, -193.31, 1.04, .24, -.13], [78.05, -193.05, 1.04, .24, -.14], [79.81, -193.14, .96, .24, .25], [81.46, -193.59, .96, .24, .28], [83.12, -194.07, .96, .24, .27], [90.45, -195.81, .95, .24, .02], [92.15, -195.79, .96, .24, -.04], [15.7, -106.18, 1.88, .12, 1.57], [15.7, -109.74, 1.88, .12, 1.57], [15.7, -116.87, 1.88, .12, 1.57], [15.7, -120.43, 1.88, .12, 1.57], [15.7, -123.99, 1.88, .12, 1.57], [15.7, -131.12, 1.88, .12, 1.57], [15.7, -134.68, 1.88, .12, 1.57], [31.94, -177.05, 1.89, .12, .32], [38.75, -179.26, 1.89, .12, .31], [42.17, -180.36, 1.9, .12, .31], [45.6, -181.43, 1.9, .12, .3], [52.46, -183.54, 1.89, .12, .29], [55.89, -184.58, 1.89, .12, .29], [59.32, -185.61, 1.89, .12, .29], [66.15, -187.68, 1.88, .12, .3], [69.55, -188.73, 1.88, .12, .3], [72.95, -189.8, 1.89, .12, .31], [40.87, -182.99, 1.93, .2, .31], [44.36, -184.08, 1.93, .2, .3], [47.84, -185.16, 1.92, .2, .3], [51.32, -186.22, 1.92, .2, .29], [54.8, -187.28, 1.92, .2, .29], [58.28, -188.33, 1.91, .2, .29], [61.74, -189.37, 1.91, .2, .29], [65.2, -190.42, 1.9, .2, .3], [68.62, -191.48, 1.89, .2, .3], [72.05, -192.56, 1.91, .2, .31]],
};
/** 目標卡每 0.25 秒更新一次；移動與碰撞照遊戲的算法（core/loop.js、core/collision.js）。急轉：0.8 秒內箭頭轉了 135 度以上 */
function followArrow(grid, from, to, { yaw, fps }) {
  const RING = '↑↗→↘↓↙←↖', p = { x: from[0], y: 0, z: from[1] }, v = { x: 0, z: 0 }, ahead = {}, flow = createFlow(grid), path = createPath(grid, flow), goal = grid.nearest(...to, 3);
  let shown = -1, sign = '', at = 0, traced = -1, age = 9, turns = 0, far = 0; flow.start(goal, grid.nearest(...from, 1.2)); resetCollisionHistory();
  for (let k = 0; k < fps * 60; k++) {
    if (Math.hypot(to[0] - p.x, to[1] - p.z) < 1.6) return { turns, far };
    const cell = grid.nearest(p.x, p.z, 1.2); age += 1 / fps;
    if (cell >= 0 && cell !== traced && age >= 0.2) { flow.run(Infinity, cell); if (path.trace(p.x, p.z, cell, ...to)) { path.ahead(8, ahead); traced = cell; age = 0; } }
    if (k % Math.round(fps / 4) === 0) { sign = arrow(ahead.x - p.x, ahead.z - p.z, yaw, sign); const now = RING.indexOf(sign), gap = Math.abs(now - shown); if (now !== shown) { if (shown >= 0 && Math.min(gap, 8 - gap) >= 3 && (k - at) / fps < 0.8) turns++; shown = now; at = k; } }
    const a = shown * Math.PI / 4 - yaw, speed = path.length > 5 ? 8.2 : 4.6, ease = 1 - Math.exp(-12 / fps), was = { ...p };
    v.x += (Math.sin(a) * speed - v.x) * ease; v.z += (-Math.cos(a) * speed - v.z) * ease; p.x += v.x / fps; p.z += v.z / fps; resolve(p, undefined, was); far += Math.hypot(p.x - was.x, p.z - was.z);
  }
  return { turns, far, lost: [p.x, p.z] };
}
test('只看箭頭走渡賢橋回阿頁：走得到、不繞遠，同一段路急轉不超過兩次', () => {
  const { route, circles, boxes, turned: walls } = WAY, list = [...circles.map(c => circle(...c)), ...boxes.map(c => box(...c)), ...walls.map(c => turned(...c))];
  const near = (x, z) => route.some(([c, d], k) => { if (!k) return false; const [a, b] = route[k - 1], dx = c - a, dz = d - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))); return Math.hypot(a + dx * t - x, b + dz * t - z) < 5; });
  const grid = build({ bounds: { x0: 0, x1: 95, z0: -210, z1: -60 }, colliders: list, valid: near }), length = route.reduce((sum, p, k) => (k ? sum + Math.hypot(p[0] - route[k - 1][0], p[1] - route[k - 1][1]) : 0), 0);
  campus.push(...list);
  try {
    for (const yaw of [0, 0.4, 1.9, 2.5, 4]) for (const fps of [60, 30]) {
      const r = followArrow(grid, route[0], route.at(-1), { yaw, fps }), note = `鏡頭 ${yaw}、每秒 ${fps} 幀：${JSON.stringify(r)}`;
      assert.ok(!r.lost, `走不到，${note}`); assert.ok(r.turns <= 2, `箭頭急轉太多次，${note}`); assert.ok(r.far < length * 1.08, `繞遠了，${note}`);
    }
  } finally { campus.length = 0; }
});
