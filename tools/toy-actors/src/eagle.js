/** 主角變身的雄鷹：蓬鬆大白頭、粗黑眉、黃鳥喙、藍色隊服、咖啡色翅膀和鳥爪，設計照遊戲原本的版本。單位同 heads.js */
import { hairKit } from './hair-kit.js';
import { blend, cap, clamp, drop, ell, ell2, join, meshify, mirror, mix, noise, ov, poly2, seg2, smax, smin, smooth, sstep, tube } from './kit.js';
const ER = [0.64, 0.585, 0.6], both = m => join([m, mirror(m)]), S2 = f => { f(1); f(-1); };
export const eagleFace = (x, y, z) => smin(ov(x, y, z, [0, 0.02, -0.005], ER), ov(Math.abs(x), y, z, [0.29, -0.2, 0.2], [0.25, 0.22, 0.27]), 0.16);
const beakTop = (x, y, z) => { let d = cap(x, y, z, 0, -0.135, 0.46, 0, -0.165, 0.66, 0.15, 0.1); d = smin(d, cap(x, y, z, 0, -0.165, 0.66, 0, -0.262, 0.752, 0.1, 0.03), 0.05); d = smax(d, -0.225 - 0.9 * Math.max(0, z - 0.62) - y, 0.02); return smax(d, -ov(Math.abs(x), y, z, [0.082, -0.095, 0.655], [0.014, 0.022, 0.028]), 0.012); };
const beakLow = open => (x, y, z) => { const yy = y + 0.235 + open * Math.max(0, z - 0.42), d = cap(x, yy, z, 0, 0, 0.46, 0, -0.005, 0.66, 0.112, 0.055); return smax(d, yy + 0.012, 0.016); };
export const eagleHead = () => {
  const H = hairKit(ER), L = H.lock;
  /* 脖子一圈短短蓬蓬的羽毛；後腦多兩排，像瓦片一樣疊 */
  for (let i = 0; i < 15; i++) { const p = (i + 0.5) / 15 * 360 - 180, q = Math.abs(p); L({ a: [q < 60 ? 112 : 104, p], b: [q < 60 ? 136 : 131, p], w: 0.155, t: 0.075, h: [-0.01, 0.035, 0.07], out: 1.2, blunt: 0.22, fat: 0.5 }); }
  for (const [t0, t1, n, from] of [[78, 113, 9, 78], [50, 88, 7, 88]]) for (let i = 0; i < n; i++) { const p = mix(from, 360 - from, (i + 0.5) / n); L({ a: [t0, p], b: [t1, p], w: 0.2, t: 0.055, h: [-0.012, 0.022, 0.05], blunt: 0.3, fat: 0.58 }); }
  /* 臉頰兩側翹起來的一撮 */
  S2(s => { for (const [t0, t1, p0, p1, h, w] of [[88, 119, 62, 78, 0.12, 0.13], [80, 104, 70, 90, 0.15, 0.13], [72, 90, 78, 100, 0.13, 0.12]]) L({ a: [t0, p0 * s], b: [t1, p1 * s], w, t: 0.085, h: [-0.012, 0.045, h], out: 1.5, blunt: 0.12, round: 0.8, fat: 0.5 }); });
  /* 頭頂的羽冠 */
  for (const [p, t1, h, w] of [[-62, 40, 0.13, 0.12], [62, 40, 0.13, 0.12], [-34, 30, 0.24, 0.135], [34, 30, 0.24, 0.135], [0, 24, 0.36, 0.15]]) L({ a: [30, p * 0.7], b: [t1, 180 + (p < 0 ? 1 : -1) * (180 - Math.abs(p) * 1.9) * (p ? 0.5 : 0)], w, t: 0.12, h: [-0.01, 0.1, h], out: 1.8, round: 0.95, fat: 0.42, tip: [p * 0.0012, 0.02, -0.05], sway: 1 });
  const tint = (x, y, z) => { const ax = Math.abs(x); return blend([1, 1, 1], [1, 0.79, 0.66], 0.9 * (1 - sstep(0.15, 1.15, Math.hypot((ax - 0.335) / 0.095, (y + 0.215) / 0.062))) * sstep(0.1, 0.25, z)); };
  return [
    { m: meshify(eagleFace, [-0.72, 0.72, -0.6, 0.68, -0.66, 0.66], 0.03), slot: 'SKIN', tint, tri: [1100, 320] }, { m: H.mesh(), slot: 'HAIR', tri: [2600, 640] },
    { m: meshify(beakTop, [-0.18, 0.18, -0.32, 0.04, 0.4, 0.8], 0.0145), slot: 'FIX', color: '#ffbf3f', kind: 'gloss', tint: (x, y, z) => blend([1, 1, 1], [0.94, 0.78, 0.6], sstep(0.68, 0.76, z)), tri: [460, 150] },
  ];
};
const E0 = [0.2, -0.035], bead = (cx, cy, off, a, b, c, cell) => { const q = drop(eagleFace, cx, cy, off)[0]; return meshify((x, y, z) => ell(x - q[0], y - q[1], z - q[2], a, b, c), [q[0] - a - 0.012, q[0] + a + 0.012, q[1] - b - 0.012, q[1] + b + 0.012, q[2] - c - 0.012, q[2] + c + 0.012], cell); };
export const eagleFaceParts = () => {
  const e = { bone: 'eyes', ao: false }, arc = [...Array(13)].map((_, i) => { const u = i / 6 - 1; return drop(eagleFace, E0[0] + u * 0.082, E0[1] + 0.055 * (1 - u * u) - 0.02, 0.012); });
  return [
    { m: both(bead(...E0, -0.012, 0.102, 0.118, 0.042, 0.017)), slot: 'FIX', color: '#ffffff', kind: 'eye', tri: [260, 90], ...e },
    { m: both(bead(E0[0] - 0.012, E0[1] - 0.006, 0.02, 0.062, 0.08, 0.028, 0.012)), slot: 'FIX', color: '#2a1a1c', kind: 'eye', tint: (x, y) => blend([1, 1, 1], [2.6, 2.1, 1.9], sstep(-0.05, -0.115, y)), tri: [220, 80], ...e },
    { m: join([1, -1].flatMap(s => { const a = bead(E0[0] - 0.012 - 0.018 * s, E0[1] + 0.026, 0.042, 0.022, 0.027, 0.012, 0.0075), b = bead(E0[0] - 0.012 + 0.017 * s, E0[1] - 0.038, 0.042, 0.011, 0.011, 0.008, 0.006); return s > 0 ? [a, b] : [mirror(a), mirror(b)]; })), slot: 'FIX', color: '#ffffff', kind: 'glow', tri: [140, 50], ...e },
    { m: both(tube(arc.map(q => q[0]), 0.0155, { up: i => arc[i][1], flat: 0.7, sides: 8 })), slot: 'FIX', color: '#2a1a1c', bone: 'eyes2', tri: [260, 90], ao: false },
    { m: both((() => { const P = smooth([[0.085, 0.085], [0.17, 0.135], [0.265, 0.165], [0.335, 0.15]].map(v => [...v, 0]), 16).map(v => drop(eagleFace, v[0], v[1], 0.01)); return tube(P.map(q => q[0]), 0.033, { up: i => P[i][1], flat: 0.55, sides: 8, taper: 0.22 }); })()), slot: 'BROW', bone: 'brows', tri: [260, 90], ao: false },
    { m: meshify(beakLow(0), [-0.14, 0.14, -0.38, -0.2, 0.36, 0.74], 0.016), slot: 'FIX', color: '#f2a92f', kind: 'gloss', bone: 'mouth', tri: [160, 60], ao: false },
    { m: meshify(beakLow(0.42), [-0.14, 0.14, -0.5, -0.2, 0.36, 0.74], 0.016), slot: 'FIX', color: '#f2a92f', kind: 'gloss', bone: 'mouth2', tri: [160, 60], ao: false },
    { m: meshify((x, y, z) => cap(x, y + 0.262, z, 0, 0, 0.44, 0, -0.045, 0.6, 0.082, 0.04), [-0.1, 0.1, -0.4, -0.16, 0.34, 0.66], 0.018), slot: 'FIX', color: '#b8453f', bone: 'mouth2', tri: [110, 40], ao: false },
  ];
};
/** 隊服與翅膀：topF、slab、hoop、crewCollar、hem 由 bodies.js 傳進來 */
export const eagleTop = ({ neck, topF, hoop, slab, plainTop }) => {
  const A = (m, slot, tri, o = {}) => ({ m, slot, bone: 'arm', tri, ...o }), digit = [poly2([[-0.158, 0.915], [-0.126, 0.95], [-0.126, 0.79]], 0.017), (x, y) => Math.abs(ell2(x + 0.022, y - 0.87, 0.052, 0.08)) - 0.017, (x, y) => Math.abs(ell2(x - 0.118, y - 0.87, 0.052, 0.08)) - 0.017], num = (x, y) => Math.min(...digit.map(f => f(x, y)));
  /** 一片片羽毛排成的扇形；z 前後、y 上下、x 是厚度方向 */
  const fan = (F, r, x0, t, k = 0.012) => (x, y, z) => { let d = 9; for (const [a, b] of F) d = smin(d, seg2(z, y, a, b, r), k); const c = x - x0 + 0.5 * (z + 0.05) ** 2 + 0.06 * Math.max(0, -y - 0.25), e = [d, Math.abs(c) - t]; return Math.min(Math.max(e[0], e[1]), 0) + Math.hypot(Math.max(e[0] + 0.012, 0), Math.max(e[1] + 0.012, 0)) - 0.012; };
  const prim = fan([[[0.0, -0.2], [0.03, -0.72]], [[-0.02, -0.2], [-0.055, -0.715]], [[-0.04, -0.18], [-0.135, -0.655]], [[-0.05, -0.16], [-0.2, -0.56]], [[-0.05, -0.14], [-0.245, -0.44]]], 0.057, 0.02, 0.022), sec = fan([[[0.02, -0.06], [0.05, -0.47]], [[-0.01, -0.06], [-0.035, -0.46]], [[-0.04, -0.06], [-0.115, -0.4]], [[-0.05, -0.04], [-0.18, -0.31]]], 0.064, 0.022, 0.038);
  const sho = (x, y, z) => { const a = Math.max(0, -y - 0.05); let d = ov(x, y, z, [0.0, -0.07, -0.012], [0.112, 0.175, 0.142]); d = smin(d, ell(x, y, z, 0.1, 0.1, 0.1), 0.05); return d + 0.012 * Math.cos(z * 42) * sstep(0.02, 0.14, a); }, tips = (y0, y1, a, b) => (x, y) => blend(a, b, sstep(y0, y1, y)), W = [-0.12, 0.28, -0.82, 0.02, -0.33, 0.16];
  const turn = f => (x, y, z) => { const c = Math.cos(0.62), q = Math.sin(0.62) * sstep(0.02, -0.16, y); const n = Math.hypot(mix(1, c, sstep(0.02, -0.16, y)), q), C = mix(1, c, sstep(0.02, -0.16, y)) / n, Q = q / n; return f(x * C + z * Q, y, -x * Q + z * C); };
  return [neck(), { m: meshify(topF(0, 0.69), [-0.48, 0.48, 0.58, 1.36, -0.34, 0.36], 0.022, { eps: 0.003 }), slot: 'TOP', kind: 'knit', tri: [900, 260] },
    { m: hoop(0.165, 1.262, 0.014, 0.03, 0.95, 0.03, 0.017, 0.24), slot: 'TOP2', kind: 'rib', tri: [240, 80] }, { m: hoop(0.333, 0.672, 0.026, 0.018, 0.83, 0, 0.022), slot: 'TOP2', kind: 'rib', tri: [260, 90] },
    { m: slab(plainTop, (x, y, z) => smax(num(x, y), 0.06 - z, 0.01), 0.006, 0.007, [-0.21, 0.21, 0.75, 1.0, 0.08, 0.36], 0.0095), slot: 'SHIRT', tri: [420, 220] },
    A(meshify(turn(prim), W, 0.0165), 'PANTS', [700, 200], { tint: tips(-0.5, -0.74, [0.74, 0.72, 0.72], [0.54, 0.52, 0.54]) }), A(meshify(turn(sec), [-0.12, 0.24, -0.56, 0.06, -0.28, 0.16], 0.0165), 'PANTS', [560, 170], { tint: tips(-0.28, -0.5, [0.98, 0.97, 0.96], [1.2, 1.2, 1.2]) }), A(meshify(sho, [-0.14, 0.14, -0.29, 0.13, -0.18, 0.16], 0.0185), 'PANTS', [380, 120], { tint: tips(-0.04, -0.2, [1.08, 1.08, 1.08], [1.27, 1.27, 1.27]) })];
};
export const eagleBottom = ({ shortsF, foot, LX }) => {
  const L = (m, slot, tri, o = {}) => ({ m, slot, bone: 'leg', tri, ...o }), HB = [-0.38, 0.38, 0.2, 0.88, -0.32, 0.33], F0 = shortsF(0.36, 0.006);
  const fluff = (x, y, z) => { const ax = Math.abs(x) - LX, a = Math.atan2(ax, z); return F0(x, y - 0.014 * Math.cos(a * 7) * sstep(0.52, 0.42, y), z) - 0.008 * Math.cos(a * 7) * sstep(0.55, 0.4, y); };
  const claw = (x, y, z) => { let d = cap(x, y, z, 0, 0.42, 0, 0, 0.1, 0, 0.056, 0.05); for (const [tx, tz] of [[-0.088, 0.2], [0, 0.235], [0.088, 0.2], [0, -0.13]]) d = smin(d, cap(x, y, z, 0, 0.075, 0.01, tx, 0.044, tz, 0.055, 0.044), 0.03); return smax(d + 0.003 * Math.cos(y * 95) * sstep(0.12, 0.2, y), 0.002 - y, 0.012); };
  const nails = (x, y, z) => { let d = 9; for (const [tx, tz] of [[-0.088, 0.2], [0, 0.235], [0.088, 0.2], [0, -0.13]]) { const s = Math.sign(tz); d = Math.min(d, cap(x, y, z, tx * 1.05, 0.05, tz + 0.03 * s, tx * 1.12, 0.014, tz + 0.082 * s, 0.027, 0.006)); } return d; };
  return [{ m: meshify(fluff, HB, 0.022, { eps: 0.003 }), slot: 'PANTS', bone: 'hips', tri: [800, 240], tint: (x, y) => blend([1, 1, 1], [1.22, 1.22, 1.22], sstep(0.52, 0.38, y)) }, L(meshify(foot(claw), [0, 0.36, -0.02, 0.5, -0.22, 0.33], 0.0185), 'FIX', [420, 130], { color: '#f4ae35' }), L(meshify(foot(nails), [0.0, 0.36, -0.01, 0.09, -0.26, 0.36], 0.0105), 'FIX', [160, 50], { color: '#4a3b36', kind: 'gloss' })];
};
void clamp; void mix; void noise;
