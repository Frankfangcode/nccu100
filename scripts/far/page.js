/**
 * 遠看版的烘焙，在遊戲頁面裡執行的部分（scripts/far-bake.mjs 開瀏覽器後載入這個檔案）。
 *
 *   一、把一張地圖的模型攤成三角形，貼圖取色變成單色。
 *   二、從另外兩張地圖上玩家會站的位置，加上變雄鷹飛到 30、60、90 公尺的位置，各拍一輪「誰露在外面」，沒露出來的丟掉。
 *   三、太小的零件丟掉；但丟了會破一個洞的補回來。
 *   四、樹改成很省的樹冠，每棵只記位置、大小、顏色。
 *   五、中間的地形照 ground.js 補上。
 * 輸出是三角形清單，合併、減面、壓縮在 mesh.mjs。
 */
import * as THREE from 'three';
import { renderer, scene as campus } from '/src/core/engine.js';
import * as ROOMS from '/src/core/rooms.js';
import { colliders, isPositionClear } from '/src/core/collision.js';
import { heightAt } from '/src/world/registry.js';
import { FOLIAGE } from '/src/world/vegetation.js';
import { OUT } from '/src/render/kit.js';
import { heightAt as teachH, along } from '/src/world/buildings/uphill-teaching/terrain.js';
import { ROADS } from '/src/world/buildings/uphill-teaching/layout.js';
import { heightAt as dormH } from '/src/world/buildings/uphill-campus/terrain.js';
import { FRAME, PLACE, allowed, dormBlock, toSource, toViewer } from '/src/world/far/placement.js';
import { OUTER_RIVERS, PAINT, dormGround, downhillGround, ease, outerRiverY, sink, teachingGround, terrainMesh, tight, wet } from './ground.js';
import { driveCar } from '/src/actors/campus-bus.js';
import { pang } from '/src/actors/pangolin.js';
import { GROVES, crownOk, draw as seam, loneTree, replaced } from './seam.js';
import { slopeAt } from '/src/world/environment/mountains.js';
import { crownMesh } from '/src/world/far/format.js';

const V3 = THREE.Vector3, log = (...a) => console.log('> ' + a.join(' '));
export const VIEWERS = { downhill: ['teaching', 'dorm'], teaching: ['downhill', 'dorm'], dorm: ['teaching', 'downhill'] };
const SOURCES = ['downhill', 'teaching', 'dorm'];
const FLAG = { plain: 0, line: 1, glass: 2 };

/* ---------- 場景：依固定順序蓋好，記下各自種了哪些樹 ---------- */
const trees = {};
function openAll() {
  trees.downhill = FOLIAGE.slice(); let n = FOLIAGE.length; ROOMS.switchTo('uphill-teaching'); trees.teaching = FOLIAGE.slice(n); n = FOLIAGE.length; ROOMS.switchTo('uphill-campus'); trees.dorm = FOLIAGE.slice(n); ROOMS.switchTo(null);
}
const sceneOf = id => (id === 'downhill' ? campus : ROOMS.rooms[id === 'teaching' ? 'uphill-teaching' : 'uphill-campus'].scene);

/* ---------- 一、攤成三角形 ---------- */
/** 會長大的陣列 */
class Grow { constructor(T, n = 1 << 16) { this.T = T; this.a = new T(n); this.n = 0; } push(...v) { if (this.n + v.length > this.a.length) { const b = new this.T(this.a.length * 2); b.set(this.a); this.a = b; } for (const x of v) this.a[this.n++] = x; } done() { return this.a.slice(0, this.n); } }
const lin = v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), srgb = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), byte = v => Math.max(0, Math.min(255, Math.round(srgb(Math.min(1, v)) * 255)));
const pictures = new Map();
function picture(t) {
  if (!t?.image) return null; if (pictures.has(t)) return pictures.get(t); let r = null;
  try { const w = Math.min(512, t.image.width), h = Math.min(512, t.image.height), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.image, 0, 0, w, h); r = { d: g.getImageData(0, 0, w, h).data, w, h, t }; } catch { /* 取不到就用材質的底色 */ }
  pictures.set(t, r); return r;
}
/** 貼圖上一小塊的平均色。透明的地方回傳 null */
function pick(im, u, v, spread) {
  const t = im.t; u = u * t.repeat.x + t.offset.x; v = v * t.repeat.y + t.offset.y; u -= Math.floor(u); v -= Math.floor(v); let r = 0, g = 0, b = 0, a = 0; const x = u * im.w, y = (t.flipY ? 1 - v : v) * im.h, sx = Math.max(1, spread[0] * im.w), sy = Math.max(1, spread[1] * im.h);
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const k = (Math.min(im.h - 1, Math.max(0, (y + j * sy * 0.2) | 0)) * im.w + Math.min(im.w - 1, Math.max(0, (x + i * sx * 0.2) | 0))) * 4, q = im.d[k + 3] / 255; r += lin(im.d[k] / 255) * q; g += lin(im.d[k + 1] / 255) * q; b += lin(im.d[k + 2] / 255) * q; a += q; }
  return a / 25 < 0.5 ? null : [r / a, g / a, b / a];
}
const shown = (o, top) => { for (; o && o !== top; o = o.parent) if (!o.visible) return false; return true; };
const path = (o, top) => { let s = ''; for (; o && o !== top; o = o.parent) if (o.name) s = o.name + '/' + s; return s; };

/** 樹、樹幹另外處理，這裡認得出來才跳得過 */
const leaves = new Set(), TRUNKS = new Set(['7a5a43', '635044']);
function markTrees() { for (const f of FOLIAGE) for (const m of f.parts) leaves.add(m.geometry.attributes.position); }
const SKIP = {
  downhill: /^(草地|遠山|遠山樹冠|木柵市街|貓空纜車)|過橋後的路|封路圍籬|culture|fongyu-far|過橋後的舊景|^(toy|npc|player)/i,
  teaching: /^(山坡|遠山|遠景建物|植栽|山下平地|渡賢橋|路面標字|風雩走廊掛牌|字：)|culture/,
  dorm: /台北|遠山|圖外|圍籬|山谷|跨年|煙火|宿舍區樹木|culture/,
};
/** 會自己跑來跑去的：沒有名字，照物件認。印進去的話，遠看會多一台停著不動的公車，而且每次烘焙位置都不一樣 */
const ROAMING = [driveCar, pang];
const WATER = { 景美溪與指南溪: '#74bccd' };

function flatten(id) {
  const top = sceneOf(id), pos = new Grow(Float32Array, 1 << 20), col = new Grow(Uint8Array, 1 << 18), flag = new Grow(Uint8Array), tag = new Grow(Uint16Array), names = []; top.updateMatrixWorld(true);
  const A = new V3(), B = new V3(), C = new V3(), n = new V3(), e = new V3(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), ic = new THREE.Color(), S = new THREE.Sphere(); let cur = 0, fl = 0;
  const emit = (a, b, c, k) => { pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); col.push(byte(k[0]), byte(k[1]), byte(k[2])); flag.push(fl); tag.push(cur); };
  /** 有貼圖的面切小一點再取色 */
  const cut = (P, U, im, base, step, depth) => {
    const L = [0, 1, 2].map(i => P[i].distanceTo(P[(i + 1) % 3])), m = Math.max(...L);
    if (m > step && depth < 9) { const k = L.indexOf(m), i = k, j = (k + 1) % 3, q = (k + 2) % 3, h = P[i].clone().lerp(P[j], 0.5), uh = [(U[i][0] + U[j][0]) / 2, (U[i][1] + U[j][1]) / 2]; cut([P[i], h, P[q]], [U[i], uh, U[q]], im, base, step, depth + 1); cut([h, P[j], P[q]], [uh, U[j], U[q]], im, base, step, depth + 1); return; }
    const us = U.map(u => u[0] * im.t.repeat.x), vs = U.map(u => u[1] * im.t.repeat.y), s = pick(im, (U[0][0] + U[1][0] + U[2][0]) / 3, (U[0][1] + U[1][1] + U[2][1]) / 3, [(Math.max(...us) - Math.min(...us)) * 0.6, (Math.max(...vs) - Math.min(...vs)) * 0.6]); if (s) emit(...P, [base[0] * s[0], base[1] * s[1], base[2] * s[2]]);
  };
  /** 有窗的牆：整面先鋪底色，窗、線條另外疊一片片長方形在上面。比切成小三角形省，邊也是直的 */
  const panel = (A, U, V, ua, uu, uv, im, base) => {
    const lu = U.length(), lv = V.length(), nx = Math.max(1, Math.min(240, Math.round(lu / 0.42))), ny = Math.max(1, Math.min(120, Math.round(lv / 0.42))), cells = new Array(nx * ny), sp = [Math.hypot(uu[0], uv[0]) * im.t.repeat.x / Math.max(nx, 1), Math.hypot(uu[1], uv[1]) * im.t.repeat.y / Math.max(ny, 1)];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = (i + 0.5) / nx, b = (j + 0.5) / ny, c = pick(im, ua[0] + uu[0] * a + uv[0] * b, ua[1] + uu[1] * a + uv[1] * b, [Math.min(1, sp[0]), Math.min(1, sp[1])]); cells[j * nx + i] = c && [base[0] * c[0], base[1] * c[1], base[2] * c[2]].map(v => srgb(Math.min(1, v)) * 255); }
    // 收成最多五種顏色：先取最常見的，再逐一加上差最多的
    const D = (a, b) => Math.hypot((a[0] - b[0]) * 0.9, a[1] - b[1], (a[2] - b[2]) * 0.7), bins = new Map(); for (const c of cells) if (c) { const k = c.map(v => v >> 4).join(); const e = bins.get(k) || [0, 0, 0, 0]; for (let q = 0; q < 3; q++) e[q] += c[q]; e[3]++; bins.set(k, e); } if (!bins.size) return;
    const top = [...bins.values()].sort((a, b) => b[3] - a[3])[0], cen = [[0, 1, 2].map(q => top[q] / top[3])]; while (cen.length < 5) { let far = 30, at = null; for (const c of cells) { if (!c) continue; const d = Math.min(...cen.map(k => D(k, c))); if (d > far) { far = d; at = c; } } if (!at) break; cen.push(at.slice()); }
    const own = c => { if (!c) return -1; let b = 0, d = 1e9; cen.forEach((k, i) => { const e = D(k, c); if (e < d) { d = e; b = i; } }); return b; }; let label = cells.map(own); for (let k = 0; k < cen.length; k++) { const m = cells.filter((_, i) => label[i] === k); if (m.length) cen[k] = [0, 1, 2].map(q => m.reduce((s, c) => s + c[q], 0) / m.length); } label = cells.map(own);
    const count = cen.map((_, k) => label.reduce((s, l) => s + (l === k), 0)), main = count.indexOf(Math.max(...count)), full = !label.includes(-1), N = U.clone().cross(V).normalize(), out = cen.map(c => c.map(v => lin(v / 255)));
    const at = (i, j, d) => A.clone().addScaledVector(U, i / nx).addScaledVector(V, j / ny).addScaledVector(N, d), put = (i0, j0, i1, j1, k, d) => { const p = [at(i0, j0, d), at(i1, j0, d), at(i1, j1, d), at(i0, j1, d)]; emit(p[0], p[1], p[2], out[k]); emit(p[0], p[2], p[3], out[k]); };
    if (full) put(0, 0, nx, ny, main, 0); const done = new Uint8Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = label[j * nx + i]; if (done[j * nx + i] || k < 0 || (full && k === main)) continue; let w = 1; while (i + w < nx && label[j * nx + i + w] === k && !done[j * nx + i + w]) w++; let h = 1; grow: while (j + h < ny) { for (let q = 0; q < w; q++) if (label[(j + h) * nx + i + q] !== k || done[(j + h) * nx + i + q]) break grow; h++; } for (let b = 0; b < h; b++) for (let q = 0; q < w; q++) done[(j + b) * nx + i + q] = 1; put(i, j, i + w, j + h, k, full ? 0.07 : 0); }
  };
  /** 兩個三角形拼起來是不是平行四邊形：是就回傳 [起點, 兩條邊, 貼圖起點, 貼圖兩條邊] */
  const parallelogram = (P, U, Q, W2) => {
    const same = (a, b) => a.distanceToSquared(b) < 1e-6, lone = P.findIndex(a => !Q.some(b => same(a, b))); if (lone < 0) return null; const s1 = (lone + 1) % 3, s2 = (lone + 2) % 3, other = Q.findIndex(b => !P.some(a => same(a, b))); if (other < 0) return null;
    if (P[s1].clone().add(P[s2]).sub(P[lone]).distanceToSquared(Q[other]) > 1e-4) return null; const ex = U[s1][0] + U[s2][0] - U[lone][0] - W2[other][0], ey = U[s1][1] + U[s2][1] - U[lone][1] - W2[other][1]; if (Math.abs(ex) + Math.abs(ey) > 1e-3) return null;
    return [P[lone], P[s1].clone().sub(P[lone]), P[s2].clone().sub(P[lone]), U[lone], [U[s1][0] - U[lone][0], U[s1][1] - U[lone][1]], [U[s2][0] - U[lone][0], U[s2][1] - U[lone][1]]];
  };
  top.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || !shown(o, top)) return; const mat = Array.isArray(o.material) ? o.material[0] : o.material, g = o.geometry, p = g.attributes.position; if (!p) return; const where = path(o, top);
    if (SKIP[id].test(where) || leaves.has(p) || o.renderOrder === -1 && mat.isShaderMaterial) return; const water = Object.keys(WATER).find(k => where.includes(k)), line = mat === OUT;
    if (!line && !water && (mat.side === THREE.BackSide || mat.isShaderMaterial || (mat.transparent && (mat.opacity < 0.6 || mat.map)))) return;   // 透明底的貼圖是招牌的字，遠看只剩一團，不要
    if (o.isInstancedMesh && (TRUNKS.has(mat.color?.getHexString()) || p.count === 5 || g.attributes.aFade)) return;   // 樹幹、草、會淡出的樹冠
    for (let q = o; q && q !== top; q = q.parent) if (ROAMING.includes(q) || q.children.some(c => c.isSprite)) return;                          // 頭上有名牌的是路人
    if (water && !mat.isShaderMaterial && mat.color?.getHexString() === '7f9a55' && id === 'downhill') return;
    if (!names.includes(where)) names.push(where); cur = names.indexOf(where); fl = line ? FLAG.line : FLAG.plain;
    const uv = g.attributes.uv, vc = mat.vertexColors && g.attributes.color, ix = g.index, count = ix ? ix.count : p.count, im = uv ? picture(mat.map) : null, N = o.isInstancedMesh ? o.count : 1, tint = line ? { r: 0.012, g: 0.013, b: 0.04 } : water ? new THREE.Color(WATER[water]) : mat.color || { r: 1, g: 1, b: 1 }; if (!g.boundingSphere) g.computeBoundingSphere();
    for (let k = 0; k < N; k++) {
      M.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, I); M.multiply(I); } S.copy(g.boundingSphere).applyMatrix4(M); if (S.radius < 0.32) continue;
      ic.set('#fff'); if (o.isInstancedMesh && o.instanceColor) o.getColorAt(k, ic); const flip = (M.determinant() < 0) !== line;   // 描邊的殼是畫背面，翻過來就能跟其他東西用同一個材質
      for (let t = 0; t + 2 < count; t += 3) {
        const i = ix ? [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)] : [t, t + 1, t + 2]; if (flip) i.reverse();
        A.fromBufferAttribute(p, i[0]).applyMatrix4(M); B.fromBufferAttribute(p, i[1]).applyMatrix4(M); C.fromBufferAttribute(p, i[2]).applyMatrix4(M); n.copy(B).sub(A).cross(e.copy(C).sub(A)); if (n.lengthSq() < 4e-5) continue; n.normalize();
        const f = vc ? [0, 1, 2].map(q => i.reduce((s, v) => s + (q === 0 ? vc.getX(v) : q === 1 ? vc.getY(v) : vc.getZ(v)), 0) / 3) : [1, 1, 1], base = [tint.r * f[0] * ic.r, tint.g * f[1] * ic.g, tint.b * f[2] * ic.b];
        if (im && Math.abs(n.y) < 0.7) {   // 牆：跟下一個三角形拼成一整面再處理
          const T3 = [A, B, C].map(v => v.clone()), U3 = i.map(v => [uv.getX(v), uv.getY(v)]); let face = null;
          if (t + 5 < count) { const j = ix ? [ix.getX(t + 3), ix.getX(t + 4), ix.getX(t + 5)] : [t + 3, t + 4, t + 5]; if (flip) j.reverse(); face = parallelogram(T3, U3, j.map(v => new V3().fromBufferAttribute(p, v).applyMatrix4(M)), j.map(v => [uv.getX(v), uv.getY(v)])); }
          if (face) { panel(...face, im, base); if (mat.side === THREE.DoubleSide) panel(face[0], face[2], face[1], face[3], face[5], face[4], im, base); t += 3; continue; }
        }
        const go = q => { if (im) cut(q.map(v => [A, B, C][v].clone()), q.map(v => [uv.getX(i[v]), uv.getY(i[v])]), im, base, Math.abs(n.y) > 0.7 ? 4 : 1.7, 0); else emit([A, B, C][q[0]], [A, B, C][q[1]], [A, B, C][q[2]], base); };
        go([0, 1, 2]); if (mat.side === THREE.DoubleSide && !line) go([0, 2, 1]);
      }
    }
  });
  const r = { id, pos: pos.done(), col: col.done(), flag: flag.done(), tag: tag.done(), names }; r.n = r.flag.length; log(id, '攤平', r.n, '個三角形'); return r;
}

/* ---------- 補的零件：路、河、地基 ---------- */
/** 直接在看的人的座標裡畫幾片面，回傳跟 flatten 一樣的格式（座標換回被看的地圖） */
function sketch(viewer, source, draw) {
  const pos = [], col = [], c = new THREE.Color(), flag = [];
  const tri = (a, b, d, k, f = 0) => { for (const p of [a, b, d]) pos.push(...toSource(viewer, source, p)); c.set(k); col.push(byte(c.r), byte(c.g), byte(c.b)); flag.push(f); };
  const quad = (a, b, d, e, k, f) => { tri(a, b, d, k, f); tri(a, d, e, k, f); };
  /** 朝上的四邊形，繞向自動 */
  const flat = (a, b, d, e, k) => { const up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]); up > 0 ? quad(a, b, d, e, k) : quad(e, d, b, a, k); };
  const box = (o, t, sx, sy, sz, k, line = 0) => { for (const [g, w] of line ? [[0, k], [line, null]] : [[0, k]]) { const X = sx / 2 + g, Y = sy / 2 + g, Z = sz / 2 + g, p = (i, j, q) => [o[0] + t[0] * X * i - t[1] * Z * q, o[1] + Y * j, o[2] + t[1] * X * i + t[0] * Z * q]; for (const f of [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]]) { const v = f.map(q => p(...q)); if (w) quad(...v, w); else quad(...v.reverse(), '#1d1f33', 1); } } };
  draw({ tri, quad, flat, box }); return { pos: new Float32Array(pos), col: new Uint8Array(col), flag: new Uint8Array(flag), n: flag.length };
}
/** 線的兩邊推出去 */
const rib = l => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0], p[1], -(b[1] - a[1]) / q, (b[0] - a[0]) / q]; });
const curve = (pts, step) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / step)); return c.getSpacedPoints(n).map(p => [p.x, p.z]); };
/** 教學區看出去：渡賢橋北端接到沿溪道路，兩張圖的橋面差的那一小段 */
function bridgeJoin(k) {
  const road = along(ROADS.find(r => r.id === '渡賢橋'), 1.8), S = road[0], y0 = S.y + 0.16, [ex, ey, ez] = toViewer('teaching', 'downhill', [88, 2.4, -190.6]);
  // 從橋北端（方向是教學區的橋）平順轉成正北，接上沿溪道路
  const P0 = [S.x + S.tx * 0.7, S.z + S.tz * 0.7], T0 = [-S.tx, -S.tz], P1 = [ex, ez], T1 = [0, 1], L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t; pts.push([0, 1].map(q => a * P0[q] + b * L * T0[q] + c * P1[q] + d * L * T1[q])); }
  const R = rib(pts), y = i => y0 + (ey - y0) * ease(0, 8, i), at = (i, o, h = 0) => [R[i][0] + R[i][2] * o, y(i) + h, R[i][1] + R[i][3] * o];
  for (let i = 0; i < 8; i++) {
    k.flat(at(i, -3.45), at(i, 3.45), at(i + 1, 3.45), at(i + 1, -3.45), i % 2 ? '#7d8088' : '#787b84');
    for (const [o, w, c] of [[-3.05, 0.14, '#d2584a'], [3.05, 0.14, '#f4f0e6'], ...(i % 3 < 2 ? [[0, 0.14, '#eeb544']] : [])]) k.flat(at(i, o - w / 2, 0.04), at(i, o + w / 2, 0.04), at(i + 1, o + w / 2, 0.04), at(i + 1, o - w / 2, 0.04), c);
    if (i < 7) for (const s of [-1, 1]) { const a = at(i, s * 3.75), b = at(i + 1, s * 3.75), l = Math.hypot(b[0] - a[0], b[2] - a[2]), t = [(b[0] - a[0]) / l, (b[2] - a[2]) / l], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; k.box([m[0], m[1] - 1.6, m[2]], t, l + 0.06, 3.3, 0.7, '#c9c6bd', 0.05); k.box([m[0], m[1] + 0.18, m[2]], t, l + 0.06, 0.36, 0.34, '#eceae2'); k.box([m[0], m[1] + 1.02, m[2]], t, l + 0.06, 0.2, 0.34, '#f4f2ea', 0.02); k.box([a[0], a[1] + 0.55, a[2]], t, 0.42, 1.1, 0.36, '#f0eee6'); }
  }
}
/** 山下看過去：渡賢橋南端接上環山一道。兩邊路面的方向、顏色差一點，用一小段順過去 */
function roadJoin(k) {
  const road = along(ROADS.find(r => r.id === '環山一道'), 0.5), E = road.find(p => p.s >= 7), [ex, ey, ez] = toViewer('downhill', 'teaching', [E.x, E.y, E.z]), P0 = [88, -212.2], T0 = [0, -1], P1 = [ex, ez], T1 = [E.tx, E.tz], L = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), n = 7, pts = []; for (let i = 0; i <= n; i++) { const t = i / n, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t; pts.push([0, 1].map(q => a * P0[q] + b * L * T0[q] + c * P1[q] + d * L * T1[q])); }
  const R = rib(pts), A = new THREE.Color('#5b6270'), B = new THREE.Color('#787b84'), y = i => 2.4 + (ey + 0.16 - 2.4) * ease(0, n, i) + 0.03 * (i > 0), at = (i, o, h = 0) => [R[i][0] + R[i][2] * o, y(i) + h, R[i][1] + R[i][3] * o], w = i => 2.62 + (3.28 - 2.62) * i / n;
  for (let i = 0; i < n; i++) { k.flat(at(i, -w(i)), at(i, w(i)), at(i + 1, w(i + 1)), at(i + 1, -w(i + 1)), '#' + A.clone().lerp(B, (i + 0.5) / n).getHexString()); for (const [s, c] of [[1, '#f4f4ee'], [-1, '#d0524a']]) k.flat(at(i, s * (w(i) - 0.32), 0.03), at(i, s * (w(i) - 0.18), 0.03), at(i + 1, s * (w(i + 1) - 0.18), 0.03), at(i + 1, s * (w(i + 1) - 0.32), 0.03), c); }
  for (const i of [1, 2, 4, 5]) k.flat(at(i, -0.07, 0.03), at(i, 0.07, 0.03), at(i + 1, 0.07, 0.03), at(i + 1, -0.07, 0.03), '#f2c84b');
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = at(i, s * w(i)), b = at(i + 1, s * w(i + 1)); k.flat(a, b, [b[0] + R[i + 1][2] * s * 1.6, b[1] - 0.5, b[2] + R[i + 1][3] * s * 1.6], [a[0] + R[i][2] * s * 1.6, a[1] - 0.5, a[2] + R[i][3] * s * 1.6], '#86b061'); }
}
function outerRivers(k, y0 = 0, keep = () => true) {
  OUTER_RIVERS.forEach((l, i) => { const p = rib(curve(l, 7)), n = p.length - 1; for (let j = 0; j < n; j++) { const a = p[j], b = p[j + 1], ya = outerRiverY(i, a[0], a[1]) + y0, yb = outerRiverY(i, b[0], b[1]) + y0, w = 11.6, q = (e, o, h) => [e[0] + e[2] * o, h, e[1] + e[3] * o]; if (!keep(a) || !keep(b)) continue; k.flat(q(a, -w, ya), q(a, w, ya), q(b, w, yb), q(b, -w, yb), '#74bccd'); if (j % 3 === 0) k.flat(q(a, -2, ya + 0.05), q(a, -1.6, ya + 0.05), q(b, -1.6, yb + 0.05), q(b, -2, yb + 0.05), '#c4e9ee'); } });
}

/* ---------- 樹 ---------- */
/** 一棵：[x, 樹冠底, z, 半徑, 樹冠高, 顏色編號, 樹幹長（0 是貼地的一團）]，座標是被看的地圖 */
export const LEAF = ['#4c8748', '#5a9750', '#447a45', '#6aa556', '#3e7142', '#5d9450', '#7dad60', '#8fae52', '#e08a3c', '#d9673a', '#eda24a', '#c9533a', '#5f8c49', '#6d9d4c'];
const near = c => { let b = 0, d = 9; LEAF.forEach((h, i) => { const q = new THREE.Color(h), e = (q.r - c.r) ** 2 + (q.g - c.g) ** 2 + (q.b - c.b) ** 2; if (e < d) { d = e; b = i; } }); return b; };
function crownsOf(id) {
  const out = [];
  if (id === 'teaching') {
    const M = new THREE.Matrix4(), P = new V3(), Q = new THREE.Quaternion(), S = new V3(), c = new THREE.Color();
    sceneOf(id).traverse(o => { if (!o.isInstancedMesh || o.material === OUT || !o.instanceColor || !/^植栽 (遠林|樹林|路樹)/.test(o.parent?.name || '')) return; const road = /路樹/.test(o.parent.name);
      for (let i = 0; i < o.count; i++) { if (road && i % 3) { /* 路樹一棵三團，只取主冠 */ continue; } o.getMatrixAt(i, M); M.decompose(P, Q, S); o.getColorAt(i, c); if (P.x < -131 || P.x > 217 || P.z < -145 || P.z > 147) continue; const r = S.x * (road ? 1.28 : 1.12), y = teachH(P.x, P.z), topY = P.y + S.y; const base = road ? P.y - S.y * 1.15 : Math.min(y, P.y - S.y) - 0.3; out.push([P.x, base, P.z, r, topY - base, near(c), road ? base - y + 0.3 : 0]); } });
  } else if (id === 'dorm') {   // 宿舍區的樹自己分團畫，取遠看用的那一層；一棵好幾團，之後抽稀時會合成一團
    const M = new THREE.Matrix4(), P = new V3(), Q = new THREE.Quaternion(), S = new V3(), c = new THREE.Color();
    sceneOf(id).getObjectByName('宿舍區樹木')?.traverse(o => { if (!o.isInstancedMesh || o.name !== '樹冠（遠）') return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); M.premultiply(o.matrixWorld).decompose(P, Q, S); o.getColorAt(i, c); const y = P.y - S.y * 0.85; out.push([P.x, y, P.z, S.x, S.y * 1.8, near(c), Math.max(0.3, y - dormH(P.x, P.z) + 0.3)]); } });
  } else for (const f of trees[id]) { const k = Math.abs(Math.round(f.x * 7 + f.z * 13)); out.push([f.x, f.y0 * 0.9, f.z, f.r * 0.94, (f.y1 - f.y0) * 0.92, [12, 13, 6, 5][k % 4], f.y0 * 0.9 + 0.3]); }
  return out;
}
/** 中間補的地形上撒樹，山坡才不會光禿禿。固定種子，隔幾公尺一棵 */
function scatter(viewer) {
  let q = 4177; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, f = GROUND[viewer], out = [], grid = new Map(), box = { downhill: [-26, 480, -700, -196], teaching: [-330, 330, -330, 142], dorm: [-330, 330, -480, 60] }[viewer], gap = 5.4;
  const out2 = (map, x, z) => { const p = toSource(viewer, map, [x, 0, z]), b = FRAME[map]; return Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.z0 - p[2], 0, p[2] - b.z1)); };
  for (let n = 0; n < 60000; n++) {
    const x = box[0] + rnd() * (box[1] - box[0]), z = box[2] + rnd() * (box[3] - box[2]), a = rnd(), b = rnd(), c = rnd(); if (!allowed(viewer, x, z)) continue; const y = f(x, z); let ok = false;
    if (viewer === 'downhill') { const d = out2('teaching', x, z), [mx, , mz] = toSource(viewer, 'dorm', [x, 0, z]); ok = y > 2.2 && !dormBlock(mx, mz, 4) && ((d > 0.5 && d < 64) || (d > 0.5 && !!dormBlock(mx, mz, 26))); }
    else if (viewer === 'teaching') { const g = FRAME.teaching, d = Math.hypot(Math.max(g.x0 - x, 0, x - g.x1), Math.max(g.z0 - z, 0, z - g.z1)), [mx, , mz] = toSource(viewer, 'dorm', [x, 0, z]); ok = y > 1.5 && !dormBlock(mx, mz, 4) && ((x < g.x0 && z > 60 && d < 60) || (z < g.z0 && !!dormBlock(mx, mz, 30))); }
    else { const d = out2('teaching', x, z), own = FRAME.dorm, m = Math.hypot(Math.max(own.x0 - x, 0, x - own.x1), Math.max(own.z0 - z, 0, z - own.z1)); ok = m > 7 && !(x < 26 && z > -132) && d > 0.5 && d < 60 && y > -37 && toSource(viewer, 'downhill', [x, 0, z])[2] < -214; }
    if (!ok) continue; const gx = Math.floor(x / gap), gz = Math.floor(z / gap); let close = false; for (let i = -1; i <= 1 && !close; i++) for (let j = -1; j <= 1; j++) { const t = grid.get(`${gx + i},${gz + j}`); if (t && Math.hypot(t[0] - x, t[1] - z) < gap) { close = true; break; } } if (close) continue; grid.set(`${gx},${gz}`, [x, z]);
    const r = 2.3 + a * 1.2, base = seat(f, x, z, r * 0.8); out.push([x, base, z, r, y - base + r * (1.45 + b * 0.5), Math.floor(c * 5), 0]);
  }
  return out;
}
/** 樹冠最大可以多大：整顆都要留在遠看版可以出現的地方，不能只看樹心。放不下就回傳 0 */
function fit(viewer, x, z, r) {
  if (!FRAME[viewer]) return r; let m = r; for (let i = 0; i < 16; i++) { const c = Math.cos(i * Math.PI / 8), s = Math.sin(i * Math.PI / 8); while (m > 0 && !allowed(viewer, x + c * (m + 0.2), z + s * (m + 0.2))) m -= 0.1; } return m < 1.5 ? 0 : m;
}
/** 樹冠底：坡上取四周最低的地方，才不會半邊懸空 */
const seat = (f, x, z, r) => Math.min(f(x, z), f(x + r, z), f(x - r, z), f(x, z + r), f(x, z - r)) - 0.15;
const GROUND = { downhill: downhillGround, teaching: teachingGround, dorm: dormGround };

/* ---------- 二、誰看得到 ---------- */
const W = 2048, H = 768; let target = null, lens = null;
const idMat = new THREE.ShaderMaterial({ vertexShader: 'attribute float id;varying float v,d;void main(){v=id;vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float v,d;void main(){gl_FragColor=vec4(floor(v+.5),d,0.,1.);}' });
class Lens {
  constructor() { target ||= new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.FloatType }); this.buf = new Float32Array(W * H * 4); this.cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 1600); this.stage = new THREE.Scene(); }
  load(pos, id) { this.drop(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1)); this.mesh = new THREE.Mesh(g, idMat); this.mesh.frustumCulled = false; this.stage.add(this.mesh); }
  drop() { if (this.mesh) { this.mesh.geometry.dispose(); this.stage.remove(this.mesh); this.mesh = null; } }
  look([x, y, z, tx, ty, tz]) { const c = this.cam; c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.updateMatrixWorld(true); const old = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(this.stage, c); renderer.readRenderTargetPixels(target, 0, 0, W, H, this.buf); renderer.setRenderTarget(null); renderer.setClearColor(old, al); return this.buf; }
}

/* ---------- 眼睛：玩家會在哪裡、往哪裡看 ---------- */
const SPAN = { downhill: { teaching: [[60, 10, -330], [200, 10, -300], [330, 15, -420]], dorm: [[230, 45, -470], [340, 40, -480]] }, teaching: { downhill: [[-200, 4, 250], [-60, 4, 300], [-330, 4, 260]], dorm: [[20, 55, -110], [90, 50, -130], [150, 40, -160]] }, dorm: { teaching: [[60, -10, -180], [180, -5, -170], [-60, -20, -200]], downhill: [[180, -18, -360], [340, -18, -330], [420, -18, -420]] } };
function eyesOf(viewer, draft) {
  const ground = [], air = [], k = draft ? 1.7 : 1.25;
  if (viewer === 'downhill') {
    for (let x = -186; x < 206; x += 21 * k) for (let z = -236; z < 28; z += 21 * k) { const y = heightAt(x, z); if (isPositionClear({ x, y, z }, 0.5, { colliders, validate: null }) && !allowed('downhill', x, z)) ground.push([x, y + 1.7 + (ground.length % 4) * 0.9, z]); }
    for (const z of [-184, -190, -196, -203, -209]) for (const x of [86, 90]) ground.push([x, 2.4 + (z % 2 ? 1.7 : 4.2), z]);
    for (const h of [30, 60, 92]) for (let x = -160; x <= 200; x += 90 * k) for (let z = -200; z <= 20; z += 75 * k) air.push([x, h, z]);
    for (const [x, z] of [[90, -260], [190, -300], [280, -400], [330, -300], [140, -440], [240, -520]]) air.push([x, 95, z]);
  } else if (viewer === 'teaching') {
    const d = ROOMS.rooms['uphill-teaching'].def; for (let x = d.bounds.x0; x < d.bounds.x1; x += 11 * k) for (let z = d.bounds.z0; z < d.bounds.z1; z += 11 * k) if (d.validatePosition({ x, y: 0, z })) ground.push([x, d.heightAt(x, z) + 1.7 + (ground.length % 4) * 0.9, z]);
    for (const [x, z] of [[-108, 143], [-104, 135], [-99, 126]]) ground.push([x, d.heightAt(x, z) + 1.6, z], [x, d.heightAt(x, z) + 4.4, z]);
    for (const h of [30, 60, 90]) for (let x = -110; x <= 200; x += 75 * k) for (let z = -120; z <= 130; z += 80 * k) air.push([x, Math.max(h, teachH(x, z) + 8), z]);
    for (const [x, z] of [[-190, 210], [-60, 230], [-200, 320]]) air.push([x, 93, z]);
  } else {
    const d = ROOMS.rooms['uphill-campus'].def, r = ROOMS.rooms['uphill-campus']; for (let x = -114; x < 118; x += 19 * k) for (let z = -92; z < 96; z += 19 * k) { const y = d.heightAt(x, z); if (isPositionClear({ x, y, z }, 0.5, { colliders: r.colliders, validate: null })) ground.push([x, y + 1.7 + (ground.length % 4) * 0.9, z]); }
    for (const h of [30, 60, 90]) for (let x = -100; x <= 110; x += 70 * k) for (let z = -85; z <= 60; z += 72 * k) air.push([x, h + 6, z]);
    for (const [x, z] of [[60, -160], [180, -200]]) air.push([x, 92, z]);
  }
  return { ground, air };
}
/** 每個位置要轉幾個方向才看得完：把目標點依方位分成不超過 95 度的幾組 */
function views(viewer, sources, draft) {
  const { ground, air } = eyesOf(viewer, draft), out = [], aims = sources.flatMap(s => SPAN[viewer][s]);
  for (const [list, high] of [[ground, 0], [air, 1]]) for (const e of list) {
    const dirs = aims.map(a => ({ a, t: Math.atan2(a[0] - e[0], a[2] - e[2]) })).sort((p, q) => p.t - q.t); let gap = 0, cut = 0; dirs.forEach((d, i) => { const g = (dirs[(i + 1) % dirs.length].t - d.t + Math.PI * 2) % (Math.PI * 2 + 1e-9); if (g > gap) { gap = g; cut = i + 1; } });
    const ring = dirs.map((_, i) => dirs[(cut + i) % dirs.length]); let grp = []; const flush = () => { if (!grp.length) return; const a0 = grp[0].t, span = grp.map(d => ((d.t - a0) + Math.PI * 4) % (Math.PI * 2)), mid = a0 + Math.max(...span) / 2, pitch = grp.reduce((s, d) => s + Math.atan2(d.a[1] - e[1], Math.hypot(d.a[0] - e[0], d.a[2] - e[2])), 0) / grp.length; out.push({ eye: [...e, e[0] + Math.sin(mid) * 10, e[1] + Math.tan(high ? pitch : pitch * 0.6 + 0.04) * 10, e[2] + Math.cos(mid) * 10], high }); grp = []; };
    for (const d of ring) { if (grp.length && ((d.t - grp[0].t) + Math.PI * 4) % (Math.PI * 2) > 1.5) flush(); grp.push(d); } flush();
    if (high) out.push({ eye: [...e, ...aims[0].map((v, i) => (v + aims.at(-1)[i]) / 2 + 0.01)], high: 1 });
  }
  return out;
}

/* ---------- 三、一個看的人：拍一輪，決定留誰 ---------- */
/**
 * parts：[{ source, tri（flatten 的格式）, allow(i) }]；crowns、ground 也一起放進來當遮擋
 * 回傳每個 part 留下的編號
 */
function judge(viewer, parts, crowns, ground, draft) {
  lens ||= new Lens(); const all = views(viewer, VIEWERS[viewer], draft); let n = 0; for (const p of parts) { p.at = n; n += p.list.length; } const c0 = n; n += crowns.length; const g0 = n; n += ground.idx.length / 3;
  const cm = crownMesh(crowns.map(c => c.view)), tris = c0 + cm.idx.length / 3 + ground.idx.length / 3, pos = new Float32Array(tris * 9), id = new Float32Array(tris * 3); let o = 0;
  const put = (v, k) => { pos.set(v, o * 9); id[o * 3] = id[o * 3 + 1] = id[o * 3 + 2] = k + 1; o++; };
  for (const p of parts) p.list.forEach((i, j) => put(p.view.subarray(i * 9, i * 9 + 9), p.at + j));
  for (let t = 0; t < cm.idx.length; t += 3) put([0, 1, 2].flatMap(k => [0, 1, 2].map(q => cm.pos[cm.idx[t + k] * 3 + q])), c0 + cm.who[t / 3]);
  for (let t = 0; t < ground.idx.length; t += 3) put([0, 1, 2].flatMap(k => [0, 1, 2].map(q => ground.pos[ground.idx[t + k] * 3 + q])), g0 + t / 3);
  lens.load(pos, id); const best = new Float32Array(n + 1), count = new Uint32Array(n + 1), first = [];
  for (const v of all) { const b = lens.look(v.eye); count.fill(0); for (let i = 0; i < b.length; i += 4) { const k = b[i]; if (k) count[k]++; } const w = v.high ? 0.5 : 1; for (let i = 1; i <= n; i++) if (count[i] * w > best[i]) best[i] = count[i] * w; }
  const keep = new Uint8Array(n + 1);
  parts.forEach(p => p.list.forEach((i, j) => { const k = p.at + j + 1; if (best[k] >= p.need(i)) keep[k] = 1; })); for (let i = 0; i < crowns.length; i++) if (best[c0 + i + 1] >= crowns[i].need) keep[c0 + i + 1] = 1; for (let k = g0 + 1; k <= n; k++) if (best[k] >= 1) keep[k] = 1;
  // 破洞檢查：只畫留下來的，跟全部都畫比一比，露出一大塊後面的東西就把原本的補回來
  const hole = new Uint8Array(W * H), stack = new Int32Array(W * H), A = new Float32Array(W * H * 2); let back = 0;
  const some = all.filter((_, i) => i % 2 === 0 || all[i].high); const full = pos, sub = () => { const P = new Grow(Float32Array, 1 << 20), K = new Grow(Float32Array, 1 << 18); for (let t = 0; t < tris; t++) { const k = id[t * 3]; if (keep[k]) { P.push(...full.subarray(t * 9, t * 9 + 9)); K.push(k, k, k); } } return [P.done(), K.done()]; };
  for (let round = 0; round < 2; round++) {
    const kept = sub(), l2 = (first[0] ||= new Lens()); l2.load(...kept); let add = 0;
    for (const v of some) {
      let b = lens.look(v.eye); for (let i = 0; i < W * H; i++) { A[i * 2] = b[i * 4]; A[i * 2 + 1] = b[i * 4 + 1]; } b = l2.look(v.eye); let any = 0;
      for (let i = 0; i < W * H; i++) { const k = A[i * 2]; hole[i] = k && !keep[k] && (!b[i * 4] || b[i * 4 + 1] > A[i * 2 + 1] + Math.max(0.7, A[i * 2 + 1] * 0.03)) ? 1 : 0; any |= hole[i]; } if (!any) continue;
      for (let s = 0; s < W * H; s++) { if (hole[s] !== 1) continue; let m = 0, t = 0; stack[m++] = s; hole[s] = 2; while (t < m) { const q = stack[t++], x = q % W; for (const e of [x ? q - 1 : -1, x < W - 1 ? q + 1 : -1, q - W, q + W]) if (e >= 0 && e < W * H && hole[e] === 1) { hole[e] = 2; stack[m++] = e; } }
        // 又細又長的是欄杆、電線，少了看不出來；一整塊才是破洞
        if (m < (v.high ? 40 : 22)) continue; let edge = 0; for (let i = 0; i < m; i++) { const q = stack[i]; if (hole[q - 1] !== 2 || hole[q + 1] !== 2 || hole[q - W] !== 2 || hole[q + W] !== 2) edge++; } if (edge > m * 0.86) continue;
        for (let i = 0; i < m; i++) { const k = A[stack[i] * 2]; if (!keep[k]) { keep[k] = 1; add++; } } }
    }
    back += add; if (!add) break;
  }
  // 地形多留一圈，邊緣才不會缺角
  const touch = new Uint8Array(ground.pos.length / 3); for (let t = 0; t < ground.idx.length / 3; t++) if (keep[g0 + t + 1]) for (let k = 0; k < 3; k++) touch[ground.idx[t * 3 + k]] = 1;
  const land = []; for (let t = 0; t < ground.idx.length / 3; t++) if (touch[ground.idx[t * 3]] || touch[ground.idx[t * 3 + 1]] || touch[ground.idx[t * 3 + 2]]) land.push(t);
  first[0]?.drop(); lens.drop(); const r = { parts: parts.map(p => p.list.filter((_, j) => keep[p.at + j + 1])), crowns: crowns.map((_, i) => i).filter(i => keep[c0 + i + 1]), best: crowns.map((_, i) => best[c0 + i + 1]), land };
  log(viewer, '拍了', all.length, '個方向，留下', r.parts.map(l => l.length).join('+'), '個三角形，', r.crowns.length, '棵樹，地形', land.length, '，補洞', back); return r;
}

/* ---------- 每個組合的規則 ---------- */
const mid = (P, i) => [(P[i * 9] + P[i * 9 + 3] + P[i * 9 + 6]) / 3, (P[i * 9 + 1] + P[i * 9 + 4] + P[i * 9 + 7]) / 3, (P[i * 9 + 2] + P[i * 9 + 5] + P[i * 9 + 8]) / 3];
const EDGE = { downhill: [88, -213], teaching: [-108, 153] };
/** 三個角都要在可以出現的地方 */
const clear = (viewer, V, i) => { for (let k = 0; k < 3; k++) if (!allowed(viewer, V[i * 9 + k * 3], V[i * 9 + k * 3 + 2])) return false; return true; };
function rule(viewer, src, V) {
  const { id, pos: P, flag, tag, names } = src, bridge = EDGE[viewer], close = i => bridge && Math.hypot(V[i * 9] - bridge[0], V[i * 9 + 2] - bridge[1]);
  const lineOk = i => flag[i] !== FLAG.line || (bridge && close(i) < 58);
  if (id === 'downhill') {
    const wet = names.findIndex(n => n.includes('景美溪與指南溪'));
    return i => { if (!lineOk(i)) return false; const [x, y, z] = mid(P, i); if (Math.abs(x) > 262 && viewer === 'dorm' || x > 262 || x < -270 || z > 78 || y < -0.7) return false;
      if (tag[i] === wet && (viewer === 'teaching' ? (x > 62 && z < -54) || (x > 203 && z < -54) : z < -54)) return false;
      if (z < -194.4 && viewer === 'dorm') return false; if (Math.abs(x - 88) < 7.2 && z < -191.4) return false;   // 渡賢橋由 bridgeJoin 接
      if (viewer === 'teaching' && x > 62.4 && x < 206 && z < -196.6) return false;
      return clear(viewer, V, i); };
  }
  if (id === 'teaching') {
    const river = names.findIndex(n => n.startsWith('溪流')); void river;
    return i => { if (!lineOk(i)) return false; const [x, y, z] = mid(P, i); if (viewer === 'downhill') { if (tag[i] === river || V[i * 9 + 1] < 0.02 && V[i * 9 + 4] < 0.02 && V[i * 9 + 7] < 0.02) return false; const [mx, , mz] = toSource('teaching', 'dorm', [x, y, z]); if (dormBlock(mx, mz, -2) || Math.hypot(x + 99.2, z - 134.8) < 2.3) return false; }
      if (viewer === 'dorm' && x > 40 && y < -20) return false; if (viewer === 'dorm') { const v = mid(V, i); if (replaced(names[tag[i]], v[0], v[2])) return false; }   // 圍欄外重複的那一截路，由 seam.js 的接合路段代替
      return clear(viewer, V, i); };
  }
  // 宿舍：只要樓和樓邊的東西。平臺的地面、道路、擋土牆由 ground.js 的地形代替，留著會變成被方框切斷的碎片
  const base = names.map(n => /山坡與草地|環山道路|道路標線|灰盒\/擋土牆|階梯與休息平台/.test(n));
  return i => { if (!lineOk(i) || base[tag[i]]) return false; const [x, y, z] = mid(P, i), b = dormBlock(x, z, 1.5); if (!b) return false; const g = dormH(x, z); const top = Math.max(P[i * 9 + 1], P[i * 9 + 4], P[i * 9 + 7]); if (top < 11.5 || (top < g + 0.5 && top - Math.min(P[i * 9 + 1], P[i * 9 + 4], P[i * 9 + 7]) < 0.4)) return false; return clear(viewer, V, i); };
}
const place = (viewer, source, P, lift) => { const { at, turn } = PLACE[viewer][source], k = turn ? -1 : 1, V = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { V[i] = P[i] * k + at[0]; V[i + 1] = P[i + 1] + at[1] + (lift ? lift[i / 3] : 0); V[i + 2] = P[i + 2] * k + at[2]; } return V; };

/** 小零件的門檻：鋪面、路面、地坪不能缺塊，露出一點就留；其他要露出一定大小 */
const WHOLE = /廣場鋪面|步道|道路|標線|鋪面|外圍道路|溪|草地|河濱公園|屋頂/;
const joined = (a, ...b) => { const n = a.n + b.reduce((s, x) => s + x.n, 0), r = { ...a, n, pos: new Float32Array(n * 9), col: new Uint8Array(n * 3), flag: new Uint8Array(n), tag: new Uint16Array(n), names: [...a.names, '接縫'] }; let o = 0; for (const x of [a, ...b]) { r.pos.set(x.pos, o * 9); r.col.set(x.col, o * 3); r.flag.set(x.flag, o); if (x.tag) r.tag.set(x.tag, o); else r.tag.fill(r.names.length - 1, o, o + x.n); if (x !== a) (r.extra ||= []).push([o, o + x.n, x.viewers]); o += x.n; } return r; };

/* ---------- 地形 ---------- */
const dist = (x, z, a, b) => Math.hypot(x - a, z - b);
export function grounds() {
  const D = terrainMesh({ x0: -24, z0: -704, size: 512, n: 256, color: PAINT.downhill,
    f: (x, z) => { const [tx, , tz] = toSource('downhill', 'teaching', [x, 0, z]); return downhillGround(x, z) - (tx > -134 && tx < 218 && tz > -148 && tz < 150 ? sink(tx, tz) : 0); },
    tol: (x, z) => 0.22 + 0.0052 * Math.max(0, dist(x, z, 88, -215) - 20), keep: (a, b, c) => Math.max(a[1], b[1], c[1]) > -0.05 && !outsideSouth(a, b, c) });
  const T = terrainMesh({ x0: -469, z0: -470, size: 1024, n: 512, color: PAINT.teaching, f: teachingGround,
    tol: (x, z) => { const d = Math.max(0, Math.hypot(Math.max(-134 - x, 0, x - 220), Math.max(-148 - z, 0, z - 150)) - 6); return Math.min(tight('teaching', x, z) ? 0.12 : 9, wet(x, z) ? Math.min(0.95, 0.24 + 0.007 * d) : 9, (x < -225 ? 1.8 : 0.26) + 0.014 * d); }, keep: (a, b, c) => ![a, b, c].every(p => p[0] > -124 && p[0] < 210 && p[2] > -138 && p[2] < 140) });
  const M = terrainMesh({ x0: -400, z0: -980, size: 1024, n: 512, color: PAINT.dorm, f: (x, z) => { const [tx, , tz] = toSource('dorm', 'teaching', [x, 0, z]); return dormGround(x, z) - (tx > -134 && tx < 218 && tz > -148 && tz < 150 ? sink(tx, tz) : 0); },
    tol: (x, z) => { const [tx, , tz] = toSource('dorm', 'teaching', [x, 0, z]); return Math.min(tight('dorm', x, z) ? 0.12 : 9, wet(tx, tz) ? 0.95 : 9, 0.32 + 0.014 * Math.max(0, Math.hypot(Math.max(-120 - x, 0, x - 120), Math.max(-95 - z, 0, z - 100)) - 6)); }, keep: (a, b, c) => [a, b, c].some(p => p[2] < -90 || p[0] > 116) && ![a, b, c].every(p => p[0] < 122 && p[2] > -97) });
  for (const [k, g] of Object.entries({ D, T, M })) log('地形', k, g.idx.length / 3, '個三角形'); return { downhill: D, teaching: T, dorm: M };
}
/** 山下往南的地形只鋪到真的跟原本遠山不一樣的地方 */
const outsideSouth = (...p) => p.every(([x, y, z]) => Math.abs(y - Math.max(0, slopeAt(x, z))) < 0.05);

/* ---------- 全部 ---------- */
export async function bake({ draft = false, only = null } = {}) {
  openAll(); markTrees(); const S = Object.fromEntries(SOURCES.map(s => [s, flatten(s)])), G = grounds(), out = { sources: {}, grounds: {}, log: {} };
  // 補的零件
  const join = Object.assign(sketch('teaching', 'downhill', bridgeJoin), { viewers: ['teaching'] }), riv = Object.assign(sketch('teaching', 'downhill', k => outerRivers(k)), { viewers: ['teaching', 'dorm'] });
  S.downhill = joined(S.downhill, join, riv); S.teaching = joined(S.teaching, Object.assign(sketch('downhill', 'teaching', roadJoin), { viewers: ['downhill'] }));
  const tuft = v => (x, y, z) => '#' + PAINT[v](x, y, z, 0.1).getHexString();   // 路邊草坡的顏色跟旁邊的地形一樣
  S.teaching = joined(S.teaching, Object.assign(sketch('dorm', 'teaching', k => seam('dorm', k, tuft('dorm'), (x, z) => { const [tx, , tz] = toSource('dorm', 'teaching', [x, 0, z]); return dormGround(x, z) - sink(tx, tz); })), { viewers: ['dorm'] })); S.dorm = joined(S.dorm, Object.assign(sketch('teaching', 'dorm', k => seam('teaching', k, tuft('teaching'))), { viewers: ['teaching'] }));
  // 宿舍各群往上抬
  const lift = new Float32Array(S.dorm.n * 3); for (let i = 0; i < S.dorm.n; i++) { const [x, , z] = mid(S.dorm.pos, i), b = i >= S.dorm.extra[0][0] ? null : dormBlock(x, z, 1.5); if (b) lift.fill(b.lift, i * 3, i * 3 + 3); }
  for (let i = 0; i < lift.length; i++) S.dorm.pos[i * 3 + 1] += lift[i];
  const keep = Object.fromEntries(SOURCES.map(s => [s, new Uint8Array(S[s].n)])), C = Object.fromEntries(SOURCES.map(s => [s, crownsOf(s)])), CK = Object.fromEntries(SOURCES.map(s => [s, new Uint8Array(C[s].length)]));
  for (const c of C.dorm) { const b = dormBlock(c[0], c[2], 4); c[7] = b ? b.lift : -99; if (b) c[1] += b.lift; }
  for (const viewer of Object.keys(VIEWERS)) {
    if (only && viewer !== only) continue; const g = G[viewer], parts = [], crowns = [];
    for (const [bit, s] of VIEWERS[viewer].entries()) {
      void bit; const src = S[s], V = place(viewer, s, src.pos), ok = rule(viewer, src, V), whole = src.names.map(n => WHOLE.test(n)), list = [];
      for (let i = 0; i < src.n; i++) { const x = src.extra?.find(e => i >= e[0] && i < e[1]); if (x ? x[2].includes(viewer) : ok(i)) list.push(i); }
      parts.push({ source: s, view: V, list, need: i => (src.extra?.some(e => i >= e[0] && i < e[1]) ? 0.4 : whole[src.tag[i]] ? 0.9 : src.flag[i] === FLAG.line ? 5 : 4) });
      // 樹：放到看的人的座標、貼在新的地形上
      C[s].forEach((c, i) => {
        const v = toViewer(viewer, s, c), f = GROUND[viewer]; if (!allowed(viewer, v[0], v[2]) || c[7] === -99 || c[4] < 1.2) return;
        if (s === 'downhill' && (c[0] > 62 && c[2] < -192 && viewer === 'teaching' || viewer === 'dorm' && c[2] < -190 || Math.abs(c[0] - 88) < 9 && c[2] < -186)) return;
        if (s === 'teaching') { const [mx, , mz] = toSource('teaching', 'dorm', c); if (viewer === 'downhill' && dormBlock(mx, mz, 3)) return; }
        if (!crownOk(viewer, v[0], v[2], c[3]) || (viewer === 'dorm' && s === 'teaching' && c[6] && loneTree(v[0], v[2]))) return;   // 接合路段上不種樹
        if (viewer === 'dorm' && Math.hypot(Math.max(-120 - v[0], 0, v[0] - 120), Math.max(-95 - v[2], 0, v[2] - 100)) < 6 || viewer === 'dorm' && v[0] < 26 && v[2] > -132) return;   // 圍籬邊留一點空；北邊西段留給台北市景
        const h = f(v[0], v[2]), base = s === 'dorm' ? v[1] : s === 'downhill' ? h + c[1] : c[6] ? v[1] : seat(f, v[0], v[2], c[3] * 0.8); if (viewer === 'downhill' && h < -0.4) return; crowns.push({ source: s, i, need: c[6] ? 14 : 26, view: [v[0], base, v[2], c[3], c[6] || s !== 'teaching' ? c[4] : Math.max(h - base + c[3] * 1.3, Math.min(h - base + c[3] * 1.9, v[1] + c[4] - base)), c[5], c[6]] });
      });
    }
    scatter(viewer).forEach(v => { if (crownOk(viewer, v[0], v[2], v[3])) crowns.push({ source: VIEWERS[viewer][0], i: -1, need: 26, view: v }); });
    for (const [x, z, r, c, road] of GROVES[viewer]) { const h = GROUND[viewer](x, z); crowns.push({ source: VIEWERS[viewer][0], i: -1, need: 8, view: road ? [x, h + 2.4, z, r, r * 1.8, c, 2.7] : [x, h - 0.4, z, r, r * 1.9, c, 0] }); }
    for (let i = crowns.length - 1; i >= 0; i--) { const c = crowns[i], v = c.view; c.max = fit(viewer, v[0], v[2], v[3] * 1.65); if (c.max) v[3] = Math.min(v[3], c.max); else crowns.splice(i, 1); }
    const r = judge(viewer, parts, crowns, g, draft); parts.forEach((p, j) => { const bit = 1 << (viewerBit(p.source, viewer)); for (const i of r.parts[j]) keep[p.source][i] |= bit; });
    // 樹太密的地方抽掉，旁邊的長大一點補上
    const spots = eyesOf(viewer, draft).ground, reach = v => { let d = 1e9; for (const e of spots) d = Math.min(d, (e[0] - v[0]) ** 2 + (e[2] - v[2]) ** 2); return Math.sqrt(d); };
    for (const i of r.crowns) crowns[i].far = reach(crowns[i].view);
    const order = r.crowns.sort((a, b) => r.best[b] - r.best[a] || a - b), done = []; for (const i of order) { const c = crowns[i], v = c.view, q = done.find(d => Math.hypot(d.view[0] - v[0], d.view[2] - v[2]) < (v[6] ? 1.5 : (d.view[3] + v[3]) * (viewer === 'dorm' ? 0.76 + 0.5 * ease(40, 170, c.far) : 0.68 + 0.42 * ease(70, 190, c.far))) && !d.view[6] === !v[6]); if (q) { q.view[3] = Math.min(q.max, q.r0 * (q.far < CLOSE[viewer] ? 1.1 : 1.3 + 0.3 * ease(60, 180, q.far)), q.view[3] * 1.08); continue; } c.r0 = v[3]; done.push(c); }
    // 玩家走得很近的樹：長成一顆圓冠加一段樹幹，跟教學區裡的樹一樣
    for (const c of done) if (c.far < CLOSE[viewer] && !c.view[6]) { const v = c.view, g = GROUND[viewer](v[0], v[2]), up = v[3] * 0.5; v[1] = g + up; v[4] = v[3] * 1.85; v[6] = up + 0.5; }
    out.crowns = { ...out.crowns, [viewer]: done.map(c => [c.source, ...c.view.map(x => +x.toFixed(3)), c.far < CLOSE[viewer] ? 1 : 0]) };
    // 地形
    const map = new Map(), t = { pos: [], nor: [], col: [], idx: [] }; for (const k of r.land) for (let q = 0; q < 3; q++) { const v = g.idx[k * 3 + q]; if (!map.has(v)) { map.set(v, t.pos.length / 3); for (let e = 0; e < 3; e++) { t.pos.push(g.pos[v * 3 + e]); t.nor.push(g.nor[v * 3 + e]); t.col.push(byte(g.col[v * 3 + e])); } } t.idx.push(map.get(v)); } out.grounds[viewer] = { pos: pack(new Float32Array(t.pos)), nor: pack(new Float32Array(t.nor)), col: pack(new Uint8Array(t.col)), idx: pack(new Uint32Array(t.idx)) };
    await new Promise(r => setTimeout(r, 0));
  }
  for (const s of SOURCES) { const src = S[s], ids = []; for (let i = 0; i < src.n; i++) if (keep[s][i]) ids.push(i); const P = new Float32Array(ids.length * 9), K = new Uint8Array(ids.length * 3), F = new Uint8Array(ids.length), B = new Uint8Array(ids.length), Tg = new Uint16Array(ids.length); ids.forEach((i, j) => { P.set(src.pos.subarray(i * 9, i * 9 + 9), j * 9); K.set(src.col.subarray(i * 3, i * 3 + 3), j * 3); F[j] = src.flag[i]; B[j] = keep[s][i]; Tg[j] = src.tag[i]; }); out.sources[s] = { n: ids.length, pos: pack(P), col: pack(K), flag: pack(F), bits: pack(B), tag: pack(Tg), names: src.names, viewers: viewersOf(s) }; log(s, '輸出', ids.length); }
  out.leaf = LEAF; return out;
}
/** 看的人站的位置（減面時算距離用），隔幾個取一個就夠 */
export const eyeList = draft => Object.fromEntries(Object.keys(VIEWERS).map(v => { const { ground, air } = eyesOf(v, draft); return [v, [...ground, ...air].map(e => e.map(x => +x.toFixed(1)))]; }));
export const viewersOf = s => Object.keys(VIEWERS).filter(v => VIEWERS[v].includes(s));
const CLOSE = { downhill: 52, teaching: 46, dorm: 30 };   // 幾公尺內的樹畫細一點
const viewerBit = (s, v) => viewersOf(s).indexOf(v);
function pack(a) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }
