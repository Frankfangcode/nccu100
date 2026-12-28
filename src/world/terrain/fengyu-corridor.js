/**
 * 山下這一段風雨走廊，和通往渡賢橋的上坡路堤。
 * 依 2024、2025 年街景與 2024 年空拍，整條是連續的：
 *   四維堂西側的廊道（siwei-hall/corridor.js）→ 網球場西側 → 十字路口跨過馬路的門架 → 沿溪上坡 → 橋頭。
 * 柱子是小方磚，屋簷是厚的磚面橫梁，靠山側有彩色的牆面；走廊在橋前收掉，換成有白欄杆的人行道，
 * 過橋後左側又接回走廊，就是山上校區教學區（buildings/uphill-teaching）的起點。
 * 坡的高度在 creek-rise.js。
 */
import * as THREE from 'three';
import { scene } from '../../core/engine.js';
import { basic, canvasTex, GRAD, OUT } from '../../render/kit.js';
import { boxC, circC, obbC } from '../../core/collision.js';
import { registerHeight, registerZone } from '../registry.js';
import { DUXIAN } from '../layout.js';
import { Batch } from '../batch.js';
import { appendPostHull, paintPostTiles, POST_ATLAS, postChunkKey } from './fengyu-posts.js';
import { Strips, at, point, smooth } from './ribbon.js';
import { A, BR0, BR1, D, END, NORTH, TOP, ease, line, nearest, rise, riseHeight, south } from './creek-rise.js';

const TILE = '#cdc8bd', GROUT = '#99938a', BEAM = '#b8b3a8', SLAB = '#b0ada3', DARK = '#8f8a7e', STEEL = '#8f979c', WHITE = '#eeece4', WALL = '#b3aea2', GRASS = '#7a9a4c';
const MURAL = ['#e0a3b4', '#a99ac8', '#e3b7a4', '#a9c25a', '#6d97c4', '#7cc0c4', '#e8c766'], H = 2.62;
let b = new Batch(), roof = new Batch(), s = new Strips('風雨走廊鋪面');
const LOOP = new THREE.TorusGeometry(0.25, 0.035, 5, 8, Math.PI).rotateZ(-Math.PI / 2);
const LEAF = new THREE.IcosahedronGeometry(1, 1);
const tan = p => [p.nz, -p.nx];
const yaw = (a, c) => -Math.atan2(c[1] - a[1], c[0] - a[0]);
/** 兩點之間擋人的薄牆 */
const block2 = (a, c, w = 0.2) => obbC((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, Math.hypot(c[0] - a[0], c[1] - a[1]) / 2 + 0.1, w, yaw(a, c));

/** 小方磚柱：灰縫改用共用的平塗貼圖。柱體、描邊、碰撞位置仍照原尺寸。 */
const postTexture = canvasTex(POST_ATLAS.width, POST_ATLAS.height, g => paintPostTiles(g, TILE, GROUT));
const postMaterial = new THREE.MeshToonMaterial({ map: postTexture, gradientMap: GRAD });
const postChunks = new Map();
function post(x, z, y, t, h, w = 0.44) {
  const p = { x, z, y, t, h, w }, key = postChunkKey(p);
  if (!postChunks.has(key)) postChunks.set(key, { solid: { position: [], normal: [], uv: [], index: [] }, outline: { position: [], index: [] } });
  const chunk = postChunks.get(key);
  appendPostHull(chunk.solid, p); appendPostHull(chunk.outline, p, 0.03);
  circC(x, z, w / 2 + 0.08);
}
function buildPosts(name = '風雨走廊小方磚柱') {
  const group = new THREE.Group(); group.name = name; group.userData.noOcc = true;
  const make = (data, material, shadow) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(data.position, 3));
    if (data.normal) geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normal, 3));
    if (data.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uv, 2));
    geo.setIndex(data.index);
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, material); mesh.castShadow = shadow; mesh.receiveShadow = shadow;
    return mesh;
  };
  // 各區塊用自己的界限做視錐剔除，沿用既有靜態烘焙 48 公尺的區塊尺度。
  for (const [key, { solid, outline }] of postChunks) {
    const chunk = new THREE.Group(); chunk.name = '風雨走廊小方磚柱 ' + key;
    chunk.add(make(solid, postMaterial, true), make(outline, OUT, false)); group.add(chunk);
  }
  scene.add(group); postChunks.clear(); return group;
}
/** 一段走廊：中心離線 d，柱距 w，s0 到 s1；Y 是沿線高度；rail 是扶手在哪一側；open(i) 為真的那一間不放扶手 */
function run(l, { d, w, s0, s1, Y, rail, step = 3.6, open = i => i % 3 === 1, last = true, notice = false }) {
  const n = Math.max(1, Math.round((s1 - s0) / step)), P = Array.from({ length: n + 1 }, (_, i) => point(l, s0 + (s1 - s0) * i / n)), L = d - w / 2, R = d + w / 2;
  P.forEach((p, i) => {
    const y = Y(p.s), t = tan(p); if (i < n || last) for (const o of [L, R]) { const [x, z] = at(p, o); post(x, z, y, t, H); }
    const a = at(p, L), c = at(p, R); b.beam([a[0], y + H - 0.02, a[1]], [c[0], y + H - 0.02, c[1]], 0.3, 0.3, BEAM, 0.02);
    if (i === n) return;
    const q = P[i + 1], y1 = Y(q.s);
    for (const o of [L - 0.06, R + 0.06]) { const u = at(p, o), v = at(q, o); b.beam([u[0], y + H + 0.2, u[1]], [v[0], y1 + H + 0.2, v[1]], 0.36, 0.56, BEAM, 0.03);
      b.beam([u[0], y + H + 0.2, u[1]], [v[0], y1 + H + 0.2, v[1]], 0.375, 0.025, GROUT, 0); b.beam([u[0], y + H + 0.5, u[1]], [v[0], y1 + H + 0.5, v[1]], 0.44, 0.06, DARK, 0); }
    const u = at(p, d), v = at(q, d); roof.beam([u[0], y + H + 0.36, u[1]], [v[0], y1 + H + 0.36, v[1]], w, 0.14, SLAB, 0);
    // 深淺相間的地坪
    for (let k = 0; k < 2; k++) { const e = point(l, p.s + (q.s - p.s) * k / 2), f = point(l, p.s + (q.s - p.s) * (k + 1) / 2), c4 = [at(e, L - 0.3), at(e, R + 0.3), at(f, R + 0.3), at(f, L - 0.3)], ye = Y(e.s) + 0.035, yf = Y(f.s) + 0.035;
      s.quad([c4[0][0], ye, c4[0][1]], [c4[1][0], ye, c4[1][1]], [c4[2][0], yf, c4[2][1]], [c4[3][0], yf, c4[3][1]], (i + k) % 2 ? '#c2beb4' : '#aeaaa1'); }
    // 山上那頭的樣子：平頂微微出簷、上緣有青苔，靠山側一排紅框墨綠絨布的公布欄
    if (notice) { roof.beam([u[0], y + H + 0.56, u[1]], [v[0], y1 + H + 0.56, v[1]], w + 1, 0.16, '#b9b4a6', 0.04); roof.beam([u[0], y + H + 0.65, u[1]], [v[0], y1 + H + 0.65, v[1]], w + 0.7, 0.03, i % 3 ? '#8f9a78' : '#9aa587', 0);
      const f = at(p, L), g = at(q, L), M = k => [f[0] + (g[0] - f[0]) * k, y + (y1 - y) * k, f[1] + (g[1] - f[1]) * k], m0 = M(0.1), m1 = M(0.9); b.beam([m0[0], m0[1] + 1.4, m0[2]], [m1[0], m1[1] + 1.4, m1[2]], 0.1, 1.66, '#b8362c', 0.02); b.beam([m0[0] + p.nx * 0.03, m0[1] + 1.4, m0[2] + p.nz * 0.03], [m1[0] + p.nx * 0.03, m1[1] + 1.4, m1[2] + p.nz * 0.03], 0.1, 1.48, '#23493a', 0);
      for (let k = 0; k < 10; k++) { const c = M(0.17 + (k % 5) * 0.165), h = k < 5 ? 1.78 : 1.06; b.box([c[0] + p.nx * 0.095, c[1] + h + ((k * 7 + i) % 3) * 0.05, c[2] + p.nz * 0.095], t, 0.36 + ((k + i) % 3) * 0.05, 0.54, 0.02, ['#f6f2e8', '#e8c766', '#6d97c4', '#e0a3b4', '#f4f1e6', '#a9c25a', '#c2584a'][(k * 3 + i) % 7], 0); } }
    if (rail && !open(i, p)) { const o = rail < 0 ? L : R, u = at(p, o), v = at(q, o); const K = (k, h) => [u[0] + (v[0] - u[0]) * k, y + (y1 - y) * k + h, u[1] + (v[1] - u[1]) * k]; for (const h of [0.45, 0.95]) b.beam(K(0.17, h), K(0.83, h), 0.07, 0.07, STEEL, 0.012);
      // 兩端是彎成半圓的鋼管
      for (const [k, e] of [[0.17, 1], [0.83, -1]]) b.geo(LOOP, new THREE.Matrix4().makeRotationY(yaw(u, v) + (e > 0 ? Math.PI : 0)).setPosition(...K(k, 0.7)), STEEL, 0.012);
      for (const k of [0.26, 0.5, 0.74]) { const m = [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k]; b.box([m[0], y + (y1 - y) * k + 0.47, m[1]], t, 0.07, 0.96, 0.07, STEEL, 0); } block2(u, v, 0.12); }
  });
}
/** 白色水泥護欄：中間一格一格鏤空，和橋上的欄杆一樣 */
function whiteRail(s0, s1, off) {
  const n = Math.max(1, Math.round((s1 - s0) / 1.6));
  for (let i = 0; i < n; i++) { const p = point(line, s0 + (s1 - s0) * i / n), q = point(line, s0 + (s1 - s0) * (i + 1) / n), a = at(p, off(p.s)), c = at(q, off(q.s)), y = rise(p.s), y1 = rise(q.s);
    b.beam([a[0], y + 0.12, a[1]], [c[0], y1 + 0.12, c[1]], 0.3, 0.3, WHITE, 0.012); b.beam([a[0], y + 0.82, a[1]], [c[0], y1 + 0.82, c[1]], 0.34, 0.18, WHITE, 0.012);
    b.box([a[0], y + 0.48, a[1]], tan(p), i % 5 ? 0.26 : 0.46, 0.56, 0.28, WHITE, 0); block2(a, c, 0.24); }
}

/* ---------- 路堤：兩側擋土牆、路肩草皮 ---------- */
registerHeight(riseHeight);
for (let i = 0; i + 1 < line.length; i++) {
  const p = line[i], q = line[i + 1]; if (q.s <= A || p.s >= D) continue;
  const y = rise(p.s), y1 = rise(q.s), top = (o0, o1, e, c) => { const a = at(p, o0(p.s)), d = at(p, o1(p.s)), g = at(q, o1(q.s)), f = at(q, o0(q.s)); s.quad([a[0], y + e, a[1]], [d[0], y + e, d[1]], [g[0], y1 + e, g[1]], [f[0], y1 + e, f[1]], c); };
  const bridge = q.s > BR0 && p.s < BR1;
  top(t => -south(t) - 0.12, () => -2.2, -0.02, bridge ? '#5b6270' : GRASS); top(() => 2.2, () => NORTH + 0.12, -0.02, '#b9b4a6');
  // 擋土牆（橋底下那一段是橋台）
  for (const o of [r => -south(r) - 0.12, () => NORTH + 0.12]) { const a = at(p, o(p.s)), c = at(q, o(q.s)); for (const k of [0, 1]) { const [m, n] = k ? [a, c] : [c, a], [ym, yn] = k ? [y, y1] : [y1, y]; b.quad([m[0], -0.1, m[1]], [n[0], -0.1, n[1]], [n[0], yn, n[1]], [m[0], ym, m[1]], WALL); } }
}
// 擋土牆上的扶壁：靠操場這一側看得最清楚
for (let q = A + 14; q < D - 14; q += 7.2) for (const [o, k] of [[NORTH + 0.3, 1], [-1, -1]]) { const p = point(line, q); if (k < 0 && q > BR0 - 1 && q < BR1 + 1) continue; const h = rise(q), [x, z] = at(p, k > 0 ? o : -south(q) - 0.3); b.box([x, h / 2, z], tan(p), 0.55, h, 0.4, '#a39e92', 0.02); }
whiteRail(A + 4, D - 4, () => NORTH - 0.1);
whiteRail(END + 1.5, BR0 + 0.3, t => -south(t) + 0.1);
whiteRail(BR1 - 0.3, D - 5, t => -south(t) + 0.1);
// 走廊盡頭到橋頭的人行道
for (let i = 0; i + 1 < line.length; i++) { const p = line[i], q = line[i + 1]; if (q.s < END || p.s > BR0 + 0.4) continue; const a = at(p, -4), d = at(p, -2.35), g = at(q, -2.35), f = at(q, -4), y = rise(p.s) + 0.03, y1 = rise(q.s) + 0.03; s.quad([a[0], y, a[1]], [d[0], y, d[1]], [g[0], y1, g[1]], [f[0], y1, f[1]], '#cfc6b4'); }

/* ---------- 走廊本體 ---------- */
const GATE = nearest(15.3, -168.4).s, D0 = -4.1, W = 2;
// 一、四維堂廊道南端 → 網球場西側 → 門架
{ const l = smooth([[17, -104.4], [17, -161.4]]); run(l, { d: 0, w: 2.6, s0: 0, s1: l.at(-1).s, Y: () => 0, rail: -1, open: i => i % 4 === 2 });
  // 走廊和車道之間的矮花台、攀在柱子上的黃花
  for (const [z0, z1] of [[-108, -116], [-120, -130], [-134.5, -144.5], [-149, -158]]) { const c = (z0 + z1) / 2, n = z0 - z1; b.box([19.25, 0.17, c], [0, 1], n, 0.34, 0.75, '#a8493f', 0.02); b.box([19.25, 0.36, c], [0, 1], n - 0.16, 0.06, 0.6, GRASS, 0); boxC(18.9, 19.6, z1, z0);
    for (let z = z0 - 0.8; z > z1 + 0.5; z -= 1.5) b.box([19.2, 0.56, z], [0, 1], 1.1, 0.42, 0.5, z % 3 < -1.5 ? '#5f9d4a' : '#74ab52', 0.03);
    // 藤蔓：一團一團圓的葉叢，從花台爬到屋簷，中間點幾朵黃花
    for (const e of [0.8, 0.25]) for (let k = 0; k < 7; k++) { const z = z1 + n * e + Math.sin(k * 2.3) * 0.55, y = 0.9 + k * 0.36, r = 0.34 + (k % 3) * 0.08; b.geo(LEAF, new THREE.Matrix4().makeScale(r * 0.75, r, r * 1.25).setPosition(18.86, y, z), k % 2 ? '#5f9d4a' : '#4f8a42', k % 3 ? 0 : 0.02); if (k % 2) b.geo(LEAF, new THREE.Matrix4().makeScale(0.09, 0.09, 0.09).setPosition(19.16, y + 0.08, z + 0.15), '#f2cf3c', 0); } } }
// 二、門架 → 沿溪上坡 → 橋前
run(line, { d: D0, w: W, s0: GATE + 2.4, s1: END, Y: rise, rail: 1, open: i => i % 4 === 1 });
// 靠溪側的彩色牆面（街景：粉、紫、黃綠、藍一塊一塊，上面貼展板）
{ const s0 = GATE + 1.6, n = Math.round((END - s0) / 3.6);
  for (let i = 0; i < n; i++) { const p = point(line, s0 + (END - s0) * i / n), q = point(line, s0 + (END - s0) * (i + 1) / n), a = at(p, -6), c = at(q, -6), y = rise(p.s), y1 = rise(q.s), t = tan(p);
    { const e = at(p, -5.35), g = at(q, -5.35); s.quad([e[0], y + 0.02, e[1]], [a[0], y + 0.8, a[1]], [c[0], y1 + 0.8, c[1]], [g[0], y1 + 0.02, g[1]], '#77964c'); } b.beam([a[0], y + 1.32, a[1]], [c[0], y1 + 1.32, c[1]], 0.16, 1.1, MURAL[(i * 3 + (i >> 2)) % 7], 0.02); block2(a, c, 0.2);
    for (const k of i % 3 ? [0.3, 0.62] : [0.45]) { const x = a[0] + (c[0] - a[0]) * k + p.nx * 0.13, z = a[1] + (c[1] - a[1]) * k + p.nz * 0.13, h = y + (y1 - y) * k; b.box([x, h + 1.32, z], t, i % 3 ? 0.8 : 1.6, 0.66, 0.03, '#f6f2e8', 0); b.box([x + p.nx * 0.02, h + 1.37, z + p.nz * 0.02], t, i % 3 ? 0.5 : 1.2, 0.26, 0.03, ['#4d86ad', '#c2584a', '#5a9a6a', '#d9a53c'][i % 4], 0); }
    // 白色鐵管欄杆在牆後面高一點
    b.beam([a[0], y + 2.1, a[1]], [c[0], y1 + 2.1, c[1]], 0.06, 0.06, WHITE, 0.01); b.box([a[0], y + 1.98, a[1]], t, 0.06, 0.28, 0.06, WHITE, 0); } }

/* ---------- 門架外側的草坡：擋在走廊和溪之間，有一道樓梯上去（街景：溪在草坡後面，路上看不到） ---------- */
{ const s0 = GATE - 11, s1 = GATE + 34, HT = 1.5, k = q => HT * Math.min(1, (q - s0) / 4, (s1 - q) / 9), foot = q => (q < GATE - 2.2 ? -3.7 : q < GATE ? -3.7 - (q - GATE + 2.2) / 2.2 * 2.6 : -6.3);
  const l = line.filter(p => p.s >= s0 && p.s <= s1);
  for (let i = 0; i + 1 < l.length; i++) { const p = l[i], q = l[i + 1], b0 = rise(p.s), b1 = rise(q.s), h = Math.max(0, k(p.s)), h1 = Math.max(0, k(q.s)), Q = (d0, y0, d1, y1, e0, z0, e1, z1, c) => { const A0 = at(p, d0), A1 = at(p, d1), C0 = at(q, e0), C1 = at(q, e1); s.quad([A0[0], y0, A0[1]], [A1[0], y1, A1[1]], [C1[0], z1, C1[1]], [C0[0], z0, C0[1]], c); };
    const f = foot(p.s), g = foot(q.s); Q(f, b0 + 0.02, f - 1.3, b0 + h, g, b1 + 0.02, g - 1.3, b1 + h1, '#6f9446'); Q(f - 1.3, b0 + h, f - 1.8, b0 + h, g - 1.3, b1 + h1, g - 1.8, b1 + h1, '#7a9a4c'); Q(f - 1.8, b0 + h, f - 2.9, 0, g - 1.8, b1 + h1, g - 2.9, 0, '#6d8f45');
    if (p.s < GATE - 1.4) { const a = at(p, f + 0.05), c = at(q, g + 0.05); b.beam([a[0], 0.28, a[1]], [c[0], 0.28, c[1]], 0.22, 0.56, '#99958b', 0.02); block2(a, c, 0.25); } }
  const e = point(line, GATE - 3.4), t = tan(e); for (let i = 0; i < 7; i++) { const [x, z] = at(e, -3.75 - i * 0.24); b.box([x, (i + 1) * 0.11, z], t, 1.5, (i + 1) * 0.22, 0.26, i % 2 ? '#b0aca1' : '#bfbbb0', 0); }
  for (const u of [-0.85, 0.85]) { const a = at(e, -3.6), c = at(e, -5.4); for (const h of [0.5, 0.95]) b.beam([a[0] + t[0] * u, h, a[1] + t[1] * u], [c[0] + t[0] * u, h + 1.5, c[1] + t[1] * u], 0.07, 0.07, STEEL, 0.012); for (const [q, y] of [[a, 0], [c, 1.5]]) b.box([q[0] + t[0] * u, y + 0.48, q[1] + t[1] * u], t, 0.07, 0.96, 0.07, STEEL, 0); } }

/* ---------- 十字路口的門架：四根柱子撐著厚屋頂，跨過馬路 ---------- */
{ const p = point(line, GATE), t = tan(p), P = (u, d) => { const [x, z] = at(p, d); return [x + t[0] * u, z + t[1] * u]; }, T = 4.3, N = 5.6, Sd = -5.4;
  for (const d of [NORTH - 0.1, N - 0.2, -3.1, Sd + 0.2]) for (const u of [-1.35, 1.35]) { const [x, z] = P(u, d); post(x, z, 0, t, T, 0.5); }
  const e = P(0, N + 0.5), f = P(0, Sd - 0.5); roof.beam([e[0], T + 0.1, e[1]], [f[0], T + 0.1, f[1]], 3.7, 0.2, SLAB, 0.03);
  for (const u of [-1.75, 1.75]) { const g = P(u, N + 0.5), h = P(u, Sd - 0.5); b.beam([g[0], T + 0.28, g[1]], [h[0], T + 0.28, h[1]], 0.36, 0.8, BEAM, 0.04); b.beam([g[0], T + 0.28, g[1]], [h[0], T + 0.28, h[1]], 0.375, 0.025, GROUT, 0); }
  for (const d of [N + 0.5, Sd - 0.5]) { const [x, z] = P(0, d); b.box([x, T + 0.28, z], t, 3.7, 0.8, 0.36, BEAM, 0.04); }
  // 地坪、斑馬線
  for (const [d0, d1] of [[2.35, N + 0.3], [Sd - 0.4, -2.35]]) s.patch([P(-1.9, d0), P(1.9, d0), P(1.9, d1), P(-1.9, d1)], 0.034, '#bdb9af');
  for (let d = -2; d < 1.9; d += 0.8) s.patch([P(-1.4, d), P(1.4, d), P(1.4, d + 0.42), P(-1.4, d + 0.42)], 0.033, '#f4f4ee');
  // 門架東側路口：黃色網狀線；上坡前的減速標線
  { const u0 = -9, u1 = -2.2, e = 2.1, bar = (a, c, w = 0.07) => { const [x0, z0] = P(...a), [x1, z1] = P(...c), q = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / q * w, nz = (x1 - x0) / q * w; s.patch([[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]], 0.032, '#f2c84b'); };
    bar([u0, -e], [u1, -e]); bar([u0, e], [u1, e]); bar([u0, -e], [u0, e]); bar([u1, -e], [u1, e]); for (let i = 0; i < 2; i++) { const a = u0 + i * 3.4, c = a + 3.4; bar([a, -e], [c, e]); bar([a, e], [c, -e]); } }
  for (let i = 0; i < 5; i++) s.seg(line, A + 3 + i * 0.55, A + 3.22 + i * 0.55, -2, 2, p => rise(p.s) + 0.032, '#f4f4ee');
  // 藍底白字的指示牌與號誌，兩面都有
  const sign = canvasTex(512, 200, (g, w, h) => { g.fillStyle = '#1f4f8f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px "Noto Sans TC",sans-serif'; g.fillText('山上校區　體育館', w / 2, 68); g.fillText('四維堂　行政大樓', w / 2, 136); });
  for (const k of [-1, 1]) { const [x, z] = P(k * 1.96, 1.1 * k), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.78), basic({ map: sign })); m.position.set(x, T + 0.32, z); m.rotation.y = Math.atan2(t[0] * k, t[1] * k); m.userData.noOcc = true; scene.add(m);
    const g = P(k * 2.05, -0.9 * k); b.box([g[0], T + 0.35, g[1]], [t[1], -t[0]], 1.25, 0.46, 0.2, '#2d3436', 0.03); for (const [i, c] of ['#5a2f2c', '#5c4f2c', '#4fd08a'].entries()) { const q = P(k * 2.17, -0.9 * k + (i - 1) * 0.38 * k); b.box([q[0], T + 0.35, q[1]], [t[1], -t[0]], 0.26, 0.26, 0.05, c, 0); } }
}

s.build(); b.build('風雨走廊'); buildPosts();
// 屋頂板不接影子：底面離自己的影子太近，會出現一條一條的細紋
roof.build('風雨走廊屋頂').traverse(o => { o.receiveShadow = false; });

/* ---------- 過橋後：路接著往山上爬，走廊又從左側開始。這是遠看版載好之前的替身 ---------- */
b = new Batch(); roof = new Batch(); s = new Strips('過橋後的鋪面');
{ const l = smooth([[DUXIAN.x, DUXIAN.z1 + 0.5], [88, -222], [92, -236], [104, -251], [124, -264], [150, -274]]), Y = q => TOP + q * 0.055;
  const slope = (d0, y0, d1, y1, c) => { for (let i = 0; i + 1 < l.length; i++) { const p = l[i], q = l[i + 1], a = at(p, d0), e = at(p, d1), g = at(q, d1), f = at(q, d0); s.quad([a[0], y0(p.s), a[1]], [e[0], y1(p.s), e[1]], [g[0], y1(q.s), g[1]], [f[0], y0(q.s), f[1]], c); } };
  const y = e => q => Y(q) + e, flat0 = () => -0.05, grow = q => ease(q / 13), y2 = e => q => -0.05 + (Y(q) + e) * grow(q) + 0.35 * (1 - grow(q));   // 山坡從溪岸慢慢長高，不會是一刀切的斷面
  slope(-2.6, y(-0.004), 2.6, y(-0.004), '#5b6270'); for (let q = 1; q < l.at(-1).s - 3; q += 4) s.seg(l, q, q + 2, -0.07, 0.07, p => Y(p.s) + 0.022, '#f2c84b'); for (const k of [-1, 1]) slope(k * 2.42 - 0.06, y(0.022), k * 2.42 + 0.06, y(0.022), k < 0 ? '#d0524a' : '#f4f4ee');
  slope(-7.4, y(-0.02), -2.6, y(-0.02), GRASS); slope(2.6, y(-0.02), 5, y(-0.02), GRASS); slope(-13, y2(5.2), -7.4, y(-0.02), '#5f8a3e'); slope(-21, y2(9), -13, y2(5.2), '#547f3a'); slope(-34, flat0, -21, y2(9), '#6d8f45'); slope(5, y(-0.02), 10, flat0, '#6d8f45');
  // 橋台前面的草坡
  { const p = l[0], q = d => at(p, d), z1 = DUXIAN.z1 + 2.6; s.quad([q(-7.4)[0], TOP - 0.06, p.z], [q(5)[0], TOP - 0.06, p.z], [q(5)[0], 0, z1], [q(-7.4)[0], 0, z1], '#739247'); for (const [d, e] of [[5, 10]]) s.quad([q(d)[0], TOP - 0.02, p.z], [q(d)[0], 0, z1], [q(e)[0], 0, p.z], [q(e)[0], 0, p.z], '#6d8f45'); }
  { const p = l[0], P = (d, h) => { const [x, z] = at(p, d); return [x, h, z]; }; s.quad(P(-7.4, 0), P(-7.4, TOP), P(-13, 0.3), P(-13, 0), '#5f8a3e'); const z1 = DUXIAN.z1 + 2.6; s.quad([p.x - 7.4, TOP - 0.02, p.z], [p.x - 7.4, 0, z1], [p.x - 13, 0, z1], [p.x - 13, 0.3, p.z], '#6d8f45'); s.quad([p.x - 13, 0.3, p.z], [p.x - 13, 0, z1], [p.x - 34, 0, z1], [p.x - 34, 0, p.z], '#6d8f45'); }
  // 坡腳外圍再散一圈灌木，邊緣不會是一條直線
  for (let i = 0; i < 46; i++) { const u = (i * 0.618) % 1, p = point(l, 0.5 + u * (l.at(-1).s - 1)), [x, z] = at(p, -31 - ((i * 0.37) % 1) * 7), r = 0.9 + (i % 4) * 0.3; if (z > DUXIAN.z1 + 1) continue; b.geo(LEAF, new THREE.Matrix4().makeScale(r, r * 0.9, r).setPosition(x, r * 0.35, z), i % 2 ? '#5f9d4a' : '#4f8a42', 0.05); }
  // 坡上的遠景：米色的傳播學院、紅磚的道藩樓，和山上那張地圖看到的順序一樣
  for (const [q, d, w, h, dp, y0, wallC, bandC, win] of [[21, -23, 13, 9, 7, 9.5, '#e6d6ae', '#c0563f', 4], [40, -20, 18, 8.5, 7, 9, '#b5533f', '#ead9b8', 6]]) { const p = point(l, q), t = tan(p), [x, z] = at(p, d); b.box([x, y0 + h / 2 - 2, z], t, w, h + 4, dp, wallC, 0.07); b.box([x, y0 + h + 0.2, z], t, w + 0.6, 0.4, dp + 0.6, bandC, 0.04);
    for (let k = 0; k < 3; k++) { const y = y0 + 1.6 + k * 2.7, o = dp / 2 + 0.04; b.box([x + p.nx * o, y - 1.1, z + p.nz * o], t, w, 0.22, 0.08, bandC, 0); for (let j = 0; j < win; j++) { const e = (j + 0.5) / win * w - w / 2; b.box([x + t[0] * e + p.nx * o, y, z + t[1] * e + p.nz * o], t, 1.5, 1.3, 0.1, '#7fa6bb', 0); }
      for (const s2 of [-1, 1]) for (const e of [-1.8, 1.8]) b.box([x + t[0] * s2 * (w / 2 + 0.04) + p.nx * e, y, z + t[1] * s2 * (w / 2 + 0.04) + p.nz * e], [p.nx, p.nz], 1.5, 1.3, 0.1, '#7fa6bb', 0); } }
  // 走廊後面緊貼著密林陡坡
  for (let i = 0; i < 210; i++) { const u = (i * 0.618) % 1, v = (i * 0.379 + 0.13) % 1, p = point(l, 4 + u * (l.at(-1).s - 6)), d = -8.9 - v * 21, h = d > -13 ? (-d - 7.4) / 5.6 * 5.2 : d > -21 ? 5.2 + (-d - 13) / 8 * 3.8 : 9 - (-d - 21) * 0.5, r = (0.95 + (i % 5) * 0.2) * (0.6 + 0.4 * grow(p.s)), [x, z] = at(p, d); b.geo(LEAF, new THREE.Matrix4().makeScale(r, r * 0.95, r).setPosition(x, y2(Math.max(0, h))(p.s) + r * 0.35, z), ['#4f8a42', '#5f9d4a', '#47803c', '#6aa84f'][i % 4], 0.05); }
  run(l, { d: -5.1, w: 2.5, s0: 1.6, s1: 30, Y, rail: 1, notice: true });
  // 入口掛牌，和山上那頭同一塊
  { const p = point(l, 1.6), [x, z] = at(p, -5.1), tex = canvasTex(640, 200, g => { g.fillStyle = '#d9772f'; g.fillRect(0, 0, 640, 200); g.strokeStyle = '#fff3dc'; g.lineWidth = 8; g.strokeRect(12, 12, 616, 176); g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px "Noto Serif TC","Noto Sans TC",serif'; g.fillText('風雩走廊', 320, 84, 580); g.font = '700 36px "Noto Sans TC",sans-serif'; g.fillText('Fongyu Corridor', 320, 158); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.625), basic({ map: tex })); m.position.set(x, Y(1.6) + H - 0.28, z + 0.26); m.name = '風雩走廊掛牌'; m.userData.noOcc = true; scene.add(m); }
}
// 過橋後的東西收成一組：遠看版（world/far）載好之後整組拿掉，換成教學區真正的樣子
{ const old = new THREE.Group(); old.name = '過橋後的舊景'; old.userData.noOcc = true; scene.add(old); old.add(s.build(), b.build('過橋後的走廊與山坡'), buildPosts('過橋後的小方磚柱'), roof.build('過橋後的走廊屋頂')); old.children[3].traverse(o => { o.receiveShadow = false; }); }

registerZone(24, p => { if (Math.abs(p.x - 17) < 2 && p.z < -104 && p.z > -165) return '風雨走廊'; if (p.x < 14 || p.x > 77 || p.z > -160 || p.z < -200) return null; const { s: q, d } = nearest(p.x, p.z); return q > GATE - 2 && q < END && d < -2.8 && d > -6 ? '風雨走廊' : null; });
