/**
 * 遠看版底下的地形（在遊戲頁面裡執行）。
 *
 * 三張地圖各有自己的地形，中間沒有人蓋過。這裡替每個「看的人」算一張完整的高度圖：
 * 在別張地圖範圍裡用那張地圖真正的高度，中間順順地接起來，最外圈接回原本的遠山。
 * 高度圖再切成大小不一的三角形（平的地方大、彎的地方小、離看的人近的地方細），相鄰的一定共用邊，不會有縫。
 */
import * as THREE from 'three';
import { heightAt as teachH, onLine as teachLine } from '/src/world/buildings/uphill-teaching/terrain.js';
import { BOUND, PADS, PATHS, ROADS } from '/src/world/buildings/uphill-teaching/layout.js';
import { polyDistance } from '/src/world/buildings/uphill-teaching/terrain.js';
import { heightAt as dormH } from '/src/world/buildings/uphill-campus/terrain.js';
import { slopeAt } from '/src/world/environment/mountains.js';
import { DORM_BLOCKS, FRAME, PLACE, southBank, toSource } from '/src/world/far/placement.js';
import { JINGMEI, RIV, onLine } from '/src/world/layout.js';
import { bed as roadside, tight } from './seam.js';

const clamp01 = t => Math.min(1, Math.max(0, t));
export const ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const noise = (x, z) => Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) * Math.sin(z * 0.27 + Math.sin(x * 0.13) * 2);
const boxDist = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

/* ---------- 教學區外圍原本的山（scenery.js 的 hillPoint 反過來算：給位置，要高度） ---------- */
const RING = [0, 14, 48, 105, 180, 280], RISE = [0, 8, 38, 66, 84, 50], FALL = [0, 0.1, 0.45, 0.8, 1, 1];
const LAWN = -1.66;   // 山下的草地在教學區座標的高度
function teachRing(x, z) {
  const hx = (BOUND.x1 - BOUND.x0) / 2 - 3, hz = (BOUND.z1 - BOUND.z0) / 2 - 3, cx = (BOUND.x0 + BOUND.x1) / 2, cz = (BOUND.z0 + BOUND.z1) / 2;
  const mx = -x - cx, mz = -z - cz, r = Math.hypot(mx, mz) || 1, sx = mx / r, sz = mz / r, e = 1 / Math.max(Math.abs(sx) / hx, Math.abs(sz) / hz), d = Math.max(0, r - e), a = Math.atan2(sx, sz);
  const edge = teachH(-(cx + sx * Math.min(r, e)), -(cz + sz * Math.min(r, e)));
  let i = 1; while (i < RING.length - 1 && RING[i] < d) i++; const t = clamp01((d - RING[i - 1]) / (RING[i] - RING[i - 1])), at = v => mix(v[i - 1], v[i], t);
  const k = clamp01(Math.max(0, sz) * 1.15 + Math.max(0, sx) * 0.95 - 0.18), n = 0.75 + 0.25 * Math.sin(a * 9) + 0.2 * Math.sin(a * 17 + 1), f = at(FALL);
  return { d, y: mix(edge, LAWN, f) + k * n * at(RISE) * ease(172, 96, z) };   // 靠近山下校園的那一側不能有山
}
/** 宿舍樓周圍的平地（宿舍區座標）：越靠近建築越是 1。回傳 [權重, 高度]，高度還沒加上兩張地圖的落差 */
function dormPad(x, z) {
  let w = 0, y = 0;
  for (const b of DORM_BLOCKS) { const d = boxDist({ x0: b.box[0], x1: b.box[1], z0: b.box[2], z1: b.box[3] }, x, z), k = 1 - ease(2, 26, d); if (k > w) { w = k; y = Math.max(12, Math.min(15, dormH(Math.min(b.box[1], Math.max(b.box[0], x)), Math.min(b.box[3], Math.max(b.box[2], z))))) + b.lift; } }
  return [w, y];
}

/* ---------- 三個看的人各一張高度圖 ---------- */
const TB = FRAME.teaching, DB = FRAME.dorm;
/** 山下往南看：教學區、宿舍區，外圍接回二格山系 */
export function downhillGround(x, z) {
  const [tx, , tz] = toSource('downhill', 'teaching', [x, 0, z]), [mx, , mz] = toSource('downhill', 'dorm', [x, 0, z]);
  const far = Math.max(0, slopeAt(x, z)), dT = boxDist({ x0: TB.x0 + 4, x1: TB.x1 - 4, z0: TB.z0 + 4, z1: TB.z1 - 4 }, tx, tz);
  let h = mix(teachH(tx, tz) + PLACE.downhill.teaching.at[1], far, ease(0, 78, dT));
  // 溪邊：岸上是平地，離岸越遠坡才可以越高。教學區的溪谷比山下校園低，沉在草地底下的部分不會露出來
  const off = southBank(x) - z; h = off < 0 ? -1.2 : Math.min(h, 0.2 + off * (Math.abs(x - 88) < 7 ? 0.72 : 1.15));
  const [w, y] = dormPad(mx, mz); h = mix(h, y + PLACE.downhill.dorm.at[1], w * ease(0, 30, dT + 30));
  // 最外圈：剛好落在原本的遠山底下
  return h;
}
/** 教學區往外看：北邊是山下校園的平地，南邊是宿舍區與後山 */
export function teachingGround(x, z) {
  const { d } = teachRing(x, z); let h = teachRing(x, Math.min(z, 149)).y;
  const [mx, , mz] = toSource('teaching', 'dorm', [x, 0, z]), [w, py] = dormPad(mx, mz); h = mix(h, py + PLACE.teaching.dorm.at[1], w * ease(0, 22, d));
  // 北邊：出了地圖就是一道河堤（上面是沿溪道路），上去是校園的平地。橋以東比較早退到平地，讓出山下那段指南溪
  h = mix(h, LAWN, x < TB.x0 ? ease(116, 133, z) : ease(148.5, 153, z));
  const gx = x - PLACE.teaching.downhill.at[0], gz = z - PLACE.teaching.downhill.at[2];
  // 東北邊：後山慢慢接上從山下看得到的那排山（environment/mountains.js），兩邊疊在一起才不會看到斷面
  { const w = ease(-170, -260, x) * ease(-330, -250, z); if (w > 0) h = Math.max(h, mix(h, slopeAt(gx, gz) + PLACE.teaching.downhill.at[1] - 0.5, w)); }
  const [r, bed] = riverCut(x, z); if (r < 1) h = mix(Math.min(h, bed), h, r);
  if (x < TB.x0 + 4 || z > 285) h -= ditch(gx, gz);
  if (d <= 0) h = teachH(x, z) - 1.2 - ease(0, 12, Math.min(x - TB.x0, TB.x1 - x, z - TB.z0, TB.z1 - z)) * 6;   // 自己地圖裡面：藏在真正的地面底下
  else h = roadside('teaching', x, z, h);   // 邊界外接著走的路
  return h;
}
/** 教學區外的景美溪：北邊接到山下的河道，西南邊往外流 */
const NORTH_BEND = [[57, 148], [55, 170], [45, 196], [30, 228], [18, 262], [14.5, 292]], SOUTH_OUT = [[221, -31], [250, -44], [300, -60], [380, -74], [470, -80]];
const RIVER_Y = -9.55;
export const OUTER_RIVERS = [NORTH_BEND, SOUTH_OUT];
/** 河面高度：北邊從山下的水位，在靠近教學區的一小段降到河谷 */
export const outerRiverY = (i, x, z) => (i ? RIVER_Y : mix(RIVER_Y, -2.05, ease(0, 62, onLine(NORTH_BEND, x, z)[1])));
function riverCut(x, z) {   // 回傳 [0 是河床、1 是岸上, 河床高度]
  let r = 1, y = 0; for (const [i, l] of OUTER_RIVERS.entries()) { const [dist] = onLine(l, x, z), wy = outerRiverY(i, x, z), k = ease(11, 13.5 + (LAWN - wy) * 1.5, dist); if ((i || z < 294) && k < r) { r = k; y = wy - 1.4; } } return [r, y];
}
/** 靠近看得到的河：地形要切細一點，水面才不會被蓋住 */
export function wet(tx, tz) {
  const gx = tx - PLACE.teaching.downhill.at[0], gz = tz - PLACE.teaching.downhill.at[2];
  return OUTER_RIVERS.some(l => onLine(l, tx, tz)[0] < 24) || (tx < -120 && onLine(RIV, gx, gz)[0] < 9) || (gz > -62 && onLine(JINGMEI, gx, gz)[0] < 20);
}
/** 山下兩條溪在草地上挖出來的溝 */
const ditch = (gx, gz) => 1.7 * (1 - ease(4.5, 6.4, onLine(RIV, gx, gz)[0])) + (gz > -60 ? 1.7 * (1 - ease(12.4, 15.5, onLine(JINGMEI, gx, gz)[0])) : 0);
/** 宿舍區往北、往東看：教學區、山下校園，再往外接到台北盆地 */
export const CITY = -40.5;
export function dormGround(x, z) {
  const [tx, , tz] = toSource('dorm', 'teaching', [x, 0, z]), [gx, , gz] = toSource('dorm', 'downhill', [x, 0, z]);
  const own = dormH(Math.max(DB.x0 + 1, Math.min(DB.x1 - 1, x)), Math.max(DB.z0 + 1, Math.min(DB.z1 - 1, z))), dM = boxDist(DB, x, z);
  const dT = boxDist({ x0: TB.x0 + 4, x1: TB.x1 - 4, z0: TB.z0 + 4, z1: TB.z1 - 4 }, tx, tz), lawn = PLACE.dorm.downhill.at[1] - 0.06;
  const outside = mix(lawn, CITY, ease(60, 210, boxDist({ x0: -270, x1: 300, z0: -230, z1: 160 }, gx, gz)));   // 山下校園四周是平地，再往外掉到市區
  let h = mix(teachH(tx, tz) + PLACE.dorm.teaching.at[1], outside, ease(0, 60, dT));
  if (dT > 0 && x > DB.x1) h = Math.max(h, mix(own - 0.6, h, ease(20, 130, dM)));
  { const [r, bed] = riverCut(tx, tz); if (r < 1) h = mix(Math.min(h, bed + PLACE.dorm.teaching.at[1]), h, r); if (gz > -60) h -= ditch(gx, gz); }
  h = mix(own - 0.3, h, ease(0, 26, dM));
  if (dM > 0) h = roadside('dorm', x, z, h);   // 圍欄外的接合路段
  if (dM <= 0) h = own - 1 - 5 * ease(0, 12, Math.min(x - DB.x0, DB.x1 - x, z - DB.z0, DB.z1 - z));
  return h;
}

/* ---------- 顏色 ---------- */
const C = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new THREE.Color(v)]));
const G = C({ lawn: '#728944', a: '#6b9a54', b: '#5f8f4d', c: '#7aa659', deep: '#4d7a49', ring: '#6d9f63', haze: '#8fb5a0', rock: '#8f9a78', field: '#7f9a4c', city: '#a9b7a6', dorm: '#6fae5c' }), tmp = new THREE.Color();
function woods(x, z, slope) { const n = noise(x * 0.5, z * 0.5); tmp.copy(n > 0.25 ? G.c : n < -0.3 ? G.b : G.a); return tmp.lerp(G.deep, ease(0.35, 1, slope) * 0.8); }
export const PAINT = {
  downhill(x, y, z, s) { const c = woods(x, z, s); if (y < 3) c.lerp(G.lawn, 1 - ease(0.2, 3, y)); return c.lerp(G.haze, ease(-420, -640, z) * 0.35); },
  teaching(x, y, z, s) { const c = woods(x, z, s), out = boxDist(TB, x, z); if (z > 150) return c.copy(G.lawn).lerp(G.field, 0.5 + 0.5 * noise(x * 0.08, z * 0.08)); return c.lerp(G.ring, ease(20, 90, out)).lerp(G.haze, ease(120, 300, out)); },
  dorm(x, y, z, s) { const c = woods(x, z, s), d = boxDist(DB, x, z), [gx, , gz] = toSource('dorm', 'downhill', [x, 0, z]); c.lerp(G.dorm, 1 - ease(2, 34, d)); if (gz > -214) c.lerp(G.lawn, 0.9 * ease(-214, -200, gz)); return c.lerp(G.city, ease(-23, -38, y) * (gz > -180 || gx > 330 ? 1 : 0.4)); },
};

/* ---------- 高度圖 → 大小不一的三角形（RTIN）：平的地方大、彎的地方小，共用邊不會有縫 ---------- */
/**
 * @param f 高度 (x, z) => y  @param tol 容許誤差 (x, z) => 公尺  @param keep 整個三角形要不要 (三點) => 布林
 */
export function terrainMesh({ x0, z0, size, n = 256, f, tol, keep, color }) {
  const N = n + 1, H = new Float32Array(N * N), E = new Float32Array(N * N), cell = size / n;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = f(x0 + i * cell, z0 + j * cell);
  const err = (ax, ay, bx, by) => { const mx = (ax + bx) >> 1, my = (ay + by) >> 1, k = my * N + mx; return Math.abs((H[ay * N + ax] + H[by * N + bx]) / 2 - H[k]) / tol(x0 + mx * cell, z0 + my * cell); };
  // 由小到大：每個中點的誤差要包住它底下所有小三角形的誤差，切到哪一層才會全部一致
  for (let step = 2; step <= n; step *= 2) {
    const h = step / 2, q = h / 2;
    for (let y = 0; y < N - 1; y += step) for (let x = 0; x < N; x += step) for (const [ax, ay, bx, by] of [[x, y, x, y + step]]) edge(ax, ay, bx, by, h, q);
    for (let y = 0; y < N; y += step) for (let x = 0; x < N - 1; x += step) edge(x, y, x + step, y, h, q);
    for (let y = 0; y < N - 1; y += step) for (let x = 0; x < N - 1; x += step) { const flip = ((x / step + y / step) & 1) === 1; diag(x, y, step, flip, h); }
  }
  function edge(ax, ay, bx, by, h, q) {   // 直邊的中點，底下是兩側小正方形的中心
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1, k = my * N + mx; let e = err(ax, ay, bx, by);
    if (h >= 2) for (const [dx, dy] of ax === bx ? [[-q, -q], [-q, q], [q, -q], [q, q]] : [[-q, -q], [q, -q], [-q, q], [q, q]]) { const cx = mx + dx, cy = my + dy; if (cx >= 0 && cy >= 0 && cx < N && cy < N) e = Math.max(e, E[cy * N + cx]); }
    E[k] = Math.max(E[k], e);
  }
  function diag(x, y, step, flip, h) {   // 正方形中心，底下是四條邊的中點
    const mx = x + h, my = y + h, k = my * N + mx; let e = flip ? err(x + step, y, x, y + step) : err(x, y, x + step, y + step);
    for (const [cx, cy] of [[mx, y], [mx, y + step], [x, my], [x + step, my]]) e = Math.max(e, E[cy * N + cx]);
    E[k] = Math.max(E[k], e);
  }
  const P = [], V = new Map(), idx = [];
  const vert = (i, j) => { const k = j * N + i; if (!V.has(k)) { V.set(k, P.length); P.push([x0 + i * cell, H[k], z0 + j * cell]); } return V.get(k); };
  const go = (ax, ay, bx, by, cx, cy) => {   // a→b 是斜邊，c 是直角
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * N + mx] > 1) { go(cx, cy, ax, ay, mx, my); go(bx, by, cx, cy, mx, my); return; }
    const t = [vert(ax, ay), vert(bx, by), vert(cx, cy)]; if (!keep || keep(P[t[0]], P[t[1]], P[t[2]])) idx.push(...t);
  };
  go(0, 0, n, n, n, 0); go(n, n, 0, 0, 0, n);
  // 整理：只留有用到的點；法線直接從高度圖取，光影才平順；面一律朝上
  const map = new Map(), pos = [], nor = [], col = [], out = [];
  const g = (x, z) => { const e = cell * 1.5, gx = (f(x + e, z) - f(x - e, z)) / (2 * e), gz = (f(x, z + e) - f(x, z - e)) / (2 * e), l = Math.hypot(gx, 1, gz); return [-gx / l, 1 / l, -gz / l, Math.hypot(gx, gz)]; };
  for (let i = 0; i < idx.length; i += 3) {
    const t = [idx[i], idx[i + 1], idx[i + 2]], [a, b, c] = t.map(k => P[k]); const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); if (up < 0) t.reverse();
    for (const k of t) { if (!map.has(k)) { map.set(k, pos.length / 3); const p = P[k], q = g(p[0], p[2]), c3 = color(p[0], p[1], p[2], q[3]); pos.push(...p); nor.push(q[0], q[1], q[2]); col.push(c3.r, c3.g, c3.b); } out.push(map.get(k)); }
  }
  return { pos, nor, col, idx: out };
}

export { tight };
/** 教學區的路、平臺、步道底下要壓低一點：遠看的地形比較粗，不壓低會從鋪面裡冒出來 */
export function sink(tx, tz) {
  const x = -tx, z = -tz; let d = 1e9;
  for (const l of ROADS) d = Math.min(d, teachLine(l, x, z)[0] - l.hw); for (const l of PATHS) d = Math.min(d, teachLine(l, x, z)[0] - l.hw); for (const p of PADS) d = Math.min(d, polyDistance(p.poly, x, z));
  return 0.45 * (1 - ease(0.2, 2.2, d));
}
