/**
 * 遠山：依真實地形重建的二格山系，從校園看出去的方位與實景相同。
 *
 * 看得到什麼（從四維堂前廣場）：
 *   正南方是樟山與山上校區，後面是待老坑山；東南方是指南山（指南宮）、鵝角格山；
 *   東方最高的是猴山岳，後面淡藍色的是二格山；北邊是萬壽路一帶的矮丘；西邊是木柵市街。
 * 貓空纜車與其他地標在 maokong-gondola.js。資料來源寫在 mountains-data.js 開頭。
 *
 * 只是背景：沒有碰撞、不投影、不做描邊（跟天空、雲一樣）。
 */
import * as THREE from 'three';
import { MOBILE, scene } from '../../core/engine.js';
import { GRAD, canvasTex } from '../../render/kit.js';
import { JINGMEI, RIV, onLine } from '../layout.js';
import { DATA, HEIGHTS } from './mountains-data.js';

/**
 * 遠山吃霧的程度：山腳（300 公尺內）跟校園地面一樣，往後逐漸只算 0.58 倍，
 * 遠山會變淡但不會整片消失；下雨變暗時照樣跟著變。
 */
const FOG_FAR = 0.58;
function farToon(extra) {
  const m = new THREE.MeshToonMaterial(Object.assign({ gradientMap: GRAD }, extra));
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', `#ifdef USE_FOG\nvFogDepth = -mvPosition.z * mix(1.0, ${FOG_FAR.toFixed(2)}, smoothstep(300.0, 560.0, -mvPosition.z));\n#endif`); };
  m.customProgramCacheKey = () => 'far-toon';
  return m;
}
/** 固定種子的亂數：每次進遊戲山上的樹都長在同一個地方 */
function seeded(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ---------- 解開高度資料 ---------- */
const { az, r0, rows, rm, zc, hm } = DATA, cols = az.length;
const raw = atob(HEIGHTS), H = new Float32Array(cols * rows);
for (let i = 0; i < H.length; i++) H[i] = (raw.charCodeAt(i * 2) + raw.charCodeAt(i * 2 + 1) * 256) / 65535 * (hm + 1) - 1;
const T = Array.from({ length: rows }, (_, j) => Math.pow(j / (rows - 1), DATA.pow));
const radius = (i, j) => r0[i] + (rm - r0[i]) * T[j];

/* ---------- 山體 ---------- */
// 近山是校園樹木的綠，越遠越偏青藍；山谷深、稜線亮
const NEAR_LOW = new THREE.Color('#3f7a45'), NEAR_TOP = new THREE.Color('#6fa653');
const FAR_LOW = new THREE.Color('#5a8fa3'), FAR_TOP = new THREE.Color('#78a9b0');
const PLAIN = new THREE.Color('#728944');
const pos = new Float32Array(cols * rows * 3), col = new Float32Array(cols * rows * 3), c = new THREE.Color(), c2 = new THREE.Color();
for (let i = 0; i < cols; i++) {
  const a = az[i] * Math.PI / 180, sx = -Math.sin(a), sz = Math.cos(a);
  for (let j = 0; j < rows; j++) {
    const k = (i * rows + j) * 3, r = radius(i, j), y = H[i * rows + j];
    // 平地藏到校園地面底下，只露出山，兩層地面才不會打架
    pos[k] = sx * r; pos[k + 1] = y < 0.5 ? -0.6 : y + 0.1; pos[k + 2] = sz * r + zc;
    // 跟左右鄰居比：凸出來的是稜線，凹進去的是山溝
    const L = H[((i + cols - 1) % cols) * rows + j], R = H[((i + 1) % cols) * rows + j], U = H[i * rows + Math.max(0, j - 1)], D = H[i * rows + Math.min(rows - 1, j + 1)];
    const ridge = Math.max(-1, Math.min(1, (y - (L + R + U + D) / 4) * 0.55));
    const up = Math.min(1, 0.40 + ridge * 0.26 + y / 330);
    c.copy(NEAR_LOW).lerp(NEAR_TOP, Math.max(0, up));
    c2.copy(FAR_LOW).lerp(FAR_TOP, Math.max(0, up));
    c.lerp(c2, smooth(440, 680, r));
    c.lerp(PLAIN, 1 - smooth(1.5, 13, y));
    col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
  }
}
const index = [];
for (let i = 0; i < cols - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = a + rows; index.push(a, b, a + 1, b, b + 1, a + 1); }
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(index); geo.computeVertexNormals();
{ // 頭尾兩欄是同一條線，法線取平均才看不出接縫
  const n = geo.attributes.normal, last = (cols - 1) * rows, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let j = 0; j < rows; j++) { v.fromBufferAttribute(n, j).add(w.fromBufferAttribute(n, last + j)).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(last + j, v.x, v.y, v.z); }
}
const land = new THREE.Mesh(geo, farToon({ vertexColors: true }));
land.name = '遠山'; land.userData.noOcc = true; land.matrixAutoUpdate = false; scene.add(land);

/** 遠景地面高度：給纜車、樹、房子貼地用（i 是方位索引，可以是小數） */
function sample(i, j) {
  const i0 = Math.min(cols - 2, Math.floor(i)), j0 = Math.min(rows - 2, Math.floor(j)), u = i - i0, v = j - j0, h = (a, b) => H[a * rows + b];
  const a = (az[i0] + (az[i0 + 1] - az[i0]) * u) * Math.PI / 180, r = radius(i0, j0) * (1 - u) * (1 - v) + radius(i0 + 1, j0) * u * (1 - v) + radius(i0, j0 + 1) * (1 - u) * v + radius(i0 + 1, j0 + 1) * u * v;
  return { x: -Math.sin(a) * r, y: (h(i0, j0) * (1 - u) + h(i0 + 1, j0) * u) * (1 - v) + (h(i0, j0 + 1) * (1 - u) + h(i0 + 1, j0 + 1) * u) * v, z: Math.cos(a) * r + zc, r };
}

/** 任一點的山坡高度（讓指南宮這類地標貼地） */
function slopeAt(x, z) {
  const r = Math.hypot(x, z - zc), start = az[0]; let a = Math.atan2(-x, z - zc) * 180 / Math.PI; while (a < start) a += 360; while (a >= start + 360) a -= 360;
  let i = 0; while (i < cols - 2 && az[i + 1] < a) i++;
  const u = (a - az[i]) / (az[i + 1] - az[i]), base = r0[i] * (1 - u) + r0[i + 1] * u, t = Math.min(1, Math.max(0, (r - base) / (rm - base)));
  return sample(i + u, Math.pow(t, 1 / DATA.pow) * (rows - 1)).y;
}

/* ---------- 山上的樹冠：近的山坡看得出一叢一叢 ---------- */
const rnd = seeded(1927), o = new THREE.Object3D(), tint = new THREE.Color();
const TREES = MOBILE ? 1000 : 2200;
const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), farToon({ flatShading: true }), TREES);
const GREENS = ['#4a8a44', '#569a48', '#62a84e', '#418550', '#6bb053'].map(s => new THREE.Color(s)), HAZE = new THREE.Color('#6fa892');
let n = 0;
for (let k = 0; k < TREES * 14 && n < TREES; k++) {
  const p = sample(rnd() * (cols - 1), 1 + Math.pow(rnd(), 1.25) * (rows - 14));
  if (p.y < 5 || p.y > 45 || p.r > 440 || rnd() > 1.5 - p.r / 400) continue;
  const s = (2.3 + rnd() * 2.7) * (0.75 + p.r / 760);
  o.position.set(p.x, p.y - s * 0.1, p.z); o.rotation.set(rnd() * 0.5, rnd() * 6.28, rnd() * 0.5); o.scale.set(s * 1.25, s * (0.72 + rnd() * 0.3), s * 1.25); o.updateMatrix();
  crowns.setMatrixAt(n, o.matrix); crowns.setColorAt(n, tint.copy(GREENS[Math.floor(rnd() * GREENS.length)]).lerp(HAZE, smooth(300, 460, p.r) * 0.7)); n++;
}
crowns.count = n; crowns.name = '遠山樹冠'; crowns.userData.noOcc = true; crowns.frustumCulled = false; scene.add(crowns);

/* ---------- 木柵市街：西邊與北邊平地上的房子 ---------- */
const HOUSES = MOBILE ? 130 : 260;
const houseGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
{ const uv = houseGeo.attributes.uv; for (let i = 8; i < 16; i++) uv.setXY(i, 0.01, 0.01); }   // 屋頂不畫窗
const facade = canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#7f97a6';
  for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) g.fillRect(5 + x * 15, 5 + y * 12, 9, 6);
});
const town = new THREE.InstancedMesh(houseGeo, farToon({ map: facade }), HOUSES);
const WALLS = ['#e9e2d2', '#dcd6c8', '#e8cfb8', '#d9dfe2', '#e3d3c4', '#cfd8d3'].map(s => new THREE.Color(s));
n = 0;
for (let k = 0; k < HOUSES * 30 && n < HOUSES; k++) {
  const i = rnd() * (cols - 1), p = sample(i, 4 + rnd() * (rows - 16)), deg = az[Math.floor(i)] % 360;
  if (p.y > 3.2 || p.r < 270 || !(deg > 205 || deg < 62)) continue;   // 南邊與東邊是山，不放房子
  if (Math.min(onLine(JINGMEI, p.x, p.z)[0], onLine(RIV, p.x, p.z)[0]) < 32 || (p.x < 232 && p.z < 10 && p.z > -330)) continue;   // 景美溪、指南溪和河濱公園裡沒有房子
  o.position.set(p.x, p.y - 0.6, p.z); o.rotation.set(0, -0.2 + Math.floor(rnd() * 2) * Math.PI / 2, 0); o.scale.set(9 + rnd() * 13, 6 + Math.pow(rnd(), 2) * 14, 9 + rnd() * 10); o.updateMatrix();
  town.setMatrixAt(n, o.matrix); town.setColorAt(n, WALLS[Math.floor(rnd() * WALLS.length)]); n++;
}
town.count = n; town.name = '木柵市街'; town.userData.noOcc = true; town.frustumCulled = false; scene.add(town);

export { farToon, land, slopeAt, town };
