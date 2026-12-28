/** 中庭短路燈依材質合併；樹由 trees.js 統一種（2026-12-28），這裡只放燈。 */
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { scene } from '../../../core/engine.js';
import { toon } from '../../../render/kit.js';
import { COURTYARD_TREES, COURTYARD_LAMPS, LAMP_ARM } from './courtyard.js';
import { heightAt } from './terrain.js';

const POLE = new THREE.CylinderGeometry(0.06, 0.08, 3.6, 8), HEAD = new THREE.BoxGeometry(0.5, 0.12, 0.3), BULB = new THREE.BoxGeometry(0.36, 0.04, 0.2);

export function buildCourtyardScenery() {
  const root = new THREE.Group(); root.name = '九舍中庭植栽';
  const poles = [], heads = [], bulbs = [];
  // 短燈桿：桿高 3.6 公尺，燈頭朝中央車道伸出 LAMP_ARM（北排往南、南排往北）。
  for (const p of COURTYARD_LAMPS) {
    const y = heightAt(p.x, p.z), dir = p.z < -28 ? 1 : -1;
    poles.push(POLE.clone().translate(p.x, y + 1.8, p.z));
    heads.push(HEAD.clone().translate(p.x, y + 3.62, p.z + dir * LAMP_ARM));
    bulbs.push(BULB.clone().translate(p.x, y + 3.54, p.z + dir * LAMP_ARM));
  }
  for (const [parts, material] of [[poles, toon('#9aa3a6')], [heads, toon('#c9cfd1')], [bulbs, toon('#fff6dc', { emissive: '#ffe6a8', emissiveIntensity: 0.6 })]]) {
    root.add(new THREE.Mesh(mergeBufferGeometries(parts.map(g => g.toNonIndexed())), material)); parts.forEach(g => g.dispose());
  }
  root.userData.trees = COURTYARD_TREES.length; root.userData.lamps = COURTYARD_LAMPS.length;
  scene.add(root); return root;
}

/**
 * 共用材質的靜態網格合併，保留原具名物件供後續階段查找。
 * 有 userData.layer 的零件各自合成一個同名網格（「環山道路」「山坡與草地」），地圖與遠景工具用名字找得到。
 */
export function batchCourtyardScene(group, scenery) {
  const batches = new Map(), sources = [], palettes = new Map();
  for (const root of [group, scenery]) {
    root.updateMatrixWorld(true);
    root.traverseVisible(o => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.noOcc || Array.isArray(o.material)) return;
      const geometry = o.geometry.clone().applyMatrix4(o.matrixWorld);
      let material = o.material;
      if (!material.map && !material.transparent && (material.isMeshToonMaterial || material.isMeshBasicMaterial)) {
        const key = [material.type, material.side, o.userData.layer ?? ''].join('/');
        if (!palettes.has(key)) { const p = material.clone(); p.color.set('#ffffff'); p.vertexColors = true; p.userData.layer = o.userData.layer; palettes.set(key, p); }
        if (!geometry.attributes.color) { const a = new Float32Array(geometry.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) material.color.toArray(a, i); geometry.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); }
        material = palettes.get(key);
      }
      // 純模型可能沒有 UV；合併時補齊，不改動有貼圖的正式座標。
      if (!geometry.attributes.uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
      const parts = batches.get(material) ?? []; parts.push(geometry); batches.set(material, parts); sources.push(o);
    });
  }
  sources.forEach(o => { o.visible = false; });
  for (const [material, parts] of batches) {
    const geometry = mergeBufferGeometries(parts.map(g => g.index ? g.toNonIndexed() : g));
    const mesh = new THREE.Mesh(geometry, material); mesh.name = material.userData.layer ?? '中庭與地形靜態合批'; group.add(mesh);
    parts.forEach(g => g.dispose());
  }
}
