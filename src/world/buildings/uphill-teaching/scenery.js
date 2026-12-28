/** 銅像廣場、精神堡壘、公車站、路燈、告示、停放的車，以及四周的遠景。 */
import * as THREE from 'three';
import { scene } from '../../../core/engine.js';
import { canvasTex, basic, hText, toon, vText } from '../../../render/kit.js';
import { circC, obbC } from '../../../core/collision.js';
import { Batch } from './batch.js';
import { BOUND, FOOT, PADS, PATHS, ROADS, STATUE, STOP, W, Y } from './layout.js';
import { along, heightAt, onLine, polyDistance } from './terrain.js';
import { rng, roadById, side } from './ground.js';
import { posterColumn } from './corridor.js';

const sign = (tex, w, h, x, y, z, yaw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic({ map: tex, transparent: true })); m.position.set(x, y, z); m.rotation.y = yaw; m.userData.noOcc = true; scene.add(m); return m; };

export function buildStatue() {
  const b = new Batch(), [x, z] = W([STATUE.x, STATUE.z]), y0 = Y(STATUE.y), D = '#76705c', L = '#8d866e', S1 = '#a39b80', [fx, fz] = W([-172, 99]), face = Math.atan2(fx - x, fz - z);
  const M = new THREE.Matrix4(), base = new THREE.Matrix4().makeRotationY(face).setPosition(x, 0, z), q = new THREE.Quaternion(), P = (X, Y1, Z, sx, sy, sz, rx = 0, ry = 0, rz = 0) => M.compose(new THREE.Vector3(X, Y1, Z), q.setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).premultiply(base).clone();
  // 圓形臺階，踏面邊緣一圈淺色
  for (let i = 0; i < STATUE.n; i++) { const r = STATUE.r - i * STATUE.run, t = y0 + (i + 1) * STATUE.rise; b.cyl(x, z, y0 - 0.5, t, r, r, i % 2 ? '#b9b4a8' : '#c2bdb1', 40, 0.025); b.cyl(x, z, t - 0.05, t + 0.012, r + 0.02, r + 0.02, '#dedacf', 40, 0); if (i < STATUE.n - 1) b.cyl(x, z, t + 0.008, t + 0.016, r - 0.09, r - 0.09, i % 2 ? '#b9b4a8' : '#c2bdb1', 40, 0); }
  const y = y0 + STATUE.n * STATUE.rise, BX = new THREE.BoxGeometry(1, 1, 1);
  const C4 = new THREE.CylinderGeometry(0.72, 0.9, 1, 4, 1); C4.rotateY(Math.PI / 4); const flatN = C4.toNonIndexed(); flatN.computeVertexNormals();
  b.geo(BX, P(0, y + 0.25, 0, 3, 0.5, 4.2), '#a8a49b', 0.05); b.geo(flatN, P(0, y + 2.1, 0, 1.75, 3.3, 2.7), '#c4c0b6', 0.05); b.geo(BX, P(0, y + 3.86, 0, 1.95, 0.24, 3.1), '#d2cec4', 0.04);
  // 馬與騎士：圓滑的銅色量體。tube 沿一串點長出漸細的管子（脖子、腿、尾巴、手臂）
  const T = y + 3.98, S = new THREE.SphereGeometry(1, 12, 9), G = (X, Y1, Z, a, h, d, col = D, rx = 0) => b.geo(S, P(X, T + Y1, Z, a, h, d, rx), col, 0.03);
  const tube = (pts, col = D) => { for (let i = 0; i + 1 < pts.length; i++) { const [p, r0] = pts[i], [v, r1] = pts[i + 1], A = new THREE.Vector3(...p), B = new THREE.Vector3(...v), g = new THREE.CylinderGeometry(r1, r0, A.distanceTo(B), 8, 1), m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5).add(new THREE.Vector3(0, T, 0)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1)); b.geo(g, m.premultiply(base), col, 0.025); if (i) b.geo(new THREE.SphereGeometry(r0 * 1.03, 8, 6), P(p[0], T + p[1], p[2], 1, 1, 1), col, 0.02); } };
  G(0, 1.62, -0.05, 0.47, 0.5, 1.08); G(0, 1.64, 0.7, 0.45, 0.56, 0.5); G(0, 1.7, -0.78, 0.5, 0.55, 0.54);                      // 軀幹、胸、臀
  tube([[[0, 1.75, 0.88], 0.42], [[0, 2.35, 1.28], 0.31], [[0.16, 2.86, 1.4], 0.23]]);                                             // 高抬的脖子
  G(0.22, 2.84, 1.52, 0.19, 0.24, 0.27); tube([[[0.24, 2.82, 1.56], 0.2], [[0.44, 2.38, 1.8], 0.13], [[0.47, 2.28, 1.85], 0.12]]);           // 頭往下收
  for (const s of [-1, 1]) b.geo(new THREE.ConeGeometry(0.07, 0.24, 5), P(0.18 + s * 0.1, T + 3.13, 1.42, 1, 1, 1, -0.15), D, 0.02);
  tube([[[0.14, 3.02, 1.26], 0.1], [[0.04, 2.5, 1.02], 0.13], [[0, 2.08, 0.7], 0.08]], S1);                                           // 鬃毛
  const hoof = (X, Y1, Z) => b.geo(new THREE.CylinderGeometry(0.12, 0.16, 0.16, 8), P(X, T + Y1, Z, 1, 1, 1.15), L, 0.02);
  tube([[[-0.26, 1.45, 0.82], 0.23], [[-0.26, 0.78, 0.84], 0.13], [[-0.26, 0.14, 0.82], 0.09]]); hoof(-0.26, 0.08, 0.86);
  tube([[[0.26, 1.45, 0.86], 0.23], [[0.28, 1.12, 1.42], 0.14], [[0.28, 0.62, 1.3], 0.09]]); hoof(0.28, 0.54, 1.28);              // 抬起的前腿
  tube([[[-0.28, 1.5, -0.86], 0.28], [[-0.28, 0.82, -0.7], 0.15], [[-0.28, 0.5, -1.02], 0.11], [[-0.28, 0.14, -0.95], 0.09]]); hoof(-0.28, 0.08, -0.92);
  tube([[[0.28, 1.5, -0.82], 0.28], [[0.28, 0.82, -0.98], 0.15], [[0.28, 0.5, -1.3], 0.11], [[0.28, 0.14, -1.22], 0.09]]); hoof(0.28, 0.08, -1.18);
  tube([[[0, 1.98, -1.22], 0.1], [[0, 1.75, -1.55], 0.15], [[0, 1.15, -1.66], 0.12], [[0, 0.62, -1.6], 0.03]], S1);                // 尾巴
  G(0, 2.12, -0.08, 0.46, 0.12, 0.5, L);                                                                                         // 鞍
  tube([[[0, 2.15, -0.1], 0.3], [[0, 2.85, -0.04], 0.33], [[0, 3.22, -0.02], 0.27]], L); G(0, 3.22, -0.02, 0.41, 0.15, 0.23, L); // 上身與肩
  b.geo(new THREE.CylinderGeometry(0.34, 0.62, 1.35, 10, 1, false, Math.PI * 0.6, Math.PI * 0.8), P(0, T + 2.62, -0.14, 1, 1, 0.95), S1, 0.025);   // 一片披風
  tube([[[0, 3.28, 0], 0.1], [[0, 3.46, 0.02], 0.1]], L); G(0, 3.66, 0.04, 0.185, 0.235, 0.205, L); b.geo(new THREE.CylinderGeometry(0.27, 0.21, 0.13, 12), P(0, T + 3.9, 0.02, 1, 1, 1.05), D, 0.02); b.geo(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 12), P(0, T + 3.81, 0.12, 1, 1, 1.15), D, 0.015);
  for (const s of [-1, 1]) { tube([[[s * 0.4, 3.18, 0], 0.13], [[s * 0.5, 2.78, 0.12], 0.1], [[s * 0.16, 2.6, 0.55], 0.08]], L); tube([[[s * 0.22, 2.14, 0.02], 0.2], [[s * 0.56, 1.78, 0.42], 0.15], [[s * 0.57, 1.12, 0.22], 0.1]], L); G(s * 0.57, 1.02, 0.32, 0.09, 0.09, 0.2); tube([[[s * 0.12, 2.6, 0.6], 0.025], [[0.38 + s * 0.13, 2.5, 1.66], 0.02]], S1); }
  // 圍欄：最上層平台的邊，灰色立柱配透明玻璃，正面留開口
  const R0 = STATUE.r - STATUE.run * 5 - 0.12, post = [];
  for (let i = 0; i <= 16; i++) { const a = face + Math.PI * (0.24 + 1.52 * i / 16), px = x + Math.sin(a) * R0, pz = z + Math.cos(a) * R0; post.push([px, pz]); b.cyl(px, pz, y, y + 1.05, 0.045, 0.045, '#9a9fa1', 6, 0.015); circC(px, pz, 0.4); }
  const glass = []; for (let i = 0; i < 16; i++) { const [p, v] = [post[i], post[i + 1]]; b.beam([p[0], y + 1.02, p[1]], [v[0], y + 1.02, v[1]], 0.06, 0.06, '#9a9fa1', 0.012); glass.push(p[0], y + 0.12, p[1], v[0], y + 0.12, v[1], v[0], y + 0.96, v[1], p[0], y + 0.12, p[1], v[0], y + 0.96, v[1], p[0], y + 0.96, p[1]); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(glass, 3)); const m = new THREE.Mesh(g, basic({ color: '#bfe3ea', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })); m.userData.noOcc = true; m.name = '玻璃欄板'; scene.add(m); }
  // 後方兩層擋土牆與草坡（在環山二道外側）
  for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) { const mx = -172 - i * 1.15 + k * 2.6, mz = 108 + i * 2.7 + k * 0.8, [px, pz] = W([mx, mz]); if (ROADS.some(o => onLine(o, mx, mz)[0] < o.hw + 1.6)) continue; const g = heightAt(px, pz), t = [0.392, -0.92]; b.box([px, g + 0.55, pz], t, 2.96, 2 , 0.4, k ? '#b4ae9f' : '#a9a498', 0.03); b.box([px, g + 1.6, pz], t, 2.98, 0.14, 0.56, '#d3cdbe', 0.02); circC(px, pz, 1.2); }
  b.build('蔣公騎馬銅像'); circC(x, z, 2);
  const t = vText('蔣公銅像', '#e6bf55', '900 74px "Noto Serif TC","Noto Sans TC",serif', 100, 84), n = [Math.sin(face), Math.cos(face)]; sign(t, 0.66, 2.35, x + n[0] * 1.62, y + 2.1, z + n[1] * 1.62, face).rotation.set(-0.108, face, 0, 'YXZ');
}

/** 精神堡壘：兩座對望的混凝土量體，像一雙手 */
function monument(b, set, R) {
  const [x, z] = W([42.6, -13.6]), y = heightAt(x, z), t = [0.83, -0.56], n = [-t[1], t[0]];
  for (const s of [-1, 1]) { b.box([x + t[0] * 1.45 * s, y + 2.3, z + t[1] * 1.45 * s], t, 1.4, 5, 1.7, '#b4afa3', 0.07); b.box([x + t[0] * 1.05 * s, y + 4.35, z + t[1] * 1.05 * s], t, 1.5, 0.95, 1.5, '#c1bcb0', 0.06); for (let k = 0; k < 5; k++) b.box([x + t[0] * 1.45 * s, y + 0.6 + k * 0.9, z + t[1] * 1.45 * s], t, 1.43, 0.05, 1.73, '#99948a', 0); circC(x + t[0] * 1.25 * s, z + t[1] * 1.25 * s, 1.1); }
  b.box([x, y + 0.05, z], t, 6, 0.5, 4, '#8f8b82', 0.05); void n;
  for (const [a, c] of [[56.6, -5.6], [54, -22], [62, -12.4]]) posterColumn(b, set, ...W([a, c]), R);
  // 廣場的石椅與花臺
  for (const [a, c, r] of [[41.6, -21, 0.6], [49.6, -9.6, 0.6], [55.4, -22.4, 0.5]]) { const [px, pz] = W([a, c]), g = heightAt(px, pz), u = [Math.cos(r), Math.sin(r)]; b.box([px, g + 0.42, pz], u, 2.6, 0.16, 0.7, '#cfc9bb', 0.03); for (const s of [-0.9, 0.9]) b.box([px + u[0] * s, g + 0.16, pz + u[1] * s], u, 0.3, 0.44, 0.56, '#a9a498', 0.02); obbC(px, pz, 1.3, 0.4, -r); }
}

function lamps(b) {
  const main = along(roadById('環山一道'), 1);
  for (let i = 16; i < main.length - 6; i += 24) { const p = main[i], s = p.s < 170 ? 1 : i % 48 < 24 ? 1 : -1, [x, z] = side(p, s * 4.1); if ([...ROADS.slice(2), ...PATHS].some(o => onLine(o, -x, -z)[0] < o.hw + 0.8) || Object.values(FOOT).some(q => polyDistance(q, -x, -z) < 0.8)) continue; const y = heightAt(x, z), arm = side(p, s * 2.2); b.cyl(x, z, y - 0.2, y + 5.6, 0.12, 0.08, '#8d9496', 8, 0.03); b.cyl(x, z, y, y + 0.9, 0.17, 0.17, '#e0b23c', 8, 0.02); b.cyl(x, z, y + 0.3, y + 0.6, 0.175, 0.175, '#c9423a', 8, 0); b.beam([x, y + 5.55, z], [arm[0], y + 5.75, arm[1]], 0.09, 0.09, '#8d9496', 0.02); b.box([arm[0], y + 5.7, arm[1]], [p.tx, p.tz], 0.34, 0.14, 0.8, '#eceade', 0.03); circC(x, z, 0.28); }
}

/** 靠溪側的木棧道與深色木欄杆 */
function boardwalk(b) {
  const pts = along(roadById('環山一道'), 1.8), F = '#5b4334'; let last = -9;
  for (let i = 5; i + 1 < pts.length; i++) {
    const p = pts[i], q = pts[i + 1]; if (p.s > 246) break;
    const a = side(p, 4.5), c = side(q, 4.5), l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, t = [(c[0] - a[0]) / l, (c[1] - a[1]) / l];
    const near = (o, r) => { const [x, z] = side(p, o); return [...ROADS.slice(2), ...PATHS].some(k => onLine(k, -x, -z)[0] < k.hw + r) || PADS.some(k => k.walk && polyDistance(k.poly, -x, -z) < r); };   // 平臺和樓梯前留開口
    if (near(5, 1.6) || onLine(PATHS.find(k => k.id === '禮堂前階梯'), -p.x, -p.z)[0] < 5.5) continue;
    b.beam([a[0], p.y + 0.02, a[1]], [c[0], q.y + 0.02, c[1]], 1.9, 0.2, i % 2 ? '#b07c50' : '#a87449', 0); b.beam([...(([x, z]) => [x, p.y + 0.13, z])(side(p, 3.6))], [...(([x, z]) => [x, p.y + 0.13, z])(side(p, 5.4))], 0.05, 0.02, '#7d5534', 0);
    const u = side(p, 5.5), v = side(q, 5.5); for (const h of [0.45, 0.95]) b.beam([u[0], p.y + h, u[1]], [v[0], q.y + h, v[1]], 0.1, 0.13, F, 0.02); const post = (k, y) => b.box([k[0], y + 0.5, k[1]], t, 0.17, 1.15, 0.17, F, 0.03); if (last !== i - 1) post(u, p.y); post(v, q.y); last = i; circC((u[0] + v[0]) / 2, (u[1] + v[1]) / 2, 0.8);
  }
}

/** 停放的車：側面輪廓拉成車身，圓輪、車窗、車燈。小客車與休旅車兩種 */
const BODY = (() => { const p = new THREE.Shape(); p.moveTo(-1.9, 0.38); p.lineTo(1.85, 0.38); p.quadraticCurveTo(2, 0.4, 1.98, 0.72); p.quadraticCurveTo(1.9, 0.9, 1.05, 1); p.quadraticCurveTo(0.6, 1.5, 0.3, 1.52); p.lineTo(-0.9, 1.52); p.quadraticCurveTo(-1.35, 1.48, -1.65, 1.02); p.quadraticCurveTo(-1.98, 0.98, -1.98, 0.7); p.closePath(); return p; })();
const VAN = (() => { const p = new THREE.Shape(); p.moveTo(-1.95, 0.38); p.lineTo(1.9, 0.38); p.quadraticCurveTo(2.02, 0.5, 2, 0.85); p.quadraticCurveTo(1.9, 1.02, 1.4, 1.1); p.quadraticCurveTo(1.05, 1.78, 0.7, 1.82); p.lineTo(-1.6, 1.82); p.quadraticCurveTo(-1.98, 1.76, -1.98, 1.2); p.closePath(); return p; })();
function car(b, mx, mz, a, col, van = false) {
  const [x, z] = W([mx, mz]), y = heightAt(x, z), t = [Math.cos(a), Math.sin(a)], n = [-t[1], t[0]], f = { P: (u, d) => [x + t[0] * u + n[0] * d, z + t[1] * u + n[1] * d], yaw: Math.atan2(n[0], n[1]) }, at = (u, h, d) => { const [q, w] = f.P(u, d); return [q, y + h, w]; }, top = van ? 1.72 : 1.43;
  b.plate(f, 0, y, van ? VAN : BODY, 1.56, -0.78, col, 0.045);
  for (const s of [-1, 1]) { const d = s * 0.8; for (const [u0, u1, k] of van ? [[-1.7, -0.65, 0], [-0.52, 0.42, 0], [0.55, 1.12, 0.3]] : [[-1.2, -0.42, -0.25], [-0.3, 0.72, 0.42]]) { const v = [at(u0, 1.03, d), at(u1, 1.03, d), at(u1 - Math.max(0, k), top, d), at(u0 - Math.min(0, k), top, d)]; b.quad(...(s > 0 ? v : [v[1], v[0], v[3], v[2]]), '#42586c'); }
    for (const u of [-1.18, 1.2]) for (const [r, c, e] of [[0.36, '#2d3040', 0.02], [0.2, '#c9ced2', 0.05]]) { const N = 12, o = at(u, 0.36, s * (0.79 + e)); for (let i = 0; i < N; i++) { const A = i / N * Math.PI * 2, B = (i + 1) / N * Math.PI * 2, v = [o, at(u + Math.cos(A) * r, 0.36 + Math.sin(A) * r, s * (0.79 + e)), at(u + Math.cos(B) * r, 0.36 + Math.sin(B) * r, s * (0.79 + e))]; b.quad(...(s > 0 ? [v[0], v[1], v[2], v[2]] : [v[0], v[2], v[1], v[1]]), c); } } }
  b.beam(at(van ? 1.42 : 1.02, 1.1, 0), at(van ? 1.02 : 0.62, top - 0.02, 0), 1.36, 0.08, '#42586c', 0); b.beam(at(van ? -1.99 : -1.62, 1.12, 0), at(van ? -1.9 : -1.24, top - 0.06, 0), 1.36, 0.08, '#42586c', 0);
  for (const o of [-0.56, 0.56]) { b.box(at(1.96, 0.74, o), t, 0.08, 0.17, 0.32, '#fff3c9', 0); b.box(at(-1.97, 0.78, o), t, 0.06, 0.17, 0.3, '#d5473c', 0); } b.box(at(1.99, 0.5, 0), t, 0.05, 0.14, 0.5, '#eef0ee', 0); obbC(x, z, 2, 0.95, -a);
}

/** 路面標字、人孔蓋、水溝蓋、警告牌、三角錐 */
function street(b) {
  const main = along(roadById('環山一道'), 0.5), at = s => main.find(p => p.s >= s);
  const decal = (txt, s, o, w, l, vertical = true) => { const n = [...txt].length, tex = canvasTex(128, 128 * (vertical ? n : 1) * (vertical ? 1 : 1), (g, W0, H0) => { g.fillStyle = 'rgba(250,247,236,.94)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 118px "Noto Sans TC",sans-serif'; [...txt].forEach((c, i) => g.fillText(c, 64, 128 * i + 70)); void W0; void H0; });
    const N = Math.max(2, Math.ceil(l / 0.5)), pos = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const p = at(s + l * (1 - i / N)); for (const k of [0, 1]) { const [x, z] = side(p, o + (k - 0.5) * w); pos.push(x, Math.max(heightAt(x, z), p.y) + 0.17, z); uv.push(k, 1 - i / N); } if (i < N) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new THREE.Mesh(g, basic({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.name = '路面標字'; m.userData.noOcc = true; scene.add(m); };
  decal('慢', 9, 1.7, 1.7, 2.6); decal('慢', 84, 1.7, 1.7, 2.6); decal('慢', 320, 1.7, 1.7, 2.6); decal('大客車停車區', 222, 2, 1.15, 9);
  for (const [s, o] of [[20, -1.4], [57, 1.2], [101, -1.8], [150, 1.5], [186, -1.3], [241, 1.1], [290, -1.6], [352, 1.4], [398, -1.2]]) { const p = at(s), [x, z] = side(p, o), y = heightAt(x, z) + 0.1; b.cyl(x, z, y - 0.05, y + 0.03, 0.42, 0.42, '#5f626b', 16, 0); b.cyl(x, z, y + 0.03, y + 0.04, 0.34, 0.34, '#6d707a', 16, 0); }
  for (let s = 14; s < 420; s += 13) { const p = at(s), [x, z] = side(p, 3.05), y = heightAt(x, z); b.box([x, y + 0.09, z], [p.tx, p.tz], 0.9, 0.05, 0.34, '#5f626b', 0); for (let k = -3; k <= 3; k++) b.box([x + p.tx * k * 0.12, y + 0.12, z + p.tz * k * 0.12], [p.tx, p.tz], 0.04, 0.02, 0.3, '#8f929b', 0); }
  for (const s0 of [80, 312]) for (let k = 0; k < 4; k++) { const p = at(s0 - 6 + k * 0.9), a = side(p, -2.9), c = side(p, 2.9); b.beam([a[0], heightAt(...a) + 0.13, a[1]], [c[0], heightAt(...c) + 0.13, c[1]], 0.3, 0.03, '#f4f0e2', 0); }   // 減速標線
  // 陡坡警告牌
  for (const [s, o, r] of [[60, -4.3, 1], [330, 4.4, -1]]) { const p = at(s), [x, z] = side(p, o), y = heightAt(x, z), n = [-p.tx * r, -p.tz * r], yaw = Math.atan2(n[0], n[1]); for (let k = 0; k < 6; k++) b.cyl(x, z, y + k * 0.42, y + (k + 1) * 0.42, 0.05, 0.05, k % 2 ? '#f2efe6' : '#33364a', 7, 0.015); circC(x, z, 0.25);
    const tex = canvasTex(256, 232, g => { g.fillStyle = '#d23c32'; g.beginPath(); g.moveTo(128, 6); g.lineTo(250, 224); g.lineTo(6, 224); g.closePath(); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(128, 54); g.lineTo(206, 198); g.lineTo(50, 198); g.closePath(); g.fill(); g.fillStyle = '#2a2c4a'; g.beginPath(); g.moveTo(82, 190); g.lineTo(178, 190); g.lineTo(178, 146); g.closePath(); g.fill(); }); sign(tex, 1.1, 1, x + n[0] * 0.07, y + 2.9, z + n[1] * 0.07, yaw); sign(tex, 1.1, 1, x - n[0] * 0.02, y + 2.9, z - n[1] * 0.02, yaw + Math.PI); }
  for (const [mx, mz] of [[43.4, -57], [-24.6, 21.4], [13.4, 35.4]]) { const [x, z] = W([mx, mz]), y = heightAt(x, z); b.box([x, y + 0.05, z], [1, 0], 0.46, 0.08, 0.46, '#c9502f', 0.02); b.cyl(x, z, y + 0.08, y + 0.75, 0.19, 0.04, '#e2653a', 9, 0.025); b.cyl(x, z, y + 0.32, y + 0.48, 0.137, 0.1, '#fbf6ea', 9, 0); circC(x, z, 0.3); }
  // 國際大樓路口：磚面花臺與銀色導覽柱
  { const pts = [[-16.4, 21.4], [-15.2, 24]]; for (let i = 0; i + 1 < pts.length; i++) { const a = W(pts[i]), c = W(pts[i + 1]); b.beam([a[0], heightAt(...a) + 0.2, a[1]], [c[0], heightAt(...c) + 0.2, c[1]], 0.5, 0.9, '#b5664a', 0.04); b.beam([a[0], heightAt(...a) + 0.7, a[1]], [c[0], heightAt(...c) + 0.7, c[1]], 0.62, 0.14, '#d5cfc0', 0.03); }
    const [x, z] = W([-17.4, 20.4]), y = heightAt(x, z); b.cyl(x, z, y, y + 2.5, 0.42, 0.42, '#c8cdd0', 14, 0.04); b.cyl(x, z, y + 2.1, y + 2.4, 0.43, 0.43, '#7fae8a', 14, 0); circC(x, z, 0.6); sign(vText('國際大樓', '#2f4a52', '900 74px "Noto Sans TC",sans-serif', 100, 84), 0.4, 1.42, x + 0.25, y + 1.3, z + 0.36, 0.6); }
}

function busStop(b, mx, mz, face, name) {
  const [x, z] = W([mx, mz]), y = heightAt(x, z), t = [Math.cos(face), -Math.sin(face)], n = [Math.sin(face), Math.cos(face)];
  b.cyl(x, z, y - 0.1, y + 2.9, 0.07, 0.07, '#d8dadb', 8, 0.03); b.box([x, y + 2.5, z], t, 1.2, 0.95, 0.1, '#2f6f63', 0.04); b.box([x, y + 1.4, z], t, 0.62, 0.9, 0.08, '#f4f0e4', 0.03); circC(x, z, 0.3);
  const tex = canvasTex(480, 380, g => { g.fillStyle = '#2f6f63'; g.fillRect(0, 0, 480, 380); g.fillStyle = '#ffd866'; g.fillRect(0, 0, 480, 96); g.fillStyle = '#23433d'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 60px "Noto Sans TC",sans-serif'; g.fillText('校園公車', 240, 50); g.fillStyle = '#fff'; g.font = '900 100px "Noto Sans TC",sans-serif'; g.fillText(name, 240, 200, 440); g.font = '700 42px "Noto Sans TC",sans-serif'; g.fillText('宿舍區　下山', 240, 318); });
  for (const s of [1, -1]) sign(tex, 1.16, 0.92, x + n[0] * 0.06 * s, y + 2.5, z + n[1] * 0.06 * s, face + (s < 0 ? Math.PI : 0));
}

/** 木牌告示 */
function board(b, mx, mz, face, lines, { w = 3, bg = '#6b4a34', fg = '#fff3d6', back = false } = {}) {
  const [x, z] = W([mx, mz]), y = heightAt(x, z), t = [Math.cos(face), -Math.sin(face)], n = [Math.sin(face), Math.cos(face)], h = 0.46 * lines.length + 0.3;
  for (const s of [-1, 1]) b.box([x + t[0] * s * (w / 2 - 0.2), y + 0.8, z + t[1] * s * (w / 2 - 0.2)], t, 0.14, 1.9, 0.08, '#4d3527', 0.015); b.box([x, y + 1.1 + h / 2, z], t, w, h, 0.12, bg, 0.04); obbC(x, z, w / 2, 0.2, face);
  const tex = canvasTex(Math.round(w * 160), Math.round(h * 160), (g, W0, H0) => { g.fillStyle = bg; g.fillRect(0, 0, W0, H0); g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(10, 10, W0 - 20, H0 - 20); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => { g.font = `900 ${i ? 42 : 56}px "Noto Sans TC",sans-serif`; g.fillText(l, W0 / 2, H0 * (i + 0.62) / (lines.length + 0.24), W0 - 50); }); });
  sign(tex, w - 0.06, h - 0.06, x + n[0] * 0.075, y + 1.1 + h / 2, z + n[1] * 0.075, face);
  if (back) sign(tex, w - 0.06, h - 0.06, x - n[0] * 0.075, y + 1.1 + h / 2, z - n[1] * 0.075, face + Math.PI);
}

/** 地圖外圍的山：a 是方位（0 南、π/2 東），d 是離地圖邊緣多遠。第一圈貼著邊緣，高度跟裡面的山坡接起來 */
const RING = [0, 14, 48, 105, 180, 280], RISE = [0, 8, 38, 66, 84, 50], FALL = [0, 0.1, 0.45, 0.8, 1, 1];
export function hillPoint(a, d) {
  const hx = (BOUND.x1 - BOUND.x0) / 2 - 3, hz = (BOUND.z1 - BOUND.z0) / 2 - 3, cx = (BOUND.x0 + BOUND.x1) / 2, cz = (BOUND.z0 + BOUND.z1) / 2, sx = Math.sin(a), sz = Math.cos(a), e = 1 / Math.max(Math.abs(sx) / hx, Math.abs(sz) / hz), edge = heightAt(-(cx + sx * e), -(cz + sz * e)), base = Y(9) - 3;
  let i = 1; while (i < RING.length - 1 && RING[i] < d) i++; const t = Math.min(1, (d - RING[i - 1]) / (RING[i] - RING[i - 1])), mix = v => v[i - 1] + (v[i] - v[i - 1]) * t;
  const k = Math.min(1, Math.max(0, Math.max(0, sz) * 1.15 + Math.max(0, sx) * 0.95 - 0.18)), n = 0.75 + 0.25 * Math.sin(a * 9) + 0.2 * Math.sin(a * 17 + 1), f = mix(FALL);
  return [-(cx + sx * (e + d)), edge * (1 - f) + base * f + k * n * mix(RISE), -(cz + sz * (e + d))];
}
/** 遠景：北邊河對岸的市區、南邊山上的宿舍、四周山頭。這是下載好之前的替身，載好就換成真正的山下校園和宿舍區（world/far） */
function backdrop() {
  const b = new Batch(), R = rng(99), base = Y(9);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), toon('#8fb96a')); ground.rotation.x = -Math.PI / 2; ground.position.y = base - 1.8; ground.name = '山下平地'; ground.userData.noOcc = true; scene.add(ground);
  // 市區：地圖北、西北（遊戲 z 正向）
  for (let i = 0; i < 190; i++) { const mx = -330 + R() * 470, mz = -170 - Math.pow(R(), 1.4) * 230, h = 7 + R() * 15 + (R() < 0.1 ? 16 : 0), w = 9 + R() * 10; const [x, z] = W([mx, mz]); const c = ['#e6ddcc', '#d6cfc6', '#c9d2d6', '#e2cdbb', '#d9d9cf', '#cbb9a8'][Math.floor(R() * 6)]; b.box([x, base - 2 + h / 2, z], [1, 0], w, h, w * 0.8, c, 0.16); for (let k = 1; k < h / 3; k++) b.box([x, base - 2 + k * 3, z], [1, 0], w + 0.06, 0.9, w * 0.8 + 0.06, '#9fb0b8', 0); }
  for (let i = 0; i < 46; i++) { const mx = -240 - R() * 90, mz = -130 + R() * 150, h = 7 + R() * 12, w = 9 + R() * 8; const [x, z] = W([mx, mz]); b.box([x, base - 2 + h / 2, z], [1, 0], w, h, w * 0.8, ['#e6ddcc', '#d6cfc6', '#c9d2d6'][i % 3], 0.16); for (let k = 1; k < h / 3; k++) b.box([x, base - 2 + k * 3, z], [1, 0], w + 0.06, 0.9, w * 0.8 + 0.06, '#9fb0b8', 0); }
  // 山坡上緣的宿舍（宿舍區是另一張地圖，這裡只看得到輪廓）
  for (const [mx, mz, w, d, f] of [[-78, 118, 30, 13, 7], [-80, 138, 26, 11, 8], [-32, 104, 24, 10, 7], [-34, 122, 10, 22, 7], [-8, 118, 10, 26, 7], [58, 128, 34, 10, 6]]) { const [x, z] = W([mx, mz]), y = heightAt(x, z) - 3, h = f * 2.7 + 3; b.box([x, y + h / 2, z], [1, 0], w, h, d, '#d9cdb9', 0.12); for (let k = 0; k < f; k++) { b.box([x, y + 4.4 + k * 2.7, z], [1, 0], w - 1, 1.2, d + 0.12, '#7d98a6', 0); b.box([x, y + 3.2 + k * 2.7, z], [1, 0], w + 0.2, 0.3, d + 0.3, '#b98a72', 0); } }
  b.build('遠景建物', { shadow: false });
  // 山頭
  const g = new THREE.BufferGeometry(), pos = [], idx = [], N = 160, col = [], c1 = new THREE.Color('#6d9f63'), c2 = new THREE.Color('#8fb5a0');
  for (let ring = 0; ring < RING.length; ring++) for (let i = 0; i <= N; i++) { const [px, py, pz] = hillPoint(i / N * Math.PI * 2, RING[ring]); pos.push(px, py - (ring ? 0 : 0.15), pz); const c = new THREE.Color('#4a7a44').lerp(c1, Math.min(1, ring / 3)).lerp(c2, ring / 6); col.push(c.r, c.g, c.b); }
  for (let r = 0; r < 5; r++) for (let i = 0; i < N; i++) { const a = r * (N + 1) + i, q = a + N + 1; idx.push(a, q, a + 1, a + 1, q, q + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, toon('#ffffff', { vertexColors: true, side: THREE.DoubleSide })); m.name = '遠山'; m.userData.noOcc = true; scene.add(m);
}

export function buildScenery(set) {
  const b = new Batch(), R = rng(555);
  monument(b, set, R); lamps(b); boardwalk(b);
  const COL = ['#4a78b8', '#e4e1d8', '#b8433b', '#8d9598', '#c9b58a', '#3f6b62'];
  for (let i = 0; i < 4; i++) car(b, 16.4 + i * 3, 51.6 - i * 0.05, Math.PI / 2, COL[i], i === 2);                      // 季陶樓前
  { const lines = (x0, z0, dx, n, l) => { for (let i = 0; i <= n; i++) { const p = W([x0 + i * dx, z0]), q = W([x0 + i * dx, z0 + l]); b.beam([p[0], heightAt(...p) + 0.09, p[1]], [q[0], heightAt(...q) + 0.09, q[1]], 0.12, 0.03, '#f5f2e8', 0); } }; lines(14.9, 49, 3, 4, 5); for (let k = 0; k < 5; k++) { const p = W([27.4 + k * 1.1, 34.8]), q = W([28.4 + k * 1.1, 37.4]); b.beam([p[0], heightAt(...p) + 0.09, p[1]], [q[0], heightAt(...q) + 0.09, q[1]], 0.12, 0.03, '#eeb544', 0); } }
  for (let i = 0; i < 6; i++) { const [x, z] = W([12.6 + i * 3.1, 54.6 + (i % 2) * 0.05]); b.box([x, heightAt(x, z) + 0.3, z], [1, 0], 1.7, 0.7, 0.5, i % 2 ? '#aaa598' : '#b5b0a2', 0.03); }
  car(b, 36.4, 37.6, 0.1, COL[4]); car(b, 21.6, 36.6, 0, COL[1], true);
  for (let i = 0; i < 6; i++) { const mx = 88 + i * 1.83, mz = -43.6 - i * 1.9; car(b, mx, mz, 0.764, COL[(i + 1) % 6], i % 3 === 1); } for (let i = 0; i <= 6; i++) { const mx = 87.1 + i * 1.83, mz = -42.65 - i * 1.9, p = W([mx - 1.9, mz - 1.8]), q = W([mx + 1.9, mz + 1.8]); b.beam([p[0], Y(39.2) + 0.1, p[1]], [q[0], Y(39.2) + 0.1, q[1]], 0.12, 0.03, '#f5f2e8', 0); }   // 道藩樓側
  { const p = along(roadById('環山一道'), 1); for (const [s0, c, v] of [[262, 0, false], [268, 3, true], [300, 1, false]]) { const q = p.find(o => o.s >= s0), [x, z] = side(q, -2.35); car(b, -x, -z, Math.atan2(q.tz, q.tx), COL[c], v); } }
  street(b);
  busStop(b, 36, -26.8, 0.65, '百年樓站'); busStop(b, -170, 95.4, Math.PI * 1.88, '好漢坡站');
  board(b, -180.4, 97.6, 0.35, ['山上校區宿舍區', '還有一段陡坡', '請搭校園公車'], { w: 3.8 });
  board(b, -19.4, -0.6, -2.36, ['藝文大禮堂', '藝文中心　水岸電梯'], { w: 3, bg: '#f4f1e8', fg: '#3b5a55' });
  board(b, -214.6, 113.4, Math.PI / 2 + 0.2, ['前方道路', '下次再來探索'], { w: 3 });
  board(b, 99.2, -134.8, 2.1, ['山上校區教學區', '風雩走廊　傳播學院', '道藩樓　百年樓', '季陶樓　國際大樓', '藝文中心'], { w: 3.4, bg: '#2f5b58', back: true });
  board(b, 41.6, -51.6, 0.1, ['往百年樓', '往季陶樓', '直走上坡'], { w: 2.2, bg: '#2f5b58' });
  b.build('山上街道家具'); backdrop(); void hText; void STOP;
}
