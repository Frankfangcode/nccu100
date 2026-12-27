/**
 * 全部公仔共用的骨頭貼圖：一個角色佔一列，每一格只上傳一次。
 * three.js 原本是一個角色一張小貼圖，場上有幾個人，每一格就要上傳幾次；手機（尤其是 iPhone）每次上傳都要另外配置暫存區。
 * 每根骨頭存三格（4x3 矩陣的三列），比原本少一格，頂點計算也跟著變少。讀取的 GLSL 在 material.js。
 */
import * as THREE from 'three';

/** 貼圖寬度：21 根骨頭 × 3 格 = 63，湊成 64 */
export const BONE_COLS = 64;
const owner = [], used = [];   // 每一列目前借給誰、最後一次用是第幾格
let sheet = null, clock = 0;

function makeRoom(rows) {
  const old = sheet, h = THREE.MathUtils.ceilPowerOfTwo(Math.max(16, rows)), data = new Float32Array(BONE_COLS * h * 4);
  if (old) { data.set(old.image.data); old.dispose(); }
  sheet = new THREE.DataTexture(data, BONE_COLS, h, THREE.RGBAFormat, THREE.FloatType); sheet.name = 'toy-bones'; sheet.needsUpdate = true;
}
/** 遊戲每一格呼叫一次：很久沒畫的角色，他的那一列可以給別人用 */
export const nextBoneFrame = () => { clock++; };

export class ToySkeleton extends THREE.Skeleton {
  constructor(bones, inverses) { super(bones, inverses); this.row = -1; }
  /* three.js 畫的時候讀這兩個值；boneTextureSize 改放「第幾列」和「總共幾列」 */
  get boneTexture() { return sheet; }
  set boneTexture(v) { /* 共用一張，不用各自建 */ }
  get boneTextureSize() { return this.row + sheet.image.height * 1024; }
  set boneTextureSize(v) { /* 同上 */ }
  /** three.js 每次畫之前呼叫：只有畫得到的角色會走到這裡 */
  update() {
    if (this.row < 0 || owner[this.row] !== this) {
      let r = owner.findIndex((o, i) => !o || clock - used[i] > 300); if (r < 0) r = owner.length;
      if (!sheet || r >= sheet.image.height) makeRoom(r + 1);
      owner[r] = this; this.row = r;
    }
    used[this.row] = clock;
    const D = sheet.image.data, B = this.bones, V = this.boneInverses;
    for (let i = 0, o = this.row * BONE_COLS * 4; i < B.length; i++, o += 12) {
      if (!B[i]) continue;
      /* 靜止姿勢只有位移，所以不用做完整的矩陣相乘 */
      const m = B[i].matrixWorld.elements, v = V[i].elements, x = v[12], y = v[13], z = v[14];
      D[o] = m[0]; D[o + 1] = m[4]; D[o + 2] = m[8]; D[o + 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
      D[o + 4] = m[1]; D[o + 5] = m[5]; D[o + 6] = m[9]; D[o + 7] = m[1] * x + m[5] * y + m[9] * z + m[13];
      D[o + 8] = m[2]; D[o + 9] = m[6]; D[o + 10] = m[10]; D[o + 11] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    sheet.needsUpdate = true;
  }
  computeBoneTexture() { this.update(); return this; }
  clone() { return new ToySkeleton(this.bones, this.boneInverses); }
  dispose() { if (owner[this.row] === this) owner[this.row] = null; this.row = -1; }
}
