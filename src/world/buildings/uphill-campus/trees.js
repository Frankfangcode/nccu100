/**
 * 宿舍區的樹：種在哪裡、什麼樹種、樹冠怎麼拼、碰撞與合批網格（純幾何，不碰引擎，可在 Node 測試）。
 *
 * 照實拍（政大校園導覽的宿舍空拍、環山一道、環山二道、山櫻花、大草坪；只放在本機當參考）：
 * - 宿舍整個被濃密的闊葉林包住，樹冠連成一片，深綠到黃綠好幾種綠混在一起。
 * - 環山二道靠山側牆頂是台灣欒樹：下半是綠葉，上半是紅橘色蒴果。
 * - 環山一道河岸側是楓香，秋天橘黃，樹形高瘦。
 * - 櫻花坡在路環東側、對著大草坪：山櫻花，桃紅，枝條看得見。
 * - 大草坪是開闊的亮綠草丘，只有路邊幾棵小樹和邊緣的樹林。
 *
 * 每棵樹由幾團圓潤的葉叢拼成，全部葉叢共用一個形狀，全區切成 5 乘 4 塊合批；近看用 48 面帶描邊，
 * 遠看換成 30 面圓頂（ChunkLOD）。樹幹整區合成一個網格。
 */
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ANCHORS, BUS_SHELTER, LAYOUT, LOBBY, R, SPAWN, STAIRS, STOP, ZQ10 } from './layout.js';
import { heightAt, landscapeAt, pointInPoly, projectToPath } from './terrain.js';
import { WALKS, filletAt, insideSpan, pointOn, roadById, roadGap } from './roads.js';
import { BANK, NORTH_ZONE, RING_S, northField } from './slopes.js';
import { GROVES } from './groves.js';
import { COURTYARD_TREES } from './courtyard.js';
import { GARDEN_TREES } from './zq10-model.js';
import { PAVED, treeSpots } from './dorms-model.js';

/* ---------- 樹種 ---------- */
const GREENS = ['#3f8a3c', '#4c9a47', '#5cb150', '#62ab46', '#76a83e', '#357a3f', '#86ac42'];
/**
 * 每個樹種：trunk 是樹幹高與粗，lumps 是葉叢 [x, y, z, 水平半徑, 垂直半徑, 顏色組]，尺寸以縮放 1 為準（約 6 公尺高）。
 * reach 是樹冠半徑，clear 是樹冠底離地高度（鏡頭與玩家從下面過）；keep 是遠看版要留下的葉叢序號，其餘被大團蓋住、遠看省掉。
 */
export const SPECIES = {
  camphor: { name: '樟樹與榕樹', trunk: [3.4, 0.26], bark: '#6f5440', reach: 2.6, clear: 2.3, top: 6.1, keep: [0, 1, 2], colors: [GREENS],
    lumps: [[0, 4.45, 0, 2.05, 1.65, 0], [1.25, 3.65, 0.55, 1.45, 1.15, 0], [-1.15, 3.75, -0.5, 1.5, 1.2, 0], [0.1, 3.5, -1.3, 1.3, 1.05, 0]] },
  // 林子裡的樹：兩團就夠，樹冠彼此相連。
  forest: { name: '闊葉林', trunk: [3, 0.24], bark: '#6b5342', reach: 2.9, clear: 2.1, top: 6.1, keep: [0], colors: [GREENS],
    lumps: [[0, 4.1, 0, 2.7, 2.05, 0], [1.4, 3.35, 0.9, 1.7, 1.3, 0]] },
  koelreuteria: { name: '台灣欒樹', trunk: [3.6, 0.2], bark: '#5f4a3b', reach: 2.9, clear: 2.7, top: 6.5, fork: 0.5, keep: [0, 3, 4, 5],
    colors: [['#5b9a3e', '#6ea53f', '#4b8a3c'], ['#e0603c', '#e87a4a', '#d4503c', '#ee8f58']],
    lumps: [[0, 4.1, 0, 2.3, 1.3, 0], [1.45, 3.75, 0.5, 1.45, 1, 0], [-1.4, 3.85, -0.5, 1.5, 1.05, 0],
      [0.25, 5.35, 0.1, 1.85, 1.15, 1], [1.5, 4.7, -0.55, 1.15, 0.8, 1], [-1.25, 4.85, 0.65, 1.25, 0.85, 1], [-0.1, 4.6, 1.6, 1.05, 0.75, 1]] },
  liquidambar: { name: '楓香', trunk: [3.2, 0.17], bark: '#6d5848', reach: 1.9, clear: 2.2, top: 7.2, keep: [0, 2, 3],
    colors: [['#e8943a', '#f0b23c', '#dd6f3a', '#d9a83e', '#c8b04a']],
    lumps: [[0, 3.5, 0, 1.8, 1.4, 0], [0.75, 4.3, 0.5, 1.1, 0.95, 0], [-0.25, 5, -0.15, 1.4, 1.2, 0], [0.05, 6.3, 0, 0.9, 0.95, 0]] },
  cherry: { name: '山櫻花', trunk: [2.3, 0.14], bark: '#4e3a38', reach: 2, clear: 2, top: 4.6, fork: 0.85, keep: [0, 1, 2, 3],
    colors: [['#e8558f', '#f27fae', '#dd4480', '#f096bd']],
    lumps: [[0.05, 3.55, 0, 1.25, 0.8, 0], [1.2, 3, 0.45, 0.95, 0.62, 0], [-1.1, 3.1, -0.4, 1, 0.66, 0], [-0.15, 3.05, 1.15, 0.85, 0.58, 0], [0.2, 3.2, -1.15, 0.85, 0.6, 0]] },
};
/** 走不進去的坡面、牆頂與地圖外：整團葉叢直接貼著坡長，連成一片，不畫樹幹。 */
const MASS = ['#3f8a3c', '#4c9a47', '#5cb150', '#357a3f', '#6fa440', '#2f7040', '#80a844'];

/* ---------- 固定亂數與空地判斷 ---------- */
function dice(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/** 門口、公車站、出生點、指路牌與任務道具周圍留空（[x, z, 半徑]）。 */
export const KEEP_OUT = [
  ...['五舍入口', '六舍入口', '七八舍入口', '九舍D區入口', '安九正門', '十舍入口', '好漢坡下', '好漢坡上', '好漢坡站', '蔣公銅像'].map(n => [ANCHORS[n].x, ANCHORS[n].z, 5]),
  [STOP.x, STOP.z, 6], [BUS_SHELTER.x, BUS_SHELTER.z, 5], [SPAWN.x, SPAWN.z, 6], [5, 13.5, 4],
  ...LOBBY.doors.map(d => [d.x, d.z, 5]), [59.3, -34, 5], [40.5, -27.8, 6],
  // 觀景步道一帶的任務道具（systems/culture/lines/eco 的 TRAIL）與看台北的位置。
  [-85.4, 0.6, 4.5], [-75.9, -7.4, 5], [-66.2, 9.2, 4.5], [-72.6, 18.2, 4.5], [-69.4, 13, 4], [-74.8, 5.6, 4.5], [-81.8, 14.7, 5], [-78.5, 9.8, 4], [-75.5, 14.5, 3],
];
const PARKING = [[-9, 4], [22, 4], [22, 18.5], [-9, 18.5]];
const BUILDINGS = LAYOUT.buildings.filter(b => b.pts.every(([x, z]) => x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1));

/** 樹幹能不能立在這裡：不在路上、步道、樓梯、停車場、建築、門口，樹冠也不插進牆裡。reach 是樹冠半徑。 */
export function plantable(x, z, reach, gap = 1.6) {
  if (x < R.x0 + 0.8 || x > R.x1 - 0.8 || z < R.z0 + 0.8 || z > R.z1 - 0.8) return false;
  if (roadGap(x, z) < gap || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => filletAt(x + a * gap * 0.7, z + b * gap * 0.7) !== null)) return false;
  if (WALKS.some(w => projectToPath(x, z, w.line.map(p => [p.x, p.z])).distance < (w.width / 2 + 0.9) ** 2)) return false;
  if (STAIRS.some(s => projectToPath(x, z, s.path).distance < (s.width / 2 + 1.5) ** 2)) return false;
  if (KEEP_OUT.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) return false;
  if (pointInPoly(x, z, PARKING) || pointInPoly(x, z, ZQ10.raised)) return false;
  if (PAVED.some(({ rect: [x0, z0, x1, z1] }) => x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1)) return false;
  if (BUILDINGS.some(b => pointInPoly(x, z, b.pts) || projectToPath(x, z, b.pts).distance < (reach * 0.8 + 0.3) ** 2)) return false;
  const kind = landscapeAt(x, z)?.kind;
  return !['sidewalk', 'plaza', 'bank'].includes(kind) && projectToPath(x, z, [[-11.8, -8.1], [-12, -20.3], [-0.6, -34.9]]).distance > 5.6 ** 2;
}

/**
 * 觀景步道看台北 101 的視線：回傳這個位置樹頂最高可以到多高（絕對高度），不受限時是 Infinity。
 * 從步道上的眼睛高度往市區畫一條略往下的線，樹頂要在線下面；101 正前方再壓低。
 */
export function viewLimit(x, z) {
  let limit = Infinity;
  for (const [vx, vz] of [[-73.7, -1.3], [-78.5, 9.8], [-62, -7.5]]) {
    const dx = x - vx, dz = vz - z, d = Math.hypot(dx, dz), bearing = Math.atan2(dx, dz) * 180 / Math.PI;
    if (d < 4 || bearing < -100 || bearing > 38) continue;
    const eye = heightAt(vx, vz) + 1.5;
    limit = Math.min(limit, bearing > -27 && bearing < -4 ? eye - 0.6 - d * 0.085 : eye - 0.3 - d * 0.05);
  }
  return limit;
}

/* ---------- 種植清單 ---------- */
let cached = null;
/**
 * 全區的樹 { species, x, y, z, s, yaw, solid } 與葉叢 mass { x, y, z, r, h, color, yaw }。
 * solid 為真的樹幹要登記碰撞；mass 都在走不到的地方。
 */
export function planting() {
  if (cached) return cached;
  const rnd = dice(20261228), trees = [], mass = [], taken = [];
  const free = (x, z, r) => !taken.some(([a, b, q]) => Math.abs(a - x) < r + q && Math.hypot(a - x, b - z) < r + q);
  /** 種一棵：高度超過視線上限就縮小，縮到太小就不種。 */
  const put = (species, x, z, s, { solid = true, space = 0.55, gap = 1.6, force = false, min = 0.55 } = {}) => {
    const spec = SPECIES[species];
    if (!force && !plantable(x, z, spec.reach * s, gap)) return false;
    const y = heightAt(x, z), limit = viewLimit(x, z);
    if (y + spec.top * s > limit) s = (limit - y) / spec.top;
    if (s < min || (!force && !free(x, z, spec.reach * s * space))) return false;
    trees.push({ species, x, y, z, s, yaw: rnd() * Math.PI * 2, solid }); taken.push([x, z, spec.reach * s * space]);
    return true;
  };
  const alongRoad = (id, from, to, step, off, fn) => {
    const road = roadById(id), span = insideSpan(road, 1);
    for (let s = Math.max(from, span[0]); s <= Math.min(to, span[1]); s += step) {
      const p = pointOn(road, s), j = (rnd() - 0.5) * step * 0.25;
      fn(p.x + p.ux * j - p.uz * off, p.z + p.uz * j + p.ux * off, s);
    }
  };
  const ring = roadById('ring');

  // 既有位置：九舍中庭、十舍花園、宿舍旁與山居一帶。碰撞由各自的檔案登記的，這裡 solid 給 false。
  for (const t of COURTYARD_TREES) put('camphor', t.x, t.z, t.scale * 0.85, { solid: false, force: true });
  for (const [x, z, s] of GARDEN_TREES) put('camphor', x, z, s * 0.85, { solid: false, force: true, min: 0.3 });
  for (const [x, z, s] of SHANJU_TREES) put('camphor', x, z, s * 0.95, { force: true });
  for (const [x, z, s] of treeSpots()) {
    const wall = Math.sqrt(Math.min(...BUILDINGS.map(b => projectToPath(x, z, b.pts).distance)));
    put('camphor', x, z, Math.min(s * 0.95, Math.max(0.62, (wall + 0.9) / 2.3)), { force: true });
  }

  // 台灣欒樹：環山二道靠山側牆頂一整排；接到第二層以後沿北側路邊與第三層牆頂。
  alongRoad('ring', BANK.from + 5, BANK.to, 6.8, -(BANK.face + 2.9), (x, z) => put('koelreuteria', x, z, 1.02 + rnd() * 0.22, { space: 0.4 }));
  alongRoad('ring', RING_S.level2 + 3, RING_S.end, 7.6, -6.3, (x, z) => { if (x < 12 || x > 53) put('koelreuteria', x, z, 1 + rnd() * 0.25, { space: 0.45 }); });
  // 谷側（上坡段外側）是大樹，夾幾棵欒樹。
  alongRoad('ring', RING_S.junction + 8, RING_S.level2 - 3, 7.4, 6.4, (x, z, s) => put(Math.round(s / 7.4) % 3 ? 'camphor' : 'koelreuteria', x, z, 1.1 + rnd() * 0.25, { space: 0.45 }));
  // 大草坪側只有幾棵小樹（實拍的樹苗）。
  for (const s of [14, 46, 82, 108]) { const p = pointOn(ring, RING_S.level2 + s); put('camphor', p.x - p.uz * 6.2, p.z + p.ux * 6.2, 0.62 + rnd() * 0.14); }

  // 楓香：環山一道人行道外側兩排、銅像以東到圖界的河岸側。
  const walk = WALKS[0].line;
  for (let i = 1; i < walk.length; i++) {
    const a = walk[i - 1], b = walk[i], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
    for (let t = 2.5; t < l; t += 5.4) for (const [row, o] of [[0, 3.1], [1, 7.6]]) {
      const u = t + row * 2.7, x = a.x + (b.x - a.x) * u / l + nx * (o + rnd() * 0.6), z = a.z + (b.z - a.z) * u / l + nz * (o + rnd() * 0.6);
      put('liquidambar', x, z, 0.95 + rnd() * 0.3, { space: 0.5 });
    }
  }
  alongRoad('ring', 18, ring.at[9] - 3, 6.2, 5.9, (x, z) => put('liquidambar', x, z, 1 + rnd() * 0.3, { space: 0.5 }));

  // 櫻花坡：安九南側到環山二道之間的草坡。
  for (let x = 11; x < 56; x += 5) for (let z = 13.4; z < 27; z += 4.3) put('cherry', x + (rnd() - 0.5) * 2.4 + (Math.round(z) % 2) * 2, z + (rnd() - 0.5) * 1.6, 1.05 + rnd() * 0.35, { space: 0.62 });

  // 闊葉林：走得進去的林地（groves.js），樹幹立著、樹冠相連。
  for (const [poly, step, s0, s1] of GROVES) {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    let row = 0;
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += step * 0.87, row++) for (let x = Math.min(...xs) + (row % 2) * step / 2; x <= Math.max(...xs); x += step) {
      const px = x + (rnd() - 0.5) * step * 0.5, pz = z + (rnd() - 0.5) * step * 0.5;
      if (pointInPoly(px, pz, poly)) put('forest', px, pz, s0 + rnd() * (s1 - s0), { space: 0.5, gap: 2.2, min: 0.6 });
    }
  }

  // 走不進去的坡面：葉叢貼著坡長。高度同樣受觀景視線限制。
  const lump = (x, z, y, r, h) => mass.push({ x, z, y, r, h, yaw: rnd() * 6.28, color: MASS[Math.floor(rnd() * MASS.length)] });
  const grid = (poly, step, fn) => {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    let row = 0;
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += step * 0.87, row++) for (let x = Math.min(...xs) + (row % 2) * step / 2; x <= Math.max(...xs); x += step) {
      const px = x + (rnd() - 0.5) * step * 0.45, pz = z + (rnd() - 0.5) * step * 0.45;
      if (pointInPoly(px, pz, poly)) fn(px, pz);
    }
  };
  grid(NORTH_ZONE, 4.3, (x, z) => {
    if (x < R.x0 + 1 || z < R.z0 + 0.5) return;
    const g = northField.at(x, z), edge = roadGap(x, z), r = 2.3 + rnd() * 1;
    if (g === null || edge < r * 0.62 + 0.4) return;
    if (STAIRS.some(s => projectToPath(x, z, s.path).distance < (s.width / 2 + r) ** 2)) return;
    lump(x, z, g + r * 0.55, r, r * (0.8 + rnd() * 0.25));
  });
  // 觀景步道下方到環山一道牆頂：矮灌木叢，不超過步道視線。
  const LOWER = [[-29, -36.5], [-41.9, -41], [-71, -31.6], [-83, -16.6], [-90, -6.6], [-97, 3], [-103.6, 12.6], [-108.6, 22], [-110, 32], [-109, 42], [-103.5, 47.6], [-84, 57],
    [-81.5, 52], [-91, 44.6], [-100.4, 38], [-102.4, 27], [-100, 14], [-94, 8], [-86, 1.6], [-77.6, -6.6], [-70, -11.4], [-63, -13.4], [-56, -24], [-50, -30], [-34, -30]];
  grid(LOWER, 4, (x, z) => {
    const g = heightAt(x, z), r = 1.5 + rnd() * 1;
    if (roadGap(x, z) < r * 0.8 + 0.7 || STAIRS.some(s => projectToPath(x, z, s.path).distance < (s.width / 2 + r + 0.3) ** 2)) return;
    if (KEEP_OUT.some(([a, b, q]) => Math.hypot(a - x, b - z) < q * 0.75)) return;
    const top = Math.min(viewLimit(x, z), g + r * 1.5), h = Math.min(r * 0.9, (top - g) * 0.62);
    if (h > 0.55) lump(x, z, g + h * 0.6, r, h);
  });
  cached = { trees, mass };
  return cached;
}

/** 山居學習中心與安九前面、停車場南緣的樹（照片 9041 到 9051、9068 到 9072），[x, z, 縮放]。 */
export const SHANJU_TREES = [[-2, -9, 1.2], [-2.2, -3, 1.1], [-1.8, 2.6, 1], [-4, 21.5, 1.3], [17.5, 21.6, 1.4], [21, 22, 1.2],
  [24.5, 10.6, 1.3], [31, 10.8, 1.4], [37.5, 10.6, 1.3], [44, 10.4, 1.4], [49.5, 10, 1.2], [20.5, 0.1, 1], [27, -0.1, 1.1], [-13.8, 10.6, 1.2]];

/** 樹幹碰撞（方盒，半寬約樹幹加一點），併進 greyboxColliders()。 */
export function plantColliders() {
  return planting().trees.filter(t => t.solid).map(t => {
    const h = SPECIES[t.species].trunk[1] * t.s + 0.12;
    return { kind: 'tree', obb: true, cx: t.x, cz: t.z, hx: h, hz: h, th: 0, cs: 1, sn: 0 };
  });
}

/* ---------- 網格 ---------- */
/**
 * 葉叢形狀：幾圈由下往上收的圓環加頂尖，每圈半徑一凹一凸，像一團葉子的輪廓；法線取圓球方向，明暗圓潤。
 * 頂點色下暗上亮（暗處偏藍綠、亮處偏黃），乘上每一團自己的顏色。
 * rings 是 [高度, 半徑, 亮度]；closed 為真時補上底面（近看會走到樹下抬頭看）。
 */
function clump(sides, rings, top, closed) {
  const pos = [], nor = [], col = [];
  const point = (r, n) => {
    const k = n % sides, [y, w] = rings[r], a = (k + r * 0.5) / sides * Math.PI * 2, wide = w * (1 + 0.1 * Math.cos(k * 2.4 + r * 1.9) + 0.03 * Math.cos(k * 4.1));
    return [Math.cos(a) * wide, y + 0.05 * Math.sin(k * 3.1 + r), Math.sin(a) * wide];
  };
  const put = (...list) => { for (const [p, t] of list) { const l = Math.hypot(p[0], p[1] + 0.18, p[2]); pos.push(...p); nor.push(p[0] / l, (p[1] + 0.18) / l, p[2] / l); col.push(t * (0.93 + 0.08 * t), t, t * (1.06 - 0.13 * t)); } };
  const last = rings.length - 1, tone = r => rings[r][2];
  for (let k = 0; k < sides; k++) {
    for (let r = 0; r < last; r++) {
      const a = point(r, k), b = point(r, k + 1), c = point(r + 1, k), d = point(r + 1, k + 1);
      put([a, tone(r)], [c, tone(r + 1)], [b, tone(r)]); put([b, tone(r)], [c, tone(r + 1)], [d, tone(r + 1)]);
    }
    put([point(last, k), tone(last)], [top, 1.12], [point(last, k + 1), tone(last)]);
    if (closed) put([point(0, k), tone(0)], [point(0, k + 1), tone(0)], [[0, rings[0][0] - 0.16, 0], 0.5]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** 近看 48 面（含底面；描邊用不到底面，給 false），遠看 30 面（底面朝下看不到，不畫）。 */
export const crownGeometry = (closed = true) => clump(8, [[-0.46, 0.84, 0.6], [0.1, 1.02, 0.86], [0.66, 0.74, 1.06]], [0.04, 0.98, -0.03], closed);
export const farCrownGeometry = () => clump(6, [[-0.5, 0.78, 0.62], [-0.06, 1.05, 0.84], [0.56, 0.76, 1.04]], [0.04, 1, -0.02], false);
/** 圖外樹林離玩家至少幾十公尺，用再省一點的 27 面。 */
export const outerCrownGeometry = () => clump(9, [[-0.5, 0.95, 0.66], [0.5, 0.84, 1]], [0.04, 0.97, -0.02], false);

/** 全部葉叢：{ x, y, z, rx, ry, yaw, color, tree 樹的序號或 -1 }。 */
export function crownLumps() {
  const { trees, mass } = planting(), rnd = dice(4242), list = [], c = new THREE.Color(), hsl = {};
  const vary = hex => { c.set(hex).getHSL(hsl); return c.setHSL(hsl.h + (rnd() - 0.5) * 0.02, hsl.s, Math.min(0.75, hsl.l * (0.93 + rnd() * 0.14))).getHex(); };
  trees.forEach((t, i) => {
    const spec = SPECIES[t.species], cs = Math.cos(t.yaw), sn = Math.sin(t.yaw), tone = spec.colors.map(set => set[Math.floor(rnd() * set.length)]);
    spec.lumps.forEach(([dx, dy, dz, r, h, k], n) => {
      // 一棵樹以一個底色為主，三成的葉叢換鄰近色；欒樹蒴果與山櫻花顏色混得比較開。
      const set = spec.colors[k], color = rnd() < (t.species === 'camphor' || t.species === 'forest' ? 0.3 : 0.6) ? set[Math.floor(rnd() * set.length)] : tone[k];
      list.push({ x: t.x + (dx * cs + dz * sn) * t.s, y: t.y + dy * t.s, z: t.z + (dz * cs - dx * sn) * t.s, rx: r * t.s, ry: h * t.s, yaw: t.yaw + dy, color: vary(color), tree: i, far: spec.keep.includes(n) });
    });
  });
  for (const m of mass) list.push({ x: m.x, y: m.y, z: m.z, rx: m.r, ry: m.h, yaw: m.yaw, color: vary(m.color), tree: -1, far: true });
  return list;
}

/** 樹冠合批的區塊：東西 5 塊、南北 4 塊（每塊約 48 公尺見方），同一棵樹的葉叢都在樹幹那一塊。 */
const CHUNKS = [5, 4];
const slot = (v, from, to, n) => Math.max(0, Math.min(n - 1, Math.floor((v - from) / (to - from) * n)));
/** 只有幾棵樹的區塊併到旁邊，不為它多兩次繪製。 */
const SMALL = { '3,1': '3,2', '3,3': '4,3' };
const chunkOf = p => { const key = `${slot(p.x, R.x0, R.x1, CHUNKS[0])},${slot(p.z, R.z0, R.z1, CHUNKS[1])}`; return SMALL[key] ?? key; };
const EYE = new THREE.Vector3();
/** 遠近切換：看鏡頭離區塊範圍多遠，不看中心，走在區塊邊上時兩邊的樹都是近看的樣子。 */
class ChunkLOD extends THREE.LOD {
  update(camera) {
    const [near, far] = this.levels, d = this.box.distanceToPoint(EYE.setFromMatrixPosition(camera.matrixWorld));
    // 多留 1 公尺再切回去，站在邊界上不會來回閃。
    near.object.visible = d < this.reach + (near.object.visible ? 1 : 0); far.object.visible = !near.object.visible;
  }
}
/** 樹幹：下粗上細的五角柱（林子裡的用三角柱），欒樹與山櫻花上段分成幾根斜枝；全部併成一個網格。 */
function trunkGeometry() {
  const parts = [], base = new THREE.CylinderGeometry(0.62, 1, 1, 5, 1, true).toNonIndexed(), slim = new THREE.CylinderGeometry(0.66, 1.05, 1, 3, 1, true).toNonIndexed(),
    bough = new THREE.CylinderGeometry(0.6, 1, 1, 3, 1, true).toNonIndexed();
  for (const g of [base, slim, bough]) { g.translate(0, 0.5, 0); g.deleteAttribute('uv'); }
  const paint = (g, hex) => { const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
  for (const t of planting().trees) {
    const spec = SPECIES[t.species], [h, r] = spec.trunk, split = spec.fork ? h * 0.62 : h;
    parts.push(paint((t.species === 'forest' ? slim : base).clone().scale(r * t.s, (split + 0.35) * t.s, r * t.s).rotateY(t.yaw).translate(t.x, t.y - 0.3 * t.s, t.z), spec.bark));
    if (spec.fork) for (let k = 0; k < 3; k++) {
      const a = t.yaw + k * 2.1 + 0.4;
      parts.push(paint(bough.clone().scale(r * 0.62 * t.s, h * 0.62 * t.s, r * 0.62 * t.s).rotateZ(-spec.fork).rotateY(-a).translate(t.x, t.y + (split - 0.05) * t.s, t.z), spec.bark));
    }
  }
  return mergeBufferGeometries(parts);
}

/**
 * 樹冠與樹幹的場景群組。每個區塊是一個 LOD：近的一層是 48 面葉叢加描邊，遠的一層是 30 面圓頂。
 * 材質在 map.js 接上卡通光階；userData.fade 是各棵樹的淡出值位置，擋住視線時由 foliage-fade.js 呼叫。
 */
export function createTrees({ reach = 5 } = {}) {
  const root = new THREE.Group(); root.name = '宿舍區樹木';
  const lumps = crownLumps(), chunks = new Map(), hi = crownGeometry(), shell = crownGeometry(false), lo = farCrownGeometry();
  // 遠看的樹冠沒有底面：從坡下往上看會看進去，畫兩面就不會露空（近看的有底面，只畫外側）。
  const leaf = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true }), far = leaf.clone(), ink = new THREE.MeshBasicMaterial({ color: '#2a2c4a', side: THREE.BackSide });
  far.side = THREE.DoubleSide;
  lumps.forEach(l => { const key = chunkOf(l.tree < 0 ? l : planting().trees[l.tree]); (chunks.get(key) ?? chunks.set(key, []).get(key)).push(l); });
  const fades = new Map(), o = new THREE.Object3D(), c = new THREE.Color();
  for (const [key, list] of chunks) {
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (const l of list) { box.expandByPoint(v.set(l.x - l.rx * 1.1, l.y - l.ry, l.z - l.rx * 1.1)); box.expandByPoint(v.set(l.x + l.rx * 1.1, l.y + l.ry * 1.1, l.z + l.rx * 1.1)); }
    const center = box.getCenter(new THREE.Vector3()), radius = box.getSize(new THREE.Vector3()).length() / 2;
    const batch = (shape, material, items, grow, name) => {
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) if (material !== ink || k !== 'color') g.setAttribute(k, shape.attributes[k]);
      const alpha = new THREE.InstancedBufferAttribute(new Float32Array(items.length).fill(1), 1); alpha.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aFade', alpha);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
      const m = new THREE.InstancedMesh(g, material, items.length);
      items.forEach((l, i) => {
        o.position.set(l.x - center.x, l.y - center.y, l.z - center.z); o.rotation.set(0, l.yaw, 0); o.scale.set(l.rx + grow, l.ry + grow, l.rx + grow); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
        if (material !== ink) m.setColorAt(i, c.setHex(l.color));
        if (l.tree >= 0) (fades.get(l.tree) ?? fades.set(l.tree, []).get(l.tree)).push([alpha, i]);
      });
      // 範圍已算好，看不到的區塊整批不畫（three r149 的實例網格預設不裁切）。
      m.frustumCulled = true; m.name = name; m.userData.noOcc = true; return m;
    };
    const lod = new ChunkLOD(); lod.box = box; lod.reach = reach; lod.name = `樹冠區塊 ${key}`; lod.position.copy(center); lod.userData.noOcc = true;
    const close = new THREE.Group(); close.name = '樹冠（近）'; close.add(batch(hi, leaf, list, 0, '樹冠'));
    // 描邊只套每棵樹的主要葉叢，被大團蓋住的小團省掉。
    const drawn = list.filter(l => l.tree >= 0 && l.far);
    if (drawn.length) close.add(batch(shell, ink, drawn, 0.055, '樹冠描邊'));
    lod.addLevel(close, 0); lod.addLevel(batch(lo, far, list.filter(l => l.far), 0.22, '樹冠（遠）'), 1); close.visible = false;
    root.add(lod);
  }
  const trunk = new THREE.Mesh(trunkGeometry(), new THREE.MeshToonMaterial({ vertexColors: true })); trunk.name = '樹幹'; trunk.userData.noOcc = true; root.add(trunk);
  root.userData = { noOcc: true, leaf, far, ink, trunk: trunk.material, fades };
  return root;
}

/** 走得到的樹給 foliage-fade.js 用的清單：樹冠擋在鏡頭和主角中間時淡掉。 */
export function fadeList(root) {
  const { trees } = planting(), { fades } = root.userData;
  return trees.map((t, i) => {
    const spec = SPECIES[t.species], slots = fades.get(i) ?? [];
    return { x: t.x, z: t.z, r: spec.reach * t.s, y0: t.y + spec.clear * t.s, y1: t.y + spec.top * t.s, parts: [],
      setFade(a) { for (const [attr, k] of slots) { attr.array[k] = a; attr.needsUpdate = true; } } };
  });
}
