/**
 * 圖外的坡地、出圖的道路與樹林（看得到但走不到；純幾何，可在 Node 測試）。
 *
 * 原本圖外是一整片低 12 到 15 公尺的平地，從外面和空中看，宿舍區像一張有土黃色側板的桌子。
 * 照實拍（宿舍空拍、大草坪）：東邊、南邊是接著往上的樹林山坡，西邊是河岸，北邊往台北市區下降。
 * 坡地邊緣和地圖邊同高，路順著出圖再走一段，沒入樹林。
 */
import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R } from './layout.js';
import { heightAt } from './terrain.js';
import { ROADS } from './roads.js';
import { ASPHALT, LIFT } from './road-model.js';
import { outerCrownGeometry } from './trees.js';
import { valleyDrop } from './taipei-view.js';

const smooth = t => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const inside = (x, z) => x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1;
const clampIn = (x, z) => [Math.max(R.x0 + 0.05, Math.min(R.x1 - 0.05, x)), Math.max(R.z0 + 0.05, Math.min(R.z1 - 0.05, z))];

/** 地圖邊某一點的地面高度（往內取一點點，避免落在邊界外的補區）。 */
const edges = new Map();
function edgeHeight(x, z) {
  const [bx, bz] = clampIn(x, z), key = `${bx.toFixed(1)},${bz.toFixed(1)}`;
  let h = edges.get(key);
  if (h === undefined) edges.set(key, h = heightAt(bx, bz));
  return h;
}

/** 圖外的地面高度：邊界同高；東、南往上接樹林山坡，西側略降到河岸，北側往山谷下降。 */
export function outerHeight(x, z) {
  const [bx, bz] = clampIn(x, z), d = Math.hypot(x - bx, z - bz), h = edgeHeight(x, z);
  const north = Math.max(0, R.z0 - z) / Math.max(1e-6, d), west = Math.max(0, R.x0 - x) / Math.max(1e-6, d);
  const up = Math.max(0, 1 - north * 1.6 - west * 1.6);
  // 東、南坡：出圖後先平 6 公尺，再爬升約 13 公尺；遠處起伏一點。
  const rise = up * (13 * smooth((d - 6) / 75) + 1.6 * Math.sin(x * 0.045 + z * 0.03) * smooth(d / 40));
  // 北側比較陡：東段從第三層一路降到山谷。
  const settle = (1 - up) * smooth(d / (north > 0.5 ? 26 : 38));
  return h + rise + (-0.6 - h) * settle - valleyDrop(x, z);
}

/** 沿地圖邊一圈往外的點：每邊每隔約 10 公尺一點，四個角各補幾個斜方向。 */
function loop() {
  const out = [], side = (a, b, n) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(l / 10); for (let i = 0; i <= k; i++) out.push([a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k, ...n]); };
  const corner = (x, z, a0) => { for (let i = 1; i < 4; i++) { const a = a0 + Math.PI / 2 * i / 4; out.push([x, z, Math.cos(a), Math.sin(a)]); } };
  side([R.x0, R.z0], [R.x1, R.z0], [0, -1]); corner(R.x1, R.z0, -Math.PI / 2);
  side([R.x1, R.z0], [R.x1, R.z1], [1, 0]); corner(R.x1, R.z1, 0);
  side([R.x1, R.z1], [R.x0, R.z1], [0, 1]); corner(R.x0, R.z1, Math.PI / 2);
  side([R.x0, R.z1], [R.x0, R.z0], [-1, 0]); corner(R.x0, R.z0, Math.PI);
  return out;
}

function groundGeometry() {
  const ring = loop(), D = [0, 3, 9, 20, 38, 64, 105, 180, 330], rows = D.map(d => ring.map(([x, z, nx, nz]) => {
    const px = x + nx * d, pz = z + nz * d; return [px, d ? outerHeight(px, pz) : edgeHeight(x, z) - 0.02, pz];
  }));
  const pos = [], n = ring.length;
  for (let j = 1; j < D.length; j++) for (let i = 0; i < n; i++) {
    const k = (i + 1) % n, a = rows[j - 1][i], b = rows[j - 1][k], c = rows[j][k], d = rows[j][i];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** 出圖的路：沿路線再走一段，貼著圖外坡地。 */
function roadGeometry() {
  const pos = [];
  for (const road of ROADS) for (let i = 1; i < road.line.length; i++) {
    const p = road.line[i - 1], q = road.line[i], l = Math.hypot(q.x - p.x, q.z - p.z), n = Math.max(1, Math.ceil(l / 4)), nx = -(q.z - p.z) / l, nz = (q.x - p.x) / l;
    for (let k = 0; k < n; k++) {
      const at = t => { const x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t, y = outerHeight(x, z) + LIFT.road + 0.12; return [[x - nx * road.half, y, z - nz * road.half], [x + nx * road.half, y, z + nz * road.half]]; };
      const [a, b] = at(k / n), [d, c] = at((k + 1) / n), m = [(a[0] + c[0]) / 2, (a[2] + c[2]) / 2];
      if (inside(...m)) continue;
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
const onRoad = (x, z) => ROADS.some(r => r.line.some((q, i) => {
  if (!i) return false;
  const p = r.line[i - 1], dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - p.x - dx * t, z - p.z - dz * t) < r.half + 3;
}));

const GREENS = ['#3f8a3c', '#4c9a47', '#357a3f', '#5cb150', '#2f7040', '#6fa440'];
/** 圖外樹林的樹冠 [x, y, z, 水平半徑, 垂直半徑, 顏色]。越遠越大越疏；北側留給台北市景，西側矮一點。 */
export function outerCrowns() {
  let s = 90210; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, list = [];
  const band = (d0, d1, step, r0, r1) => {
    for (let x = R.x0 - d1; x <= R.x1 + d1; x += step) for (let z = R.z0 - 40; z <= R.z1 + d1; z += step) {
      const px = x + (rnd() - 0.5) * step * 0.7, pz = z + (rnd() - 0.5) * step * 0.7, [bx, bz] = clampIn(px, pz), d = Math.hypot(px - bx, pz - bz);
      if (d < d0 || d >= d1) continue;
      const west = px < R.x0, k = west ? 0.72 : 1;
      // 北側只在東段（看台北 101 的視線以外）種一條，把出圖的路收進樹林。
      if (pz < R.z0 && (px < 26 || d > 34)) continue;
      // 西側是河岸：只種一條矮樹，看得到遠處。
      if (west && (d > 26 || pz < -40)) continue;
      if (d < 40 && onRoad(px, pz)) continue;
      const r = (r0 + rnd() * (r1 - r0)) * k, h = r * (0.75 + rnd() * 0.25);
      list.push([px, outerHeight(px, pz) + h * 0.62, pz, r, h, GREENS[Math.floor(rnd() * GREENS.length)]]);
    }
  };
  band(3, 22, 7.8, 3.9, 5.4); band(22, 78, 15.5, 7.6, 10.4);
  return list;
}

/** 整組圖外景物：坡地（含出圖的路，用頂點色分）、分東與西南兩塊合批的樹林。 */
export function createOutskirts() {
  const root = new THREE.Group(); root.name = '圖外坡地與樹林';
  const paint = (g, hex) => { const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
  const land = mergeBufferGeometries([paint(groundGeometry(), '#5c9a48'), paint(roadGeometry(), ASPHALT)]);
  const ground = new THREE.Mesh(land, new THREE.MeshToonMaterial({ vertexColors: true })); ground.name = '圖外山坡'; ground.userData.noOcc = true; root.add(ground);
  const shape = outerCrownGeometry(), leaf = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true }), blocks = new Map();
  for (const c of outerCrowns()) { const key = c[0] > 60 || c[2] < R.z0 ? '東' : '西南'; (blocks.get(key) ?? blocks.set(key, []).get(key)).push(c); }
  const o = new THREE.Object3D(), color = new THREE.Color();
  for (const [key, list] of blocks) {
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (const [x, y, z, r] of list) { box.expandByPoint(v.set(x - r, y - r, z - r)); box.expandByPoint(v.set(x + r, y + r, z + r)); }
    const center = box.getCenter(new THREE.Vector3()), g = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) g.setAttribute(k, shape.attributes[k]);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), box.getSize(new THREE.Vector3()).length() / 2);
    const m = new THREE.InstancedMesh(g, leaf, list.length);
    list.forEach(([x, y, z, r, h, hex], i) => { o.position.set(x - center.x, y - center.y, z - center.z); o.rotation.set(0, x * 1.7, 0); o.scale.set(r, h, r); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, color.set(hex)); });
    m.position.copy(center); m.frustumCulled = true; m.name = `圖外樹林 ${key}`; m.userData.noOcc = true; root.add(m);
  }
  return root;
}
