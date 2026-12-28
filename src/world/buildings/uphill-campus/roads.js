/**
 * 宿舍區的道路網（純資料，不碰引擎，可在 Node 測試）。
 *
 * layout.json 的道路是 OpenStreetMap 原始折線（和規格檔逐點相同，不改）；這裡把它整理成遊戲用的路線：
 * - 同一條路的好幾段接成一條，折點改成圓弧，路寬從頭到尾一致。
 * - 路口用圓弧接角（FILLETS），白邊線與路緣沿著圓弧連續。
 * - 坡段的高度寫在路線的 knots，沿路長內插並把坡頂、坡底磨圓。
 * 地面高度（hillside.js）、路面與標線（road-model.js）、植栽避讓（trees.js）都查同一份路線。
 *
 * 2026-12-28 照實拍修正：
 * - 516267912 緊貼環山一道外側，寬度與走向像人行道，改成 WALKS 的窄步道，不再畫成第二條車道。
 * - 442099616（西界外的建物旁）、1034740615（大草坪上的一截）在圖內不連任何路，不畫。
 * - 408359720（十舍北側的服務道路）往北出圖；和十舍之間依 OSM 階梯 408359719 補一條步道接上。
 */
import { R, RAMPS } from './layout.js';

/** 車道半寬（公尺）與路緣寬。 */
export const HALF = 3;
export const GUTTER = 0.3;

/**
 * 路線：pts 是控制點（多數是 OSM 折點），cap 是折點兩側最多各退多少公尺做圓弧。
 * knots 是 [控制點序號, 高度, 沿路偏移公尺]；只寫一個高度就是平路。
 */
const ROUTES = [
  // 環山一道與環山二道是同一條路：由東北角出圖處，經銅像、西側擋土牆，到西南路口轉成環山二道，一路往東爬到第三層。
  { id: 'ring', name: '環山道', kind: 'ring', cap: 10,
    pts: [[62, -112.7], [46.7, -99.2], [28.9, -82.7], [20.9, -78.6], [9, -76.8], [1.3, -75.7], [-13.7, -66.9], [-28.6, -58.9], [-36.4, -55.9],
      [-44.1, -52.9], [-52.4, -50.9], [-68, -46.4], [-90.3, -15.6], [-107, 7.8],
      // 西緣內移 1.5 公尺，整條路面留在地圖裡，不被圍籬切掉。
      [-114.2, 19], [-116.5, 28.7], [-116, 42.4], [-111.6, 49.6], [-108.6, 52], [-93.7, 59.4], [-75.8, 67.1],
      [-55.2, 67.8], [-44.3, 67], [-30.3, 65.1], [-17.6, 58], [-4.5, 46.8], [19.8, 30.4], [44.8, 27.7], [78.4, 27.6], [98.1, 30.3], [114.1, 32.4],
      [126.3, 37.8], [135.5, 48.8]],
    knots: [[0, 0], [20, 0, 6], [25, 12, -8.5], [27, 12, 7], [30, 15, -3]] },
  // 五六舍前：山居路口往西，穿過五六舍連通段，沿觀景步道緩降到髮夾彎。
  { id: 'west', name: '五六舍前', kind: 'campus', cap: 7,
    pts: [[-4.9, 10.3], [-7.2, -3], [-11.8, -8.1], [-39.6, -7.9], [-45.5, -8], [-60.5, -8.1], [-68.3, -5.2], [-73.7, -1.3], [-84.6, 9.4], [-92, 18.1]],
    knots: [[0, 12], [4, 12, 2.5], [5, 11.1, -1.3], [9, 8.4, -6.9]], smooth: 1 },
  // 髮夾彎往東繞過七八舍，接山居站與安九食堂。
  { id: 'loop', name: '七八舍外環', kind: 'campus', cap: 7,
    pts: [[-92, 18.1], [-83.8, 19.2], [-73.3, 24.6], [-65.5, 32.3], [-58.8, 42.6], [-53.8, 43.6], [-41.3, 47.3], [-30.9, 47.6], [-24.5, 41.5],
      [-13.5, 24.3], [-12.6, 15.7], [-4.9, 10.3], [6.3, 8.8], [14.9, 4.6], [48.8, 2.3]],
    knots: [[0, 8.4], [0, 8.4, 9.5], [3, 12, -5]] },
  // 環山道西南路口往北爬到髮夾彎。
  { id: 'south', name: '髮夾彎下段', kind: 'campus', cap: 7,
    pts: [[-75.8, 67.1], [-74.5, 56.2], [-76.5, 49.3], [-87.2, 42.8], [-96.3, 35], [-97.6, 26.6], [-92, 18.1]],
    knots: [[0, 0], [0, 0, 6], [6, 8.4, -8.5]] },
  // 坡道 z-p（layout.js 的 RAMPS）：路面與高度由坡道負責，這裡只給中線、邊線與避讓用；折線不磨圓，和坡道完全重合。
  { id: 'zp', name: '九舍坡道', kind: 'campus', cap: 0.01, smooth: 0, ramp: true, sides: [-1],
    pts: RAMPS[0].path, knots: [[0, RAMPS[0].from], [2, RAMPS[0].to]] },
  // 坡道頂往北繞過九舍 D 區，接十舍前的馬路。2026-12-28：往外移約 1.5 公尺，路面不再壓進 D 區牆腳。
  { id: 'upper', name: '九舍北側', kind: 'campus', cap: 7,
    pts: [[-0.6, -34.9], [0.9, -36.9], [2.2, -41], [3.2, -45.6], [8.6, -51.6], [15.5, -53.4], [48.3, -54.3], [56.1, -54.4]], knots: [[0, 15]] },
  // 九舍與十舍之間的馬路，往南轉彎後往東出圖。
  { id: 'zq', name: '十舍前', kind: 'campus', cap: 9,
    pts: [[75, -69.7], [62.2, -69.6], [55.9, -61.5], [56.2, -46.1], [56.6, -14.9], [57, -2.9], [73.1, -2.4], [82.7, -2.4], [91.1, -2.2], [97.9, -1.4],
      [103.7, 0], [107.8, 1.4], [112.3, 3.3], [115.4, 4.9], [119, 6.9], [122.8, 9.6], [127.5, 13.5], [150.1, 37.4]], knots: [[0, 15]] },
  { id: 'zqc', name: '十舍 C 區車道', kind: 'lane', half: 2.4, cap: 2, pts: [[73.1, -2.4], [73.1, -9.6]], knots: [[0, 15]] },
  // 十舍北側的服務道路，往北出圖。
  { id: 'ne', name: '國際大樓旁', kind: 'campus', cap: 6,
    pts: [[66.2, -90.6], [71.1, -84.6], [79.6, -84.2], [83.8, -86], [113.2, -87.6], [116.8, -91.2], [117, -101.8]], knots: [[0, 15]] },
  // 環山一道往河岸的兩條岔路，往北出圖。
  { id: 'north', name: '河岸岔路', kind: 'lane', half: 2.4, cap: 5, pts: [[9, -76.8], [8.6, -84], [0.3, -95.6], [-6, -104.5]], knots: [[0, 0]] },
  { id: 'north2', name: '河岸岔路', kind: 'lane', half: 2.4, cap: 5, pts: [[5.4, -88.5], [24.1, -100.5], [33, -106]], knots: [[0, 0]] },
  // 銅像圓環北側與西側。
  { id: 'statue-n', name: '銅像北側', kind: 'campus', cap: 8, pts: [[-60.2, -48.65], [-68, -46.4], [-94.8, -39.2], [-105.6, -34.6], [-124, -28.2], [-140, -22.6]], knots: [[0, 0]] },
  { id: 'statue-w', name: '銅像西側', kind: 'campus', cap: 6, pts: [[-90.3, -15.6], [-92.4, -21.8], [-96.8, -28.4], [-105.6, -34.6]], knots: [[0, 0]] },
];

/**
 * 髮夾彎（照片 9088、9089）：路面加寬成圓形轉彎。
 * 2026-12-28：外側欄杆的起訖角跟著路口圓弧收，不立在接角的路面上。
 */
export const HAIRPIN = { x: -92, z: 18.1, r: 6.5, h: 8.4, railR: 6.95, arc: [2.92, 4.62] };

/** 折點改圓弧：兩側各退 t 公尺作切點，弧上弦高誤差約 4 公分。 */
function roundCorners(pts, cap) {
  const out = [{ x: pts[0][0], z: pts[0][1], v: 0 }];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, az] = pts[i - 1], [px, pz] = pts[i], [bx, bz] = pts[i + 1];
    const la = Math.hypot(px - ax, pz - az), lb = Math.hypot(bx - px, bz - pz);
    const ux = (px - ax) / la, uz = (pz - az) / la, wx = (bx - px) / lb, wz = (bz - pz) / lb;
    const turn = Math.atan2(ux * wz - uz * wx, ux * wx + uz * wz);
    if (Math.abs(turn) < 0.03) { out.push({ x: px, z: pz, v: i }); continue; }
    const t = Math.min(cap, la * (i === 1 ? 0.92 : 0.5), lb * (i === pts.length - 2 ? 0.92 : 0.5));
    const radius = t / Math.tan(Math.abs(turn) / 2), side = Math.sign(turn);
    const cx = px - ux * t - uz * radius * side, cz = pz - uz * t + ux * radius * side;
    const n = Math.max(2, Math.ceil(Math.abs(turn) / (2 * Math.acos(Math.max(0, 1 - 0.045 / radius)))));
    const a0 = Math.atan2(pz - uz * t - cz, px - ux * t - cx);
    for (let k = 0; k <= n; k++) {
      const a = a0 + turn * k / n;
      const q = { x: cx + Math.cos(a) * radius, z: cz + Math.sin(a) * radius };
      const last = out.at(-1);
      if (Math.hypot(q.x - last.x, q.z - last.z) < 0.02) { if (k === Math.round(n / 2)) last.v = i; continue; }
      out.push(k === Math.round(n / 2) ? { ...q, v: i } : q);
    }
  }
  const end = pts.at(-1), last = out.at(-1);
  if (Math.hypot(end[0] - last.x, end[1] - last.z) < 0.02) { last.x = end[0]; last.z = end[1]; last.v = pts.length - 1; }
  else out.push({ x: end[0], z: end[1], v: pts.length - 1 });
  return out;
}

/** 坡頂與坡底各三公尺內磨圓：折線高度取前後三公尺的平均，路面不會折一下（路線可用 smooth 縮短）。 */
function profile(knots, SMOOTH = 3) {
  if (knots.length === 1) return () => knots[0][1];
  const raw = s => {
    if (s <= knots[0][0]) return knots[0][1];
    for (let i = 1; i < knots.length; i++) if (s <= knots[i][0]) {
      const [s0, h0] = knots[i - 1], [s1, h1] = knots[i];
      return s1 - s0 < 1e-9 ? h1 : h0 + (h1 - h0) * (s - s0) / (s1 - s0);
    }
    return knots.at(-1)[1];
  };
  return s => {
    if (knots.every(([k]) => Math.abs(k - s) >= SMOOTH)) return raw(s);
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += raw(s - SMOOTH + (i + 0.5) * SMOOTH / 6);
    return sum / 12;
  };
}

/** 一條路線整理成 { id, half, line: [{ x, z, s, h }], length }，坡段每不到三公尺補一點。 */
function buildRoute(route) {
  const raw = roundCorners(route.pts, route.cap), at = [];
  let s = 0;
  raw.forEach((p, i) => {
    if (i) s += Math.hypot(p.x - raw[i - 1].x, p.z - raw[i - 1].z);
    p.s = s; if (p.v !== undefined) at[p.v] = s;
  });
  const knots = route.knots.map(([v, h, off = 0]) => [at[v] + off, h]).sort((a, b) => a[0] - b[0]);
  const round = route.smooth ?? 3, height = profile(knots, round), line = [];
  raw.forEach((p, i) => {
    if (i) {
      const q = raw[i - 1], gap = p.s - q.s;
      // 平路只留折點；有坡度的地方補點，路面才貼著磨圓的坡。
      const sloped = [0, 0.25, 0.5, 0.75, 1].some(t => Math.abs(height(q.s + gap * t) - height(q.s)) > 1e-6);
      const n = sloped ? Math.ceil(gap / 2.8) : 1, cuts = Array.from({ length: n - 1 }, (_, k) => (k + 1) / n);
      // 坡度開始與結束的位置也補一點，平路和坡段在那裡分開。
      if (sloped) for (const [k] of knots) for (const e of [k - round, k + round]) { const t = (e - q.s) / gap; if (t > 0.02 && t < 0.98 && cuts.every(c => Math.abs(c - t) * gap > 0.3)) cuts.push(t); }
      for (const t of cuts.sort((a, b) => a - b)) line.push({ x: q.x + (p.x - q.x) * t, z: q.z + (p.z - q.z) * t, s: q.s + gap * t });
    }
    line.push({ x: p.x, z: p.z, s: p.s });
  });
  for (const p of line) p.h = height(p.s);
  return { ...route, half: route.half ?? HALF, line, length: s, at, height };
}

export const ROADS = ROUTES.map(buildRoute);
export const roadById = id => ROADS.find(r => r.id === id);

/**
 * 人行道與步道（寬、磚色或淺灰，不畫標線）：pts 直接是折線，kind 決定顏色。
 * river 取 OSM 516267912：環山一道外側的人行道，東端在好漢坡站對面接到路邊。
 */
export const WALKS = [
  { id: 'river', name: '環山一道人行道', width: 2, h: 0, color: '#c9bca6',
    pts: [[-124, -33.7], [-116, -36.7], [-100.4, -42.9], [-76, -50.6], [-60, -55.6], [-52.8, -57.6], [-50.4, -55.2]] },
  // OSM 階梯 408359719：十舍 B 區北側往國際大樓旁的服務道路，兩端都在第三層，鋪成平的石板步道。
  { id: 'zq-north', name: '十舍北側步道', width: 2, h: 15, color: '#b9b8b2',
    pts: [[74.4, -69.7], [76.8, -71.4], [77, -78], [75.4, -82.2]] },
].map(w => ({ ...w, line: roundCorners(w.pts, 3).map(({ x, z }) => ({ x, z, h: w.h })) }));

/* ---------- 查詢：路線分段放進 6 公尺的格子，只查附近幾段 ---------- */
const CELL = 6;
const segments = [];
const buckets = new Map();
ROADS.forEach((road, r) => road.line.forEach((b, i) => {
  if (!i) return;
  const a = road.line[i - 1], l = b.s - a.s, seg = { road, r, i, ax: a.x, az: a.z, dx: b.x - a.x, dz: b.z - a.z, l, s: a.s, h: a.h, dh: b.h - a.h };
  segments.push(seg);
  const reach = 9, x0 = Math.floor((Math.min(a.x, b.x) - reach) / CELL), x1 = Math.floor((Math.max(a.x, b.x) + reach) / CELL);
  const z0 = Math.floor((Math.min(a.z, b.z) - reach) / CELL), z1 = Math.floor((Math.max(a.z, b.z) + reach) / CELL);
  for (let u = x0; u <= x1; u++) for (let v = z0; v <= z1; v++) {
    const key = u * 4096 + v, list = buckets.get(key);
    if (list) list.push(seg); else buckets.set(key, [seg]);
  }
}));

/** 點到一段中線的投影。 */
function hit(seg, x, z) {
  const l2 = seg.dx * seg.dx + seg.dz * seg.dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - seg.ax) * seg.dx + (z - seg.az) * seg.dz) / l2)) : 0;
  const px = seg.ax + seg.dx * t, pz = seg.az + seg.dz * t;
  return { t, px, pz, d: Math.hypot(x - px, z - pz), side: Math.sign((x - seg.ax) * -seg.dz + (z - seg.az) * seg.dx) || 1 };
}

/**
 * 附近（9 公尺內）每條路最近的投影：[{ road, d 離中線, s 沿路長, h 路面高, side 右手邊為正, end 投影在路線端點 }]。
 * 沒有路時回傳空陣列。
 */
export function roadsNear(x, z) {
  const list = buckets.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL));
  if (!list) return [];
  const best = new Map();
  for (const seg of list) {
    const p = hit(seg, x, z), old = best.get(seg.r);
    if (old && old.d <= p.d) continue;
    const s = seg.s + seg.l * p.t;
    best.set(seg.r, { road: seg.road, d: p.d, s, h: seg.h + seg.dh * p.t, side: p.side, px: p.px, pz: p.pz,
      end: s <= 1e-9 || s >= seg.road.length - 1e-9 });
  }
  return [...best.values()];
}

/** 離最近車道邊緣的距離（路面內為負）；9 公尺外回傳 Infinity。 */
export function roadGap(x, z) {
  let gap = Math.max(Math.hypot(x - HAIRPIN.x, z - HAIRPIN.z) - HAIRPIN.r, ISLE.r - Math.hypot(x - ISLE.x, z - ISLE.z));
  if (gap > 9) gap = Infinity;
  for (const p of roadsNear(x, z)) gap = Math.min(gap, p.d - p.road.half);
  return gap;
}

/** 指定路線上某個里程的位置、方向（單位向量，行進方向）與高度。 */
export function pointOn(road, s) {
  const line = road.line, q = Math.max(0, Math.min(road.length, s));
  let i = 1;
  while (i < line.length - 1 && line[i].s < q) i++;
  const a = line[i - 1], b = line[i], l = b.s - a.s || 1, t = (q - a.s) / l;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, h: a.h + (b.h - a.h) * t, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l, s: q };
}

/** 投影到指定路線（不限距離），回傳里程、距離與左右側。 */
export function projectRoad(road, x, z) {
  let best = null;
  for (let i = 1; i < road.line.length; i++) {
    const a = road.line[i - 1], b = road.line[i];
    const p = hit({ ax: a.x, az: a.z, dx: b.x - a.x, dz: b.z - a.z }, x, z);
    if (!best || p.d < best.d) best = { d: p.d, s: a.s + (b.s - a.s) * p.t, h: a.h + (b.h - a.h) * p.t, side: p.side, px: p.px, pz: p.pz };
  }
  return best;
}

/* ---------- 路口圓弧 ---------- */
/**
 * 路口接角：a、b 兩條路（'hairpin' 代表髮夾彎的圓），from 是接角圓心的大概位置，r 是圓弧半徑。
 * 接角路面補到兩條中線相交的地方（支線端點），兩段路之間不留草地缺口。
 * 圓心離兩條路的邊都剛好 r，切點就是兩條路邊線該斷開、改走圓弧的地方。
 */
const CORNERS = [
  ['ring', 'south', [-82.5, 58.5], 4], ['ring', 'south', [-68.2, 60.4], 4],
  ['west', 'loop', [-79.5, 11.5], 3.5], ['loop', 'south', [-87, 29.2], 7], ['hairpin', 'west', [-90.5, 7.6], 3], ['hairpin', 'south', [-104.4, 20.6], 3],
  ['west', 'loop', [-11.5, 7.5], 2.5], ['west', 'loop', [0.8, 2.8], 2.5],
  ['upper', 'zq', [50, -61], 4], ['upper', 'zq', [50.2, -48.6], 2.2],
  ['zq', 'zqc', [68, -7.8], 2.5], ['zq', 'zqc', [78, -7.8], 2.5],
  ['ring', 'north', [2.2, -82.6], 4], ['ring', 'north', [15.6, -84], 4],
  ['north', 'north2', [11, -87], 1.6], ['north', 'north2', [6, -96], 2],
  ['ring', 'statue-n', [-80, -39.6], 1.4], ['ring', 'statue-w', [-88.2, -26], 1.4], ['ring', 'statue-w', [-99, -16], 4],
  ['statue-n', 'statue-w', [-96, -33.6], 1.2], ['statue-n', 'statue-w', [-103, -26], 4],
];
const HAIR = { id: 'hairpin', half: HAIRPIN.r, disc: true };
const footOn = (road, x, z) => {
  if (!road.disc) return projectRoad(road, x, z);
  const d = Math.hypot(x - HAIRPIN.x, z - HAIRPIN.z);
  return { d, px: HAIRPIN.x, pz: HAIRPIN.z, h: HAIRPIN.h, angle: Math.atan2(z - HAIRPIN.z, x - HAIRPIN.x) };
};

/** 解圓心：離 a 的邊 r、離 b 的邊 r。 */
function solveCorner([idA, idB, from, r]) {
  const a = idA === 'hairpin' ? HAIR : roadById(idA), b = roadById(idB);
  let [x, z] = from, pa, pb;
  for (let k = 0; k < 40; k++) {
    pa = footOn(a, x, z); pb = footOn(b, x, z);
    const fa = pa.d - a.half - r, fb = pb.d - b.half - r;
    if (Math.abs(fa) + Math.abs(fb) < 1e-7) break;
    const gx = (x - pa.px) / pa.d, gz = (z - pa.pz) / pa.d, hx = (x - pb.px) / pb.d, hz = (z - pb.pz) / pb.d, det = gx * hz - gz * hx;
    if (Math.abs(det) < 0.02) break;
    x += Math.max(-3, Math.min(3, (-fa * hz + fb * gz) / det)); z += Math.max(-3, Math.min(3, (fa * hx - fb * gx) / det));
  }
  const dir = p => [(p.px - x) / p.d, (p.pz - z) / p.d], [ax, az] = dir(pa), [bx, bz] = dir(pb);
  const a0 = Math.atan2(az, ax), sweep = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
  return { a: a.id, b: b.id, x, z, r, a0, sweep, pa, pb, h: (pa.h + pb.h) / 2, residual: Math.abs(pa.d - a.half - r) + Math.abs(pb.d - b.half - r) };
}
export const FILLETS = CORNERS.map(solveCorner);
/** 髮夾彎內側的草地：loop 和 south 之間的大圓弧，圓形路面到這裡為止，不往草地鼓出去。 */
const ISLE = FILLETS.find(f => f.a === 'loop' && f.b === 'south');
/** 是不是在髮夾彎的圓形路面上（margin 往外多算幾公尺）。 */
export const onHairpin = (x, z, margin = 0) => Math.hypot(x - HAIRPIN.x, z - HAIRPIN.z) <= HAIRPIN.r + margin && Math.hypot(x - ISLE.x, z - ISLE.z) >= ISLE.r - margin;

/** 圓弧上離圓心 radius 的點，由 a 路切點走到 b 路切點。 */
export function filletArc(f, radius = f.r) {
  const n = Math.max(3, Math.ceil(Math.abs(f.sweep) * Math.max(1.5, Math.sqrt(f.r) * 1.6)));
  return Array.from({ length: n + 1 }, (_, i) => { const a = f.a0 + f.sweep * i / n; return [f.x + Math.cos(a) * radius, f.z + Math.sin(a) * radius]; });
}

/** 接角補的路面：由兩個切點、圓弧和兩條路中線上的投影圍成，回傳多邊形。 */
export function filletPolygon(f) {
  const a = f.a === 'hairpin' ? null : roadById(f.a), b = roadById(f.b);
  // 兩條中線相交處：其中一條路的端點落在另一條路（或髮夾彎中心）上，取離接角最近的那個端點。
  const tips = [a, b].filter(Boolean).flatMap(r => [r.line[0], r.line.at(-1)])
    .sort((p, q) => Math.hypot(p.x - f.x, p.z - f.z) - Math.hypot(q.x - f.x, q.z - f.z));
  return [[f.pa.px, f.pa.pz], ...filletArc(f), [f.pb.px, f.pb.pz], [tips[0].x, tips[0].z]];
}

/** 接角路面某點的高度：兩條路離得越近的越重。 */
export function filletHeight(f, x, z) {
  const pa = footOn(f.a === 'hairpin' ? HAIR : roadById(f.a), x, z), pb = footOn(roadById(f.b), x, z);
  if (Math.abs(pa.h - pb.h) < 1e-9) return pa.h;
  const wa = 1 / Math.max(0.05, pa.d - 1), wb = 1 / Math.max(0.05, pb.d - 1);
  return (pa.h * wa + pb.h * wb) / (wa + wb);
}
/** 接角路面範圍內回傳該處高度，否則 null。 */
export function filletAt(x, z) {
  for (const f of FILLETS) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d >= f.r - 1e-9 && d <= f.reach && inside(x, z, f.poly)) return filletHeight(f, x, z);
  }
  return null;
}
function inside(x, z, poly) {
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) yes = !yes;
  }
  return yes;
}
for (const f of FILLETS) { f.poly = filletPolygon(f); f.reach = Math.max(...f.poly.map(([x, z]) => Math.hypot(x - f.x, z - f.z))); }

/**
 * 每條路左右兩側邊線要斷開的里程區間（路口範圍）：{ [路線 id]: { 1: [[s0, s1]], '-1': [...] } }。
 * 路線端點接在別條路上的，端點到切點之間都斷開；穿過路口的，斷在兩個切點之間。
 */
export const CUTS = (() => {
  const cuts = Object.fromEntries(ROADS.map(r => [r.id, { 1: [], '-1': [] }]));
  const marks = [];
  for (const f of FILLETS) for (const [id, p, other] of [[f.a, f.pa, f.b], [f.b, f.pb, f.a]]) {
    if (id === 'hairpin') continue;
    const road = roadById(id), q = projectRoad(road, f.x, f.z);
    marks.push({ road, s: p.s, side: q.side, other });
  }
  for (const m of marks) {
    // 對方是接在這條路上的支線：另一個切點在支線另一側，兩點之間是路口；支線自己則斷到端點。
    const start = joinsAt(m.road, 0, m.other), end = joinsAt(m.road, m.road.length, m.other);
    if (start && m.s < Math.max(12, m.road.length / 2)) cuts[m.road.id][m.side].push([0, m.s]);
    else if (end && m.s > Math.min(m.road.length - 12, m.road.length / 2)) cuts[m.road.id][m.side].push([m.s, m.road.length]);
    else {
      const pair = marks.find(o => o !== m && o.road === m.road && o.side === m.side && o.other === m.other && Math.abs(o.s - m.s) < 40);
      const other = m.other === 'hairpin' ? null : roadById(m.other);
      if (pair) { if (pair.s > m.s) cuts[m.road.id][m.side].push([m.s, pair.s]); }
      else if (other) {
        const tip = [other.line[0], other.line.at(-1)].map(p => projectRoad(m.road, p.x, p.z)).sort((a, b) => a.d - b.d)[0];
        cuts[m.road.id][m.side].push([Math.min(m.s, tip.s), Math.max(m.s, tip.s)]);
      }
    }
  }
  return cuts;
})();
/** 路線某個端點是否接在另一條路（或髮夾彎）上。 */
export function joinsAt(road, s, otherId) {
  const p = pointOn(road, s);
  if (otherId === 'hairpin' || Math.hypot(p.x - HAIRPIN.x, p.z - HAIRPIN.z) < 1) return Math.hypot(p.x - HAIRPIN.x, p.z - HAIRPIN.z) < 1;
  const other = roadById(otherId);
  return projectRoad(other, p.x, p.z).d < other.half;
}

/** 圖內的路段（起訖里程），標線與路燈只放在這裡。 */
export function insideSpan(road, margin = 0) {
  const inMap = p => p.x >= R.x0 + margin && p.x <= R.x1 - margin && p.z >= R.z0 + margin && p.z <= R.z1 - margin;
  let s0 = null, s1 = 0;
  for (let s = 0; s <= road.length; s += 0.5) if (inMap(pointOn(road, s))) { s0 ??= s; s1 = s; }
  return s0 === null ? null : [s0, s1];
}
