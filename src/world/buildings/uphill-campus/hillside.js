/**
 * 五六七八舍山丘的西、北、南側山坡（2026-10-28 使用者核可「手工塑形」）。
 *
 * 依照片 9088、9089、9101、9102、9108 到 9132 與 OpenNCCU 地形對照：
 * - 五六舍之間往西的道路一路緩降，經 18、19 到西南路口的髮夾彎（約 8.4 公尺）。
 * - 路外側是陡坡，坡腳在環山一道邊是約 3.2 公尺的垂直擋土牆，牆上方是灰色噴漿坡面再接草坡。
 * - 環山一道西段在第一層；19 往南的路下到環山二道，環山二道往東再爬回山居一帶。
 * - 好漢坡貼著山坡：靠山側是石砌擋土牆，外側是欄杆，看得到山下。
 *
 * 地形只取控制線，不放入網站的高度資料：每條控制線給定高度，
 * 區內高度以「離控制線距離的反比加權」平滑內插，再存成 1 公尺網格供查詢與建模共用。
 */
import { FOOT_LINE, STAIRS } from './layout.js';
import { GUTTER, HAIRPIN, HALF, filletAt, pointOn, roadById, roadsNear } from './roads.js';
import { BANK, RING_S, SHOULDER, bankHeight, lawnField, northField } from './slopes.js';

const GRID = 2;
const ROAD_HALF = HALF;

/** 坡腳擋土牆頂線（同時是新的第一層邊界），南端逐漸降到環山二道路面。照片 9131、9132：牆高約是牆邊轎車的兩倍。 */
export const FOOT = FOOT_LINE;

/**
 * 山坡道路：roads.js 的路線裡不在平台上的那幾段，pts 是 [x, z, 路面高度]。
 * west 五六舍之間往西緩降到髮夾彎；loop 髮夾彎往東南緩升回七八舍外環道；south 由環山道路口爬到髮夾彎；
 * ring2 環山二道由第一層往東爬到第二層。
 */
const SPANS = {
  west: [roadById('west').at[4] + 1.5, Infinity],
  loop: [-Infinity, roadById('loop').at[3]],
  south: [-Infinity, Infinity],
  ring: [RING_S.junction, Infinity],
};
const ring = roadById('ring');
const slice = (id, from, to) => {
  const road = roadById(id), a = Math.max(0, from), b = Math.min(road.length, to);
  const inner = road.line.filter(p => p.s > a + 0.01 && p.s < b - 0.01);
  return [pointOn(road, a), ...inner, pointOn(road, b)].map(({ x, z, h }) => [x, z, h]);
};
export const HILL_ROADS = [
  { id: 'west', pts: slice('west', ...SPANS.west) },
  { id: 'loop', pts: slice('loop', ...SPANS.loop) },
  { id: 'south', pts: slice('south', ...SPANS.south) },
  { id: 'ring2', pts: slice('ring', RING_S.junction, RING_S.level2) },
];

/** 髮夾彎（照片 9088、9089）：路面加寬成圓形轉彎，外側白色欄杆與黃黑路緣（尺寸在 roads.js）。 */
export { HAIRPIN };

/** 好漢坡各段靠山的一側：1 為行進方向右手邊，-1 為左手邊。 */
export const HILL_SIDE = { haohanpo: [1, -1, -1, -1, -1, -1], 'haohanpo-east': [1, 1, 1] };
export const STONE = { h: 2, reach: 3 };

/** 與平台相接的邊：維持 12 公尺，平台與山坡在這裡平順接合。 */
const LOOP = [[-65.5,32.3],[-58.8,42.6],[-53.8,43.6],[-41.3,47.3],[-30.9,47.6],[-24.5,41.5],[-13.5,24.3]];
export const PAD = [
  [[-28,-33],[-28,-22.5],[-54,-22.5],[-54,-11.5],[-47,-11.5],[-47,-2.4],[-61.5,-2.3],[-64.8,0.6],[-64.6,6],[-58,14],[-58,26],[-64,30.5]],
  [...offsetLine(LOOP, 4), [-4.5,40], [-4.5,46.8]],
];

/** 山坡與平台的接縫（不含坡腳與地圖邊），依高差長牆。 */
export const HILL_SEAMS = [[FOOT[0].slice(0, 2), ...PAD[0]], [...PAD[1], [-4.5, 100]]];

/** 山坡範圍：平台邊、環山二道以南到地圖邊、坡腳線圍成。 */
export const HILL_ZONE = [...PAD[0], ...PAD[1], [-4.5,100], [-76,100], ...FOOT.slice().reverse().map(([x, z]) => [x, z])]
  .filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6);

/** 折線往行進方向右手邊平移，轉角取角平分線。 */
function offsetLine(pts, d) {
  const normals = pts.slice(1).map((b, i) => {
    const a = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  return pts.map((p, i) => {
    const a = normals[Math.max(0, i - 1)], b = normals[Math.min(i, normals.length - 1)];
    const k = 1 + a[0] * b[0] + a[1] * b[1];
    return [p[0] + (a[0] + b[0]) / k * d, p[1] + (a[1] + b[1]) / k * d];
  });
}

/** 投影到折線：回傳距離、沿線長度、所在段與右手邊符號。 */
export function projectLine(x, z, pts) {
  let best = { d: Infinity, s: 0, i: 1, side: 0 }, walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l)));
    const d = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (d < best.d) best = { d, s: walked + t * l, i, t, side: Math.sign((x - ax) * -dz + (z - az) * dx) };
    walked += l;
  }
  return best;
}

function ringHeightAtX(pts, x) {
  if (x <= pts[0][0]) return pts[0][2];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const a = pts[i - 1], b = pts[i];
    return a[2] + (b[2] - a[2]) * (x - a[0]) / (b[0] - a[0]);
  }
  return pts.at(-1)[2];
}

/** 沿線高度（第三個座標）依投影位置內插。 */
function lineHeight(pts, p) {
  const a = pts[p.i - 1], b = pts[p.i];
  return a[2] + (b[2] - a[2]) * p.t;
}

export function inHill(x, z) {
  let inside = false;
  for (let i = 0, j = HILL_ZONE.length - 1; i < HILL_ZONE.length; j = i++) {
    const [xi, zi] = HILL_ZONE[i], [xj, zj] = HILL_ZONE[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** 路面高度：在山坡道路、路口接角或髮夾彎路面範圍內回傳該處路面，否則 null。 */
export function hillRoadAt(x, z, margin = 0) {
  if (Math.hypot(x - HAIRPIN.x, z - HAIRPIN.z) <= HAIRPIN.r + margin) return HAIRPIN.h;
  // 路口兩段路面會重疊，畫面看到的是較高那段，查詢也取重疊處最高的路面；路線兩端是平切的，不算端點外的半圓。
  let top = null;
  for (const p of roadsNear(x, z)) {
    const span = SPANS[p.road.id];
    if (!span || p.end || p.d > p.road.half + margin || p.s < span[0] || p.s > span[1]) continue;
    top = Math.max(top ?? -Infinity, p.h);
  }
  if (top !== null) return top;
  const fillet = filletAt(x, z);
  if (fillet !== null && fillet < 11.99) return fillet;
  return null;
}

let stairCache = null;
function stairLines() {
  if (stairCache) return stairCache;
  // 循環相依：terrain.js 載入後才取得階梯高度函式。
  stairCache = STAIRS.filter(s => HILL_SIDE[s.id]).map(s => ({ ...s, hill: HILL_SIDE[s.id] }));
  return stairCache;
}

/** 好漢坡轉角平台：中心、邊長（踏面寬）、角平分線方向與高度；建模與地面查詢共用。 */
let jointCache = null;
export function stairJoints() {
  if (jointCache || !stairHeightFn) return jointCache ?? [];
  jointCache = [];
  for (const stair of STAIRS.filter(s => HILL_SIDE[s.id])) {
    let base = 0;
    for (let i = 1; i < stair.path.length - 1; i++) {
      const a = stair.path[i - 1], b = stair.path[i], c = stair.path[i + 1];
      const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      base += l1;
      const bx = (b[0] - a[0]) / l1 + (c[0] - b[0]) / l2, bz = (b[1] - a[1]) / l1 + (c[1] - b[1]) / l2, bl = Math.hypot(bx, bz) || 1;
      jointCache.push({ x: b[0], z: b[1], size: stair.width, ux: bx / bl, uz: bz / bl, h: stairHeightFn(stair, base) });
    }
  }
  return jointCache;
}
export function jointAt(x, z) {
  return stairJoints().find(j => {
    const dx = x - j.x, dz = z - j.z;
    return Math.abs(dx * j.ux + dz * j.uz) <= j.size / 2 && Math.abs(-dx * j.uz + dz * j.ux) <= j.size / 2;
  }) ?? null;
}

let stairHeightFn = null;
/** terrain.js 注入階梯高度查詢，避免兩檔互相 import。 */
export function bindStairHeight(fn) { stairHeightFn = fn; grid = null; jointCache = null; }

/** 在好漢坡踏板底下時回傳踏面往下 0.35 公尺，否則 null。 */
function underTread(x, z) {
  if (stairHeightFn) for (const s of stairLines()) { const p = projectLine(x, z, s.path); if (p.d <= s.width / 2) return stairHeightFn(s, p.s) - 0.35; }
  return null;
}

/** 控制線加權內插（未經網格化），只在建網格時呼叫。 */
function sculpt(x, z) {
  // 好漢坡踏板底下的網格點先壓低（下端穿過坡腳線、上端接到路邊都是），草地不會從階梯中間刺出來。
  const under = underTread(x, z);
  if (under !== null) return under;
  // 路面與路邊 1.5 公尺的網格點壓在路面下，2 公尺網格的草地不會從路邊冒出鋸齒。
  const road = hillRoadAt(x, z, 1.5);
  if (road !== null) return road - 0.15;
  // 路口接角外緣同樣壓低；接在平台上的接角（12 公尺）不動。
  const corner = filletAt(x + 0.8, z) ?? filletAt(x - 0.8, z) ?? filletAt(x, z + 0.8) ?? filletAt(x, z - 0.8);
  if (corner !== null && corner < 11.99) return corner - 0.15;
  // 環山二道以南：取同一個 x 的路面高度延伸到地圖邊，東端正好接回 12 公尺平台。
  const ring = HILL_ROADS.find(r => r.id === 'ring2'), pr = projectLine(x, z, ring.pts);
  // 路邊先貼著最近的路面，再往外 9 公尺內接上那個高度，2 公尺網格不會在路緣內翹起來。
  if (pr.side > 0) {
    // 快接到大草坪（x = -4.5）時縮短，接縫兩邊同高。
    const reach = 9 * Math.max(0.12, Math.min(1, (-7 - x) / 14)), t = Math.max(0, Math.min(1, (pr.d - 4.5) / reach)), beside = lineHeight(ring.pts, pr) - 0.12;
    return beside + (ringHeightAtX(ring.pts, x) - beside) * t * t * (3 - 2 * t);
  }
  let sum = 0, weight = 0, stone = -Infinity;
  const add = (h, d) => { const w = 1 / Math.max(d, 0.05) ** 2; sum += h * w; weight += w; };
  const foot = projectLine(x, z, FOOT);
  // 坡腳 0.6 公尺內是擋土牆頂的平台，牆高才一致。
  if (foot.d <= 0.6) return lineHeight(FOOT, foot);
  add(lineHeight(FOOT, foot), foot.d - 0.6);
  for (const pad of PAD) add(12, projectLine(x, z, pad).d);
  for (const r of HILL_ROADS) { const p = projectLine(x, z, r.pts); add(lineHeight(r.pts, p), p.d - ROAD_HALF); }
  add(HAIRPIN.h, Math.hypot(x - HAIRPIN.x, z - HAIRPIN.z) - HAIRPIN.r);
  if (stairHeightFn) for (const s of stairLines()) {
    const p = projectLine(x, z, s.path), h = stairHeightFn(s, p.s), edge = p.d - s.width / 2;
    add(h, edge);
    // 靠山側緊貼石砌擋土牆：牆頂比踏面高，往外三公尺內接回山坡。
    const segmentSide = s.hill[Math.min(p.i, s.hill.length) - 1];
    // 牆腳 1.5 公尺內的網格點貼齊踏面（略低 5 公分），由石砌牆遮住，2 公尺網格不會翹過踏面邊緣。
    if (p.side === segmentSide && edge < 1.5 && p.t > 0 && p.t < 1) return h - 0.05;
    if (p.side === segmentSide && edge < STONE.reach && p.t > 0 && p.t < 1) {
      stone = Math.max(stone, h + STONE.h * (1 - (edge / STONE.reach) ** 2));
    }
  }
  return Math.max(sum / weight, stone);
}

let grid = null;
const BOX = { x0: -120, x1: -4, z0: -46, z1: 100 };
function heights() {
  if (grid) return grid;
  const nx = Math.round((BOX.x1 - BOX.x0) / GRID) + 1, nz = Math.round((BOX.z1 - BOX.z0) / GRID) + 1;
  const h = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = sculpt(BOX.x0 + i * GRID, BOX.z0 + j * GRID);
  grid = { nx, nz, h };
  return grid;
}

/** 網格頂點高度，建模與查詢共用同一份數值。 */
export function hillNode(i, j) {
  const g = heights();
  return g.h[Math.min(g.nz - 1, Math.max(0, j)) * g.nx + Math.min(g.nx - 1, Math.max(0, i))];
}

/** 山坡範圍內回傳地面高度：路面取路面，其餘依網格三角形內插（與建模相同）。 */
export function hillsideAt(x, z) {
  // 好漢坡轉角平台的四角略凸出踏面寬度，那裡也是平台高度。
  const joint = jointAt(x, z);
  if (joint && hillRoadAt(joint.x, joint.z) === null) return { kind: 'hillside', h: joint.h, joint: true };
  const east = eastRingAt(x, z) ?? northField.at(x, z) ?? lawnField.at(x, z);
  if (east !== null) return typeof east === 'number' ? { kind: 'hillside', h: east } : east;
  if (!inHill(x, z)) {
    // 路面寬 6 公尺，接近第一層的路段（環山二道西端、19 往南的路尾）邊緣會伸到第一層地面上，那裡以路面為準；
    // 接平台的路段高度與平台相同，仍由平台負責。
    const edge = x < -2 && z > -12 && z < 72 ? hillRoadAt(x, z) : null;
    return edge === null || edge >= 2 ? null : { kind: 'hillside', h: edge, road: true };
  }
  // 路緣（路面外 0.3 公尺）和路面同高，走過路邊不會陷一下。
  const road = hillRoadAt(x, z, GUTTER);
  if (road !== null) return { kind: 'hillside', h: road, road: true };
  // 坡腳擋土牆頂 0.6 公尺內取精確牆高，整道牆高度一致才能合併成長牆。
  const foot = projectLine(x, z, FOOT);
  if (foot.d <= 0.6) return { kind: 'hillside', h: lineHeight(FOOT, foot) };
  const fx = (x - BOX.x0) / GRID, fz = (z - BOX.z0) / GRID, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  // 與建模相同：每格沿 (i, j) 到 (i+1, j+1) 的對角線切成兩個三角形，查詢高度和看到的地面一致。
  const h00 = hillNode(i, j), h10 = hillNode(i + 1, j), h01 = hillNode(i, j + 1), h11 = hillNode(i + 1, j + 1);
  const h = u >= v ? h00 + u * (h10 - h00) + v * (h11 - h10) : h00 + u * (h11 - h01) + v * (h01 - h00);
  // 路邊網格點壓在路面下 0.15 公尺，環山二道西端（0 公尺）附近內插後不低於第一層地面。
  return { kind: 'hillside', h: Math.max(0, h, bankAt(x, z) ?? 0) };
}

/** 環山二道東段（x > -4.5）的路面與北側路肩：路從第二層緩升到第三層，兩旁由大草坪和擋土牆承接。 */
function eastRingAt(x, z) {
  if (x < -9 || z < 20) return null;
  const p = roadsNear(x, z).find(q => q.road === ring);
  if (!p || p.s <= RING_S.level2 || p.end) return null;
  if (p.d <= ROAD_HALF) return { kind: 'hillside', h: p.h, road: true };
  return p.side < 0 && p.d <= SHOULDER ? { kind: 'hillside', h: p.h } : null;
}

/** 環山二道西段靠山側擋土牆頂的平台高度；不在範圍內回傳 null。牆面以內（路緣）貼路面。 */
export function bankAt(x, z) {
  const p = roadsNear(x, z).find(q => q.road === ring);
  if (!p || p.side > 0 || p.s <= BANK.from || p.s >= BANK.to || p.d <= ROAD_HALF || p.d > BANK.face + BANK.reach) return null;
  if (p.d < BANK.face) return p.h;
  return p.h + bankHeight(p.s) - BANK.drop * (p.d - BANK.face);
}

/** 範圍外的網格點吸附到最近的山坡邊界，回傳 [x, 高度, z]；邊緣格子因此貼齊坡腳線與平台邊。 */
export function hillVertex(i, j) {
  const x = BOX.x0 + i * GRID, z = BOX.z0 + j * GRID;
  if (inHill(x, z)) return [x, hillNode(i, j), z];
  let best = null;
  HILL_ZONE.forEach((a, k) => {
    const b = HILL_ZONE[(k + 1) % HILL_ZONE.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { d, px, pz };
  });
  // 吸附點往內縮 1 公分，取山坡這一側的高度。
  const inward = underTread(best.px, best.pz) ?? (projectLine(best.px, best.pz, FOOT).d < 0.05 ? lineHeight(FOOT, projectLine(best.px, best.pz, FOOT)) : sculpt(best.px, best.pz));
  return [best.px, inward, best.pz];
}

export const HILL_GRID = { ...BOX, step: GRID };
export { ROAD_HALF };
