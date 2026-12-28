/**
 * 三塊手工塑形的坡地（純資料，不碰引擎，可在 Node 測試）：
 * - 北坡：環山一道和九舍北側道路之間。原本是一道 15 公尺高的直牆，依實拍（宿舍空拍）改成坡腳約 2 公尺擋土牆加樹林陡坡。
 * - 大草坪：環山二道以南。對著櫻花坡的一座亮綠草丘，西邊 12 公尺、東邊 15 公尺，中間隆起約 3 公尺。
 * - 環山二道靠山側的擋土牆頂：路從第一層爬到第二層那一段，北側是 2 公尺高、頂面順著路坡走的擋土牆。
 * 三塊都接在既有平台與 hillside.js 的山坡上，交界高度相同。
 */
import { R } from './layout.js';
import { roadById, pointOn, HALF } from './roads.js';
import { MeshField } from './field.js';

const ring = roadById('ring');
/** 環山道上的里程：西南路口、接到第二層（x = -4.5）、出圖。 */
const level2 = (() => { let s = ring.at[24]; while (pointOn(ring, s).x < -4.5) s += 0.02; return s; })();
export const RING_S = { junction: ring.at[20], level2, end: ring.length };
const off = (s, o) => { const p = pointOn(ring, s); return [p.x - p.uz * o, p.z + p.ux * o, p.h]; };
const smooth = t => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/* ---------- 北坡 ---------- */
/** 坡腳（擋土牆頂高度）與坡頂的對應點：[x, z, 高度]。坡腳沿環山一道南緣外 4.2 公尺。 */
const NORTH_RIBS = (() => {
  const foot = (s, h) => { const [x, z] = off(s, -4.2); return [x, z, h]; };
  return [
    [[-28, -38.1, 3.2], [-28, -33, 12]],
    [[-27, -43, 3.1], [-20.5, -32.9, 12]],
    [[-25.4, -50.4, 2.8], [-14.6, -32.9, 12]],
    [foot(104, 2.4), [-12.75, -33.05, 13]],
    [foot(98, 2.2), [-12.4, -36.5, 15]],
    [foot(90, 2.1), [-11.6, -50.4, 15]],
    [foot(80, 2.1), [-5, -54.6, 15]],
    [foot(70, 2.1), [3.4, -58.4, 15]],
    [foot(60, 2.1), [13.5, -59.4, 15]],
    [foot(50, 2.1), [25, -59.9, 15]],
    [foot(42, 2.1), [36, -60.2, 15]],
    [foot(34, 2.1), [47.4, -61, 15]],
    [foot(26, 2.1), [52.4, -70.5, 15]],
    [foot(20, 2.1), [58, -82, 15]],
    [foot(14, 2.1), [61, -98, 15]],
  ];
})();
export const NORTH_FOOT = NORTH_RIBS.map(r => r[0]);
export const NORTH_TOP = NORTH_RIBS.map(r => r[1]);
export const NORTH_ZONE = [...NORTH_FOOT, ...NORTH_TOP.slice().reverse()].map(([x, z]) => [x, z]);

export const northField = new MeshField();
{
  // 坡面剖面：牆頂先緩（種樹的平台），中段陡，坡頂收平；每條肋線之間再補兩條。
  const T = [0, 0.1, 0.3, 0.5, 0.7, 0.804, 1], P = [0, 0.03, 0.28, 0.56, 0.82, 0.92, 1], WEST = [0, 0.042, 0.148, 0.366, 0.727, 0.915, 1], rows = [];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let i = 0; i < NORTH_RIBS.length; i++) {
    const n = i === NORTH_RIBS.length - 1 ? 1 : 3;
    for (let k = 0; k < n; k++) {
      const next = NORTH_RIBS[Math.min(i + 1, NORTH_RIBS.length - 1)], [f, t] = [0, 1].map(e => mix(NORTH_RIBS[i][e], next[e], k / n));
      // 西端第一條肋線接五六舍山坡（hillside.js 的網格），剖面先照那邊的形狀，再慢慢變成自己的，接縫兩邊同高。
      const blend = i ? 1 : k / n;
      rows.push(T.map((u, j) => [f[0] + (t[0] - f[0]) * u, f[2] + (t[2] - f[2]) * (WEST[j] + (P[j] - WEST[j]) * blend), f[1] + (t[1] - f[1]) * u]));
    }
  }
  northField.strip(rows);
}

/* ---------- 大草坪 ---------- */
/** 草丘中心、半徑與隆起高度。 */
export const LAWN = { x: 62, z: 71, rx: 52, rz: 33, rise: 3.1 };
/** 不考慮路邊的草坪高度：西邊 12 公尺往東升到 15 公尺，加上中間的草丘。 */
export function lawnLevel(x, z) {
  const base = 12 + 3 * smooth((x - 34) / 74), r2 = ((x - LAWN.x) / LAWN.rx) ** 2 + ((z - LAWN.z) / LAWN.rz) ** 2;
  return base + (r2 < 1 ? LAWN.rise * (1 - r2) ** 2 : 0);
}
export const lawnField = new MeshField();
/** 路緣外到草坪之間的平肩，再往外 12 公尺內平順接上草丘。 */
const LAWN_EDGE = HALF - 0.15; // 伸進路面底下一點，彎道的折線和草坪之間不留縫
{
  const T = [0, 0.03, 0.09, 0.17, 0.27, 0.39, 0.52, 0.66, 0.82, 1], ribs = [];
  // 每 5 公尺一條肋線，從路緣往南到地圖邊；地圖外多鋪一點，圍籬腳下不露縫。
  for (let s = RING_S.level2; ; s = Math.min(s + 5, RING_S.end)) {
    const e = off(s, LAWN_EDGE), x = Math.min(R.x1 + 3, Math.max(R.x0, e[0]));
    ribs.push({ e, end: [s === RING_S.level2 ? -4.5 : x, R.z1 + 1.5] });
    if (e[0] > R.x1 + 3 || s >= RING_S.end) break;
  }
  const rows = ribs.map(({ e, end }) => T.map(t => {
    const x = e[0] + (end[0] - e[0]) * t, z = e[1] + (end[1] - e[1]) * t, d = Math.hypot(x - e[0], z - e[1]);
    return [x, e[2] + (lawnLevel(x, z) - e[2]) * smooth((d - 0.8) / 12), z];
  }));
  lawnField.strip(rows);
  // 西端：路中線和 x = -4.5 那條接縫之間的小三角。
  const c = off(RING_S.level2, 0);
  lawnField.tri([c[0], c[2], c[1]], rows[0][0], rows[0].at(-1));
}
/** 環山二道東段（含北側路肩）加大草坪的範圍。 */
export const SHOULDER = 3.55;
export const LAWN_ZONE = (() => {
  const north = [];
  for (let s = RING_S.end; s > RING_S.level2; s -= 2) north.push(off(s, -SHOULDER).slice(0, 2));
  north.push(off(RING_S.level2, -SHOULDER).slice(0, 2));
  return [...north, [-4.5, 46.8], [-4.5, R.z1 + 1.5], [R.x1 + 3, R.z1 + 1.5], off(RING_S.end, 0).slice(0, 2)];
})();

/** 環山二道東段北側路肩邊線：第三層（15 公尺）和路面的高差由 terrain.js 沿這條線長牆。 */
export const EAST_SEAM = (() => {
  const line = [];
  for (let s = RING_S.level2 + 58; s < RING_S.end; s += 4) line.push(off(s, -SHOULDER).slice(0, 2));
  return line;
})();

/* ---------- 環山二道西段靠山側的擋土牆 ---------- */
/** 牆面離路中線、牆頂平台往山坡伸多遠、牆頂往後每公尺降多少（和自然坡面相交為止）。 */
export const BANK = { face: 3.4, reach: 5, drop: 0.18, from: RING_S.junction + 7.5, to: RING_S.level2 - 1 };
/** 牆高：起點 5 公尺內升起，路快接到第二層時隨高差收掉。 */
export function bankHeight(s) {
  if (s <= BANK.from || s >= BANK.to) return 0;
  const room = 12 - pointOn(ring, s).h;
  return 2 * smooth((s - BANK.from) / 5) * Math.min(1, room / 5);
}
