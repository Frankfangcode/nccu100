/**
 * 換上遠看版的時候，原本的假背景怎麼收：哪些整個拿掉、哪些只挖掉一塊。
 * 只在遠看版真的準備好之後才呼叫一次；下載失敗就不會執行，原本的背景原封不動。
 */
import * as THREE from 'three';
import { CORRIDOR_SIGN, FRAME, dormBlock, southBank, toSource, toViewer } from './placement.js';
import { dormFog } from './mesh.js';
import { land, town } from '../environment/mountains.js';
import { FOLIAGE } from '../vegetation.js';

const boxDist = (b, x, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)), v = new THREE.Vector3(), M = new THREE.Matrix4();
const near = (viewer, map, x, z) => { const p = toSource(viewer, map, [x, 0, z]); return boxDist(FRAME[map], p[0], p[2]); };
/** 山下往南：新地形真的蓋到的範圍（比烘焙時的接縫窄一點，兩邊會疊在一起，不會有縫） */
export const southern = (x, z) => { if (z > southBank(x)) return false; const [mx, , mz] = toSource('downhill', 'dorm', [x, 0, z]); return near('downhill', 'teaching', x, z) < 66 || !!dormBlock(mx, mz, 18); };

/** 整個拿掉，順便放掉記憶體 */
export function drop(scene, test) { const gone = scene.children.filter(o => test.test(o.name)); for (const o of gone) { scene.remove(o); o.traverse(m => m.geometry?.dispose()); } return gone.length; }
/** 三個點都在範圍裡的三角形不畫。回傳新的幾何，頂點共用原本那一份 */
export function cutGeometry(geo, matrix, inside) {
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, keep = [], hit = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(matrix); hit[i] = inside(v.x, v.z, v.y, i) ? 1 : 0; }
  for (let i = 0; i < n; i += 3) { const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2; if (!(hit[a] && hit[b] && hit[c])) keep.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(keep); g.boundingSphere = geo.boundingSphere; return g;
}
/** 同款一批的東西：範圍裡的拿掉，後面的往前補，數量變少 */
export function cutInstances(m, inside) {
  let n = 0; for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M); v.setFromMatrixPosition(M).applyMatrix4(m.matrixWorld); if (inside(v.x, v.z, v.y)) continue; if (n !== i) { m.setMatrixAt(n, M); if (m.instanceColor) m.instanceColor.array.copyWithin(n * 3, i * 3, i * 3 + 3); } n++; }
  const cut = m.count - n; m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; return cut;
}
/** 借用山下的木柵市街，放到另一張地圖。只留 keep 的 */
function borrowTown(place, keep, material = town.material) {
  const src = [], c = new THREE.Color(); for (let i = 0; i < town.count; i++) { town.getMatrixAt(i, M); v.setFromMatrixPosition(M); if (keep(v.x, v.z)) src.push(i); }
  const t = new THREE.InstancedMesh(town.geometry, material, src.length); src.forEach((i, k) => { town.getMatrixAt(i, M); t.setMatrixAt(k, M); town.getColorAt(i, c); t.setColorAt(k, c); }); t.position.set(...place.at); t.rotation.y = place.turn; t.name = '遠看版 木柵市街'; t.userData.noOcc = true; t.frustumCulled = false; return t;
}

/** 宿舍區往外看：這個範圍的坡地換成教學區的地形 */
const north = (x, z) => z < -96 || (x > 121 && z < -24);
/** 教學區的地形只蓋到這裡，再往東沿用宿舍區自己的坡地，不然會看到一道斷面 */
const eastern = (x, z) => x > 232 && z > -190;

export const SWAP = {
  downhill(scene) {
    drop(scene, /^(過橋後的舊景|山上宿舍遠景)$/);
    const sign = scene.getObjectByName('風雩走廊掛牌'); if (sign) { sign.position.set(...toViewer('downhill', 'teaching', CORRIDOR_SIGN.at)); sign.rotation.y = CORRIDOR_SIGN.yaw; }
    land.geometry = cutGeometry(land.geometry, land.matrixWorld, southern);
    cutInstances(scene.getObjectByName('遠山樹冠'), southern); cutInstances(town, (x, z) => southern(x, z) && z < -262);
    for (const f of FOLIAGE) if (f.setVisible && f.z < -150 && f.x > -30 && southern(f.x, f.z)) f.setVisible(false);
  },
  teaching(scene, place) {
    drop(scene, /^(遠景建物|遠山|山下平地)$/);
    const f = FRAME.teaching, out = (x, z) => boxDist(f, x, z) > 1, stale = (x, z) => { const [mx, , mz] = toSource('teaching', 'dorm', [x, 0, z]); return !!dormBlock(mx, mz, 1.5) || (out(x, z) && (z > 58 || !!dormBlock(mx, mz, 28))); };   // 外圍山坡上的樹：北邊和宿舍旁邊的地形換了，舊的拿掉（新的在遠看版裡）
    for (const g of scene.children) if (/^植栽 /.test(g.name)) for (const m of g.children) if (m.isInstancedMesh) cutInstances(m, stale);
    // 北邊、東邊的山和市街：跟從山下看出去是同一批。平地的部分不要，會蓋住景美溪
    const hill = new THREE.Mesh(cutGeometry(land.geometry, land.matrixWorld, (x, z, y) => (z < -150 && x > -140) || (y < 0.4 && x > -260 && z < 200)), land.material); hill.position.set(...place.downhill.at); hill.name = '遠看版 北邊的山'; hill.userData.noOcc = true; hill.frustumCulled = false;
    return [hill, borrowTown(place.downhill, (x, z) => { const [tx, , tz] = [x + place.downhill.at[0], 0, z + place.downhill.at[2]]; return boxDist(f, tx, tz) > 16 && !(tx > 0 && tx < 90 && tz < 330) && !(tx > 210 && tz < 0 && tz > -100); })];
  },
  dorm(scene, place) {
    const lawn = (x, z, m = 0) => { const [gx, , gz] = toSource('dorm', 'downhill', [x, 0, z]); return gx > -300 - m && gx < 340 + m && gz > -330 - m && gz < 190 + m; };
    // 圖外的坡地、樹和山丘：北邊、東北邊換成教學區的地形，其他方向照舊
    const slope = scene.getObjectByName('圖外山坡'); if (slope) {   // 往北出圖的柏油（比較偏藍的頂點）整條拿掉，接到教學區的那一段和圍欄外的草地都在遠看版裡
      const c = slope.geometry.attributes.color, paved = i => !!c && c.getZ(i) > c.getY(i); slope.updateMatrixWorld(true);
      slope.geometry = cutGeometry(slope.geometry, slope.matrixWorld, (x, z, y, i) => (north(x, z) && !eastern(x, z)) || (z < -94.9 && x < 125) || (z < -88 && paved(i))); }
    scene.traverse(o => { if (o.isInstancedMesh && /^圖外樹林/.test(o.name)) { o.updateMatrixWorld(true); cutInstances(o, (x, z) => north(x, z - 16)); } });
    for (const o of scene.children.slice()) if (o.isMesh && !o.isInstancedMesh && /^遠山/.test(o.name)) { o.updateMatrixWorld(true); o.geometry = cutGeometry(o.geometry, o.matrixWorld, (x, z) => x > 118 && z < 8); } else if (o.isMesh && !o.name && o.geometry.type === 'SphereGeometry' && o.scale.x > 40 && o.position.x > 118 && o.position.z < 8) scene.remove(o);
    const view = scene.getObjectByName('台北市區遠景'), woods = view?.getObjectByName('山谷樹林'); woods?.removeFromParent(); woods?.geometry.dispose();
    const city = view?.getObjectByName('台北市區大樓'); if (city) cutInstances(city, (x, z) => lawn(x, z, 45));
    return [borrowTown(place.downhill, (x, z) => x < 330 && (x > 250 || z > 40), dormFog(town.material))];
  },
};
