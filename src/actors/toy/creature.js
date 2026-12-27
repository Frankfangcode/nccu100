/**
 * 不是人的角色（水豚、穿山甲、馬）：一個網格，骨頭掛在遊戲原本的關節底下，所以原本的走路、甩尾、騎乘動畫都照舊。
 * 造型原始檔在 tools/toy-actors/src/creatures.js；這裡記的關節位置要跟那邊和原本的模型一致。
 */
import * as THREE from 'three';
import { toyLib } from './parts.js';
import { addToyLine, toyDepthMaterial, toyMaterial } from './material.js';
import { buildToyGeometry, emptyToyGeometry } from './build.js';
import { ToySkeleton } from './bones.js';

/** rest：每個關節在模型站好時的位置（遊戲公尺）；eyes：眼睛的位置，眨眼用；palette：預設配色 */
export const CREATURES = {
  capybara: {
    part: 'creature.capybara', center: [0, 0.45, 0], radius: 0.95, eyes: [0, 0.7, 0.56],
    rest: { head: [0, 0.62, 0.36], armL: [-0.17, 0.24, 0.2], armR: [0.17, 0.24, 0.2], legL: [-0.17, 0.24, -0.28], legR: [0.17, 0.24, -0.28] },
    palette: { TOP: '#b57f50', BAG: '#f6b233' },
  },
  pangolin: {
    part: 'creature.pangolin', center: [0, 0.3, -0.15], radius: 1.0, eyes: [0, 0.318, 0.5], base: [0, 0.32, 0],
    rest: { head: [0, 0.29, 0.33], armL: [-0.13, 0.26, 0.2], armR: [0.13, 0.26, 0.2], legL: [-0.13, 0.26, -0.2], legR: [0.13, 0.26, -0.2], tail1: [0, 0.32, -0.32], tail2: [0, 0.32, -0.45], tail3: [0, 0.32, -0.58], tail4: [0, 0.32, -0.71], tail5: [0, 0.32, -0.84] },
    palette: { TOP: '#a9825a', SKIN: '#efcda6', BAG2: '#8a6a4c', SHIRT: '#fff3df' },
  },
  horse: {
    part: 'creature.horse', center: [0, 0.9, 0], radius: 1.35, eyes: [0, 1.495, 0.76],
    rest: { head: [0, 0.95, 0.42], armL: [-0.17, 0.66, 0.33], armR: [0.17, 0.66, 0.33], legL: [-0.17, 0.66, -0.3], legR: [0.17, 0.66, -0.3], tail1: [0, 0.92, -0.55] },
    palette: { TOP: '#9a5f38', HAIR: '#4a2e20', SHIRT: '#fbe6cb', BAG: '#efe3bd', BAG2: '#96602f' },
  },
};

export class ToyCreature {
  /** @param {{ kind: string, base: THREE.Object3D, joints: Record<string, THREE.Object3D>, palette?: Record<string,string> }} o */
  constructor({ kind, base, joints, palette = {} }) {
    const D = this.D = CREATURES[kind], bones = {}, rest = {}, make = (parent, r, p = [0, 0, 0]) => { const b = new THREE.Bone(); b.position.set(...p); parent.add(b); return [b, r]; };
    [bones.body, rest.body] = make(base, D.base || [0, 0, 0]);
    for (const [n, r] of Object.entries(D.rest)) [bones[n], rest[n]] = make(joints[n], r);
    const h = D.rest.head; [bones.eyes, rest.eyes] = make(bones.head, D.eyes, D.eyes.map((v, i) => v - h[i]));
    this.b = bones; this.look = { parts: [D.part], palette: { ...D.palette, ...palette } }; this.geo = [null, null]; this.lod = -1; this.blink = 1 + Math.random() * 3; this.t = Math.random() * 9;
    const names = toyLib().bones, list = names.map(n => bones[n] || bones.body), inv = names.map(n => new THREE.Matrix4().makeTranslation(...(rest[n] || rest.body).map(v => -v)));
    this.skeleton = new ToySkeleton(list, inv); this.mesh = new THREE.SkinnedMesh(emptyToyGeometry(), toyMaterial());
    this.mesh.name = 'toy'; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.userData.keepShadow = true; this.mesh.customDepthMaterial = toyDepthMaterial(); this.sphere = new THREE.Sphere(new THREE.Vector3(...D.center), D.radius); this.mesh.geometry.boundingSphere = this.sphere;
    base.add(this.mesh); if (D.base) this.mesh.position.set(...D.base.map(v => -v)); this.mesh.updateMatrixWorld(); this.mesh.bind(this.skeleton, new THREE.Matrix4()); this.mesh.bindMode = 'attached'; this.line = addToyLine(this.mesh, this.skeleton);
  }
  dirty() { for (const g of this.geo) g?.dispose(); this.geo = [null, null]; this.lod = -1; }
  /** 丟掉某個精細度的幾何省記憶體（正在用的不能丟） */
  drop(lod) { if (this.lod === lod) return; this.geo[lod]?.dispose(); this.geo[lod] = null; }
  build(lod) { this.geo[lod] = buildToyGeometry(this.look, lod); this.geo[lod].boundingSphere = this.sphere; }
  useLod(lod, budget) {
    if (this.lod === lod) return true;
    if (!this.geo[lod]) { if (budget && !budget.ok()) return this.lod >= 0; budget?.spend(); this.build(lod); }
    this.mesh.geometry = this.geo[lod]; this.line.geometry = this.geo[lod]; this.lod = lod; return true;
  }
  setFace(f) { this.face = f; }
  update(dt, { near = true } = {}) {
    if (!near) return; this.t += dt; this.blink -= dt; if (this.blink < -0.14) this.blink = 2 + Math.random() * 3.6;
    this.b.eyes.scale.y = this.face === 'panic' ? 1.15 : this.blink < 0 || this.face === 'closed' ? 0.1 : 1;
  }
}
