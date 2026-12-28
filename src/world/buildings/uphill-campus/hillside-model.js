/** 山坡的網格、坡道路面、欄杆與碰撞（純幾何，可在 Node 測試）。 */
import * as THREE from 'three';
import { R, STAIRS } from './layout.js';
import { FOOT, HILL_ROADS, PAD, HAIRPIN, HILL_GRID, ROAD_HALF, bankAt, hillNode, hillVertex, hillRoadAt, inHill, projectLine, HILL_SIDE, STONE, stairJoints } from './hillside.js';
import { heightAt, landscapeAt, stairHeight } from './terrain.js';
import { pointOn, roadById } from './roads.js';
import { roadsideProps } from './road-model.js';
import { GROVE_SHAPES, inGrove } from './groves.js';
import { BANK, LAWN, NORTH_TOP, RING_S, SHOULDER, bankHeight, lawnField, northField } from './slopes.js';

/** 草地、大草坪、坡腳青苔、林下。 */
export const GRASS = '#76b34c', LAWN_GREEN = '#82c74a', MOSS = '#74805a', LITTER = '#5c9044';

/** 草地網格：任一角落在山坡內就畫，範圍外的角落吸附到邊界線；整格都在路面下的格子省略。 */
function grassGeometry() {
  const { x0, z0, step } = HILL_GRID, positions = [], normals = [], colors = [];
  // 照片 9126 到 9132：擋土牆上方是一段噴漿坡面，再往上才是草坡。2026-12-28：依實拍坡面長滿青苔和樹，
  // 改成灰綠色，並往上漸層成草地色，不再是一格一格的灰白鋸齒。
  const open = new THREE.Color(GRASS), shade = new THREE.Color(LITTER), moss = new THREE.Color(MOSS), mixed = new THREE.Color();
  const tint = ([x, y, z]) => {
    const grassColor = inGrove(x, z) ? shade : open;
    if (y < 0.05) return grassColor;
    const d = projectLine(x, z, FOOT).d, t = Math.max(0, Math.min(1, (d - 2.5) / 6));
    return mixed.copy(moss).lerp(grassColor, t * t * (3 - 2 * t));
  };
  // 法線取周圍網格點的坡度，草坡明暗連續，不會一格一格地深淺交錯。
  const normal = (a, b) => {
    const nx = -(hillNode(a + 1, b) - hillNode(a - 1, b)) / (2 * step), nz = -(hillNode(a, b + 1) - hillNode(a, b - 1)) / (2 * step);
    const l = Math.hypot(nx, 1, nz);
    return [nx / l, 1 / l, nz / l];
  };
  const nx = Math.round((HILL_GRID.x1 - x0) / step), nz = Math.round((HILL_GRID.z1 - z0) / step);
  // 環山二道以南高度只沿路線變化，2×2 格併成一格，省下手機的三角形預算。
  const ring = HILL_ROADS.find(r => r.id === 'ring2');
  const south = (i, j) => { const x = x0 + i * step, z = z0 + j * step, p = projectLine(x, z, ring.pts);
    return p.side > 0 && p.d > ROAD_HALF + 2 && inHill(x, z); };
  const merged = new Set();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (merged.has(`${i},${j}`)) continue;
    let size = 1;
    if (i % 2 === 0 && j % 2 === 0 && i + 2 <= nx && j + 2 <= nz
      && [0, 1, 2].every(a => [0, 1, 2].every(b => south(i + a, j + b)))) {
      size = 2; ['1,0', '0,1', '1,1'].forEach(k => { const [a, b] = k.split(','); merged.add(`${i + +a},${j + +b}`); });
    }
    const spots = [[i, j], [i + size, j], [i + size, j + size], [i, j + size]], corners = spots.map(([a, b]) => [x0 + a * step, z0 + b * step]);
    if (!corners.some(([x, z]) => inHill(x, z))) continue;
    if (corners.every(([x, z]) => underRoad(x, z) || underStair(x, z))) continue;
    const put = (...faces) => { for (const [a, b] of faces) { const v = hillVertex(a, b), c = tint(v); positions.push(...v); normals.push(...normal(a, b)); colors.push(c.r, c.g, c.b); } };
    // 大格邊上的中點若不在直線上，旁邊的小格會用到它：這時從中心鋪成扇形，兩邊接得起來，不露細縫。
    const ringOf = size === 1 ? spots : spots.flatMap((p, k) => {
      const q = spots[(k + 1) % 4], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      return Math.abs(hillNode(...m) - (hillNode(...p) + hillNode(...q)) / 2) > 0.004 ? [p, m] : [p];
    });
    if (ringOf.length === 4) put(spots[0], spots[2], spots[1], spots[0], spots[3], spots[2]);
    else ringOf.forEach((p, k) => put([i + 1, j + 1], ringOf[(k + 1) % ringOf.length], p));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

/** 整格都在好漢坡踏面底下的草地不畫（踏面蓋住，省三角形）。 */
function underStair(x, z) {
  return STAIRS.some(s => (s.id === 'haohanpo' || s.id === 'haohanpo-east') && projectLine(x, z, s.path).d < s.width / 2 - 0.3);
}

function underRoad(x, z) {
  if (Math.hypot(x - HAIRPIN.x, z - HAIRPIN.z) < HAIRPIN.r - 1.8) return true;
  return HILL_ROADS.some(r => projectLine(x, z, r.pts).d < ROAD_HALF - 0.5);
}

/** 坡地三角形合成網格：同一個位置的頂點共用平均法線，明暗連續；tint 依頂點給顏色。 */
function fieldGeometry(field, tint) {
  const key = p => `${p[0].toFixed(2)},${p[2].toFixed(2)}`, normals = new Map(), n = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  for (const [a, b, c] of field.tris) {
    u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); v.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); n.crossVectors(u, v);
    for (const p of [a, b, c]) { const k = key(p), m = normals.get(k) ?? normals.set(k, new THREE.Vector3()).get(k); m.add(n); }
  }
  for (const m of normals.values()) m.normalize();
  const pos = [], nor = [], col = [];
  for (const t of field.tris) for (const p of t) { const m = normals.get(key(p)), c = tint(p); pos.push(...p); nor.push(m.x, m.y, m.z); col.push(c.r, c.g, c.b); }
  return colored(pos, nor, col);
}
function colored(pos, nor, col) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const ring = roadById('ring');
/** 環山道沿線的草地條：里程 s0 到 s1、離中線 o 的幾排，高度由 height(里程點, 離中線) 給。 */
function ringStrip(s0, s1, step, offsets, height, hex) {
  const pos = [], nor = [], col = [], c = new THREE.Color(hex), n = Math.ceil((s1 - s0) / step), rows = [];
  for (let i = 0; i <= n; i++) { const p = pointOn(ring, s0 + (s1 - s0) * i / n); rows.push(offsets.map(o => [p.x - p.uz * o, height(p, o), p.z + p.ux * o])); }
  for (let i = 1; i <= n; i++) for (let j = 1; j < offsets.length; j++) {
    const [a, b, d, e] = [rows[i - 1][j - 1], rows[i][j - 1], rows[i][j], rows[i - 1][j]];
    // 由北往南排（offset 由負到正），俯視逆時針，法線朝上。
    for (const p of [a, d, b, a, e, d]) { pos.push(...p); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); }
  }
  return colored(pos, nor, col);
}

/**
 * 交界線右手邊 half、左手邊 left 公尺的草帶，低於地面 1.5 公分，只在小缺口處看得到；outer 是右手邊外側的高度（預設同高）。
 * 階梯、路口穿過交界線的地方地面比較低，那一段不鋪，草帶不會懸在階梯上面。
 */
function seamStrip(line, { outer = null, half = 0.4, left = half } = {}) {
  const pos = [], nor = [], col = [], c = new THREE.Color(GRASS);
  for (let i = 1; i < line.length; i++) {
    const [ax, az, ah] = line[i - 1], [bx, bz, bh] = line[i], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, nx = -uz * half, nz = ux * half, k0 = left / half;
    const n = Math.ceil(l / 0.5), covered = k => { const s = (k + 0.5) / n, h = ah + (bh - ah) * s; return outer !== null || [-0.5, 0.5].every(o => heightAt(ax + ux * l * s - uz * o, az + uz * l * s + ux * o) > h - 0.75); };
    for (let k = 0; k < n; k++) {
      if (!covered(k)) continue;
      let e = k + 1; while (e < n && covered(e)) e++;
      const [p, q] = [k / n, e / n].map(t => [ax + (bx - ax) * t, ah + (bh - ah) * t - 0.015, az + (bz - az) * t]), far = outer === null ? null : outer - 0.015;
      const A = [p[0] + nx, far ?? p[1], p[2] + nz], B = [p[0] - nx * k0, p[1], p[2] - nz * k0], C = [q[0] - nx * k0, q[1], q[2] - nz * k0], D = [q[0] + nx, far ?? q[1], q[2] + nz];
      for (const v of [A, C, B, A, D, C]) { pos.push(...v); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); }
      k = e;
    }
  }
  return colored(pos, nor, col);
}

/** 平台上林地範圍的深色草地：比平台高 1.2 公分、比路面低；山坡與草坪的林地直接用頂點色。 */
function underwood() {
  const pos = [], nor = [], col = [], c = new THREE.Color(LITTER);
  for (const poly of GROVE_SHAPES) {
    const h = platformAt(poly);
    if (h === null) continue;
    for (const f of THREE.ShapeUtils.triangulateShape(poly.map(([x, z]) => new THREE.Vector2(x, -z)), [])) for (const i of f) { pos.push(poly[i][0], h + 0.012, poly[i][1]); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); }
  }
  for (let i = 0; i < pos.length; i += 9) {
    const area = (pos[i + 3] - pos[i]) * (pos[i + 8] - pos[i + 2]) - (pos[i + 5] - pos[i + 2]) * (pos[i + 6] - pos[i]);
    if (area > 0) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]];
  }
  return colored(pos, nor, col);
}
/** 整塊都在同一層平台上時回傳高度，跨到坡地回傳 null。 */
function platformAt(poly) {
  const hs = poly.map(([x, z]) => landscapeAt(x, z)?.kind === 'hillside' && !landscapeAt(x, z).road ? null : heightAt(x, z)).filter(h => h === null || [0, 12, 15].includes(h));
  return hs.length && hs.every(h => h !== null && h === hs[0]) ? hs[0] : null;
}

/** 山坡、北坡、大草坪與環山二道牆頂的草地。 */
export function hillsideGeometry() {
  const lawn = new THREE.Color(LAWN_GREEN), grass = new THREE.Color(GRASS), litter = new THREE.Color(LITTER), mixed = new THREE.Color();
  // 大草坪越靠丘頂越亮；北坡在樹下，用落葉較多的深一階草色。
  const lawnTint = ([x, , z]) => inGrove(x, z) ? litter : mixed.copy(grass).lerp(lawn, Math.max(0, Math.min(1, 1.5 - 1.2 * Math.hypot((x - LAWN.x) / LAWN.rx, (z - LAWN.z) / LAWN.rz))));
  // 牆頂平台往後鋪到 BANK.reach，最後兩公分垂直收進山坡裡。
  const top = (p, o) => p.h + bankHeight(p.s) - BANK.drop * (-o - BANK.face);
  const bank = ringStrip(BANK.from, BANK.to, 1.6, [-(BANK.face + BANK.reach + 0.02), -(BANK.face + BANK.reach), -(BANK.face + 2.4), -(BANK.face + 0.1)],
    (p, o) => o < -(BANK.face + BANK.reach + 0.01) ? p.h - 0.4 : top(p, o), LITTER);
  const shoulder = ringStrip(RING_S.level2, RING_S.end, 5, [-(SHOULDER + 0.4), -ROAD_HALF + 0.1], p => p.h - 0.01, GRASS);
  // 平台以 0.25 公尺小格建模，和斜的交界線之間有鋸齒小缺口；沿交界線鋪一條同色草帶蓋住。
  const seams = [...PAD.map(line => line.map(([x, z]) => [x, z, 12])), [[-4.5, 51.3, 12], [-4.5, R.z1, 12]]].map(line => seamStrip(line));
  seams.push(seamStrip(NORTH_TOP, { left: 0.05 }));
  // 坡腳牆南端矮到不長牆的那一段，和環山二道東段牆收掉之後：斜斜的草邊接起高低兩側。
  const low = FOOT.findIndex(p => p[2] < 1);
  seams.push(seamStrip(FOOT.slice(low), { outer: 0 }));
  seams.push(ringStrip(RING_S.end - 30, RING_S.end, 3, [-(SHOULDER + 0.5), -(SHOULDER + 0.1), -ROAD_HALF], (p, o) => o < -ROAD_HALF - 0.1 ? 14.99 : p.h, GRASS));
  return { grass: [grassGeometry(), fieldGeometry(lawnField, lawnTint), shoulder, fieldGeometry(northField, () => litter), bank, ...seams, underwood()] };
}

/** 偏移後的折線，回傳每公尺取樣點與該點地面高度。 */
function along(pts, offset, height, step = 2) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    const n = Math.max(1, Math.round(l / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const t = k / n, x = a[0] + dx * t - dz / l * offset, z = a[1] + dz * t + dx / l * offset;
      out.push({ x, z, y: height(a, b, t) });
    }
  }
  return out;
}

/**
 * 欄杆清單（每段兩根柱之間）：
 * - 五六舍往西下坡路的外側（觀景步道邊，照片 9127 到 9132 坡頂的欄杆）。
 * - 好漢坡外側木色扶手（照片 9108 到 9115）。
 * - 髮夾彎外側白色欄杆（照片 9088、9089）。
 */
export function hillRails() {
  const rails = [];
  const west = roadById('west');
  const top = STAIRS.find(s => s.id === 'haohanpo'), from = west.at[4] + 1.5, count = Math.round((west.length - from) / 2);
  // 五六舍往西下坡路的外側（右手邊），每兩公尺一段，沿圓弧走。
  const roadRail = Array.from({ length: count + 1 }, (_, i) => { const p = pointOn(west, from + (west.length - from) * i / count); return { x: p.x - p.uz * 3.5, z: p.z + p.ux * 3.5, y: p.h }; });
  for (let i = 1; i < roadRail.length; i++) {
    const p = roadRail[i - 1], q = roadRail[i], m = { x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 };
    // 好漢坡頂與髮夾彎留出路口。
    if (projectLine(m.x, m.z, top.path).d < top.width / 2 + 1) continue;
    if (Math.hypot(m.x - HAIRPIN.x, m.z - HAIRPIN.z) < HAIRPIN.railR + 1.6) continue;
    rails.push({ a: p, b: q, color: '#c4cdcf', kind: 'road' });
  }
  for (const stair of STAIRS.filter(s => s.id === 'haohanpo' || s.id === 'haohanpo-east')) {
    const hill = HILL_SIDE[stair.id];
    for (let i = 1; i < stair.path.length; i++) {
      const seg = [stair.path[i - 1], stair.path[i]], base = stair.path.slice(0, i - 1)
        .reduce((s, p, k) => s + Math.hypot(stair.path[k + 1][0] - p[0], stair.path[k + 1][1] - p[1]), 0);
      const l = Math.hypot(seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]);
      // 外側（不靠山）那一邊：右手邊符號的相反。
      const pts = along(seg, -hill[i - 1] * (stair.width / 2 + 0.08), (a, b, t) => stairHeight(stair, base + t * l), 1.6);
      for (let k = 1; k < pts.length; k++) {
        const p = pts[k - 1], q = pts[k];
        if (!inHill((p.x + q.x) / 2, (p.z + q.z) / 2)) continue;
        // 兩支線交會處不擋路。
        const other = STAIRS.find(s => s.id !== stair.id && (s.id === 'haohanpo' || s.id === 'haohanpo-east'));
        if (projectLine((p.x + q.x) / 2, (p.z + q.z) / 2, other.path).d < other.width / 2 + 0.6) continue;
        rails.push({ a: p, b: q, color: '#8a5a3c', kind: 'stair' });
      }
    }
  }
  const [a0, a1] = HAIRPIN.arc, n = 12;
  for (let k = 0; k < n; k++) {
    const p = a0 + (a1 - a0) * k / n, q = a0 + (a1 - a0) * (k + 1) / n;
    const at = t => ({ x: HAIRPIN.x + Math.cos(t) * HAIRPIN.railR, z: HAIRPIN.z + Math.sin(t) * HAIRPIN.railR, y: HAIRPIN.h });
    rails.push({ a: at(p), b: at(q), color: '#eef0ee', kind: 'hairpin' });
  }
  return rails;
}

/**
 * 好漢坡踏面（照片 9108 到 9115）：每一階、每個休息平台各是一整塊沿路線方向的踏板，
 * 轉角補一塊方形平台；取代 0.25 公尺小格拼出的鋸齒邊。踏板往下延伸到兩側地面以下。
 * 回傳 { x, z, y（中心）, length（沿路線）, width, height, rot }。
 */
export function stairBoxes(ids = Object.keys(HILL_SIDE)) {
  const boxes = [];
  for (const stair of STAIRS.filter(s => ids.includes(s.id))) {
    let base = 0;
    const lengths = stair.path.slice(1).map((b, i) => Math.hypot(b[0] - stair.path[i][0], b[1] - stair.path[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    for (let i = 1; i < stair.path.length; i++) {
      const a = stair.path[i - 1], b = stair.path[i], l = lengths[i - 1];
      const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, rot = -Math.atan2(uz, ux);
      const push = (s0, s1, h) => {
        // 跨過轉角的那一階被切成碎片，碎片落在轉角平台範圍內，由平台蓋住。
        const atJoint = (s0 <= 1e-9 && i > 1) || (s1 >= l - 1e-9 && i < stair.path.length - 1);
        if (s1 - s0 < 0.4 && atJoint) return;
        // 好漢坡頂落在柏油路面上的部分由路面蓋住，只留到路邊再多 0.3 公尺。
        const onRoad = s => hillRoadAt(a[0] + ux * s, a[1] + uz * s) !== null;
        if (onRoad(s1)) { let e = s1; while (e > s0 && onRoad(e)) e -= 0.1; if (e <= s0 && onRoad(s0)) return; s1 = Math.min(s1, e + 0.4); }
        const m = (s0 + s1) / 2, x = a[0] + ux * m, z = a[1] + uz * m;
        const sideGround = [1, -1].map(k => heightAt(x - uz * k * (stair.width / 2 + 0.4), z + ux * k * (stair.width / 2 + 0.4)));
        const bottom = Math.min(h - 0.3, ...sideGround) - 0.3;
        boxes.push({ x, z, y: (h + bottom) / 2, length: s1 - s0 + 0.02, width: stair.width, height: h - bottom, rot });
      };
      let s0 = 0, h0 = stairHeight(stair, base);
      for (let s = 0.02; s <= l + 1e-9; s += 0.02) {
        const h = stairHeight(stair, Math.min(total, base + s));
        if (Math.abs(h - h0) > 1e-9) { push(s0, s, h0); s0 = s; h0 = h; }
      }
      push(s0, l, h0);
      base += l;
    }
  }
  // 轉角平台：取兩段方向的角平分線擺正，高度取轉角處的踏面高度（stairJoints 與地面查詢共用）。
  if (ids.includes('haohanpo')) for (const j of stairJoints()) {
    if (hillRoadAt(j.x, j.z) !== null) continue;
    const bottom = Math.min(j.h - 0.3, heightAt(j.x + j.uz * 2.2, j.z - j.ux * 2.2), heightAt(j.x - j.uz * 2.2, j.z + j.ux * 2.2)) - 0.3;
    boxes.push({ x: j.x, z: j.z, y: (j.h + bottom) / 2, length: j.size, width: j.size, height: j.h - bottom, rot: -Math.atan2(j.uz, j.ux) });
  }
  return boxes;
}

/**
 * 好漢坡靠山側的石砌擋土牆（照片 9109、9110、9113）：沿踏面外緣每段一塊，
 * 牆腳埋到踏面下、牆頂比踏面高 STONE.h，和山坡網格的隆起接在一起。
 */
export function stoneWalls() {
  const pieces = [];
  for (const stair of STAIRS.filter(s => HILL_SIDE[s.id])) {
    const other = STAIRS.find(s => s !== stair && HILL_SIDE[s.id]);
    let base = 0;
    for (let i = 1; i < stair.path.length; i++) {
      const a = stair.path[i - 1], b = stair.path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const side = HILL_SIDE[stair.id][i - 1], off = stair.width / 2 + 0.2;
      const nx = -(b[1] - a[1]) / l * side, nz = (b[0] - a[0]) / l * side, n = Math.max(1, Math.round(l));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, at = t => ({ x: a[0] + (b[0] - a[0]) * t + nx * off, z: a[1] + (b[1] - a[1]) * t + nz * off });
        const p = at(t0), q = at(t1), m = at((t0 + t1) / 2);
        if (!inHill(m.x, m.z)) continue;
        // 兩支線交會處與路面留出開口。
        if (projectLine(m.x, m.z, other.path).d < other.width / 2 + 0.6 || hillRoadAt(m.x, m.z) !== null) continue;
        // 折返處：牆不能伸進同一座樓梯其他段的走道。
        if (stair.path.slice(1).some((c, j) => j !== i - 1 && projectLine(m.x, m.z, [stair.path[j], c]).d < stair.width / 2 + 0.6)) continue;
        // 牆頂沿整段坡度連續升高（踏面高度在段落兩端之間線性內插），不跟著每一階起伏。
        const top = t => stairHeight(stair, base) + (stairHeight(stair, base + l) - stairHeight(stair, base)) * t + STONE.h;
        const h0 = stairHeight(stair, base + t0 * l), h1 = stairHeight(stair, base + t1 * l);
        pieces.push({ a: p, b: q, low: Math.min(h0, h1) - 0.3, high: Math.max(top(t0), top(t1)), top0: top(t0), top1: top(t1) });
      }
      base += l;
    }
  }
  return pieces;
}

function beam(a, b, ya, yb, t) {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz);
  const g = new THREE.BoxGeometry(Math.hypot(l, yb - ya), t, t);
  g.rotateZ(Math.atan2(yb - ya, l)).rotateY(-Math.atan2(dz, dx)).translate((a.x + b.x) / 2, (ya + yb) / 2, (a.z + b.z) / 2);
  return g;
}

/**
 * 環山道的路邊設施：路燈、反光柱、黃色欄杆（road-model.js），加上照片 9131、9132 擋土牆邊的路邊停車。
 * 標線在 road-model.js 的 roadMarks()，跟路面沿同一條圓弧中線。
 */
export function ringRoadProps() {
  const { parts, colliders } = roadsideProps();
  const cars = ['#f2f2ee', '#3b3f46', '#c5c9cc', '#8a9096', '#f2f2ee'], from = ring.at[12] + 9;
  cars.forEach((color, n) => {
    const p = pointOn(ring, from + n * 6), o = -1.95, x = p.x - p.uz * o, z = p.z + p.ux * o, rot = -Math.atan2(p.uz, p.ux);
    parts.push({ geometry: new THREE.BoxGeometry(4.2, 0.75, 1.75).rotateY(rot).translate(x, 0.55, z), color });
    parts.push({ geometry: new THREE.BoxGeometry(2.2, 0.6, 1.55).rotateY(rot).translate(x, 1.2, z), color: '#2f3a48' });
    colliders.push({ x, z, hx: 2.1, hz: 0.88, th: rot, kind: 'car' });
  });
  return { parts, colliders };
}

/**
 * 好漢坡下端穿過坡腳擋土牆的開口：自動牆在通路兩側各留 1.8 公尺，比踏板寬，會看到坡面底下的空洞。
 * 沿坡腳線把踏板以外的部分補上牆面 [a, b, 高度]。
 */
export function footInfill() {
  const stairs = STAIRS.filter(s => HILL_SIDE[s.id]).map(s => s.path), faces = [];
  const [a, b] = [FOOT[0], FOOT[1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), at = s => [a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l];
  let from = null;
  for (let s = 0; s <= l + 0.05; s += 0.1) {
    const p = at(Math.min(l, s)), d = Math.min(...stairs.map(path => projectLine(...p, path).d)), open = d > 1.55 && d < 2.6;
    if (open) from ??= s;
    if (from !== null && (!open || s + 0.1 > l)) { faces.push([at(from), at(s), Math.min(a[2], b[2])]); from = null; }
  }
  return faces;
}

/** 安九往十舍的樓梯兩側矮牆：頂面順著踏階，切進擋土牆的那一段高到第三層地面。每側幾個節點，畫面與碰撞共用。 */
export function anjiuStairWalls() {
  const stair = STAIRS.find(s => s.id === 'anjiu-east'), [a, b] = stair.path, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
  return [-1, 1].map(side => Array.from({ length: 9 }, (_, i) => {
    const s = l * i / 8, x = a[0] + ux * s - uz * side * 1.37, z = a[1] + uz * s + ux * side * 1.37;
    const ground = heightAt(x - uz * side * 0.7, z + ux * side * 0.7), step = stair.from + (stair.to - stair.from) * Math.min(1, s / 8);
    return { x, z, low: 12, high: Math.max(step + 0.55, ground + 0.25) };
  }));
}

/** 欄杆與髮夾彎黃黑路緣，交給 ramp-details 併入同一份有頂點顏色的設施網格。 */
export function hillProps() {
  const parts = [];
  hillRails().forEach(({ a, b, color, kind }, i) => {
    for (const h of kind === 'stair' ? [0.95] : [0.5, 1]) parts.push({ geometry: beam(a, b, a.y + h, b.y + h, kind === 'stair' ? 0.09 : 0.05), color });
    // 柱子隔段一根（約 3 到 4 公尺），橫桿仍連續。
    if (i % 2 === 0) parts.push({ geometry: new THREE.BoxGeometry(0.08, 1, 0.08).translate(a.x, a.y + 0.5, a.z), color });
  });
  for (const { a, b, low, top0, top1 } of stoneWalls()) {
    const l = Math.hypot(b.x - a.x, b.z - a.z), g = new THREE.BoxGeometry(l + 0.05, 1, 0.45), v = g.attributes.position;
    // 頂面兩端各取自己的牆頂高度，底面埋到踏面下，相鄰兩塊接成一道連續斜牆。
    for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) > 0 ? (v.getX(i) < 0 ? top0 : top1) : low);
    g.computeVertexNormals();
    parts.push({ geometry: g.rotateY(-Math.atan2(b.z - a.z, b.x - a.x)).translate((a.x + b.x) / 2, 0, (a.z + b.z) / 2), color: '#857b6c' });
  }
  parts.push(...ringRoadProps().parts);
  const [a0, a1] = HAIRPIN.arc, n = 16;
  for (let k = 0; k < n; k++) {
    const t = a0 + (a1 - a0) * (k + 0.5) / n, len = (a1 - a0) / n * 6.62;
    parts.push({ geometry: new THREE.BoxGeometry(len, 0.25, 0.25).rotateY(-t - Math.PI / 2)
      .translate(HAIRPIN.x + Math.cos(t) * 6.65, HAIRPIN.h + 0.125, HAIRPIN.z + Math.sin(t) * 6.65),
    color: k % 2 ? '#2b2b2b' : '#f2c230' });
  }
  return parts;
}

export function hillColliders() {
  const stone = stoneWalls().map(({ a, b }) => ({ a, b, kind: 'stone' }));
  for (const side of anjiuStairWalls()) stone.push({ a: side[0], b: side.at(-1), kind: 'anjiu-wall' });
  const ring = ringRoadProps().colliders.map(c => ({ kind: 'hill-rail', rail: c.kind, obb: true, cx: c.x, cz: c.z, hx: c.hx, hz: c.hz,
    th: c.th, cs: Math.cos(c.th), sn: Math.sin(c.th) }));
  return [...ring, ...[...hillRails(), ...stone].map(({ a, b, kind }) => {
    const th = -Math.atan2(b.z - a.z, b.x - a.x);
    return { kind: 'hill-rail', rail: kind, obb: true, cx: (a.x + b.x) / 2, cz: (a.z + b.z) / 2,
      hx: Math.hypot(b.x - a.x, b.z - a.z) / 2, hz: kind === 'stone' ? 0.25 : kind === 'anjiu-wall' ? 0.2 : 0.06, th, cs: Math.cos(th), sn: Math.sin(th) };
  })];
}
