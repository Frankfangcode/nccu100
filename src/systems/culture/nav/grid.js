/**
 * 帶路用的格子地圖：把一個場景的碰撞體一次畫進 0.5 公尺的格子。
 *
 * 每個碰撞體只塗自己外擴玩家半徑後蓋到的格子，一列一列算出左右端點再整段塗滿，總成本跟碰撞體的面積成正比。
 * 0.5 公尺是刻意選的：半徑 0.4 的圓至少蓋得到一個格子中心（0.5 ÷ √2 < 0.4），再細的柱子也不會漏掉。
 * 要問地面高度、房間規則的格子先不問，搜尋第一次碰到時才問（open），問過就記在格子裡。
 *
 * 純計算，沒有 DOM 也沒有 three，可以在 Node 測試（scripts/culture-nav.test.mjs）。
 */
export const CELL = 0.5;
/** 一格 16 位元：靠牆或太斜、車道（走得過，但代價高一點）、擋住、問過了可以走；第 4 位以上是碰撞體 top 的編號 */
export const NEAR = 1, LANE = 2, WALL = 4, OPEN = 8;
const TOP = 4, MARGIN = 0.4, STEEP = 0.4, EPS = 1e-6;

/* ---------- 形狀在某一列佔的範圍 ---------- */
let lo = 0, hi = 0;   // span() 的結果，不配置新物件
/** 把 lo～hi 再縮到 |k × x + b| ≤ half 的範圍 */
function clip(k, b, half) {
  if (Math.abs(k) < 1e-9) { if (Math.abs(b) > half) hi = -Infinity; return; }
  const p = (-half - b) / k, q = (half - b) / k;
  lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q));
}
/** 形狀 c 外擴 r 之後，在 z 這一列佔住的 x 範圍（跟 core/collision.js 的 pushShape 同一套幾何，角是圓的） */
function span(c, r, z) {
  if (c.c) {
    const d = z - c.z, half = Math.sqrt(Math.max(0, (c.r + r) ** 2 - d * d));
    lo = c.x - half; hi = c.x + half; return half > 0;
  }
  if (!c.obb) {
    const d = Math.max(c.z0 - z, z - c.z1, 0); if (d >= r) return false;
    const more = Math.sqrt(r * r - d * d); lo = c.x0 - more; hi = c.x1 + more; return true;
  }
  // 旋轉方塊：兩個方向各加長的長方形，加上四個圓角，取最左與最右
  const dz = z - c.cz; let left = Infinity, right = -Infinity;
  const take = () => { if (lo <= hi) { left = Math.min(left, lo); right = Math.max(right, hi); } };
  lo = -Infinity; hi = Infinity; clip(c.cs, -dz * c.sn, c.hx + r); clip(c.sn, dz * c.cs, c.hz); take();
  lo = -Infinity; hi = Infinity; clip(c.cs, -dz * c.sn, c.hx); clip(c.sn, dz * c.cs, c.hz + r); take();
  for (let k = 0; k < 4; k++) {
    const a = k & 1 ? c.hx : -c.hx, b = k & 2 ? c.hz : -c.hz, x = a * c.cs + b * c.sn, d = dz + a * c.sn - b * c.cs, q = r * r - d * d;
    if (q > 0) { lo = x - Math.sqrt(q); hi = x + Math.sqrt(q); take(); }
  }
  lo = c.cx + left; hi = c.cx + right; return left <= right;
}
/** 形狀的 z 方向：中心與半長 */
const middle = c => (c.c ? c.z : c.obb ? c.cz : (c.z0 + c.z1) / 2);
const depth = c => (c.c ? c.r : c.obb ? Math.abs(c.hx * c.sn) + Math.abs(c.hz * c.cs) : (c.z1 - c.z0) / 2);

/**
 * @param {object} o
 * @param {{x0:number,x1:number,z0:number,z1:number}} o.bounds 場景範圍
 * @param {object[]} o.colliders 碰撞體：方塊、圓、旋轉方塊（core/collision.js 的格式）
 * @param {number} [o.radius]    玩家半徑
 * @param {{pts:number[][],half:number}[]} [o.lanes] 車道中心線與半寬
 * @param {{x:number,z:number,r:number}[]} [o.avoid] 不能踩進去的圓，例如走到就換場景的橋頭
 * @param {(x:number,z:number)=>number} [o.ground]    地面高度
 * @param {(x:number,z:number,y:number)=>boolean} [o.valid] 場景自己的規則：能不能站在這裡
 * @param {number} [o.climb] 相鄰兩格最多差多少公尺；0 表示這個場景不管高低差
 */
export function createGrid({ bounds, colliders, radius = 0.4, lanes = [], avoid = [], ground = () => 0, valid = null, climb = 0 }) {
  const x0 = bounds.x0 - CELL, z0 = bounds.z0 - CELL;   // 外圍多一圈牆，搜尋時不用檢查邊界
  const w = Math.ceil((bounds.x1 - bounds.x0) / CELL) + 3, h = Math.ceil((bounds.z1 - bounds.z0) / CELL) + 3;
  const cells = new Uint16Array(w * h), heights = climb ? new Int16Array(w * h) : null;   // 高度單位是公分
  cells.fill(WALL, 0, w); cells.fill(WALL, w * (h - 1));
  for (let c = 0; c < cells.length; c += w) cells[c] = cells[c + w - 1] = WALL;

  // top 由低到高編號：一格被好幾個蓋到時，留編號最大的就是最高的
  const tops = [...new Set(colliders.map(c => c.top).filter(Number.isFinite))].sort((a, b) => a - b), rank = new Map(tops.map((t, i) => [t, (i + 1) << TOP]));
  const road = lanes.flatMap(({ pts, half }) => pts.slice(1).map(([x, z], i) => {
    const [a, b] = pts[i], len = Math.hypot(x - a, z - b) || 1;
    return { half, shape: { obb: true, cx: (a + x) / 2, cz: (b + z) / 2, hx: len / 2, hz: 0, cs: (x - a) / len, sn: (b - z) / len } };
  }));
  const total = colliders.length + road.length + avoid.length; let next = 0;

  /** 逐列畫一個形狀：外擴 r 以內擋住，再往外 margin 公尺算靠牆；tag 是 top 的編號，搜尋碰到時才決定擋不擋 */
  function draw(c, r, margin, tag = 0) {
    const mid = middle(c), half = depth(c) + r + margin, last = Math.min(h - 2, Math.floor((mid + half - z0) / CELL));
    for (let j = Math.max(1, Math.ceil((mid - half - z0) / CELL)); j <= last; j++) {
      const z = z0 + j * CELL, row = j * w; if (!span(c, r + margin, z)) continue;
      const a = row + left(), d = row + right(), solid = span(c, r, z), b = solid ? row + left() : d + 1, e = solid ? row + right() : d;
      for (let k = a; k < b && k <= d; k++) cells[k] |= NEAR;
      for (let k = e + 1; k <= d; k++) cells[k] |= NEAR;
      if (!tag) cells.fill(WALL, b, e + 1); else for (let k = b; k <= e; k++) if (cells[k] >> TOP << TOP < tag) cells[k] = cells[k] & 15 | tag;
    }
  }
  const left = () => Math.max(1, Math.ceil((lo - x0) / CELL)), right = () => Math.min(w - 2, Math.floor((hi - x0) / CELL));
  function drawLane({ shape, half }) {
    const reach = depth(shape) + half, last = Math.min(h - 2, Math.floor((shape.cz + reach - z0) / CELL));
    for (let j = Math.max(1, Math.ceil((shape.cz - reach - z0) / CELL)); j <= last; j++)
      if (span(shape, half, z0 + j * CELL)) for (let k = j * w + left(), end = j * w + right(); k <= end; k++) cells[k] |= LANE;
  }
  /** 再畫 n 個形狀；全部畫完回傳 true */
  function paint(n) {
    for (; n > 0 && next < total; n--, next++) {
      const c = colliders[next], lane = road[next - colliders.length];
      if (c) draw(c, radius - EPS, MARGIN, rank.get(c.top));
      else if (lane) drawLane(lane);
      else { const p = avoid[next - colliders.length - road.length]; draw({ c: true, x: p.x, z: p.z, r: p.r }, EPS, 0); }
    }
    return next >= total;
  }

  const xOf = c => x0 + c % w * CELL, zOf = c => z0 + Math.floor(c / w) * CELL;
  /** 第一次碰到這一格：問高度與場景規則，把答案記下來。山坡上太斜的地方也算不好走，平的路優先 */
  function look(c) {
    const v = cells[c], x = xOf(c), z = zOf(c), y = v >> TOP || heights ? ground(x, z) : 0; let soft = 0;
    if ((v >> TOP && y < tops[(v >> TOP) - 1]) || (valid && !valid(x, z, y))) { cells[c] = v | WALL; return false; }
    if (heights) { heights[c] = Math.round(y * 100); if (Math.hypot(ground(x + CELL, z) - y, ground(x, z + CELL) - y) > STEEP * CELL) soft = NEAR; }
    cells[c] = v | OPEN | soft; return true;
  }
  /** 這一格能不能站 */
  const open = c => { const v = cells[c]; return !(v & WALL) && ((v & OPEN) !== 0 || look(c)); };
  /** 相鄰兩格的高低差走不走得過去；d 是距離（1 或 1.4 格） */
  const level = heights ? (a, b, d) => Math.abs(heights[a] - heights[b]) <= climb * 100 * d : () => true;
  /** 座標所在的格子；超出範圍是 -1 */
  const at = (x, z) => { const i = Math.round((x - x0) / CELL), j = Math.round((z - z0) / CELL); return i > 0 && j > 0 && i < w - 1 && j < h - 1 ? j * w + i : -1; };
  /** 離這個點最近、能站的格子；reach 公尺內都沒有就是 -1 */
  function nearest(x, z, reach) {
    const home = at(x, z); if (home < 0) return -1;
    let best = -1, near = reach; const n = Math.ceil(reach / CELL), i = home % w, j = Math.floor(home / w);
    for (let b = Math.max(1, j - n); b <= Math.min(h - 2, j + n); b++) for (let a = Math.max(1, i - n); a <= Math.min(w - 2, i + n); a++) {
      const c = b * w + a, d = Math.hypot(xOf(c) - x, zOf(c) - z); if (d < near && open(c)) { near = d; best = c; }
    }
    return best;
  }
  return { w, h, x0, z0, cells, heights, paint, open, level, at, nearest, xOf, zOf };
}
