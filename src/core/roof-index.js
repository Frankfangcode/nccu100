/**
 * 屋頂與牆的查詢表：把一張戶外地圖的實體三角形按照 2 公尺的格子歸檔，
 * 雄鷹飛行時查「腳下最高的面」「頭上最低的面」「身體碰到哪一面牆」「鏡頭射線打到哪裡」。
 *
 * 為什麼存三角形、不存一張高度圖：高度圖每一格只有一個高度，雨遮、天橋、風雨走廊底下就分不出
 * 「站在上面」和「從下面走過去」；斜屋頂和斜放的牆也會變成一階一階。存三角形的話，
 * 斜面、圓牆、階梯屋頂都照真正的模型算，格子大小只影響查詢快慢，不影響準不準。
 *
 * 這個檔案是純計算，不認識 three.js 也不認識任何一棟建築，可以直接在 Node 測試。
 * 誰的三角形會進來，由 core/roof-scan.js 決定。
 *
 * 記憶體：座標用公分整數（Int16，正負 327 公尺），一個三角形 20 位元組，
 * 每壓到一個格子再加 8 位元組，格子本身 4 位元組。
 */
const SCALE = 100, LIMIT = 32700;      // 公分；超出範圍的三角形（遠山）不收
export const CELL = 2;                 // 格子邊長（公尺）
export const THIN = 0.12;              // 比這細長的面當成欄杆、旗桿、電線，不收

/** 陣列不夠就加倍 */
function grow(a, need) { if (need <= a.length) return a; const b = new a.constructor(Math.max(need, a.length * 2)); b.set(a); return b; }

export class RoofIndex {
  /** bounds：這張地圖要收的水平範圍 { x0, x1, z0, z1 } */
  constructor({ x0, x1, z0, z1 }) {
    this.x0 = x0; this.z0 = z0;
    this.nx = Math.max(1, Math.ceil((x1 - x0) / CELL)); this.nz = Math.max(1, Math.ceil((z1 - z0) / CELL));
    this.x1 = x0 + this.nx * CELL; this.z1 = z0 + this.nz * CELL;
    this.head = new Int32Array(this.nx * this.nz).fill(-1);   // 每格第一筆
    this.v = new Int16Array(9 * 8192); this.owner = new Uint16Array(8192); this.count = 0;
    this.tri = new Int32Array(16384); this.next = new Int32Array(16384); this.links = 0;
    this.off = new Uint8Array(1024);   // 哪些來源網格目前停用（帳篷收起來、物件被換掉）
    // 查詢結果放這裡，不每次配置新物件
    this.hit = { x: 0, z: 0, d: 0, inside: false };
    this.poly = new Float64Array(24); this.work = new Float64Array(24); this.q = new Float64Array(9);
  }
  get bytes() { return this.head.byteLength + this.v.byteLength + this.owner.byteLength + this.tri.byteLength + this.next.byteLength; }
  /** 收完之後把多配的空間還回去 */
  trim() {
    if (this.v.length > this.count * 9 * 1.1) { this.v = this.v.slice(0, Math.max(9, this.count * 9)); this.owner = this.owner.slice(0, Math.max(1, this.count)); }
    if (this.tri.length > this.links * 1.1) { this.tri = this.tri.slice(0, Math.max(1, this.links)); this.next = this.next.slice(0, Math.max(1, this.links)); }
  }
  setOwner(id, on) { this.off = grow(this.off, id + 1); this.off[id] = on ? 0 : 1; }

  /**
   * 收一個三角形（世界座標、公尺）。太細、太小、範圍外的不收，回傳有沒有收。
   * 太細：最窄處不到 THIN，而且細長（欄杆、旗桿、天線、電線、燈桿都是這種）。
   * 太小：最長邊不到 25 公分的零件（燈泡、螺絲、樹幹的頂蓋），站不上去也擋不到人。
   */
  add(ax, ay, az, bx, by, bz, cx, cy, cz, owner) {
    const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx), minZ = Math.min(az, bz, cz), maxZ = Math.max(az, bz, cz);
    if (!(maxX >= this.x0 && minX < this.x1 && maxZ >= this.z0 && minZ < this.z1)) return false;
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az, kx = cx - bx, ky = cy - by, kz = cz - bz;
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, area2 = nx * nx + ny * ny + nz * nz;   // （兩倍面積）的平方
    const long2 = Math.max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz, kx * kx + ky * ky + kz * kz);
    if (long2 < 0.0625 || area2 < THIN * THIN * long2 && area2 < 0.0625 * long2 * long2) return false;   // 最窄處 = 兩倍面積 ÷ 最長邊；細長 = 寬不到長的四分之一
    const q = this.q; q[0] = ax; q[1] = ay; q[2] = az; q[3] = bx; q[4] = by; q[5] = bz; q[6] = cx; q[7] = cy; q[8] = cz;
    for (let i = 0; i < 9; i++) { q[i] = Math.round(q[i] * SCALE); if (q[i] > LIMIT || q[i] < -LIMIT) return false; }
    const t = this.count++; this.v = grow(this.v, this.count * 9); this.owner = grow(this.owner, this.count); this.v.set(q, t * 9); this.owner[t] = owner;
    const i0 = Math.max(0, Math.floor((minX - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.floor((maxX - this.x0) / CELL)), j0 = Math.max(0, Math.floor((minZ - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.floor((maxZ - this.z0) / CELL));
    const wide = i1 > i0 && j1 > j0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (wide && this.#apart(ax, az, bx, bz, cx, cz, this.x0 + (i + 0.5) * CELL, this.z0 + (j + 0.5) * CELL)) continue;   // 斜放的牆：只收真的壓到的格子
      const n = this.links++; if (n >= this.tri.length) { this.tri = grow(this.tri, n + 1); this.next = grow(this.next, n + 1); }
      const c = j * this.nx + i; this.tri[n] = t; this.next[n] = this.head[c]; this.head[c] = n;
    }
    return true;
  }
  /** 三角形的平面投影有沒有完全在格子外（分離軸：三條邊的法線） */
  #apart(ax, az, bx, bz, cx, cz, mx, mz) {
    const h = CELL / 2 + 1e-6;
    for (let e = 0; e < 3; e++) {
      const px = e === 0 ? ax : e === 1 ? bx : cx, pz = e === 0 ? az : e === 1 ? bz : cz, qx = e === 0 ? bx : e === 1 ? cx : ax, qz = e === 0 ? bz : e === 1 ? cz : az, rx = e === 0 ? cx : e === 1 ? ax : bx, rz = e === 0 ? cz : e === 1 ? az : bz;
      const nx = -(qz - pz), nz = qx - px, side = (rx - px) * nx + (rz - pz) * nz, m = (mx - px) * nx + (mz - pz) * nz, r = h * (Math.abs(nx) + Math.abs(nz));
      if (side >= 0 ? m + r < 0 || m - r > side : m - r > 0 || m + r < side) return true;
    }
    return false;
  }
  #cell(x, z) { const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }

  /** 某一點正下方（或正上方）某個三角形的高度；不在三角形裡、或太陡（超過 70 度，算牆）回傳 NaN */
  #at(o, x, z) {
    const v = this.v, ax = v[o] / SCALE - x, az = v[o + 2] / SCALE - z, bx = v[o + 3] / SCALE - x, bz = v[o + 5] / SCALE - z, cx = v[o + 6] / SCALE - x, cz = v[o + 8] / SCALE - z;
    const u = bx * cz - cx * bz, w = cx * az - ax * cz, k = ax * bz - bx * az, s = u + w + k;
    if (s === 0 || (s > 0 ? Math.min(u, w, k) < -1e-4 : Math.max(u, w, k) > 1e-4)) return NaN;   // 邊界留一點誤差，兩片屋頂的接縫才不會漏
    const ay = v[o + 1] / SCALE, by = v[o + 4] / SCALE, cy = v[o + 7] / SCALE;
    const ex = bx - ax, ez = bz - az, ey = by - ay, fx = cx - ax, fz = cz - az, fy = cy - ay, nx = ey * fz - ez * fy, nz = ex * fy - ey * fx;
    if (s * s < 0.13 * (nx * nx + nz * nz)) return NaN;
    return (ay * u + by * w + cy * k) / s;
  }
  /** (x, z) 這一點不高於 top 的最高面；沒有就是 -Infinity */
  floor(x, z, top) {
    let best = -Infinity; const c = this.#cell(x, z); if (c < 0) return best;
    const { v, tri, next, owner, off } = this, cap = top * SCALE;
    for (let n = this.head[c]; n >= 0; n = next[n]) {
      const t = tri[n], o = t * 9; if (off[owner[t]]) continue;
      if (v[o + 1] > cap && v[o + 4] > cap && v[o + 7] > cap || Math.max(v[o + 1], v[o + 4], v[o + 7]) <= best * SCALE) continue;
      const y = this.#at(o, x, z); if (y <= top && y > best) best = y;
    }
    return best;
  }
  /** (x, z) 這一點在 y0 與 y1 之間最低的面；沒有就是 Infinity */
  ceiling(x, z, y0, y1) {
    let best = Infinity; const c = this.#cell(x, z); if (c < 0) return best;
    const { v, tri, next, owner, off } = this, lo = y0 * SCALE, hi = y1 * SCALE;
    for (let n = this.head[c]; n >= 0; n = next[n]) {
      const t = tri[n], o = t * 9; if (off[owner[t]]) continue;
      if (v[o + 1] < lo && v[o + 4] < lo && v[o + 7] < lo || v[o + 1] > hi && v[o + 4] > hi && v[o + 7] > hi) continue;
      const y = this.#at(o, x, z); if (y > y0 && y <= y1 && y < best) best = y;
    }
    return best;
  }

  /** 三角形在高度 lo 到 hi 之間的那一段，投影成平面多邊形放進 this.poly，回傳點數 */
  #slab(o, lo, hi) {
    const v = this.v, p = this.poly, w = this.work; let n = 0;
    for (let i = 0; i < 3; i++) { p[i * 3] = v[o + i * 3] / SCALE; p[i * 3 + 1] = v[o + i * 3 + 1] / SCALE; p[i * 3 + 2] = v[o + i * 3 + 2] / SCALE; }
    n = 3;
    for (let pass = 0; pass < 2 && n; pass++) {
      const cut = pass ? hi : lo, s = pass ? -1 : 1; let m = 0;
      for (let i = 0; i < n; i++) {
        const a = i * 3, b = (i + 1) % n * 3, da = (p[a + 1] - cut) * s, db = (p[b + 1] - cut) * s;
        if (da >= 0) { w[m * 3] = p[a]; w[m * 3 + 1] = p[a + 1]; w[m++ * 3 + 2] = p[a + 2]; }
        if (da >= 0 !== db >= 0) { const k = da / (da - db); w[m * 3] = p[a] + (p[b] - p[a]) * k; w[m * 3 + 1] = cut; w[m++ * 3 + 2] = p[a + 2] + (p[b + 2] - p[a + 2]) * k; }
      }
      n = m; for (let i = 0; i < n * 3; i++) p[i] = w[i];
    }
    return n;
  }
  /**
   * 身體（圓柱，半徑 r、高度 lo 到 hi）碰到的面裡，插得最深的那一個。結果在 this.hit：
   * x、z 是該往哪邊退、d 是退多少；inside 表示圓心已經在那個面的投影裡（屋頂板橫切過身體）。
   * floorY：最高點低於這個高度的東西不算（長椅、矮花台維持地面原本的規則）。
   */
  touch(x, z, r, lo, hi, floorY = -Infinity) {
    const { v, tri, next, owner, off, poly, hit } = this; let depth = 1e-4, found = false;
    const i0 = Math.max(0, Math.floor((x - r - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.floor((x + r - this.x0) / CELL)), j0 = Math.max(0, Math.floor((z - r - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.floor((z + r - this.z0) / CELL));
    const X0 = (x - r) * SCALE, X1 = (x + r) * SCALE, Z0 = (z - r) * SCALE, Z1 = (z + r) * SCALE, Y0 = Math.max(lo, floorY) * SCALE, Y1 = hi * SCALE;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let n = this.head[j * this.nx + i]; n >= 0; n = next[n]) {
      const t = tri[n], o = t * 9, ax = v[o], ay = v[o + 1], az = v[o + 2], bx = v[o + 3], by = v[o + 4], bz = v[o + 5], cx = v[o + 6], cy = v[o + 7], cz = v[o + 8];
      if (ay <= Y0 && by <= Y0 && cy <= Y0 || ay >= Y1 && by >= Y1 && cy >= Y1 || ax < X0 && bx < X0 && cx < X0 || ax > X1 && bx > X1 && cx > X1 || az < Z0 && bz < Z0 && cz < Z0 || az > Z1 && bz > Z1 && cz > Z1 || off[owner[t]]) continue;
      const m = this.#slab(o, lo, hi); if (!m) continue;
      let best = Infinity, qx = 0, qz = 0, pos = false, neg = false;
      for (let k = 0; k < m; k++) {
        const a = k * 3, b = (k + 1) % m * 3, px = poly[a], pz = poly[a + 2], dx = poly[b] - px, dz = poly[b + 2] - pz, l2 = dx * dx + dz * dz;
        const s = dx * (z - pz) - dz * (x - px); if (s > 1e-9) pos = true; else if (s < -1e-9) neg = true;
        const u = l2 > 1e-12 ? Math.min(1, Math.max(0, ((x - px) * dx + (z - pz) * dz) / l2)) : 0, ex = x - px - dx * u, ez = z - pz - dz * u, d2 = ex * ex + ez * ez;
        if (d2 < best) { best = d2; qx = ex; qz = ez; }
      }
      const d = Math.sqrt(best), inside = pos !== neg;   // 直立的牆投影成一條線，兩邊都不算「裡面」
      const deep = inside ? r + d : r - d;
      if (deep > depth && (inside || d < r)) { depth = deep; found = true; hit.inside = inside; const l = d > 1e-9 ? d : 1; hit.x = (inside ? -qx : qx) / l; hit.z = (inside ? -qz : qz) / l; hit.d = d > 1e-9 ? deep : 0; }
    }
    return found;
  }
  /** 圓心從 (ax, az) 走到 (bx, bz) 有沒有穿過任何一面（身體高度 lo 到 hi） */
  crosses(ax, az, bx, bz, lo, hi, floorY = -Infinity) {
    const { v, tri, next, owner, off, poly } = this, minX = Math.min(ax, bx), maxX = Math.max(ax, bx), minZ = Math.min(az, bz), maxZ = Math.max(az, bz);
    const i0 = Math.max(0, Math.floor((minX - this.x0) / CELL)), i1 = Math.min(this.nx - 1, Math.floor((maxX - this.x0) / CELL)), j0 = Math.max(0, Math.floor((minZ - this.z0) / CELL)), j1 = Math.min(this.nz - 1, Math.floor((maxZ - this.z0) / CELL)), Y0 = Math.max(lo, floorY) * SCALE, Y1 = hi * SCALE, dx = bx - ax, dz = bz - az;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (let n = this.head[j * this.nx + i]; n >= 0; n = next[n]) {
      const t = tri[n], o = t * 9; if (off[owner[t]] || v[o + 1] <= Y0 && v[o + 4] <= Y0 && v[o + 7] <= Y0 || v[o + 1] >= Y1 && v[o + 4] >= Y1 && v[o + 7] >= Y1) continue;
      const m = this.#slab(o, lo, hi);
      for (let k = 0; k < m; k++) {
        const a = k * 3, b = (k + 1) % m * 3, px = poly[a], pz = poly[a + 2], ex = poly[b] - px, ez = poly[b + 2] - pz, det = dx * ez - dz * ex; if (Math.abs(det) < 1e-12) continue;
        const u = ((px - ax) * ez - (pz - az) * ex) / det, w = ((px - ax) * dz - (pz - az) * dx) / det; if (u >= 0 && u <= 1 && w >= 0 && w <= 1) return true;
      }
    }
    return false;
  }
  /** 射線（單位方向）最近打到多遠；far 以內沒打到就回傳 far。鏡頭用 */
  ray(ox, oy, oz, dx, dy, dz, far) {
    const { v, tri, next, owner, off } = this; let best = far, i = Math.floor((ox - this.x0) / CELL), j = Math.floor((oz - this.z0) / CELL);
    const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, tx = dx ? CELL / Math.abs(dx) : Infinity, tz = dz ? CELL / Math.abs(dz) : Infinity;
    let nx = dx ? (this.x0 + (i + (si > 0 ? 1 : 0)) * CELL - ox) / dx : Infinity, nz = dz ? (this.z0 + (j + (sj > 0 ? 1 : 0)) * CELL - oz) / dz : Infinity, from = 0;
    while (from <= best) {
      if (i >= 0 && j >= 0 && i < this.nx && j < this.nz) for (let n = this.head[j * this.nx + i]; n >= 0; n = next[n]) {
        const t = tri[n], o = t * 9; if (off[owner[t]]) continue;
        const ax = v[o] / SCALE, ay = v[o + 1] / SCALE, az = v[o + 2] / SCALE, ex = v[o + 3] / SCALE - ax, ey = v[o + 4] / SCALE - ay, ez = v[o + 5] / SCALE - az, fx = v[o + 6] / SCALE - ax, fy = v[o + 7] / SCALE - ay, fz = v[o + 8] / SCALE - az;
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz; if (Math.abs(det) < 1e-9) continue;
        const sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) / det; if (u < -1e-6 || u > 1 + 1e-6) continue;
        const qx = sy * ez - sz * ey, qy = sz * ex - sx * ez, qz = sx * ey - sy * ex, w = (dx * qx + dy * qy + dz * qz) / det; if (w < -1e-6 || u + w > 1 + 1e-6) continue;
        const d = (fx * qx + fy * qy + fz * qz) / det; if (d > 1e-4 && d < best) best = d;
      }
      if (nx < nz) { from = nx; nx += tx; i += si; } else { from = nz; nz += tz; j += sj; }
      if (from === Infinity) break;
    }
    return best;
  }
}
