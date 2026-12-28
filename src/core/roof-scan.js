/**
 * 把一張戶外地圖的模型收進屋頂查詢表（core/roof-index.js），分散在很多幀慢慢做。
 *
 * 用通用規則挑，不認識任何一棟建築，所以新蓋的、合併過的、包種茶節搭起來的帳篷都會自己進來：
 *   收：看得到的實體網格。world/bake、world/batch、world/prefabs 合併過的也收（它們標了 noOcc，但就是建築本體）
 *   不收：
 *     - 遠景：名字以「遠看版」開頭，或 userData.far
 *     - 會動的、裝飾：標了 userData.noOcc 而且有自己的位置（人、車、鳥、公車），或自己單獨標 noOcc 又有名字（雲、水面、遠山）
 *     - 描邊和天空（只畫背面的材質）、樹冠（會淡出的預製物件；綠色、斜的、又不成片的面，見 #leafy）
 *     - 太細太小的零件（roof-index.js 的 add）
 *   名字裡有「屋頂」的一定收，現在藏著也收：有些屋頂在鏡頭靠近時會先藏起來，讓人看見室內
 *   例外要自己寫：userData.roof = true 一定收，userData.roof = false 一定不收
 *
 * 之後每隔一陣子重新巡一次（只比對清單，不重算）：新出現的補進來，藏起來或拿掉的先停用，換了位置或形狀的重收。
 */
import * as THREE from 'three';

/** 位置寫在群組上、又標了 noOcc 的會場帳篷：不會動，要點名收 */
const TENTS = /^bz26-(tents|programs-tent|radio-booth)$/;
const FAR = /^遠看版/, ROOF = /屋頂/;
const now = () => performance.now();
const atHome = m => { const e = m.elements; return e[12] === 0 && e[13] === 0 && e[14] === 0 && e[0] === 1 && e[5] === 1 && e[10] === 1; };
const leaf = (r, g, b) => g > 0.02 && g > r * 1.15 && g > b * 1.15;   // 線性色彩：明顯偏綠

export class RoofScan {
  /** root：場景；index：RoofIndex；low：最高點不到這個高度的網格整個跳過（平地地圖用，省掉路面和標線） */
  constructor(root, index, { low = -Infinity } = {}) {
    this.root = root; this.index = index; this.low = low;
    this.records = new Map(); this.ids = 0; this.queue = []; this.pass = 0; this.cursor = -1; this.top = null; this.current = null; this.passes = 0; this.hides = [];   // hides：會被鏡頭藏起來的屋頂
    this.box = new THREE.Box3(); this.sphere = new THREE.Sphere(); this.m = new THREE.Matrix4();
    this.restart();
  }
  /** 重新巡一次場景（換季節、搭帳篷、又飛起來的時候） */
  restart() { if (this.cursor >= 0) return; this.pass++; this.top = this.root.children.slice(); this.cursor = 0; }
  get idle() { return this.cursor < 0 && !this.current && !this.queue.length; }

  /** 做到時間用完為止。(x, z) 是玩家的位置，離玩家近的先收 */
  work(ms, x, z) {
    const end = now() + ms;
    while (this.cursor >= 0) {
      const o = this.top[this.cursor++]; if (o && o.parent) this.#walk(o, false, false);
      if (this.cursor >= this.top.length) { this.cursor = -1; this.top = null; this.passes++; for (const r of this.records.values()) if (r.seen !== this.pass && r.on) { r.on = false; this.index.setOwner(r.id, false); } }
      if (now() > end) return;
    }
    while (this.current || this.queue.length) {
      if (!this.current) this.current = this.#nearest(x, z);
      if (!this.#pour(this.current, end)) return;
      this.current = null; if (now() > end) return;
    }
  }
  /** 還沒收完的東西裡，離 (x, z) 最近的有多遠；全部收完是 Infinity */
  pending(x, z) {
    if (this.cursor >= 0) return 0; let d = this.current ? this.#gap(this.current, x, z) : Infinity;
    for (const r of this.queue) d = Math.min(d, this.#gap(r, x, z)); return d;
  }
  #gap(r, x, z) { return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)); }
  #nearest(x, z) { let k = 0, best = Infinity; for (let i = 0; i < this.queue.length; i++) { const d = this.#gap(this.queue[i], x, z); if (d < best) { best = d; k = i; } } const r = this.queue[k]; this.queue[k] = this.queue[this.queue.length - 1]; this.queue.pop(); return r; }

  #walk(o, still, tent, forced = false) {
    const u = o.userData;
    const roof = u.roof === true || ROOF.test(o.name) || forced;
    if (!o.visible && !roof || u.roof === false || u.far || FAR.test(o.name) || o.isLight || o.isSprite || o.isPoints || o.isLine) return;
    if (!forced && ROOF.test(o.name) && (u.noOcc || !o.visible) && !this.hides.includes(o)) this.hides.push(o);
    if (u.noOcc && !roof && !tent) {
      if (TENTS.test(o.name)) tent = true;
      else if (o.isMesh) { if (!u.baked && !u.prefab && (o.name || o.isInstancedMesh)) return; still = !u.prefab; }
      else { if (o.matrixAutoUpdate) o.updateMatrix(); if (!atHome(o.matrix)) return; still = true; }   // 有自己的位置：會動的東西或裝飾
    }
    if (o.isMesh && this.#solid(o, still && !roof)) this.#note(o);
    for (const c of o.children) this.#walk(c, still, tent, roof);
  }
  #solid(o, still) {
    const g = o.geometry, m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!g?.attributes?.position || !m || o.isSkinnedMesh || !(o.layers.mask & 1) || m.visible === false || m.side === THREE.BackSide || m.blending === THREE.AdditiveBlending || g.attributes.aFade) return false;
    if (!still) return true;
    if (o.isInstancedMesh) return false;
    o.updateWorldMatrix(true, false); return atHome(o.matrixWorld);   // noOcc 底下只收已經合併到世界座標的牆
  }
  #note(o) {
    let r = this.records.get(o); const e = o.matrixWorld.elements, turn = o.isInstancedMesh ? o.instanceMatrix.version : 0;
    if (r && (r.geometry !== o.geometry || r.turn !== turn || r.px !== e[12] || r.py !== e[13] || r.pz !== e[14] || r.rx !== e[0])) { this.index.setOwner(r.id, false); r.dead = true; r = null; }
    if (r) { r.seen = this.pass; if (!r.on) { r.on = true; this.index.setOwner(r.id, true); } return; }
    o.updateWorldMatrix(true, false);
    r = { mesh: o, geometry: o.geometry, id: this.ids++, on: true, dead: false, seen: this.pass, turn, px: e[12], py: e[13], pz: e[14], rx: e[0], i: 0, t: 0, x0: 0, x1: 0, z0: 0, z1: 0 };
    this.records.set(o, r); if (r.id > 65535) return;
    const y1 = this.#bounds(r), ix = this.index; if (y1 < this.low || r.x1 < ix.x0 || r.x0 > ix.x1 || r.z1 < ix.z0 || r.z0 > ix.z1) return;
    this.queue.push(r);
  }
  /** 水平範圍（決定先收誰），回傳最高點 */
  #bounds(r) {
    const o = r.mesh, g = r.geometry, b = this.box;
    if (o.isInstancedMesh && o.userData.prefab && g.boundingSphere) { const s = this.sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); r.x0 = s.center.x - s.radius; r.x1 = s.center.x + s.radius; r.z0 = s.center.z - s.radius; r.z1 = s.center.z + s.radius; return s.center.y + s.radius; }
    if (!g.boundingBox) g.computeBoundingBox();
    if (!o.isInstancedMesh) b.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
    else { b.makeEmpty(); const one = new THREE.Box3(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, this.m); b.union(one.copy(g.boundingBox).applyMatrix4(this.m.premultiply(o.matrixWorld))); } }
    r.x0 = b.min.x; r.x1 = b.max.x; r.z0 = b.min.z; r.z1 = b.max.z; return b.max.y;
  }
  /** 把一個網格的三角形倒進查詢表；時間到就停在原地，下次接著做。做完回傳 true */
  #pour(r, end) {
    const o = r.mesh, g = r.geometry, p = g.attributes.position, ix = g.index, n = (ix ? ix.count : p.count) / 3 | 0, many = o.isInstancedMesh ? o.count : 1, index = this.index, m = this.m;
    if (r.dead) return true;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material, col = mat.vertexColors && g.attributes.color, k = mat.color, green = !col && k ? leaf(k.r, k.g, k.b) : false;
    let left = 128;   // 每 128 個三角形看一次時間；每次至少做這麼多，才不會原地踏步
    for (; r.i < many; r.i++, r.t = 0) {
      if (o.isInstancedMesh) { o.getMatrixAt(r.i, m); if (m.elements[0] === 0 && m.elements[5] === 0 && m.elements[10] === 0 && m.elements[1] === 0 && m.elements[2] === 0) continue; m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
      const e = m.elements;
      for (; r.t < n; r.t++) {
        if (--left < 0) { if (now() > end) return false; left = 128; }
        const t = r.t * 3, a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2;
        const X = p.getX(a), Y = p.getY(a), Z = p.getZ(a), U = p.getX(b), V = p.getY(b), W = p.getZ(b), P = p.getX(c), Q = p.getY(c), R = p.getZ(c);
        const ay = e[1] * X + e[5] * Y + e[9] * Z + e[13], by = e[1] * U + e[5] * V + e[9] * W + e[13], cy = e[1] * P + e[5] * Q + e[9] * R + e[13];
        if (ay < this.low && by < this.low && cy < this.low) continue;
        const ax = e[0] * X + e[4] * Y + e[8] * Z + e[12], az = e[2] * X + e[6] * Y + e[10] * Z + e[14], bx = e[0] * U + e[4] * V + e[8] * W + e[12], bz = e[2] * U + e[6] * V + e[10] * W + e[14], cx = e[0] * P + e[4] * Q + e[8] * R + e[12], cz = e[2] * P + e[6] * Q + e[10] * R + e[14];
        if ((col ? leaf(col.getX(a), col.getY(a), col.getZ(a)) : green) && this.#leafy(ax, ay, az, bx, by, bz, cx, cy, cz, p, ix, e, r.t, n)) continue;
        index.add(ax, ay, az, bx, by, bz, cx, cy, cz, r.id);
      }
    }
    return true;
  }
  /**
   * 這個綠色的面是不是葉子。平放的（草屋頂、綠色鐵皮）和直立的（綠牆）是建築；
   * 斜的面看成不成片：很大一片（3.2 公尺以上，山坡、大斜屋頂），或跟相鄰的三角形拼成同一個平面（遮雨棚、小斜屋頂）才是實體。
   * 樹冠是一顆顆二十面體、八面體，每一面都朝不同方向，拼不成平面。
   */
  #leafy(ax, ay, az, bx, by, bz, cx, cy, cz, p, ix, e, t, n) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, f = Math.abs(ny) / l;
    if (f < 0.001 || f > 0.9995) return false;
    const long2 = Math.max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz, (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2);
    if (long2 > 10.24) return false; if (long2 < 1.44) return true;
    nx /= l; ny /= l; nz /= l;
    for (let s = t - 1; s <= t + 1; s += 2) {
      if (s < 0 || s >= n) continue; let flat = true, same = 0;
      for (let k = 0; k < 3 && flat; k++) {
        const i = ix ? ix.getX(s * 3 + k) : s * 3 + k, X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), x = e[0] * X + e[4] * Y + e[8] * Z + e[12], y = e[1] * X + e[5] * Y + e[9] * Z + e[13], z = e[2] * X + e[6] * Y + e[10] * Z + e[14];
        flat = Math.abs((x - ax) * nx + (y - ay) * ny + (z - az) * nz) < 0.01;
        if (Math.abs(x - ax) + Math.abs(y - ay) + Math.abs(z - az) < 0.01 || Math.abs(x - bx) + Math.abs(y - by) + Math.abs(z - bz) < 0.01 || Math.abs(x - cx) + Math.abs(y - cy) + Math.abs(z - cz) < 0.01) same++;
      }
      if (flat && same >= 2) return false;
    }
    return true;
  }
}
