/**
 * 山上的東西：大樹、湖、木平台、水溝、樹樁、觀景小亭、小岳的偽裝。校園道具（props.js）、夜景與小照片（scenes.js）共用同一份，兩邊才會一樣。
 * 都是示意，不是照實景蓋的。h 是 past/bits.js 的 piece 給的工具。
 */
import { heightAt } from '../../../../world/buildings/uphill-campus/terrain.js';
import { dice } from '../../../../world/past/bits.js';
import { MUD, claw, dab, hand, round, walk } from './prints.js';

/** 觀景步道一帶的地面高度（跟宿舍區地圖同一份資料） */
export const hillY = (x, z) => heightAt(x, z);
/** 觀景步道的東西擺在哪裡（宿舍區的世界座標） */
export const TRAIL = {
  left: { x: -85.4, z: 0.6, s: 1.05, turn: 0.4 }, right: { x: -75.9, z: -7.4, s: 1.3, turn: 1.9 },      // 護欄外的兩棵：貓頭鷹的家、大赤鼯鼠起跳的地方
  near: { x: -66.2, z: 9.2, s: 0.95, turn: -0.7 }, far: { x: -72.6, z: 18.2, s: 0.95, turn: 2.6 }, stump: { x: -69.4, z: 13 },   // 草坡上空掉一棵的地方
  ditch: { x: -74.8, z: 5.6, turn: 0.776 }, hut: { x: -81.8, z: 14.7, turn: -0.5 },
};
const LEAF = ['#4f8a45', '#5f9c4c', '#74ad55', '#4a7f4a'];
/** 大樹：樹幹看得到樹洞，樹冠一大團 */
export function bigTree(h, x, y, z, s = 1, turn = 0, { hole = false, scratch = false } = {}) {
  h.at(x, y, z, turn, () => {
    h.lathe(0, 0, 0, [[0, -0.6 * s], [0.62 * s, -0.6 * s], [0.4 * s, 0.35 * s], [0.31 * s, 1.6 * s], [0.27 * s, 4.2 * s], [0, 4.4 * s]], '#7a5a43', 0.05, 9);
    for (const [a, l, u] of [[0.4, 1.5, 3.1], [2.6, 1.7, 3.5], [4.4, 1.4, 3.3]]) h.rod([0, u * s, 0], [Math.sin(a) * l * s, (u + 0.95) * s, Math.cos(a) * l * s], 0.14 * s, '#7a5a43', 0.035, 6, 0.08 * s);
    for (const [a, b, c, r, i] of [[0, 5.9, 0, 2.05, 1], [1.55, 5, 0.75, 1.5, 0], [-1.5, 5.1, 0.5, 1.45, 2], [0.2, 4.9, -1.55, 1.5, 3], [0.3, 4.75, 1.5, 1.25, 1], [-0.7, 6.9, -0.4, 1.25, 2]]) h.lump(a * s, b * s, c * s, [r * s, r * 0.84 * s, r * s], LEAF[i], a * 3 + turn);
    if (hole) { h.ball(0, 2.5 * s, 0.24 * s, [0.2 * s, 0.26 * s, 0.1 * s], '#5e4632', 0.02, 9); h.ball(0, 2.5 * s, 0.29 * s, [0.14 * s, 0.19 * s, 0.07 * s], '#2f2430', 0, 8); }
    if (scratch) for (let i = 0; i < 9; i++) h.box((i % 3 - 1) * 0.07 * s, (0.7 + Math.floor(i / 3) * 0.55) * s, (0.375 - Math.floor(i / 3) * 0.02) * s, 0.022 * s, 0.26 * s, 0.02, '#d8b58a', 0, 0, 0.16);
  });
}
/** 一叢長草 */
export function reeds(h, x, z, n = 7, tall = 0.9, y = 0, seed = 3) { const R = dice(seed + Math.round(x * 13 + z * 7)); for (let i = 0; i < n; i++) { const a = R() * 6.28, r = R() * 0.34, l = tall * (0.7 + R() * 0.5), b = R() * 0.3; h.rod([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + Math.cos(a) * (r + b), y + l, z + Math.sin(a) * (r + b)], 0.026, ['#6f9a48', '#86ad52', '#5c8644'][i % 3], 0, 4, 0.006); if (i % 3 === 0) h.ball(x + Math.cos(a) * (r + b * 0.92), y + l * 0.94, z + Math.sin(a) * (r + b * 0.92), [0.035, 0.11, 0.035], '#8a6242', 0, 5); } }
const stone = (h, x, z, s, y = 0, col = '#a8a091') => h.ball(x, y + 0.14 * s, z, [0.5 * s, 0.33 * s, 0.4 * s], col, 0.025, 7, x * 3, 0.1);

/* ---------- 醉夢湖（示意）：長邊沿 x，三條小路在右下角交會 ---------- */
export const POND = { x: -0.4, z: -1, rx: 3.9, rz: 2.4, cross: [2.7, 1.95], deck: [-4.3, 2.65] };
const shore = (a, k = 1) => { const w = 1 + Math.sin(a * 3 + 0.6) * 0.06 + Math.sin(a * 5) * 0.035; return [POND.x + Math.cos(a) * POND.rx * w * k, POND.z + Math.sin(a) * POND.rz * w * k]; };
/** 三種動物的小路：從外面走到交會口，再到水邊 */
export const PATHS = { pangolin: [[8, 4.6], [5.4, 3.1], [2.7, 1.95], [1.9, 1.35]], squirrel: [[2.2, 5.2], [2.5, 3.4], [2.7, 1.95], [2.25, 1.2]], owl: [[3.4, 2.5], [2.9, 0.9]] };
export function pondBank(h) {
  h.ground(() => { const n = 30; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, [p, q] = shore(a, 1.17), [r, s] = shore(b, 1.17), [t, u] = shore(b, 0.98), [v, w] = shore(a, 0.98); h.quad([p, 0.04, q], [v, 0.05, w], [t, 0.05, u], [r, 0.04, s], '#a5875b'); } });
  for (const [a, k, s] of [[0.2, 1.08, 0.5], [0.75, 1.2, 0.34], [2.2, 1.08, 0.42], [2.75, 1.1, 0.7], [3.4, 1.06, 0.45], [4.1, 1.1, 0.62], [4.9, 1.08, 0.42], [5.7, 1.1, 0.8], [5.95, 1.16, 0.4]]) { const [x, z] = shore(a, k); stone(h, x, z, s, 0.02, s > 0.6 ? '#a8a091' : '#bdb3a3'); }
  for (const [a, k, n, t] of [[2.9, 1.06, 8, 0.9], [3.7, 1.04, 9, 1.05], [4.45, 1.06, 8, 0.95], [5.3, 1.05, 7, 0.85], [6.1, 1.02, 6, 0.7]]) { const [x, z] = shore(a, k); reeds(h, x, z, n, t, 0.03); }
  for (const [x, z, n] of [[-5.6, -3.4, 10], [-4.6, -3.9, 9], [-6.3, -2.4, 8]]) reeds(h, x, z, n, 1.05, 0.02);
  for (const [x, z, r] of [[-1.9, -1.8, 0.3], [-1.3, -1.45, 0.22], [0.9, -2, 0.27], [-2.3, -0.5, 0.2]]) { dab(h, x, 0.105, z, r, r * 0.92, '#5f9c4c', x, 9); if (r > 0.25) h.bud(x + 0.05, 0.16, z, 0.1, '#e6a3b4'); }
}
export function pondPaths(h) { for (const p of Object.values(PATHS)) for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], [c, d] = p[i + 1], l = Math.hypot(c - a, d - b), n = Math.ceil(l / 0.5); for (let j = 0; j <= n; j++) dab(h, a + (c - a) * j / n, 0.028 + (j % 2) * 0.004, b + (d - b) * j / n, 0.42, 0.36, '#9a7f54', j, 8); } }
export function pondPrints(h, s = 1) { const y = () => 0.01; walk(h, PATHS.pangolin, round, { s: 1.25 * s, y, tail: true, gap: 0.36 }); walk(h, PATHS.squirrel, hand, { s: 1.5 * s, y, gap: 0.24, wide: 0.08 }); claw(h, 3.35, 1.2, -1.2, 1.3 * s, MUD, y); claw(h, 3.5, 1.5, -1.2, 1.3 * s, MUD, y); }
/** 木平台：木板一片一片，前面有一根扶手 */
export function deck(h) { h.at(POND.deck[0], 0, POND.deck[1], -0.35, () => { for (let i = 0; i < 9; i++) h.box(-1.28 + i * 0.32, 0.045, 0, 0.28, 0.05, 1.9, i % 2 ? '#8f6640' : '#9c6c40', 0.012); for (const x of [-1.35, 0, 1.35]) h.box(x, 0.42, -0.92, 0.09, 0.8, 0.09, '#8a6a42', 0.014); h.box(0, 0.82, -0.92, 2.86, 0.08, 0.11, '#8a6a42', 0.014); h.box(0, 0.5, -0.92, 2.8, 0.05, 0.05, '#8a6a42', 0.01); }); }
/** 自動相機：綁在木樁上的小綠盒子 */
export function trapCam(h, x, z, turn = 0, y = 0) { h.at(x, y, z, turn, () => { h.cyl(0, 0.42, 0, 0.075, 0.065, 0.84, '#8a6a42', 0.016, 8); h.box(0, 0.66, 0.1, 0.19, 0.25, 0.12, '#56733f', 0.016); h.box(0, 0.66, 0, 0.2, 0.035, 0.18, '#3f3a36', 0.006); h.cyl(0, 0.7, 0.17, 0.042, 0.042, 0.03, '#2a2c35', 0.006, 9, 0, 0, Math.PI / 2); h.ball(0.055, 0.6, 0.163, 0.014, '!#ff5a4a', 0, 5); }); }

/* ---------- 路斷掉的三個地方 ---------- */
/** U 型水溝：立在草坡上的水泥槽，壁又直又滑。長邊沿 x */
export function ditch(h) { for (const s of [-1, 1]) h.box(0, 0.12, s * 0.5, 5.2, 0.72, 0.16, '#a3a69f', 0.03); h.flat(0, 0.07, 0, 5.18, 0.86, '#46525c'); for (const s of [-1, 1]) { h.quad([-2.59, 0.48, s * 0.418], [-2.59, 0.07, s * 0.418], [2.59, 0.07, s * 0.418], [2.59, 0.48, s * 0.418], '#7b817e'); h.quad([2.59, 0.48, s * 0.418], [2.59, 0.07, s * 0.418], [-2.59, 0.07, s * 0.418], [-2.59, 0.48, s * 0.418], '#7b817e'); } for (let i = 0; i < 5; i++) for (const s of [-1, 1]) h.box(-2.1 + i * 1.05, 0.12, s * 0.5, 0.03, 0.74, 0.175, '#8b8f89', 0); h.flat(0.5, 0.085, 0, 3.4, 0.56, '#6f97a6'); }
export function ramp(h) { for (const s of [-1, 1]) h.at(0.3 + s * 0.02, 0, s * 0.72, 0, () => { h.box(0, 0.24, 0, 0.72, 0.06, 0.98, '#b98552', 0.014, 0, 0, s * 0.62); for (let i = -2; i <= 2; i++) h.box(0, 0.285 - i * s * 0.108, i * 0.152, 0.72, 0.035, 0.05, '#8a6a42', 0, 0, 0, s * 0.62); }); h.box(0.32, 0.5, 0, 0.72, 0.06, 1.06, '#b98552', 0.014); for (let i = -2; i <= 2; i++) h.box(0.32, 0.545, i * 0.2, 0.72, 0.03, 0.045, '#8a6a42', 0); }
export function stump(h) { h.lathe(0, 0, 0, [[0, -0.3], [0.72, -0.3], [0.52, 0.12], [0.46, 0.5], [0, 0.5]], '#7a5a43', 0.035, 11); for (const [r, c] of [[0.4, '#d8b58a'], [0.29, '#c49a6c'], [0.2, '#d8b58a'], [0.1, '#c49a6c']]) h.cyl(0, 0.505 + (0.4 - r) * 0.03, 0, r, r, 0.012, c, 0, 14); for (const a of [0.6, 2.7, 4.5]) h.limb([Math.sin(a) * 0.4, 0.06, Math.cos(a) * 0.4], [Math.sin(a) * 0.95, -0.12, Math.cos(a) * 0.95], 0.15, 0.06, '#7a5a43', 0.03, 7); }
/** 新種的小樹：旁邊撐著支架 */
export function sapling(h, s = 1) { h.rod([0, 0, 0], [0, 1.7 * s, 0], 0.05 * s, '#8a6a4f', 0.014, 6, 0.035 * s); for (const a of [0.4, 2.5, 4.6]) h.rod([Math.sin(a) * 0.62 * s, 0, Math.cos(a) * 0.62 * s], [0, 1.1 * s, 0], 0.03 * s, '#c79a62', 0.01, 5); for (const [x, y, z, r, i] of [[0, 2.05, 0, 0.52, 2], [0.3, 1.75, 0.12, 0.36, 1], [-0.28, 1.8, -0.1, 0.36, 0]]) h.lump(x * s, y * s, z * s, r * s, LEAF[i], x * 5); }
/** 觀景小亭：四根柱子、一片大玻璃。玻璃另外畫（glassTex） */
export const PANE = { w: 2.5, h: 1.75, y: 1.28, z: -0.86 };
export function hut(h) {
  for (const x of [-1.36, 1.36]) for (const z of [-0.86, 0.86]) { h.box(x, 1.15, z, 0.14, 2.7, 0.14, '#8a6a42', 0.02); h.cyl(x, 0, z, 0.17, 0.14, 0.5, '#a8a091', 0.016, 8); }
  h.gable(0, 2.42, 0, 3.5, 2.6, 0.72, '#8f5645', 0.04); for (const z of [-0.86, 0.86]) h.box(0, 2.38, z, 2.9, 0.14, 0.12, '#7a5a43', 0.018);
  h.box(0, PANE.y + PANE.h / 2 + 0.03, PANE.z, 2.62, 0.09, 0.1, '#5c6b70', 0.014); h.box(0, PANE.y - PANE.h / 2 - 0.03, PANE.z, 2.62, 0.09, 0.1, '#5c6b70', 0.014);
  h.box(0, 0.42, 0.25, 1.9, 0.09, 0.44, '#b98552', 0.018); for (const x of [-0.72, 0.72]) h.box(x, 0.2, 0.25, 0.1, 0.4, 0.38, '#8a6a42', 0.014);
}
/** 玻璃：映出天空和樹林；dots 是貼滿點點的樣子 */
export function drawGlass(g, w, h, dots, night = false) {
  g.fillStyle = night ? '#33507a' : '#a9d3e2'; g.fillRect(0, 0, w, h); g.fillStyle = night ? '#294368' : '#c3e2ea'; g.fillRect(0, h * 0.28, w, h * 0.2);
  for (const [c, y, r, n] of [[night ? '#27485a' : '#7fb08a', 0.62, 0.17, 8], [night ? '#1f3d48' : '#5f9a66', 0.8, 0.2, 7]]) { g.fillStyle = c; g.fillRect(0, h * y, w, h); for (let i = 0; i <= n; i++) { g.beginPath(); g.arc(w * i / n, h * y, h * r * (0.8 + (i * 7 % 5) / 10), 0, 7); g.fill(); } }
  g.fillStyle = 'rgba(255,255,255,.32)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.24, 0); g.lineTo(w * 0.08, h); g.lineTo(-w * 0.06, h); g.fill(); g.beginPath(); g.moveTo(w * 0.32, 0); g.lineTo(w * 0.36, 0); g.lineTo(w * 0.2, h); g.lineTo(w * 0.16, h); g.fill();
  if (!dots && !night) {   // 沒貼點點的那一片，黏著一根羽毛。人是從背面看，所以左右相反
    g.save(); g.translate(w * 0.335, h * 0.46); g.rotate(0.08); g.lineWidth = 5; g.strokeStyle = '#2a2c4a'; g.fillStyle = '#a07a4e'; g.beginPath(); g.moveTo(0, -h * 0.2); g.bezierCurveTo(w * 0.07, -h * 0.13, w * 0.055, h * 0.09, 0, h * 0.13); g.bezierCurveTo(-w * 0.055, h * 0.09, -w * 0.07, -h * 0.13, 0, -h * 0.2); g.stroke(); g.fill();
    g.save(); g.clip(); g.fillStyle = '#efe2c4'; for (const y of [-0.13, -0.05, 0.03]) { g.beginPath(); g.moveTo(-w * 0.07, h * (y - 0.03)); g.lineTo(0, h * y); g.lineTo(w * 0.07, h * (y - 0.03)); g.lineTo(w * 0.07, h * y); g.lineTo(0, h * (y + 0.03)); g.lineTo(-w * 0.07, h * y); g.fill(); } g.restore();
    g.lineWidth = 4; g.strokeStyle = '#f3ead2'; g.beginPath(); g.moveTo(0, -h * 0.19); g.lineTo(0, h * 0.2); g.stroke(); g.restore();
  }
  if (dots) { g.fillStyle = '#fffaf0'; for (let y = 0; y < 10; y++) for (let x = 0; x < 14; x++) { g.beginPath(); g.arc(w * (x + 0.5) / 14, h * (y + 0.5) / 10, w * 0.0135, 0, 7); g.fill(); } }
}

/** 小木牌的架子，字另外貼（props.js） */
export function signPost(h) { h.box(0, 0.42, 0, 0.09, 0.84, 0.08, '#8a6a42', 0.014); h.box(0, 0.98, 0.02, 1.16, 0.56, 0.07, '#b98552', 0.02); }
const HT = TRAIL.hut, hc = Math.cos(HT.turn), hs = Math.sin(HT.turn);
export const HUT_SIGN = { x: HT.x + 2.1 * hc - 0.5 * hs, z: HT.z - 2.1 * hs - 0.5 * hc, turn: HT.turn + Math.PI - 0.3 };
/** 觀景步道不會動的東西，直接用宿舍區的世界座標。分成兩件：四棵大樹；樹樁、水溝和溝邊的腳印、小亭子 */
export function trailTrees(h) {
  const T = TRAIL, y = hillY; for (const t of [T.left, T.right, T.near, T.far]) bigTree(h, t.x, y(t.x, t.z), t.z, t.s, t.turn, { hole: t === T.left, scratch: t === T.near || t === T.far });
  const o = y(T.left.x, T.left.z); h.rod([T.left.x, o + 1.9, T.left.z], [T.left.x + 2.1, o + 2.42, T.left.z + 2.15], 0.16, '#7a5a43', 0.035, 7, 0.09);   // 貓頭鷹站的樹枝
}
export function trailThings(h) {
  const T = TRAIL, y = hillY;
  h.at(T.stump.x, y(T.stump.x, T.stump.z), T.stump.z, 0.4, () => stump(h)); h.at(T.hut.x, y(T.hut.x, T.hut.z), T.hut.z, T.hut.turn, () => hut(h)); h.at(HUT_SIGN.x, y(HUT_SIGN.x, HUT_SIGN.z), HUT_SIGN.z, HUT_SIGN.turn, () => signPost(h)); onDitch(h, () => ditch(h));
  const c = Math.cos(T.ditch.turn), s = Math.sin(T.ditch.turn), at = (u, v) => [T.ditch.x + u * c + v * s, T.ditch.z - u * s + v * c], p = { s: 1.35, y, gap: 0.4, wide: 0.18 };
  walk(h, [at(-3.4, 3.4), at(-1.6, 1.5), at(1.5, 1.05)], round, { ...p, tail: true }); walk(h, [at(1.5, 1.45), at(-1.4, 1.35)], round, p); walk(h, [at(-1.4, 1.75), at(0.9, 1.8), at(2.6, 3.6)], round, p);   // 來回走了三趟，又走回去
}
export function trailSet(h) { trailTrees(h); trailThings(h); }
/** 水溝順著草坡微微傾斜 */
export function onDitch(h, fn) { const D = TRAIL.ditch, c = Math.cos(D.turn), s = Math.sin(D.turn), a = hillY(D.x - 2.4 * c, D.z + 2.4 * s), b = hillY(D.x + 2.4 * c, D.z - 2.4 * s), was = h.m; h.m = h.mat(D.x, (a + b) / 2 + 0.02, D.z, D.turn, Math.atan2(b - a, 4.8)); fn(h); h.m = was; }

/* ---------- 小岳的偽裝 ---------- */
/** 頭上的草帽：一圈葉子，坐在頭頂。y 是頭頂的高度 */
export function leafHat(h, y = 1.62, wide = 0.42) { h.cyl(0, y, 0, wide, wide * 0.55, 0.12, '#8fae4a', 0.016, 12); const R = dice(9); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, r = wide * (0.5 + R() * 0.5), l = 0.2 + R() * 0.2; h.rod([Math.sin(a) * r * 0.7, y, Math.cos(a) * r * 0.7], [Math.sin(a) * r * 1.1, y + l, Math.cos(a) * r * 1.1], 0.035, LEAF[i % 4], 0, 4, 0.006); } }
export function bushSuit(h) { const R = dice(21); for (let i = 0; i < 11; i++) { const a = 0.85 + i / 10 * 4.6, r = 0.72 + R() * 0.12; h.lump(Math.sin(a) * r, 0.34 + R() * 0.16, Math.cos(a) * r, [0.44, 0.44 + R() * 0.12, 0.42], LEAF[i % 4], a); } leafHat(h); }
export function rockSuit(h) { for (const [a, r, s] of [[1.4, 0.85, 1.35], [2.5, 0.95, 1.8], [3.7, 0.95, 1.9], [4.8, 0.85, 1.4]]) h.ball(Math.sin(a) * r, 0.24 * s, Math.cos(a) * r, [0.44 * s, 0.4 * s, 0.38 * s], '#a8a091', 0.03, 7, a, 0.12); h.ball(0, 1.66, 0, [0.42, 0.2, 0.38], '#a8a091', 0.022, 7, 0.4); h.ball(0.12, 1.82, 0, [0.2, 0.08, 0.17], '#7d9a55', 0, 7); }
export function treeSuit(h) {
  for (const s of [-1, 1]) { h.rod([s * 0.98, 0, -0.62], [s * 1.08, 1.25, -0.62], 0.05, '#7a5a43', 0.014, 6, 0.035); for (const [x, y, r, i] of [[1.1, 1.42, 0.34, 1], [0.9, 1.12, 0.23, 2], [1.28, 1.08, 0.22, 0]]) h.lump(s * x, y, -0.62, r, LEAF[i], x * 9 * s); }   // 插在身後兩邊，不要擋到臉
  h.lump(0, 1.68, -0.02, [0.46, 0.2, 0.44], LEAF[2], 0.3); for (const [a, r, i] of [[0.3, 0.24, 1], [2.3, 0.22, 0], [4.3, 0.25, 3]]) h.lump(Math.sin(a) * 0.24, 1.86, Math.cos(a) * 0.22, r, LEAF[i], a); h.rod([0, 1.8, 0], [0.05, 2.3, 0], 0.025, '#7a5a43', 0.008, 5, 0.012); h.lump(0.1, 2.32, 0, [0.12, 0.07, 0.09], LEAF[2], 1);
}
