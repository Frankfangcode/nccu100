/**
 * 指南山守護者的 3D 場景（格式看 world/past/index.js 開頭）。
 *   prints 四種腳印的近照（白天）　lake 醉夢湖示意，從上面看（白天）　lakeNight 自動相機拍到的四張
 *   night 觀景步道的晚上：跟宿舍區同一組世界座標，時光相機從白天滑過來　hill 紙箱小山（model.js 也用這一個）
 */
import * as THREE from 'three';
import { GRAD } from '../../../../render/kit.js';
import { createTaipeiView } from '../../../../world/buildings/uphill-campus/taipei-view.js';
import { hillRails } from '../../../../world/buildings/uphill-campus/hillside-model.js';
import { HILL_ROADS } from '../../../../world/buildings/uphill-campus/hillside.js';
import { C, dice, patches, piece, shrub, tufts, waterMat, woods } from '../../../../world/past/bits.js';
import { person, troupe } from '../../../../world/past/people.js';
import { glide, glider, owl, pangolin, route } from './animals.js';
import { POND, TRAIL, bigTree, deck, hillY, pondBank, pondPaths, pondPrints, trailSet } from './land.js';
import { MUD, claw, hand, plume, round, slipper, walk } from './prints.js';
export { hill } from './hill.js';

const GRASS = [C.grass2, '#5a7a44', '#6f8f4a', '#7b9a50'];
/** 會一閃一閃的小光點：每一組一起亮。list [[x,y,z]…] */
function fireflies(k, act, list, { r = 0.035, groups = 3, col = '#e8ff8c' } = {}) {
  const mat = k.basic({ color: col, fog: false });
  for (let g = 0; g < groups; g++) {
    const v = []; list.forEach(([x, y, z], i) => { if (i % groups !== g) return; for (const s of [1, -1]) for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2, b = a + Math.PI / 2, p = [[x, y + s * r, z], [x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(b) * r, y, z + Math.sin(b) * r]]; v.push(...p[0], ...(s > 0 ? [...p[2], ...p[1]] : [...p[1], ...p[2]])); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.userData.own = true; const m = new THREE.Mesh(geo, mat); m.name = '螢火蟲'; k.root.add(m);
    act.tick(t => { m.visible = Math.sin(t * 1.5 + g * 2.1) > -0.45; m.position.set(Math.sin(t * 0.5 + g) * 0.14, Math.sin(t * 0.8 + g * 2) * 0.09, Math.cos(t * 0.6 + g) * 0.12); });
  }
}
/** 月亮和星星：在很遠的天上 */
function heavens(k, [mx, my, mz], n = 70, face = [0, 0, 0]) {
  const R = dice(41), v = [], d = 380; for (let i = 0; i < n; i++) { const a = R() * 6.2832, u = 0.12 + R() * 0.8, p = new THREE.Vector3(Math.cos(a) * Math.cos(u), Math.sin(u), Math.sin(a) * Math.cos(u)).multiplyScalar(d), s = 0.7 + R() * 0.9, e = new THREE.Vector3(-p.z, 0, p.x).normalize().multiplyScalar(s), f = new THREE.Vector3(0, s, 0), o = new THREE.Vector3(...face); p.add(o); const q = [p.clone().add(e), p.clone().add(f), p.clone().sub(e), p.clone().sub(f)]; for (const [A, B, D] of [[0, 1, 2], [0, 2, 3]]) v.push(...q[A].toArray(), ...q[B].toArray(), ...q[D].toArray()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.userData.own = true; const stars = new THREE.Mesh(g, k.basic({ color: '#fdf6d8', fog: false, side: THREE.DoubleSide })); stars.name = '星星'; k.root.add(stars);
  const disc = new THREE.CircleGeometry(15, 24); disc.userData.own = true; const moon = new THREE.Mesh(disc, k.basic({ color: '#fff3cf', fog: false })); moon.name = '月亮'; moon.position.set(mx, my, mz); moon.lookAt(...face); k.root.add(moon);
}

/* ---------- 四種腳印 ---------- */
export const prints = {
  title: '地上的腳印', bounds: 26, center: [15, 0],
  build(k) {
    k.ground(80, 40, C.grass, 15, -0.01, 0);
    patches(k, Array.from({ length: 26 }, (_, i) => [-8 + i * 1.9, (i * 37 % 11) - 5.5, 0.9 + i % 3 * 0.4]));
    piece(k, 0, 0, 0, 0, h => {
      h.ground(() => { for (const x of [0, 10, 20, 30]) { const R = dice(x + 3), n = 13, p = Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, r = 1.65 + R() * 0.35; return [x + Math.sin(a) * r * 1.25, 0.02, Math.cos(a) * r]; }); p.forEach((q, i) => h.tri([x, 0.02, 0], q, p[(i + 1) % n], '#a5875b')); } });
      walk(h, [[-1.9, -0.9], [-0.3, 0.1], [1.7, 0.4]], round, { s: 1.7, gap: 0.5, wide: 0.24, tail: true });
      walk(h, [[8.6, 1.35], [9.5, 0.35], [10.25, -0.55]], hand, { s: 2.3, gap: 0.34, wide: 0.13 });
      bigTree(h, 10.5, 0, -1.15, 0.9, -0.2, { scratch: true });
      claw(h, 19.75, 0.12, 0.25, 2.1); claw(h, 20.3, 0, 0.1, 2.1); plume(h, 20.95, 0.03, 0.55, 0.9, 1.5);
      walk(h, [[28.5, 0.75], [30, 0.25], [31.7, -0.75]], slipper, { s: 1.35, gap: 0.62, wide: 0.24 });
      for (const [x, z, s] of [[-1.9, 1.2, 0.4], [2.1, -1.1, 0.5], [18.4, -1, 0.45], [28.2, -0.9, 0.42], [31.9, 0.9, 0.34]]) h.ball(x, 0.1 * s, z, [0.5 * s, 0.32 * s, 0.4 * s], C.stone, 0.02, 7);
    });
    const R = dice(12); tufts(k, 150, () => { const x = -3 + R() * 36, z = R() * 6 - 3.4, near = [0, 10, 20, 30].some(c => Math.hypot((x - c) / 1.25, z) < 1.9); return near ? null : [x, z]; }, { h: 0.34, cols: GRASS });
  },
  views: { tail: [0.1, 2.5, 2.5, 0, 0, 0.02, 44], tree: [9.7, 2.0, 3.3, 9.95, 0.62, -0.5, 48], sky: [20.2, 2.05, 2.05, 20.2, 0, 0.1, 40], big: [30.1, 2.45, 2.35, 30, 0, 0.02, 42] },
};

/* ---------- 醉夢湖（示意） ---------- */
function lakeLand(k, act, night = false) {
  k.ground(120, 120, C.grass, 0, -0.01, 0); patches(k, [[-6, 1, 1.6], [5.5, -3.6, 1.8], [-2, 5, 1.7], [6.6, 0.4, 1.3], [-7, -4.6, 1.5], [1, -5.4, 1.6], [4.2, 6.2, 1.5]]);
  piece(k, 0, 0, 0, 0, h => { pondPaths(h); pondPrints(h, 1.15); pondBank(h); deck(h); });
  const disc = new THREE.CircleGeometry(1, 34); disc.userData.own = true; const wet = night ? k.toon('#5a7f94') : waterMat(true), water = new THREE.Mesh(disc, wet); if (wet.tick) act.tick(wet.tick); water.name = '湖水'; water.rotation.x = -Math.PI / 2; water.position.set(POND.x, 0.09, POND.z); water.scale.set(POND.rx * 1.0, POND.rz * 1.0, 1); k.root.add(water);
  const R = dice(8); tufts(k, 130, () => { const x = R() * 20 - 10, z = R() * 14 - 7; return Math.hypot((x - POND.x) / (POND.rx + 0.9), (z - POND.z) / (POND.rz + 0.9)) < 1 || (x > 1.2 && z > 0.6) || (x < -2.4 && x > -6.2 && z > 1.2 && z < 4.2) ? null : [x, z]; }, { h: 0.36, cols: GRASS });
  if (night) woods(k, [[-13, -10, 3], [-7, -12, 3.4], [0, -13, 3.2], [7, -12, 3.6], [13, -9, 3.2], [-16, -4, 3.4], [16, -2, 3.2], [15, 6, 3], [-15, 5, 3.2], [-10, -15, 4], [4, -16, 4.2]]);
}
export const lake = {
  title: '醉夢湖（示意）', bounds: 14,
  build(k) { const act = troupe(k); lakeLand(k, act); woods(k, [[-14, -12, 3], [-8, -14, 3.6], [-1, -15, 3.3], [6, -14, 3.7], [13, -12, 3.4], [18, -6, 3.4], [-19, -6, 3.5]]); piece(k, 0, 0, 0, 0, h => { bigTree(h, 7.4, 0, -4.6, 0.62, 0.5, { hole: true }); bigTree(h, -7.6, 0, -5.4, 0.6, 2); bigTree(h, -7.9, 0, 4.9, 0.55, 1); }); shrub(k, 6.8, 6.2, 0.9, { cols: ['#5f9c4c', '#74ad55'] }); shrub(k, 0.2, 5.6, 0.7, { cols: ['#4f8a45', '#5f9c4c'] }); return act.done(); },
  views: { top: [0, 15.4, 0.6, 0, 0, 0, 43], main: [-6.4, 3.4, 7.2, 0.4, 0.3, -0.8, 44] },
};
export const lakeNight = {
  title: '晚上的醉夢湖（示意）', bounds: 16, sky: 'night',
  build(k) {
    const act = troupe(k); lakeLand(k, act, true); heavens(k, [150, 105, -300]);
    piece(k, 0, 0, 0, 0, h => { bigTree(h, 6.6, 0, -4.4, 0.85, 0.5); bigTree(h, -6.4, 0, -4.9, 0.85, 2); h.ball(3.35, 0.36, 0.85, [0.62, 0.6, 0.5], C.stone, 0.035, 9, 0.4); h.ball(2.75, 0.2, 1.05, [0.36, 0.3, 0.32], C.stone2, 0.03, 8); });
    const p = pangolin(k, act, 3.72, 0.02, 0.28, -1.45, 1.5); p.step(0.35, 0.6); p.tail.rotation.y = -0.35;
    owl(k, act, 4.3, 2.86, -2.75, -0.5, 1.3); const g = glider(k, act, 0, 5, -3, -1.25, 1.7); g.g.rotation.order = 'YXZ'; g.g.rotation.set(0.1, -1.35, 0.75);
    piece(k, 0, 0, 0, 0, h => h.rod([6.5, 2.35, -4.2], [3.9, 2.84, -2.5], 0.15, '#7a5a43', 0.03, 7, 0.08));
    act.tick(t => { const u = (t % 7) / 7; const q = glide([5.4, 5.5, -3.9], [-5.6, 4.2, -4], Math.min(1, 0.26 + u)); g.g.position.set(q[0], q[1], q[2]); });
    const yue = person(k, 0.6, 3.05, { act, turn: 0.1, top: '#6E9562', pants: '#BCA883', hair: '#423329', style: 'short', pose: 'point', face: 'happy' }); yue.head.rotation.x = 0.06;
    fireflies(k, act, Array.from({ length: 30 }, (_, i) => { const a = i / 30 * 6.28; return [POND.x + Math.cos(a) * (4.6 + i % 4 * 0.45), 0.35 + (i * 5 % 7) * 0.13, POND.z + Math.sin(a) * (3.1 + i % 3 * 0.5)]; }));
    return { ...act.done(), look(v) { yue.g.visible = v === 'yue'; } };
  },
  views: { main: [-3.6, 2.5, 7.6, 1.2, 1.5, -2, 46], tail: [3.2, 1.0, 3.9, 3.75, 0.42, 0.4, 40], eyes: [2.9, 1.9, 1, 4.45, 3.35, -2.8, 42], glide: [0.2, 1.7, 4.6, 0.6, 4.4, -3.6, 50], yue: [0.72, 1.42, 4.5, 0.62, 1.22, 3, 40] },
};

/* ---------- 觀景步道的晚上：宿舍區的世界座標 ---------- */
/** 山坡：照原本的高度；路另外鋪一條。查高度比較慢，所以遠的格子大、近的格子小，算過一次就留著 */
let hillside = null;
function slopeMesh() {
  if (hillside) return hillside; const v = [], tint = [], a = new THREE.Color('#6a954c'), b = new THREE.Color('#658f4a'), S = 6, seen = new Map();
  const y = (x, z) => { const k = x * 4096 + z; let h = seen.get(k); if (h === undefined) seen.set(k, h = hillY(x, z)); return h; };
  const put = (x, z, s, drop = 0) => { const p = [[x, z], [x, z + s], [x + s, z + s], [x + s, z]].map(([u, w]) => [u, y(u, w) - drop, w]), hs = p.map(q => q[1]), c = Math.round((x + z) / s) % 3 ? a : b; if (Math.max(...hs) - Math.min(...hs) > 9) return; for (const n of [0, 1, 2, 0, 2, 3]) { v.push(...p[n]); tint.push(c.r, c.g, c.b); } };
  for (let x = -125; x < -41; x += S) for (let z = -95; z < 37; z += S) { const near = x >= -95 && x < -65 && z >= -17 && z < 25; put(x, z, S, near ? 0.7 : 0); if (near) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) put(x + i * 2, z + j * 2, 2); }
  return (hillside = [new Float32Array(v), new Float32Array(tint)]);
}
function slope(k) {
  const [v, c] = slopeMesh(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); g.userData.own = true;
  const m = new THREE.Mesh(g, k.toon('#ffffff', { vertexColors: true })); m.name = '山坡'; m.receiveShadow = true; k.root.add(m);
}
function trailRoad(h) {
  const pts = HILL_ROADS.find(r => r.id === 'west').pts, half = 3; h.ground(() => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], l = Math.hypot(c - a, d - b), n = Math.ceil(l / 1.2), ux = (c - a) / l, uz = (d - b) / l; for (let j = 0; j < n; j++) { const e = u => [-1, 1].map(s => { const x = a + ux * l * u - uz * half * s, z = b + uz * l * u + ux * half * s; return [x, hillY(a + ux * l * u, b + uz * l * u) + 0.13, z]; }), [p, q] = e(j / n), [r, s] = e((j + 1) / n); h.quad(q, p, r, s, '#6b6f76'); h.quad(s, r, p, q, '#6b6f76'); } } });
  for (const { a, b, color, kind } of hillRails()) { if (kind === 'stair' || a.x > -58) continue; for (const y of [0.95, 0.52]) h.rod([a.x, a.y + y, a.z], [b.x, b.y + y, b.z], 0.045, color, 0.014, 5); h.rod([a.x, a.y - 0.4, a.z], [a.x, a.y + 1, a.z], 0.055, color, 0.014, 5); }
}
/** 亮著燈的台北 */
function city(k) {
  const g = createTaipeiView(), lit = k.canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); let n = 0; for (let y = 6; y < h - 4; y += 12) for (let x = 5; x < w - 4; x += 14) if ((n++ * 7) % 11 < 6) { c.fillStyle = n % 3 ? '#ffd98a' : '#fff1c8'; c.fillRect(x, y, 9, 6); } });
  g.traverse(o => { if (!o.isMesh) return; o.geometry.userData.own = true; o.name ||= '遠景'; const m = o.material; m.gradientMap = GRAD; if (o.userData.cityWindows) { m.color.set('#7f92c2'); m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = lit; m.emissiveIntensity = 0.95; } else if (o.name === '台北101') { m.emissive = new THREE.Color('#4fd1c5'); m.emissiveIntensity = 0.45; } });
  k.root.add(g);
}
export const night = {
  title: '晚上的觀景步道（示意）', bounds: 22, center: [-79, 2], sky: 'night',
  build(k) {
    const act = troupe(k), T = TRAIL; slope(k); city(k); heavens(k, [-235, 128, -290], 90, [-79, 10, 8]);
    piece(k, 0, 0, 0, 0, h => {
      trailRoad(h); trailSet(h);
    });
    const oy = hillY(T.left.x, T.left.z); owl(k, act, T.left.x + 1.75, oy + 2.42, T.left.z + 1.85, 0.62, 1.35);
    const from = [T.right.x - 1.7, hillY(T.right.x, T.right.z) + 6.9, T.right.z + 2.1], to = [T.left.x + 2.2, oy + 5.1, T.left.z + 2.3], G = glider(k, act, ...from, 0, 1.5), dir = Math.atan2(to[0] - from[0], to[2] - from[2]);
    act.tick(t => { const u = ((t + 2.6) % 10 - 0.8) / 6, v = Math.max(0, Math.min(1, u)), p = glide(from, to, v), q = glide(from, to, Math.min(1, v + 0.02)); G.g.position.set(...p); G.g.rotation.order = 'YXZ'; G.g.rotation.y = dir; G.g.rotation.x = v > 0 && v < 1 ? -Math.atan2(q[1] - p[1], 0.25) * 0.6 : -0.75; G.g.rotation.z = Math.sin(t * 1.3) * 0.08; });
    const line = route([[-77.9, 3.5], [-79.6, 3.6], [-81.6, 4.7]]), P = pangolin(k, act, 0, 0, 0, 0, 1.4);
    act.tick(t => { const L = line.length, w = ((t * 0.36 + L * 0.3) % (2 * L)), back = w > L, d = back ? 2 * L - w : w, p = line.at(d); P.g.position.set(p.x, hillY(p.x, p.z) + 0.12, p.z); P.g.rotation.y = p.turn + (back ? Math.PI : 0); P.step(w); });
    const R = dice(30); tufts(k, 90, () => { const x = -90 + R() * 26, z = 2 + R() * 18; const road = HILL_ROADS.find(r => r.id === 'west').pts.some(([a, b], i, l) => { if (!i) return false; const [c, d] = l[i - 1], q = Math.hypot(a - c, b - d), u = Math.max(0, Math.min(1, ((x - c) * (a - c) + (z - d) * (b - d)) / (q * q))); return Math.hypot(x - c - (a - c) * u, z - d - (b - d) * u) < 3.3; }); return road || Math.hypot(x + 78.5, z - 9.8) < 2.2 ? null : [x, z, hillY(x, z)]; }, { h: 0.42, cols: GRASS });
    fireflies(k, act, Array.from({ length: 27 }, (_, i) => { const x = -88 + (i * 7 % 23), z = 4 + (i * 5 % 13); return [x, hillY(x, z) + 0.4 + i % 4 * 0.28, z]; }), { r: 0.045, groups: 2 });
    return act.done();
  },
  views: { main: [-78.5, 10.7, 9.8, -81.2, 11.9, -2, 52], squirrel: [-78.9, 12.3, 5, -80.7, 13.7, -0.9, 38], pangolin: [-78.9, 10.2, 7.8, -80.35, 9.75, 4.2, 36], owl: [-81.6, 10.4, 5.6, -83.55, 11.35, 2.3, 38] },
};
