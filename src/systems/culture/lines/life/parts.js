/**
 * 青春政大共用的模型：擋到鏡頭的大拇指、阿晴、招領攤、宿舍的床和書桌。
 * 小照片（scenes.js）、校園裡的道具（props.js）、示意寢室（room.js）用的是同一份，照片裡的東西才會跟現場一模一樣。
 */
import * as THREE from 'three';
import { basic, canvasTex } from '../../../../render/kit.js';
import { piece } from '../../../../world/past/bits.js';
import { person } from '../../../../world/past/people.js';

export const ROUND = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif', INK = '#2a2c4a';
/** 有字的平面。draw(畫布, 寬, 高) */
export function sheet(k, x, y, z, w, h, px, draw, { turn = 0, tilt = 0, name = '紙', side = THREE.FrontSide } = {}) {
  const H = Math.round(px * h / w), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic({ map: canvasTex(px, H, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, px, H); }), side }));
  m.geometry.userData.own = true; m.name = name; const g = k.group(x, y, z, turn, () => {}); m.rotation.x = tilt; g.add(m); return m;
}

/* ---------- 大拇指 ---------- */
/**
 * 擋在鏡頭右下角的大拇指，貼著 OK 繃。view 是取景 [相機, 看向, 視角]；tip、root 是指尖和指根在畫面上的位置（-1～1，中間是 0），r 是粗細。
 * 只離鏡頭半公尺，其他取景看不到它，所以同一個場景可以放好幾根。
 */
export function thumb(k, view, { tip = [0.5, -0.42], root = [1.35, -1.5], r = 0.3 } = {}) {
  const D = 0.42, a = new THREE.Vector3(...view.slice(0, 3)), f = new THREE.Vector3(...view.slice(3, 6)).sub(a).normalize(), s = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), u = new THREE.Vector3().crossVectors(s, f), H = Math.tan((view[6] || 45) * Math.PI / 360) * D, W = H * 4 / 3;
  const at = ([x, y], d = 0) => a.clone().addScaledVector(f, D + d).addScaledVector(s, x * W).addScaledVector(u, y * H).toArray(), mix = t => [tip[0] + (root[0] - tip[0]) * t, tip[1] + (root[1] - tip[1]) * t], R = r * H, out = H * 0.014;
  piece(k, 0, 0, 0, 0, h => {
    h.limb(at(tip), at(mix(0.42)), R, R * 0.9, '#ffd3bd', out, 16); h.limb(at(mix(0.3)), at(root), R * 0.9, R * 1.12, '#ffd3bd', out, 16);   // 指節的地方細一點，才像大拇指
    h.ball(...at(mix(-0.07), -R * 0.66), R * 0.5, '#ffece2', H * 0.007, 14);   // 指甲
    const p = mix(0.27), q = mix(0.42); h.limb(at(p), at(q), R * 1.0, R * 1.05, '#c98d55', out, 16); h.ball(...at(mix(0.345), -R * 0.72), R * 0.48, '#efc793', 0, 12);   // OK 繃和中間那塊
  });
}

/* ---------- 阿晴 ---------- */
export const QING = { top: '#F0B44C', pants: '#4A5F86', hair: '#3A2A26', style: 'bob' };
export const DAD = { top: '#7d8fa8', pants: '#5a5148', hair: '#6d6a68', style: 'short', glasses: '#3a3d48' };
/** 舉著大紙的阿晴。紙朝她的正面 */
export function holding(k, x, z, turn, act = null) {
  const p = person(k, x, z, { ...QING, turn, pose: 'up', face: 'happy', act }); p.armL.rotation.set(-0.12, 0, -2.75); p.armR.rotation.set(-0.12, 0, 2.75);
  const g = k.group(x, 0, z, turn, () => { piece(k, 0, 1.98, 0.04, 0, h => { h.box(0, 0, -0.012, 1.5, 0.76, 0.014, '#efe9d8', 0.014); for (const s of [-1, 1]) h.rod([s * 0.3, -0.95, 0.02], [s * 0.42, 0.1, -0.03], 0.018, '#b98552', 0.008, 6); }); sheet(k, 0, 1.98, 0.048, 1.46, 0.72, 512, (c, w, h) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9443a'; c.font = `900 104px ${ROUND}`; c.fillText('爸', w * 0.2, h * 0.36); c.fillStyle = INK; c.font = `900 92px ${ROUND}`; c.fillText('我有', w * 0.6, h * 0.32); c.fillText('吃飽！', w * 0.52, h * 0.74); }, { name: '大紙' }); });
  return { p, g };
}

/* ---------- 校園公車 ---------- */
const PINK = '#e88aa6';
/** 公車在山居站前面走的線（宿舍區座標）：沿著 z，從右邊開進來，往左邊開走。half 是車身一半長 */
export const BUS = { z: 8.9, y: 12, half: 3.3 };
/** 公車。車頭朝 +x，原點在車子中間的地上。舊照片和拍照那一關開過來的是同一台 */
export function bus(k) {
  piece(k, 0, 0, 0, 0, h => {
    h.box(0, 1.35, 0, 6.6, 2.1, 2.2, PINK, 0.035); h.box(0, 2.47, 0, 6.4, 0.16, 2.04, '#fff1f4', 0.02); h.box(0, 0.42, 0, 6.5, 0.26, 2.1, '#4a4f5c', 0.02); h.box(0, 0.86, 0, 6.64, 0.14, 2.24, '#fff1f4', 0); h.box(-1.2, 2.66, 0, 1.6, 0.24, 1.3, '#e6e2da', 0.016);
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) h.box(-2.5 + i * 1.22, 1.78, s * 1.105, 1.02, 0.8, 0.03, '#5c7686', 0.012); for (const w of [-2.1, 2]) { h.cyl(w, 0.42, s * 1.02, 0.44, 0.44, 0.24, '#2f3440', 0.02, 16, 0, 0, Math.PI / 2); h.cyl(w, 0.42, s * 1.15, 0.2, 0.2, 0.03, '#b9bec4', 0, 10, 0, 0, Math.PI / 2); } h.ball(-3.31, 0.82, s * 0.86, [0.03, 0.15, 0.13], '#d63a2f', 0.01, 8); h.ball(-3.31, 1.12, s * 0.86, [0.03, 0.1, 0.1], '#f2a03c', 0.01, 8); }
    h.box(-3.31, 1.8, 0, 0.03, 0.82, 1.7, '#5c7686', 0.014); h.box(-3.32, 0.62, 0, 0.03, 0.2, 0.62, '#fffaf0', 0.008); h.box(3.31, 1.72, 0, 0.03, 1.06, 1.9, '#5c7686', 0.014); h.box(-3.36, 0.36, 0, 0.12, 0.16, 2.1, '#6d7280', 0.012);
    for (const [a, b, r] of [[-3.75, 0.36, 0.17], [-4.15, 0.5, 0.24], [-4.7, 0.6, 0.3]]) h.lump(a, b, 0.7, r, '#dfe3e4', a);   // 排氣
  });
  sheet(k, -3.34, 2.32, 0, 1.3, 0.22, 256, (g, w, h) => { g.fillStyle = '#2a2c35'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc24a'; g.font = `900 32px ${ROUND}`; g.fillText('校園公車', w / 2, h / 2); }, { turn: -Math.PI / 2, name: '車牌' });
}

/* ---------- 失物招領攤 ---------- */
const UMB = ['#c9443a', '#3e7fb5', '#6a9a4a', '#8a5aa0', '#e0a03a'];
/** 桌子在原點，攤子的正面朝 -x；阿晴站在 x = 1.2 的地方 */
export function stand(h) {
  h.box(0, 0.42, 0, 0.72, 0.84, 1.9, '#d9843b', 0.022); h.box(0, 0.87, 0, 0.84, 0.07, 2.04, '#fff1d6', 0.02); for (let i = 0; i < 7; i++) h.box(-0.375, 0.74, -0.84 + i * 0.28, 0.02, 0.16, 0.26, i % 2 ? '#fff1d6' : '#c96f2c', 0);
  h.box(0.02, 1.1, 0.42, 0.5, 0.4, 0.62, '#b9854e', 0.018); h.box(0.02, 1.3, 0.42, 0.44, 0.02, 0.56, '#6d4a2c', 0); for (const s of [-1, 1]) h.box(0.02 + s * 0.31, 1.33, 0.42, 0.18, 0.018, 0.6, '#c99a62', 0.01, 0, s * -0.5);   // 紙箱
  h.lathe(0.12, 0.9, -0.36, [[0, 0], [0.075, 0], [0.075, 0.24], [0.03, 0.29], [0.035, 0.34], [0, 0.34]], '#5aa0b8', 0.01, 10); h.lathe(0.1, 0.9, -0.62, [[0, 0], [0.065, 0], [0.065, 0.2], [0, 0.2]], '#d98a94', 0.01, 10);   // 水壺，一個沒有蓋子
  h.ball(-0.16, 0.95, -0.66, [0.075, 0.045, 0.14], '#4a8f86', 0.01, 8); h.box(-0.16, 0.99, -0.6, 0.15, 0.03, 0.06, '#3b766f', 0.006);                                                                                          // 左腳拖鞋
  h.cyl(-0.1, 0.24, 1.36, 0.17, 0.2, 0.48, '#5f7a8a', 0.014, 12); UMB.forEach((c, i) => { const a = i / 5 * 6.283, x = -0.1 + Math.cos(a) * 0.1, z = 1.36 + Math.sin(a) * 0.1, X = -0.1 + Math.cos(a) * 0.24, Z = 1.36 + Math.sin(a) * 0.24; h.rod([x, 0.35, z], [X, 1.02, Z], 0.045, c, 0.01, 7, 0.03); h.rod([X, 1.02, Z], [X * 1.03 + 0.004, 1.16, Z + (Z - 1.36) * 0.2], 0.016, '#6b5140', 0.006, 5); });   // 雨傘桶
}
/** 帳篷，還有掛招牌的木板。跟桌子分開蓋，走近的時候才不會一次蓋太多 */
export function tent(h) {
  for (const [x, z] of [[-0.7, -1.5], [-0.7, 1.5], [2, -1.5], [2, 1.5]]) h.cyl(x, 1.22, z, 0.035, 0.035, 2.44, '#c9ccd0', 0.012, 7);
  h.at(0.65, 2.42, 0, Math.PI / 2, () => { h.gable(0, 0, 0, 3.3, 3, 0.62, '#e8a13c', 0.03); }); for (let i = 0; i < 12; i++) { const z = -1.5 + (i + 0.5) * 0.25; h.box(-0.86, 2.31, z, 0.03, 0.24, 0.24, i % 2 ? '#fff1d6' : '#e8a13c', 0.008); h.box(2.16, 2.31, z, 0.03, 0.24, 0.24, i % 2 ? '#fff1d6' : '#e8a13c', 0.008); }
  h.box(-0.88, 2.66, 0, 0.03, 0.5, 1.98, '#8a6a42', 0.014);
}
const board = (g, w, h, t, o = {}) => { g.fillStyle = o.back || '#24563e'; g.fillRect(0, 0, w, h); g.strokeStyle = o.edge || '#f2c94c'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = o.ink || '#fff8df'; g.font = `900 ${o.size || h * 0.52}px ${ROUND}`; g.fillText(t, w / 2, h * 0.53, w - 44); };
/** 招牌上的字 */
export const standSign = k => sheet(k, -0.905, 2.66, 0, 1.9, 0.44, 512, (g, w, h) => board(g, w, h, '失物招領'), { turn: -Math.PI / 2, name: '招牌' });
export const boxLabel = (k, text, ink) => sheet(k, -0.236, 1.1, 0.42, 0.44, 0.24, 256, (g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = `900 78px ${ROUND}`; g.fillText(text, w / 2, h / 2); }, { turn: -Math.PI / 2, name: '箱子的字' });

/* ---------- 示意寢室 ---------- */
const MET = '#b9bec4', BED = '#e4e4dd', WOOD = '#d3b88d', NIGHT = Math.PI;
/**
 * 一組高架床：上面睡覺，下面是書桌、書櫃、衣櫥，旁邊一支金屬梯。原點在地上，牆在 +x，走道在 -x；書桌在 -z 那一頭，衣櫥和梯子在 +z。
 * o：blanket 棉被、chair 椅子、books 書的顏色、extra(h) 自己的東西
 */
export function loft(h, x, z, turn, o) {
  h.at(x, 0, z, turn, () => {
    for (const sx of [-0.52, 0.52]) for (const sz of [-1.26, 1.26]) h.box(sx, 1.16, sz, 0.075, 2.32, 0.075, BED, 0.014);
    h.box(0, 1.78, 0, 1.1, 0.13, 2.58, BED, 0.018); h.box(0, 1.93, 0, 1, 0.17, 2.46, '#f3efe4', 0.012); h.box(0.01, 2.05, 0.32, 1.03, 0.13, 1.72, o.blanket, 0.014); h.box(0.01, 2.09, -0.5, 1.04, 0.1, 0.2, '#fffaf0', 0.01); h.ball(0.02, 2.09, -0.92, [0.36, 0.1, 0.22], o.pillow || '#fffaf0', 0.014, 10);
    for (const y of [2.16, 2.31]) { h.rod([-0.52, y, -1.26], [-0.52, y, 0.72], 0.02, BED, 0.01, 6); for (const s of [-1, 1]) h.rod([-0.52, y, s * 1.26], [0.52, y, s * 1.26], 0.02, BED, 0.01, 6); }
    h.box(0.08, 0.76, -0.42, 0.92, 0.06, 1.62, WOOD, 0.014); h.box(0.1, 0.37, 0.24, 0.8, 0.72, 0.3, BED, 0.014); for (let i = 0; i < 3; i++) { h.box(-0.31, 0.15 + i * 0.23, 0.24, 0.02, 0.19, 0.25, '#d6d5cc', 0.006); h.box(-0.33, 0.16 + i * 0.23, 0.24, 0.02, 0.025, 0.1, MET, 0); }   // 書桌和抽屜
    h.box(0.4, 1.26, -0.42, 0.26, 0.05, 1.6, WOOD, 0.012); h.box(0.5, 1.2, -0.42, 0.04, 0.8, 1.62, '#dfd9c8', 0); let q = -1.12; for (const [c, w, t] of o.books) { h.box(0.38, 1.29 + t / 2, q + w / 2, 0.18, t, w * 0.9, c, 0.006); q += w; }                                               // 書櫃
    h.box(0.08, 0.88, 0.94, 0.88, 1.76, 0.6, BED, 0.018); h.box(-0.37, 0.88, 0.94, 0.015, 1.62, 0.02, '#a9a89f', 0); for (const s of [-1, 1]) h.box(-0.38, 0.92, 0.94 + s * 0.07, 0.03, 0.18, 0.025, MET, 0.006);                                                                            // 衣櫥
    for (const s of [-1, 1]) h.rod([-0.62, 0, 0.98 + s * 0.2], [-0.56, 2.42, 0.98 + s * 0.2], 0.024, MET, 0.012, 7); for (let i = 0; i < 6; i++) h.rod([-0.613 + i * 0.009, 0.28 + i * 0.32, 0.78], [-0.613 + i * 0.009, 0.28 + i * 0.32, 1.18], 0.02, MET, 0.01, 6);                          // 梯子
    h.at(...(o.seat || [-0.72, 0, -0.5, 0.2]), () => { h.box(0, 0.43, 0, 0.42, 0.06, 0.42, o.chair, 0.012); h.box(-0.2, 0.72, 0, 0.05, 0.42, 0.4, o.chair, 0.012, 0, 0.12); for (const a of [-1, 1]) for (const b of [-1, 1]) h.rod([a * 0.17, 0.41, b * 0.17], [a * 0.2, 0, b * 0.2], 0.018, MET, 0.008, 5); });
    o.extra?.(h);
  });
}
/** 檯燈 */
const lamp = (h, x, z, col, turn = 0) => h.at(x, 0.79, z, turn, () => { h.cyl(0, 0.02, 0, 0.09, 0.08, 0.04, col, 0.01, 12); h.rod([0, 0.03, 0], [0.05, 0.3, 0], 0.014, MET, 0.007, 5); h.rod([0.05, 0.3, 0], [-0.1, 0.42, 0], 0.014, MET, 0.007, 5); h.lathe(-0.14, 0.4, 0, [[0.1, -0.09], [0.05, 0.05], [0, 0.06]], col, 0.01, 12, false, 0, -0.5); h.ball(-0.16, 0.355, 0, 0.045, '#fff1c8', 0, 8); });
const pad = (h, x, z, turn = 0, col = '#8f98a5') => h.at(x, 0.79, z, turn, () => { h.box(0, 0.012, 0, 0.26, 0.02, 0.38, col, 0.006); h.box(0.14, 0.14, 0, 0.018, 0.26, 0.38, col, 0.008, 0, -0.22); h.box(0.126, 0.14, 0, 0.012, 0.21, 0.33, '#8fc3dc', 0, 0, -0.22); });
const mug = (h, x, z, col) => h.lathe(x, 0.79, z, [[0, 0], [0.042, 0], [0.045, 0.1], [0, 0.1]], col, 0.008, 10);
export const ROOM = { x: 3.75, z: 4.1, h: 3.5 };
const U = 3.18;
/** 阿晴的桌子在窗邊右側。desk 是書桌中間、shoes 是梯子底下、cactus 是窗台 */
export const SPOTS = { desk: [U - 0.05, 0.79, -3.0], shoes: [U - 0.88, 0, -1.78], cactus: [-0.35, 1.02, -3.78] };
/** 整間寢室：四張高架床、一扇大窗。inside 只有房間用（天花板、前面那道牆） */
export function dorm(k, inside = false) {
  const { x: X, z: Z, h: H } = ROOM;
  piece(k, 0, 0, 0, 0, h => {
    h.ground(() => { h.quad([-X, 0, Z], [X, 0, Z], [X, 0, -Z], [-X, 0, -Z], '#cfc4ad'); }); for (let i = -7; i <= 7; i++) h.box(i * 0.5, 0.002, 0, 0.014, 0.004, Z * 2, '#b7ab93', 0); for (let i = -8; i <= 8; i++) h.box(0, 0.002, i * 0.5, X * 2, 0.004, 0.014, '#b7ab93', 0);
    const W = '#e6dfcd', WL = '#d9d2bf'; for (const s of [-1, 1]) { h.box(s * (X + 0.1), H / 2, 0, 0.2, H, Z * 2 + 0.4, W, 0); h.box(s * (X - 0.01), 0.08, 0, 0.03, 0.16, Z * 2, WL, 0); }
    // 窗戶那一面：上下左右四塊牆，中間空著
    h.box(-2.72, H / 2, -Z - 0.1, 2.16, H, 0.2, W, 0); h.box(2.72, H / 2, -Z - 0.1, 2.16, H, 0.2, W, 0); h.box(0, 0.48, -Z - 0.1, 3.3, 0.96, 0.2, W, 0); h.box(0, H - 0.32, -Z - 0.1, 3.3, 0.64, 0.2, W, 0);
    h.box(0, 0.99, -Z + 0.14, 3.5, 0.07, 0.42, '#f3efe4', 0.016); for (const y of [1.06, 2.82]) h.box(0, y, -Z - 0.04, 3.3, 0.08, 0.1, '#f6f3ea', 0.012); for (const x of [-1.62, -0.55, 0.55, 1.62]) h.box(x, 1.94, -Z - 0.04, 0.08, 1.8, 0.1, '#f6f3ea', 0.012);
    h.rod([-2, 2.98, -Z + 0.14], [2, 2.98, -Z + 0.14], 0.025, MET, 0.01, 6); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) h.lathe(s * (1.86 - i * 0.12), 1.0, -Z + 0.14, [[0.085, 0], [0.065, 1.96], [0, 1.98]], i % 2 ? '#86b3bd' : '#97c1c9', i ? 0 : 0.012, 8);   // 窗簾
    if (inside) { h.box(-2.35, H / 2, Z + 0.1, 2.9, H, 0.2, W, 0); h.box(2.35, H / 2, Z + 0.1, 2.9, H, 0.2, W, 0); h.box(0, H - 0.6, Z + 0.1, 1.9, 1.2, 0.2, W, 0); h.box(0, 1.15, Z + 0.06, 1.5, 2.3, 0.08, '#b98a5a', 0.02); h.box(0.55, 1.1, Z, 0.06, 0.06, 0.1, MET, 0.01); for (const s of [-1, 1]) h.box(s * 0.82, 1.15, Z, 0.12, 2.34, 0.14, '#f3efe4', 0.014); h.box(0, 2.36, Z, 1.76, 0.12, 0.14, '#f3efe4', 0.014); h.ground(() => h.quad([-X, H, -Z], [X, H, -Z], [X, H, Z], [-X, H, Z], '#f1ecdf')); }
    h.box(0, H - 0.06, -1.7, 1.3, 0.08, 0.24, '#fffdf2', 0.012); h.box(0, H - 0.06, 1.7, 1.3, 0.08, 0.24, '#fffdf2', 0.012);
    // 四個人，四張桌子
    loft(h, U, -2.58, 0, { blanket: '#f2c25e', pillow: '#fff1d6', chair: '#d9843b', seat: [-0.9, 0, -0.38, 0.75], books: [['#c9443a', 0.07, 0.34], ['#3e7fb5', 0.05, 0.3], ['#f2c84b', 0.08, 0.36], ['#6a9a4a', 0.05, 0.28], ['#fff1d6', 0.04, 0.3], ['#8a5aa0', 0.07, 0.33], ['#d98a94', 0.05, 0.27]], extra(e) {
      lamp(e, 0.22, -1.02, '#5a9a74', -0.35); pad(e, 0.1, -0.52, 0.08); mug(e, -0.24, -0.86, '#c9443a'); mug(e, 0.3, -0.12, '#3e7fb5'); mug(e, -0.3, 0.2, '#fff1d6');
      e.box(-0.2, 0.805, -0.2, 0.24, 0.02, 0.32, '#fffaf0', 0.006, 0.35); e.box(-0.17, 0.822, -0.23, 0.24, 0.02, 0.32, '#f3ead2', 0.006, -0.2); e.box(-0.21, 0.838, -0.17, 0.2, 0.02, 0.27, '#f2c84b', 0.006, 0.12); e.ball(-0.3, 0.83, -0.62, 0.05, '#fffaf0', 0.006, 6); e.ball(-0.62, 0.05, -0.98, 0.055, '#fffaf0', 0.006, 6); e.ball(-0.75, 0.05, -1.1, 0.05, '#f3ead2', 0.006, 6);   // 筆記疊成一堆，紙團
      e.box(-0.36, 0.72, 0.02, 0.02, 0.12, 0.1, '#7a9b60', 0.006); e.rod([-0.37, 0.8, 0.02], [-0.37, 0.76, 0.02], 0.008, MET, 0, 4);   // 鑰匙圈
      for (const s of [-1, 1]) { e.ball(-0.9, 0.045, 0.8 + s * 0.085, [0.17, 0.045, 0.075], '#d98a94', 0.01, 10); e.lathe(-0.96, 0.05, 0.8 + s * 0.085, [[0.085, 0], [0.06, 0.055], [0, 0.07]], '#b9606c', 0.008, 10, true, 0, 0, 0, 0.9, 1, 0.9); }   // 排好的拖鞋，鞋尖朝走道
    } });
    loft(h, -U, -2.58, Math.PI, { blanket: '#7fa8c4', chair: '#4a5f86', books: [['#33466e', 0.06, 0.33], ['#4a5570', 0.06, 0.33], ['#6d7a8c', 0.06, 0.33], ['#33466e', 0.06, 0.33], ['#4a5570', 0.06, 0.33]], extra(e) { lamp(e, 0.22, -0.98, '#4a5f86', -0.3); pad(e, 0.08, -0.5); } });   // 最乾淨的那張
    loft(h, U, 1.62, 0, { blanket: '#8fb98a', chair: '#6a9a4a', books: [['#6a9a4a', 0.05, 0.3], ['#d9b06a', 0.09, 0.26], ['#c9665a', 0.05, 0.32], ['#6a9a4a', 0.05, 0.28]], extra(e) { pad(e, 0.1, -0.3, 0, '#3f4652'); for (let i = 0; i < 4; i++) e.lathe(-0.22 + (i % 2) * 0.13, 0.79 + (i > 1 ? 0.13 : 0), -0.96 + (i % 2) * 0.04, [[0, 0], [0.055, 0], [0.07, 0.12], [0, 0.12]], i % 2 ? '#c9443a' : '#e8a13c', 0.008, 10); e.ball(0.36, 0.92, -0.72, [0.09, 0.13, 0.09], '#f2c84b', 0.01, 8); for (const [x, z, r] of [[-0.95, 0.62, 0.6], [-1.12, 1.12, 2.4]]) e.at(x, 0, z, r, () => e.ball(0, 0.045, 0, [0.16, 0.045, 0.075], '#6a9a4a', 0.01, 8)); } });   // 泡麵那張
    loft(h, -U, 1.62, Math.PI, { blanket: '#c49ac0', pillow: '#f0dcec', chair: '#8a5aa0', books: [['#8a5aa0', 0.06, 0.32], ['#d98a94', 0.06, 0.3], ['#f0dcec', 0.05, 0.27]], extra(e) { lamp(e, 0.2, -0.98, '#c49ac0', -0.2); e.box(0.1, 0.87, -0.42, 0.06, 0.16, 0.3, '#3f4652', 0.01); e.lathe(-0.62, 0, 0.18, [[0, 0], [0.2, 0], [0.27, 0.3], [0.26, 0.62], [0.09, 0.98], [0.1, 1.06], [0, 1.06]], '#b9743c', 0.014, 14, true, 0, 0, 0, 0.34, 1, 1); e.at(-1, 0, 0.9, 1.1, () => e.ball(0, 0.045, 0, [0.16, 0.045, 0.075], '#c49ac0', 0.01, 8)); e.at(-1.3, 0, 0.55, -0.6, () => e.ball(0, 0.045, 0, [0.16, 0.045, 0.075], '#c49ac0', 0.01, 8)); } });   // 彈吉他那張
    // 小木柵：窗台上的仙人掌，和一只澆水壺
    const [cx, cy, cz] = SPOTS.cactus; h.lathe(cx, cy, cz, [[0, 0], [0.09, 0], [0.12, 0.17], [0, 0.17]], '#c96f4a', 0.012, 12); h.cyl(cx, cy + 0.165, cz, 0.105, 0.105, 0.02, '#5b4232', 0, 12); h.ball(cx, cy + 0.33, cz, [0.12, 0.19, 0.12], '#5f9a56', 0.014, 10); h.ball(cx + 0.13, cy + 0.34, cz, [0.05, 0.08, 0.05], '#5f9a56', 0.01, 8); h.bud(cx, cy + 0.53, cz, 0.045, '#f08a9a'); for (let i = 0; i < 12; i++) h.bud(cx + Math.sin(i * 1.9) * 0.115, cy + 0.22 + (i % 5) * 0.055, cz + Math.cos(i * 1.9) * 0.115, 0.012, '#fffaf0');
    h.lathe(cx - 0.34, cy, cz + 0.02, [[0, 0], [0.09, 0], [0.08, 0.16], [0, 0.16]], '#5aa0b8', 0.012, 12); h.rod([cx - 0.27, cy + 0.05, cz + 0.02], [cx - 0.12, cy + 0.19, cz + 0.02], 0.018, '#5aa0b8', 0.008, 6); h.flat(cx, cy + 0.006, cz + 0.02, 0.38, 0.24, '#8fb5bd');   // 水澆太多，流出來了
    h.box(0, 0.012, 0.35, 1.7, 0.02, 2.5, '#c9876a', 0.01); h.box(0, 0.024, 0.35, 1.4, 0.01, 2.2, '#e0b08f', 0);   // 地毯
  });
  // 有字和有畫的東西
  sheet(k, 0, 1.95, -Z - 0.42, 4.6, 2.3, 512, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6db4e6'); s.addColorStop(0.7, '#cfeaf5'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (const [x, y, r] of [[120, 60, 24], [150, 52, 32], [184, 62, 22], [384, 92, 18], [408, 86, 25]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } for (const [c, b, a, f] of [['#8fc0a8', 150, 26, 0.012], ['#6da873', 184, 20, 0.019], ['#4f8f56', 214, 14, 0.03]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, b + Math.sin(x * f + b) * a); g.lineTo(w, h); g.fill(); } }, { name: '窗外' });
  const [dx, dy, dz] = SPOTS.desk; frame(k, dx + 0.12, dy + 0.13, dz - 0.18);
  sheet(k, SPOTS.cactus[0] + 0.02, SPOTS.cactus[1] + 0.09, SPOTS.cactus[2] + 0.124, 0.2, 0.09, 128, (g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.font = `900 30px ${ROUND}`; g.fillText('小木柵', w / 2, h / 2); }, { name: '名牌' });
  sheet(k, SPOTS.cactus[0] + 0.36, SPOTS.cactus[1] + 0.02, SPOTS.cactus[2] + 0.02, 0.28, 0.28, 128, (g, w, h) => { g.fillStyle = '#ffe58a'; g.fillRect(0, 0, w, h); g.fillStyle = INK; g.font = `900 34px ${ROUND}`; g.fillText('我澆了', w / 2, 44); g.fillText('一點點', w / 2, 88); }, { tilt: -1.2, name: '便條' });
  sheet(k, 3.62, 1.9, 0.2, 0.62, 0.86, 192, (g, w, h) => { g.fillStyle = '#35429c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd779'; g.beginPath(); g.arc(w / 2, 100, 56, 0, 7); g.fill(); g.fillStyle = '#fffaf0'; g.font = `900 40px ${ROUND}`; g.fillText('青春展', w / 2, 200); g.font = `700 20px ${ROUND}`; g.fillText('你的一天也算', w / 2, 236); }, { turn: -Math.PI / 2, name: '海報' });
  if (inside) { sheet(k, -1.95, 1.72, Z - 0.02, 1.25, 0.86, 384, (g, w, h) => { g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a9b60'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = INK; g.font = `900 62px ${ROUND}`; g.fillText('示意寢室', w / 2, 92); g.font = `700 28px ${ROUND}`; g.fillText('這間沒有人住', w / 2, 160); g.fillText('歡迎參觀，床不會垮', w / 2, 206); }, { turn: Math.PI, name: '說明牌' }); }
}
/** 桌上的相框，斜斜站著，面向走道 */
export function frame(k, x, y, z) {
  k.group(x, y, z, NIGHT / 2 * -1 + 0.35, () => { piece(k, 0, 0, 0, 0, h => { h.box(0, 0, 0, 0.36, 0.27, 0.025, '#8a5a36', 0.01, 0, 0, -0.18); h.rod([0, 0.04, -0.02], [0, -0.13, -0.12], 0.01, '#8a5a36', 0.005, 4); }); });
  return sheet(k, x - 0.018, y + 0.003, z + 0.006, 0.31, 0.22, 256, (g, w, h) => { g.fillStyle = '#e9d9b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#a5794f'; g.fillRect(0, h * 0.62, w, h * 0.38); const head = (px, py, r, hair, top) => { g.fillStyle = top; g.beginPath(); g.ellipse(px, py + r * 1.9, r * 0.9, r * 1.2, 0, 0, 7); g.fill(); g.fillStyle = '#ffd9c6'; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.fillStyle = hair; g.beginPath(); g.arc(px, py - r * 0.2, r * 1.08, Math.PI, 0); g.fill(); g.fillStyle = '#2a1f2b'; for (const s of [-1, 1]) { g.beginPath(); g.arc(px + s * r * 0.36, py + r * 0.18, r * 0.12, 0, 7); g.fill(); } }; head(62, 74, 26, '#4a3228', '#c9665a'); head(130, 82, 24, '#3a2a26', '#f0b44c'); const oval = (c, px, py, rx, ry, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(px, py, rx, ry, a, 0, 7); g.fill(); }; oval('#c08a54', 96, 172, 26, 24); oval('#c08a54', 96, 140, 25, 22); oval('#7a4d28', 73, 142, 8, 19, 0.25); oval('#7a4d28', 119, 142, 8, 19, -0.25); oval('#f1dcc0', 96, 150, 13, 10); oval('#2a1f2b', 96, 145, 5, 4); oval('#2a1f2b', 86, 134, 3, 4); oval('#2a1f2b', 106, 134, 3, 4); g.strokeStyle = INK; g.lineWidth = 4; g.fillStyle = '#ffcdb5'; g.beginPath(); g.ellipse(228, 156, 38, 66, -0.6, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#c98d55'; g.save(); g.translate(238, 170); g.rotate(-0.6); g.fillRect(-38, -8, 80, 26); g.restore(); }, { turn: -Math.PI / 2 + 0.35, tilt: -0.18, name: '全家福' });
}
