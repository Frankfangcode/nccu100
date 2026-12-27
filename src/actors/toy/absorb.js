/**
 * 把遊戲裡另外掛在角色身上的道具（包種茶節服裝、換裝的帽子和背心、手持物……）轉成公仔的一部分：
 * 方塊換成圓角、圓柱磨邊、球補細，再跟身體合成同一個網格。原本的節點留著但不畫，掛載與開關邏輯都不變。
 */
import * as THREE from 'three';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), NM = new THREE.Matrix3();

function roundedBox(hx, hy, hz) {
  const r = Math.min(0.022, Math.min(hx, hy, hz) * 0.8), pos = [], nor = [], idx = [], id = (x, y, z, a) => ((x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0)) * 3 + a;
  for (let c = 0; c < 8; c++) { const s = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1], h = [hx, hy, hz]; for (let a = 0; a < 3; a++) { const n = [0, 0, 0]; for (let k = 0; k < 3; k++) { pos.push(s[k] * (k === a ? h[k] : h[k] - r)); n[k] = s[k] * (k === a ? 1 : 0.3); } const l = Math.hypot(...n); nor.push(n[0] / l, n[1] / l, n[2] / l); } }
  const quad = (a, b, c, d) => idx.push(a, b, c, a, c, d);
  for (const s of [1, -1]) {
    quad(id(s, -1, -1, 0), id(s, 1, -1, 0), id(s, 1, 1, 0), id(s, -1, 1, 0)); quad(id(-1, s, -1, 1), id(-1, s, 1, 1), id(1, s, 1, 1), id(1, s, -1, 1)); quad(id(-1, -1, s, 2), id(1, -1, s, 2), id(1, 1, s, 2), id(-1, 1, s, 2));
    for (const t of [1, -1]) { quad(id(s, t, -1, 0), id(s, t, -1, 1), id(s, t, 1, 1), id(s, t, 1, 0)); quad(id(s, -1, t, 0), id(s, 1, t, 0), id(s, 1, t, 2), id(s, -1, t, 2)); quad(id(-1, s, t, 1), id(1, s, t, 1), id(1, s, t, 2), id(-1, s, t, 2)); for (const u of [1, -1]) idx.push(id(s, t, u, 0), id(s, t, u, 1), id(s, t, u, 2)); }
  }
  return fix({ pos, nor, idx });
}
/** 三角形的正反面跟法線對齊 */
function fix(g) { const { pos: p, nor: n, idx } = g; for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; if ((uy * vz - uz * vy) * (n[a] + n[b] + n[c]) + (uz * vx - ux * vz) * (n[a + 1] + n[b + 1] + n[c + 1]) + (ux * vy - uy * vx) * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } } return g; }
function lathe(rt, rb, h, sx, sz, seg) {
  const m = Math.max(rt, rb), r = Math.min(0.014, h * 0.3, m * 0.4), slope = (rb - rt) / h, prof = [[0, h / 2, 0, 1], [Math.max(0, rt - r), h / 2, 0.35, 1], [rt, h / 2 - r, 1, slope + 0.35], [rb, -h / 2 + r, 1, slope - 0.35], [Math.max(0, rb - r), -h / 2, 0.35, -1], [0, -h / 2, 0, -1]], pos = [], nor = [], idx = [];
  for (const [q, y, nr, ny] of prof) for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), n = [nr * s / sx, ny, nr * c / sz], l = Math.hypot(...n); pos.push(q * s * sx, y, q * c * sz); nor.push(n[0] / l, n[1] / l, n[2] / l); }
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; if (j) idx.push(a, b, a + 1); if (j < prof.length - 2) idx.push(a + 1, b, b + 1); }
  return fix({ pos, nor, idx });
}
function ball(sx, sy, sz, w, h) {
  const pos = [], nor = [], idx = [];
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { const t = j / h * Math.PI, a = i / w * Math.PI * 2, d = [Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)], n = [d[0] / sx, d[1] / sy, d[2] / sz], l = Math.hypot(...n) || 1; pos.push(d[0] * sx, d[1] * sy, d[2] * sz); nor.push(n[0] / l, n[1] / l, n[2] / l); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + w + 1; if (j) idx.push(a, b, a + 1); if (j < h - 1) idx.push(a + 1, b, b + 1); }
  return fix({ pos, nor, idx });
}
/** 依幾何種類重做一份圓潤的形狀（已套用縮放，未套用旋轉與位移） */
function remodel(geo, s, lod) {
  const p = geo.parameters, t = geo.type;
  if (t === 'BoxGeometry' && p) return roundedBox(Math.abs(p.width * s.x) / 2, Math.abs(p.height * s.y) / 2, Math.abs(p.depth * s.z) / 2);
  if (t === 'IcosahedronGeometry' && p) { const k = p.radius, big = Math.max(s.x, s.y, s.z) * k; return ball(Math.abs(s.x) * k, Math.abs(s.y) * k, Math.abs(s.z) * k, lod || big < 0.05 ? 8 : 14, lod || big < 0.05 ? 5 : 9); }
  if (t === 'CylinderGeometry' && p && !p.openEnded && p.thetaLength > 6.28 && p.radiusTop > 0.001) return lathe(p.radiusTop, p.radiusBottom, p.height * Math.abs(s.y), Math.abs(s.x), Math.abs(s.z), lod ? 10 : Math.max(p.radiusTop, p.radiusBottom) > 0.12 ? 22 : 12);
  const a = geo.attributes.position, n = geo.attributes.normal; if (!a || !n) return null;
  const pos = [], nor = [], idx = []; for (let i = 0; i < a.count; i++) { pos.push(a.getX(i) * s.x, a.getY(i) * s.y, a.getZ(i) * s.z); V.set(n.getX(i) / s.x, n.getY(i) / s.y, n.getZ(i) / s.z).normalize(); nor.push(V.x, V.y, V.z); }
  if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(geo.index.getX(i)); else for (let i = 0; i < a.count; i++) idx.push(i);
  return { pos, nor, idx };
}
/** 被頭和身體擋住的方向暗一點，貼在身上才不會像浮著 */
function shadeAt(x, y, z, nx, ny, nz) {
  let o = 0, dx = -x, dy = 0.99 - y, dz = -z, d = Math.hypot(dx, dy, dz) || 1; if (d > 0.2) o += Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * Math.min(1, (0.27 / d) ** 2) * 0.8;
  dy = Math.max(0.4, Math.min(0.66, y)) - y; d = Math.hypot(dx, dy, dz) || 1; o += Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * Math.min(1, (0.15 / d) ** 2) * 0.75;
  return Math.max(0.25, 1 - o);
}

/** 帽子放大一點：公仔的頭加上頭髮比舊模型寬，原尺寸的帽簷會被頭髮蓋住。其他零件可以自己設 userData.toyGrow（例如老校長的馬靴，要包在褲管外面） */
const GROW = [[/land-hardhat-(dome|brim|ridge)/, 1.1], [/ethnology-hat-(crown|band)/, 1.06]];

const isOutline = m => m.isMeshBasicMaterial && m.side === THREE.BackSide;
export const absorbable = o => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.material.isMeshToonMaterial && !o.material.map && !o.material.transparent && o.material.opacity === 1;
export const hideOnly = o => o.isMesh && !Array.isArray(o.material) && isOutline(o.material);

/**
 * @param {THREE.Object3D[]} nodes 要併進來的網格
 * @param {Array<{ node: THREE.Object3D, rest: number[], bone: number, lower?: { bone: number, y: number } }>} anchors 關節與它靜止時的位置；lower 是手肘、膝蓋以下改跟哪一根骨頭
 */
export function absorb(nodes, anchors, lod = 0) {
  const out = [];
  for (const o of nodes) {
    let a = null; M.identity();
    for (let p = o; p && !a; p = p.parent) { a = anchors.find(q => q.node === p); if (!a) { p.updateMatrix(); M.premultiply(p.matrix); } }
    if (!a) continue;
    M.decompose(P, Q, S); const g = remodel(o.geometry, S, lod); if (!g) continue;
    M.makeRotationFromQuaternion(Q).setPosition(P); NM.setFromMatrix4(M);
    const n = g.pos.length / 3, big = o.userData.toyGrow || GROW.find(q => q[0].test(o.name))?.[1] || 1, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ao = new Float32Array(n), bone = a.lower ? new Uint8Array(n) : a.bone, hex = o.material.color.getHex();
    for (let i = 0; i < n; i++) {
      V.fromArray(g.pos, i * 3).applyMatrix4(M); if (a.lower) bone[i] = V.y < a.lower.y ? a.lower.bone : a.bone;
      if (big !== 1) { V.x *= big; V.z *= big; }
      const x = V.x + a.rest[0], y = V.y + a.rest[1], z = V.z + a.rest[2]; pos.set([x, y, z], i * 3); V.fromArray(g.nor, i * 3).applyMatrix3(NM).normalize(); nor.set([V.x, V.y, V.z], i * 3); ao[i] = shadeAt(x, y, z, V.x, V.y, V.z);
    }
    out.push({ pos, nor, idx: g.idx, ao, bone, kind: 0, line: o.children.some(hideOnly),   // 原本有描邊的道具才描
      color: [hex >> 16 & 255, hex >> 8 & 255, hex & 255] });
  }
  return out;
}
