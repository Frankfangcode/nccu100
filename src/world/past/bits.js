/**
 * 蓋「以前的樣子」和支線場景共用的小零件：房子、圍牆、電線桿、樹叢、腳踏車、竹筏、水、遠山。人物在 people.js。
 *
 *   import { house, bike, backdrop } from '../past/bits.js';   build(k) { backdrop(k); house(k, 8, -12, 0.3); … }
 *
 * 每個零件第一個參數都是 kit（build(k) 拿到的那個），第二三個是 x、z，再來是轉幾弧度（0 是正面朝 +z）。
 * 顏色直接用校園現在實際的顏色（C），不是美術規範的舊色票。會動的零件多傳一個 act（people.js 的 troupe）。
 *
 * piece(k, x, y, z, 轉, h => { … })  自己做零件用這個：h 的東西最後只變成一兩個網格，蓋起來很快。h 有：
 *   顏色前面加「!」就原封不動，不會被往下壓（要跟校園現有的東西一模一樣時用）
 *   box(x,y,z, 寬,高,深, 色, 描邊, 轉y, 轉z, 轉x)　cyl(x,y,z中心, 下半徑,上半徑,高, 色, 描邊, 分段)　ball(x,y,z, 半徑或[x,y,z], 色, 描邊, 分段)
 *   rod([x,y,z], [x,y,z], 半徑, 色, 描邊)　lathe(x,y,z, [[半徑,高]…], 色, 描邊, 分段, 圓滑)　quad(a,b,c,d, 色) 逆時針　tri(a,b,c, 色)　gable(x,y,z, 長,寬,高, 色, 描邊)
 *   flat(x,y,z, 寬,深, 色, 轉) 貼地的面，不投影　at(x,y,z, 轉, fn) 裡面的一起搬
 */
import * as THREE from 'three';
import { GRAD, OUT, toon } from '../../render/kit.js';
import { WV } from '../../render/water.js';
import { land } from '../environment/mountains.js';
import { tone } from './kit.js';

/** 校園現在實際用的顏色 */
export const C = {
  grass: '#728944', grass2: '#648043', grass3: '#879445', dirt: '#b99a6b', dirt2: '#a5875b', sand: '#c9b48a', stone: '#a8a091', stone2: '#c6bdac', brick: '#aa6b56', brick2: '#8f5645', brickLine: '#c99784',
  wall: '#d9cfba', wall2: '#cbbd9f', cream: '#e3d6bb', white: '#eeece4', plaster: '#d5cdbb', conc: '#aaa69a', concDark: '#8f8d85', tile: '#9a5a45', tile2: '#7d4838', slate: '#6d777d', slate2: '#59646b', wood: '#7a5a43', wood2: '#9c6c40', woodPale: '#b98552', dark: '#3f4a56', glass: '#5c7686', glass2: '#7d99a3',
  leaf: '#4f7a45', leaf2: '#669350', leaf3: '#88a958', bamboo: '#7f9a45', paddy: '#8fae4a', paddyWater: '#8fb9b4', soil: '#7b5b43', road: '#5b6270', gold: '#ffd779', navy: '#2a2c4a', red: '#c9533d', yellow: '#f2c84b', skin: '#ffd9c6',
};
/** 固定的亂數，每次蓋出來都一樣 */
export function dice(seed = 7) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- piece：把一堆小東西直接寫進同一個網格 ---------- */
const rgbs = new Map(), rgb = c => { let v = rgbs.get(c); if (!v) { const k = new THREE.Color(c[0] === '!' ? c.slice(1) : tone(c)); rgbs.set(c, v = [k.r, k.g, k.b]); } return v; };
const circles = new Map(), circle = n => { let v = circles.get(n); if (!v) circles.set(n, v = Array.from({ length: n + 1 }, (_, i) => [Math.sin(i / n * Math.PI * 2), Math.cos(i / n * Math.PI * 2)])); return v; };
const BALL = new Map(), ballLine = n => { let v = BALL.get(n); if (!v) { const m = Math.max(4, Math.round(n * 0.62)); BALL.set(n, v = Array.from({ length: m + 1 }, (_, i) => [Math.sin(i / m * Math.PI), -Math.cos(i / m * Math.PI)])); } return v; };
const FACES = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]];
const OCT = [1, -1].flatMap(y => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b], i, l) => { const [c, d] = l[(i + 1) % 4], t = [[0, y, 0], [c, 0, d], [a, 0, b]]; return y > 0 ? t : [t[0], t[2], t[1]]; }));
const SIDE = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], SIX = [0, 1, 2, 0, 2, 3];
const ICO = (() => { const p = new THREE.IcosahedronGeometry(1, 0).attributes.position, t = []; for (let i = 0; i < p.count; i += 3) t.push([0, 1, 2].map(j => [p.getX(i + j), p.getY(i + j), p.getZ(i + j)])); return t; })();
const PAINT = toon('#ffffff', { vertexColors: true }), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/** 會自己長大的 Float32Array，比一般陣列快，也不用再轉一次 */
class Buf { constructor(n) { this.a = new Float32Array(n); this.n = 0; } room(k) { if (this.n + k > this.a.length) { const b = new Float32Array(this.a.length * 2 + k); b.set(this.a.subarray(0, this.n)); this.a = b; } } done(size) { return new THREE.BufferAttribute(this.a.slice(0, this.n), size); } }
const bin = n => ({ p: new Buf(n), n: new Buf(n), c: new Buf(n) });
class Heap {
  constructor() { this.solid = bin(3000); this.low = bin(300); this.line = new Buf(3000); this.m = new THREE.Matrix4(); this.bin = this.solid; this.last = null; this.k = [1, 1, 1]; }
  /** 一個頂點：m 是位置矩陣；法線會除掉縮放再正規化 */
  put(m, x, y, z, nx, ny, nz, c) {
    const e = m.elements, { p, n, c: q } = this.bin, k = this.k; if (m !== this.last) { this.last = m; for (let i = 0; i < 3; i++) k[i] = 1 / (e[i * 4] * e[i * 4] + e[i * 4 + 1] * e[i * 4 + 1] + e[i * 4 + 2] * e[i * 4 + 2] || 1); }
    p.room(3); n.room(3); q.room(3); const i = p.n; p.n = n.n = q.n = i + 3; const P = p.a, N = n.a, D = q.a;
    P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    nx *= k[0]; ny *= k[1]; nz *= k[2]; const a = e[0] * nx + e[4] * ny + e[8] * nz, d = e[1] * nx + e[5] * ny + e[9] * nz, f = e[2] * nx + e[6] * ny + e[10] * nz, l = 1 / (Math.sqrt(a * a + d * d + f * f) || 1); N[i] = a * l; N[i + 1] = d * l; N[i + 2] = f * l; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2];
  }
  edge(m, x, y, z) { const e = m.elements, b = this.line; b.room(3); const i = b.n, a = b.a; b.n = i + 3; a[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; a[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; a[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
  mat(x, y, z, ry = 0, rz = 0, rx = 0, sx = 1, sy = 1, sz = 1) { return new THREE.Matrix4().compose(P3.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S3.set(sx, sy, sz)).premultiply(this.m); }
  at(x, y, z, turn, fn) { const was = this.m; this.m = this.mat(x, y, z, turn); fn(this); this.m = was; return this; }
  box(x, y, z, w, h, d, col, out = 0.03, ry = 0, rz = 0, rx = 0) {
    const m = this.mat(x, y, z, ry, rz, rx), c = rgb(col);
    for (let u = 0; u < 6; u++) { const f = FACES[u], [nx, ny, nz] = SIDE[u];
      for (const i of SIX) this.put(m, f[i][0] * w / 2, f[i][1] * h / 2, f[i][2] * d / 2, nx, ny, nz, c);
      if (out) for (const i of SIX) this.edge(m, f[i][0] * (w / 2 + out), f[i][1] * (h / 2 + out), f[i][2] * (d / 2 + out)); }
    return this;
  }
  lathe(x, y, z, line, col, out = 0.02, seg = 12, soft = false, ry = 0, rz = 0, rx = 0, sx = 1, sy = 1, sz = 1) { return this.spin(this.mat(x, y, z, ry, rz, rx, sx, sy, sz), line, col, out, seg, soft); }
  spin(m, line, col, out, seg, soft, ex = 1, ey = 1, ez = 1) {
    const k = circle(seg), c = rgb(col), n = line.length, N = []; let y0 = 1e9, y1 = -1e9; for (const [, h] of line) { y0 = Math.min(y0, h); y1 = Math.max(y1, h); }
    for (let i = 0; i < n - 1; i++) { const a = line[i], b = line[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]); }
    const at = i => { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)], l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return i === 0 && line[0][0] < 1e-6 ? [0, Math.sign(b[1]) || -1] : i === n - 1 && line[n - 1][0] < 1e-6 ? [0, Math.sign(a[1]) || 1] : [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    const mid = (y0 + y1) / 2, grow = 1 + 2 * out / Math.max(0.01, y1 - y0), O = line.map(([r, h]) => [r > 1e-6 ? r + out / ((ex + ez) / 2) : 0, mid + (h - mid) * (1 + (grow - 1) / ey)]);
    for (let i = 0; i < n - 1; i++) {
      const a = line[i], b = line[i + 1], na = soft ? at(i) : N[i], nb = soft ? at(i + 1) : N[i], oa = O[i], ob = O[i + 1];
      for (let j = 0; j < seg; j++) {
        const [s0, c0] = k[j], [s1, c1] = k[j + 1];
        const v = [[a, na, s0, c0, oa], [a, na, s1, c1, oa], [b, nb, s1, c1, ob], [b, nb, s0, c0, ob]];
        for (const t of [[0, 1, 2], [0, 2, 3]]) { if (a[0] < 1e-6 && t[1] === 1 || b[0] < 1e-6 && t[1] === 2) continue;
          for (const q of t) { const [p, u, s, w] = v[q]; this.put(m, p[0] * s, p[1], p[0] * w, u[0] * s, u[1], u[0] * w, c); }
          if (out) for (const q of t) { const [, , s, w, o] = v[q]; this.edge(m, o[0] * s, o[1], o[0] * w); } }
      }
    }
    return this;
  }
  cyl(x, y, z, r0, r1, h, col, out = 0.02, seg = 10, ry = 0, rz = 0, rx = 0) { return this.lathe(x, y, z, [[0, -h / 2], [r0, -h / 2], [r1, h / 2], [0, h / 2]], col, out, seg, false, ry, rz, rx); }
  ball(x, y, z, r, col, out = 0.03, seg = 10, ry = 0, rz = 0, rx = 0) { const s = Array.isArray(r) ? r : [r, r, r]; return this.spin(this.mat(x, y, z, ry, rz, rx, ...s), ballLine(seg), col, out, seg, true, ...s); }
  rod(a, b, r, col, out = 0.012, seg = 6, r1 = r) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 0.001, m = new THREE.Matrix4().compose(P3.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q.setFromUnitVectors(UP, d.divideScalar(l)), ONE).premultiply(this.m);
    return this.spin(m, out ? [[0, -l / 2], [r, -l / 2], [r1, l / 2], [0, l / 2]] : [[r, -l / 2], [r1, l / 2]], col, out, seg, false);
  }
  /** 膠囊：兩頭是圓的，手指、手臂、香腸 */
  limb(a, b, r0, r1, col, out = 0.02, seg = 10) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length() || 0.001, m = new THREE.Matrix4().compose(P3.set(...a), Q.setFromUnitVectors(UP, d.divideScalar(l)), ONE).premultiply(this.m), n = Math.max(2, Math.round(seg / 4)), line = [];
    for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 + i / n * Math.PI / 2; line.push([Math.cos(t) * r0 * (i ? 1 : 0), Math.sin(t) * r0]); } for (let i = 0; i <= n; i++) { const t = i / n * Math.PI / 2; line.push([i === n ? 0 : Math.cos(t) * r1, l + Math.sin(t) * r1]); }
    return this.spin(m, line, col, out, seg, true);
  }
  tri(a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], k = rgb(col); for (const p of [a, b, c]) this.put(this.m, ...p, ...n, k); return this; }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); return this.tri(a, c, d, col); }
  /** 朝 +z 的一片（門窗、標線），比方塊省六倍 */
  face(x, y, z, w, t, col, ry = 0) { const m = this.mat(x, y, z, ry), c = rgb(col); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) this.put(m, a * w / 2, b * t / 2, 0, 0, 0, 1, c); return this; }
  /** 一團樹冠：二十面體，稜角分明，跟遠山上的樹一樣 */
  lump(x, y, z, r, col, ry = 0) { const s = Array.isArray(r) ? r : [r, r, r], m = this.mat(x, y, z, ry, 0, 0, ...s), c = rgb(col); for (const [a, b, d] of ICO) { const n = [a[0] + b[0] + d[0], a[1] + b[1] + d[1], a[2] + b[2] + d[2]]; for (const p of [a, b, d]) this.put(m, ...p, ...n, c); } return this; }
  /** 一朵小花、一顆果子：八面體，最省 */
  bud(x, y, z, r, col) { const c = rgb(col), m = this.m; for (const [a, b, d] of OCT) for (const p of [a, b, d]) this.put(m, x + p[0] * r, y + p[1] * r * 0.85, z + p[2] * r, p[0], p[1] + 0.4, p[2], c); return this; }
  /** 兩斜屋頂，脊沿 x；y 是屋簷 */
  gable(x, y, z, l, w, h, col, out = 0.04, ry = 0) {
    const was = this.m, side = (L, W, H, y0, fn) => { const a = [-L / 2, y0, W / 2], b = [L / 2, y0, W / 2], c = [L / 2, y0 + H, 0], d = [-L / 2, y0 + H, 0], e = [L / 2, y0, -W / 2], f = [-L / 2, y0, -W / 2]; for (const t of [[a, b, c], [a, c, d], [e, f, d], [e, d, c], [b, e, c], [f, a, d], [f, e, b], [f, b, a]]) fn(t); };
    this.m = this.mat(x, y, z, ry); side(l, w, h, 0, t => this.tri(...t, col)); if (out) side(l + 2 * out, w + 5 * out, h + 2.4 * out, -out, ([a, b, c]) => { this.edge(this.m, ...a); this.edge(this.m, ...b); this.edge(this.m, ...c); }); this.m = was; return this;
  }
  flat(x, y, z, w, d, col, ry = 0) { const was = this.bin, m = this.mat(x, y, z, ry), c = rgb(col); this.bin = this.low; for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) this.put(m, a * w / 2, 0, b * d / 2, 0, 1, 0, c); this.bin = was; return this; }
  /** 裡面的東西只收影子、不投影（地面、遠景） */
  ground(fn) { const was = this.bin; this.bin = this.low; fn(this); this.bin = was; return this; }
  into(g) {
    const add = ({ p, n, c }, cast) => { if (!p.n) return; const e = new THREE.BufferGeometry(); e.setAttribute('position', p.done(3)); e.setAttribute('normal', n.done(3)); e.setAttribute('color', c.done(3)); const o = new THREE.Mesh(e, PAINT); o.castShadow = cast; o.receiveShadow = true; g.add(o); };
    add(this.solid, true); add(this.low, false); if (this.line.n) { const e = new THREE.BufferGeometry(); e.setAttribute('position', this.line.done(3)); g.add(new THREE.Mesh(e, OUT)); }
    return g;
  }
}
/** 不用 kit 也能做：回傳一個 Object3D，給校園裡的道具（props 的 build）用。只有兩三次繪製 */
export function mold(fn) { const h = new Heap(); fn(h); return h.into(new THREE.Group()); }
export function piece(k, x, y, z, turn, fn) { const h = new Heap(); fn(h); return h.into(k.group(x, y, z, turn, () => {})); }

/**
 * 之後要藏起來、換樣子的一整組東西：bundle(k, '名字', () => { 蓋… }) 先合併成兩三個網格再取名字，不會多畫很多次。回傳群組，改 visible 就好。
 * 不可以放會動的（交給 troupe）；有貼圖的（木校牌、招牌）會照原樣留著
 */
export function bundle(k, name, fn, { x = 0, y = 0, z = 0, turn = 0, cast = true } = {}) {
  const root = k.group(x, y, z, turn, fn), bins = new Map(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), gone = []; root.updateMatrixWorld(true); const back = new THREE.Matrix4().copy(root.matrixWorld).invert();
  root.traverse(o => { const m = o.material; if (!o.isMesh || m.map || m.transparent || !(m === OUT || m.isMeshToonMaterial) || o.name) return; const key = m === OUT ? 'line' : cast && o.castShadow ? 'solid' : 'low'; if (!bins.has(key)) bins.set(key, []); bins.get(key).push(o); gone.push(o); });
  for (const [key, list] of bins) { const P = new Buf(6000), R = new Buf(6000), D = new Buf(6000);
    for (const o of list) { const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, c = o.material.vertexColors && g.attributes.color, t = o.material.color, id = g.index, e = id ? id.count : p.count; M.multiplyMatrices(back, o.matrixWorld); N.getNormalMatrix(M); P.room(e * 3); R.room(e * 3); D.room(e * 3);
      for (let i = 0; i < e; i++) { const q = id ? id.getX(i) : i; v.fromBufferAttribute(p, q).applyMatrix4(M).toArray(P.a, P.n); P.n += 3; if (key === 'line') continue; v.fromBufferAttribute(n, q).applyMatrix3(N).normalize().toArray(R.a, R.n); R.n += 3; D.a[D.n] = t.r * (c ? c.getX(q) : 1); D.a[D.n + 1] = t.g * (c ? c.getY(q) : 1); D.a[D.n + 2] = t.b * (c ? c.getZ(q) : 1); D.n += 3; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', P.done(3)); g.userData.own = true; if (key !== 'line') { g.setAttribute('normal', R.done(3)); g.setAttribute('color', D.done(3)); } const m = new THREE.Mesh(g, key === 'line' ? OUT : PAINT); m.name = name; m.castShadow = cast && key === 'solid'; m.receiveShadow = key !== 'line'; root.add(m); }
  for (const o of gone) { if (o.children.some(c => !gone.includes(c))) o.layers.disableAll(); else o.removeFromParent(); } root.name = name; return root;
}

/* ---------- 遠景與地面 ---------- */
/** 校園的遠山，減到十分之一的面數（形狀、位置、顏色跟校園同一份，今昔才接得起來）。y 往下移多少 */
let ridge = null;
export function hills(k, y = 0) {
  if (!ridge) {
    const p = land.geometry.attributes.position, c = land.geometry.attributes.color, n = land.geometry.attributes.normal, R = 46, A = p.count / R, I = [], J = []; for (let i = 0; i < A; i += 2) I.push(i); if (I.at(-1) !== A - 1) I.push(A - 1); for (let j = 0; j < R; j += 4) J.push(j); if (J.at(-1) !== R - 1) J.push(R - 1);
    const P = [], N = [], D = [], id = []; I.forEach(i => J.forEach(j => { const q = i * R + j; P.push(p.getX(q), p.getY(q), p.getZ(q)); N.push(n.getX(q), n.getY(q), n.getZ(q)); D.push(c.getX(q), c.getY(q), c.getZ(q)); }));
    /* 稜線後面、背向校園的面，站在裡面怎麼看都看不到，不留：EYES 是鏡頭會去的範圍的八個角，八個角都在這一面的背後，裡面任何一點也在背後 */
    const EYES = [-150, 260].flatMap(x => [-15, 80].flatMap(y => [-290, 100].map(z => [x, y, z]))), at = q => [P[q * 3], P[q * 3 + 1], P[q * 3 + 2]];
    const seen = (...t) => { const [a, b, c] = t.map(at), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], up = Math.sign(n[1]) || 1; return EYES.some(e => up * (n[0] * (e[0] - a[0]) + n[1] * (e[1] - a[1]) + n[2] * (e[2] - a[2])) > 0); };
    const m = J.length; for (let i = 0; i < I.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; for (const t of [[a, b, a + 1], [b, b + 1, a + 1]]) if (seen(...t)) id.push(...t); }
    ridge = new THREE.BufferGeometry(); ridge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ridge.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); ridge.setAttribute('color', new THREE.Float32BufferAttribute(D, 3)); ridge.setIndex(id);
  }
  const m = new THREE.Mesh(ridge, land.material); m.name = '遠山'; m.position.y = y; m.frustumCulled = false; k.root.add(m); return m;
}
/** 一大片地，可以挖洞（河、池塘）：hole 是 [[x, z], …] 或好幾圈 */
export function field(k, { x = 0, z = 0, w = 900, d = 900, y = -0.02, col = C.grass, holes = [] } = {}) {
  const s = new THREE.Shape([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([a, b]) => new THREE.Vector2(x + a, -z + b))); for (const o of holes) s.holes.push(new THREE.Path(o.map(([a, b]) => new THREE.Vector2(a, -b))));
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, k.toon(col)); m.position.y = y; m.receiveShadow = true; k.root.add(m); return m;
}
/** 遠山加一片草地 */
export function backdrop(k, o = {}) { hills(k, o.hills || 0); return field(k, o); }
/** 草叢：where(亂數) 回傳 [x, z] 或 null */
export function tufts(k, n, where, { seed = 5, h = 0.4, cols = [C.grass2, C.grass3, '#98a945', '#5a7a44'], y = 0 } = {}) {
  const R = dice(seed); return piece(k, 0, 0, 0, 0, e => e.ground(() => { for (let i = 0; i < n; i++) { const p = where(R); if (!p) continue; const c = cols[Math.floor(R() * cols.length)], a = R() * 3.14; for (let j = 0; j < 2; j++) { const b = a + j * 1.4, s = h * (0.6 + R() * 0.7), w = 0.05 + h * 0.07, dx = Math.cos(b) * w, dz = Math.sin(b) * w, ox = p[0] + (R() - 0.5) * h * 0.5, oz = p[1] + (R() - 0.5) * h * 0.5, tip = [ox + (R() - 0.5) * h * 0.5, (p[2] || y) + s, oz + (R() - 0.5) * h * 0.5], l = [ox - dx, p[2] || y, oz - dz], r = [ox + dx, p[2] || y, oz + dz]; blade(e, l, r, tip, c); } } }));
}
function blade(e, l, r, t, col) { const c = rgb(col); for (const q of [[l, r, t], [r, l, t]]) for (const p of q) e.put(e.m, ...p, 0, 1, 0, c); }

/* ---------- 水 ---------- */
/** 跟校園的溪同一種水（terrain/river.js 的著色器），時間由場景自己推。true 比較平靜，'wide' 是景美溪那種寬的河面 */
export function waterMat(calm = false) {
  if (calm === 'wide') { const u = { t: { value: 0 } }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: WV, side: THREE.DoubleSide, fragmentShader: 'uniform float t;varying vec3 vW;void main(){float f=sin(vW.x*0.9+sin(vW.z*0.16+t*0.5)*2.4)*sin(vW.z*0.42+t*0.9+sin(vW.x*0.5)*1.4);float g=sin(vW.z*0.11-t*0.5+vW.x*0.16);vec3 c=mix(vec3(0.19,0.50,0.60),vec3(0.36,0.69,0.74),0.5+0.32*g);c=mix(c,vec3(0.86,0.95,0.97),smoothstep(0.90,0.98,f)*0.6);gl_FragColor=vec4(c,1.0);}' }); m.tick = t => { u.t.value = t; }; return m; }
  const u = { t: { value: 0 } }, a = calm ? '0.36,0.62,0.66' : '0.20,0.56,0.70', b = calm ? '0.52,0.78,0.78' : '0.46,0.81,0.86', w = calm ? '0.35' : '0.85';
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: WV, side: THREE.DoubleSide, fragmentShader: `uniform float t;varying vec3 vW;void main(){float f=sin((vW.x*0.6+vW.z*0.8)*0.9+t*2.2+sin(vW.x*1.3+t)*1.2);float g=sin(vW.z*0.35-t*1.3+vW.x*0.5);vec3 c=mix(vec3(${a}),vec3(${b}),0.5+0.25*g);c=mix(c,vec3(0.96,0.99,1.0),smoothstep(0.88,0.97,f)*${w});gl_FragColor=vec4(c,1.0);}` });
  m.tick = t => { u.t.value = t; }; return m;
}
/** 折線順成平滑曲線。回傳 [[x, z], …]，每 step 公尺一點 */
export function smooth(pts, step = 1.5) { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = pts.length * 40; const n = Math.max(2, Math.round(c.getLength() / step)); return c.getSpacedPoints(n).map(p => [p.x, p.z]); }
/** 線的左右兩邊各推 d 公尺 */
export function sideOf(line, d) { return line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = typeof d === 'function' ? d(i / (line.length - 1), i) : d; return [p[0] - (b[1] - a[1]) / l * w, p[1] + (b[0] - a[0]) / l * w]; }); }
/** 沿線一條帶子：兩邊各是 [離中線多遠, 高度]。給 h（piece 的）用 */
export function ribbon(h, line, [d0, y0], [d1, y1], col) { const a = sideOf(line, d0), b = sideOf(line, d1), f = (y, i) => (typeof y === 'function' ? y(i) : y); for (let i = 0; i + 1 < line.length; i++) { const v = [[a[i][0], f(y0, i), a[i][1]], [b[i][0], f(y1, i), b[i][1]], [b[i + 1][0], f(y1, i + 1), b[i + 1][1]], [a[i + 1][0], f(y0, i + 1), a[i + 1][1]]], up = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) < 0; h.quad(...(up ? v : v.reverse()), typeof col === 'function' ? col(i) : col); } }
/**
 * 一條河：地面要先挖洞（河的外緣用 hole 拿）。回傳 { path, y, hole, mesh, setWater(0～1), tick(t) }。水從第一點往最後一點流
 */
export function river(k, line, { half = 3, bank = 1.6, y = -0.5, bed = C.dirt, shore = C.sand, mat = waterMat(), bare = false } = {}) {
  if (!bare) piece(k, 0, 0, 0, 0, h => h.ground(() => { for (const s of [-1, 1]) { ribbon(h, line, [s * (half + bank), -0.02], [s * (half + bank * 0.35), y * 0.55], i => (i % 5 ? shore : C.dirt)); ribbon(h, line, [s * (half + bank * 0.35), y * 0.55], [s * (half - 0.7), y - 0.24], bed); } ribbon(h, line, [half - 0.6, y - 0.24], [-half + 0.6, y - 0.24], C.dirt2); }));
  const a = sideOf(line, half + 0.25), b = sideOf(line, -half - 0.25), v = []; for (let i = 0; i + 1 < line.length; i++) for (const p of [a[i], b[i], b[i + 1], a[i], b[i + 1], a[i + 1]]) v.push(p[0], 0, p[1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.userData.own = true; const mesh = new THREE.Mesh(g, mat); mesh.position.y = y; mesh.name = '河水'; mesh.frustumCulled = false; k.root.add(mesh);
  const hole = [...sideOf(line, half + bank), ...sideOf(line, -half - bank).reverse()];
  return { path: line, y, hole, mesh, setWater(t) { mesh.visible = t > 0.001; g.setDrawRange(0, Math.max(0, Math.min(line.length - 1, Math.round(t * (line.length - 1)))) * 6); }, tick: t => mat.tick(t) };
}

/* ---------- 植物 ---------- */
/** 一片樹（校園同一種）：list 是 [[x, z, 大小], …]。遠的不投影，省一半 */
export function grove(k, list, { cast = false, y = 0 } = {}) { for (const [x, z, s = 1, h = y] of list) { const g = k.tree(x, z, s, h); if (!cast) g.traverse(o => { o.castShadow = false; }); } }
/** 遠處的樹林：一團團樹冠，跟遠山上的一樣。list 是 [[x, z, 半徑], …] */
export function woods(k, list, { y = 0, cols = ['#46795a', '#569a48', '#5f9447', '#418550', '#6d9d4c'] } = {}) { const R = dice(77); return piece(k, 0, y, 0, 0, h => h.ground(() => { for (const [x, z, r = 3] of list) h.lump(x, r * 0.55, z, [r * 1.15, r * (0.85 + R() * 0.3), r * 1.1], cols[Math.floor(R() * cols.length)], R() * 6); })); }
/** 草地上深淺不同的色塊。list 是 [[x, z, 半徑], …] */
export function patches(k, list, { y = 0.004, cols = ['#7a9148', '#6b8241', '#7f954b'] } = {}) { const R = dice(31); return piece(k, 0, y, 0, 0, h => h.ground(() => list.forEach(([x, z, r], i) => { const n = 9, a0 = R() * 6, p = Array.from({ length: n }, (_, j) => { const a = a0 - j / n * 6.283, q = r * (0.7 + R() * 0.45); return [x + Math.cos(a) * q * 1.3, i * 0.0006, z + Math.sin(a) * q]; }); for (let j = 0; j < n; j++) h.tri([x, i * 0.0006, z], p[j], p[(j + 1) % n], cols[i % cols.length]); }))); }
/** 一叢竹子；遠的寫 far，省六成 */
export function bamboo(k, x, z, s = 1, y = 0, far = false) { const N = far ? 4 : 7, R = dice(Math.round(x * 31 + z * 17)); return piece(k, x, y, z, R() * 6, h => { for (let i = 0; i < N; i++) { const a = i / N * 6.28, r = (0.25 + R() * 0.5) * s, l = (4.6 + R() * 2) * s, b = [Math.sin(a) * r, 0, Math.cos(a) * r], m = [b[0] * 1.5, l * 0.6, b[2] * 1.5], t = [b[0] * 3.6 + R() * 0.4, l, b[2] * 3.6]; h.rod(b, m, 0.055 * s, i % 2 ? C.bamboo : '#8fae52', 0, far ? 3 : 4); if (!far) h.rod(m, t, 0.045 * s, C.bamboo, 0, 3, 0.02); for (let j = 0; j < (far ? 2 : 3); j++) { const u = (far ? 0.3 : 0.45) + j * (far ? 0.42 : 0.27); h.lump(m[0] + (t[0] - m[0]) * u, m[1] + (t[1] - m[1]) * u, m[2] + (t[2] - m[2]) * u, [(0.75 - j * 0.14) * s, 0.42 * s, (0.75 - j * 0.14) * s], [C.leaf2, C.leaf3, '#7a9c4c'][(i + j) % 3], R() * 3); } } }); }
/** 香蕉樹 */
export function banana(k, x, z, s = 1, y = 0) { const R = dice(Math.round(x * 13 + z * 29)); return piece(k, x, y, z, R() * 6, h => { h.cyl(0, 0.9 * s, 0, 0.17 * s, 0.11 * s, 1.8 * s, '#8a9a56', 0.02, 7); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + R() * 0.3, l = (1.5 + R() * 0.5) * s, rise = (0.55 + R() * 0.5) * s, c = i % 2 ? '#7fa84c' : '#6b9a48', y0 = 1.75 * s, P = u => [Math.sin(a) * l * u, y0 + rise * 2.4 * u * (1 - u * 0.95) , Math.cos(a) * l * u], w = [0.05, 0.26, 0.3, 0.05]; for (let j = 0; j < 3; j++) { const p = P(j / 3), q = P((j + 1) / 3), n = [Math.cos(a), 0, -Math.sin(a)], v = (o, d, f) => [o[0] + n[0] * d * s, o[1] - f, o[2] + n[2] * d * s]; for (const e of [-1, 1]) for (const t of [[p, v(p, e * w[j], 0.05), v(q, e * w[j + 1], 0.08)], [p, v(q, e * w[j + 1], 0.08), q]]) { h.tri(t[0], t[1], t[2], c); h.tri(t[0], t[2], t[1], c); } } } }); }
/** 大王椰子：灰白的樹幹、綠色的樹頸 */
export function palm(k, x, z, s = 1, { y = 0, far = false } = {}) { const R = dice(Math.round(x * 19 + z * 37)); return piece(k, x, y, z, R() * 6, h => { const H = 6.6 * s; h.lathe(0, 0, 0, [[0, 0], [0.3 * s, 0], [0.22 * s, 0.6 * s], [0.25 * s, H * 0.45], [0.16 * s, H], [0, H]], '#a9a08c', 0.03, far ? 6 : 9, true); h.lathe(0, H, 0, [[0, -0.05], [0.17 * s, -0.05], [0.15 * s, 1.1 * s], [0.05 * s, 1.35 * s], [0, 1.35 * s]], '#7ea84c', 0.02, far ? 6 : 9, true); const n = far ? 7 : 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * 0.3, l = (2.6 + R() * 0.5) * s, up = (0.75 + R() * 0.75) * s, c = ['#5f8f4a', '#6f9c4c', '#4f7f45'][i % 3], P = u => [Math.sin(a) * l * u, H + 1.15 * s + up * 3.2 * u * (1 - u * 1.12), Math.cos(a) * l * u], w = [0.06, 0.34, 0.4, 0.3, 0.02]; for (let j = 0; j < 4; j++) { const p = P(j / 4), q = P((j + 1) / 4), v = (o, d, f) => [o[0] + Math.cos(a) * d * s, o[1] - f * s, o[2] - Math.sin(a) * d * s]; for (const e of [-1, 1]) { const t = [p, v(p, e * w[j], w[j] * 0.7), v(q, e * w[j + 1], w[j + 1] * 0.7), q]; h.quad(...t, c); h.quad(...t.reverse(), c); } } } }); }
/** 矮樹叢、花叢。cols 給花的顏色就會開花，bloom 是花的大小；離鏡頭十幾公尺以上的寫 far，省一半 */
export function shrub(k, x, z, s = 1, { col = C.leaf2, col2 = C.leaf, cols = null, y = 0, n = 3, far = false, bloom = 1 } = {}) { const R = dice(Math.round(x * 41 + z * 23)); return piece(k, x, y, z, 0, h => { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(), r = n > 1 ? 0.34 * s : 0; h.ball(Math.sin(a) * r, s * (0.3 + R() * 0.08), Math.cos(a) * r, [s * 0.46, s * 0.38, s * 0.42], i % 2 ? col : col2, 0.03, far ? 6 : s > 1.15 ? 9 : 7); } if (cols) h.ground(() => { for (let i = 0; i < (far ? 9 : 16) * s; i++) { const a = R() * 6.28, e = 0.15 + R() * 1.1, r = Math.cos(e) * 0.72 * s; h.bud(Math.sin(a) * r, s * (0.32 + Math.sin(e) * 0.4), Math.cos(a) * r, (far ? 0.11 : 0.085) * bloom * Math.sqrt(s), cols[i % cols.length]); } }); }); }
/** 一畦花：沿著矩形排成一排排小花 */
export function flowers(k, x, z, w, d, cols, { turn = 0, gap = 0.34, y = 0, edge = true, seed = 3, round = false } = {}) { const R = dice(seed); return piece(k, x, y, z, turn, h => { if (edge) (round ? h.lathe(0, 0.06, 0, [[0, -0.06], [w / 2, -0.06], [w / 2, 0.06], [0, 0.06]], C.soil, 0.02, 18, false, 0, 0, 0, 1, 1, d / w) : h.box(0, 0.05, 0, w, 0.1, d, C.soil, 0.02)); for (let i = -w / 2 + gap / 2; i < w / 2; i += gap) for (let j = -d / 2 + gap / 2; j < d / 2; j += gap) { if (round && (i * i) / (w * w / 4) + (j * j) / (d * d / 4) > 0.86) continue; const a = i + (R() - 0.5) * gap * 0.5, b = j + (R() - 0.5) * gap * 0.5, t = 0.22 + R() * 0.12; h.ground(() => { blade(h, [a - 0.12, 0.08, b], [a + 0.12, 0.08, b], [a, t + 0.05, b], C.leaf2); h.bud(a, t + 0.07, b, 0.1, cols[Math.floor(R() * cols.length)]); }); } }); }
/** 菜園：幾條土畦加一排排的菜 */
export function garden(k, x, z, w, d, { turn = 0, rows = 4, y = 0 } = {}) { const R = dice(Math.round(x + z * 7)); return piece(k, x, y, z, turn, h => { for (let i = 0; i < rows; i++) { const q = -d / 2 + (i + 0.5) * d / rows; h.box(0, 0.08, q, w, 0.2, d / rows * 0.62, C.soil, 0); for (let u = -w / 2 + 0.3; u < w / 2 - 0.1; u += 0.5) h.bud(u, 0.27, q + (R() - 0.5) * 0.1, 0.21, ['#7fa84c', '#93b85a', '#5f8f4a'][i % 3]); } }); }
/** 稻田：田埂圍一塊水田，一排排秧苗 */
export function paddy(k, x, z, w, d, { turn = 0, y = 0, tall = 0.34, col = C.paddy } = {}) { const R = dice(Math.round(x * 3 + z)); return piece(k, x, y, z, turn, h => { h.flat(0, 0.02, 0, w, d, C.paddyWater); for (const s of [-1, 1]) { h.box(0, 0.06, s * d / 2, w + 0.5, 0.2, 0.45, C.grass2, 0); h.box(s * w / 2, 0.06, 0, 0.45, 0.2, d, C.grass2, 0); } h.ground(() => { for (let i = -w / 2 + 0.5; i < w / 2 - 0.3; i += 0.7) for (let j = -d / 2 + 0.5; j < d / 2 - 0.3; j += 0.62) { const s = tall * (0.8 + R() * 0.5); blade(h, [i - 0.14, 0.02, j], [i + 0.14, 0.02, j], [i + (R() - 0.5) * 0.24, s, j + (R() - 0.5) * 0.2], R() < 0.5 ? col : '#a3bb55'); } }); }); }

/**
 * 一個場景分好幾個角落時，影子只夠蓋一個：在 look 裡面呼叫 sunTo(this, x, z)，太陽就移過去。look 要寫成 function，this 是場景
 */
export function sunTo(stage, x, z) { const s = stage?.sun; if (!s) return; const d = s.position.clone().sub(s.target.position); s.target.position.set(x, s.target.position.y, z); s.position.copy(s.target.position).add(d); s.target.updateMatrixWorld(); s.shadow.needsUpdate = true; }

/* ---------- 房子與路邊的東西 ---------- */
/** 1970 年代的矮房子：磚牆腳、灰泥牆、兩斜瓦頂、木門窗。正面朝 +z */
export function house(k, x, z, turn = 0, { w = 7, d = 5, h: H = 2.7, y = 0, wall = C.cream, roof = C.tile, low = true, out = 0.04 } = {}) {
  return piece(k, x, y, z, turn, h => {
    h.box(0, H / 2, 0, w, H, d, wall, out); if (low) h.box(0, 0.42, 0, w + 0.08, 0.84, d + 0.08, C.brick, 0);
    const e = d + 1.1, r = d * 0.3; h.gable(0, H, 0, w + 0.9, e, r, roof, out); h.box(0, H + r, 0, w + 1, 0.16, 0.3, C.tile2, 0.02);
    const dark = roof === C.tile ? C.tile2 : C.slate2; for (let i = -w / 2; i <= w / 2 + 0.01; i += w / 9) { h.quad([i - 0.06, H + 0.02, e / 2], [i + 0.06, H + 0.02, e / 2], [i + 0.06, H + r + 0.02, 0], [i - 0.06, H + r + 0.02, 0], dark); h.quad([i + 0.06, H + 0.02, -e / 2], [i - 0.06, H + 0.02, -e / 2], [i - 0.06, H + r + 0.02, 0], [i + 0.06, H + r + 0.02, 0], dark); }
    const f = d / 2 + 0.02; h.box(-w * 0.05, 1.02, f, 1.15, 2.04, 0.12, C.wood, 0.02); h.face(-w * 0.05, 1.02, f + 0.065, 0.05, 1.9, '#5b4334');
    for (const u of [-w * 0.32, w * 0.26]) win(h, u, 1.6, f, 1.3, 1); if (d > 3.6) for (const s of [-1, 1]) h.at(s * (w / 2), 0, 0, s * Math.PI / 2, () => win(h, 0, 1.6, 0.02, 1.2, 0.95));
  });
}
/** 木框窗 */
export function win(h, x, y, z, w, t, { frame = C.wood2, glass = C.glass, bars = 2 } = {}) { h.box(x, y, z, w + 0.18, t + 0.18, 0.1, frame, 0.015); h.face(x, y, z + 0.055, w, t, glass); h.face(x - w * 0.22, y + t * 0.1, z + 0.058, w * 0.2, t * 0.7, '#7d9aa6'); for (let i = 1; i < bars; i++) h.face(x - w / 2 + w * i / bars, y, z + 0.062, 0.07, t, frame); h.face(x, y, z + 0.062, w, 0.06, frame); }
/**
 * 1970 年代的兩三層校舍：每層一條外走廊，柱子、女兒牆、一間間門窗。正面朝 +z，(x, z) 是正中央
 */
export function school(k, x, z, turn = 0, { w = 26, d = 8, floors = 2, bay = 3.6, y = 0, wall = C.cream, trim = C.white, base = C.brick, roof = null } = {}) {
  return piece(k, x, y, z, turn, h => {
    const F = 3.1, n = Math.max(2, Math.round(w / bay)), b = w / n, H = floors * F; h.box(0, H / 2, -0.8, w, H, d - 1.6, wall, 0.05); h.box(0, 0.2, 0, w + 0.3, 0.4, d + 0.3, C.conc, 0.03);
    for (let f = 0; f < floors; f++) { const v = f * F, q = d / 2 - 1.56;
      h.box(0, v + F - 0.12, d / 2 - 0.75, w + 0.3, 0.26, 1.7, trim, 0.03); if (f) h.box(0, v + 0.52, d / 2 - 0.08, w, 0.85, 0.14, f % 2 ? wall : trim, 0.02);
      for (let i = 0; i < n; i++) { const u = -w / 2 + (i + 0.5) * b; if (i % 3 === 1) { h.face(u, v + 1.35, q, 1.15, 2.2, '#5b4334'); h.face(u, v + 1.33, q + 0.01, 1.0, 2.1, C.wood2); h.face(u, v + 1.95, q + 0.02, 0.7, 0.5, C.glass2); } else { h.face(u, v + 1.65, q, b * 0.72, 1.32, C.white); h.face(u, v + 1.65, q + 0.01, b * 0.66, 1.16, C.glass); h.face(u - b * 0.1, v + 1.75, q + 0.015, b * 0.1, 0.8, '#7d9aa6'); for (const e of [-1, 0, 1]) h.face(u + e * b * 0.165, v + 1.65, q + 0.02, 0.07, 1.16, C.white); } } }
    for (let i = 0; i <= n; i++) h.box(-w / 2 + i * b, H / 2, d / 2 - 0.1, 0.3, H, 0.32, trim, 0.025);
    h.box(0, 0.62, d / 2 - 0.3, w + 0.02, 0.36, 0.12, base, 0); if (roof) { h.gable(0, H, 0, w + 1.2, d + 1.4, 1.7, roof, 0.05); } else { h.box(0, H + 0.12, 0, w + 0.7, 0.26, d + 0.7, trim, 0.05); h.box(0, H + 0.5, 0, w - 0.3, 0.6, d - 0.3, C.plaster, 0.03); }
    for (const s of [-1, 1]) for (let f = 0; f < floors; f++) h.at(s * w / 2, f * F, -0.8, s * Math.PI / 2, () => win(h, 0, 1.7, 0.02, 1.5, 1.2, { frame: C.white }));
  });
}
/** 紅磚圍牆，從 [x0, z0] 到 [x1, z1]：水泥壓頂、磚縫、磚柱。遠的牆 bricks 寫 0.2，少畫一點深淺的磚 */
export function wall(k, a, b, { h: H = 1.5, y = 0, gap = 3.2, col = C.brick, cap = C.stone2, bricks = 1 } = {}) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / gap));
  return piece(k, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, -Math.atan2(b[1] - a[1], b[0] - a[0]), h => { h.box(0, H / 2, 0, l, H, 0.26, col, 0.03); h.box(0, H + 0.05, 0, l + 0.1, 0.12, 0.4, cap, 0.025); const R = dice(Math.round(l * 9)); for (const s of [-1, 1]) for (let v = 0.22; v < H - 0.1; v += 0.24) h.box(0, v, s * 0.13, l, 0.025, 0.02, C.brickLine, 0); for (let i = 0; i < l * 2.4 * bricks; i++) h.box(-l / 2 + 0.3 + R() * (l - 0.6), 0.1 + 0.24 * Math.floor(R() * (H / 0.24 - 0.6)), 0, 0.42, 0.2, 0.275, R() < 0.5 ? '#b87964' : C.brick2, 0); for (let i = 0; i <= n; i++) h.box(-l / 2 + l * i / n, H / 2 + 0.06, 0, 0.42, H + 0.12, 0.42, col, 0.03); for (let i = 0; i <= n; i++) h.box(-l / 2 + l * i / n, H + 0.17, 0, 0.54, 0.14, 0.54, cap, 0.025); });
}
/** 木電線桿，一次給一串位置，中間會自動牽線 */
export function poles(k, list, { h: H = 6.4, y = 0 } = {}) {
  return piece(k, 0, y, 0, 0, h => { const top = []; list.forEach(([x, z], i) => { const [a, b] = [list[Math.max(0, i - 1)], list[Math.min(list.length - 1, i + 1)]], t = Math.atan2(b[0] - a[0], b[1] - a[1]), n = [Math.cos(t), -Math.sin(t)]; h.rod([x, 0, z], [x, H, z], 0.13, C.wood, 0.025, 7, 0.09); for (const [v, w] of [[0.35, 1.5], [0.95, 1.1]]) { h.box(x, H - v, z, w, 0.11, 0.11, '#5b4334', 0.015, t); for (const s of [-1, 1]) { const a = x + n[0] * s * w * 0.42, b = z + n[1] * s * w * 0.42; h.rod([a, H - v + 0.05, b], [a, H - v + 0.23, b], 0.055, C.white, 0, 3, 0.03); } } top.push([-1, 1].map(s => [x + n[0] * s * 0.63, H - 0.14, z + n[1] * s * 0.63])); });
    for (let i = 0; i + 1 < top.length; i++) for (const s of [0, 1]) { const a = top[i][s], b = top[i + 1][s], sag = Math.hypot(b[0] - a[0], b[2] - a[2]) * 0.035, P = u => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]; for (let j = 0; j < 6; j++) h.rod(P(j / 6), P((j + 1) / 6), 0.018, C.navy, 0, 3); } });
}
/** 竹竿曬衣服；給 act 衣服會飄 */
export function laundry(k, x, z, turn = 0, { w = 4, act = null, y = 0, items = ['#eeece4', '#7fa3c4', '#e2a24a', '#c9665a', '#eeece4'] } = {}) {
  piece(k, x, y, z, turn, h => { for (const s of [-1, 1]) { h.rod([s * w / 2, 0, -0.35], [s * w / 2, 1.9, 0.08], 0.04, C.bamboo, 0.012); h.rod([s * w / 2, 0, 0.35], [s * w / 2, 1.9, -0.08], 0.04, C.bamboo, 0.012); } h.rod([-w / 2 - 0.35, 1.8, 0], [w / 2 + 0.35, 1.8, 0], 0.035, C.woodPale, 0.012); });
  const cloth = (kk, i) => piece(kk, 0, 0, 0, 0, h => { const c = items[i]; if (i % 3 === 1) { h.box(-0.13, -0.42, 0, 0.21, 0.8, 0.05, c, 0.014, 0, 0.04); h.box(0.13, -0.42, 0, 0.21, 0.8, 0.05, c, 0.014, 0, -0.04); h.box(0, -0.1, 0, 0.5, 0.2, 0.06, c, 0.014); } else if (i % 3 === 2) h.box(0, -0.42, 0, 0.72, 0.8, 0.04, c, 0.014); else { h.box(0, -0.34, 0, 0.5, 0.64, 0.05, c, 0.014); for (const s of [-1, 1]) h.box(s * 0.36, -0.16, 0, 0.3, 0.2, 0.05, c, 0.014, 0, s * -0.35); } });
  items.forEach((_, i) => { const u = -w / 2 + (i + 0.7) * w / (items.length + 0.4), px = x + Math.cos(turn) * u, pz = z - Math.sin(turn) * u; if (act) { const g = act.joint(px, y + 1.8, pz, turn, () => cloth(k, i)); act.tick(t => { g.rotation.x = Math.sin(t * 1.7 + i * 0.9) * 0.16 + 0.08; }); } else k.group(px, y + 1.8, pz, turn, () => cloth(k, i)).rotation.x = 0.06 * (i % 3); });
}
/** 老式腳踏車（黑色車架、前籃可選）；停著。二十公尺以外的寫 far，省一半。騎車的人用 people.js 的 rider() */
export function bike(k, x, z, turn = 0, { col = '#3b4a5e', basket = true, lean = 0.14, y = 0, wheels = true, far = false } = {}) {
  const g = piece(k, x, y, z, turn, h => { const R = 0.33, W = '#2f3440'; if (wheels) for (const s of [-1, 1]) wheel(h, 0, R, s * 0.55, far); h.rod([0, 0.78, -0.2], [0, 0.78, 0.38], 0.024, col, far ? 0 : 0.012); h.rod([0, 0.36, 0], [0, 0.78, 0.38], 0.024, col, far ? 0 : 0.012); h.rod([0, 0.36, 0], [0, 0.9, -0.24], 0.024, col, far ? 0 : 0.012); h.rod([0, R, -0.55], [0, 0.36, 0], 0.02, col, far ? 0 : 0.01); h.rod([0, R, -0.55], [0, 0.78, -0.2], 0.018, col, far ? 0 : 0.01); h.rod([0, R, 0.55], [0, 0.98, 0.36], 0.024, col, far ? 0 : 0.012); h.box(0, 0.93, -0.26, 0.17, 0.07, 0.27, '#4a3528', far ? 0 : 0.014); h.rod([-0.27, 1, 0.3], [0.27, 1, 0.3], 0.02, '#a3a8ae', far ? 0 : 0.01); for (const s of [-1, 1]) h.rod([s * 0.27, 1, 0.32], [s * 0.27, 0.99, 0.18], 0.028, W, far ? 0 : 0.01); h.box(0, 0.72, -0.56, 0.16, 0.03, 0.42, '#a3a8ae', far ? 0 : 0.01); if (basket) h.box(0, 0.86, 0.58, 0.34, 0.24, 0.26, C.woodPale, far ? 0 : 0.014); });
  g.rotation.z = lean; return g;
}
export function wheel(h, x, y, z, far = false) { const seg = far ? 8 : 12, R = 0.33; for (let i = 0; i < seg; i++) { const a = i / seg * 6.2832, b = (i + 1) / seg * 6.2832; h.rod([x, y + Math.sin(a) * R, z + Math.cos(a) * R], [x, y + Math.sin(b) * R, z + Math.cos(b) * R], 0.032, '#2f3440', 0, far ? 3 : 4); } if (!far) for (let i = 0; i < 3; i++) { const a = i * 1.05; h.rod([x, y - Math.sin(a) * R, z - Math.cos(a) * R], [x, y + Math.sin(a) * R, z + Math.cos(a) * R], 0.009, '#a3a8ae', 0, 3); } }
/** 竹筏：頭尾微微翹起，朝 +z */
export function raft(k, x, z, turn = 0, { y = 0, l = 4.2, w = 1.5, bench = true } = {}) { return piece(k, x, y, z, turn, h => { const n = 7; for (let i = 0; i < n; i++) { const u = -w / 2 + (i + 0.5) * w / n, c = i % 2 ? C.bamboo : '#a9b45c'; h.rod([u, 0.08, -l * 0.42], [u, 0.08, l * 0.32], w / n * 0.5, c, 0.014, 6); h.rod([u, 0.08, l * 0.32], [u * 0.9, 0.34, l * 0.5], w / n * 0.5, c, 0.014, 6, w / n * 0.4); } for (const v of [-l * 0.34, -l * 0.02, l * 0.28]) h.box(0, 0.22, v, w + 0.1, 0.07, 0.12, C.wood, 0.012); if (bench) { h.box(0, 0.42, -0.5, w * 0.72, 0.07, 0.36, C.woodPale, 0.014); for (const s of [-1, 1]) h.box(s * w * 0.28, 0.3, -0.5, 0.08, 0.22, 0.3, C.wood, 0.01); } }); }
/** 長椅（磨石子） */
export function bench(k, x, z, turn = 0, { w = 1.8, y = 0, col = C.plaster } = {}) { return piece(k, x, y, z, turn, h => { h.box(0, 0.44, 0, w, 0.12, 0.46, col, 0.02); for (const s of [-1, 1]) h.box(s * w * 0.36, 0.2, 0, 0.18, 0.4, 0.4, C.conc, 0.016); }); }
/**
 * 噴水池：石頭圓池，中間一根水柱、一圈往內噴的水。水珠交給 act 動；回傳水面，不用管
 */
export function fountain(k, act, x, z, { r = 3.2, jets = 8, high = 2.6, y = 0 } = {}) {
  piece(k, x, y, z, 0, h => { h.lathe(0, 0, 0, [[0, 0], [r + 0.1, 0], [r + 0.02, 0.14], [r, 0.46], [r + 0.06, 0.5], [r + 0.06, 0.62], [r - 0.42, 0.62], [r - 0.42, 0.3], [0, 0.3]], C.wall2, 0.035, 26); h.lathe(0, 0, 0, [[0, 0.3], [0.5, 0.3], [0.3, 0.52], [0.2, 1.05], [0.9, 1.3], [0.98, 1.42], [0.84, 1.42], [0, 1.34]], C.plaster, 0.03, 16); });
  const g = new THREE.CircleGeometry(r - 0.4, 28); g.rotateX(-Math.PI / 2); g.userData.own = true; const mat = waterMat(), m = new THREE.Mesh(g, mat); m.position.set(x, y + 0.47, z); m.name = '池水'; k.root.add(m); act.tick(t => mat.tick(t));
  const FOAM = '#d9f0f5', arc = (u, a) => [Math.sin(a) * (r - 0.75) * (1 - u * 0.8), y + 0.5 + 4 * 1.55 * u * (1 - u) + u * 0.75, Math.cos(a) * (r - 0.75) * (1 - u * 0.8)];
  piece(k, x, 0, z, 0, h => h.ground(() => { for (let i = 0; i < jets; i++) { const a = i / jets * 6.283; for (let j = 0; j < 7; j++) h.rod(arc(j / 7, a), arc((j + 1) / 7, a), 0.03 + j * 0.003, '#bfe3ec', 0, 4); } h.rod([0, y + 1.4, 0], [0, y + high, 0], 0.075, '#bfe3ec', 0, 5, 0.035); }));
  const drop = (s, at, n, v) => { for (let i = 0; i < n; i++) { const d = act.joint(x, y, z, 0, () => piece(k, 0, 0, 0, 0, h => h.lump(0, 0, 0, [s, s * 1.5, s], FOAM))); act.tick(t => { const u = (t * v + i / n) % 1, q = at(u, i); d.position.set(x + q[0], q[1], z + q[2]); d.scale.setScalar(0.5 + Math.sin(u * 3.14) * 0.7); }); } };
  drop(0.055, (u, i) => arc(u, (i % jets) / jets * 6.283), jets * 3, 0.85); drop(0.075, (u, i) => { const a = i * 2.4, w = u * 0.85; return [Math.sin(a) * w, y + 1.4 + (high - 1.1) * 4 * u * (1 - u) * (0.75 + (i % 3) * 0.16), Math.cos(a) * w]; }, 16, 0.8);
}
/** 街燈、門柱上的圓燈 */
export function globe(k, x, y, z, r = 0.26) { return piece(k, x, y, z, 0, h => { h.cyl(0, 0.07, 0, 0.12, 0.1, 0.16, C.concDark, 0.016, 8); h.ball(0, 0.14 + r, 0, r, '#fff3d2', 0.02, 10); }); }
/** 坐著的狗 */
export function dog(k, x, z, turn = 0, { col = '#c08a4e', y = 0, s = 1 } = {}) { const g = piece(k, x, y, z, turn, h => { h.ball(0, 0.2, -0.08, [0.13, 0.19, 0.17], col, 0.012, 8, 0, 0, -0.35); h.ball(0, 0.47, 0.07, [0.145, 0.13, 0.14], col, 0.012, 9); h.ball(0, 0.43, 0.2, [0.07, 0.055, 0.075], '#eadfc8', 0.01, 7); h.ball(0, 0.455, 0.27, 0.024, '#2a1f2b', 0, 5); for (const d of [-1, 1]) { h.ball(d * 0.055, 0.5, 0.19, 0.018, '#2a1f2b', 0, 5); h.box(d * 0.11, 0.59, 0.03, 0.08, 0.12, 0.05, '#8f6236', 0.01, 0, d * -0.4); h.cyl(d * 0.07, 0.1, 0.08, 0.035, 0.04, 0.2, '#eadfc8', 0.01, 6); } h.rod([0, 0.1, -0.22], [0.1, 0.3, -0.34], 0.03, col, 0.01, 5); }); if (s !== 1) g.scale.setScalar(s); return g; }
/** 賣冰的腳踏車：後座一個木冰箱，撐一把傘 */
export function icecart(k, x, z, turn = 0) { bike(k, x, z, turn, { lean: 0, basket: false }); return piece(k, x, 0, z, turn, h => { h.box(0, 1.0, -0.62, 0.62, 0.52, 0.56, '#7fb3c0', 0.018); h.box(0, 1.29, -0.62, 0.66, 0.07, 0.6, C.white, 0.014); h.face(0, 1.0, -0.33, 0.44, 0.3, C.white); h.rod([0, 1.2, -0.62], [0, 2.35, -0.62], 0.022, C.woodPale, 0.01, 6); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, b = (i + 1) / 10 * 6.283, c = i % 2 ? '#d9584a' : C.white, p = [Math.sin(a) * 0.95, 2.14, -0.62 + Math.cos(a) * 0.95], q = [Math.sin(b) * 0.95, 2.14, -0.62 + Math.cos(b) * 0.95], t = [0, 2.5, -0.62]; h.tri(p, q, t, c); h.tri(q, p, t, c); } }); }
/** 平底木船，船頭朝 +z，y 是水面。站人的高度是 y + 0.2 */
export function boat(k, x, z, turn = 0, { y = 0, l = 5.2, w = 1.5, col = '#9c6c40' } = {}) {
  return piece(k, x, y, z, turn, h => { const n = 8, D = '#6f4b32', S = i => { const u = -1 + 2 * i / n, q = Math.abs(u) ** 2.6; return { z: u * l / 2, w: w / 2 * (1 - q * 0.52), y0: -0.16 + q * 0.34, y1: 0.36 + q * 0.3 }; };
    for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1); for (const s of [-1, 1]) { const A = [s * a.w * 0.82, a.y0, a.z], B = [s * b.w * 0.82, b.y0, b.z], C = [s * b.w, b.y1, b.z], E = [s * a.w, a.y1, a.z]; if (s > 0) { h.quad(B, A, E, C, col); h.quad(A, B, C, E, D); } else { h.quad(A, B, C, E, col); h.quad(B, A, E, C, D); } h.rod(E, C, 0.045, '#b98552', 0.016, 5); } h.quad([-a.w * 0.84, 0.12 + a.y0, a.z], [a.w * 0.84, 0.12 + a.y0, a.z], [b.w * 0.84, 0.12 + b.y0, b.z], [-b.w * 0.84, 0.12 + b.y0, b.z], '#b98552'); h.quad([b.w * 0.84, 0.12 + b.y0, b.z], [a.w * 0.84, 0.12 + a.y0, a.z], [-a.w * 0.84, 0.12 + a.y0, a.z], [-b.w * 0.84, 0.12 + b.y0, b.z], '#b98552'); }
    for (const i of [0, n]) { const a = S(i); h.box(0, (a.y0 + a.y1) / 2 + 0.02, a.z, a.w * 1.86, a.y1 - a.y0 + 0.08, 0.09, col, 0.02); } for (const v of [-0.2, 0.18]) h.box(0, 0.3, v * l, w * 0.93, 0.06, 0.3, '#b98552', 0.014); });
}
/** 茅草亭：四根木柱、草頂，下面一條長板凳。渡口、田邊等人的地方 */
export function thatch(k, x, z, turn = 0, { w = 3.2, d = 2.4, h: H = 1.95, y = 0, seat = true } = {}) {
  return piece(k, x, y, z, turn, h => { for (const a of [-1, 1]) for (const b of [-1, 1]) h.rod([a * w * 0.42, 0, b * d * 0.38], [a * w * 0.4, H, b * d * 0.36], 0.065, C.wood, 0.018, 6); straw(h, 0, H, 0, w + 0.7, d + 0.8, 0.95); if (seat) { h.box(0, 0.44, -d * 0.26, w * 0.74, 0.08, 0.36, C.woodPale, 0.016); for (const s of [-1, 1]) h.box(s * w * 0.28, 0.2, -d * 0.26, 0.1, 0.42, 0.3, C.wood, 0.012); } });
}
/** 草屋頂，脊沿 x */
function straw(h, x, y, z, l, w, t) { h.gable(x, y, z, l, w, t, '#b89d62', 0.04); for (let i = 0; i < l * 3; i++) { const u = x - l / 2 + (i + 0.5) / 3, q = 0.1 + (i * 0.618 % 1) * 0.16, c = i % 2 ? '#a0874f' : '#c9b078'; for (const s of [-1, 1]) { const a = [u - 0.15, y + 0.03, z + s * w / 2], b = [u + 0.15, y + 0.03, z + s * w / 2], e = [u, y - q, z + s * (w / 2 + 0.03)]; if (s > 0) h.tri(a, e, b, c); else h.tri(b, e, a, c); if (i % 3 === 0) { const f = [u - 0.03, y + t + 0.03, z], g = [u + 0.05, y + t + 0.03, z]; h.quad(...(s > 0 ? [a, [u - 0.07, y + 0.03, z + w / 2], g, f] : [[u - 0.07, y + 0.03, z - w / 2], a, f, g]), c); } } } h.box(x, y + t, z, l + 0.1, 0.14, 0.34, '#a9884a', 0.025); }
/** 老農舍：石頭牆腳、土牆、木門窗，左右各一間矮的廂房（wings: 0～2）；roof 'straw' 是草頂 */
export function farmhouse(k, x, z, turn = 0, { w = 7.6, d = 4, h: H = 2.3, y = 0, wall = '#c9a877', roof = '#8c5a48', wings = 2, yard = true } = {}) {
  const top = (h, l, e, t) => (roof === 'straw' ? straw(h, 0, H, 0, l, e, t) : (h.gable(0, H, 0, l, e, t, roof, 0.04), h.box(0, H + t, 0, l + 0.1, 0.16, 0.3, '#5f4138', 0.02)));
  const block = (h, l, e) => { h.box(0, H / 2, 0, l, H, e, wall, 0.04); h.box(0, 0.26, 0, l + 0.1, 0.52, e + 0.1, C.stone, 0); top(h, l + 0.8, e + 1.1, e * 0.32); };
  const hole = (h, u, v, q) => { h.box(u, v, q, 0.86, 0.72, 0.08, '#6b4a35', 0.012); for (let i = -2; i < 3; i++) h.face(u + i * 0.15, v, q + 0.05, 0.05, 0.62, '#c9a06a'); };
  return piece(k, x, y, z, turn, h => { block(h, w, d); h.box(0, 0.98, d / 2, 1.24, 1.96, 0.1, '#7a4a35', 0.018); h.face(0, 0.98, d / 2 + 0.056, 0.05, 1.86, '#4f3226'); for (const s of [-1, 1]) hole(h, s * w * 0.3, 1.45, d / 2 + 0.02); if (yard) h.flat(0, 0.012, d / 2 + 2.6, w + 1, 5.2, '#c2a678'); const list = wings === 2 ? [-1, 1] : wings === 1 ? [-1] : []; for (const s of list) h.at(s * (w / 2 + 1), 0, d / 2 + 1.9, -s * Math.PI / 2, () => { block(h, 4.2, 2.7); h.box(-s * 0.9, 0.92, 1.36, 0.86, 1.84, 0.08, '#7a4a35', 0.014); hole(h, s * 0.8, 1.4, 1.37); }); });
}
/**
 * 梯田茶園：一圈一圈往上的小山，每一層種幾排茶樹。a0～a1 只蓋看得到的那一面（0 是 +z，往 +x 轉）
 */
export function terraces(k, x, z, { r = 26, steps = 6, rise = 1.5, a0 = -1.6, a1 = 1.6, seg = 20, y = 0, rows = 2, squash = 1, turn = 0, top = 0.16 } = {}) {
  return piece(k, x, y, z, turn, h => h.ground(() => { const wob = (a, i) => 1 + Math.sin(a * 3 + i * 0.5) * 0.045 + Math.sin(a * 5 + 1.3) * 0.03, P = (a, q, v, i) => [Math.sin(a) * q * wob(a, i), v, Math.cos(a) * q * wob(a, i) * squash], R = i => r * (1 - (1 - top) * i / steps);
    for (let i = 0; i < steps; i++) { const v0 = i * rise, v1 = v0 + rise, o = R(i), m = o - rise * 0.35, q = R(i + 1); for (let j = 0; j < seg; j++) { const a = a0 + (a1 - a0) * j / seg, b = a0 + (a1 - a0) * (j + 1) / seg; h.quad(P(a, o, v0, i), P(b, o, v0, i), P(b, m, v1, i), P(a, m, v1, i), i % 2 ? '#7d8248' : '#8a8a4e'); h.quad(P(a, m, v1, i), P(b, m, v1, i), P(b, q, v1, i + 1), P(a, q, v1, i + 1), i % 2 ? '#7f9a4c' : '#88a052');
        const step = (m - q) / rows; for (let e = 0; e < rows; e++) { const c = m - step * (e + 0.28), t = Math.min(0.95, step * 0.55), g = t * 0.85, col = ['#4f7f3f', '#5b8c45', '#47763c'][(i + j + e) % 3], A = (s, w, u) => P(s, c + w, v1 + u, i); h.quad(A(a, t / 2, 0), A(b, t / 2, 0), A(b, t * 0.28, g), A(a, t * 0.28, g), col); h.quad(A(a, t * 0.28, g), A(b, t * 0.28, g), A(b, -t * 0.3, g), A(a, -t * 0.3, g), '#7da653'); if (j === 0) h.quad(A(a, -t / 2, 0), A(a, t / 2, 0), A(a, t * 0.28, g), A(a, -t * 0.3, g), col); if (j === seg - 1) h.quad(A(b, t / 2, 0), A(b, -t / 2, 0), A(b, -t * 0.3, g), A(b, t * 0.28, g), col); } } }
    for (let j = 0; j < seg; j++) { const a = a0 + (a1 - a0) * j / seg, b = a0 + (a1 - a0) * (j + 1) / seg; h.tri(P(a, R(steps), steps * rise, steps), P(b, R(steps), steps * rise, steps), [0, steps * rise + 0.3, 0], '#7f9a4c'); } }));
}
/** 近看的一排茶樹，從 a 到 b（[x, z]）；y 可以是 (x, z) → 高度。嫩芽是頂上淺色的小點 */
export function teaRow(k, a, b, { y = 0, s = 1, gap = 0.72, buds = true } = {}) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (gap * s))), R = dice(Math.round(a[0] * 7 + a[1] * 13)), Y = typeof y === 'function' ? y : () => y; return piece(k, 0, 0, 0, 0, h => { for (let i = 0; i <= n; i++) { const u = i / n, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, v = Y(x, z), q = 0.92 + R() * 0.16; h.ball(x, v + 0.36 * s, z, [0.5 * s * q, 0.44 * s * q, 0.5 * s * q], ['#4f7f3f', '#5b8c45', '#467a3c'][i % 3], 0.03, 7, R() * 3); if (buds) h.ground(() => { for (let j = 0; j < 6; j++) { const e = R() * 6.28, c = R() * 0.36 * s; h.bud(x + Math.sin(e) * c, v + (0.8 - c * 0.35) * s, z + Math.cos(e) * c, 0.075 * s, j % 3 ? '#a8c95e' : '#c3da7c'); } }); } }); }
/** 一長條修剪過的茶樹、樹籬（給 piece 的 h 用），從 a 到 b（[x, z]）。比 teaRow 省很多，第二排以後用這個 */
export function hedge(h, a, b, { y = 0, w = 1.05, t = 0.78, gap = 0.75, out = 0.03, buds = 0, seed = 1, cols = ['#4f7f3f', '#5b8c45', '#467a3c'] } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / gap)), R = dice(seed), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, SH = [[-0.5, 0], [-0.48, 0.5], [-0.22, 0.98], [0.22, 1], [0.48, 0.5], [0.5, 0]], S = Array.from({ length: n + 1 }, () => 0.88 + R() * 0.24), mid = y + t * 0.4;
  const at = (i, j, g) => { const u = L * i / n, [p, v] = SH[j], q = S[i], o = p * w * q + Math.sign(p) * g; return [a[0] + dx * u - dz * o, y + v * t * q + (v ? g : 0), a[1] + dz * u + dx * o]; };
  const put = (A, B, D, E, col) => { const c = [(A[0] + D[0]) / 2, (A[1] + D[1]) / 2, (A[2] + D[2]) / 2], u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [E[0] - A[0], E[1] - A[1], E[2] - A[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], s = (c[0] - a[0]) * dx + (c[2] - a[1]) * dz, k = m[0] * (c[0] - a[0] - dx * s) + m[1] * (c[1] - mid) + m[2] * (c[2] - a[1] - dz * s), q = k >= 0 ? [A, B, D, E] : [E, D, B, A]; if (col) h.quad(...q, col); else for (const i of SIX) h.edge(h.m, ...q[i]); };
  for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { put(at(i, j, 0), at(i + 1, j, 0), at(i + 1, j + 1, 0), at(i, j + 1, 0), j === 2 ? '#7da653' : cols[(i * 2 + j) % 3]); if (out) put(at(i, j, out), at(i + 1, j, out), at(i + 1, j + 1, out), at(i, j + 1, out)); }
  for (const i of [0, n]) for (let j = 1; j < 4; j++) { const q = [at(i, 0, 0), at(i, j, 0), at(i, j + 1, 0)]; h.tri(...(i ? q.slice().reverse() : q), cols[j % 3]); h.tri(...(i ? q : q.slice().reverse()), cols[j % 3]); }
  if (buds) h.ground(() => { for (let i = 0; i < L * buds; i++) { const u = R() * L, o = (R() - 0.5) * w * 0.5; h.bud(a[0] + dx * u - dz * o, y + t * (0.98 + R() * 0.1), a[1] + dz * u + dx * o, 0.075, i % 3 ? '#a8c95e' : '#c3da7c'); } });
}
/** 老街的店面：樓下是走廊，樓上一排木窗。正面朝 +z；w 寬 */
export function shop(k, x, z, turn = 0, { w = 4.4, d = 6, y = 0, wall = C.brick, trim = '#e0d2b2', shut = '#6f8a78', roof = C.tile } = {}) {
  return piece(k, x, y, z, turn, h => { const F = 3, H = 5.5; h.box(0, H / 2, -0.9, w, H, d - 1.8, wall, 0.04); h.box(0, F + 1.25, d / 2 - 0.9, w, 2.5, 1.8, wall, 0.04); h.box(0, F, d / 2 - 0.02, w + 0.06, 0.3, 0.12, trim, 0.02); h.box(0, H + 0.02, d / 2 + 0.02, w + 0.14, 0.26, 0.2, trim, 0.025); h.box(0, H + 0.42, d / 2 - 0.05, w * 0.5, 0.6, 0.14, wall, 0.025); h.box(0, H + 0.76, d / 2 - 0.03, w * 0.56, 0.12, 0.22, trim, 0.02);
    for (const s of [-1, 1]) { h.box(s * (w / 2 - 0.2), F / 2, d / 2 - 0.2, 0.4, F, 0.4, trim, 0.025); h.box(s * (w / 2 - 0.55), F - 0.28, d / 2 - 0.2, 0.36, 0.28, 0.3, trim, 0); } h.box(0, F - 0.1, d / 2 - 0.2, w - 0.7, 0.2, 0.34, trim, 0); h.gable(0, H, -0.7, w + 0.1, d - 1.6, 1.1, roof, 0.03, 0);
    for (let i = 0; i < 6; i++) h.face(-w / 2 + 0.75 + i * (w - 1.5) / 5, 1.25, d / 2 - 1.77, (w - 1.5) / 5 - 0.05, 2.4, i === 2 || i === 3 ? '#4a352a' : shut); for (const u of [-w * 0.27, 0, w * 0.27]) { h.box(u, F + 1.35, d / 2 + 0.02, 0.92, 1.36, 0.08, trim, 0.014); h.face(u, F + 1.35, d / 2 + 0.066, 0.76, 1.2, shut); h.face(u, F + 1.35, d / 2 + 0.07, 0.05, 1.2, trim); h.face(u, F + 1.35, d / 2 + 0.07, 0.76, 0.05, trim); } });
}
/** 茶罐：圓筒加蓋子。字另外用 label 貼 */
export function tin(h, x, y, z, { r = 0.11, t = 0.26, col = '#4f7a5a', band = '#e8c86a', seg = 12 } = {}) { h.cyl(x, y + t / 2, z, r, r, t, col, 0.01, seg); h.cyl(x, y + t * 0.2, z, r * 1.02, r * 1.02, t * 0.07, band, 0, seg); h.cyl(x, y + t * 0.8, z, r * 1.02, r * 1.02, t * 0.07, band, 0, seg); h.cyl(x, y + t + 0.025, z, r * 0.86, r * 0.8, 0.06, band, 0.009, seg); }
/** 茶壺（給 piece 的 h 用）：壺嘴朝 +x。s 1 是手掌大 */
export function pot(h, x, y, z, { s = 1, col = '#8a4a34', turn = 0 } = {}) { h.at(x, y, z, turn, () => { const q = v => v * s; h.lathe(0, 0, 0, [[0, 0], [q(0.09), 0], [q(0.15), q(0.06)], [q(0.165), q(0.13)], [q(0.13), q(0.2)], [q(0.08), q(0.225)], [0, q(0.225)]], col, 0.009 * Math.min(1.6, s), s > 2 ? 24 : 14, true); h.lathe(0, 0, 0, [[0, q(0.215)], [q(0.09), q(0.215)], [q(0.07), q(0.25)], [0, q(0.262)]], '#9c5a40', 0.007 * Math.min(1.6, s), 14, true); h.ball(0, q(0.28), 0, q(0.026), '#9c5a40', 0.006 * Math.min(1.6, s), 8); h.limb([q(0.13), q(0.09), 0], [q(0.235), q(0.17), 0], q(0.036), q(0.022), col, 0.008 * Math.min(1.6, s), 8); h.limb([q(0.235), q(0.17), 0], [q(0.255), q(0.205), 0], q(0.022), q(0.018), col, 0.008 * Math.min(1.6, s), 8); for (let i = 0; i < 6; i++) { const a = -1.15 + i * 0.383, b = a + 0.383, P = e => [q(-0.15 - Math.cos(e) * 0.075), q(0.122 + Math.sin(e) * 0.07), 0]; h.rod(P(a), P(b), q(0.017), col, 0.007 * Math.min(1.6, s), 6); } }); }
/** 溪石、大石頭 */
export function rock(k, x, z, s = 1, { y = 0, col = C.stone } = {}) { const R = dice(Math.round(x * 97 + z * 53)); return piece(k, x, y, z, R() * 6, h => { h.ball(0, 0.16 * s, 0, [0.5 * s, 0.32 * s, 0.4 * s], col, 0.025, 6, R(), R() * 0.4); if (s > 0.6) h.ball(0.46 * s, 0.08 * s, 0.2 * s, [0.26 * s, 0.19 * s, 0.24 * s], C.stone2, 0.02, 6); }); }
/** 書架，背靠 -z */
export function shelf(k, x, z, turn = 0, { w = 2.4, h: H = 2.2, rows = 5, y = 0, col = C.wood2 } = {}) { const R = dice(Math.round(x * 11 + z * 5)); return piece(k, x, y, z, turn, h => { h.box(0, H / 2, -0.17, w, H, 0.06, '#7a5636', 0.02); for (const s of [-1, 1]) h.box(s * w / 2, H / 2, 0, 0.08, H, 0.4, col, 0.02); for (let i = 0; i <= rows; i++) h.box(0, 0.05 + i * (H - 0.08) / rows, 0, w, 0.06, 0.4, col, 0.012); const t = (H - 0.08) / rows; for (let i = 0; i < rows; i++) for (let u = -w / 2 + 0.1; u < w / 2 - 0.12;) { const q = 0.07 + R() * 0.07, b = t * (0.62 + R() * 0.24); if (R() > 0.1) h.box(u + q / 2, 0.08 + i * t + b / 2, 0.02, q * 0.92, b, 0.26, ['#c9665a', '#4f7fa8', '#d9a24a', '#5f8f6a', '#e3d6bb', '#7a5a7c', '#8c4a3c', '#3f5a78'][Math.floor(R() * 8)], 0); u += q; } }); }
/** 木牌子：腳兩支，字用 kit.sign 另外寫 */
export function post(k, x, z, turn = 0, { w = 1.2, h: H = 0.7, up = 1.1, y = 0, col = C.woodPale } = {}) { return piece(k, x, y, z, turn, h => { for (const s of [-1, 1]) h.box(s * w * 0.36, (up + H) / 2, -0.06, 0.1, up + H, 0.09, C.wood, 0.014); h.box(0, up + H / 2, 0, w, H, 0.09, col, 0.018); }); }
/** 高度尺：旁邊立一把尺，標出高度。text 例如「178 公分」 */
export function ruler(k, x, y, z, H, text, { turn = 0, side = 1, w = 0.9, size = 0.4, bold = 1, col = C.white, ink = '#2d4f9e' } = {}) {
  const g = piece(k, x, y, z, turn, h => { const r = Math.max(0.03, H * 0.012) * bold; h.box(0, H / 2, 0, r * 2, H, r * 1.4, col, r * 0.5); for (const v of [0, H]) h.box(0, v, 0, r * 12, r * 1.7, r * 1.6, ink, r * 0.4); const n = Math.round(H / (H > 3 ? 0.5 : 0.2)); for (let i = 1; i < n; i++) h.box(-side * r * 2.4, i * H / n, 0, r * (i % 5 ? 3 : 5), r * 0.8, r, ink, 0); });
  const m = label(k, text, side * (w / 2 + H * 0.05 * bold), H * 0.5, 0.02, w, size, { ink, edge: '#fbf8f0' }); g.add(m); return g;
}
/** 沒有底板的字。w、h 是公尺；down 直書。同一塊字要貼好幾個地方，x 就給 [[x, y, z], …]（只多畫一次） */
export function label(k, text, x, y, z, w, h, { ink = C.navy, turn = 0, font = '"Noto Sans TC",sans-serif', back = '', down = false, edge = '' } = {}) {
  const S = 256 / Math.max(w, h), W = Math.round(w * S), H = Math.round(h * S), cs = [...text], tex = k.canvasTex(W, H, g => { if (back) { g.fillStyle = back; g.fillRect(0, 0, W, H); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; const px = down ? Math.min(W * 0.86, H / cs.length * 0.92) : Math.min(H * 0.86, W * 0.96 / (cs.reduce((a, c) => a + (/[\x20-\x7e]/.test(c) ? 0.56 : 1), 0) || 1)); g.font = `900 ${px}px ${font}`; const say = (c, a, b) => { if (edge) { g.strokeStyle = edge; g.lineWidth = px * 0.16; g.lineJoin = 'round'; g.strokeText(c, a, b); } g.fillText(c, a, b); }; if (down) cs.forEach((c, i) => say(c, W / 2, H * (i + 0.53) / cs.length)); else say(text, W / 2, H * 0.53); });
  const many = Array.isArray(x) ? x : null, geo = many ? planes(many, w, h) : new THREE.PlaneGeometry(w, h); if (many) x = y = z = 0; geo.userData.own = true; const m = new THREE.Mesh(geo, k.basic({ map: tex, transparent: !back })); m.position.set(x, y, z); m.rotation.y = turn; m.name = `字：${text}`; return m;
}
function planes(list, w, h) { const g = new THREE.BufferGeometry(), p = [], n = [], u = []; for (const [x, y, z] of list) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(x + (a - 0.5) * w, y + (b - 0.5) * h, z); n.push(0, 0, 1); u.push(a, b); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); return g; }
/** 有圖案的面共用的材質（磚地、磚牆）：draw 畫在 canvas 上，rep 重複幾次 */
export const paper = (k, w, h, draw, rep) => new THREE.MeshToonMaterial({ map: k.canvasTex(w, h, draw, rep), gradientMap: GRAD });
