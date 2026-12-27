/**
 * 今天校園裡真的有的東西，照原本的模型縮小一份：八角亭（buildings/octagon-pavilion）、精神堡壘（buildings/uphill-teaching/scenery.js 的 monument）、
 * 木校牌。形狀、顏色跟原本一樣，今昔滑過去才接得起來；原本的模型改了，這裡要一起改。
 */
import * as THREE from 'three';
import { C, dice, label, piece } from './bits.js';

/** 八角亭，中心在 (X, Z)，入口朝 +z。hedge：四周今天的矮樹籬 */
export function pavilion(k, X = 41.5, Z = -149.5, { hedge = false } = {}) {
  const P = 3, FLOOR = 0.4, COL = 1.9, COL_H = 2.9, ROOF = 3.9, RISE = 0.55, W = '!#f2f1ec', DARK = '!#4f565c', top = FLOOR + COL_H;
  piece(k, X, 0, Z, 0, h => {
    h.box(0, 0.2, 0, P * 2, FLOOR, P * 2, '!#b9b6ae', 0.02); h.box(0, FLOOR + 0.01, 0, P * 2 - 0.3, 0.02, P * 2 - 0.3, '!#7a7f84', 0); h.box(0, 0.1, P + 0.35, 3.2, 0.2, 0.7, '!#b9b6ae', 0.015);
    for (const [x, z, w, d] of [[0, -P + 0.15, P * 2 - 0.4, 0.3], [-P + 0.15, 0, 0.3, P * 2 - 0.4], [P - 0.15, 0, 0.3, P * 2 - 0.4], [-2.1, P - 0.15, 1.4, 0.3], [2.1, P - 0.15, 1.4, 0.3]]) h.box(x, FLOOR + 0.25, z, w, 0.5, d, DARK, 0.02);
    for (const a of [-1, 1]) for (const b of [-1, 1]) h.cyl(a * COL, FLOOR + (COL_H + 0.2) / 2, b * COL, 0.2, 0.2, COL_H + 0.2, W, 0, 12); h.box(0, top + 0.62, 0, ROOF * 2, 0.14, ROOF * 2, W, 0);
    if (hedge) { const G = P + 1; [[0, -G, G * 2 + 0.9, 0.9], [-G, 0, 0.9, G * 2 + 0.9], [G, 0, 0.9, G * 2 + 0.9], [-(G + 2) / 2 - 0.2, G, G - 1.6, 0.9], [(G + 2) / 2 + 0.2, G, G - 1.6, 0.9]].forEach(([x, z, w, d], i) => h.box(x, 0.4, z, w, 0.8, d, i % 2 ? '!#8dbb4c' : '!#7fb045', 0.04)); }
  });
  /* 屋頂底面的八個折面，不受光（跟原本一樣用平面材質） */
  const O = [0, 0, 0], M = [[0, ROOF], [ROOF, 0], [0, -ROOF], [-ROOF, 0]].map(([x, z]) => [x, RISE, z]), Q = [[1, 1], [1, -1], [-1, -1], [-1, 1]], pillar = Q.map(([x, z]) => [x * COL, 0, z * COL]), corner = Q.map(([x, z]) => [x * ROOF, RISE, z * ROOF]), pos = [], col = [], c = new THREE.Color(), A = new THREE.Vector3(), B = new THREE.Vector3();
  const tri = (p, q, r, y) => { A.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); B.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]); for (const n of A.cross(B).y > 0 ? [p, r, q] : [p, q, r]) { pos.push(n[0], n[1] - y, n[2]); col.push(c.r, c.g, c.b); } }, face = (hex, [p, q, r, s], y = 0) => { c.set(hex); tri(p, q, s, y); tri(q, r, s, y); };
  corner.forEach((v, i) => face('#f6f3ea', [M[i], v, M[(i + 1) % 4], pillar[i]])); M.forEach((m, i) => face(i % 2 ? '#ede8dc' : '#e4dccb', [O, pillar[(i + 3) % 4], m, pillar[i]]));
  const fold = (p, q) => { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) / 0.025, x = -dz / l, z = dx / l; face('#c3b9a4', [[p[0] + x, p[1], p[2] + z], [q[0] + x, q[1], q[2] + z], [q[0] - x, q[1], q[2] - z], [p[0] - x, p[1], p[2] - z]], 0.008); }; pillar.forEach((p, i) => { fold(O, p); fold(p, M[i]); fold(p, M[(i + 1) % 4]); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.userData.own = true; const m = new THREE.Mesh(g, k.basic({ vertexColors: true, side: THREE.DoubleSide })); m.position.set(X, top, Z); k.root.add(m);
}

/** 精神堡壘：兩座對望的拱。y 是地面高度；stone：中間立一塊大理石碑（來源說有，今天的遊戲模型沒做） */
export const MEMORIAL = { x: -42.6, y: 16.95, z: 13.6, turn: 0.594 };   // 山上教學區的世界座標；自己的 +z 朝著看的人
export function memorial(k, { x = 0, y = 0, z = 0, turn = 0, stone = false, base = true } = {}) {
  return piece(k, x, y, z, turn, h => { for (const s of [-1, 1]) { h.box(1.45 * s, 2.3, 0, 1.4, 5, 1.7, '!#b4afa3', 0.07); h.box(1.05 * s, 4.35, 0, 1.5, 0.95, 1.5, '!#c1bcb0', 0.06); for (let i = 0; i < 5; i++) h.box(1.45 * s, 0.6 + i * 0.9, 0, 1.43, 0.05, 1.73, '!#99948a', 0); } if (base) h.box(0, 0.05, 0, 6, 0.5, 4, '!#8f8b82', 0.05); if (stone) { h.box(0, 1.25, 0, 0.62, 1.9, 0.24, C.white, 0.025); h.box(0, 0.36, 0, 0.9, 0.24, 0.5, C.stone2, 0.02); for (let i = 0; i < 4; i++) h.face(0, 1.75 - i * 0.3, 0.125, 0.36, 0.035, '#a39d90'); } });
}

/** 山上那種圓圓的樹（buildings/uphill-teaching/plants.js），y 是地面高度 */
export function roundTree(k, x, y, z, s = 1, col = '#5d9450', turn = 0) { return piece(k, x, y, z, turn, h => { h.cyl(0, 2.3 * s, 0, 0.2 * s, 0.13 * s, 4.7 * s, '!#7a5a44', 0, 6); for (const [a, b, c, r] of [[0, 5.6, 0, 2.1], [1.4, 4.9, 0.6, 1.55], [-1.3, 5, -0.8, 1.6]]) h.ball(a * s, b * s, c * s, [r * s, r * 0.92 * s, r * s], '!' + col, 0.07, 9); }); }
/**
 * 百年樓廣場：示意版，只給小照片和圖鑑用（真的玩的時候直接用山上教學區的場景）。放在 MEMORIAL 的位置，回傳 { group, at(右, 前) → 世界座標 }
 */
export function centuryPlaza(k) {
  const M = MEMORIAL, c = Math.cos(M.turn), s = Math.sin(M.turn), at = (r, f) => [M.x + c * r + s * f, M.z - s * r + c * f], R = dice(12);
  const group = k.group(M.x, M.y, M.z, M.turn, () => {
    piece(k, 0, 0, 0, 0, h => {
      h.flat(-30, -0.04, 0, 160, 160, '!#759c55'); h.ground(() => { for (let i = -26; i < 5; i += 1.5) for (let j = -17; j < 13; j += 0.95) { const o = (Math.sin(Math.floor(i / 4.5) * 7.1 + Math.floor(j / 1.9) * 3.7) > 0.45), w = i + 1.5 > 4.6 ? 1 : 1.5; h.flat(i + w / 2, 0.01, j + 0.475, w, 0.95, o ? (R() < 0.5 ? '!#b45f3f' : '!#c26c48') : ['!#8b8885', '!#7d7b79', '!#9a9691', '!#737170'][Math.floor(R() * 4)]); } h.flat(-10, 0.005, -14.5, 33, 5.5, '#c9bda4'); });
      /* 右邊的草坡 */
      h.ground(() => { const Y = (i, j) => { const x = 5 + i * 3.4, z = 16 - j * 4.4; return [x, Math.min(9, Math.max(0, (x - 5) * 0.34 + Math.max(0, -z - 2) * 0.12 * Math.min(1, i / 3)) + (i ? Math.sin(i * 1.7 + j) * 0.25 : 0)), z]; }; for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) h.quad(Y(i, j), Y(i + 1, j), Y(i + 1, j + 1), Y(i, j + 1), ['!#7fa65c', '!#759c55', '!#6b934e'][(i * 2 + j) % 3]); });
      /* 百年樓：四層，紅磚和白帶子一層一層 */
      const RED = '!#b4583e', PALE = '!#e4dccb'; for (const [x, z, w, t] of [[-27, -20.6, 28, 0.26], [6, -24.4, 26, -0.04]]) h.at(x, 0, z, t, () => { h.box(0, 6.4, -4, w, 12.8, 8, RED, 0.06); for (let f = 0; f < 4; f++) { h.box(0, f * 3.2 + 0.32, 0.05, w + 0.1, 0.5, 0.2, PALE, 0.02); h.face(0, f * 3.2 + 1.85, 0.02, w - 1, 1.7, PALE); for (let i = 0; i < w / 2.1 - 1; i++) { const u = -w / 2 + 1.55 + i * 2.1; h.face(u, f * 3.2 + 1.85, 0.03, 1.86, 1.46, (i + f) % 3 ? '!#6f93a6' : '!#8fb9bf'); h.face(u, f * 3.2 + 1.85, 0.04, 0.08, 1.46, PALE); } } h.box(0, 12.95, -4, w + 0.4, 0.34, 8.4, PALE, 0.05); });
      h.at(-9.6, 0, -21.6, 0.12, () => { h.box(0, 6.6, -2, 7.4, 13.2, 6, PALE, 0.06); for (let f = 0; f < 4; f++) for (const u of [-2, 0, 2]) h.face(u, 5 + f * 2.05, 1.02, 1.5, 1.86, '!#5f8296'); h.face(0, 2.2, 1.02, 5.6, 3, '!#4c6675'); for (const u of [-3, -1, 1, 3]) h.box(u, 6.4, 1.3, 0.42, 12.8, 0.5, PALE, 0.03); h.box(0, 4, 1.8, 7.8, 0.3, 2, PALE, 0.03); h.box(0, 13.9, 0.6, 5.2, 1.5, 0.3, PALE, 0.04); for (let i = 0; i < 6; i++) h.box(0, 0.16 + i * 0.2, 5.2 - i * 0.5, 6.4, 0.24, 0.55, '!#d8d2c4', 0.012); });
      for (const [x, z, t] of [[-6, 4.2, 0.1], [-13, -3, 0.3]]) h.at(x, 0, z, t, () => { h.box(0, 0.42, 0, 2.6, 0.16, 0.8, '#cfc9bb', 0.03); for (const q of [-0.9, 0.9]) h.box(q, 0.17, 0, 0.3, 0.36, 0.56, '#a9a498', 0.02); });
    });
    for (const [x, y, z, r, col] of [[-15, 0, -9, 1.15, '#6fa55a'], [-21, 0, -2, 1.2, '#7dad60'], [2.6, 0.3, -9.4, 1.0, '#8fae52'], [6.4, 0.7, -3.4, 0.98, '#e08a3c'], [11.6, 2.3, -5.4, 1.15, '#5d9450'], [15.6, 3.6, 2, 1.15, '#4e8549'], [19, 5.4, -10, 1.2, '#6fa55a'], [-27, 0, -10, 1.3, '#5d9450']]) roundTree(k, x, y, z, r, col, x);
    piece(k, 0, 0, 0, 0, h => h.ground(() => { for (let i = 0; i < 74; i++) { const u = i / 73, q = R(); h.ball(-62 + u * 130, 8 + Math.sin(u * 7) * 3 + q * 8, -46 - q * 14, [5 + R() * 3, 4 + R() * 2, 5], ['!#46803f', '!#548f49', '!#3f7440', '!#639d50', '!#5f9a52'][i % 5], 0, 6); } }));
  }); const name = label(k, '百年樓', -9.5, 13.9, -20.8, 4.2, 1.3, { turn: 0.12, font: '"Noto Serif TC","Songti TC",serif' }); group.add(name); return { group, at };
}
/** 木校牌：178 公分高的木板，直書六個字。原點在正面朝 +z 的板子正中央；wide 是寬度 */
export function plaque(k, x, y, z, turn = 0, { H = 1.78, wide = 0.46, rope = false } = {}) {
  const g = piece(k, x, y, z, turn, h => { h.box(0, 0, 0, wide, H, 0.07, '#98693f', 0.018); if (rope) { h.rod([-wide * 0.3, H / 2 - 0.05, 0.02], [0, H / 2 + 0.24, 0], 0.014, C.white, 0, 4); h.rod([wide * 0.3, H / 2 - 0.05, 0.02], [0, H / 2 + 0.24, 0], 0.014, C.white, 0, 4); } });
  const W = 256, HT = 960, tex = k.canvasTex(W, HT, c => { const R = dice(47); c.fillStyle = '#a5764a'; c.fillRect(0, 0, W, HT); for (let i = 0; i < 34; i++) { c.strokeStyle = i % 3 ? 'rgba(122,82,44,.42)' : 'rgba(198,154,104,.5)'; c.lineWidth = 1.5 + R() * 4; const u = R() * W; c.beginPath(); c.moveTo(u, 0); c.bezierCurveTo(u + (R() - 0.5) * 34, HT * 0.3, u + (R() - 0.5) * 34, HT * 0.7, u + (R() - 0.5) * 16, HT); c.stroke(); } for (const [a, b, r] of [[52, 610, 11], [206, 250, 9]]) { c.strokeStyle = 'rgba(105,68,36,.75)'; c.lineWidth = 4; for (let i = 1; i < 4; i++) { c.beginPath(); c.ellipse(a, b, r * i * 0.62, r * i, 0, 0, 7); c.stroke(); } } c.fillStyle = '#2b211d'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 142px "Noto Serif TC","Songti TC",serif'; [...'國立政治大學'].forEach((t, i) => c.fillText(t, W / 2, 98 + i * 153)); });
  const geo = new THREE.PlaneGeometry(wide - 0.02, H - 0.02); geo.userData.own = true; const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ map: tex, gradientMap: k.GRAD })); m.position.z = 0.037; m.receiveShadow = true; m.name = '木校牌的字'; g.add(m); return g;
}
