/** 樹與灌木：分區實例化，鏡頭外的整區不畫。 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { OUT, SPH, toon } from '../../../render/kit.js';
import { circC } from '../../../core/collision.js';
import { FOOT, PADS, PATHS, RIVERS, ROADS, W } from './layout.js';
import { along, heightAt, onLine, polyDistance, walkable, blocked } from './terrain.js';
import { rng, roadById, side } from './ground.js';
import { hillPoint } from './scenery.js';

const TRUNK = new THREE.CylinderGeometry(0.11, 0.17, 1, 5, 1, true); TRUNK.translate(0, 0.5, 0);
const BLOB = SPH;
/** 遠林與灌木：只看得到上半邊，用比較省的半球 */
const FAR = new THREE.SphereGeometry(1, 7, 2, 0, Math.PI * 2, 0, Math.PI * 0.62), LOW = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.66);
const KINDS = {
  // [樹冠球：x, y, z, 半徑][]、顏色、樹幹高
  broad: { blobs: [[0, 5.6, 0, 2.1], [1.4, 4.9, 0.6, 1.55], [-1.3, 5, -0.8, 1.6]], cols: ['#5d9450', '#6fa55a', '#4e8549', '#7dad60', '#8fae52'], trunk: 4.6 },
  forest: { blobs: [[0, 3.6, 0, 2.1]], cols: ['#4c8748', '#5a9750', '#447a45', '#6aa556', '#3e7142'], trunk: 2.6 },
  deep: { blobs: [[0, 2.9, 0, 2.3]], cols: ['#46803f', '#548f49', '#3f7440', '#639d50', '#3a6b3c'], trunk: 0, bare: true },   // 遠坡：只有樹冠，不畫樹幹和描邊
  maple: { blobs: [[0, 5.5, 0, 1.75], [1.1, 4.8, -0.4, 1.25], [-0.95, 4.7, 0.7, 1.3]], cols: ['#e08a3c', '#d9673a', '#eda24a', '#c9533a', '#9db04e'], trunk: 4.5 },
  shrub: { blobs: [[0, 0.35, 0, 0.6]], cols: ['#5d9a4e', '#79b259', '#4d8648'], trunk: 0 },
  bloom: { blobs: [[0, 0.35, 0, 0.52]], cols: ['#e98fb0', '#f2b3c6', '#d96f96'], trunk: 0 },
};
/** 一般規則：離路、平臺、房子、溪流夠遠才種 */
export function free(mx, mz, r) {
  if (ROADS.some(o => onLine(o, mx, mz)[0] < o.hw + r + 0.4) || PATHS.some(o => onLine(o, mx, mz)[0] < o.hw + r) || RIVERS.some(o => onLine(o, mx, mz)[0] < o.hw + 1.6)) return false;
  if (mz < -88 && onLine(ROADS[1], mx, mz)[0] < 9.6 + r) return false;   // 走廊旁邊留空
  // 建築正面跟馬路之間不種大樹，樓名和大門才看得到
  if (r > 1 && (onLine(ROADS[1], mx, mz)[0] < 9.6 || ROADS.slice(2).some(o => onLine(o, mx, mz)[0] < o.hw + 3.4) || (mx > -28 && mx < 2 && mz > 14 && mz < 38) || (mx > 60 && mx < 92 && mz < -72 && mz > -100) || Math.hypot(mx + 195, mz - 116) < 15 || Math.hypot(mx - 84, mz + 42) < 10 || Math.hypot(mx - 26, mz + 4) < 9 || PATHS.some(o => onLine(o, mx, mz)[0] < o.hw + r + 1.6))) return false;
  if (PADS.some(p => polyDistance(p.poly, mx, mz) < r + 0.8)) return false;
  return !Object.values(FOOT).some(p => polyDistance(p, mx, mz) < r + 0.6);
}
export function plantAll() {
  const R = rng(20271), list = [], put = (k, x, z, s = 1, solid = false) => { list.push({ k, x, z, s, a: R() * 6.28, c: KINDS[k].cols[Math.floor(R() * KINDS[k].cols.length)] }); if (solid || (KINDS[k].trunk && walkable(x, z) && !blocked(x, z))) circC(x, z, solid ? 0.34 : 0.204 * s); };
  // 環山道靠溪側的楓香，下坡段兩側都有
  const main = along(roadById('環山一道'), 1);
  for (let i = 5; i < main.length - 6; i += 6) { const p = main[i]; for (const s of p.s < 170 ? [1] : p.s < 235 ? [] : [1, -1]) { const [x, z] = side(p, s * (p.s < 170 ? 6.3 : 5.6)); if (Math.hypot(x - 195.6, z + 116.6) < 13 || (p.s > 205 && p.s < 262 && s > 0) || ROADS.slice(2).some(o => onLine(o, -x, -z)[0] < o.hw + 1.4) || PATHS.some(o => onLine(o, -x, -z)[0] < o.hw + 1.2) || Object.values(FOOT).some(q => polyDistance(q, -x, -z) < 2.6)) continue; { const red = (p.s > 58 && p.s < 118) || (p.s > 286 && p.s < 336); put(red ? (R() < 0.72 ? 'maple' : 'broad') : R() < 0.1 ? 'maple' : 'broad', x, z, 0.92 + R() * 0.24, true); } } }
  // 路旁灌木
  for (let i = 60; i < main.length - 4; i += 2) { const p = main[i]; for (const s of [1, -1]) { if (R() < 0.45) continue; const [x, z] = side(p, s * (4.5 + R() * 0.5)); if (!PATHS.some(o => onLine(o, -x, -z)[0] < o.hw + 0.8) && !ROADS.slice(2).some(o => onLine(o, -x, -z)[0] < o.hw + 0.8) && !Object.values(FOOT).some(q => polyDistance(q, -x, -z) < 1)) put(R() < 0.2 ? 'bloom' : 'shrub', x, z, 0.8 + R() * 0.5); } }
  // 廣場周圍
  for (const [x, z, k] of [[49.6, -29.6, 'broad'], [58.4, -19.6, 'broad'], [37.6, -15, 'maple'], [43, -8.6, 'broad'], [66.6, -8.8, 'broad'], [51.6, 5.2, 'broad'], [16, 21.2, 'broad'], [24, 21, 'broad'], [48, 39.4, 'maple'], [13.4, 36.4, 'broad'], [4.6, -7.4, 'broad'], [-33.6, -10, 'broad'], [-56, 38, 'maple']]) put(k, ...W([x, z]), 1.05 + R() * 0.25, true);
  // 山坡樹林：靠近路的密一點
  for (let tries = 0, n = 0; tries < 40000 && n < 2100; tries++) { const mx = -218 + R() * 350, mz = -148 + R() * 294; if (!free(mx, mz, 2.6) || Math.hypot(mx + 57, mz + 4) < 9) continue; if (list.some(t => (t.k === 'forest' || t.k === 'deep') && Math.hypot(t.x + mx, t.z + mz) < 2.5)) continue; const flat = mz < -60 && mx < 20; if (flat && R() < 0.6) continue; const far = ROADS.every(o => onLine(o, mx, mz)[0] > 22); put(far ? 'deep' : 'forest', -mx, -mz, (far ? 0.95 : 0.8) + R() * 0.7); n++; }
  // 國際大樓前的坡面：一層一層的樹籬
  for (let r = 0; r < 4; r++) for (let i = 0; i < 15; i++) { const mx = -13.6 + i * 1.05 + r * 0.4, mz = 26.6 + r * 1.75 + i * 0.42 * (r < 2 ? 1 : 0.6); if (free(mx, mz, 0.7)) put(i % 6 === 3 ? 'bloom' : 'shrub', -mx, -mz, 1.05 + R() * 0.4); }
  // 大禮堂與藝文中心臨溪的陡坡：灌木蓋住裸坡
  for (let i = 0; i < 260; i++) { const mx = -64 + R() * 68, mz = -50 + R() * 46; if (free(mx, mz, 0.6)) put('shrub', -mx, -mz, 1.3 + R() * 1.1); }
  // 地圖外圍的山也鋪上樹冠，跟裡面的樹林連成一片
  for (let i = 0; i < 520; i++) { const a = -0.35 + R() * 2.55, d = 3 + Math.pow(R(), 1.5) * 75, [x, y, z] = hillPoint(a, d); list.push({ k: 'deep', x, z, y: y - 0.6, s: 1.1 + R() * 0.9, a: R() * 6.28, c: KINDS.deep.cols[Math.floor(R() * 5)] }); }
  for (let i = 0; i < 260; i++) { const [x, y, z] = hillPoint(-0.35 + R() * 2.55, -3 + R() * 9); list.push({ k: 'deep', x, z, y: y - 0.6, s: 1 + R() * 0.7, a: R() * 6.28, c: KINDS.deep.cols[Math.floor(R() * 5)] }); }
  // 平臺外緣的坡腳：一圈樹叢蓋住擋土牆跟山坡的交界
  for (const id of ['大禮堂', '藝文中心']) { const p = PADS.find(q => q.id === id); p.poly.forEach((a, i) => { const c = p.poly[(i + 1) % p.poly.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = [(c[1] - a[1]) / l, -(c[0] - a[0]) / l]; for (let u = 0.6; u < l; u += 0.95) for (const s of [1, -1]) { const d = 1.9 + R() * 3.6, mx = a[0] + (c[0] - a[0]) * u / l + n[0] * d * s, mz = a[1] + (c[1] - a[1]) * u / l + n[1] * d * s; if (polyDistance(p.poly, mx, mz) < 1.4 || heightAt(-mx, -mz) > (p.e - 20) * 0.75 - 2 || Math.hypot(mx + 57, mz + 4) < 6) continue; list.push({ k: 'deep', x: -mx, z: -mz, y: heightAt(-mx, -mz) - 1.6, s: 0.7 + R() * 0.45, a: R() * 6.28, c: KINDS.deep.cols[Math.floor(R() * 5)] }); } }); }
  // 分區
  const cell = 60, zones = {}; for (const t of list) (zones[`${t.k === 'deep' ? '遠林' : t.k === 'forest' ? '樹林' : t.k === 'shrub' || t.k === 'bloom' ? '灌木' : '路樹'} ${Math.floor(t.x / cell)},${Math.floor(t.z / cell)}`] ??= []).push(t);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), leaf = toon('#ffffff', { }), bark = toon('#7a5a44');
  for (const [z, ts] of Object.entries(zones)) {
    const n = ts.reduce((s, t) => s + KINDS[t.k].blobs.length, 0), tn = ts.filter(t => KINDS[t.k].trunk).length, g = new THREE.Group(); g.name = '植栽 ' + z; g.userData.noOcc = true;
    const shape = z.startsWith('遠林') ? FAR : z.startsWith('灌木') ? LOW : BLOB, a = new THREE.InstancedMesh(shape, leaf, n), o = new THREE.InstancedMesh(shape, OUT, n), tr = new THREE.InstancedMesh(TRUNK, bark, Math.max(1, tn)); let i = 0, j = 0;
    const box = new THREE.Box3();
    for (const t of ts) { const K = KINDS[t.k], y = t.y ?? heightAt(t.x, t.z) - 0.1, c = Math.cos(t.a), s = Math.sin(t.a); box.expandByPoint(P.set(t.x, y, t.z)); box.expandByPoint(P.set(t.x, y + 7, t.z));
      K.blobs.forEach(([bx, by, bz, r], m) => { q.setFromAxisAngle(U, t.a + m); P.set(t.x + (bx * c - bz * s) * t.s, y + by * t.s, t.z + (bx * s + bz * c) * t.s); const R0 = r * t.s; a.setMatrixAt(i, M.compose(P, q, S.set(R0, R0 * 0.92, R0))); const e = R0 + (K.trunk ? 0.07 : 0.035); o.setMatrixAt(i, M.compose(P, q, S.set(e, e * 0.92, e))); C.set(t.c); C.offsetHSL(0, 0, m === 0 ? 0.015 : -0.025); a.setColorAt(i, C); i++; });
      if (K.trunk) { q.setFromAxisAngle(U, t.a); tr.setMatrixAt(j++, M.compose(P.set(t.x, y - 0.3, t.z), q, S.set(t.s * 1.2, (K.trunk + 0.3) * t.s, t.s * 1.2))); } }
    tr.count = tn; const sph = box.getBoundingSphere(new THREE.Sphere()); sph.radius += 3;
    const near = z.startsWith('路樹'); a.castShadow = near; a.receiveShadow = near || z.startsWith('灌木'); tr.castShadow = near;   // 樹林離路遠，不算影子
    // three r149 的實例網格用單一幾何的外接球判斷鏡頭裁切，所以每區自己帶一份幾何
    (z.startsWith('遠林') ? [a] : z.startsWith('灌木') ? [a, o] : [a, o, tr]).forEach(m => { m.geometry = m.geometry.clone(); m.geometry.boundingSphere = sph.clone(); g.add(m); });
    scene.add(g);
  }
  return list.length;
}
