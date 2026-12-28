/**
 * 公仔角色：裝在遊戲既有的關節上。舊的走路、劇情、道具邏輯照常轉動舊關節，
 * 這裡只補上手肘、膝蓋、眨眼、說話、頭髮晃動，再把整個人畫成一個網格。
 */
import * as THREE from 'three';
import { toyLib } from './parts.js';
import { addToyLine, toyDepthMaterial, toyMaterial } from './material.js';
import { buildToyGeometry, emptyToyGeometry } from './build.js';
import { ToySkeleton } from './bones.js';

/** 兩種體型的關節位置（遊戲公尺，未乘角色縮放），跟 humanoid-profiles.js 一致 */
export const BODIES = {
  npc: { shoulder: [0.21, 0.65], hip: [0.085, 0.33], elbow: -0.092, headScale: 0.95 },
  player: { shoulder: [0.19, 0.63], hip: [0.085, 0.32], elbow: -0.086, headScale: 1 },
};
/** 膝蓋在髖關節底下多少（公尺） */
export const KNEE = -0.127;
const HEAD_Y = 0.99, FACE = { eyes: [0, -0.054, 0.27], mouth: [0, -0.13, 0.28], brows: [0, 0.008, 0.29], hair: [0, 0.2, 0] };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TMP = new THREE.Vector3();

export class ToyActor {
  /**
   * @param {object} o
   * @param {THREE.Object3D} o.rig 身體節點
   * @param {Record<string, THREE.Object3D>} o.joints 舊關節 shL、shR、hipL、hipR
   * @param {THREE.Object3D} o.head 頭中心的節點
   * @param {'npc'|'player'} o.body
   * @param {object} o.look { parts, palette }
   */
  constructor({ rig, joints, head, body, look, seed = Math.random() }) {
    this.rig = rig; this.joints = joints; this.B = BODIES[body]; this.look = { headScale: this.B.headScale, ...look };
    this.extras = () => []; this.geo = [null, null]; this.lod = -1; this.t = seed * 10; this.blink = 1 + seed * 3; this.face = 'normal'; this.talk = 0;
    this.bend = [0, 0]; this.prev = [0, 0]; this.arm = [0, 0]; this.sway = { x: 0, z: 0, vx: 0, vz: 0, y: 0 };
    const [sx, sy] = this.B.shoulder, [hx, hy] = this.B.hip, bone = (parent, x, y, z, rest) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); b.userData.rest = rest; return b; }, b = {}, k = this.look.headScale;
    b.body = bone(rig, 0, 0, 0, [0, 0, 0]);
    b.head = bone(head, 0, 0, 0, [0, HEAD_Y, 0]);
    b.armL = bone(joints.shL, 0, 0, 0, [-sx, sy, 0]); b.armR = bone(joints.shR, 0, 0, 0, [sx, sy, 0]);
    b.foreL = bone(b.armL, 0, this.B.elbow, 0, [-sx, sy + this.B.elbow, 0]); b.foreR = bone(b.armR, 0, this.B.elbow, 0, [sx, sy + this.B.elbow, 0]);
    b.legL = bone(joints.hipL, 0, 0, 0, [-hx, hy, 0]); b.legR = bone(joints.hipR, 0, 0, 0, [hx, hy, 0]);
    b.shinL = bone(b.legL, 0, KNEE, 0, [-hx, hy + KNEE, 0]); b.shinR = bone(b.legR, 0, KNEE, 0, [hx, hy + KNEE, 0]);
    for (const [n, f] of [['eyes', 'eyes'], ['eyes2', 'eyes'], ['mouth', 'mouth'], ['mouth2', 'mouth'], ['brows', 'brows'], ['hair', 'hair']]) { const p = FACE[f].map(v => v * k); b[n] = bone(b.head, ...p, [p[0], HEAD_Y + p[1], p[2]]); }
    this.b = b;
    const list = toyLib().bones.map(n => b[n] || b.body), inv = list.map(o => new THREE.Matrix4().makeTranslation(...o.userData.rest.map(v => -v)));
    this.skeleton = new ToySkeleton(list, inv);
    this.mesh = new THREE.SkinnedMesh(emptyToyGeometry(), toyMaterial());
    this.mesh.name = 'toy'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.keepShadow = true; this.mesh.customDepthMaterial = toyDepthMaterial();
    this.mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.72, 0), 1.25);
    rig.add(this.mesh); this.mesh.bind(this.skeleton, new THREE.Matrix4()); this.line = addToyLine(this.mesh, this.skeleton);
    this.fit(); this.setFace('normal');
  }
  /** 泳裝和雄鷹用路人的身體零件：手臂的支點跟主角差兩公分，換造型時一起換掉 */
  fit() {
    const S = (this.look.npcBody ? BODIES.npc : this.B), [x, y] = S.shoulder, I = this.skeleton.boneInverses, B = this.skeleton.bones;
    for (const [n, s, d] of [['armL', -1, 0], ['armR', 1, 0], ['foreL', -1, S.elbow], ['foreR', 1, S.elbow]]) { I[B.indexOf(this.b[n])].makeTranslation(-s * x, -(y + d), 0); if (d) this.b[n].position.y = d; }
  }
  /** 換造型：零件或顏色變了就重建 */
  setLook(look) { this.look = { headScale: this.B.headScale, ...look }; this.fit(); this.dirty(); }
  /** 另外掛上去的道具：傳一個 lod => 幾何清單 的函式，合成時才算 */
  setExtras(make) { this.extras = make; this.dirty(); }
  dirty() { for (const g of this.geo) g?.dispose(); this.geo = [null, null]; this.lod = -1; }
  /** 丟掉某個精細度的幾何省記憶體（正在用的不能丟） */
  drop(lod) { if (this.lod === lod) return; this.geo[lod]?.dispose(); this.geo[lod] = null; }
  build(lod) { this.geo[lod] = buildToyGeometry(this.look, lod, this.extras(lod)); }
  /** 換精細度。budget 限制同一幀花多少時間合成角色，避免一次卡住。回傳是否已經有東西可畫。 */
  useLod(lod, budget) {
    if (this.lod === lod) return true;
    if (!this.geo[lod]) { if (budget && !budget.ok()) return this.lod >= 0; budget?.spend(); this.build(lod); }
    this.mesh.geometry = this.geo[lod]; this.line.geometry = this.geo[lod]; this.lod = lod; return true;
  }
  /** normal、happy、panic、closed */
  setFace(f) { this.face = f; }

  /**
   * 每一幀，在舊動畫與各系統都擺好姿勢之後呼叫。
   * speed 移動速度（公尺／秒）、air 騰空、swim 游泳、knee 膝蓋至少彎多少（騎馬、坐椅子）、fold 兩腿往外跨開時小腿垂下來多少（騎馬）、arms 直接指定兩邊手肘 [左, 右]，每邊是 [往前彎, 往旁彎] 或 null（自拍比 YA）、y 身體的高度（頭髮跟著上下晃；沒給就自己查）
   */
  update(dt, { speed = 0, air = false, swim = false, near = true, talking = false, knee = 0, fold = 0, arms = null, y = null } = {}) {
    const { b, joints: J } = this; this.t += dt;
    const k = 1 - Math.exp(-dt * 16), move = soft(0.3, 3, speed), floor = this.rig.position.y < -0.15;   // 身體放得這麼低就是坐在地上，腿往前伸直
    /* 膝蓋：腿往前擺的時候彎起來，往後蹬的時候伸直；坐下（兩腿都抬高）時小腿垂下來 */
    ['L', 'R'].forEach((s, i) => {
      const a = J['hip' + s].rotation.x, va = dt > 0 ? (a - this.prev[i]) / dt : 0; this.prev[i] = a;
      const sit = floor ? 0.1 : Math.max(knee, a < -1.05 ? clamp((-a - 1.05) * 4, 0, 1) * 1.15 : 0), step = move * clamp(-va / (5 + speed * 1.5), 0, 1) * 0.95 + Math.max(0, a) * 0.55 * (swim ? 1.3 : 1) + (air ? 0.5 : 0);
      this.bend[i] += (Math.max(sit, step) - this.bend[i]) * k; b['shin' + s].rotation.set(this.bend[i], 0, i ? -fold : fold);
      /* 手肘：平常微彎，跑起來彎多一點；手舉高的時候伸直 */
      const set = arms?.[i], fr = b['fore' + s].rotation; if (set) { this.arm[i] = 0; fr.x += (set[0] - fr.x) * k; fr.z += (set[1] - fr.z) * k; return; }
      const r = J['sh' + s].rotation, raised = soft(0.7, 1.8, Math.abs(r.z)), e = swim ? 0.2 + 0.75 * Math.max(0, Math.sin(r.x)) : (0.16 + move * 0.5 + 0.35 * Math.max(0, -r.x) * move) * (1 - raised) + 0.22 * raised;
      this.arm[i] += (e - this.arm[i]) * k; b['fore' + s].rotation.x = -this.arm[i] * (1 - raised); b['fore' + s].rotation.z = (i ? 1 : -1) * this.arm[i] * raised * 0.8;
    });
    if (!near) return;
    /* 表情 */
    this.blink -= dt; if (this.blink < -0.13) this.blink = 1.8 + Math.random() * 3.4;
    const happy = this.face === 'happy', panic = this.face === 'panic', shut = this.face === 'closed' || (this.blink < 0 && !happy && !panic);
    const ey = panic ? 1.16 : shut ? 0.1 : 1, Z = 0.001; b.eyes.scale.set(happy ? Z : panic ? 1.12 : 1, happy ? Z : ey, happy ? Z : 1); b.eyes2.scale.setScalar(happy ? 1 : Z);
    this.talk += ((talking ? 0.5 + 0.5 * Math.sin(this.t * 13) * Math.sin(this.t * 5.3 + 1) : 0) - this.talk) * Math.min(1, dt * 22);
    const open = panic ? 1.35 : happy ? 1 : this.talk > 0.28 ? this.talk : 0; b.mouth.scale.setScalar(open ? Z : 1); b.mouth2.scale.set(open ? (panic ? 0.85 : 0.75 + open * 0.25) : Z, open || Z, open ? 1 : Z);
    b.brows.position.y = FACE.brows[1] * this.look.headScale + (panic ? 0.028 : happy ? 0.008 : 0);
    /* 頭髮與瀏海：跟著頭的加速度晃一下 */
    if (y === null) y = this.rig.getWorldPosition(TMP).y; const S = this.sway, step = Math.min(dt, 0.033);
    const jy = S.has ? clamp((y - S.y) / Math.max(dt, 0.004), -6, 6) : 0; S.y = y; S.has = true;
    const tx = -move * 0.16 + jy * 0.05 + Math.sin(this.t * 1.7) * 0.025, tz = Math.sin(this.t * 1.1 + 1) * 0.03;
    S.vx += ((tx - S.x) * 130 - S.vx * 11) * step; S.vz += ((tz - S.z) * 130 - S.vz * 11) * step; S.x += S.vx * step; S.z += S.vz * step;
    b.hair.rotation.set(clamp(S.x, -0.5, 0.5), 0, clamp(S.z, -0.4, 0.4));
  }
  dispose() { this.dirty(); this.mesh.removeFromParent(); for (const o of Object.values(this.b)) o.removeFromParent(); this.skeleton.dispose(); }
}
