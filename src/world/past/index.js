/**
 * 「以前的樣子」：照遊戲的建模風格蓋的 3D 小場景，給時光相機（ui/culture/lens.js）和小照片（ui/culture/photo.js）用。
 *
 * 一個場景一個檔案，在 scenes/<代號>.js（支線自己的放在 systems/culture/lines/<代號>/），預設匯出：
 *   {
 *     title: '當年的校門',                         給報讀軟體唸的名字
 *     build(kit) { …; return { update(t, dt) {} } }  蓋模型。kit 是工具（kit.js），蓋出來的東西都在這個場景裡，不會跑到校園；回傳值可省略
 *     views: { main: [相機 x,y,z, 看向 x,y,z, 視角], … }  取景。photo('old-gate#sign') 會用到。視角是 4：3 畫面的上下角度，
 *                                                  畫面變窄時左右看得到的範圍不變
 *     pins: { 名字: [[x,y,z], …] }                 時光相機要疊在今天某個東西上的點（activity 寫 pastPin）
 *     bounds: 半徑幾公尺（影子的範圍，預設 24）；center: [x, z] 影子的中心；sky: 'day'（預設）、'dusk' 傍晚、'night' 晚上、'none' 不要天空
 *     base: 'campus'                                不自己做天地：拍小照片的那一瞬間，把蓋出來的東西放進現在的山下校園
 *     staged: ['first-day']                         配 base: 'campus' 用：這幾個取景是重現以前的事，角落照樣標「示意」
 *     alone: true                                   配 base: 'campus' 用：拍的時候把現在的路人藏起來
 *   }
 * build 的回傳值（都可以省略）：
 *   update(秒, 這一幀幾秒)   會動的東西。拿到任何秒數都要畫得出來，因為小照片只拍一瞬間
 *   look(取景名)             拍這個取景之前先叫一次，用來換樣子（橋拆了、河填了）
 *   moving: true             影子每一幀重畫（會動的東西有影子才需要，手機上比較慢）
 *   dispose()                自己多開的東西在這裡放掉
 *   其他名字                 直接掛在場景上，給時光相機用（river、rise）
 * 不會動的純色東西會自動合併成兩三個網格，所以儘管用小方塊拼；會動、之後要改的，設 name 就不會被合併。
 * 燈光、天空、霧、後製都跟校園同一組，看起來才會是同一個遊戲。
 */
import * as THREE from 'three';
import { GRAD, OUT } from '../../render/kit.js';
import { SUN, sky } from '../environment/sky.js';
import { makeKit } from './kit.js';
import { SCENES } from './registry.js';

for (const [path, get] of Object.entries(import.meta.glob('./scenes/*.js'))) SCENES[path.match(/([^/]+)\.js$/)[1]] ??= get;

/* ---------- 合併：跟 world/bake 同一套規則，只合併這個場景裡沒有名字的純色東西 ---------- */
const SOLID = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD }), SOLID2 = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD, side: THREE.DoubleSide }), PLAIN = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
function kindOf(o) {
  const m = o.material; if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(m)) return null;
  if (m === OUT) return OUT; if (m.map || m.alphaMap || m.transparent || m.opacity < 1 || m.emissive?.getHex()) return null;
  return m.isMeshToonMaterial ? (m.side === THREE.DoubleSide ? SOLID2 : SOLID) : m.isMeshBasicMaterial && m.side !== THREE.BackSide ? PLAIN : null;
}
const flipN = new THREE.Matrix3();
/** 一批網格的三角形直接寫進一個大陣列：不複製、不建暫存的幾何，十幾萬個頂點只要幾毫秒 */
function pour({ mat, list, count }) {
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), tint = mat === OUT ? null : new Float32Array(count * 3); let k = 0;
  for (const o of list) {
    let g = o.geometry; if (!g.attributes.normal) { g = g.clone(); g.computeVertexNormals(); }
    const p = g.attributes.position.array, q = g.attributes.normal.array, ix = g.index?.array, n = ix ? ix.length : p.length / 3, e = o.matrixWorld.elements, m = flipN.getNormalMatrix(o.matrixWorld).elements, back = o.matrixWorld.determinant() < 0, c = o.material.color, own = o.material.vertexColors && g.attributes.color;
    for (let i = 0; i < n; i++) {
      const j = back && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i, v = ix ? ix[j] : j, a = v * 3, x = p[a], y = p[a + 1], z = p[a + 2], nx = q[a], ny = q[a + 1], nz = q[a + 2];   // 鏡射過的要把三角形反過來，不然會變成裡面朝外
      pos[k] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const u = m[0] * nx + m[3] * ny + m[6] * nz, w = m[1] * nx + m[4] * ny + m[7] * nz, h = m[2] * nx + m[5] * ny + m[8] * nz, l = 1 / (Math.sqrt(u * u + w * w + h * h) || 1); nor[k] = u * l; nor[k + 1] = w * l; nor[k + 2] = h * l;
      if (tint) { tint[k] = own ? c.r * own.getX(v) : c.r; tint[k + 1] = own ? c.g * own.getY(v) : c.g; tint[k + 2] = own ? c.b * own.getZ(v) : c.b; } k += 3;
    }
    if (g !== o.geometry) g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); if (tint) g.setAttribute('color', new THREE.BufferAttribute(tint, 3)); return g;
}
function bake(root) {
  root.updateMatrixWorld(true); const bins = new Map(), gone = new Set();
  const walk = o => {
    if (o !== root && (o.name || !o.visible)) return; const mat = kindOf(o);
    if (mat) {
      const key = `${mat.uuid} ${o.castShadow} ${o.receiveShadow}`; if (!bins.has(key)) bins.set(key, { mat, cast: o.castShadow && mat !== OUT, recv: o.receiveShadow && mat !== OUT, list: [], count: 0 });
      const b = bins.get(key); b.list.push(o); b.count += o.geometry.index?.count ?? o.geometry.attributes.position.count; gone.add(o);
    }
    o.children.forEach(walk);
  };
  walk(root); const made = [...bins.values()].map(b => { const m = new THREE.Mesh(pour(b), b.mat); m.castShadow = b.cast; m.receiveShadow = b.recv; m.name = 'baked'; return m; });
  for (const o of gone) { if (o.children.some(c => !gone.has(c))) o.layers.disableAll(); else o.removeFromParent(); }   // 底下還掛著招牌之類的，只把自己藏起來
  if (made.length) root.add(...made);
}

/* ---------- 天光：白天跟校園完全一樣（world/environment/sky.js），傍晚和晚上只換顏色 ---------- */
const LIGHT = {
  day: { hemi: ['#bfe0ff', '#a89a7a', 0.74], sun: ['#fff1d4', 1.7], fog: '#cfe8f7' },
  dusk: { hemi: ['#d8c0e0', '#a07a5c', 0.7], sun: ['#ffb27a', 1.45], fog: '#efb893', top: '#4a5a9c', low: '#f6b27c' },
  night: { hemi: ['#8ea6ea', '#3c4668', 0.66], sun: ['#b9ccff', 0.62], fog: '#2c3d6e', top: '#0e1838', low: '#34497f' },
};
function makeDome(kind) {
  const L = LIGHT[kind]; let dome;
  if (!L.top) dome = new THREE.Mesh(sky.geometry, sky.material);
  else {
    const g = new THREE.SphereGeometry(450, 24, 14), p = g.attributes.position, a = new THREE.Color(L.low), b = new THREE.Color(L.top), c = new THREE.Color(), v = new Float32Array(p.count * 3); g.userData.own = true;
    for (let i = 0; i < p.count; i++) c.copy(a).lerp(b, Math.min(1, Math.max(0, p.getY(i) / 260)) ** 0.7).toArray(v, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(v, 3)); dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  }
  // 天空永遠跟著鏡頭走
  dome.frustumCulled = false; dome.renderOrder = -1; dome.onBeforeRender = (_, __, cam) => { dome.position.setFromMatrixPosition(cam.matrixWorld); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, dome.matrixWorld); }; return dome;
}
/** 一組天光、太陽、天空、霧。center 是影子的中心 [x, y, z]，R 是影子的半徑。小照片拍校園時也用這一組（ui/culture/photo.js） */
export function makeLight(kind = 'day', center = [0, 0, 0], R = 24, fine = false) {
  const L = LIGHT[kind] || LIGHT.day, sun = new THREE.DirectionalLight(...L.sun), c = sun.shadow.camera, [x, y, z] = center, list = [new THREE.HemisphereLight(...L.hemi), sun, sun.target];
  sun.castShadow = true; sun.shadow.mapSize.setScalar(fine ? 2048 : 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 170; sun.position.set(x + SUN.x * 70, y + SUN.y * 70, z + SUN.z * 70); sun.target.position.set(x, y, z);
  if (kind !== 'none') list.push(makeDome(LIGHT[kind] ? kind : 'day'));
  return { list, sun, fog: new THREE.Fog(L.fog, 140, 560), dispose() { sun.shadow.dispose(); sun.dispose(); const d = list[3]; if (d && d.geometry !== sky.geometry) { d.geometry.dispose(); d.material.dispose(); } } };
}

/* ---------- 收場景：開始蓋之後才產生的模型和貼圖全部放掉 ----------
 * three 的幾何和貼圖都有流水編號。蓋之前先記下編到幾號，收的時候編號比較小的是校園本來就有的（樹、遠山、GRAD），留著；
 * 比較大的就是為了這個場景做的。所以場景裡用 kit 的工具、bits.js 的零件，還是自己 new 一個，都不用標記。
 * 就算放掉的東西剛好有人留著下次再用，three 也會自動重新送進顯示卡，不會壞。toon() 的共用材質不放，不然著色器要重新編譯。 */
const count = () => ({ geometry: new THREE.BufferGeometry().id, texture: new THREE.Texture().id });
function sweep(roots, since, mine) {
  const geometries = new Set(), textures = new Set(), materials = new Set();
  for (const root of roots) root.traverse(o => {
    o.skeleton?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.geometry?.id > since.geometry) geometries.add(o.geometry);
    for (const m of [o.material].flat()) {
      if (!m) continue; if (mine(m)) materials.add(m);
      for (const v of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u?.value)]) if (v?.isTexture && v.id > since.texture) { textures.add(v); materials.add(m); }
    }
  });
  for (const list of [geometries, textures, materials]) for (const x of list) x.dispose();
}

/** 分兩步蓋：先捏模型，finish() 再合併、打光。時光相機和小照片把兩步放在不同幀，畫面才不會停住 */
export function raise(def, { fine = false } = {}) {
  const since = count(), group = new THREE.Group(), kit = makeKit(group), { dispose: tidy, ...live } = def.build(kit) || {};
  return { finish() {
    const scene = new THREE.Scene(), [x, z] = def.center || [0, 0], light = makeLight(def.sky || 'day', [x, 0, z], def.bounds || 24, fine); bake(group); scene.add(group);
    light.sun.shadow.autoUpdate = !!live.moving; light.sun.shadow.needsUpdate = true; scene.add(...light.list); scene.fog = light.fog;
    return {
      def, scene, group, kit, sun: light.sun, ...live,
      dispose() {
        try { tidy?.(); } catch (error) { console.warn('[culture] 收場景', error); }
        sweep([scene, group], since, kit.mine); light.dispose(); kit.dispose();   // group 可能被借到別的場景，所以兩個都找
      },
    };
  } };
}
/** 照定義蓋出一個可以畫的場景。同步，用完要 dispose()。fine：影子細一倍，時光相機在電腦上用 */
export const makeStage = (def, options) => raise(def, options).finish();
/** 下載場景的定義 */
export async function getScene(id) { const get = SCENES[id]; if (!get) throw new Error(`沒有這個場景：${id}`); const m = await get(); return m.default || m; }
/** 下載並蓋出代號是 id 的場景 */
export const openStage = async id => makeStage(await getScene(id));
