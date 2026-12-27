/** 頭與髮型。單位跟頁面版一樣（1 遊戲公尺 = 1.85 單位），頭中心在原點。每種髮型輸出一整顆頭：皮膚、頭髮、帽子。 */
import { hairKit, dirOf } from './hair-kit.js';
import { eagleHead } from './eagle.js';
import { cap, clamp, curve, ell, join, meshify, mix, noise, ov, rbox, smax, smin, smooth, sstep, tube, blend, rng } from './kit.js';
export const HR = [0.58275, 0.52725, 0.555];
export const ball = (x, y, z) => ell(x, y, z, ...HR);
export const ear = (x, y, z) => { const ax = Math.abs(x) - 0.594, d = ell(ax, y + 0.055, z + 0.005, 0.066, 0.112, 0.082); return smax(d, -ell(ax - 0.07, y + 0.05, z - 0.02, 0.05, 0.064, 0.046), 0.03); };
export const face = (x, y, z) => smin(ball(x, y, z), ov(x, y, z, [0, -0.17, 0.11], [0.475, 0.285, 0.42]), 0.14);
const headF = (x, y, z) => smin(face(x, y, z), ear(x, y, z), 0.035);
/** 腮紅與耳朵 */
const skinTint = (x, y, z) => { const ax = Math.abs(x); let c = [1, 1, 1]; c = blend(c, [1, 0.68, 0.67], 0.85 * (1 - sstep(0.15, 1.2, Math.hypot((ax - 0.2) / 0.095, (y + 0.208) / 0.058))) * sstep(0.1, 0.25, z)); return blend(c, [1, 0.84, 0.81], sstep(0.6, 0.66, ax) * 0.8); };
let skullM; const skull = () => ({ m: (skullM ||= meshify(headF, [-0.72, 0.72, -0.6, 0.6, -0.62, 0.62], 0.026)), slot: 'SKIN', kind: 'skin', tint: skinTint, tri: [900, 260], keep: 'tint' });
const S2 = f => { f(1); f(-1); };
/** 貼著頭皮的底層。line：繞一圈的髮際線高度 [[角度, y]…] */
const LINE = [[0, 0.34], [0.7, 0.3], [0.95, 0.17], [1.14, 0.1], [1.27, 0.09], [1.38, 0.09], [1.6, 0.09], [1.76, 0.05], [1.92, -0.09], [2.2, -0.25], [2.65, -0.315], [3.15, -0.33]];
function under(line = LINE, h = 0.034, cell = 0.036, bump = 0) { const L = curve(line); return meshify((x, y, z) => smax(smax(ball(x, y, z) - h - (bump ? bump * noise(x * 9, y * 9, z * 9) : 0), (L(Math.abs(Math.atan2(x, z))) - y) * 0.85, 0.03), -(ear(x, y, z) - 0.012), 0.015), [-0.68, 0.68, -0.42, 0.64, -0.66, 0.64], cell); }
const hairOf = (H, tri, line, opt = {}) => [{ m: H.mesh(), slot: 'HAIR', kind: 'hair', tri }, { m: under(line, opt.h, opt.cell), slot: 'HAIR', kind: 'hair', tint: () => [0.9, 0.9, 0.9], tri: [260, 90] }];
/** 後頸與兩側貼著頭往下收尖的一圈 */
function skirt(H, { back = 121, side = 105, w = 0.19, h = 0.05, burn = 1, blunt = 0 } = {}) { S2(s => { H.lock({ a: [34, 166 * s], b: [back, 168 * s], w, t: 0.062, h: [0.026, h, h], fat: 0.6, blunt }); H.lock({ a: [34, 136 * s], b: [back - 3, 138 * s], w, t: 0.062, h: [0.026, h, h + 0.014], fat: 0.62, blunt }); H.lock({ a: [30, 110 * s], b: [side, 113 * s], w: w * 0.8, t: 0.058, h: [0.026, h, h + 0.014], fat: 0.62, blunt }); if (burn) H.lock({ a: [34, 82 * s], b: [side + 1, 79 * s], w: 0.08, t: 0.05, h: [0.026, 0.044, 0.036], fat: 0.6 }); }); }
/** 頭頂往四周的一層 */
function crown(H, list, o = {}) { for (const [p, t, w = 0.18] of list) H.lock({ a: [6, p], b: [t, p], w, t: 0.08, h: [0.03, 0.085, 0.09], fat: 0.58, ...o }); }

const STYLES = {
  /** 主角：刺刺頭，刺的位置照遊戲原版 */
  player() {
    const H = hairKit(HR), L = H.lock, seg = 24;
    S2(s => { L({ seg, a: [30, 168 * s], b: [123, 169 * s], w: 0.16, t: 0.062, h: [0.026, 0.05, 0.055], fat: 0.6 }); L({ seg, a: [30, 148 * s], b: [121, 148 * s], w: 0.155, t: 0.062, h: [0.026, 0.052, 0.07], fat: 0.6 }); L({ seg, a: [30, 128 * s], b: [117, 128 * s], w: 0.14, t: 0.06, h: [0.026, 0.05, 0.075], fat: 0.62 }); L({ seg, a: [30, 111 * s], b: [105, 113 * s], w: 0.125, t: 0.058, h: [0.026, 0.05, 0.075], fat: 0.6 }); L({ seg, a: [10, 92 * s], b: [80, 95 * s], w: 0.17, t: 0.066, h: [0.028, 0.058, 0.07], fat: 0.6 }); L({ seg, a: [34, 82 * s], b: [106, 79 * s], w: 0.075, t: 0.05, h: [0.026, 0.044, 0.036], fat: 0.6 }); L({ seg, a: [6, 77 * s], b: [90, 77 * s], w: 0.14, t: 0.064, h: [0.028, 0.058, 0.06], fat: 0.58 }); });
    S2(s => { L({ seg, a: [10, 104 * s], b: [82, 111 * s], w: 0.155, t: 0.1, h: [0.03, 0.095, 0.27], out: 1.75, round: 0.85, fat: 0.44, tip: [0.025 * s, 0.085, 0], sway: 0.5 }); L({ seg, a: [10, 140 * s], b: [88, 150 * s], w: 0.17, t: 0.105, h: [0.03, 0.1, 0.26], out: 1.75, round: 0.85, fat: 0.44, tip: [0.01 * s, 0.08, -0.02], sway: 0.5 }); });
    L({ seg, a: [8, 180], b: [98, 181], w: 0.18, t: 0.105, h: [0.03, 0.1, 0.27], out: 1.75, round: 0.85, fat: 0.44, tip: [0, 0.08, -0.03], sway: 0.5 }); S2(s => L({ seg, a: [6, 128 * s], b: [60, 135 * s], w: 0.155, t: 0.135, h: [0.035, 0.12, 0.3], out: 1.95, round: 0.95, fat: 0.4, tip: [0.015 * s, 0.035, -0.02], sway: 0.5 })); L({ seg, a: [4, 180], b: [35, 180], w: 0.14, t: 0.14, h: [0.03, 0.12, 0.34], out: 1.95, round: 0.95, fat: 0.38, tip: [0, 0.05, -0.03], sway: 0.7 });
    S2(s => L({ seg, a: [6, 60 * s], b: [95, 58 * s], w: 0.135, t: 0.07, h: [0.03, 0.074, 0.068], fat: 0.58 })); L({ seg, a: [6, -46], b: [89.5, -42], w: 0.145, t: 0.076, h: [0.035, 0.086, 0.085], bow: 0.012, fat: 0.62 }); L({ seg, a: [6, 43], b: [89, 41], w: 0.145, t: 0.076, h: [0.035, 0.086, 0.085], bow: -0.012, fat: 0.62 }); L({ seg, a: [5, -28], b: [83.5, -21], w: 0.135, t: 0.078, h: [0.04, 0.094, 0.092], fat: 0.62 }); L({ seg, a: [5, 26], b: [82, 20], w: 0.135, t: 0.078, h: [0.04, 0.094, 0.092], fat: 0.62 }); L({ seg, a: [4, 0], b: [86, -1.5], w: 0.145, t: 0.084, h: [0.045, 0.104, 0.1], fat: 0.62 });
    S2(s => L({ seg, a: [40, 142 * s], b: [35, 44 * s], w: 0.135, t: 0.15, h: [0.0, 0.1, 0.33], out: 2, round: 1, tip: [0.03 * s, 0.03, -0.02], fat: 0.36, sway: 1 })); L({ seg, a: [20, 184], b: [13, 6], w: 0.155, t: 0.17, h: [0.03, 0.13, 0.36], out: 2, round: 1, tip: [0.02, 0.02, -0.02], fat: 0.38, sway: 1 });
    return hairOf(H, [5200, 1300], LINE, { cell: 0.03 });
  },
  /** 清爽短髮：瀏海微微往上撥 */
  short1() { const H = hairKit(HR); skirt(H, { back: 117, side: 102 }); crown(H, [[180, 72], [148, 74], [-148, 74], [112, 76], [-112, 76], [78, 84, 0.16], [-78, 84, 0.16]]); for (const [p, t] of [[-50, 72], [-27, 65], [-5, 67], [18, 64], [43, 71]]) H.lock({ a: [6, p - 6], b: [t, p + 7], w: 0.15, t: 0.09, h: [0.045, 0.12, 0.15], tip: [0.015, 0.035, 0.02], fat: 0.5, round: 0.6 }); H.lock({ a: [22, 200], b: [15, 40], w: 0.12, t: 0.12, h: [0.02, 0.1, 0.22], out: 1.8, round: 0.9, fat: 0.4, sway: 1 }); return hairOf(H, [2300, 560]); },
  /** 往上抓的瀏海 */
  short2() { const H = hairKit(HR); skirt(H, { back: 114, side: 100 }); crown(H, [[180, 76], [146, 78], [-146, 78], [110, 78], [-110, 78]]); S2(s => H.lock({ a: [60, 64 * s], b: [30, 128 * s], w: 0.17, t: 0.09, h: [0.02, 0.09, 0.1], fat: 0.5 })); for (const [p, q, h] of [[-46, -60, 0.17], [-28, -36, 0.21], [-9, -10, 0.24], [11, 14, 0.235], [30, 38, 0.2], [48, 62, 0.16]]) H.lock({ a: [63, p], b: [20, q], w: 0.125, t: 0.12, h: [0.02, 0.14, h], fat: 0.42, round: 0.7, out: 1.3, tip: [0, 0.02, -0.03], sway: 0.8 }); return hairOf(H, [2300, 560], [[0, 0.27], [0.75, 0.24], ...LINE.slice(2)]); },
  /** 瀏海放下來的短髮 */
  short3() { const H = hairKit(HR); skirt(H, { back: 119, side: 104 }); crown(H, [[180, 78], [146, 80], [-146, 80], [108, 82], [-108, 82], [74, 90, 0.15], [-74, 90, 0.15]]); for (const [p, t] of [[-54, 88], [-32, 80], [-11, 83], [10, 78], [31, 82], [53, 88]]) H.lock({ a: [6, p], b: [t, p + 3], w: 0.13, t: 0.078, h: [0.04, 0.094, 0.09], fat: 0.62, bow: 0.012 }); H.lock({ a: [18, 190], b: [10, 20], w: 0.12, t: 0.11, h: [0.02, 0.1, 0.19], out: 1.8, round: 0.9, fat: 0.4, sway: 1 }); return hairOf(H, [2300, 560]); },
  /** 旁分 */
  side1() { const H = hairKit(HR), a = [20, 44]; skirt(H, { back: 117, side: 102 }); for (const [t, p, w] of [[74, 176, 0.19], [76, 142, 0.19], [78, 108, 0.18], [78, -152, 0.19], [80, -118, 0.19], [84, 80, 0.15], [82, 62, 0.13]]) H.lock({ a, b: [t, p], w, t: 0.085, h: [0.03, 0.1, 0.09], fat: 0.55 }); for (const [t, p, bow] of [[88, -84, 0.05], [86, -60, 0.08], [78, -38, 0.1], [70, -14, 0.1], [64, 10, 0.07]]) H.lock({ a, b: [t, p], w: 0.155, t: 0.1, h: [0.045, 0.15, 0.1], bow, fat: 0.5 }); return hairOf(H, [2300, 560]); },
  /** 中分，瀏海往兩邊彎 */
  side2() { const H = hairKit(HR); skirt(H, { back: 119, side: 104 }); crown(H, [[180, 78], [146, 80], [-146, 80], [110, 82], [-110, 82]]); S2(s => { for (const [t, p, bow] of [[92, 74, -0.03], [88, 56, -0.05], [78, 40, -0.07]]) H.lock({ a: [16, 5 * s], b: [t, p * s], w: 0.15, t: 0.095, h: [0.04, 0.14, 0.09], bow: bow * s, fat: 0.5 }); }); return hairOf(H, [2200, 540]); },
  /** 香菇頭 */
  bowl() { const H = hairKit(HR); const o = { t: 0.085, h: [0.04, 0.105, 0.085], blunt: 0.72, fat: 0.62 }; for (let i = 0; i < 14; i++) { const p = (i + 0.5) / 14 * 360 - 180, q = Math.abs(p); H.lock({ ...o, a: [4, p], b: [q < 50 ? 80 : q < 105 ? mix(82, 98, sstep(50, 105, q)) : mix(98, 114, sstep(105, 150, q)), p], w: 0.19 }); } return hairOf(H, [1900, 480]); },
  /** 及下巴的鮑伯頭 */
  bob() { const H = hairKit(HR); for (const p of [-42, -21, 0, 21, 42]) H.lock({ a: [5, p], b: [80, p], w: 0.135, t: 0.08, h: [0.045, 0.1, 0.085], blunt: 0.55, fat: 0.62 }); hang(H, [62, 86, 112, 138, 164, -62, -86, -112, -138, -164, 180], p => -0.5 + 0.05 * sstep(100, 180, Math.abs(p)), { w: 0.17, blunt: 0.6, curl: 0.09 }); return hairOf(H, [2100, 520]); },
  /** 長直髮 */
  long1() { const H = hairKit(HR); for (const [p, t] of [[-46, 86], [-24, 80], [-3, 79], [18, 78], [40, 84]]) H.lock({ a: [5, 24], b: [t, p], w: 0.14, t: 0.08, h: [0.045, 0.105, 0.085], fat: 0.6, bow: 0.02 }); hang(H, [60, -60], () => -0.6, { w: 0.115, blunt: 0.45, curl: 0.05 }); hang(H, [84, 108, 132, 156, -84, -108, -132, -156, 180], p => -0.92 - 0.05 * Math.cos(p / 57.3), { w: 0.18, blunt: 0.35, curl: -0.02, tuck: 1, sway: 0.5 }); return hairOf(H, [2300, 560]); },
  /** 馬尾 */
  long2() { const H = hairKit(HR), tie = [58, 180]; sideLocks(H); for (const [p, t] of [[-50, 88], [-28, 80], [-6, 77], [16, 79], [40, 86]]) H.lock({ a: [6, -30], b: [t, p], w: 0.135, t: 0.08, h: [0.045, 0.105, 0.085], fat: 0.6, bow: -0.02 }); S2(s => { for (const [t, p] of [[76, 72], [103, 106], [114, 132], [119, 160]]) H.lock({ a: [t, p * s], b: tie, w: 0.16, t: 0.06, h: [0.012, 0.055, 0.03], fat: 0.5 }); H.lock({ a: [16, 60 * s], b: tie, w: 0.2, t: 0.075, h: [0.03, 0.07, 0.03], fat: 0.5 }); H.lock({ a: [14, 72 * s], b: [100, 70 * s], w: 0.09, t: 0.06, h: [0.03, 0.07, 0.05], fat: 0.5 }); }); H.lock({ a: [4, 180], b: tie, w: 0.2, t: 0.08, h: [0.03, 0.07, 0.03], fat: 0.5 }); const o = H.surf(dirOf(tie), 0.07), n = dirOf(tie), tail = k => smooth([o, [o[0] + k * 0.03, o[1] + 0.05, o[2] - 0.13], [o[0] + k * 0.075, o[1] - 0.12, o[2] - 0.24], [o[0] + k * 0.08, o[1] - 0.42, o[2] - 0.22], [o[0] + k * 0.04, o[1] - 0.72, o[2] - 0.12]], 20); for (const k of [-1, 0.1, 1]) H.strand(tail(k), [k * 0.4, 0.9, -0.3], { w: 0.12, t: 0.12, round: 0.9, fat: 0.42, sway: 1 }); const root = H.surf(n, 0.012); return [...hairOf(H, [2300, 560], LINE, { h: 0.026 }), { m: meshify((x, y, z) => ell(x - root[0], y - root[1], z - root[2], 0.125, 0.115, 0.1), [-0.16, 0.16, root[1] - 0.15, root[1] + 0.15, root[2] - 0.14, root[2] + 0.14], 0.024), slot: 'HAIR', kind: 'hair', tint: () => [0.95, 0.95, 0.95], tri: [150, 60] }, { m: tube(smooth(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2, u = [1, 0, 0], v = [0, -n[2], n[1]]; return o.map((c, k) => c - n[k] * 0.01 + (u[k] * Math.cos(a) + v[k] * Math.sin(a)) * 0.075); }), 24, true), 0.028, { closed: true, sides: 8 }), slot: 'TOP', tri: [160, 60] }]; },
  /** 貼頭的短髮：給要戴帽子的人 */
  flat() { const H = hairKit(HR); flatLocks(H); return hairOf(H, [1100, 320], LINE, { h: 0.022 }); },
  /** 盤起來、兩側留細長鬢角：和服、韓服、舞衣這類有髮飾的 */
  updo() { const H = hairKit(HR); flatLocks(H); sideLocks(H); return hairOf(H, [1500, 420], LINE, { h: 0.022 }); },
  /** 戴帽子的鮑伯頭：頭頂貼平，兩側和後面到下巴 */
  hatbob() { const H = hairKit(HR); flatLocks(H); hang(H, [64, 88, 114, 140, 166, -64, -88, -114, -140, -166, 180], p => -0.5 + 0.05 * sstep(100, 180, Math.abs(p)), { w: 0.165, blunt: 0.6, curl: 0.08, h0: 0.012, h1: 0.05 }); return hairOf(H, [2000, 520], LINE, { h: 0.022 }); },
  /** 很短的平頭 */
  buzz() { return [{ m: under([[0, 0.29], [0.62, 0.275], [0.86, 0.23], [0.95, 0.12], [1.12, 0.075], [1.3, 0.02], [1.6, 0.05], [1.76, 0.03], [1.95, -0.1], [2.3, -0.24], [3.15, -0.29]], 0.022, 0.024), slot: 'HAIR', kind: 'buzz', tri: [760, 220] }]; },
  /** 捲髮 */
  curly() { const R = rng(4), P = []; for (let i = 0; i < 74; i++) { const y = 1 - (i + 0.5) / 74 * 0.86, a = i * 2.39996, r = Math.sqrt(1 - y * y), n = [r * Math.sin(a), y, r * Math.cos(a)]; if (n[2] > 0.72 && y < 0.5) continue; P.push([...n.map((c, k) => c * (HR[k] + 0.018)), 0.08 + 0.02 * R()]); } const f = (x, y, z) => { let d = ball(x, y, z) - 0.02 + 0.4 * Math.max(0, 0.16 - y); for (const q of P) { const e = Math.hypot(x - q[0], y - q[1], z - q[2]) - q[3]; if (e < d + 0.05) d = smin(d, e, 0.03); } return d; }; return [{ m: meshify(f, [-0.74, 0.74, 0.02, 0.76, -0.72, 0.72], 0.03), slot: 'HAIR', kind: 'buzz', tri: [1900, 460] }, { m: under([[0, 0.29], [0.62, 0.275], [0.86, 0.23], [0.95, 0.12], [1.12, 0.075], [1.3, 0.02], [1.6, 0.05], [1.76, 0.03], [1.95, -0.1], [2.3, -0.24], [3.15, -0.29]], 0.018), slot: 'HAIR', kind: 'buzz', tri: [260, 90] }]; },
};
/** 貼著頭的一層短髮束 */
function flatLocks(H) { const o = { t: 0.036, h: [0.018, 0.03, 0.032], fat: 0.6 }; for (const [p, t] of [[-50, 84], [-25, 77], [0, 79], [25, 76], [50, 84]]) H.lock({ ...o, a: [8, p], b: [t, p + 3], w: 0.15 }); S2(s => { for (const [p, t, h] of [[76, 96, 0], [104, 104, 0.012], [130, 113, 0], [156, 117, 0.012]]) H.lock({ ...o, a: [10, p * s], b: [t, p * s], w: 0.185, h: [0.018, 0.03 + h, 0.032 + h] }); }); H.lock({ ...o, a: [10, 180], b: [119, 180], w: 0.2, h: [0.024, 0.052, 0.054] }); }
/** 耳朵前面兩束細長的鬢髮，從正面看得出是長頭髮綁起來 */
function sideLocks(H) { hang(H, [71, -71], () => -0.47, { w: 0.078, blunt: 0.12, curl: 0.05, h0: 0.02, h1: 0.06, sway: 0.35 }); }
/** 兩側與後面往下垂的長髮：先貼著頭，過了耳朵就直直垂下 */
function hang(H, ps, bottom, { w, blunt, curl = 0, tuck = 0, sway = 0.2, h0 = 0.04, h1 = 0.085 }) { for (const p of ps) { const y1 = bottom(p), P = [], q = Math.abs(p); for (let i = 0; i <= 9; i++) P.push(H.surf(dirOf([mix(6, 84, i / 9), p]), mix(h0, h1, i / 9))); const e = P[9], r = Math.hypot(e[0], e[2]), u = [e[0] / r, e[2] / r]; for (let i = 1; i <= 13; i++) { const v = i / 13, y = mix(e[1], y1, v), k = r + 0.012 * Math.sin(v * 3.14) - curl * Math.pow(v, 2.4) - tuck * 0.13 * sstep(0.2, 0.75, v) * sstep(70, 130, q); P.push([u[0] * k, y, u[1] * k]); } H.strand(P, dirOf([6, p]).map((c, i) => c / HR[i]), { w, t: 0.085, fat: 0.6, blunt, sway }); } }

/* ---------- 帽子 ---------- */
const ring = (rx, rz, r, y, n = 40) => tube(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [rx * Math.sin(a), y, rz * Math.cos(a)]; }), r, { closed: true, sides: 10, up: () => [0, 1, 0] });
/** 警察帽：帽圍、比較大的帽頂、黑色帽簷、金色帽徽 */
const copCap = () => {
  const brim = z => 0.225 - 0.34 * Math.max(0, z - 0.42), top = (x, y, z) => { const yy = y - 0.12 * z; let d = ov(x, yy, z, [0, 0.405, 0.0], [0.71, 0.14, 0.69]); d = smin(d, ov(x, yy, z, [0, 0.43, 0.22], [0.5, 0.165, 0.42]), 0.08); return smax(d, 0.355 - yy, 0.02); };
  const band = (x, y, z) => smax(smax((Math.hypot(x / 0.6, z / 0.585) - 1) * 0.58, y - 0.4 - 0.12 * z, 0.015), brim(z) - 0.014 - y, 0.015), visor = (x, y, z) => { const r = Math.hypot(x / 0.62, (z - 0.03) / 0.72); return smax(smax((r - 1) * 0.6, 0.4 - z, 0.03), Math.abs(y - brim(z)) - 0.016, 0.014); };
  const badge = (x, y, z) => smax(smax(Math.abs(x) * 0.8 + Math.abs(y - 0.487) * 0.7 - 0.052, Math.abs(top(x, y, z) - 0.004) - 0.018, 0.012), 0.45 - z, 0.01);
  return [{ m: meshify(top, [-0.78, 0.78, 0.2, 0.74, -0.78, 0.78], 0.034), slot: 'CAP', kind: 'twill', tri: [460, 150] }, { m: meshify(band, [-0.66, 0.66, 0.08, 0.54, -0.64, 0.64], 0.03), slot: 'FIX', color: '#171b28', tri: [300, 100] }, { m: meshify(visor, [-0.66, 0.66, 0.05, 0.3, 0.34, 0.8], 0.022), slot: 'FIX', color: '#141823', kind: 'gloss', tri: [220, 80] }, { m: meshify(badge, [-0.1, 0.1, 0.38, 0.6, 0.5, 0.76], 0.011), slot: 'FIX', color: '#f0c743', kind: 'metal', tri: [120, 50] }];
};
/** 帽子底下的頭頂壓低一點，才不會從帽頂穿出來 */
const press = (list, y0, k) => list.map(p => ({ ...p, m: { ...p.m, pos: p.m.pos.map((v, i) => (i % 3 === 1 && v > y0 ? y0 + (v - y0) * k : v)) } }));
/** 老校長的軟帽 */
const fieldCap = () => { const crownF = (x, y, z) => { const q = Math.hypot(x / 0.605, z / 0.59); let d = (q - 1 + 0.08 * sstep(0.35, 0.62, y)) * 0.55; d = smax(d, y - 0.6 + 0.05 * Math.cos(z * 3), 0.07); return smax(d, 0.2 - 0.3 * Math.max(0, z - 0.42) - y, 0.02); }, visor = (x, y, z) => { const r = Math.hypot(x / 0.56, (z - 0.05) / 0.74), c = y - 0.235 + 0.3 * Math.max(0, z - 0.42); return smax(smax((r - 1) * 0.55, 0.42 - z, 0.03), Math.abs(c) - 0.017, 0.014); }; return [{ m: meshify(crownF, [-0.68, 0.68, 0.14, 0.7, -0.66, 0.66], 0.034), slot: 'CAP', kind: 'twill', tri: [420, 140] }, { m: ring(0.606, 0.592, 0.02, 0.29), slot: 'CAP', tint: () => [0.8, 0.8, 0.8], tri: [200, 80] }, { m: meshify(visor, [-0.6, 0.6, 0.05, 0.3, 0.36, 0.84], 0.022), slot: 'CAP', tint: () => [0.86, 0.86, 0.86], tri: [200, 80] }]; };
/** 泳帽與蛙鏡 */
export const swimCap = () => { const L = curve([[0, 0.2], [0.9, 0.17], [1.35, 0.0], [1.6, -0.02], [1.95, -0.13], [2.5, -0.2], [3.15, -0.22]]), c = (x, y, z) => smax(ell(x, y - 0.01, z, 0.617, 0.57, 0.592), (L(Math.abs(Math.atan2(x, z))) - y) * 0.85, 0.025), gx = 0.15, gy = 0.235, gz = 0.55, gog = (x, y, z) => { const ax = Math.abs(x) - gx, v = y - gy, w = z - gz + 0.5 * x * x + 0.42 * v, r = Math.hypot(ax / 1.18, v); return smin(Math.hypot(Math.max(Math.abs(r - 0.088) - 0.004, 0), w) - 0.023, cap(x, v, w, -0.05, 0.01, 0, 0.05, 0.01, 0, 0.016), 0.02); }; const strap = ring(0.612, 0.575, 0.024, 0.225, 44);
  return [{ m: meshify(c, [-0.68, 0.68, -0.3, 0.66, -0.66, 0.66], 0.036), slot: 'CAP', kind: 'gloss', tri: [700, 220] }, { m: meshify(gog, [-0.31, 0.31, 0.1, 0.37, 0.4, 0.62], 0.013), slot: 'FIX', color: '#27304f', kind: 'gloss', tri: [420, 140] }, { m: join([1, -1].map(s => meshify((x, y, z) => ell(x - gx * s, y - gy, z - gz + 0.03 + 0.42 * (y - gy), 0.1, 0.086, 0.034), [gx * s - 0.12, gx * s + 0.12, gy - 0.1, gy + 0.1, 0.42, 0.62], 0.02))), slot: 'FIX', color: '#8fd6f2', kind: 'gloss', tri: [120, 50] }, { m: strap, slot: 'FIX', color: '#27304f', tri: [260, 90] }]; };
const HATLINE = [[0, 0.24], [0.8, 0.22], [1.0, 0.14], [1.14, 0.1], [1.27, 0.09], [1.6, 0.09], [1.76, 0.05], [1.92, -0.09], [2.2, -0.23], [2.65, -0.29], [3.15, -0.3]];
function hatHair(tri = [700, 220]) { const H = hairKit(HR), o = { t: 0.045, h: [0.018, 0.034, 0.04], fat: 0.6 }; S2(s => { H.lock({ ...o, a: [40, 78 * s], b: [101, 78 * s], w: 0.1 }); for (const [p, t, h] of [[104, 104, 0.012], [130, 113, 0], [156, 116, 0.012]]) H.lock({ ...o, a: [40, p * s], b: [t, p * s], w: 0.185, h: [0.018, 0.034 + h, 0.04 + h] }); }); H.lock({ ...o, a: [40, 180], b: [118, 180], w: 0.2, h: [0.022, 0.056, 0.06] }); for (const [p, t] of [[-34, 76], [-10, 73], [16, 75], [38, 78]]) H.lock({ ...o, a: [30, p], b: [t, p + 4], w: 0.14 }); return hairOf(H, tri, HATLINE, { h: 0.02 }); }

export const HEADS = {
  ...Object.fromEntries(Object.entries(STYLES).map(([k, f]) => [k, () => [skull(), ...f()]])),
  cop: () => [...press([skull(), ...hatHair()], 0.32, 0.7), ...copCap()],
  oldcap: () => [...press([skull(), ...hatHair()], 0.32, 0.7), ...fieldCap(), { m: join([1, -1].map(s => { const H = hairKit([0.56, 0.5, 0.53]); H.strand(smooth([[0.004 * s, -0.182, 0.535], [0.05 * s, -0.196, 0.55], [0.1 * s, -0.215, 0.535], [0.14 * s, -0.215, 0.515]], 14), [0, 0.4, 1], { w: 0.034, t: 0.034, round: 0.8, fat: 0.34 }); return H.mesh(); })), slot: 'BROW', tri: [180, 70], ao: false }],
  swim: () => [skull(), ...swimCap()],
  /** 沒有頭髮：全角色設定把頭髮卸下時用 */
  bald: () => [skull()],
  eagle: eagleHead,
};
