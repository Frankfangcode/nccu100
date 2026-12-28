/**
 * 路面、路緣、標線、人行道與路邊設施的網格（純幾何，可在 Node 測試）。路線與路口在 roads.js。
 *
 * 照實拍（環山二道平視與空拍、環山一道與銅像）：深灰柏油一整條平順地彎；中央黃線在彎道和坡段是雙黃實線、直路是黃虛線；
 * 兩側白邊線連續，路口沿圓弧轉過去；彎道與路口前有白色橫向減速線和「慢」字；靠谷側有黃色欄杆、反光柱與彎臂路燈，
 * 燈桿下段漆紅黃相間。人行道窄、磚色，不畫標線。
 */
import * as THREE from 'three';
import { R, RAMPS } from './layout.js';
import { PAVED } from './dorms-model.js';
import { hillRoadAt } from './hillside.js';
import { CUTS, FILLETS, GUTTER, HAIRPIN, HALF, ROADS, WALKS, filletArc, filletHeight, insideSpan, onHairpin, pointOn, projectRoad, roadById, roadsNear } from './roads.js';
import { NORTH_TOP } from './slopes.js';

/** 路面離地 3 公分、路緣 4 公分、標線 5 公分：遠看也不會和地面閃爍。 */
export const LIFT = { road: 0.03, gutter: 0.04, mark: 0.05 };
export const ASPHALT = '#5b6270';
const GUTTER_COLOR = '#a9a79c', WHITE = '#f4f4ee', YELLOW = '#f2c230', RED = '#d65a4f';
const EDGE = HALF - 0.4;

/* ---------- 沿路的點 ---------- */
const normals = new Map();
/** 每個折點的斜接法線（右手邊），長度已補償轉角，偏移線在轉角正好相接。 */
function mitres(road) {
  if (normals.has(road)) return normals.get(road);
  const line = road.line, dir = line.slice(1).map((b, i) => { const a = line[i], l = Math.hypot(b.x - a.x, b.z - a.z); return [-(b.z - a.z) / l, (b.x - a.x) / l]; });
  const list = line.map((_, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(i, dir.length - 1)], k = 1 + a[0] * b[0] + a[1] * b[1];
    return [(a[0] + b[0]) / k, (a[1] + b[1]) / k];
  });
  normals.set(road, list);
  return list;
}
/** 里程 s0 到 s1 之間的取樣點（含所有折點），每點附斜接法線。 */
function samples(road, s0, s1) {
  const n = mitres(road), out = [], at = s => { const p = pointOn(road, s); return { ...p, n: [-p.uz, p.ux] }; };
  const near = s => { const i = road.line.findIndex(p => Math.abs(p.s - s) < 1e-6); return i < 0 ? at(s) : { ...road.line[i], n: n[i] }; };
  out.push(near(s0));
  road.line.forEach((p, i) => { if (p.s > s0 + 1e-6 && p.s < s1 - 1e-6) out.push({ ...p, n: n[i] }); });
  out.push(near(s1));
  return out;
}
const at = (p, o, lift) => [p.x + p.n[0] * o, p.h + lift, p.z + p.n[1] * o];

/** 收集三角形：依顏色分頂點色，最後合成一個網格。 */
class Paint {
  constructor() { this.pos = []; this.col = []; this.cache = new Map(); }
  color(hex) { let c = this.cache.get(hex); if (!c) { const t = new THREE.Color(hex); this.cache.set(hex, c = [t.r, t.g, t.b]); } return c; }
  tri(a, b, c, hex) {
    // 一律朝上：俯視順序反了就對調。
    const flip = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) > 0, k = this.color(hex);
    for (const p of flip ? [a, c, b] : [a, b, c]) { this.pos.push(...p); this.col.push(...k); }
  }
  quad(a, b, c, d, hex) { this.tri(a, b, c, hex); this.tri(a, c, d, hex); }
  strip(road, s0, s1, o0, o1, hex, lift) {
    if (s1 - s0 < 0.02) return;
    const list = samples(road, s0, s1);
    for (let i = 1; i < list.length; i++) this.quad(at(list[i - 1], o0, lift), at(list[i - 1], o1, lift), at(list[i], o1, lift), at(list[i], o0, lift), hex);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** 三角形裁到地圖範圍（Sutherland–Hodgman），圖外的部分丟掉。 */
function clipToMap(pos) {
  const out = [], planes = [[0, 1, R.x0], [0, -1, -R.x1], [2, 1, R.z0], [2, -1, -R.z1]];
  for (let i = 0; i < pos.length; i += 9) {
    let poly = [0, 3, 6].map(k => pos.slice(i + k, i + k + 3));
    for (const [axis, sign, edge] of planes) {
      const next = [];
      poly.forEach((a, k) => {
        const b = poly[(k + 1) % poly.length], da = a[axis] * sign - edge, db = b[axis] * sign - edge;
        if (da >= 0) next.push(a);
        if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); next.push(a.map((v, j) => j === axis ? edge * sign : v + (b[j] - v) * t)); }
      });
      poly = next;
      if (poly.length < 3) break;
    }
    for (let k = 1; k + 1 < poly.length; k++) out.push(...poly[0], ...poly[k], ...poly[k + 1]);
  }
  return out;
}
function plain(pos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/* ---------- 路面 ---------- */
/** 髮夾彎圓形路面露在外面的圓弧（起訖角）：只有外側，內側由 loop 與 south 之間的大圓弧收邊。 */
const HAIR_ARCS = (() => {
  const angle = id => FILLETS.filter(f => f.a === 'hairpin' && f.b === id).map(f => (f.pa.angle + Math.PI * 2) % (Math.PI * 2))[0];
  return [[angle('south'), angle('west')]];
})();

/** 接角多邊形若以髮夾彎圓心當頂點，改沿圓形路面的外緣繞，坡段不會斜斜蓋過平的圓形路面。 */
function aroundHairpin(list) {
  // 髮夾彎接角的頭尾兩點都是圓心，先併成一點。
  const { x, z, r } = HAIRPIN, poly = list.filter((p, k) => { const q = list[(k + 1) % list.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.01; }), i = poly.findIndex(p => Math.hypot(p[0] - x, p[1] - z) < 0.01);
  if (i < 0) return poly;
  const angle = p => Math.atan2(p[1] - z, p[0] - x), a = angle(poly[(i + poly.length - 1) % poly.length]);
  const turn = Math.atan2(Math.sin(angle(poly[(i + 1) % poly.length]) - a), Math.cos(angle(poly[(i + 1) % poly.length]) - a)), n = Math.max(1, Math.ceil(Math.abs(turn) / 0.23));
  // 往圓裡多退 0.3 公尺，圓形路面的折線邊和接角之間不露縫。
  const arc = Array.from({ length: n + 1 }, (_, k) => [x + Math.cos(a + turn * k / n) * (r - 0.3), z + Math.sin(a + turn * k / n) * (r - 0.3)]);
  return [...poly.slice(0, i), ...arc, ...poly.slice(i + 1)].filter((p, k, list) => { const q = list[(k + 1) % list.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.03; });
}

/**
 * 柏油路面：平的路段（flat）與坡段（slope）分開，兩者接點同高。
 * 坡道 z-p 沿原折線鋪，路面高度就是坡道高度（東側人行道、排水溝都貼著它）。
 */
export function roadSurfaces() {
  const flat = [], slope = [];
  const put = (list, a, b, c) => { const flip = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) > 0; list.push(...(flip ? [...a, ...c, ...b] : [...a, ...b, ...c])); };
  const quad = (list, a, b, c, d) => { put(list, a, b, c); put(list, a, c, d); };
  for (const road of ROADS.filter(r => !r.ramp)) {
    const list = samples(road, 0, road.length), w = road.half;
    for (let i = 1; i < list.length; i++) {
      const p = list[i - 1], q = list[i], level = Math.abs(p.h - q.h) < 1e-9 && [0, 12, 15].some(h => Math.abs(h - p.h) < 1e-9);
      quad(level ? flat : slope, at(p, -w, LIFT.road), at(p, w, LIFT.road), at(q, w, LIFT.road), at(q, -w, LIFT.road));
    }
  }
  for (const f of FILLETS) {
    // 髮夾彎內側的大圓弧在圓形路面以內，直接連到圓心。
    const pts = (f.a === 'loop' ? f.poly : aroundHairpin(f.poly)).map(([x, z]) => [x, filletHeight(f, x, z) + LIFT.road, z]);
    const level = pts.every(p => Math.abs(p[1] - pts[0][1]) < 1e-9);
    const faces = THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[2])), []);
    // 兩條坡度不同的路之間高度是彎的：切細兩層，每個頂點都取地面查詢的高度，站的地方就是看到的路面。
    const mid = (p, q) => { const x = (p[0] + q[0]) / 2, z = (p[2] + q[2]) / 2; return [x, filletHeight(f, x, z) + LIFT.road, z]; };
    const split = (a, b, c, depth) => {
      if (!depth) return put(level ? flat : slope, a, b, c);
      const p = mid(a, b), q = mid(b, c), r = mid(c, a);
      for (const t of [[a, p, r], [p, b, q], [r, q, c], [p, q, r]]) split(...t, depth - 1);
    };
    for (const [a, b, c] of faces) split(pts[a], pts[b], pts[c], level ? 0 : 2);
  }
  // 髮夾彎的圓：外側是完整的弧，內側縮到大圓弧以內，不從路邊鼓出來。
  const { x, z, r, h } = HAIRPIN, n = 28;
  const rim = k => {
    const a = k / n * Math.PI * 2, at = d => [x + Math.cos(a) * d, z + Math.sin(a) * d];
    let d = r;
    while (d > 3 && !onHairpin(...at(d), 1e-6)) d -= 0.1;
    const [px, pz] = at(d); return [px, h + LIFT.road, pz];
  };
  for (let k = 0; k < n; k++) put(slope, [x, h + LIFT.road, z], rim(k), rim(k + 1));
  // 國際大樓旁那條路的盡頭收成半圓。
  const ne = roadById('ne'), e = ne.line[0], a0 = Math.atan2(ne.line[1].z - e.z, ne.line[1].x - e.x) + Math.PI / 2;
  const cap = k => { const a = a0 + Math.PI * k / 8; return [e.x + Math.cos(a) * HALF, e.h + LIFT.road, e.z + Math.sin(a) * HALF]; };
  for (let k = 0; k < 8; k++) put(flat, [e.x, e.h + LIFT.road, e.z], cap(k), cap(k + 1));
  return { flat: plain(clipToMap(flat)), slope: plain([...clipToMap(slope), ...rampSurface()]) };
}

/** 坡道 z-p：沿折線的斜接帶，兩端 0.4 公尺內抬到和平路路面同高。 */
function rampSurface() {
  const ramp = RAMPS[0], P = ramp.path, pos = [], w = ramp.width / 2;
  const dir = P.slice(1).map((b, i) => { const l = Math.hypot(b[0] - P[i][0], b[1] - P[i][1]); return { l, n: [-(b[1] - P[i][1]) / l, (b[0] - P[i][0]) / l] }; });
  const total = dir.reduce((s, d) => s + d.l, 0);
  const node = i => { const a = dir[Math.max(0, i - 1)].n, b = dir[Math.min(i, dir.length - 1)].n, k = 1 + a[0] * b[0] + a[1] * b[1]; return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; };
  let walked = 0;
  for (let i = 1; i < P.length; i++) {
    const { l } = dir[i - 1], cuts = [0, ...(i === 1 ? [0.4 / l] : []), ...Array.from({ length: Math.ceil(l / 1.5) - 1 }, (_, k) => (k + 1) / Math.ceil(l / 1.5)), ...(i === P.length - 1 ? [1 - 0.4 / l] : []), 1].sort((a, b) => a - b);
    const na = node(i - 1), nb = node(i);
    const edge = (t, o) => {
      const s = walked + t * l, lift = s < 1e-9 || s > total - 1e-9 ? LIFT.road : 0;
      const x = P[i - 1][0] + na[0] * o + (P[i][0] + nb[0] * o - P[i - 1][0] - na[0] * o) * t, z = P[i - 1][1] + na[1] * o + (P[i][1] + nb[1] * o - P[i - 1][1] - na[1] * o) * t;
      return { x, z, s, lift };
    };
    // 轉角兩側的邊點投影回折線取高度，路面和地面查詢落在同一個里程。
    const lifted = q => {
      let best = null, w0 = 0;
      for (let j = 1; j < P.length; j++) {
        const [ax, az] = P[j - 1], dx = P[j][0] - ax, dz = P[j][1] - az, L = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.z - az) * dz) / (L * L)));
        const d = Math.hypot(q.x - ax - dx * t, q.z - az - dz * t);
        if (!best || d < best.d - 1e-9) best = { d, s: w0 + t * L };
        w0 += L;
      }
      return [q.x, ramp.from + (ramp.to - ramp.from) * best.s / total + q.lift, q.z];
    };
    for (let k = 1; k < cuts.length; k++) {
      const a = lifted(edge(cuts[k - 1], -w)), m0 = lifted(edge(cuts[k - 1], 0)), b = lifted(edge(cuts[k - 1], w));
      const c = lifted(edge(cuts[k], w)), m1 = lifted(edge(cuts[k], 0)), d = lifted(edge(cuts[k], -w));
      for (const [p, q, r, s] of [[a, m0, m1, d], [m0, b, c, m1]]) pos.push(...p, ...r, ...q, ...p, ...s, ...r);
    }
    walked += l;
  }
  // 朝上的順序。
  for (let i = 0; i < pos.length; i += 9) {
    const area = (pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]) - (pos[i + 5] - pos[i + 2]) * (pos[i + 6] - pos[i]);
    if (area > 0) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
  }
  return pos;
}

/* ---------- 路緣與標線 ---------- */
/** 山居學習中心前的停車場鋪面（shanju.js 照這個形狀鋪柏油）。 */
export const LOT = [[-9, 4], [-0.4, 4.4], [-0.4, 6.05], [8.8, 6.05], [16, 3.6], [21, 4], [22, 18.5], [-6, 18.5], [-9, 14]];
/** 停車場往北到山居騎樓前緣也算同一片鋪面，公車停靠區前不畫邊線和中線。 */
const FRONT = [[-9, 4], [-0.4, 3.6], [15, 3.2], [21, 3.4], [22, 18.5], [-6, 18.5], [-9, 14]];
/** 兩旁本來就是柏油的地方（停車場、棟間車道口）不畫路緣和邊線，鋪面連成一片。 */
const openPaving = (x, z) => inPoly(x, z, FRONT) || PAVED.some(({ rect: [x0, z0, x1, z1] }) => x > x0 && x < x1 && z > z0 && z < z1);
const inPoly = (x, z, poly) => poly.reduce((yes, [ax, az], i) => { const [bx, bz] = poly[(i + 1) % poly.length]; return (az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az) ? !yes : yes; }, false);
/** 圖內里程區間扣掉路口斷開的部分。 */
function openRuns(road, side, from = 0, to = road.length) {
  // 往圖外多算四公尺（之後會裁在圍欄上）：斜著出圖時，外側的路緣和白線要跟中線一樣畫到圍欄邊。
  const span = insideSpan(road, -4), cuts = CUTS[road.id][side].slice().sort((a, b) => a[0] - b[0]);
  if (!span) return [];
  let s = Math.max(from, span[0]);
  const end = Math.min(to, span[1]), runs = [];
  for (const [a, b] of cuts) { if (a > s) runs.push([s, Math.min(a, end)]); s = Math.max(s, b); }
  if (s < end) runs.push([s, end]);
  return runs.flatMap(([a, b]) => {
    const out = [];
    for (let t = a; t < b; t += 0.5) {
      const p = pointOn(road, Math.min(b, t + 0.25)), o = side * (road.half + 0.3), last = out.at(-1);
      if (openPaving(p.x - p.uz * o, p.z + p.ux * o)) continue;
      if (last && Math.abs(last[1] - t) < 1e-6) last[1] = Math.min(b, t + 0.5); else out.push([t, Math.min(b, t + 0.5)]);
    }
    return out;
  }).filter(([a, b]) => b - a > 0.4);
}
/** 圓弧帶：沿接角圓弧畫一條寬帶，r0、r1 是離圓心的距離。 */
function arcBand(paint, f, r0, r1, hex, lift) {
  const a = filletArc(f, r0), b = filletArc(f, r1), y = p => filletHeight(f, ...p) + lift;
  // 高度一律取路緣（半徑 r）上的點，帶子不會一邊高一邊低。
  const rim = filletArc(f, f.r).map(p => {
    // 山坡路口：接角和兩條坡路的路面會重疊，線畫在最上面那一層。
    const inside = [f.x + (p[0] - f.x) * (f.r + 0.4) / f.r, f.z + (p[1] - f.z) * (f.r + 0.4) / f.r];
    return Math.max(y(p), (hillRoadAt(...inside) ?? -Infinity) + lift);
  });
  for (let i = 1; i < a.length; i++) paint.quad([a[i - 1][0], rim[i - 1], a[i - 1][1]], [b[i - 1][0], rim[i - 1], b[i - 1][1]], [b[i][0], rim[i], b[i][1]], [a[i][0], rim[i], a[i][1]], hex);
}
function hairBand(paint, r0, r1, hex, lift) {
  for (const [a0, a1] of HAIR_ARCS) {
    const n = Math.ceil((a1 - a0) * HAIRPIN.r / 1.1), p = (k, r) => { const a = a0 + (a1 - a0) * k / n; return [HAIRPIN.x + Math.cos(a) * r, HAIRPIN.h + lift, HAIRPIN.z + Math.sin(a) * r]; };
    for (let k = 0; k < n; k++) paint.quad(p(k, r0), p(k, r1), p(k + 1, r1), p(k + 1, r0), hex);
  }
}

/** 紅色禁停線只在環山一道（銅像前後到西南路口，照片 9120、9125 到 9132）。 */
const RED_FROM = roadById('ring').at[7], RED_TO = roadById('ring').at[20];
/** 路中線：彎道與坡段雙黃實線，直路黃虛線；巷道不畫。 */
export function centreRuns(road) {
  if (road.kind === 'lane') return [];
  const span = insideSpan(road, 0.2);
  if (!span) return [];
  // 接在別條路上的端點，中線從路口外開始。
  const trim = [0, road.length].map((s, i) => Math.max(0, ...[1, -1].flatMap(side => CUTS[road.id][side].filter(([a, b]) => i ? b > road.length - 1e-6 : a < 1e-6).map(([a, b]) => b - a))));
  const from = Math.max(span[0], road.ramp ? 4 : trim[0] ? trim[0] + 0.8 : 0), to = Math.min(span[1], trim[1] ? road.length - trim[1] - 0.8 : road.length);
  const kind = s => {
    const m = pointOn(road, s);
    if (openPaving(m.x, m.z) && road.id === 'loop') return 'none';
    if (road.id === 'ring' && s >= RED_FROM - 20 && s <= RED_TO) return 'double';
    const a = pointOn(road, Math.max(0, s - 7)), b = pointOn(road, Math.min(road.length, s + 7));
    const turn = Math.abs(Math.atan2(a.ux * b.uz - a.uz * b.ux, a.ux * b.ux + a.uz * b.uz));
    return turn > 0.2 || Math.abs(a.h - b.h) > 0.9 ? 'double' : 'dashed';
  };
  const runs = [];
  for (let s = from; s < to; s += 2) {
    const k = kind(s + 1), last = runs.at(-1), end = Math.min(to, s + 2);
    if (last && last.kind === k) last.to = end; else runs.push({ kind: k, from: s, to: end });
  }
  // 太短的虛線段併進前後的實線，線型不會一直換。
  return runs.filter(r => r.kind !== 'none').reduce((out, r) => {
    const last = out.at(-1);
    if (last && Math.abs(last.to - r.from) < 1e-6 && (last.kind === r.kind || (r.kind === 'dashed' && r.to - r.from < 12) || (last.kind === 'dashed' && last.to - last.from < 12 && out.length === 1))) {
      last.to = r.to; if (r.kind === 'double') last.kind = 'double';
    } else out.push({ ...r });
    return out;
  }, []);
}

/** 白色橫向減速線（一組五條）：路線、里程。放在彎道和路口前（實拍環山二道空拍）。 */
export const SLOW_BANDS = [['ring', 'junction', 17], ['ring', 24, -14], ['ring', 26, -9], ['ring', 28, -30], ['ring', 29, 14], ['west', 6, 1], ['loop', 9, 4], ['zq', 5, -13]];
/** 「慢」字：路線、里程基準、偏移、行進方向（1 順著里程，-1 逆向）；字畫在靠右的車道。 */
export const SLOW_WORDS = [['ring', 'junction', 24, -1], ['ring', 24, -22, 1], ['ring', 26, -1, -1], ['ring', 28, -38, 1], ['ring', 29, 22, -1], ['west', 5, 3, 1], ['loop', 8, -3, 1]];
/** 枕木紋行人穿越道：[路線, 接近的座標]。環山一道人行道對面的好漢坡站、九舍廣場到十舍大門。 */
export const CROSSINGS = [['ring', -50, -51.3], ['zq', 56.4, -30.4], ['loop', 17.5, 4.4]];
/** 支線接主線前的停止線：[路線, 端點（0 起點、1 終點）]。 */
const STOP_LINES = [['south', 0], ['upper', 1], ['west', 0], ['statue-w', 0], ['north', 0], ['zqc', 0], ['north2', 0]];
const sOf = (road, base, offset) => (base === 'junction' ? road.at[20] : road.at[base]) + offset;

export function roadMarks() {
  const paint = new Paint(), gutter = new Paint();
  for (const road of ROADS) {
    const edge = road.half - 0.4;
    // 坡道東側是人行道，路緣石與紅線由 ramp-details.js 畫；起點 2.6 公尺是路口，補一段路緣。
    if (road.ramp) gutter.strip(road, 0, 2.6, road.half, road.half + GUTTER, GUTTER_COLOR, LIFT.gutter);
    for (const side of road.sides ?? [1, -1]) for (const [a, b] of openRuns(road, side)) {
      gutter.strip(road, a, b, side * road.half, side * (road.half + GUTTER), GUTTER_COLOR, LIFT.gutter);
      paint.strip(road, a, b, side * (edge - 0.06), side * (edge + 0.06), WHITE, LIFT.mark);
      if (road.id === 'ring') for (const [c, d] of [[Math.max(a, RED_FROM), Math.min(b, RED_TO)]]) if (d > c) paint.strip(road, c, d, side * (edge + 0.17), side * (edge + 0.29), RED, LIFT.mark);
    }
    for (const { kind, from, to } of centreRuns(road)) {
      if (kind === 'double') for (const o of [-0.13, 0.13]) paint.strip(road, from, to, o - 0.05, o + 0.05, YELLOW, LIFT.mark);
      else for (let s = from + 1.2; s + 2.4 <= to; s += 6) paint.strip(road, s, s + 2.4, -0.06, 0.06, YELLOW, LIFT.mark);
    }
  }
  for (const f of FILLETS) {
    if (openPaving(f.x, f.z)) continue;
    // 路緣往路面多蓋 6 公分，圓弧折線和柏油之間不露草縫。
    arcBand(gutter, f, f.r - GUTTER, f.r + 0.06, GUTTER_COLOR, LIFT.gutter);
    arcBand(paint, f, f.r + 0.34, f.r + 0.46, WHITE, LIFT.mark);
    if (f.a === 'ring' && f.b.startsWith('statue')) arcBand(paint, f, f.r + 0.11, f.r + 0.23, RED, LIFT.mark);
  }
  hairBand(gutter, HAIRPIN.r - 0.06, HAIRPIN.r + GUTTER, GUTTER_COLOR, LIFT.gutter);
  hairBand(paint, HAIRPIN.r - 0.46, HAIRPIN.r - 0.34, WHITE, LIFT.mark);
  for (const [id, base, offset] of SLOW_BANDS) {
    const road = roadById(id), s = sOf(road, base, offset);
    for (let k = 0; k < 5; k++) for (const [a, b] of [[-EDGE + 0.2, -0.4], [0.4, EDGE - 0.2]]) paint.strip(road, s + k * 0.42, s + k * 0.42 + 0.14, a, b, WHITE, LIFT.mark);
  }
  for (const [id, x, z] of CROSSINGS) {
    const road = roadById(id), s = projectRoad(road, x, z).s;
    for (let o = -EDGE + 0.35; o < EDGE - 0.3; o += 0.8) paint.strip(road, s - 1.1, s + 1.1, o, o + 0.42, WHITE, LIFT.mark + 0.004);
  }
  for (const [id, end] of STOP_LINES) {
    const road = roadById(id), cut = Math.max(...[1, -1].flatMap(side => CUTS[id][side].filter(([a, b]) => end ? b > road.length - 1e-6 : a < 1e-6).map(([a, b]) => b - a)));
    if (!Number.isFinite(cut)) continue;
    // 台灣靠右行駛：往路口去的車在行進方向右側。
    const s = end ? road.length - cut - 0.9 : cut + 0.5, o = end ? 1 : -1;
    paint.strip(road, s, s + 0.4, o > 0 ? 0.25 : -(road.half - 0.55), o > 0 ? road.half - 0.55 : -0.25, WHITE, LIFT.mark);
  }
  return { marks: paint.geometry(), gutters: gutter.geometry(), quads: paint };
}

/** 「慢」字：每個字是貼著路面的長條（寬 1.3、長 2.6 公尺，順著車行方向拉長），貼圖由 map.js 畫。 */
export function slowWords() {
  const pos = [], uv = [];
  for (const [id, base, offset, dir] of SLOW_WORDS) {
    const road = roadById(id), s = sOf(road, base, offset), lane = dir * 1.45, list = samples(road, s, s + 2.6);
    for (let i = 1; i < list.length; i++) {
      const p = list[i - 1], q = list[i], v0 = (p.s - s) / 2.6, v1 = (q.s - s) / 2.6;
      // 順向（dir 1）時字的上緣在里程較大的一側；u 由駕駛的左到右。
      const v = t => dir > 0 ? t : 1 - t, u = k => dir > 0 ? k : 1 - k;
      const A = [...at(p, lane - 0.65, LIFT.mark), u(0), v(v0)], B = [...at(p, lane + 0.65, LIFT.mark), u(1), v(v0)], C = [...at(q, lane + 0.65, LIFT.mark), u(1), v(v1)], D = [...at(q, lane - 0.65, LIFT.mark), u(0), v(v1)];
      for (const t of [A, C, B, A, D, C]) { pos.push(t[0], t[1], t[2]); uv.push(t[3], t[4]); }
    }
  }
  const g = new THREE.BufferGeometry();
  for (let i = 0; i < pos.length; i += 9) {
    const area = (pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]) - (pos[i + 5] - pos[i + 2]) * (pos[i + 6] - pos[i]);
    if (area > 0) {
      for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
      const j = i / 9 * 6; for (let k = 0; k < 2; k++) [uv[j + 2 + k], uv[j + 4 + k]] = [uv[j + 4 + k], uv[j + 2 + k]];
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/* ---------- 人行道 ---------- */
/** 窄步道：每公尺一格深淺相間的磚色，兩側一條淺色收邊。 */
export function walkGeometry() {
  const paint = new Paint();
  for (const walk of WALKS) {
    const L = walk.line, half = walk.width / 2, tint = new THREE.Color(walk.color), dark = '#' + tint.clone().multiplyScalar(0.9).getHexString();
    const dir = L.slice(1).map((b, i) => { const l = Math.hypot(b.x - L[i].x, b.z - L[i].z); return { l, n: [-(b.z - L[i].z) / l, (b.x - L[i].x) / l] }; });
    const node = i => { const a = dir[Math.max(0, i - 1)].n, b = dir[Math.min(i, dir.length - 1)].n, k = 1 + a[0] * b[0] + a[1] * b[1]; return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; };
    let count = 0;
    for (let i = 1; i < L.length; i++) {
      const n = Math.max(1, Math.round(dir[i - 1].l)), na = node(i - 1), nb = node(i);
      const p = (t, o) => { const e = k => [L[k].x, L[k].z], [ax, az] = e(i - 1), [bx, bz] = e(i); return [ax + na[0] * o + (bx + nb[0] * o - ax - na[0] * o) * t, L[i].h + 0.035, az + na[1] * o + (bz + nb[1] * o - az - na[1] * o) * t]; };
      for (let k = 0; k < n; k++, count++) {
        const t0 = k / n, t1 = (k + 1) / n;
        paint.quad(p(t0, -half + 0.12), p(t0, half - 0.12), p(t1, half - 0.12), p(t1, -half + 0.12), count % 2 ? walk.color : dark);
      }
      for (const s of [-1, 1]) paint.quad(p(0, s * half), p(0, s * (half - 0.12)), p(1, s * (half - 0.12)), p(1, s * half), '#e6dcc6');
    }
  }
  const g = plain(clipToMap(paint.pos));
  // 裁切只丟圖外的格子，圖內的顏色照原順序重建。
  const c = new Paint(), color = [];
  for (let i = 0; i < paint.pos.length; i += 9) {
    const n = clipToMap(paint.pos.slice(i, i + 9)).length / 3;
    for (let k = 0; k < n; k++) color.push(...paint.col.slice(i, i + 3));
  }
  void c; g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

/* ---------- 路邊設施：路燈、反光柱、黃色欄杆 ---------- */
const POST = new THREE.BoxGeometry(1, 1, 1);
/** 去掉看不到的面：細桿沒有底面（埋在地裡），漆帶沒有頂和底，橫桿沒有兩端和底面。 */
const trimmed = (lift, keep) => {
  const g = POST.toNonIndexed(), p = g.attributes.position, n = g.attributes.normal, pos = [], nor = [];
  for (let i = 0; i < p.count; i += 3) if (keep(n.getX(i), n.getY(i))) for (let k = 0; k < 3; k++) { pos.push(p.getX(i + k), p.getY(i + k) + lift, p.getZ(i + k)); nor.push(n.getX(i + k), n.getY(i + k), n.getZ(i + k)); }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  // 和其他設施零件併在一起，屬性要齊。
  out.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return out;
};
const POLE = trimmed(0.5, (x, y) => y > -0.5), BAND = trimmed(0.5, (x, y) => Math.abs(y) < 0.5), RAIL = trimmed(0, (x, y) => Math.abs(x) < 0.5 && y > -0.5);
const LAMP_GREY = '#8d959b', FENCE = '#e2b73a';

/** 環山道外側（河谷側）的路燈位置：[里程, 左右側]；彎臂伸向路面。 */
export function lampSpots() {
  const ring = roadById('ring'), list = [], span = insideSpan(ring, 1.5);
  const statue = { x: -90.6, z: -31.4 };
  for (let s = span[0] + 6; s < span[1]; s += 21) {
    // 環山一道外側是河岸（右手邊）；環山二道外側是大草坪。
    let q = s;
    for (let k = 0; k < 24 && blocked(q); k++) q += 1;
    if (q < span[1]) list.push({ s: q, side: 1 });
  }
  function blocked(s) {
    const p = pointOn(ring, s), x = p.x - p.uz * 4.1, z = p.z + p.ux * 4.1;
    return Math.hypot(x - statue.x, z - statue.z) <= 7 || x < R.x0 + 0.6
      || roadsNear(x, z).some(o => o.road !== ring && o.d < o.road.half + 1) || CUTS.ring[1].some(([a, b]) => s > a - 2 && s < b + 2);
  }
  return list.map(({ s, side }) => { const p = pointOn(ring, s); return { x: p.x - p.uz * 4.1 * side, z: p.z + p.ux * 4.1 * side, h: p.h, ux: p.ux, uz: p.uz, side, s }; });
}

/** 黃色欄杆的路線：[路線, 起訖里程, 離中線（右手邊為正）]。照片：環山一道人行道外側、環山二道上坡彎道的谷側。 */
export function fenceRuns() {
  const ring = roadById('ring');
  return [{ road: ring, from: ring.at[23] + 4, to: ring.at[25] + 6, off: 3.75 }];
}
function fenceLine() {
  const runs = fenceRuns().map(({ road, from, to, off }) => {
    const n = Math.round((to - from) / 2.4);
    return Array.from({ length: n + 1 }, (_, i) => { const p = pointOn(road, from + (to - from) * i / n); return { x: p.x - p.uz * off, z: p.z + p.ux * off, h: p.h }; });
  });
  // 環山一道人行道靠河的一側，路口與盡頭留開口。
  const walk = WALKS[0].line.filter(p => p.x > R.x0 && p.x < -58), side = [];
  for (let i = 1; i < walk.length; i++) {
    const a = walk[i - 1], b = walk[i], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, n = Math.max(1, Math.round(l / 2.4));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) side.push({ x: a.x + (b.x - a.x) * k / n + nx * 1.25, z: a.z + (b.z - a.z) * k / n + nz * 1.25, h: 0 });
  }
  runs.push(side);
  // 北坡坡頂（九舍、十舍北側路外）整條圍起來，走到坡邊不會一路滑到環山一道。
  const top = NORTH_TOP.filter(p => p[1] > R.z0 - 5), rim = [];
  for (let i = 1; i < top.length; i++) {
    const [ax, az, ah] = top[i - 1], [bx, bz, bh] = top[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 3.6)), ox = -(bz - az) / l * 0.45, oz = (bx - ax) / l * 0.45;
    for (let k = i === 1 ? 0 : 1; k <= n; k++) rim.push({ x: ax + (bx - ax) * k / n + ox, z: Math.max(R.z0 + 0.2, az + (bz - az) * k / n + oz), h: ah + (bh - ah) * k / n });
  }
  runs.push(rim);
  return runs;
}

/** 反光柱：環山一道與人行道之間（照片 9120、9125）、環山二道大草坪側，黃黑相間。 */
export function delineators() {
  const list = [], ring = roadById('ring'), north = roadById('statue-n');
  const row = (road, from, to, step, off) => { for (let s = from; s < to; s += step) { const p = pointOn(road, s), x = p.x - p.uz * off, z = p.z + p.ux * off; if (x > R.x0 + 0.5 && x < R.x1 - 0.5) list.push({ x, z, h: p.h }); } };
  row(ring, ring.at[8] + 2, CUTS.ring[1].find(([a]) => a > ring.at[9])[0], 3, 3.45);
  row(north, 1.5, insideSpan(north)[1], 3, 3.45);
  row(ring, ring.at[26] + 4, insideSpan(ring)[1], 5, 3.6);
  return list;
}

/** 併進設施網格的零件 { geometry, color } 與碰撞 { x, z, hx, hz, th, kind }。 */
export function roadsideProps() {
  const parts = [], colliders = [];
  const pole = (x, y, z, w, h, color) => parts.push({ geometry: POLE.clone().scale(w, h, w).translate(x, y, z), color });
  for (const l of lampSpots()) {
    const yaw = -Math.atan2(l.uz, l.ux), inX = l.uz * l.side, inZ = -l.ux * l.side;
    pole(l.x, l.h, l.z, 0.16, 5.6, LAMP_GREY);
    // 燈桿下段紅黃相間的反光漆。
    for (let k = 0; k < 3; k++) parts.push({ geometry: BAND.clone().scale(0.19, 0.3, 0.19).translate(l.x, l.h + 0.5 + k * 0.3, l.z), color: k % 2 ? YELLOW : RED });
    parts.push({ geometry: RAIL.clone().scale(1.5, 0.09, 0.09).rotateY(yaw + Math.PI / 2).translate(l.x + inX * 0.72, l.h + 5.62, l.z + inZ * 0.72), color: LAMP_GREY });
    parts.push({ geometry: POST.clone().scale(0.62, 0.13, 0.28).rotateY(yaw + Math.PI / 2).translate(l.x + inX * 1.5, l.h + 5.6, l.z + inZ * 1.5), color: '#fff1c4' });
    colliders.push({ x: l.x, z: l.z, hx: 0.12, hz: 0.12, th: 0, kind: 'lamp' });
  }
  delineators().forEach(({ x, z, h }, i) => {
    pole(x, h, z, 0.13, 0.78, i % 2 ? '#f7d84a' : YELLOW);
    parts.push({ geometry: BAND.clone().scale(0.145, 0.12, 0.145).translate(x, h + 0.5, z), color: '#2b2b2b' });
  });
  for (const run of fenceLine()) {
    run.forEach((p, i) => {
      pole(p.x, p.h - 0.1, p.z, 0.07, 1.1, FENCE);
      if (!i) return;
      const q = run[i - 1], l = Math.hypot(p.x - q.x, p.z - q.z), yaw = -Math.atan2(p.z - q.z, p.x - q.x), tilt = Math.atan2(p.h - q.h, l);
      for (const y of [0.5, 0.95]) parts.push({ geometry: RAIL.clone().scale(Math.hypot(l, p.h - q.h), 0.06, 0.05).rotateZ(tilt).rotateY(yaw).translate((p.x + q.x) / 2, (p.h + q.h) / 2 + y, (p.z + q.z) / 2), color: FENCE });
      colliders.push({ x: (p.x + q.x) / 2, z: (p.z + q.z) / 2, hx: l / 2, hz: 0.06, th: yaw, kind: 'ring-rail' });
    });
  }
  return { parts, colliders };
}
