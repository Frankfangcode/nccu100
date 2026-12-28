/**
 * 帶路：真的走得到的路。目標由 systems/guide 決定（任務、紅旗、包種茶節攤位，一次一個），這裡只管怎麼走：
 *
 *   navTo(stop)   換目標（guide.js 的 nextStop() 結果）；null 就立刻收起來。同一個目標再叫一次，沿用算好的距離場。
 *                 stop.own 是玩家自己選的地方，足跡換成紅色加白邊
 *   navTick(dt)   有目標時每幀一次，dt 是秒。算路一幀最多 2 毫秒，分好幾幀做完
 *   navWay()      { arrow, meters, ready }：箭頭字、沿路還有幾公尺；ready 是 false 時請用直線
 *   navPlan()     給校園地圖畫路線用：另外算一條，不動地上的足跡
 *   navDebug()    給測試看：{ ready, meters, pts }，pts 是折線的轉角
 *
 * 不靠任務系統，網址加 ?culture=0 時一樣能單獨下載來用。
 *
 * 格子（grid.js）整個場景只畫一次，碰撞體數量變了（包種茶節搭帳篷、散場）才重畫；
 * 距離場（flow.js）目標不變就一直沿用，玩家怎麼走都不重算；路線（path.js）走到新的一格才重新拉直；
 * 地上的足跡（trail.js）跟著路線走。
 */
import { state } from '../../../core/state.js';
import { scene } from '../../../core/engine.js';
import { colliders, isPositionClear } from '../../../core/collision.js';
import { rooms } from '../../../core/rooms.js';
import { groundH, pos, spots } from '../../../core/gameplay.js';
import { heightAt } from '../../../world/registry.js';
import { CREEK_ROAD, MAP_BOUNDS, SIDE_ROAD, WEST_LANE, WEST_ROAD } from '../../../world/layout.js';
import { driveCar } from '../../../actors/campus-bus.js';
import { police } from '../../../actors/police-car.js';
import { arrow } from '../guide.js';
import { createGrid } from './grid.js';
import { createFlow } from './flow.js';
import { createPath } from './path.js';
import { clear, glow, lay, tint, trail } from './trail.js';

const BUDGET = 2;        // 一幀最多算幾毫秒
const AHEAD = 8;         // 箭頭最遠指向沿路前方幾公尺
const REFRESH = 0.2;     // 邊走邊更新路線，最快幾秒一次
const CLOSE = 12;        // 剩不到這麼遠就不放足跡，看得到標記了
/** 達賢的室內外同一個 x、z 有好幾層樓，格子分不出來，那裡維持直線 */
const FLOORS = /^dah-hsian/;
/** 山下的車道：中心線與半寬（比實際窄一點，貼著路邊走不算走在車道上） */
const LANES = [
  { pts: CREEK_ROAD, half: 2 }, { pts: WEST_ROAD, half: 2.3 }, { pts: WEST_LANE, half: 2.4 }, { pts: [[SIDE_ROAD.x, SIDE_ROAD.z0], [SIDE_ROAD.x, -140]], half: 2.4 },
  { pts: [[-86, -12.8], [92, -12.8]], half: 1.9 },      // 八德道
  { pts: [[24.2, -62], [24.2, -168]], half: 2.4 },      // 行政大樓旁
  { pts: [[-15.9, -62], [-15.9, -158]], half: 1.3 },    // 四維堂東側
  { pts: [[95.9, 2], [95.9, -45]], half: 3.1 }, { pts: [[99, -1.5], [173, -1.5]], half: 1.9 },   // 側門進來的校內道路
  { pts: [[-150, 25], [212, 25]], half: 6.5 },          // 指南路
];
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const way = { arrow: '', meters: 0, ready: false }, ahead = { x: 0, z: 0 }, probe = { x: 0, y: 0, z: 0 };
let target = null;     // { x, z, room, door }；door 是目標剛好就是走到會換場景的地方
let map = null;        // 目前場景的格子、距離場、路線，與算到哪裡

/** 警車停在哪裡：玩家開走、或被送回原位之後，它擋的地方變了，要重畫格子 */
const parked = () => police.position.x + police.position.z * 1000;
/** 公車會自己開走，不算障礙，不然會繞過一台早就不在那裡的車 */
const isBus = c => c.c && c.r > 1.3 && c.r < 1.5 && Math.hypot(c.x - driveCar.position.x, c.z - driveCar.position.z) < 2;
/** 山下能站的範圍，含指南路商店街放寬的南界，都問 core/collision.js */
const outdoorRule = { colliders: [], validate: null };
const outdoor = (x, z) => { probe.x = x; probe.y = 0; probe.z = z; return isPositionClear(probe, 0.4, outdoorRule); };
/** 房間自己的規則：有 validatePosition 就問它；只有 clamp 的，看會不會被推走 */
function indoorRule(def) {
  if (def.validatePosition) return (x, z, y) => { probe.x = x; probe.y = y; probe.z = z; return def.validatePosition(probe); };
  if (def.clamp) return (x, z, y) => { probe.x = x; probe.y = y; probe.z = z; def.clamp(probe); return Math.hypot(probe.x - x, probe.z - z) < 0.02; };
  return null;
}

/** 一個場景的格子。door 是目標剛好就是走到會換場景的地方，那裡不用繞開 */
export function gridOf(room, list, door = null) {
  const def = room && rooms[room].def;
  return createGrid({
    bounds: def ? def.bounds : { x0: MAP_BOUNDS.x0, x1: MAP_BOUNDS.x1, z0: MAP_BOUNDS.z1, z1: MAP_BOUNDS.z0 },
    colliders: room ? list : list.filter(c => !isBus(c)), lanes: room ? [] : LANES,
    avoid: spots.filter(s => s.auto && s !== door && (s.room || null) === room).map(s => ({ x: s.x, z: s.z, r: s.r + 0.4 })),
    ground: def ? def.heightAt : heightAt, valid: def ? indoorRule(def) : outdoor, climb: def?.validatePosition ? 0.5 : 0,
  });
}
const doorAt = (room, p) => spots.find(s => s.auto && (s.room || null) === room && Math.hypot(s.x - p.x, s.z - p.z) < 1) || null;
/** 畫好的格子，帶路和地圖上的路線共用。最多留兩張：目標是橋頭時不用繞開橋頭，跟平常的不一樣 */
const charts = [];
const fresh = c => c.car === parked() && c.list.length === c.count && c.list[c.count - 1] === c.last;
function chartOf(room, door) {
  const k = charts.findIndex(c => c.room === room && c.door === door), old = k >= 0 && charts.splice(k, 1)[0], list = room ? rooms[room].colliders : colliders;
  const chart = old && old.list === list && fresh(old) ? old : { room, door, list, count: list.length, last: list[list.length - 1], car: parked(), grid: gridOf(room, list, door), painted: false };
  charts.unshift(chart); charts.length = Math.min(2, charts.length); return chart;
}
/** 再畫 n 個形狀；畫完了回傳 true */
const paint = (chart, n) => chart.painted || (chart.painted = chart.grid.paint(n));

function build() {
  const chart = chartOf(target.room, target.door), { grid } = chart, flow = createFlow(grid);
  return { room: target.room, door: target.door, chart, grid, flow, path: createPath(grid, flow), goal: -1, x: 0, z: 0, home: -1, cell: -1, traced: -1, age: 0 };
}
const fits = () => map && map.room === target.room && map.door === target.door && fresh(map.chart);

export function navTo(stop) {
  way.ready = false; clear();
  if (!stop) { target = null; return; }
  const room = state.room || null;
  target = { x: stop.x, z: stop.z, room, door: doorAt(room, stop) }; tint(stop.own);
  if (!map) return;
  map.traced = -1; if (Math.hypot(map.x - stop.x, map.z - stop.z) > 0.3) map.goal = -1;
}

export function navTick(dt) {
  if (!target) return;
  // 換場景的瞬間、有好幾層樓的地方、開車、變成雄鷹飛在空中：不算路，用直線
  if ((state.room || null) !== target.room || FLOORS.test(target.room || '') || state.driving || (state.isEagle && !state.grounded)) { if (way.ready) { way.ready = false; map.traced = -1; } clear(); return; }
  if (!fits()) map = build();
  map.age += dt;
  const until = performance.now() + BUDGET; let more = true;
  while (more && performance.now() < until) more = work();
  if (trail.visible || way.ready) glow(dt, state.time, pos.x, pos.z, calm.matches);
}
/** 做一小段；還有事要做就回傳 true */
function work() {
  const { grid, flow, path } = map;
  if (!map.chart.painted) { paint(map.chart, 12); return true; }
  const home = grid.at(pos.x, pos.z);
  if (home !== map.home) { map.home = home; map.cell = grid.nearest(pos.x, pos.z, 1.2); }
  if (map.goal < 0 && map.cell >= 0) {
    map.goal = grid.nearest(target.x, target.z, 3); map.x = target.x; map.z = target.z; map.traced = -1;
    if (map.goal >= 0) flow.start(map.goal, map.cell);
  }
  if (map.cell < 0 || map.goal < 0) { way.ready = false; return false; }   // 站在算不到的地方，或目標整個被擋住
  if (!flow.run(120, map.cell)) return true;
  if (map.traced === map.cell || (way.ready && map.age < REFRESH)) return false;
  map.traced = map.cell; map.age = 0;
  way.ready = path.trace(pos.x, pos.z, map.cell, map.x, map.z);
  if (!way.ready) return false;
  path.ahead(AHEAD, ahead); way.meters = Math.max(1, Math.round(path.length));
  if (path.length > CLOSE && state.grounded) {
    const place = map.room ? rooms[map.room].scene : scene; if (trail.parent !== place) place.add(trail);
    lay(path, groundH, calm.matches);
  }
  return false;
}

export function navWay() {
  const dx = ahead.x - pos.x, dz = ahead.z - pos.z;
  // 路線剛更新完，跑步的人就已經到指的地方旁邊了：先不換箭頭，等下一次更新，不然會突然往回指一下
  if (way.ready && (!way.arrow || map.age >= REFRESH || Math.hypot(dx, dz) > 1.2)) way.arrow = arrow(dx, dz, state.yaw, way.arrow);
  return way;
}
/**
 * 地圖上要畫的一條路，跟地上的足跡分開算。from、to 都在 room 這張地圖上，to 可以離走得到的地方三公尺。
 * 每一幀叫 step(毫秒) 做一點，做完回傳 true，之後看：
 *   none      走不到
 *   straight  這裡有好幾層樓，只有直線
 *   meters、pts（[x, z] 的轉角）、at（實際停下來的位置，點在牆裡會挪到旁邊）
 */
export function navPlan(room, from, to) {
  const plan = { done: false, none: false, straight: false, meters: 0, pts: [], at: { x: to.x, z: to.z }, step: () => true };
  const finish = (pts, meters) => { plan.pts = pts; plan.meters = Math.max(1, Math.round(meters)); return (plan.done = true); };
  if (FLOORS.test(room || '')) { plan.straight = true; finish([[from.x, from.z], [to.x, to.z]], Math.hypot(to.x - from.x, to.z - from.z)); return plan; }
  const chart = chartOf(room, doorAt(room, to)), { grid } = chart, flow = createFlow(grid), path = createPath(grid, flow); let cell = -1;
  const work = () => {
    if (!paint(chart, 12)) return false;
    if (cell < 0) {
      cell = grid.nearest(from.x, from.z, 3); const goal = grid.nearest(to.x, to.z, 3); if (cell < 0 || goal < 0) return (plan.none = plan.done = true);
      if (Math.hypot(grid.xOf(goal) - to.x, grid.zOf(goal) - to.z) > 0.5) plan.at = { x: grid.xOf(goal), z: grid.zOf(goal) }; flow.start(goal, cell);
    }
    if (!flow.run(400, cell)) return false;
    if (!path.trace(from.x, from.z, cell, plan.at.x, plan.at.z)) return (plan.none = plan.done = true);
    return finish(Array.from({ length: path.n }, (_, k) => [path.pts[k * 2], path.pts[k * 2 + 1]]), path.length);
  };
  plan.step = ms => { const until = performance.now() + ms; while (!plan.done && !work() && performance.now() < until); return plan.done; };
  return plan;
}
export function navDebug() {
  const pts = []; if (way.ready) for (let k = 0; k < map.path.n; k++) pts.push([+map.path.pts[k * 2].toFixed(2), +map.path.pts[k * 2 + 1].toFixed(2)]);
  return { ready: way.ready, meters: way.meters, pts };
}
