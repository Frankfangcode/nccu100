/**
 * 地圖邊界外的接合路段：同一條路在兩張地圖上各畫了一截，差的那一段在這裡補。
 *
 * 宿舍區看出去的教學區整片往北推了 17 公尺（placement.js），圍欄外的環山一道因此錯開將近 13 公尺、高低差 4 公尺。
 * 做法：圍欄外重複的那一截教學區道路拿掉，從宿舍區路面的切口用一個緩彎接回教學區的路；兩條岔路也各有去處。
 * 教學區往外看時，環山一道、環山二道在地圖邊整齊切斷，順著原來的方向再走一段，盡頭收在樹叢裡。
 * 路底下的地形跟著挖填（bed），路邊有草坡，緊貼山坡的那一側是擋土牆。只有幾何和數字，Node 也能測。
 */
import { roadById } from '../../src/world/buildings/uphill-campus/roads.js';
import { heightAt as dormH } from '../../src/world/buildings/uphill-campus/terrain.js';
import { ROADS as TEACH } from '../../src/world/buildings/uphill-teaching/layout.js';
import { along } from '../../src/world/buildings/uphill-teaching/terrain.js';
import { FRAME, toViewer } from '../../src/world/far/placement.js';

const clamp01 = t => Math.min(1, Math.max(0, t)), ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const teach = (id, viewer) => along(TEACH.find(r => r.id === id), 1.5).map(p => { const v = viewer === 'teaching' ? [p.x, p.y, p.z] : toViewer(viewer, 'teaching', [p.x, p.y, p.z]), k = viewer === 'dorm' ? -1 : 1; return { s: p.s, x: v[0], y: v[1], z: v[2], tx: p.tx * k, tz: p.tz * k }; });
/** 宿舍區的路從圖內往外走，最後在圖內的那一點、方向 */
function exit(id, back) {
  const l = roadById(id).line, i = l.findIndex((p, k) => k && (l[k - 1].z < FRAME.dorm.z0) !== (p.z < FRAME.dorm.z0)), [a, b] = l[i].z < l[i - 1].z ? [l[i - 1], l[i]] : [l[i], l[i - 1]], n = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / n, tz = (b.z - a.z) / n, t = (FRAME.dorm.z0 - a.z) / tz - back;
  return { x: a.x + tx * t, z: a.z + tz * t, y: a.h, tx, tz };
}
/** 兩點加兩個方向的平順曲線（三次），高度用同一套 */
function bend(A, B, pull = 1, dyA = 0, dyB = 0) {
  const L = Math.hypot(B.x - A.x, B.z - A.z) * pull, n = 64, out = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t; out.push([a * A.x + b * L * A.tx + c * B.x + d * L * B.tx, a * A.y + b * L * dyA + c * B.y + d * L * dyB, a * A.z + b * L * A.tz + c * B.z + d * L * B.tz]); }
  return out;
}
/** 控制點之間走平滑曲線（向心 Catmull-Rom 的簡化版：點距差不多就夠順） */
function through(P) {
  const out = []; for (let i = 0; i + 1 < P.length; i++) { const p0 = P[i - 1] || P[i].map((v, k) => 2 * v - P[i + 1][k]), p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2.map((v, k) => 2 * v - p1[k]); for (let j = i ? 1 : 0; j <= 12; j++) { const t = j / 12; out.push([0, 1, 2].map(k => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3))); } } return out;
}
/** 折線每隔 step 公尺取一點，附方向與里程 */
function even(raw, step = 1.25) {
  const S = [0]; for (let i = 1; i < raw.length; i++) S.push(S[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][2] - raw[i - 1][2]));
  const L = S.at(-1), n = Math.max(2, Math.round(L / step)), out = []; let j = 1;
  for (let i = 0; i <= n; i++) { const s = L * i / n; while (j < S.length - 1 && S[j] < s) j++; const t = (s - S[j - 1]) / (S[j] - S[j - 1] || 1); out.push({ s, ...Object.fromEntries(['x', 'y', 'z'].map((k, q) => [k, mix(raw[j - 1][q], raw[j][q], t)])) }); }
  out.forEach((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; });
  return Object.assign(out, { length_: L });
}
/** 起訖兩端的方向照接上去的那條路，路口才沒有折角 */
const pin = (l, A, B) => { if (A) Object.assign(l[0], { tx: A.tx, tz: A.tz }); if (B) Object.assign(l.at(-1), { tx: B.tx, tz: B.tz }); return l; };

/* ---------- 路線 ---------- */
/** 教學區的環山一道在宿舍區眼裡走到這個里程就換成接合路段 */
export const SWITCH = 226;
export const BACK = 7;
const LIFT = 0.03, MAIN = 0.09, SIDE = 0.06;   // 宿舍區路面、教學區環山一道、其他路離地多高
function build() {
  const road = teach('環山一道', 'dorm'), B = road.findIndex(p => p.s >= SWITCH), b = road[B], end = { x: b.x, y: b.y + MAIN, z: b.z, tx: -b.tx, tz: -b.tz }, up = (road[B - 1].y - b.y) / (b.s - road[B - 1].s);
  // 每條都從圍欄內 BACK 公尺起、直直出圍欄再開始轉：斜著出去時兩側不是同時跨過圍欄，要裁得乾淨、接得平
  const at = (p, o, y) => [p.x + p.tx * o, y, p.z + p.tz * o], run = (p, y, on) => [at(p, 0, y), at(p, BACK, y), at(p, BACK + on, y)], from = (p, y, on) => ({ ...p, x: p.x + p.tx * (BACK + on), z: p.z + p.tz * (BACK + on), y });
  const a = exit('ring', BACK), main = pin(even([...run(a, LIFT, 1.6), ...bend(from(a, LIFT, 1.6), end, 1, 0, up).slice(1)]), a, end); main.cut = b.s;
  // 靠山谷的岔路：出圍欄後往右彎，斜斜併進環山道
  const c = exit('north2', BACK), m = main.reduce((q, p) => (Math.abs(p.s - BACK - 17) < Math.abs(q.s - BACK - 17) ? p : q)), e2 = { x: m.x, y: m.y - 0.03, z: m.z, tx: 0.985, tz: 0.17 }, side = pin(even([...run(c, LIFT, 4), ...bend(from(c, LIFT, 4), e2, 0.95, 0, 0.02).slice(1)]), c, null);
  // 往河岸的岔路：沿著坡往西緩緩下去，收在樹叢裡
  const d = exit('north', BACK), river = pin(even([...run(d, LIFT, 2.5), ...through([at(d, BACK + 2.5, LIFT), at(d, BACK + 7, -0.25), [-9.8, -1.1, -106.6], [-21, -2.1, -108.6], [-34, -3.2, -107.6], [-47, -4.3, -106]]).slice(1)]), d, null);
  // 十舍北側的服務道路：沿著坡頂的等高線往東，收在樹林裡（往北直下教學區落差 8 公尺，太陡）
  const f = exit('ne', 1.5), high = 15 + LIFT, turn = { x: 129.5, y: 14.3, z: -107, tx: 1, tz: 0 }, ne = pin(even([at(f, 0, high), ...bend({ ...f, x: f.x + f.tx * 3, z: f.z + f.tz * 3, y: high }, turn, 1.15), ...through([[129.5, 14.3, -107], [141, 14.1, -106], [153, 14.4, -103.6]]).slice(1)]), f, null);
  const two = teach('環山二道', 'teaching').at(-1), one = teach('環山一道', 'teaching').at(-1), go = (p, lift, ...rest) => pin(even(through([[p.x, p.y + lift, p.z], ...rest])), p, null);
  return {
    dorm: [
      { id: '環山道', line: main, hw0: 3, hw1: 3.3, style: 'main', wall: true },
      { id: '河谷岔路', line: side, hw0: 2.4, hw1: 2.4, style: 'lane', joins: 0 },
      { id: '河岸岔路', line: river, hw0: 2.4, hw1: 2.4, style: 'lane' },
      { id: '十舍北側', line: ne, hw0: 3, hw1: 3, style: 'lane' },
    ],
    teaching: [
      { id: '環山二道', line: go(two, SIDE, [209.6, 21.45, -158.4], [219.5, 21.5, -167.4], [232, 21, -175], [247, 19.4, -180.6], [262, 17.8, -183.4]), hw0: 3, hw1: 3, style: 'two' },
      { id: '環山一道', line: go(one, MAIN, [231.5, 18.75, -117.6], [244, 20.1, -122.8], [258, 21.6, -126.4], [272, 22.8, -127.6]), hw0: 3.3, hw1: 3.3, style: 'one' },
    ], downhill: [],
  };
}
export const LANES = build();
for (const l of Object.values(LANES).flat()) { const X = l.line.map(p => p.x), Z = l.line.map(p => p.z); l.box = [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; }
const beyond = (l, x, z, m) => x < l.box[0] - m || x > l.box[1] + m || z < l.box[2] - m || z > l.box[3] + m;
export const REMOVED = teach('環山一道', 'dorm').filter(p => p.s >= SWITCH - 3 && p.z < -60);

/** 離一條路多遠：d 離中線、o 帶左右（右手邊為正）、p 最近的那一點 */
export function near(line, x, z) {
  let best = null; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], dx = b.x - a.x, dz = b.z - a.z, t = clamp01(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)), px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz); if (!best || d < best.d) best = { d, o: Math.sign(-(x - px) * b.tz + (z - pz) * b.tx) * d, y: mix(a.y, b.y, t), s: mix(a.s, b.s, t), over: (i === 1 && t === 0) || (i === line.length - 1 && t === 1) }; }
  return best;
}
export const halfAt = (l, s) => mix(l.hw0, l.hw1, ease(BACK, l.line.length_, s));

/* ---------- 地形 ---------- */
/** 擋土牆：離中線幾公尺、牆頂比路面高多少（靠山那一側，由宿舍區的牆接到教學區的牆） */
export const wallAt = (l, s) => ({ o: mix(4.7, 6.9, ease(BACK + 17, l.line.length_ - 2, s)), h: mix(3.1, 2.7, ease(BACK, BACK + 30, s)) });
/** 路底下和路旁的地形。h 是原本的高度 */
export function bed(viewer, x, z, h) {
  if (viewer === 'dorm') {   // 拿掉的那一截路原本有一條平臺，削成從圍欄往外緩降的草坡
    const out = Math.max(0, FRAME.dorm.z0 - z); if (out > 0 && out < 60 && x > -40 && x < 66) h = Math.min(h, mix(-0.09 * Math.max(0, out - 5), 4.6, ease(24, 60, x)) + 40 * ease(45, 58, x) + 30 * ease(-22, -40, x));
  }
  let floor = Infinity;   // 路口：兩條路都要在地面上，取低的那個
  for (const l of LANES[viewer]) {
    if (beyond(l, x, z, 26)) continue; const q = near(l.line, x, z), hw = halfAt(l, q.s); if (q.d > 26) continue; const e = q.d - hw - 1.3, y = q.y - 0.12;
    if (e <= -1) floor = Math.min(floor, y - 0.42);
    if (e <= 0) { const k = ease(-1, 0, e); h = q.over ? Math.min(h, mix(y - 0.42, y, k)) : mix(y - 0.42, y, k); continue; }
    const w = l.wall && q.o > 0 ? wallAt(l, q.s) : null, near0 = w ? 14 * (1 - ease(0.3, 5, FRAME.dorm.z0 - z)) : 0;   // 牆頂後面那條草坡由 draw 直接鋪（格子兩公尺一格，跨過牆會在牆前冒出尖角），底下的地形晚一點再升起來   // 緊貼圍欄的地面要跟圖內接上，不能挖
    const away = ease(BACK + 18, BACK + 30, q.s);   // 離圍欄遠了就看不出來，國際大樓的地坪也在那裡，不動
    const top = w ? 0.05 + (w.h + Math.max(0, q.d - w.o - 1.1) * 1.1 + near0) * ease(w.o + mix(1.7, -1.6, away), w.o + mix(3.9, 1.1, away), q.d) : e * 0.75 + near0, k = 1 - ease(16, 26, q.d);
    h = mix(h, Math.max(y - e * 0.6, Math.min(y + top, h)), k);
  }
  return Math.min(h, floor);
}
/** 地形要切多細：路旁細一點，路面才不會被蓋住 */
export const tight = (viewer, x, z) => LANES[viewer].some(l => !beyond(l, x, z, 9) && near(l.line, x, z).d < 9);

/* ---------- 樹 ---------- */
export const crownOk = (viewer, x, z, r) => LANES[viewer].every(l => { const q = near(l.line, x, z); return q.d > halfAt(l, q.s) + 1 + r * 0.8; });
/** 路的盡頭種一叢樹，路是走進樹林、不是斷掉：[x, z, 半徑, 顏色] */
export const GROVES = { downhill: [], dorm: [], teaching: [] };
for (const [viewer, id, gap] of [['dorm', '河岸岔路', 1], ['dorm', '十舍北側', 1.1], ['teaching', '環山二道', 1.15], ['teaching', '環山一道', 1.15]]) {
  const l = LANES[viewer].find(q => q.id === id).line, e = l.at(-1);
  [[1.5, 0, 3.4], [-3.4, 3.4, 3], [-3.6, -3.6, 3.2], [-8.5, 6.6, 3.1], [-9, -6.6, 2.8], [6, 4, 3.3], [6, -4.4, 3.4], [2, 8, 3], [1, -8.4, 3.1], [11, 0.5, 3.5]].forEach(([a, o, r], i) => GROVES[viewer].push([e.x + (e.tx * a - e.tz * o) * gap, e.z + (e.tz * a + e.tx * o) * gap, r, [0, 2, 1, 4, 3][i % 5]]));
}
/** 環山道接合段靠山谷那側的路樹，跟圖內那一排接成一行 */
{ const l = LANES.dorm[0].line; for (const [s, k] of [[BACK + 24.5, 9], [BACK + 31.5, 8]]) { const p = l.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)); GROVES.dorm.push([p.x + p.tz * 6.6, p.z - p.tx * 6.6, 2.7, k, 1]); } }

/* ---------- 畫 ---------- */
const hex = (a, b, t) => '#' + [0, 1, 2].map(i => Math.round(mix(parseInt(a.slice(1 + i * 2, 3 + i * 2), 16), parseInt(b.slice(1 + i * 2, 3 + i * 2), 16), t)).toString(16).padStart(2, '0')).join('');
const LINE = 0.047;   // 標線比路面高多少。檔案的座標一格是 3 公分，比一格高才不會跟路面閃爍
export const INK = { dorm: '#5b6270', gutter: '#a9a79c', white: '#f4f4ee', yellow: '#f2c230', wall: '#7a7663' };
/** 畫在哪一側的什麼：k 是 page.js 的 sketch；grass(x, y, z) 給草坡顏色、ground(x, z) 是烘焙的地形 */
export function draw(viewer, k, grass, ground = null) {
  const edge = viewer === 'dorm' ? FRAME.dorm.z0 : null;
  /** 裁在圍欄線上：圖內的路面自己畫到 z0，這裡從 z0 開始 */
  const clip = P => { if (edge === null) return P; const r = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = edge - p[2], v = edge - q[2]; if (u >= 0) r.push(p); if (u * v < 0) r.push(p.map((n, j) => n + (q[j] - n) * u / (u - v))); }); return r; };
  const face = (col, ...poly) => { const P = clip(poly); for (let i = 1; i + 1 < P.length; i++) k.tri(P[0], P[i], P[i + 1], col); };
  /** 朝上的面，繞向自動 */
  const flat = (a, b, c, d, col) => { const P = clip([a, b, c, d]); for (let i = 1; i + 1 < P.length; i++) { const [p, q, r] = [P[0], P[i], P[i + 1]], up = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]); if (Math.abs(up) > 1e-5) up > 0 ? k.tri(p, q, r, col) : k.tri(r, q, p, col); } };
  const lanes = LANES[viewer]; let host = null;
  /** 路上某點往旁邊 o、往上 up。岔路靠近主線時高度貼著主線，路口才不會有高低差 */
  const at = (p, o, up = 0) => { const x = p.x - p.tz * o, z = p.z + p.tx * o; if (!host) return [x, p.y + up, z]; const q = near(host.line, x, z); return [x, mix(p.y, q.y, 1 - ease(0, 7, q.d - halfAt(host, q.s))) + up, z]; };
  const cuts = new Map(lanes.map(l => [l, { 1: [], '-1': [] }])), corners = [];
  for (const l of lanes) if (l.joins !== undefined) { host = lanes[l.joins]; for (const s of [-1, 1]) corners.push(corner(l, s)); const [a, b] = corners.slice(-2); cuts.get(host)[a.side].push([Math.min(a.S, b.S), Math.max(a.S, b.S)]); }
  for (const l of lanes) {
    host = l.joins === undefined ? null : lanes[l.joins];
    const L = l.line, T = L.length_, t = s => ease(BACK, T, s);
    /** 路口：圓角之間不畫線、不畫路緣 */
    const open = (i, o) => { const u = (L[i].s + L[i + 1].s) / 2; return cuts.get(l)[o < 0 ? -1 : 1].some(([p, q]) => u > p && u < q); };
    for (let i = 0; i + 1 < L.length; i++) {
      const a = L[i], b = L[i + 1], u = (a.s + b.s) / 2, ha = halfAt(l, a.s), hb = halfAt(l, b.s), blend = l.style === 'main' ? t(u) : viewer === 'dorm' ? 0 : 1, far = Math.floor(u / 2.6) % 3 === 0 ? '#7d8088' : '#787b84';
      if (host) {   // 岔路鋪到主線邊線往裡一點，伸進去的部分壓低，藏在主線路面底下
        const P = [[a, -ha], [a, ha], [b, hb], [b, -hb]].map(([p, o]) => { const v = at(p, o), q = near(host.line, v[0], v[2]), over = halfAt(host, q.s) - q.d; if (over > 0.1) v[1] -= 0.09; return { v, over, s: q.s }; }); if (P.every(p => p.over > 0.5)) continue;
        const m = P.reduce((x, p) => (p.over > x.over ? p : x)); flat(...P.map(p => p.v), hex(INK.dorm, hex(INK.dorm, '#787b84', ease(BACK, host.line.length_, m.s)), 1 - ease(0, 9, -m.over)));
      } else flat(at(a, -ha), at(a, ha), at(b, hb), at(b, -hb), hex(INK.dorm, far, blend));
      const band = (oa0, oa1, ob0, ob1, col, up) => flat(at(a, oa0, up), at(a, oa1, up), at(b, ob1, up), at(b, ob0, up), col);
      for (const s of [-1, 1]) {
        if (open(i, s * (ha + 0.2))) continue;
        // 宿舍區是平的路緣，教學區是高起來的緣石，中間慢慢變高
        const up = mix(0.01, 0.2, ease(0.35, 0.9, blend)), w = mix(0.3, 0.26, blend), c = hex(INK.gutter, '#d3ccbd', blend); band(s * ha, s * (ha + w), s * hb, s * (hb + w), c, up);
        if (up > 0.04) { const p = at(a, s * ha), q = at(b, s * hb), p1 = at(a, s * ha, up), q1 = at(b, s * hb, up); s > 0 ? face(hex(c, '#8f8a80', 0.25), q, p, p1, q1) : face(hex(c, '#8f8a80', 0.25), p, q, q1, p1); }
        // 路邊往下的草坡，外緣埋進地裡
        const o = w + 1.5, G = m => grass(m[0], m[1], m[2]); { const p = at(a, s * (ha + w), up - 0.01), q = at(b, s * (hb + w), up - 0.01), r = at(b, s * (hb + o), -0.5), e = at(a, s * (ha + o), -0.5); flat(p, q, r, e, G(p)); }
      }
      if (l.style === 'two') { if (i % 3 === 1) band(-0.07, 0.07, -0.07, 0.07, '#f4f0e6', LINE); continue; }
      const red = l.style === 'one' ? -1 : l.style === 'main' && blend > 0.62 ? 1 : 0, off = mix(0.4, 0.29, blend);
      for (const s of [-1, 1]) { if (open(i, s * (ha - 0.2))) continue; const c = s === red ? '#d2584a' : INK.white; band(s * (ha - off) - 0.07, s * (ha - off) + 0.07, s * (hb - off) - 0.07, s * (hb - off) + 0.07, c, LINE); }
      if (l.style === 'one') for (const o of [-0.12, 0.12]) band(o - 0.05, o + 0.05, o - 0.05, o + 0.05, '#eeb544', LINE);
      if (l.style === 'main' && Math.floor(a.s / 1.25) % 4 < 2 && !open(i, 0)) band(-0.07, 0.07, -0.07, 0.07, hex(INK.yellow, '#eeb544', blend), LINE);
    }
    if (l.wall && ground) {   // 牆頂後面的草坡：從牆頂接到山坡
      const high = (x, z) => (z > edge - 0.6 ? dormH(x, Math.max(z, edge + 0.05)) - 0.02 : ground(x, z) + 0.05), row = p => { const w = wallAt(l, p.s), v = o => at(p, o), a = v(w.o + 0.55), c = v(w.o + 4.6), d = v(w.o + 6.2), top = p.y + w.h - 0.04, far = Math.max(top - 1.2, high(c[0], c[2])), m = v(w.o + 2.6); a[1] = top; m[1] = mix(top, far, 0.5); c[1] = far; d[1] = Math.min(far, high(d[0], d[2])) - 0.6; return [a, m, c, d]; };
      for (let i = 0; i + 1 < L.length && L[i].s < BACK + 27; i++) { const a = row(L[i]), b = row(L[i + 1]); for (let j = 0; j < 3; j++) flat(a[j], b[j], b[j + 1], a[j + 1], grass(...a[j])); }
    }
    if (l.wall) for (let i = 0; i + 1 < L.length; i++) {   // 靠山側的擋土牆：正面、牆頂、壓頂
      const a = L[i], b = L[i + 1], A = wallAt(l, a.s), B = wallAt(l, b.s), c = hex(INK.wall, i % 3 ? '#b8b2a2' : '#ada797', t(a.s)), p = at(a, A.o, -0.7), q = at(b, B.o, -0.7), p1 = at(a, A.o + 0.12, A.h), q1 = at(b, B.o + 0.12, B.h), p2 = at(a, A.o + 0.62, A.h), q2 = at(b, B.o + 0.62, B.h);
      face(c, q, p, p1, q1); flat(p1, q1, q2, p2, hex(c, '#e4decf', 0.35)); face(c, p2, q2, at(b, B.o + 0.62, -0.7), at(a, A.o + 0.62, -0.7));
    }
  }
  for (const c of corners) round(c);
  if (edge !== null && ground) {   // 圍欄外第一條草地：貼著圖內的地面邊緣，三公尺外接到烘焙的地形，路底下壓低
    const y = (x, z, h) => { for (const l of lanes) { const q = near(l.line, x, z), w = halfAt(l, q.s) + 0.35; if (q.d < w + 0.9) h = Math.min(h, q.y - mix(0.02, 0.14, 1 - ease(w, w + 0.9, q.d))); if (l.wall && q.o > 0) { const m = wallAt(l, q.s); if (q.d < m.o + 1.2) h = Math.min(h, q.y - 0.1); } } return h; }, busy = x => lanes.some(l => near(l.line, x, edge).d < 8);
    const row = x => [[edge, dormH(x, edge + 0.05) - 0.02], [edge - 1.4, mix(dormH(x, edge + 0.05), ground(x, edge - 3.2), 0.45)], [edge - 3.2, ground(x, edge - 3.2) + 0.07], [edge - 4.6, ground(x, edge - 4.6) - 0.5]].map(([z, h]) => [x, y(x, z, h), z]);
    for (let x = FRAME.dorm.x0 - 2; x < FRAME.dorm.x1 + 2;) { const n = x + (busy(x) ? 0.8 : 2.5), a = row(x), b = row(n); for (let i = 0; i < 3; i++) flat(a[i], b[i], b[i + 1], a[i + 1], grass((x + n) / 2, a[i][1], a[i][2])); x = n; }
  }
  /** 岔路口一側的圓角：岔路邊線上的 P、兩條邊線的交點 X、主線邊線上的 Q。順便記下兩條路的邊線該停在哪裡 */
  function corner(l, s) {
    const N = l.line, H = host.line, side = Math.sign(near(H, N[0].x, N[0].z).o), gap = p => { const v = at(p, s * l.hw0), q = near(H, v[0], v[2]); return q.d - halfAt(host, q.s); }, snap = v => H.reduce((a, b) => (Math.abs(b.s - v) < Math.abs(a.s - v) ? b : a));
    let i = N.length - 1; while (i > 0 && gap(N[i]) < 0) i--; let lo = 0, hi = 1; const mid = u => Object.fromEntries(['x', 'y', 'z', 'tx', 'tz', 's'].map(k => [k, mix(N[i][k], N[Math.min(i + 1, N.length - 1)][k], u)])); for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (gap(mid(m)) > 0) lo = m; else hi = m; }
    const d = mid(lo), X = at(d, s * l.hw0), x = near(H, X[0], X[2]), h = snap(x.s), away = Math.sign((X[0] - N.at(-1).x) * h.tx + (X[2] - N.at(-1).z) * h.tz) || 1;   // 往路口外側走是主線的哪個方向
    const cos = Math.max(-0.96, Math.min(0.96, (-d.tx * h.tx - d.tz * h.tz) * away)), R = Math.max(1.3, Math.min(7.5, 2.8 / Math.tan(Math.acos(cos) / 2))), p = N.reduce((a, b) => (Math.abs(b.s - d.s + R) < Math.abs(a.s - d.s + R) ? b : a)), q = snap(x.s + away * R), o = side * halfAt(host, q.s);
    const on = (v, w) => [v.x - v.tz * w, v.y, v.z + v.tx * w], c = at(d, 0), e = on(h, 0), into = (a, b) => { const n = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / n, (b[2] - a[2]) / n]; }, u = into(X, c), w = into(X, e);
    cuts.get(l)[s].push([p.s, 1e9]); return { P: at(p, s * l.hw0), X, Q: on(q, o), O: [X[0] + (u[0] + w[0]) * 0.7, X[1], X[2] + (u[1] + w[1]) * 0.7], P1: at(p, s * (l.hw0 - 0.8)), Q1: on(q, o - side * 0.8), S: q.s, side, tone: hex(INK.dorm, '#787b84', ease(BACK, H.length_, q.s)) };
  }
  /** 圓角：路面補滿，白線、路緣和草坡順著弧線走 */
  function round({ P, X, Q, O, P1, Q1, tone }) {
    const N = 7, g = -Math.sign((P[0] - 2 * X[0] + Q[0]) * -(Q[2] - P[2]) + (P[2] - 2 * X[2] + Q[2]) * (Q[0] - P[0])) || 1, arc = u => [0, 1, 2].map(n => (1 - u) ** 2 * P[n] + 2 * u * (1 - u) * X[n] + u * u * Q[n]), out = (u, w, up) => { const a = arc(Math.max(0, u - 0.02)), b = arc(Math.min(1, u + 0.02)), n = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, c = arc(u), nx = -(b[2] - a[2]) / n, nz = (b[0] - a[0]) / n; return [c[0] - nx * g * w, c[1] + up, c[2] - nz * g * w]; };
    const low = v => [v[0], v[1] - 0.035, v[2]]; for (const [a, b] of [[P1, P], [Q, Q1]]) flat(low(a), low(b), low(O), low(O), tone);   // 兩頭各往路面裡多鋪一點，不留細縫
    for (let n = 0; n < N; n++) {
      const u = n / N, v = (n + 1) / N, p = out(u, 0.3, 0); flat(low(arc(u)), low(arc(v)), low(O), low(O), tone);
      flat(out(u, 0, 0.01), out(u, 0.3, 0.01), out(v, 0.3, 0.01), out(v, 0, 0.01), INK.gutter); flat(out(u, -0.47, LINE), out(u, -0.33, LINE), out(v, -0.33, LINE), out(v, -0.47, LINE), INK.white); flat(p, out(v, 0.3, 0), out(v, 1.8, -0.5), out(u, 1.8, -0.5), grass(...p));
    }
  }
}

/* ---------- 被取代的東西 ---------- */
const FIXED = /道路|標線|路旁擋土牆|街道家具/;
/** 從宿舍區看：教學區這個東西是不是在被接合路段取代的那一截上（x、z 是宿舍區座標） */
export function replaced(name, x, z) {
  if (!FIXED.test(name) || x < -120 || x > 80) return false; const q = near(REMOVED, x, z); if (q.d > 12 || q.over && q.s < SWITCH) return false;
  const boardwalk = /街道家具/.test(name) && q.o > 3.7 && q.s < 241; return q.s > SWITCH + (/擋土牆/.test(name) ? 3 : 0) && !boardwalk;
}
/** 教學區的路樹：站在被取代那一截旁邊的不要 */
export const loneTree = (x, z) => { const q = near(REMOVED, x, z); return q.d < 9 && q.s > SWITCH + 1; };
