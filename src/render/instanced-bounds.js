/**
 * 讓 InstancedMesh（同款一次畫完的批次）可以被鏡頭剔除：看不到的整批不畫。
 *
 * three r149 的 InstancedMesh 預設 frustumCulled = false，只要建立了，不管在不在畫面內、
 * 在不在陰影範圍內，每一幀都會畫（陰影那一輪也是）。這裡幫每一批算出「包住所有個體」的範圍球，
 * 再打開 frustumCulled，鏡頭與陰影範圍都看不到的批次就整批跳過。外觀不變。
 *
 * 範圍球放在每一批自己的形狀外殼上（頂點資料與原本共用，不多佔顯示記憶體），
 * 不會影響共用同一個形狀的其他網格。
 *
 * 之後如果有人改了個體矩陣（instanceMatrix.needsUpdate = true）或個數，updateInstancedCulling() 會重算；
 * 一直在改的批次（每一幀都動的）就放棄剔除、恢復成原本「永遠都畫」，不會出現該畫沒畫的情況。
 * 不想被處理的批次設 userData.noCull = true。
 */
import * as THREE from 'three';

const m4 = new THREE.Matrix4(), c = new THREE.Vector3(), box = new THREE.Box3();
const tracked = [];
let culled = 0, gaveUp = 0;

/** 形狀外殼：頂點、索引、分組都指向原本那一份，只有範圍球是自己的 */
function shell(src) {
  const g = new THREE.BufferGeometry();
  g.type = src.type; if (src.parameters) g.parameters = src.parameters;
  g.setIndex(src.index);
  for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
  for (const k in src.morphAttributes) g.morphAttributes[k] = src.morphAttributes[k];
  g.morphTargetsRelative = src.morphTargetsRelative;
  src.groups.forEach(gr => g.addGroup(gr.start, gr.count, gr.materialIndex));
  g.drawRange.start = src.drawRange.start; g.drawRange.count = src.drawRange.count;
  g.userData = src.userData;
  if (src.boundingBox) g.boundingBox = src.boundingBox.clone();
  return g;
}

/**
 * 算出包住整批個體的範圍球（網格自己的座標），寫進 out。縮成 0 的個體（被藏起來的）不算。
 * 全部都藏起來時回傳 false。
 */
export function instancedSphere(mesh, base, out) {
  if (!base.boundingSphere) base.computeBoundingSphere();
  const c0 = base.boundingSphere.center, r0 = base.boundingSphere.radius;
  box.makeEmpty();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m4);
    const s = m4.getMaxScaleOnAxis();
    if (!(s > 1e-6)) continue;
    c.copy(c0).applyMatrix4(m4);
    const r = r0 * s;
    box.min.x = Math.min(box.min.x, c.x - r); box.min.y = Math.min(box.min.y, c.y - r); box.min.z = Math.min(box.min.z, c.z - r);
    box.max.x = Math.max(box.max.x, c.x + r); box.max.y = Math.max(box.max.y, c.y + r); box.max.z = Math.max(box.max.z, c.z + r);
  }
  if (box.isEmpty()) { out.center.set(0, 0, 0); out.radius = 0; return false; }
  box.getBoundingSphere(out);
  out.radius += 0.5 + out.radius * 0.05;   // 留一點餘裕：隨風擺動之類用頂點位移做的小動作
  return true;
}

/** 幫一批打開剔除，並記下來之後追蹤變動 */
export function enableInstancedCulling(mesh) {
  if (!mesh.isInstancedMesh || mesh.frustumCulled || mesh.userData.noCull || mesh.userData.instCull) return false;
  const base = mesh.geometry;
  if (!base || !base.attributes || !base.attributes.position) return false;
  const g = shell(base);
  g.boundingSphere = new THREE.Sphere();
  instancedSphere(mesh, base, g.boundingSphere);
  mesh.geometry = g;
  mesh.frustumCulled = true;
  mesh.userData.instCull = true;
  tracked.push({ mesh, base, v: mesh.instanceMatrix.version, n: mesh.count, hot: 0 });
  culled++;
  return true;
}

/** 掃一個場景，把裡面還沒處理過的批次都打開剔除。回傳處理了幾批。 */
export function adoptSceneInstances(root) {
  let n = 0;
  root.traverse(o => { if (o.isInstancedMesh && enableInstancedCulling(o)) n++; });
  return n;
}

/** 每一幀呼叫：有變動的批次重算範圍；一直在變的放棄剔除 */
export function updateInstancedCulling() {
  for (let i = tracked.length - 1; i >= 0; i--) {
    const t = tracked[i], m = t.mesh;
    if (t.hot > 0) t.hot--;
    if (m.instanceMatrix.version === t.v && m.count === t.n) continue;
    t.v = m.instanceMatrix.version; t.n = m.count; t.hot += 4;
    if (t.hot > 120) {   // 大約連續四十幾幀都在改：當成會動的東西，恢復成永遠都畫
      m.frustumCulled = false; m.userData.instCull = 'dynamic'; tracked.splice(i, 1); gaveUp++; continue;
    }
    instancedSphere(m, t.base, m.geometry.boundingSphere);
  }
}

/** 統計（給 ?perf 和測試看） */
export const instancedCullStats = () => ({ culled, tracked: tracked.length, gaveUp });
