/**
 * 獨立鏡頭碰撞層：用真正的場景模型建立空間格子索引，讓第三人稱鏡頭與自拍鏡頭不再穿進合併建築、合批模型或擋土牆。
 *
 * 為什麼不直接改 state.OCC：
 *   - 達賢等現有測試直接驗證 collectCameraOccluders（camera-occluders.js），維持原樣最穩妥。
 *   - 改用 RoofIndex（2 公尺空間格子 + 三角形）做射線查詢，比逐一對上百個 Mesh 做 raycast 更快、更可控。
 *
 * 收錄原則（沿用 core/roof-scan.js，針對鏡頭微調）：
 *   收：
 *     - 看得到的實體網格，包含合併／合批後的 BufferGeometry（world/bake、world/batch、world/prefabs）
 *     - InstancedMesh（逐實例套用矩陣）
 *     - 擋土牆與山坡立面
 *     - 既有的隱形 cameraWall / userData.cameraOccluder 量體
 *     - 會場帳篷（bz26-*）
 *   不收：
 *     - 遠景（userData.far 或名字以「遠看版」開頭）
 *     - 描邊（BackSide、outline 材質、名字含「描邊」）與天空
 *     - userData.cameraCollider === false，以及標記 cameraSkipSubtree 的透明玻璃護欄（達賢靜態繪製合批等可見合併網格照常收錄）
 *     - 樹冠與葉片（aFade 預製樹葉，以及綠色、斜放、不成片的面）
 *     - 會動的角色與裝飾（SkinnedMesh、有自己位置的 noOcc 群組、單獨標 noOcc 的雲／水面／載具／NPC）
 *     - 平地地圖低於 low 的平面路面與標線
 *     - 細小物件（沿用 RoofIndex 的 THIN 規則，排除欄杆、旗桿、電線、燈桿，避免鏡頭抖動）
 *
 * 這個檔案只依賴 three.js 與純計算的 core/roof-index.js，可以直接在 Node 單元測試。
 */
import * as THREE from 'three';
import { RoofIndex } from '../core/roof-index.js';

/** 位置寫在群組上、又標了 noOcc 的會場帳篷：不會動，要點名收 */
const TENTS = /^bz26-(tents|programs-tent|radio-booth)$/;
const FAR = /^遠看版/, OUTLINE_NAME = /描邊/;
const LIMIT = 326;   // RoofIndex 使用公分整數（Int16，最大 ±327.67 公尺），邊界留 1 公尺餘裕
const BUDGET = { burst: 10, near: 6, calm: 1.5 };   // 每幀分攤建立索引的時間上限（毫秒）
const RESCAN_INTERVAL = 3;                          // 每隔幾秒重新巡一次清單（比對動態開關的物件）

const now = () => performance.now();
const atHome = m => {
  const e = m.elements;
  return e[12] === 0 && e[13] === 0 && e[14] === 0 && e[0] === 1 && e[5] === 1 && e[10] === 1;
};
const leaf = (r, g, b) => g > 0.02 && g > r * 1.15 && g > b * 1.15;   // 線性色彩：明顯偏綠
const clampBound = v => Math.max(-LIMIT, Math.min(LIMIT, v));

/**
 * 鏡頭碰撞層的漸進掃描器：分散在多幀把場景模型寫進 RoofIndex，離玩家近的先收。
 */
export class CameraColliderScan {
  constructor(root, index, { low = -Infinity, outline = null, sky = null } = {}) {
    this.root = root;
    this.index = index;
    this.low = low;
    this.outline = outline;
    this.sky = sky;
    this.records = new Map();
    this.ids = 0;
    this.queue = [];
    this.pass = 0;
    this.cursor = -1;
    this.top = null;
    this.current = null;
    this.passes = 0;
    this.buildMs = 0;
    this.box = new THREE.Box3();
    this.sphere = new THREE.Sphere();
    this.m = new THREE.Matrix4();
    this.restart();
  }

  /** 重新巡一次場景：補進新物件，停用已藏起或移除的物件 */
  restart() {
    if (this.cursor >= 0) return;
    this.pass++;
    this.top = this.root.children.slice();
    this.cursor = 0;
  }

  get idle() { return this.cursor < 0 && !this.current && !this.queue.length; }

  /** 在時間預算內推進掃描，離 (x, z) 越近的網格越先收 */
  work(ms, x = 0, z = 0) {
    const start = now(), end = start + ms;
    while (this.cursor >= 0) {
      const o = this.top[this.cursor++];
      if (o && o.parent) this.#walk(o, false, false, true);
      if (this.cursor >= this.top.length) {
        this.cursor = -1;
        this.top = null;
        this.passes++;
        for (const r of this.records.values()) {
          if (r.seen !== this.pass && r.on) {
            r.on = false;
            this.index.setOwner(r.id, false);
          }
        }
      }
      if (now() > end) { this.buildMs += now() - start; return; }
    }
    while (this.current || this.queue.length) {
      if (!this.current) this.current = this.#nearest(x, z);
      if (!this.#pour(this.current, end)) { this.buildMs += now() - start; return; }
      this.current = null;
      if (now() > end) { this.buildMs += now() - start; return; }
    }
    this.buildMs += now() - start;
  }

  /** 一次收完（單元測試或驗證腳本用） */
  flush(x = 0, z = 0) {
    let guard = 0;
    while (!this.idle && guard++ < 2000) this.work(50, x, z);
    this.index.trim();
  }

  /** 還沒收完的網格裡，離 (x, z) 最近有多遠；全部收完回傳 Infinity */
  pending(x, z) {
    if (this.cursor >= 0) return 0;
    let d = this.current ? this.#gap(this.current, x, z) : Infinity;
    for (const r of this.queue) d = Math.min(d, this.#gap(r, x, z));
    return d;
  }

  #gap(r, x, z) {
    return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
  }

  #nearest(x, z) {
    let k = 0, best = Infinity;
    for (let i = 0; i < this.queue.length; i++) {
      const d = this.#gap(this.queue[i], x, z);
      if (d < best) { best = d; k = i; }
    }
    const r = this.queue[k];
    this.queue[k] = this.queue[this.queue.length - 1];
    this.queue.pop();
    return r;
  }

  #walk(o, still, tent, parentVis) {
    const u = o.userData || {};
    if (u.cameraCollider === false || u.far || FAR.test(o.name) || o === this.sky) return;
    if (u.cameraSkipSubtree && o.isMesh && !u.cameraOccluder) {
      const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
      if (m0?.transparent && m0.opacity < 0.45) return;
    }
    if (o.isLight || o.isSprite || o.isPoints || o.isLine) return;
    const vis = parentVis && o.visible;
    // 舊的 state.OCC 會收的隱形擋鏡頭量體：cameraWall() 放的 camera-wall、指南路商店街合併後補的 zhinan-street-wall、
    // 烘焙時藏起來但仍留在場景裡的原建築方塊（bakedProxy）。它們沒標 cameraOccluder，但以前一直在擋鏡頭。
    const hiddenProxy = !u.bakedProxy ? (o.name === 'camera-wall' || o.name === 'zhinan-street-wall') : true;
    const forcedOcc = u.cameraOccluder === true || u.cameraCollider === true || (hiddenProxy && o.isMesh && !o.visible);
    // 隱藏的物件只有在明確標記為 cameraOccluder（隱形牆）時才收；藏起來的屋頂不擋鏡頭
    if (!vis && !forcedOcc) {
      // 隱形牆有時放在可見或隱藏群組下，但隱藏父層內的普通子物件略過；若子層可能含 cameraOccluder 才往下找
      if (!o.visible && o.children.length) {
        for (const c of o.children) if (c.userData?.cameraOccluder === true || c.userData?.cameraCollider === true) this.#walk(c, still, tent, false);
      }
      return;
    }
    if (u.noOcc && !forcedOcc && !tent) {
      if (TENTS.test(o.name)) tent = true;
      else if (o.isMesh) {
        if (!u.baked && !u.prefab && (o.name || o.isInstancedMesh)) return;
        still = !u.prefab;
      } else {
        if (o.matrixAutoUpdate) o.updateMatrix();
        if (!atHome(o.matrix)) return;   // 有自己的位置：會動的角色、載具或裝飾
        still = true;
      }
    }
    if (o.isMesh && this.#solid(o, still && !forcedOcc, forcedOcc)) this.#note(o, forcedOcc);
    for (const c of o.children) this.#walk(c, still, tent, vis);
  }

  #solid(o, still, forcedOcc) {
    const g = o.geometry, m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!g?.attributes?.position || !m || o.isSkinnedMesh) return false;
    if (!forcedOcc) {
      if (m === this.outline || OUTLINE_NAME.test(o.name)) return false;
      if (!(o.layers.mask & 1) || m.visible === false || m.side === THREE.BackSide || m.blending === THREE.AdditiveBlending || g.attributes.aFade) return false;
      if (m.transparent && m.opacity === 0) return false;
    }
    if (!still) return true;
    if (o.isInstancedMesh) return false;
    o.updateWorldMatrix(true, false);
    return atHome(o.matrixWorld);   // noOcc 底下只收已經合併到世界座標的建築／牆面
  }

  #note(o, forcedOcc) {
    let r = this.records.get(o);
    const e = o.matrixWorld.elements, turn = o.isInstancedMesh ? o.instanceMatrix.version : 0;
    if (r && (r.geometry !== o.geometry || r.turn !== turn || r.px !== e[12] || r.py !== e[13] || r.pz !== e[14] || r.rx !== e[0])) {
      this.index.setOwner(r.id, false);
      r.dead = true;
      r = null;
    }
    if (r) {
      r.seen = this.pass;
      if (!r.on) { r.on = true; this.index.setOwner(r.id, true); }
      return;
    }
    o.updateWorldMatrix(true, false);
    r = {
      mesh: o, geometry: o.geometry, id: this.ids++, on: true, dead: false, seen: this.pass,
      turn, px: e[12], py: e[13], pz: e[14], rx: e[0], i: 0, t: 0, x0: 0, x1: 0, z0: 0, z1: 0,
      forcedOcc,
    };
    this.records.set(o, r);
    if (r.id > 65535) return;
    const g = o.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    if (!o.isInstancedMesh && g.boundingSphere) {
      this.sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);
      const { center: c, radius: R } = this.sphere;
      if (c.y + R < this.low || c.x + R < this.index.x0 || c.x - R > this.index.x1 || c.z + R < this.index.z0 || c.z - R > this.index.z1) return;
      r.x0 = c.x - R; r.x1 = c.x + R; r.z0 = c.z - R; r.z1 = c.z + R;
    } else if (o.isInstancedMesh) {
      this.box.setFromObject(o);
      const b = this.box;
      if (b.isEmpty() || b.max.y < this.low || b.max.x < this.index.x0 || b.min.x > this.index.x1 || b.max.z < this.index.z0 || b.min.z > this.index.z1) return;
      r.x0 = b.min.x; r.x1 = b.max.x; r.z0 = b.min.z; r.z1 = b.max.z;
    }
    this.queue.push(r);
  }

  #pour(r, end) {
    if (r.dead) return true;
    const o = r.mesh, g = r.geometry, p = g.attributes.position, ix = g.index, n = Math.floor((ix ? ix.count : p.count) / 3);
    const col = g.attributes.color, mats = Array.isArray(o.material) ? o.material : [o.material], groups = g.groups;
    const c0 = mats[0]?.color, green0 = !r.forcedOcc && !col && !groups.length && c0 && leaf(c0.r, c0.g, c0.b);
    const count = o.isInstancedMesh ? o.count : 1, { index, m } = this;
    for (; r.i < count; r.i++, r.t = 0) {
      let e;
      if (o.isInstancedMesh) {
        m.fromArray(o.instanceMatrix.array, r.i * 16);
        const me = m.elements;
        if (!me[0] && !me[1] && !me[2] && !me[4] && !me[5] && !me[6]) continue;   // 縮放為 0 的隱藏實例
        m.premultiply(o.matrixWorld);
        e = m.elements;
      } else e = o.matrixWorld.elements;
      for (let g0 = 0; r.t < n; r.t++) {
        if ((r.t & 63) === 0 && now() > end) return false;
        let green = green0;
        if (!r.forcedOcc && !col && groups.length) {
          const v0 = r.t * 3;
          while (g0 + 1 < groups.length && v0 >= groups[g0].start + groups[g0].count) g0++;
          const cm = mats[groups[g0]?.materialIndex]?.color;
          green = !!(cm && leaf(cm.r, cm.g, cm.b));
        }
        const a = ix ? ix.getX(r.t * 3) : r.t * 3, b = ix ? ix.getX(r.t * 3 + 1) : r.t * 3 + 1, c = ix ? ix.getX(r.t * 3 + 2) : r.t * 3 + 2;
        const x0 = p.getX(a), y0 = p.getY(a), z0 = p.getZ(a), x1 = p.getX(b), y1 = p.getY(b), z1 = p.getZ(b), x2 = p.getX(c), y2 = p.getY(c), z2 = p.getZ(c);
        const ax = e[0] * x0 + e[4] * y0 + e[8] * z0 + e[12], ay = e[1] * x0 + e[5] * y0 + e[9] * z0 + e[13], az = e[2] * x0 + e[6] * y0 + e[10] * z0 + e[14];
        const bx = e[0] * x1 + e[4] * y1 + e[8] * z1 + e[12], by = e[1] * x1 + e[5] * y1 + e[9] * z1 + e[13], bz = e[2] * x1 + e[6] * y1 + e[10] * z1 + e[14];
        const cx = e[0] * x2 + e[4] * y2 + e[8] * z2 + e[12], cy = e[1] * x2 + e[5] * y2 + e[9] * z2 + e[13], cz = e[2] * x2 + e[6] * y2 + e[10] * z2 + e[14];
        if (ay < this.low && by < this.low && cy < this.low) continue;
        if (!r.forcedOcc && (col ? leaf(col.getX(a), col.getY(a), col.getZ(a)) : green) && this.#leafy(ax, ay, az, bx, by, bz, cx, cy, cz, p, ix, e, r.t, n)) continue;
        index.add(ax, ay, az, bx, by, bz, cx, cy, cz, r.id);
      }
    }
    return true;
  }

  /**
   * 判斷綠色面是不是樹葉（與 core/roof-scan.js 相同規則）：
   * 平放或直立的是建築／牆，大面積或與相鄰面共平面的是山坡／屋頂，零碎不同朝向的是樹冠。
   */
  #leafy(ax, ay, az, bx, by, bz, cx, cy, cz, p, ix, e, t, n) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = cx - ax, wy = cy - ay, wz = cz - az;
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, f = Math.abs(ny) / l;
    if (f < 0.001 || f > 0.9995) return false;
    const long2 = Math.max(ux * ux + uy * uy + uz * uz, wx * wx + wy * wy + wz * wz, (cx - bx) ** 2 + (cy - by) ** 2 + (cz - bz) ** 2);
    if (long2 > 10.24) return false;
    if (long2 < 1.44) return true;
    nx /= l; ny /= l; nz /= l;
    for (let s = t - 1; s <= t + 1; s += 2) {
      if (s < 0 || s >= n) continue;
      let flat = true, same = 0;
      for (let k = 0; k < 3 && flat; k++) {
        const i = ix ? ix.getX(s * 3 + k) : s * 3 + k;
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
        const x = e[0] * X + e[4] * Y + e[8] * Z + e[12], y = e[1] * X + e[5] * Y + e[9] * Z + e[13], z = e[2] * X + e[6] * Y + e[10] * Z + e[14];
        flat = Math.abs((x - ax) * nx + (y - ay) * ny + (z - az) * nz) < 0.01;
        if (Math.abs(x - ax) + Math.abs(y - ay) + Math.abs(z - az) < 0.01 || Math.abs(x - bx) + Math.abs(y - by) + Math.abs(z - bz) < 0.01 || Math.abs(x - cx) + Math.abs(y - cy) + Math.abs(z - cz) < 0.01) same++;
      }
      if (flat && same >= 2) return false;
    }
    return true;
  }
}

/**
 * 單一場景的鏡頭碰撞查詢層：封裝空間索引、漸進掃描、三射線退讓與窄巷微抬頭。
 */
export class CameraColliderLayer {
  constructor(root, { bounds, low = -Infinity, outline = null, sky = null, id = '' } = {}) {
    this.id = id;
    this.root = root;
    const b = bounds || { x0: -120, x1: 120, z0: -120, z1: 120 };
    this.index = new RoofIndex({
      x0: clampBound(b.x0), x1: clampBound(b.x1),
      z0: clampBound(b.z0), z1: clampBound(b.z1),
    });
    this.scan = new CameraColliderScan(root, this.index, { low, outline, sky });
    this.tidy = false;
    this.nextPass = 0;
    this.tilt = 0;
    this.queryCount = 0;
    this.queryMs = 0;
  }

  /** 推進漸進索引建立；離玩家近仍有未收網格時給多一點預算 */
  step(x, z, time = 0, burst = false) {
    if (!this.scan.idle) {
      const budget = burst ? BUDGET.burst : (this.scan.pending(x, z) < 25 ? BUDGET.near : BUDGET.calm);
      this.scan.work(budget, x, z);
      if (this.scan.idle && !this.tidy) {
        this.index.trim();
        this.tidy = true;
        this.nextPass = time + RESCAN_INTERVAL;
      }
    } else if (time >= this.nextPass) {
      this.scan.restart();
      this.nextPass = time + RESCAN_INTERVAL;
    }
  }

  /** 同步收完全部網格 */
  flush(x = 0, z = 0) {
    this.scan.flush(x, z);
    this.tidy = true;
  }

  /** 單條射線查詢最近命中距離，沒打到回傳 far */
  ray(ox, oy, oz, dx, dy, dz, far) {
    const t0 = now();
    const d = this.index.ray(ox, oy, oz, dx, dy, dz, far);
    this.queryMs += now() - t0;
    this.queryCount++;
    return d;
  }

  /**
   * 三條射線（中心與左右各 ±side 公尺）計算不穿牆的最遠距離。
   * 畫面邊緣留 pad 緩衝，最靠近不小於 minDist。
   */
  sight(from, dx, dy, dz, want, { pad = 0.4, minDist = 0.6, side = 0.3 } = {}) {
    const t0 = now();
    const l = Math.hypot(dx, dz) || 1, ox = dz / l * side, oz = -dx / l * side, far = want + pad + 0.05;
    const d = Math.min(
      this.index.ray(from.x, from.y, from.z, dx, dy, dz, far),
      this.index.ray(from.x + ox, from.y, from.z + oz, dx, dy, dz, far),
      this.index.ray(from.x - ox, from.y, from.z - oz, dx, dy, dz, far),
    );
    this.queryMs += now() - t0;
    this.queryCount++;
    return d < far ? Math.max(minDist, d - pad) : want;
  }

  /**
   * 第三人稱鏡頭退讓：三射線夾距；在窄巷裡被夾得很近時稍微往上抬鏡頭（低矮室內不抬）。
   * 會依平滑後的抬升角微調 dir，回傳最終目標距離。
   */
  resolve(from, dir, want, dt, { pad = 0.38, minDist = 0.9, side = 0.3, lift = true, maxLift = 1.05 } = {}) {
    const opts = { pad, minDist, side };
    const flat = Math.hypot(dir.x, dir.z) || 1e-6;
    const a = Math.atan2(dir.y, flat);
    const ux = dir.x / flat, uz = dir.z / flat;
    const d0 = this.sight(from, dir.x, dir.y, dir.z, want, opts);
    let to = 0;
    if (lift && d0 < 1.8 && want > 2.0) {
      let bestD = d0;
      for (let k = 1; k <= 4; k++) {
        const cand = Math.min(1.35 - a, k * (maxLift / 4));
        if (cand <= 0) break;
        const c = Math.cos(a + cand);
        const dk = this.sight(from, ux * c, Math.sin(a + cand), uz * c, want, opts);
        if (dk > bestD + 0.25) { bestD = dk; to = cand; }
        if (bestD > 2.4) break;
      }
      if (!to && d0 < 1.35) {
        // 貼著高牆退不開時，抬高仰角讓鏡頭從角色頭頂上方俯看，不會貼進角色頭部模型
        const cand = Math.max(0, Math.min(1.30 - a, maxLift, 0.95 * (1.35 - d0) / 0.45));
        if (cand > 0) {
          const c = Math.cos(a + cand);
          if (this.sight(from, ux * c, Math.sin(a + cand), uz * c, want, opts) >= d0) to = cand;
        }
      }
    }
    const alpha = dt > 0 ? 1 - Math.exp(-dt * (to > this.tilt ? 10 : 4)) : 1;
    this.tilt += (to - this.tilt) * alpha;
    if (this.tilt < 0.005) {
      this.tilt = 0;
      return d0;
    }
    const c = Math.cos(a + this.tilt);
    dir.set(ux * c, Math.sin(a + this.tilt), uz * c);
    return this.sight(from, dir.x, dir.y, dir.z, want, opts);
  }

  stats() {
    return {
      id: this.id,
      triangles: this.index.count,
      links: this.index.links,
      bytes: this.index.bytes,
      meshes: this.scan.records.size,
      idle: this.scan.idle,
      passes: this.scan.passes,
      buildMs: +this.scan.buildMs.toFixed(2),
      queryCount: this.queryCount,
      avgQueryUs: this.queryCount ? +((this.queryMs / this.queryCount) * 1000).toFixed(1) : 0,
      tilt: +this.tilt.toFixed(3),
    };
  }
}

/* ---------- 執行期單例：跟隨目前場景切換 ---------- */
const OUTDOOR_BOUNDS = { x0: -280, x1: 326, z0: -260, z1: 100 };
const ROOM_MARGIN = 30;
let active = null;
const tmpOrigin = new THREE.Vector3(), tmpDir = new THREE.Vector3();

/** 切換鏡頭碰撞層所屬的場景（戶外或室內房間） */
export function setCameraColliderScene(root, { id = '', bounds = null, outline = null, sky = null, x = 0, z = 0, time = 0 } = {}) {
  const isDownhill = !id;
  const b = isDownhill
    ? OUTDOOR_BOUNDS
    : (bounds ? { x0: bounds.x0 - ROOM_MARGIN, x1: bounds.x1 + ROOM_MARGIN, z0: bounds.z0 - ROOM_MARGIN, z1: bounds.z1 + ROOM_MARGIN } : null);
  active = new CameraColliderLayer(root, { id, bounds: b, low: isDownhill ? 0.9 : -Infinity, outline, sky });
  active.step(x, z, time, true);
  return active;
}

export function getCameraCollider() { return active; }

export function stepCameraColliders(x, z, time = 0) {
  if (active) active.step(x, z, time, false);
}

/** 單條射線查詢（自拍對焦、NPC 遮擋、對話運鏡用）；索引剛啟動尚未收完附近時補查 fallbackOcc */
export function rayCameraCollider(ox, oy, oz, dx, dy, dz, far, fallbackOcc = null, raycaster = null) {
  let best = far;
  if (active) {
    const d = active.ray(ox, oy, oz, dx, dy, dz, far);
    if (d < best) best = d;
    if (fallbackOcc?.length && raycaster && !active.scan.idle && active.scan.pending(ox, oz) < far) {
      tmpOrigin.set(ox, oy, oz); tmpDir.set(dx, dy, dz);
      raycaster.set(tmpOrigin, tmpDir); raycaster.far = best;
      const hit = raycaster.intersectObjects(fallbackOcc, false)[0];
      if (hit && hit.distance < best) best = hit.distance;
    }
    return best;
  }
  if (fallbackOcc?.length && raycaster) {
    tmpOrigin.set(ox, oy, oz); tmpDir.set(dx, dy, dz);
    raycaster.set(tmpOrigin, tmpDir); raycaster.far = far;
    const hit = raycaster.intersectObjects(fallbackOcc, false)[0];
    if (hit) return hit.distance;
  }
  return far;
}

/** 三射線退讓（自拍／風景鏡頭用） */
export function sightCameraCollider(from, dir, want, { pad = 0.3, minDist = 0.55, side = 0.25, fallbackOcc = null, raycaster = null } = {}) {
  let d = want;
  if (active) {
    d = active.sight(from, dir.x, dir.y, dir.z, want, { pad, minDist, side });
    if (fallbackOcc?.length && raycaster && !active.scan.idle && active.scan.pending(from.x, from.z) < want + pad + 0.5) {
      raycaster.set(from, dir); raycaster.far = want + pad + 0.05;
      const hit = raycaster.intersectObjects(fallbackOcc, false)[0];
      if (hit) d = Math.min(d, Math.max(minDist, hit.distance - pad));
    }
    return d;
  }
  if (fallbackOcc?.length && raycaster) {
    raycaster.set(from, dir); raycaster.far = want + pad + 0.05;
    const hit = raycaster.intersectObjects(fallbackOcc, false)[0];
    if (hit) return Math.max(minDist, hit.distance - pad);
  }
  return want;
}

/** 有天花板的室內（挑高的體育館、游泳館等；山上校區、達賢等露天場景的房間天花板設得很高，不算）抬頭上限：抬太多會變成從正上方俯看，看不到角色，也可能抬進看台等構造 */
const INDOOR_MAX_LIFT = 0.55;

/** 第三人稱主鏡頭退讓（core/loop.js 用） */
export function resolveCameraCollider(from, dir, want, dt, { indoor = false, ceil = null, fallbackOcc = null, raycaster = null } = {}) {
  const canLift = !indoor || (ceil ? ceil - from.y > 3.0 : false);
  let d = want;
  if (active) {
    d = active.resolve(from, dir, want, dt, { pad: 0.38, minDist: 0.9, side: 0.3, lift: canLift, maxLift: indoor && ceil && ceil < 30 ? INDOOR_MAX_LIFT : 1.05 });
    if (fallbackOcc?.length && raycaster && !active.scan.idle && active.scan.pending(from.x, from.z) < want + 1.0) {
      raycaster.set(from, dir); raycaster.far = want + 0.6;
      const hit = raycaster.intersectObjects(fallbackOcc, false)[0];
      if (hit) d = Math.min(d, Math.max(0.9, hit.distance - 0.38));
    }
    return d;
  }
  if (fallbackOcc?.length && raycaster) {
    raycaster.set(from, dir); raycaster.far = want + 0.6;
    const hit = raycaster.intersectObjects(fallbackOcc, false)[0];
    if (hit) return Math.max(0.9, hit.distance - 0.45);
  }
  return want;
}

/** 除錯與效能檢視：__game.camCol() */
export function cameraColliderStats() {
  return active ? active.stats() : null;
}
