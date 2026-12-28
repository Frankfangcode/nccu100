/** 風雨走廊：小磚方柱、混凝土橫梁、白色內梁、鋼管扶手，靠山側一整排紅框墨綠絨布的海報欄。 */
import * as THREE from 'three';
import { basic, canvasTex } from '../../../render/kit.js';
import { scene } from '../../../core/engine.js';
import { circC, obbC } from '../../../core/collision.js';
import { Batch, wall } from './batch.js';
import { PATHS } from './layout.js';
import { along, heightAt, onLine } from './terrain.js';
import { PosterSet, fillBoard } from './posters.js';
import { rng, roadById, side } from './ground.js';

const TILE = '#e2d9c6', GROUT = '#a89f90', BEAM = '#a9a498', WHITE = '#efece3', RED = '#b8362c', FELT = '#23493a', STEEL = '#8f979c', H = 2.75;
const LOOP = new THREE.TorusGeometry(0.25, 0.035, 5, 8, Math.PI).rotateZ(-Math.PI / 2);
const at = (pts, s) => { let i = 1; while (i < pts.length - 1 && pts[i].s < s) i++; const a = pts[i - 1], b = pts[i], t = Math.min(1, Math.max(0, (s - a.s) / (b.s - a.s))), k = (u, v) => u + (v - u) * t; const tx = k(a.tx, b.tx), tz = k(a.tz, b.tz), l = Math.hypot(tx, tz); return { x: k(a.x, b.x), z: k(a.z, b.z), y: k(a.y, b.y), tx: tx / l, tz: tz / l, s }; };

/** 一段走廊：中心離路中心線 off，寬 w，每 step 公尺一間。board：-1 左邊有海報欄 */
function run(b, set, R, pts, { off, w, s0, s1, step = 3.1, board = -1, rail = 1 }) {
  const n = Math.max(1, Math.round((s1 - s0) / step)), P = Array.from({ length: n + 1 }, (_, i) => at(pts, s0 + (s1 - s0) * i / n)), L = off - w / 2, Q = off + w / 2;
  const spot = [];
  P.forEach((p, i) => {
    const t = [p.tx, p.tz];
    for (const o of [L, Q]) { const [x, z] = side(p, o), y = heightAt(x, z); b.box([x, y + H / 2 - 0.15, z], t, 0.42, H + 0.3, 0.42, TILE, 0.04); circC(x, z, 0.32);
      for (let k = 0; k < 13; k++) b.box([x, y + 0.26 + k * 0.19, z], t, 0.434, 0.016, 0.434, GROUT, 0); for (const q of [-0.105, 0, 0.105]) { b.box([x + p.tx * q, y + 1.35, z + p.tz * q], t, 0.014, 2.4, 0.432, GROUT, 0); b.box([x - p.tz * q, y + 1.35, z + p.tx * q], t, 0.432, 2.4, 0.014, GROUT, 0); }
      b.box([x, y + 0.08, z], t, 0.52, 0.3, 0.52, BEAM, 0);
      // 柱子上也貼幾張
      for (const s of [1, -1]) if (R() < 0.8) { const c = [x + p.tx * 0.222 * s, z + p.tz * 0.222 * s], w = { P: (u, d) => [c[0] + p.tz * u * s + p.tx * d * s, c[1] - p.tx * u * s + p.tz * d * s] }; const m = 1 + Math.floor(R() * 3); for (let k = 0; k < m; k++) set.add(w, (R() - 0.5) * 0.08, y + 1.05 + k * 0.4, 0.004 + R() * 0.006, 0.34, Math.floor(R() * 48), (R() - 0.5) * 0.14); } }
    // 橫梁
    const a = side(p, L - 0.3), c = side(p, Q + 0.3), y = p.y + H; b.beam([a[0], y - 0.02, a[1]], [c[0], y - 0.02, c[1]], 0.34, 0.34, WHITE, 0.03);
    if (i === n) return;
    const q = P[i + 1];
    for (const [o, wd, hh, dy, col] of [[L, 0.3, 0.34, 0.24, BEAM], [Q, 0.3, 0.34, 0.24, BEAM]]) { const u = side(p, o), v = side(q, o); b.beam([u[0], p.y + H + dy, u[1]], [v[0], q.y + H + dy, v[1]], wd, hh, col, 0.03); }
    // 屋頂板（微微出簷，上緣有青苔和水漬）
    { const u = side(p, off), v = side(q, off); b.beam([u[0], p.y + H + 0.48, u[1]], [v[0], q.y + H + 0.48, v[1]], w + 1, 0.16, '#b9b4a6', 0.05); b.beam([u[0], p.y + H + 0.57, u[1]], [v[0], q.y + H + 0.57, v[1]], w + 0.7, 0.03, i % 3 ? '#8f9a78' : '#9aa587', 0); }
    // 中間兩道白色縱梁
    for (const o of [off - 0.5, off + 0.5]) { const u = side(p, o), v = side(q, o); b.beam([u[0], p.y + H - 0.02, u[1]], [v[0], q.y + H - 0.02, v[1]], 0.12, 0.18, WHITE, 0); }
    // 磨石子地坪
    for (let k = 0; k < 2; k++) { const A = at(pts, p.s + (q.s - p.s) * k / 2), B = at(pts, p.s + (q.s - p.s) * (k + 1) / 2), u = side(A, off), v = side(B, off); b.beam([u[0], A.y + 0.0, u[1]], [v[0], B.y + 0.0, v[1]], w + 0.5, 0.16, (i + k) % 2 ? '#b7b5ae' : '#aeaca5', 0); }
    // 海報欄：紅框、墨綠絨布、上面一條小屋簷
    const mid = side(P[i], off), gap = [mid, side(q, off), side(at(pts, (p.s + q.s) / 2), off)].some(([x, z]) => PATHS.some(k => k.step && onLine(k, -x, -z)[0] < k.hw + 1.4));   // 階梯口：不放海報板和扶手
    if (board && !gap) {
      const o = board < 0 ? L : Q, u = side(p, o), v = side(q, o), A = board < 0 ? u : v, C = board < 0 ? v : u, f0 = wall(b, A, C, true);
      const f = f0, ya = heightAt(...u), yb = heightAt(...v), y0 = Math.max(ya, yb) + 0.62, u0 = 0.3, u1 = f.len - 0.3, y1 = y0 + 1.5;
      const D = board < 0 ? 1 : 1; void D;
      f.box(u0, u1, y0, y1, -0.05, 0.05, FELT, 0); for (const [a0, a1, b0, b1] of [[u0 - 0.07, u1 + 0.07, y1, y1 + 0.09], [u0 - 0.07, u1 + 0.07, y0 - 0.09, y0], [u0 - 0.08, u0, y0, y1], [u1, u1 + 0.08, y0, y1], [(u0 + u1) / 2 - 0.03, (u0 + u1) / 2 + 0.03, y0, y1]]) f.box(a0, a1, b0, b1, -0.08, 0.1, RED, 0.025);
      f.box(u0 + 0.1, u0 + 0.2, y0 - 0.9, y0, -0.05, 0.05, '#6b6f72', 0); f.box(u1 - 0.2, u1 - 0.1, y0 - 0.9, y0, -0.05, 0.05, '#6b6f72', 0);
      fillBoard(set, f, u0, (u0 + u1) / 2 - 0.04, y0 + 0.04, y1 - 0.02, 0.06, R); fillBoard(set, f, (u0 + u1) / 2 + 0.04, u1, y0 + 0.04, y1 - 0.02, 0.06, R);
      const m = f.P(f.len / 2, 0); obbC(m[0], m[1], f.len / 2, 0.22, -Math.atan2(f.t[1], f.t[0])); spot.push([...f.P(f.len / 2, 1), i]);
    }
    // 靠路側的鋼管扶手，每三間留一個開口
    if (rail && !gap && i % 3 !== 1) { const o = board < 0 ? Q : L, u = side(p, o), v = side(q, o); const K = (k, h) => { const c = [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k]; return [c[0], heightAt(...u) + (heightAt(...v) - heightAt(...u)) * k + h, c[1]]; }, a0 = -Math.atan2(v[1] - u[1], v[0] - u[0]); for (const h of [0.45, 0.95]) b.beam(K(0.17, h), K(0.83, h), 0.07, 0.07, STEEL, 0.012);
      for (const [k, e] of [[0.17, Math.PI], [0.83, 0]]) b.geo(LOOP, new THREE.Matrix4().makeRotationY(a0 + e).setPosition(...K(k, 0.7)), STEEL, 0.012);   // 兩端彎成半圓
      for (const k of [1 / 3, 2 / 3]) { const x = u[0] + (v[0] - u[0]) * k, z = u[1] + (v[1] - u[1]) * k; b.box([x, heightAt(x, z) + 0.5, z], t, 0.07, 1, 0.07, STEEL, 0.02); } const m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2], l = Math.hypot(v[0] - u[0], v[1] - u[1]); obbC(m[0], m[1], l / 2, 0.16, -Math.atan2((v[1] - u[1]) / l, (v[0] - u[0]) / l)); }
    // 屋頂也要擋鏡頭
    const o = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(q.x - p.x, q.z - p.z) + 0.6, 0.4, w + 1), basic({})); const c0 = side(p, off), c1 = side(q, off); o.position.set((c0[0] + c1[0]) / 2, (p.y + q.y) / 2 + H + 0.45, (c0[1] + c1[1]) / 2); o.rotation.y = -Math.atan2(p.tz, p.tx); o.visible = false; o.userData.cameraOccluder = true; scene.add(o);
  });
  return { P, spot };
}

export function buildCorridor(set) {
  const b = new Batch(), R = rng(804242), main = along(roadById('環山一道'), 0.5), link = along(PATHS.find(p => p.id === '往道藩樓的走廊'), 0.5);
  const a = run(b, set, R, main, { off: -5.7, w: 2.5, s0: 2.4, s1: 47, board: -1 });
  run(b, set, R, link, { off: 0, w: 2.3, s0: 0.8, s1: link.at(-1).s, step: 2.7, board: -1, rail: 1 });
  // 入口掛牌
  const p = a.P[0], [x, z] = side(p, -5.7), tex = canvasTex(640, 200, g => { g.fillStyle = '#d9772f'; g.fillRect(0, 0, 640, 200); g.strokeStyle = '#fff3dc'; g.lineWidth = 8; g.strokeRect(12, 12, 616, 176); g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 92px "Noto Serif TC","Noto Sans TC",serif'; g.fillText('風雩走廊', 320, 84, 580); g.font = '700 36px "Noto Sans TC",sans-serif'; g.fillText('Fongyu Corridor', 320, 158); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.625), basic({ map: tex })); m.position.set(x - p.tx * 0.22, p.y + H - 0.28, z - p.tz * 0.22); m.rotation.y = Math.atan2(-p.tx, -p.tz); m.name = '風雩走廊掛牌'; m.userData.noOcc = true; scene.add(m);
  b.build('風雨走廊');
  return a.spot;
}

/** 蘑菇頂的海報柱（百年樓廣場） */
export function posterColumn(b, set, x, z, R) {
  const y = heightAt(x, z); b.cyl(x, z, y - 0.2, y + 0.25, 0.62, 0.62, '#8f8c86', 14, 0.04); b.cyl(x, z, y + 0.25, y + 2.45, 0.5, 0.5, '#c2c6c6', 14, 0.05); b.cyl(x, z, y + 2.45, y + 2.62, 0.62, 0.62, '#3f7a5a', 14, 0.03); b.cyl(x, z, y + 2.62, y + 3.05, 1.35, 0.12, '#4d9069', 16, 0.05, {}); b.cyl(x, z, y + 2.52, y + 2.64, 1.3, 1.36, '#3f7a5a', 16, 0.04);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, w = 0.2, c = [x + Math.cos(a) * 0.515, z + Math.sin(a) * 0.515], t = [-Math.sin(a), Math.cos(a)], f = { P: (u, d) => [c[0] - t[0] * (u - w) + Math.cos(a) * d, c[1] - t[1] * (u - w) + Math.sin(a) * d] }; for (let r = 0; r < 4; r++) if (R() < 0.88) set.add(f, w, y + 0.62 + r * 0.48, 0.02 + R() * 0.01, 0.46, Math.floor(R() * 48), (R() - 0.5) * 0.1); }
  circC(x, z, 0.7);
}
