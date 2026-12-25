/**
 * 靜態投影合批：減少「陰影那一輪」的繪製次數，影子的形狀與位置不變。
 *
 * 不會動的東西裡，沒被靜態烘焙（world/bake）合併的那些（有貼圖的牆、六面不同材質的方塊、會擋鏡頭的大方塊……）
 * 在陰影那一輪原本是一個一個畫，六面不同材質的方塊甚至一個要畫六次，可是畫陰影時根本不看材質。
 * 這裡把它們的形狀依區塊合成「只在陰影那一輪出現」的替身，原本的網格改成不投影。
 *
 * 做法：替身放在鏡頭平常看不到的圖層。three 畫每一幀的順序是「先排好主畫面要畫的清單，再畫陰影」，
 * 而畫陰影前會呼叫 shadow.updateMatrices()；我們在那一刻才讓鏡頭看得到替身的圖層，整幀畫完再關掉。
 * 所以替身只會進陰影，不會多畫進主畫面。
 *
 * 只收「確定不會動」的：沒有名字、不在 userData.noOcc 底下、看得到、會投影、不是 InstancedMesh 或烘焙結果，
 * 材質沒有鏤空（alphaTest）或自訂的陰影設定。跟靜態烘焙用同一個慣例：之後要用名字找到、會動、會藏起來的東西，
 * 請設 name 或 userData.noOcc。
 * 保險：每一幀抽查一小批來源，發現被藏起來、移出場景或移動了，就把那個區塊的替身拆掉、恢復成原本逐一投影，影子不會殘留或錯位。
 */
import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { sun } from '../world/environment/sky.js';
import { OUT } from './kit.js';

const LAYER = 7;      // 替身專用圖層（鏡頭預設只看圖層 0）
const CHUNK = 48;     // 跟烘焙、工具箱同一個區塊大小
const chunks = new Map();   // key → { mesh, sources: [{ o, sig }] }
const flat = [];            // 抽查用的扁平清單：{ o, sig, chunk }
let cursor = 0, built = false, dissolved = 0, sourceTotal = 0, triTotal = 0;
const PROXY_MAT = {
  [THREE.FrontSide]: new THREE.MeshBasicMaterial({ side: THREE.FrontSide, colorWrite: false }),
  [THREE.BackSide]: new THREE.MeshBasicMaterial({ side: THREE.BackSide, colorWrite: false }),
  [THREE.DoubleSide]: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }),
};

/** 這個網格能不能交給替身投影？可以的話回傳它的材質是哪一面（決定陰影畫哪一面），不行回傳 null */
function proxySide(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.castShadow || o.name) return null;
  if (o.userData.baked || o.userData.prefab || o.userData.shadowProxy || o.customDepthMaterial) return null;
  const g = o.geometry;
  if (!g || !g.attributes || !g.attributes.position || g.attributes.position.isInterleavedBufferAttribute) return null;
  if (g.morphAttributes && Object.keys(g.morphAttributes).length) return null;
  const count = g.index ? g.index.count : g.attributes.position.count;
  if (g.drawRange.start !== 0 || (g.drawRange.count !== Infinity && g.drawRange.count < count)) return null;
  const multi = Array.isArray(o.material), mats = multi ? o.material : [o.material];
  if (multi) {   // 多材質：分組要剛好涵蓋整個形狀，且每一組的材質都要在
    let covered = 0;
    for (const gr of g.groups) { if (!mats[gr.materialIndex]) return null; covered += gr.count; }
    if (covered !== count) return null;
  }
  let side = null;
  for (const m of mats) {
    if (!m || m === OUT || !m.visible || m.alphaTest > 0 || m.shadowSide !== null || m.displacementMap) return null;
    if (side === null) side = m.side; else if (side !== m.side) return null;
  }
  return side;
}

const sigOf = o => { const e = o.matrixWorld.elements; return e[0] + e[5] * 3 + e[10] * 7 + e[12] * 11 + e[13] * 13 + e[14] * 17 + e[1] * 19 + e[8] * 23; };
function inScene(o) { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === scene) return true; } return false; }

const v = new THREE.Vector3();
function build() {
  if (built) return;
  built = true;
  scene.updateMatrixWorld(true);
  const buckets = new Map();   // key → { side, items: [o] }
  const walk = o => {
    if (!o.visible || (o.userData && o.userData.noOcc)) return;
    const side = proxySide(o);
    if (side !== null) {
      const e = o.matrixWorld.elements, key = `${Math.floor(e[12] / CHUNK)},${Math.floor(e[14] / CHUNK)}|${side}`;
      let b = buckets.get(key); if (!b) { b = { side, items: [] }; buckets.set(key, b); }
      b.items.push(o);
    }
    for (const c of o.children) walk(c);
  };
  for (const c of scene.children) walk(c);
  for (const [key, b] of buckets) {
    let nv = 0, ni = 0;
    for (const o of b.items) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let pv = 0, pi = 0;
    for (const o of b.items) {
      const g = o.geometry, p = g.attributes.position, n = p.count, m = o.matrixWorld, flip = m.determinant() < 0;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos[(pv + i) * 3] = v.x; pos[(pv + i) * 3 + 1] = v.y; pos[(pv + i) * 3 + 2] = v.z; }
      const ic = g.index ? g.index.count : n;
      for (let i = 0; i < ic; i += 3) {
        const a = g.index ? g.index.getX(i) : i, bb = g.index ? g.index.getX(i + 1) : i + 1, c = g.index ? g.index.getX(i + 2) : i + 2;
        idx[pi + i] = pv + a; idx[pi + i + 1] = pv + (flip ? c : bb); idx[pi + i + 2] = pv + (flip ? bb : c);   // 鏡射過的網格把三角形繞向翻回來
      }
      pv += n; pi += ic;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, PROXY_MAT[b.side]);
    mesh.name = 'shadow-proxy'; mesh.userData.noOcc = true; mesh.userData.shadowProxy = true;
    mesh.castShadow = true; mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false; mesh.matrixWorldAutoUpdate = false;
    mesh.layers.set(LAYER);
    scene.add(mesh);
    const chunk = { key, mesh, sources: [] };
    for (const o of b.items) { const s = { o, sig: sigOf(o), chunk }; o.castShadow = false; chunk.sources.push(s); flat.push(s); }
    chunks.set(key, chunk);
    sourceTotal += b.items.length; triTotal += ni / 3;
  }
}

/** 拆掉一個區塊的替身，來源恢復成自己投影 */
function dissolve(chunk) {
  if (!chunks.has(chunk.key)) return;
  chunks.delete(chunk.key);
  for (const s of chunk.sources) { s.o.castShadow = true; s.dead = true; }
  scene.remove(chunk.mesh); chunk.mesh.geometry.dispose();
  dissolved++;
}

/** 每一幀呼叫：抽查一小批來源還在不在原位 */
export function checkShadowProxies(n = 48) {
  if (!flat.length) return;
  for (let k = 0; k < n; k++) {
    cursor = (cursor + 1) % flat.length;
    const s = flat[cursor];
    if (s.dead) continue;
    if (!inScene(s.o) || Math.abs(sigOf(s.o) - s.sig) > 1e-3) dissolve(s.chunk);
  }
}

// 陰影那一輪才讓鏡頭看得到替身的圖層；整幀畫完（以及下一幀開始排清單之前）關掉
let cam = null;
const baseUpdate = sun.shadow.updateMatrices;
sun.shadow.updateMatrices = function (light, vp) { if (cam && chunks.size) cam.layers.enable(LAYER); return baseUpdate.call(this, light, vp); };
const before0 = scene.onBeforeRender, after0 = scene.onAfterRender;
scene.onBeforeRender = function (r, s, camera, rt) { cam = camera; camera.layers.disable(LAYER); before0.call(this, r, s, camera, rt); };
scene.onAfterRender = function (r, s, camera) { camera.layers.disable(LAYER); after0.call(this, r, s, camera); };

// 等所有模組載入完（含手機「小東西不投影」那一步）再合
setTimeout(build, 0);

/** 統計（給 ?perf 和測試看） */
export const shadowProxyStats = () => ({ built, chunks: chunks.size, sources: sourceTotal, triangles: Math.round(triTotal), dissolved });
