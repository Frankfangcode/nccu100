/**
 * 遠景地標：貓空纜車、指南宮、山上校區宿舍群。
 *
 * 纜車走線依實際路線：動物園站、轉角一站、動物園南站、轉角二站、指南宮站、貓空站，呈「7」字形，
 * 47 支塔柱。車廂配色是下半紅、上半白、深色車窗。
 * 實際車廂從校園看只有一個小點，所以放大 VISUAL 倍，才認得出是纜車；位置與方位沒有改。
 */
import * as THREE from 'three';
import { MOBILE, scene } from '../../core/engine.js';
import { farToon, slopeAt } from './mountains.js';
import { DATA } from './mountains-data.js';

const VISUAL = MOBILE ? 3.6 : 3.1;
const add = (m, name) => { m.name = name; m.userData.noOcc = true; m.frustumCulled = false; scene.add(m); return m; };

/** 把多個有顏色的方塊合成一個幾何：[中心 x,y,z, 長寬高, 顏色, 上緣縮放] */
function boxes(list) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  for (const [x, y, z, sx, sy, sz, color, top = 1] of list) {
    const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position, q = g.attributes.normal, base = pos.length / 3; c.set(color);
    for (let i = 0; i < p.count; i++) { const k = p.getY(i) > 0 ? top : 1; pos.push(x + p.getX(i) * sx * k, y + p.getY(i) * sy, z + p.getZ(i) * sz * k); nor.push(q.getX(i), q.getY(i), q.getZ(i)); col.push(c.r, c.g, c.b); }
    for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + base);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
const mat = farToon({ vertexColors: true });

/* ---------- 塔柱與車站 ---------- */
const tops = DATA.towers.map(t => new THREE.Vector3(t[0], t[1], t[2])), parts = [];
const dirAt = i => { const a = tops[Math.max(0, i - 1)], b = tops[Math.min(tops.length - 1, i + 1)]; return new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(); };
const GAP = 1.5;   // 去程與回程兩條纜線的間距（放大過）
const stationM = new THREE.Matrix4(), g0 = [];
DATA.towers.forEach((t, i) => {
  const foot = t[3] - 1.5, h = t[1] - foot, d = dirAt(i), ry = Math.atan2(d.x, d.z);
  const g = t[4]
    ? boxes([[0, h * 0.32, 0, 9, h * 0.64, 13, '#d8d3c6'], [0, h * 0.8, 0, 10, h * 0.32, 14, '#6d7a80'], [0, h + 1.1, 0, 11.5, 1.6, 16, '#e6ebe8', 0.86]])
    : boxes([[0, h / 2, 0, 0.62, h, 0.62, '#9fb0b0', 0.62], [0, h, 0, GAP * 2 + 1, 0.36, 0.5, '#8fa0a3']]);
  g.applyMatrix4(stationM.makeRotationY(ry).setPosition(t[0], foot, t[2])); g0.push(g);
});
/** 合併幾何，整條路線只用一次繪製 */
function merge(list) {
  const pos = [], nor = [], col = [], idx = [];
  for (const g of list) { const b = pos.length / 3; for (const v of g.attributes.position.array) pos.push(v); for (const v of g.attributes.normal.array) nor.push(v); for (const v of g.attributes.color.array) col.push(v); for (const i of g.index.array) idx.push(i + b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}

/* ---------- 指南宮：山腰上三層黃瓦大殿 ---------- */
{
  // 往校園方向移 14 公尺貼著山坡，下面加擋土基座，才像蓋在山腰而不是浮在山尖
  let [x, , z] = DATA.temple; const far = Math.hypot(x, z + 32); x -= x / far * 14; z -= (z + 32) / far * 14;
  const y = slopeAt(x, z) - 1, R = '#b8452f', Y = '#e0a63a', W = '#efe3cb', B = '#5a9a4c';
  const g = boxes([[0, -17, -1, 24, 36, 13, B], [-17, -17, 1, 12, 36, 9, B], [17, -17, 1, 12, 36, 9, B],
    [0, 1.2, 0, 22, 2.6, 13, W], [0, 4, 0, 17, 3.4, 9, R], [0, 6.5, 0, 21, 1.9, 13, Y, 0.72], [0, 8.6, 0, 12.5, 2.6, 7, R], [0, 10.8, 0, 16, 1.8, 10, Y, 0.7], [0, 12.6, 0, 8.5, 2.2, 5, R], [0, 14.8, 0, 12, 2.4, 8, Y, 0.45],
    [-17, 2, 1, 9, 4, 7, R], [-17, 5, 1, 11.5, 2, 9, Y, 0.6], [17, 2, 1, 9, 4, 7, R], [17, 5, 1, 11.5, 2, 9, Y, 0.6]]);
  g.scale(0.75, 0.75, 0.75); g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(-x, -32 - z)).setPosition(x, y, z)); parts.push(g);
}
/* ---------- 山上校區：半山腰的宿舍群。真正的樣子載好之前先用這個 ---------- */
{
  const [x, y, z] = DATA.dorm, list = [];
  [[-20, 0, 0], [-6, 2.5, -7], [9, 1, -3], [23, -1, 4], [2, -2.5, 9]].forEach(([dx, dy, dz], i) => { const h = 8 + i % 3; list.push([dx, dy + h / 2, dz, 12, h + 3, 7, i % 2 ? '#d9b79c' : '#ece6d8'], [dx, dy + h + 1.8, dz, 13, 1, 8, '#a9664c']); for (let f = 0; f < 3; f++) list.push([dx, dy + 2.2 + f * 2.6, dz + 3.55, 10.6, 0.9, 0.2, '#6b8190']); });
  const g = boxes(list); g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(-x, -32 - z)).setPosition(x, y - 1, z));
  add(new THREE.Mesh(g, mat), '山上宿舍遠景');   // 單獨一個網格：遠看版（world/far）載好就換成真的宿舍
}

/* ---------- 纜線與車廂 ---------- */
// 兩條纜線（去、回）首尾相接成一個迴圈；每段之間微微下垂
const path = [], side = s => tops.forEach((_, k) => { const i = s > 0 ? k : tops.length - 1 - k, d = dirAt(i); path.push(new THREE.Vector3(tops[i].x + d.z * GAP * s, tops[i].y, tops[i].z - d.x * GAP * s)); });
side(1); side(-1);
const SEG = 4, pts = [], len = [0];
for (let i = 0; i < path.length; i++) {
  const a = path[i], b = path[(i + 1) % path.length], L = a.distanceTo(b);
  for (let k = 0; k < SEG; k++) { const u = k / SEG, p = a.clone().lerp(b, u); p.y -= L * 0.05 * 4 * u * (1 - u); pts.push(p); }
}
pts.push(pts[0].clone());
// 纜線是很細的四角柱，跟塔柱、指南宮合成同一個網格，整條路線只畫一次
const cable = { pos: [], nor: [], idx: [], col: [] }, up = new THREE.Vector3(0, 1, 0), sideV = new THREE.Vector3(), cc = new THREE.Color('#566870'), TH = 0.2;
for (let i = 1; i < pts.length; i++) {
  const a = pts[i - 1], b = pts[i], base = cable.pos.length / 3; len.push(len[i - 1] + b.distanceTo(a));
  sideV.subVectors(b, a).cross(up).normalize();
  for (const p of [a, b]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { cable.pos.push(p.x + sideV.x * u * TH, p.y + v * TH, p.z + sideV.z * u * TH); cable.nor.push(sideV.x * u * 0.7, v * 0.7, sideV.z * u * 0.7); cable.col.push(cc.r, cc.g, cc.b); }
  for (let f = 0; f < 4; f++) { const n = (f + 1) % 4; cable.idx.push(base + f, base + 4 + f, base + n, base + n, base + 4 + f, base + 4 + n); }
}
const cableGeo = new THREE.BufferGeometry(); cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cable.pos, 3)); cableGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cable.nor, 3)); cableGeo.setAttribute('color', new THREE.Float32BufferAttribute(cable.col, 3)); cableGeo.setIndex(cable.idx);
add(new THREE.Mesh(merge([...g0, ...parts, cableGeo]), farToon({ vertexColors: true, side: THREE.DoubleSide })), '貓空纜車與指南宮');

const COUNT = MOBILE ? 84 : 147;   // 實際全線 147 部
const v = VISUAL * 0.36;
const cabin = boxes([[0, -2.55, 0, 2.0, 1.15, 2.3, '#cf3f34'], [0, -1.55, 0, 1.9, 0.95, 2.2, '#33475a'], [0, -0.9, 0, 2.05, 0.4, 2.35, '#f2efe6', 0.86], [0, -0.35, 0, 0.22, 0.8, 0.22, '#5d676b']]);
cabin.scale(v, v, v);
const cabins = add(new THREE.InstancedMesh(cabin, mat, COUNT), '貓空纜車車廂');
cabins.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
const total = len[len.length - 1], SPEED = 2.2, at = new Int16Array(COUNT), q = new THREE.Object3D();
function place(time) {
  for (let n = 0; n < COUNT; n++) {
    const s = (time * SPEED + n / COUNT * total) % total; let i = at[n]; if (len[i] > s) i = 0; while (len[i + 1] < s) i++; at[n] = i;
    const a = pts[i], b = pts[i + 1], u = (s - len[i]) / (len[i + 1] - len[i] || 1);
    q.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u); q.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); q.updateMatrix(); cabins.setMatrixAt(n, q.matrix);
  }
  cabins.instanceMatrix.needsUpdate = true;
}
place(0);
// 畫到戶外場景時才更新（進室內就自動停），一秒最多 30 次
let last = 0;
cabins.onBeforeRender = () => { const t = performance.now(); if (t - last < 33) return; last = t; place(t / 1000); };

export { cabins };
