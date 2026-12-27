/**
 * 那條小路，和小路上的東西。校園裡的道具（props.js）、小照片（scenes.js）、岔路口實驗（lab.js）都從這裡拿，長得才會一樣。
 * 座標以草地中間為原點（ORIGIN 是它在校園的位置），x 往綜合院館、z 往羅馬廣場。
 */
import * as THREE from 'three';
import { basic, canvasTex } from '../../../../render/kit.js';
import { dice, ribbon, smooth } from '../../../../world/past/bits.js';

export const ORIGIN = { x: 87, z: -85 };
/** 小路的中線：步道的轉角 → 綜合院館前的廣場 */
export const LINE = smooth([[-18.2, 0], [-12.5, -0.9], [-6, -0.6], [0, 0.5], [6, 0.2], [12, -0.7], [18.2, -0.8]], 0.7);
const LEN = LINE.length - 1, ROUND = '"M PLUS Rounded 1c","Noto Sans TC",sans-serif';
/** u 從 0 到 1：小路上的位置和方向 */
export function on(u) { const f = Math.min(0.9999, Math.max(0, u)) * LEN, i = Math.floor(f), k = f - i, a = LINE[i], b = LINE[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, turn: Math.atan2(b[0] - a[0], b[1] - a[1]) }; }
/** 離中線多遠（公尺） */
export const offTrail = (x, z) => Math.min(...LINE.map(p => Math.hypot(p[0] - x, p[1] - z)));

const wave = (i, a, b) => Math.sin(i * 0.9 + a) * 0.5 + Math.sin(i * 2.3 + b) * 0.5;
/** 踩出來的土：wear 0（剛開始稀疏）到 1（走成一條路） */
export function dirt(h, wear = 1) {
  const w = k => (u, i) => (k * (0.75 + 0.25 * wear) + wave(i, k * 9, k * 4) * 0.09) * Math.min(1, 0.55 + 6 * Math.min(u, 1 - u) + 0.3);
  h.ground(() => {
    ribbon(h, LINE, [w(-0.78), 0.03], [w(0.78), 0.03], wear > 0.6 ? '!#929a4d' : '!#7f8f47');
    if (wear > 0.3) ribbon(h, LINE, [w(-0.5), 0.036], [w(0.5), 0.036], wear > 0.6 ? '!#bf9c62' : '!#98935a');
    if (wear > 0.6) ribbon(h, LINE, [w(-0.24), 0.042], [w(0.24), 0.042], '!#d6b67c');
  });
  if (wear > 0.6) { const R = dice(12); for (let i = 1; i < LEN; i += 1) { const s = i % 2 ? 1 : -1, [x, z] = LINE[i]; if (R() < 0.45) h.lump(x + (R() - 0.5) * 0.4, 0.07, z + s * (0.86 + R() * 0.2), [0.15, 0.14 + R() * 0.07, 0.14], ['#6f9a48', '#86ad52', '#5f8a42'][i % 3], R() * 6); } }
}
/** 一隻腳印：前掌加腳跟，貼在地上 */
export function print(h, x, z, turn, side, col, s = 1, y = 0.05) { h.at(x + Math.cos(turn) * side * 0.13 * s, y, z - Math.sin(turn) * side * 0.13 * s, turn, () => { h.flat(0, 0, 0.07 * s, 0.13 * s, 0.21 * s, col); h.flat(0, 0.001, 0.16 * s, 0.09 * s, 0.07 * s, col); h.flat(0, 0, -0.13 * s, 0.1 * s, 0.1 * s, col); }); }
/** 沿著小路的一排腳印 */
export function prints(h, from = 0, to = 1, col = '!#54683a', s = 1.25, gap = 0.62, shift = 0) { const n = Math.floor((to - from) * 36 / gap); for (let i = 0; i < n; i++) { const p = on(from + (i + 0.5) / n * (to - from)); print(h, p.x, p.z + shift, p.turn, i % 2 ? 1 : -1, col, s); } }

/* ---------- 寫完答案之後，小路上多出來的東西：玩家選哪一個，就長成哪一種 ---------- */
const CLOCK = -0.72;   // 時鐘面向步道那一頭
const PASTEL = ['#e0a04a', '#6fa3c4', '#d47a66', '#8fb06a', '#a48cc0'];
function slabs(h, { w = 0.46, gap = 1.12, shift = 0, col = ['#d9cfba', '#cbbd9f', '#c6bdac'], seed = 4 } = {}) { const R = dice(seed), n = Math.round(36 / gap); for (let i = 0; i < n; i++) { const p = on((i + 0.5) / n), a = p.turn; h.cyl(p.x + Math.cos(a) * shift, 0.06, p.z - Math.sin(a) * shift, w * (0.94 + R() * 0.14), w * (0.88 + R() * 0.12), 0.09, col[i % col.length], 0.022, 7, R() * 6); } }
export const ENDS = {
  /** 比較近：一塊一塊的踏石，直直通過去 */
  near: h => slabs(h, { w: 0.52 }),
  /** 有腳印：每一步都是一塊彩色的腳印磚 */
  steps(h) { for (let i = 0; i < 44; i++) { const p = on((i + 0.5) / 44), s = i % 2 ? 1 : -1; h.at(p.x + Math.cos(p.turn) * s * 0.25, 0, p.z - Math.sin(p.turn) * s * 0.25, p.turn, () => { h.lathe(0, 0.05, 0.1, [[0, -0.05], [0.2, -0.05], [0.19, 0.04], [0, 0.04]], PASTEL[i % 5], 0.02, 8, false, 0, 0, 0, 0.92, 1, 1.25); h.cyl(0, 0.05, -0.27, 0.13, 0.12, 0.09, PASTEL[i % 5], 0.02, 6); }); } },
  /** 快遲到了：踏石加一座時鐘，停在 8 點 58 分 */
  late(h) { slabs(h, { w: 0.44, gap: 0.95, seed: 9 }); h.at(-2.4, 0, -2.1, CLOCK, () => { h.cyl(0, 0.09, 0, 0.42, 0.36, 0.18, '#c6bdac', 0.022, 12); h.cyl(0, 1.3, 0, 0.075, 0.06, 2.4, '#2f6f4f', 0.016, 9); h.cyl(0, 2.86, 0, 0.56, 0.56, 0.2, '#2f6f4f', 0.024, 22, 0, 0, Math.PI / 2); h.ball(0, 3.46, 0, 0.09, '#f0c94a', 0.014, 8); }); },
  /** 有人一起：兩排踏石，兩個人可以並肩走，中間有椅子 */
  along(h) { slabs(h, { w: 0.4, shift: -0.5, col: ['#d9cfba', '#e0a04a', '#cbbd9f'], seed: 5 }); slabs(h, { w: 0.4, shift: 0.5, col: ['#6fa3c4', '#cbbd9f', '#d9cfba'], seed: 6 }); for (const [x, t] of [[-3.6, -0.06], [-1.5, 0.1]]) h.at(x, 0, -2.2, t, () => { h.box(0, 0.45, 0, 1.75, 0.09, 0.5, '#a57a4f', 0.018); h.box(0, 0.78, -0.23, 1.75, 0.42, 0.08, '#a57a4f', 0.018); for (const s of [-1, 1]) h.box(s * 0.7, 0.21, 0, 0.09, 0.42, 0.44, '#4b4f55', 0.012); }); },
};
/** 時鐘的面：兩面都看得到 */
export function clockFace() {
  const g = new THREE.Group(), t = canvasTex(128, 128, (c, w) => { c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.strokeStyle = '#2a2c4a'; c.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.lineWidth = i % 3 ? 3 : 7; c.beginPath(); c.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); c.lineTo(64 + Math.sin(a) * (i % 3 ? 45 : 40), 64 - Math.cos(a) * (i % 3 ? 45 : 40)); c.stroke(); }
    const hand = (a, l, k, col) => { c.strokeStyle = col; c.lineWidth = k; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.sin(a) * l, 64 - Math.cos(a) * l); c.stroke(); }; hand((8 + 58 / 60) / 12 * 6.2832, 27, 9, '#2a2c4a'); hand(58 / 60 * 6.2832, 40, 6, '#c9533d'); });
  for (const s of [0, Math.PI]) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.49, 26), basic({ map: t })); m.rotation.y = CLOCK + s; m.position.set(-2.4 + Math.sin(CLOCK + s) * 0.13, 2.86, -2.1 + Math.cos(CLOCK + s) * 0.13); g.add(m); } return g;
}

/* ---------- 牌子、旗子、樹 ---------- */
const plate = (w, h, W, H, draw) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), basic({ map: canvasTex(W, H, draw), side: THREE.DoubleSide }));
/** 「請走步道」的木頭部分；歪的那支是後來被撞的 */
export function signWood(h) { h.box(0, 0.5, -0.03, 0.09, 1, 0.07, '#8a6a42', 0.014); h.box(0, 1.06, 0, 1.02, 0.5, 0.06, '#e8dcc0', 0.02); }
export function signText() { const m = plate(0.94, 0.42, 256, 114, (c, w, h) => { c.fillStyle = '#f3e6c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9533d'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 54px ${ROUND}`; c.fillText('請走步道', w / 2, h / 2 + 2); }); m.position.set(0, 1.06, 0.036); return m; }
/** 小路旁邊那棵樹：s 是長多大了 */
export function tree(h, s = 1) { h.rod([0, 0, 0], [0.04 * s, 1.75 * s, 0], 0.17 * s, '#7a5a43', 0.03, 7, 0.11 * s); for (const [x, y, z, r, c] of [[0, 2.3, 0, 1.02, '#569a48'], [0.62, 2.1, 0.3, 0.7, '#46795a'], [-0.58, 2.15, -0.2, 0.74, '#669350'], [0.05, 2.95, -0.1, 0.72, '#88a958']]) h.ball(x * s, y * s, z * s, [r * s, r * 0.86 * s, r * s], c, 0.035, 7, x + z); }
/** 測量旗：紅白桿子 */
export function flagPole(h) { for (let i = 0; i < 6; i++) h.cyl(0, 0.17 + i * 0.32, 0, 0.034, 0.034, 0.32, i % 2 ? '#c9533d' : '#eeece4', 0.01, 7); h.ball(0, 2, 0, 0.055, '#f0c94a', 0.01, 7); h.cyl(0, 0.03, 0, 0.15, 0.12, 0.06, '#6d777d', 0.012, 9); }
/** 旗布：[{ text, x, z, turn }, …]，幾支都只畫一次 */
export function flagCloths(list) {
  const n = list.length, geo = new THREE.BufferGeometry(), P = [], U = []; list.forEach(({ x = 0, z = 0, turn = 0 }, i) => { for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const u = 0.04 + a * 0.86; P.push(x + u * Math.cos(turn), 1.42 + b * 0.52, z - u * Math.sin(turn)); U.push(a, 1 - (i + 1 - b) / n); } });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const W = 192, H = 116;
  return new THREE.Mesh(geo, basic({ side: THREE.DoubleSide, map: canvasTex(W, H * n, c => list.forEach(({ text }, i) => { const y = i * H; c.fillStyle = '#f2c84b'; c.fillRect(0, y, W, H); c.strokeStyle = '#2a2c4a'; c.lineWidth = 7; c.strokeRect(3, y + 3, W - 6, H - 6); c.fillStyle = '#2a2c4a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 60px ${ROUND}`; c.fillText(text, W / 2, y + H / 2 + 3, W - 22); })) }));
}
/** 一頁黃色筆記：有線、有字、右下角一塊口水 */
export function note(seed = 1) { const R = dice(seed); return plate(0.62, 0.8, 124, 160, (c, w, h) => { c.fillStyle = '#ffe27a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2c4a'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.lineWidth = 5; c.lineCap = 'round'; for (let y = 34; y < h - 34; y += 21) { c.beginPath(); c.moveTo(20, y); c.lineTo(w - 24 - R() * 34, y + (R() - 0.5) * 5); c.stroke(); } c.fillStyle = 'rgba(120,170,200,.55)'; c.beginPath(); c.ellipse(w - 36, h - 30, 21, 13, -0.3, 0, 7); c.fill(); }); }
