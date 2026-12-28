/** 校園裡的野生動物（小任務「政大的動物學生大盤點」）：黑冠麻鷺、食蟹獴、台北樹蛙、大冠鷲、山羌、臺灣藍鵲。
 *  做法跟 creatures.js 一樣，單位是遊戲公尺，+z 是臉。顏色直接寫在零件上（slot 用 FIX），不走配色表。
 *  體型是遊戲裡的大小，比真的大，拍照才看得清楚。 */
import { hairKit } from './hair-kit.js';
import { blend, cap, clamp, drop, ell, hex, join, meshify, mirror, mix, move, noise, ov, smax, smin, smooth, sstep, tube } from './kit.js';
const both = m => join([m, mirror(m)]), box = (c, r, p = 0.02) => [c[0] - r[0] - p, c[0] + r[0] + p, c[1] - r[1] - p, c[1] + r[1] + p, c[2] - r[2] - p, c[2] + r[2] + p];
const C = Object.fromEntries(Object.entries({ ink: '#231a1c', white: '#fbf6ea' }).map(([k, v]) => [k, hex(v)]));
/** 一個零件：color 是一個顏色，或 (x, y, z) => 顏色 */
const part = (m, color, tri, o = {}) => ({ m, slot: 'FIX', tri, bone: 'body', ...(typeof color === 'function' ? { tint: color, sharp: true } : { color }), ...o });
/** 沿著 f = 0 切成 [外, 內]，切口乾淨，花紋的邊才俐落 */
function cut(m, f) {
  const n = m.pos.length / 3, F = Array.from({ length: n }, (_, i) => f(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2])), R = [0, 1].map(() => ({ pos: [], nor: [], idx: [], map: new Map() }));
  const add = (r, a, b, t) => { const k = t ? (a < b ? a + '_' + b : b + '_' + a) : '' + a; if (r.map.has(k)) return r.map.get(k); for (const q of ['pos', 'nor']) for (let j = 0; j < 3; j++) r[q].push(m[q][a * 3 + j] * (1 - t) + (t ? m[q][b * 3 + j] * t : 0)); const id = r.pos.length / 3 - 1; r.map.set(k, id); return id; };
  for (let i = 0; i < m.idx.length; i += 3) for (const s of [0, 1]) { const P = [], T = [m.idx[i], m.idx[i + 1], m.idx[i + 2]], is = v => (F[v] < 0) === !!s; for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3]; if (is(a)) P.push(add(R[s], a, a, 0)); if (is(a) !== is(b)) P.push(add(R[s], a, b, F[a] / (F[a] - F[b]))); } for (let k = 1; k < P.length - 1; k++) R[s].idx.push(P[0], P[k], P[k + 1]); }
  return R.map(r => ({ pos: new Float32Array(r.pos), nor: new Float32Array(r.nor), idx: new Uint32Array(r.idx) }));
}
/** 表面 f 在 [x, y] 的位置和朝向。朝向混一點正前方，兩眼才會看同一邊 */
const spotOn = (f, x, y, z0) => { const [q, g] = drop(f, x, y, 0, z0), U = v => { const l = Math.hypot(...v); return v.map(c => c / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], n = U([g[0], g[1] * 0.8, g[2] + 0.35]), u = U(X([0, 1, 0], n)); return { q, n, u, v: X(n, u) }; };
/** 在那個位置放一顆橢圓珠子：dx、dy 沿著臉移動，off 往外推 */
const pearl = (F, dx, dy, off, r, cell) => { const c = [0, 1, 2].map(i => F.q[i] + F.u[i] * dx + F.v[i] * dy + F.n[i] * off), R = Math.max(...r), dot = (a, b, d, e) => a * e[0] + b * e[1] + d * e[2]; return meshify((x, y, z) => { const a = x - c[0], b = y - c[1], d = z - c[2]; return ell(dot(a, b, d, F.u), dot(a, b, d, F.v), dot(a, b, d, F.n), ...r); }, box(c, [R, R, R], cell * 1.6), cell); };
const bead = (f, x, y, off, r, cell, z0 = 1.4) => pearl(spotOn(f, x, y, z0), 0, 0, off, r, cell);
/** 眼睛：iris 不寫就是黑豆豆眼；寫了就是有顏色的眼圈加大大的黑瞳孔。都有兩個反光點 */
function eyes(f, [x, y], [a, b, c], { iris = null, pupil = 0.7, z0 = 1.4, look = 0.05 } = {}) {
  const k = { bone: 'eyes', ao: false }, P = iris ? pupil : 1, d = iris ? c * 0.5 : 0, L = [], R = spotOn(f, x, y, z0), S = spotOn(f, -x, y, z0), in0 = iris ? a * look : 0;
  if (iris) L.push(part(both(pearl(R, 0, 0, 0, [a, b, c], a * 0.13)), iris, [420, 110], { kind: 'eye', ...k }));
  L.push(part(both(pearl(R, -in0, 0, d, [a * P, b * P, c * (iris ? 0.74 : 1)], a * P * 0.17)), '#241718', [320, 100], { kind: 'eye', ...k }));
  const g = (F, s, u, v, r) => pearl(F, -s * in0 + u * a * P, v * b * P, d + c * (iris ? 0.56 : 0.76), [r * a * P, r * b * P, c * 0.36], a * P * r * 0.4);
  L.push(part(join([[R, 1], [S, -1]].flatMap(([F, s]) => [g(F, s, -0.3, 0.36, 0.36), g(F, s, 0.3, -0.42, 0.19)])), '#ffffff', [220, 70], { kind: 'glow', ...k }));
  return L;
}
const line = (f, pts, r, n = 16, z0 = 1.4) => { const q = smooth(pts.map(v => [...v, 0]), n).map(v => drop(f, v[0], v[1], r * 0.2, z0)); return tube(q.map(v => v[0]), r, { up: i => q[i][1], flat: 0.65, sides: 6, taper: 0.14 }); };
const spot = (x, y, cx, cy, rx, ry, s = 0.25) => 1 - sstep(1 - s, 1 + s, Math.hypot((x - cx) / rx, (y - cy) / ry));
const seg3 = (x, y, z, a, b, r0, r1 = r0) => cap(x, y, z, ...a, ...b, r0, r1);
/** 鳥腳：腿、三趾朝前一趾朝後、爪子 */
function birdLegs({ x, top, z = 0, r, toe, color, nail = '#3a3236', spread = 0.5 }) {
  const T = [[-spread, 1], [0, 1.12], [spread, 1], [0, -0.75]].map(([u, v]) => [x + u * toe, v * toe]);
  const leg = (a, b, c) => { let d = seg3(a, b, c, [x, top, z - toe * 0.1], [x, r * 1.1, z], r * 1.1, r); for (const [tx, tz] of T) d = smin(d, seg3(a, b, c, [x, r * 1.05, z], [tx, r * 0.85, z + tz], r * 1.02, r * 0.86), r * 0.7); return smax(d, 0.001 - b, r * 0.3); };
  const claw = (a, b, c) => Math.min(...T.map(([tx, tz]) => { const s = Math.sign(tz), u = (tx - x) * 0.12; return seg3(a, b, c, [tx, r * 1.0, z + tz + s * r * 0.6], [tx + u, r * 0.28, z + tz + s * r * 2.1], r * 0.56, r * 0.12); }));
  const B = [x - toe * 0.75, x + toe * 0.75, -0.01, top + r * 2, z - toe * 1.3, z + toe * 1.7], m = meshify(leg, B, r * 0.62), k = meshify(claw, [B[0], B[1], -0.01, r * 2.6, B[4], B[5]], r * 0.34);
  return [['legR', m, k], ['legL', mirror(m), mirror(k)]].flatMap(([bone, a, b]) => [part(a, color, [420, 130], { bone }), part(b, nail, [140, 40], { bone, kind: 'gloss' })]);
}
/** 一片片羽毛：每片 { a, b, r, t }，從 a 到 b 的扁長水滴。w 是翅膀的法線方向（厚度） */
const feather = (a, b, w, r, t, col, tri, o = {}) => {
  const d = b.map((v, i) => v - a[i]), L = Math.hypot(...d), D = d.map(v => v / L), wl = Math.hypot(...w), W0 = w.map(v => v / wl), k = W0[0] * D[0] + W0[1] * D[1] + W0[2] * D[2], W1 = W0.map((v, i) => v - D[i] * k), n = Math.hypot(...W1), W = W1.map(v => v / n), S = [D[1] * W[2] - D[2] * W[1], D[2] * W[0] - D[0] * W[2], D[0] * W[1] - D[1] * W[0]];
  const f = (x, y, z) => { const p = [x - a[0], y - a[1], z - a[2]], u = p[0] * D[0] + p[1] * D[1] + p[2] * D[2], v = p[0] * S[0] + p[1] * S[1] + p[2] * S[2], q = p[0] * W[0] + p[1] * W[1] + p[2] * W[2], h = clamp(u / L), rr = r * mix(0.62, 1, sstep(0, 0.55, h)), c = clamp(u, 0, L - r * 0.4); const e = Math.hypot(Math.max(Math.abs(u - c), 0), v) - rr, g = Math.abs(q + v * v * 0.8 / r * 0.35) - t; return smax(e, g, t * 1.4); };
  const lo = [0, 1, 2].map(i => Math.min(a[i], b[i]) - r - 0.015), hi = [0, 1, 2].map(i => Math.max(a[i], b[i]) + r + 0.015);
  return part(meshify(f, [lo[0], hi[0], lo[1], hi[1], lo[2], hi[2]], Math.max(0.0055, r * 0.2)), col, tri, o);
};
const sink = (list, dy, dz = 0) => (dy || dz ? list.map(p => ({ ...p, m: move({ ...p.m, pos: p.m.pos.slice() }, (x, y, z) => [x, Math.max(0.002, y - dy), z + dz]), ...(p.tint ? { tint: (x, y, z) => p.tint(x, y + dy, z - dz) } : {}), ...(p.weights ? { weights: (x, y, z) => p.weights(x, y + dy, z - dz) } : {}) })) : list);
const twin = (p, L, R) => [{ ...p, bone: R }, { ...p, m: mirror(p.m), bone: L, ...(p.tint ? { tint: (x, y, z) => p.tint(-x, y, z) } : {}) }];

/* ---------- 黑冠麻鷺：縮著脖子站著不動，深藍色的頭冠往後垂 ---------- */
function heron() {
  const neckF = (x, y, z) => cap(x, y, z, 0, 0.42, 0.03, 0, 0.63, 0.055, 0.15, 0.128);
  const torso = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.4, -0.055], [0.172, 0.176, 0.215]), ov(x, y, z, [0, 0.415, 0.055], [0.156, 0.165, 0.14]), 0.09); d = smin(d, neckF(x, y, z), 0.09); return smin(d, cap(x, y, z, 0, 0.36, -0.2, 0, 0.325, -0.32, 0.07, 0.035), 0.09); };
  const skull = (x, y, z) => smin(ov(x, y, z, [0, 0.7, 0.07], [0.158, 0.138, 0.158]), ov(Math.abs(x), y, z, [0.06, 0.665, 0.13], [0.085, 0.07, 0.08]), 0.05);
  const whole = (x, y, z) => smin(torso(x, y, z), skull(x, y, z), 0.05);
  const RUST = hex('#b97843'), BUFF = hex('#ecd3aa'), NAVY = hex('#273250'), FACE = hex('#8fb0bd'), BROWN = hex('#94663f'), DARK = hex('#5b3d2b');
  const crown = (x, y, z) => { const e = 0.762 - 0.36 * Math.max(0, 0.13 - z) - 0.05 * sstep(0.12, 0.2, z) * 0; return e - y; };
  const throat = (x, y, z) => { const w = 0.052 + 0.05 * sstep(0.56, 0.4, y); return sstep(w + 0.02, w - 0.012, Math.abs(x)) * sstep(0.02, 0.07, z); };
  /* 胸前的深色縱斑：一顆顆水滴，左右交錯，往下散開 */
  const streak = (x, y, z) => { if (z < 0.02 || y > 0.6 || y < 0.27) return 9; const f = 1 + 0.55 * sstep(0.6, 0.36, y), X = x / f, q = Math.round(X / 0.031), odd = ((q % 2) + 2) % 2, r = Math.round((y - odd * 0.034) / 0.068), v = (y - odd * 0.034 - r * 0.068) / 0.021; if (Math.abs(q) > 1.2) return 9; const w = 0.0072 * f * (0.75 - 0.3 * clamp(v, -1, 1)); return (Math.hypot((X - q * 0.031) * f / w, v) - 1) * 0.007; };
  const bodyT = (x, y, z) => { let c = blend(RUST, BROWN, sstep(0.02, -0.12, z)); c = blend(c, BUFF, throat(x, y, z) * 0.95); c = blend(c, BUFF, sstep(0.33, 0.24, y) * sstep(-0.24, -0.1, z) * 0.9); return c; };
  const headT = (x, y, z) => { const ax = Math.abs(x); let c = bodyT(x, y, z); if (y < 0.56) return c; c = blend(c, FACE, spot(ax, y, 0.075, 0.7, 0.092, 0.05, 0.2) * sstep(0.12, 0.17, z)); c = blend(c, hex('#e79a72'), spot(ax, y, 0.128, 0.648, 0.036, 0.024, 0.6) * 0.8 * sstep(0.1, 0.14, z)); return c; };
  const [H, cap0] = cut(meshify(whole, [-0.22, 0.22, 0.18, 0.88, -0.4, 0.26], 0.009), (x, y, z) => (y > 0.6 ? crown(x, y, z) : 9)), [skin0, marks] = cut(H, streak), neckW = (x, y) => ['body', 'head', 1 - sstep(0.47, 0.6, y)];
  /* 頭冠：從頭頂往後垂到脖子後面，越往中間越長 */
  const crest = (() => { const K = hairKit([0.16, 0.14, 0.16]); for (const [x, y1, z1, w] of [[-0.082, 0.615, -0.135, 0.05], [0.082, 0.615, -0.135, 0.05], [-0.045, 0.565, -0.185, 0.056], [0.045, 0.565, -0.185, 0.056], [0, 0.52, -0.23, 0.062]]) K.strand(smooth([[x * 0.75, 0.822, 0.045], [x * 1.15, 0.79, -0.055], [x * 1.1, 0.72, -0.112], [x * 0.95, mix(0.72, y1, 0.55), mix(-0.112, z1, 0.5)], [x * 0.7, y1, z1]], 18), [x * 2, 1, -0.5], { t: 0.03, round: 0.7, fat: 0.42, w }); return K.mesh(); })();
  const beak = (x, y, z) => { const t = clamp((z - 0.2) / 0.19); return smin(cap(x * 0.95, y, z, 0, 0.678, 0.19, 0, 0.648 , 0.43, 0.041, 0.008), ov(x, y, z, [0, 0.682, 0.2], [0.046, 0.04, 0.034]), 0.025) + 0 * t; };
  const wingV = (x, y, z) => { const w = noise(x * 20 + 5, y * 34, z * 30) * 1.2; return sstep(0.25, 0.75, Math.sin(y * 118 + z * 46 + w * 2.4) * 0.5 + 0.5); };
  const wingF = (x, y, z) => { const u = y - 0.415 + (z + 0.04) * -0.32, a = ov(x, 0, 0, [0, 0, 0], [9, 9, 9]); void a; const shell = torso(x, y, z) - 0.021, plan = ell(u, z + 0.115, 0, 0.128, 0.225, 9) ; return smax(smax(shell, -(torso(x, y, z) - 0.002), 0.004), Math.max(plan, 0.05 - x), 0.012); };
  const wingT = (x, y, z) => blend(blend(BROWN, hex('#a97a4c'), sstep(0.36, 0.5, y) * 0.7), DARK, wingV(x, y, z) * 0.55);
  const wing = part(meshify(wingF, [0.03, 0.24, 0.24, 0.6, -0.37, 0.14], 0.0085), wingT, [900, 260], { kind: 'hair' });
  const prim = [[-0.02, '#3a3134'], [0.018, '#4a3a34']].flatMap(([dy, c], i) => { const a = [0.13 - i * 0.012, 0.35 + dy, -0.2], b = [0.05, 0.3 + dy * 1.4, -0.37 - i * 0.02]; return twin(feather(a, b, [1, 0.15, 0.4], 0.034, 0.011, (x, y, z) => blend(blend(hex(c), hex('#b5652f'), sstep(-0.32, -0.335, z) * 0.85), C.white, sstep(-0.379, -0.388, z)), [160, 50]), 'armL', 'armR'); });
  return [...sink([
    part(skin0, headT, [3400, 900], { kind: 'hair', weights: neckW }), part(marks, '#6a4730', [420, 90], { kind: 'hair', weights: neckW }),
    part(cap0, '#273250', [500, 150], { bone: 'head', kind: 'gloss' }), part(crest, '#273250', [900, 260], { bone: 'head', kind: 'hair' }),
    part(meshify(beak, [-0.07, 0.07, 0.6, 0.75, 0.13, 0.46], 0.0068), (x, y, z) => blend(hex('#7fa3b3'), hex('#3c4350'), sstep(0.215, 0.28, z)), [420, 130], { bone: 'head', kind: 'gloss' }),
    part(both(tube([[0.007, 0.655, 0.405], [0.021, 0.661, 0.33], [0.034, 0.666, 0.255], [0.046, 0.668, 0.215]], 0.0032, { sides: 5 })), '#2a2f3a', [80, 0], { bone: 'head', ao: false }),
    ...eyes(skull, [0.086, 0.716], [0.039, 0.041, 0.018], { iris: '#ecd95a', pupil: 0.76 }),
    ...twin(wing, 'armL', 'armR'), ...prim], 0.085),
    ...birdLegs({ x: 0.068, top: 0.185, z: -0.01, r: 0.0175, toe: 0.088, color: '#8b9a72' }),
  ];
}

/* ---------- 食蟹獴：一身長毛像披著棕簑，嘴角到肩膀有一條白紋 ---------- */
function mongoose() {
  const GREY = hex('#8d7c6b'), DK = hex('#4d3d34'), CREAM = hex('#eadcc0'), ORANGE = hex('#dd9c58');
  const trunk = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.235, 0.04], [0.128, 0.125, 0.23]), ov(x, y, z, [0, 0.245, -0.17], [0.148, 0.145, 0.2]), 0.1); return smin(d, cap(x, y, z, 0, 0.26, 0.18, 0, 0.33, 0.32, 0.105, 0.092), 0.08); };
  const skull = (x, y, z) => { let d = ov(x, y, z, [0, 0.362, 0.345], [0.124, 0.108, 0.14]); d = smin(d, ov(Math.abs(x), y, z, [0.058, 0.325, 0.4], [0.066, 0.055, 0.075]), 0.05); return smin(d, cap(x, y, z, 0, 0.342, 0.43, 0, 0.322, 0.59, 0.066, 0.034), 0.06); };
  const ear = (x, y, z) => { const ax = Math.abs(x); return smax(ov(ax, y, z, [0.118, 0.395, 0.29], [0.026, 0.04, 0.036]), -ov(ax, y, z, [0.14, 0.396, 0.305], [0.018, 0.024, 0.022]), 0.01); };
  const head = (x, y, z) => smin(skull(x, y, z), ear(x, y, z), 0.02);
  const stripe = (x, y, z) => { const ax = Math.abs(x); return Math.min(cap(ax, y, z, 0.045, 0.297, 0.52, 0.116, 0.302, 0.39, 0.012, 0.021), cap(ax, y, z, 0.116, 0.302, 0.39, 0.13, 0.29, 0.2, 0.021, 0.026)); };
  const grizz = (x, y, z) => { const n = noise(x * 60, y * 60, z * 16) * 0.5 + 0.5; return blend(blend(DK, GREY, sstep(0.2, 0.55, n)), CREAM, sstep(0.66, 0.9, n) * 0.55); };
  const headT = (x, y, z) => { const ax = Math.abs(x); let c = blend(GREY, hex('#a8937c'), sstep(0.36, 0.44, y)); c = blend(c, DK, spot(ax, y, 0.07, 0.383, 0.05, 0.04, 0.35) * sstep(0.38, 0.43, z) * 0.6); c = blend(c, hex('#c9a68a'), sstep(0.49, 0.57, z) * 0.85); c = blend(c, hex('#6a574a'), sstep(0.282, 0.262, y) * 0.5); c = blend(c, CREAM, sstep(0.006, -0.003, stripe(x, y, z))); c = blend(c, hex('#e08f7c'), spot(ax, y, 0.098, 0.338, 0.026, 0.017, 0.6) * sstep(0.42, 0.45, z) * 0.7); return blend(c, hex('#d9a08a'), sstep(0.006, -0.004, ov(ax, y, z, [0.14, 0.396, 0.305], [0.02, 0.026, 0.024]))); };
  /* 棕簑：一束束又細又長的毛由前往後疊，越往下越往外散 */
  const cape = (() => { const K = hairKit([0.14, 0.14, 0.2]), cy = 0.235; let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 11; i >= 0; i--) { const z = 0.265 - i * 0.052, n = i % 2 ? 9 : 10; for (let j = 0; j < n; j++) { const a = ((j + 0.5) / n * 2 - 1) * 1.86 + (rnd() - 0.5) * 0.1, L = 0.2 + rnd() * 0.05, drift = 0.16 * Math.sign(a) * Math.min(1, Math.abs(a)), P = [];
      for (let q = 0; q <= 7; q++) { const t = q / 7, b = a + drift * t * t, s = Math.sin(b), c = Math.cos(b), zz = Math.max(-0.36, z - L * t); let lo = 0, hi = 0.4; for (let e = 0; e < 16; e++) { const m = (lo + hi) / 2; trunk(s * m, cy + c * m, zz) < 0 ? lo = m : hi = m; } const r = lo + 0.003 + 0.02 * Math.sin(t * 2.2) + 0.012 * t * t * Math.abs(s); P.push([s * r, cy + c * r - 0.02 * t * t * Math.abs(s), z - L * t]); }
      K.strand(P, [Math.sin(a), Math.cos(a), 0.3], { w: 0.031, t: 0.021, round: 0.45, fat: 0.3, groove: 1.5 }); } } return K.mesh(); })();
  const capeT = (x, y, z) => { const n = noise(x * 34 + 3, y * 34, z * 9) * 0.5 + 0.5, m = noise(x * 70, y * 70, z * 14 + 9) * 0.5 + 0.5; let c = blend(hex('#6b594c'), hex('#a08e7a'), sstep(0.25, 0.75, n)); c = blend(c, CREAM, sstep(0.6, 0.85, m) * 0.5); return blend(c, DK, sstep(0.21, 0.12, y) * 0.5); };
  /* 尾巴：根部很蓬，往後慢慢收尖，後半截偏橘 */
  const tail = (() => { const K = hairKit([0.1, 0.1, 0.1]), path = smooth([[0, 0.265, -0.3], [0, 0.262, -0.45], [0, 0.215, -0.62], [0, 0.175, -0.78], [0, 0.185, -0.93]], 40), R = t => 0.088 * Math.pow(1 - t, 0.62) + 0.004; for (let i = 7; i >= 0; i--) { const u0 = i * 0.105, n = i > 5 ? 5 : 7; for (let j = 0; j < n; j++) { const a = (j + (i % 2) * 0.5) / n * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), P = []; for (let q = 0; q <= 7; q++) { const t = Math.min(1, u0 + q / 7 * 0.3), p = path[Math.round(t * 40)] || path[40], rr = R(Math.min(1, t * 0.97)) * (q ? 1 : 0.55); P.push([p[0] + s * rr, p[1] + c * rr, p[2] - q * 0.0004]); } K.strand(P, [s, c, 0.1], { w: 0.036, t: 0.024, round: 0.5, fat: 0.35, groove: 1.4 }); } } return join([K.mesh(), meshify((x, y, z) => { let d = 9; for (let i = 0; i < 40; i += 4) { const p = path[i], q = path[i + 4]; d = Math.min(d, cap(x, y, z, ...p, ...q, R(i / 40) * 0.9, R((i + 4) / 40) * 0.9)); } return d; }, [-0.12, 0.12, 0.08, 0.38, -0.97, -0.24], 0.016)]); })();
  const tailT = (x, y, z) => blend(capeT(x, y + 0.15, z), blend(ORANGE, CREAM, sstep(-0.82, -0.93, z) * 0.6), sstep(-0.52, -0.74, z));
  const leg = (jx, jz) => { const f = (x, y, z) => { const X = x - jx, Z = z - jz; let d = cap(X, y, Z, 0, 0.2, 0, 0, 0.05, 0.006, 0.056, 0.04); d = smin(d, ov(X, y, Z, [0, 0.026, 0.026], [0.044, 0.028, 0.062]), 0.03); for (const q of [-0.016, 0.016]) d = smax(d, -cap(X, y, Z, q, 0.03, 0.098, q, 0.05, 0.07, 0.006), 0.008); return smax(d, 0.002 - y, 0.008); }; return part(meshify(f, [jx - 0.08, jx + 0.08, -0.01, 0.28, jz - 0.08, jz + 0.12], 0.0095), (x, y) => blend(DK, hex('#6d5a4b'), sstep(0.12, 0.2, y)), [300, 100], { kind: 'hair' }); };
  return [
    part(meshify(trunk, [-0.18, 0.18, 0.08, 0.46, -0.4, 0.44], 0.013), (x, y, z) => blend(grizz(x, y, z), DK, sstep(0.17, 0.12, y) * 0.6), [900, 280], { kind: 'hair', weights: (x, y, z) => ['body', 'head', 1 - sstep(0.2, 0.32, z)] }),
    part(meshify(head, [-0.18, 0.18, 0.2, 0.5, 0.16, 0.66], 0.0088), headT, [2200, 560], { bone: 'head', kind: 'hair' }),
    part(cape, capeT, [5200, 1100], { kind: 'hair' }), part(tail, tailT, [2600, 560], { kind: 'hair', bone: 'tail1' }),
    part(meshify((x, y, z) => ov(x, y, z, [0, 0.334, 0.622], [0.026, 0.02, 0.019]), box([0, 0.334, 0.622], [0.027, 0.021, 0.02], 0.01), 0.0055), '#d9857b', [150, 50], { bone: 'head', kind: 'gloss' }),
    part(line(skull, [[-0.034, 0.304], [-0.017, 0.296], [0, 0.302], [0.017, 0.296], [0.034, 0.304]], 0.0036), '#6a4a3e', [80, 30], { bone: 'head', ao: false }),
    ...eyes(skull, [0.072, 0.386], [0.027, 0.03, 0.014]),
    ...[['armL', -0.085, 0.15], ['armR', 0.085, 0.15], ['legL', -0.095, -0.2], ['legR', 0.095, -0.2]].map(([bone, x, z]) => ({ ...leg(x, z), bone })),
  ];
}

/* ---------- 台北樹蛙：蹲坐著，綠背、鮮黃的喉嚨和肚子、金色眼睛、圓圓的吸盤 ---------- */
function frog(sac = 0) {
  const G = hex('#5fb03f'), G2 = hex('#8acb55'), Y = hex('#ffd64a'), Y2 = hex('#fff0b0');
  const core = (x, y, z) => { let d = ov(x, y, z, [0, 0.2, -0.045], [0.2, 0.165, 0.215]); d = smin(d, ov(x, y, z, [0, 0.29, 0.085], [0.212, 0.135, 0.165]), 0.09); d = smin(d, ov(x, y, z, [0, 0.15, 0.06], [0.165, 0.13, 0.15]), 0.08); return d; };
  const bump = (x, y, z) => ov(Math.abs(x), y, z, [0.128, 0.405, 0.082], [0.082, 0.078, 0.078]);
  const all = (x, y, z) => smin(core(x, y, z), bump(x, y, z), 0.045);
  const lip = (x, y, z) => { const ax = Math.abs(x); const back = Math.max(0, 0.15 - z); return y - (0.268 + 0.55 * ax * ax + 0.02 * sstep(0.12, 0.2, ax)) + 0.35 * back + 5.2 * back * back; };
  const [up, low] = cut(meshify(all, [-0.26, 0.26, 0.0, 0.52, -0.3, 0.3], 0.0095), lip);
  const upT = (x, y, z) => { const ax = Math.abs(x); let c = blend(G, G2, sstep(0.22, 0.42, y) * 0.55); c = blend(c, hex('#3f8f35'), spot(x * 1.0, z, 0.07, -0.12, 0.022, 0.018, 0.5) * 0.8 * sstep(0.2, 0.3, y)); c = blend(c, hex('#3f8f35'), spot(x, z, -0.05, -0.05, 0.016, 0.014, 0.5) * 0.8 * sstep(0.3, 0.36, y)); return blend(c, hex('#ff9f7d'), spot(ax, y, 0.17, 0.318, 0.034, 0.02, 0.6) * sstep(0.1, 0.16, z) * 0.75); };
  const lowT = (x, y, z) => blend(Y, Y2, sstep(0.2, 0.08, y) * 0.75);
  const pads = (P, r) => (x, y, z) => Math.min(...P.map(p => ov(x, y, z, [p[0], r * 0.62, p[1]], [r, r * 0.62, r])));
  const limbs = (() => {
    const arm = (x, y, z) => { let d = seg3(x, y, z, [0.165, 0.215, 0.1], [0.232, 0.125, 0.165], 0.05, 0.036); d = smin(d, seg3(x, y, z, [0.232, 0.125, 0.165], [0.2, 0.03, 0.225], 0.036, 0.03), 0.03); for (const p of F) d = smin(d, seg3(x, y, z, [0.2, 0.028, 0.225], [p[0], 0.017, p[1]], 0.02, 0.0125), 0.018); return smax(d, 0.002 - y, 0.006); };
    const F = [[0.128, 0.268], [0.17, 0.306], [0.222, 0.306], [0.262, 0.268]], T = [[0.2, 0.118], [0.238, 0.158], [0.286, 0.168], [0.328, 0.146], [0.35, 0.1]];
    const thigh = (x, y, z) => { let d = seg3(x, y, z, [0.14, 0.11, -0.16], [0.262, 0.135, 0.02], 0.082, 0.066); d = smin(d, seg3(x, y, z, [0.262, 0.115, 0.02], [0.25, 0.045, -0.12], 0.05, 0.036), 0.04); d = smin(d, seg3(x, y, z, [0.25, 0.04, -0.12], [0.275, 0.03, 0.06], 0.036, 0.03), 0.03); for (const p of T) d = smin(d, seg3(x, y, z, [0.275, 0.026, 0.05], [p[0], 0.017, p[1]], 0.024, 0.0125), 0.02); return smax(d, 0.002 - y, 0.006); };
    const a = part(meshify(arm, [0.08, 0.31, -0.01, 0.29, 0.02, 0.34], 0.0085), (x, y, z) => blend(G, G2, sstep(0.05, 0.2, y) * 0.4), [700, 200], { kind: 'gloss' }), t = part(meshify(thigh, [0.02, 0.4, -0.01, 0.24, -0.27, 0.2], 0.0085), (x, y, z) => blend(blend(G, G2, sstep(0.08, 0.2, y) * 0.45), Y, sstep(0.05, 0.025, y) * 0.35), [1100, 300], { kind: 'gloss' });
    const pa = part(meshify(pads(F, 0.0235), [0.08, 0.31, -0.005, 0.045, 0.22, 0.35], 0.0065), '#f6c47a', [260, 80], { kind: 'gloss' }), pt = part(meshify(pads(T, 0.0225), [0.16, 0.39, -0.005, 0.045, 0.06, 0.21], 0.0065), '#f6c47a', [320, 90], { kind: 'gloss' });
    return [...twin(a, 'armL', 'armR'), ...twin(pa, 'armL', 'armR'), ...twin(t, 'legL', 'legR'), ...twin(pt, 'legL', 'legR')];
  })();
  const lips = tube(smooth([[-0.198, 0.292], [-0.14, 0.279], [-0.07, 0.271], [0, 0.268], [0.07, 0.271], [0.14, 0.279], [0.198, 0.292]].map(v => [...v, 0]), 26).map(v => drop(all, v[0], v[1], 0.001)[0]), 0.0052, { sides: 6, taper: 0.1 });
  const nose = both(bead(all, 0.026, 0.352, 0, [0.0065, 0.005, 0.004], 0.0022));
  const L = [
    part(up, upT, [2000, 520], { kind: 'gloss' }), part(low, lowT, [900, 260], { kind: 'skin' }), part(lips, '#3d7a31', [260, 80], { ao: false }), part(nose, '#2f6428', [60, 0], { ao: false }),
    ...eyes(all, [0.13, 0.415], [0.058, 0.058, 0.03], { iris: '#f7c93e', pupil: 0.7 }), ...limbs,
  ];
  if (sac) L.push(part(meshify((x, y, z) => ov(x, y, z, [0, 0.185, 0.215], [0.132 * sac, 0.112 * sac, 0.118 * sac]), box([0, 0.185, 0.215], [0.132 * sac, 0.112 * sac, 0.118 * sac]), 0.011), (x, y) => blend(Y, hex('#fff3b4'), sstep(0.16, 0.27, y) * 0.8), [520, 160], { kind: 'gloss' }));
  return L;
}

/* ---------- 大冠鷲：站在高處，黑白相間的羽冠、黃色的臉、肚子上一顆顆白點 ---------- */
const E = { BR: hex('#7a5638'), DK: hex('#3f2c24'), LT: hex('#a57c55'), W: C.white };
const eagleSkull = (x, y, z) => smin(ov(x, y, z, [0, 0.79, 0.045], [0.165, 0.148, 0.16]), ov(Math.abs(x), y, z, [0.07, 0.752, 0.1], [0.09, 0.075, 0.09]), 0.05);
/** 大冠鷲的頭：[dx, dy, dz] 是頭要移到哪裡（飛的時候往前伸）。臉和頭頂的顏色由身體那一塊負責 */
const eagleFace = (x, y, z) => { const ax = Math.abs(x); return y < 0.7 ? 9 : Math.max(Math.hypot((ax - 0.045) / 0.088, (y - 0.782) / 0.05) - 1, (0.115 - z) * 8); };
const eagleTop = (x, y, z, base) => { const c = blend(base, E.DK, sstep(0.83, 0.87, y + 0.35 * Math.max(0, -z))); return blend(c, hex('#d98a63'), spot(Math.abs(x), y, 0.13, 0.728, 0.036, 0.022, 0.6) * sstep(0.1, 0.14, z) * 0.7); };
function eagleHead([dy, dz] = [0, 0]) {
  /* 羽冠：後腦一根根尖尖的黑羽毛，中間一段白，披在脖子後面，尾端翹起 */
  const crest = (() => { const K = hairKit([0.168, 0.152, 0.165]), L = []; for (const [t0, len, ps, h] of [[56, 62, [90, 110, 131, 154, 180, 206, 229, 250, 270], [0.0, 0.016, 0.06]], [24, 62, [98, 122, 150, 180, 210, 238, 262], [0.0, 0.026, 0.1]]]) ps.forEach((p, i) => { const j = (i * 7 % 5 - 2) * 2.4; const K1 = hairKit([0.168, 0.152, 0.165]); void K; K1.lock({ a: [t0, p], b: [t0 + len + j, p + (p - 180) * -0.06], w: 0.05, t: 0.03, h, out: 1.7, blunt: 0.04, round: 0.7, fat: 0.42 }); const m = move(K1.mesh(), (x, y, z) => [x, y + 0.79, z + 0.045]), q = m.pos, a = [q[0], q[1], q[2]], n = q.length / 3, e = [q[(n - 9) * 3], q[(n - 9) * 3 + 1], q[(n - 9) * 3 + 2]], D = e.map((v, k) => v - a[k]), l2 = D[0] ** 2 + D[1] ** 2 + D[2] ** 2; L.push(part(m, (x, y, z) => { const u = ((x - a[0]) * D[0] + (y - a[1]) * D[1] + (z - a[2]) * D[2]) / l2; return blend(E.DK, E.W, sstep(0.5, 0.54, u) * (1 - sstep(0.7, 0.74, u))); }, [150, 44], { bone: 'head', kind: 'hair' })); }); return L; })();
  const beak = (x, y, z) => { let d = cap(x, y, z, 0, 0.768, 0.18, 0, 0.752, 0.25, 0.05, 0.034); d = smin(d, cap(x, y, z, 0, 0.752, 0.25, 0, 0.7, 0.283, 0.033, 0.008), 0.03); return smax(d, 0.727 - 0.5 * Math.max(0, z - 0.22) - y, 0.012); };
  const low = (x, y, z) => cap(x, y, z, 0, 0.728, 0.17, 0, 0.722, 0.232, 0.036, 0.018);
  const brow = both((() => { const P = smooth([[0.04, 0.823], [0.085, 0.842], [0.135, 0.842], [0.158, 0.825]].map(v => [...v, 0]), 14).map(v => drop(eagleSkull, v[0], v[1], 0.004)); return tube(P.map(q => q[0]), 0.017, { up: i => P[i][1], flat: 0.7, sides: 8, taper: 0.25 }); })());
  const k = { bone: 'head' };
  return sink([
    ...crest, part(brow, '#3f2c24', [200, 60], { ...k, ao: false }),
    part(meshify(beak, [-0.07, 0.07, 0.66, 0.84, 0.12, 0.32], 0.0072), (x, y, z) => blend(hex('#ffc22e'), hex('#4a5261'), sstep(0.212, 0.228, z)), [520, 150], { ...k, kind: 'gloss' }), part(meshify(low, [-0.05, 0.05, 0.67, 0.78, 0.12, 0.26], 0.0085), '#e0a92f', [120, 40], { ...k, kind: 'gloss' }),
    ...eyes(eagleSkull, [0.088, 0.792], [0.043, 0.045, 0.02], { iris: '#ffe06a', pupil: 0.78 }),
  ], -dy, dz);
}
function eagle() {
  const torso = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.43, -0.005], [0.2, 0.235, 0.185]), cap(x, y, z, 0, 0.5, 0, 0, 0.7, 0.02, 0.17, 0.135), 0.1); return smin(d, cap(x, y, z, 0, 0.3, -0.1, 0, 0.17, -0.2, 0.09, 0.045), 0.09); };
  const dots = (x, y, z) => { if (z < 0) return 9; const r = Math.round((0.56 - y) / 0.062), yy = 0.56 - r * 0.062, a = Math.atan2(x, z + 0.06), o = r % 2 ? 0.5 : 0, st = 0.31, q = Math.round(a / st - o) + o, da = (a - q * st) * 0.2; if (r < 0 || r > 5 || Math.abs(q * st) > 0.95) return 9; return Math.hypot(da, y - yy) - 0.0155 + 0.0012 * r * 0; };
  const whole = (x, y, z) => smin(torso(x, y, z), eagleSkull(x, y, z), 0.05), [bf, face] = cut(meshify(whole, [-0.25, 0.25, 0.1, 0.97, -0.28, 0.25], 0.0088), eagleFace), [b, w] = cut(bf, dots), nw = (x, y) => ['body', 'head', 1 - sstep(0.6, 0.72, y)];
  const bodyT = (x, y, z) => { const c = blend(E.BR, E.LT, sstep(-0.02, 0.12, z) * 0.6); return eagleTop(x, y, z, blend(c, E.DK, sstep(0.024, 0.004, dots(x, y, z)) * 0.6)); };
  const wingF = (x, y, z) => { const u = z + 0.055 + (y - 0.45) * -0.16, plan = Math.max(Math.hypot(u / 0.165, (y - 0.46) / 0.24) - 1) * 0.16; return smax(smax(torso(x, y, z) - 0.026, 0.002 - torso(x, y, z), 0.004), Math.max(plan, 0.06 - x), 0.014); };
  const wdots = (x, y, z) => { const r = Math.round((0.63 - y) / 0.045), q = Math.round((z + 0.06) / 0.05 - (r % 2) * 0.5) + (r % 2) * 0.5; return y > 0.42 && Math.abs(z + 0.05) < 0.11 ? Math.hypot(z + 0.06 - q * 0.05, y - 0.63 + r * 0.045) - 0.0075 : 9; };
  const [wa, wb] = cut(meshify(wingF, [0.03, 0.27, 0.2, 0.72, -0.26, 0.15], 0.0085), wdots), wing = part(wa, (x, y, z) => blend(hex('#5e4130'), E.DK, sstep(0.4, 0.26, y)), [1300, 300], { kind: 'hair' }), wspot = part(wb, '#fbf3e2', [420, 0], { kind: 'hair' });
  const prim = [0, 1, 2, 3].flatMap(i => twin(feather([0.185 - i * 0.02, 0.36 - i * 0.012, -0.07 - i * 0.03], [0.115 - i * 0.022, 0.125 - i * 0.012, -0.18 - i * 0.014], [1, 0.1, -0.35 - i * 0.12], 0.042, 0.012, i % 2 ? '#3f2c24' : '#4d372b', [170, 50], { kind: 'hair' }), 'armL', 'armR'));
  const tail = [-2, -1, 0, 1, 2].map(i => feather([i * 0.02, 0.2, -0.18], [i * 0.043, 0.012 + Math.abs(i) * 0.012, -0.27 + Math.abs(i) * 0.006], [i * 0.12, 0.35, -1], 0.036, 0.01, (x, y) => blend(blend(E.DK, E.W, sstep(0.118, 0.11, y) * sstep(0.06, 0.068, y)), hex('#cbb79a'), sstep(0.012, 0, y)), [170, 50], { bone: 'tail1' }));
  const thigh = part(meshify((x, y, z) => cap(x, y, z, 0.088, 0.24, 0.02, 0.09, 0.12, 0.03, 0.082, 0.05) + 0.004 * Math.cos(Math.atan2(x - 0.09, z - 0.03) * 7) * sstep(0.16, 0.08, y), [0, 0.19, 0.05, 0.34, -0.08, 0.13], 0.0105), (x, y) => blend(E.LT, E.BR, sstep(0.1, 0.24, y)), [420, 130], { kind: 'hair' });
  return [
    part(b, bodyT, [3800, 900], { kind: 'hair', weights: nw }), part(face, '#ffc22e', [300, 90], { kind: 'gloss', bone: 'head' }), part(w, '#fbf3e2', [700, 160], { kind: 'hair' }), ...eagleHead(), ...twin(wing, 'armL', 'armR'), ...twin(wspot, 'armL', 'armR'), ...prim, ...tail, ...twin(thigh, 'legL', 'legR'),
    ...birdLegs({ x: 0.09, top: 0.1, z: 0.035, r: 0.027, toe: 0.094, color: '#ffc93d', nail: '#2f282b', spread: 0.62 }),
  ];
}

/** 張開的翅膀：一根根飛羽排成扇形，前緣再蓋一層覆羽。flight 是 [[根部 x, z], [尖端 x, z], 半寬] 由內往外 */
function openWing({ y, lift, quills, tint, lining, liningT, tri = [150, 50] }) {
  const Y = x => y + lift * x * x, F = quills.map(([a, b, r]) => feather([a[0], Y(a[0]) - 0.004, a[1]], [b[0], Y(b[0]), b[1]], [-2 * lift * a[0], 1, 0], r, 0.0085, tint(a, b), tri, { kind: 'hair' }));
  const sheet = (x, yy, z) => { let d = 9; for (let i = 0; i < lining.length - 1; i++) { const [p, r] = lining[i], [q, s] = lining[i + 1]; d = smin(d, cap(x, 0, z, p[0], 0, p[1], q[0], 0, q[1], r, s), 0.03); } const t = Math.abs(yy - Y(x)) - 0.02; return smax(d, t, 0.03); }, X = Math.max(...lining.map(([p, r]) => p[0] + r)) + 0.02, Z = lining.flatMap(([p, r]) => [p[1] - r, p[1] + r]);
  return [...F, part(meshify(sheet, [0, X, y - 0.05, Y(X) + 0.05, Math.min(...Z) - 0.03, Math.max(...Z) + 0.03], 0.0105), liningT, [900, 240], { kind: 'hair' })].flatMap(p => twin(p, 'armL', 'armR'));
}
const along = (a, b, f) => (x, y, z) => f(clamp(((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)));
/** 飛行中的大冠鷲：從下面看，翅膀後緣有一條很寬的白帶，尾巴也有一條 */
function eagleFly() {
  const O = [-0.18, 0.29], torso = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.55, 0.02], [0.135, 0.125, 0.25]), cap(x, y, z, 0, 0.56, 0.14, 0, 0.6, 0.3, 0.125, 0.12), 0.09); return smin(d, cap(x, y, z, 0, 0.55, -0.16, 0, 0.55, -0.32, 0.085, 0.045), 0.08); }, whole = (x, y, z) => smin(torso(x, y, z), eagleSkull(x, y - O[0], z - O[1]), 0.05);
  const dots = (x, y, z) => { if (y > 0.56 || z > 0.2) return 9; const r = Math.round((z - 0.16) / 0.062), a = Math.atan2(x, 0.62 - y), o = ((r % 2) + 2) % 2 * 0.5, q = Math.round(a / 0.42 - o) + o; if (r > 0 || r < -5 || Math.abs(q) > 2.1) return 9; return Math.hypot((a - q * 0.42) * 0.12, z - 0.16 - r * 0.062) - 0.0135; };
  const [bf, face] = cut(meshify(whole, [-0.2, 0.2, 0.4, 0.8, -0.4, 0.55], 0.0095), (x, y, z) => eagleFace(x, y - O[0], z - O[1])), [b, w] = cut(bf, dots);
  const quills = []; for (let i = 0; i < 9; i++) { const t = i / 8, a = [0.1 + 0.42 * t, 0.02 - 0.0 * t]; quills.push([a, [0.115 + 0.46 * t, -0.27 + 0.02 * t], 0.036]); }
  for (let i = 0; i < 7; i++) { const t = i / 6, ang = -1.42 + 1.32 * t, L = 0.33 + 0.06 * Math.sin(t * 3), a = [0.55 + 0.045 * t, 0.03 + 0.075 * t]; quills.push([a, [a[0] + Math.cos(ang) * L, a[1] + Math.sin(ang) * L], 0.03]); }
  const band = (a, b) => along(a, b, u => blend(blend(E.BR, E.W, sstep(0.44, 0.47, u) * (1 - sstep(0.78, 0.81, u))), E.DK, sstep(0.79, 0.82, u)));
  const wdot = (x, y, z) => { const r = Math.round(z / 0.045), o = ((r % 2) + 2) % 2 * 0.5, q = Math.round(x / 0.05 - o) + o; return sstep(0.0105, 0.008, Math.hypot(x - q * 0.05, z - r * 0.045)); };
  const wing = openWing({ y: 0.6, lift: 0.17, quills, tint: band, lining: [[[0.06, 0.05], 0.085], [[0.3, 0.085], 0.075], [[0.56, 0.075], 0.05], [[0.66, 0.1], 0.022]], liningT: (x, y, z) => blend(blend(E.BR, E.DK, sstep(0.09, 0.13, z) * 0.5), E.W, wdot(x, y, z) * sstep(0.12, 0.16, x) * 0.9) });
  const tail = [-3, -2, -1, 0, 1, 2, 3].map(i => { const a = [i * 0.012, 0.55, -0.28], b = [i * 0.058, 0.55 - Math.abs(i) * 0.002, -0.62 + Math.abs(i) * 0.018]; return feather(a, b, [0, 1, 0], 0.036, 0.0085, along([a[0], a[2]], [b[0], b[2]], u => blend(E.DK, E.W, sstep(0.52, 0.55, u) * (1 - sstep(0.78, 0.81, u)))), [170, 50], { bone: 'tail1', kind: 'hair' }); });
  const feet = part(both(meshify((x, y, z) => { let d = cap(x, y, z, 0.055, 0.45, -0.14, 0.055, 0.43, -0.24, 0.028, 0.018); for (const q of [-0.028, 0, 0.028]) d = smin(d, cap(x, y, z, 0.055, 0.43, -0.24, 0.055 + q, 0.425, -0.305, 0.015, 0.011), 0.01); return d; }, [0, 0.12, 0.39, 0.49, -0.33, -0.1], 0.0075)), '#ffc22e', [420, 120], { kind: 'gloss' });
  return [part(b, (x, y, z) => eagleTop(x, y - O[0], z - O[1], y - O[0] > 0.72 ? E.BR : blend(blend(E.BR, E.LT, sstep(0.55, 0.46, y) * 0.7), E.DK, sstep(0.02, 0.004, dots(x, y, z)) * 0.55)), [2600, 640], { kind: 'hair' }), part(w, '#fbf3e2', [520, 120], { kind: 'hair' }), part(face, '#ffc22e', [300, 90], { kind: 'gloss' }), ...eagleHead(O), ...wing, ...tail, feet];
}

/* ---------- 山羌：小小一隻，額頭兩道黑紋連到角的根部，大耳朵、細腿、白屁股 ---------- */
function muntjac() {
  const R = hex('#b06a3a'), R2 = hex('#c98449'), DK = hex('#4a2f25'), W = hex('#fbf0dc');
  const trunk = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.475, 0.055], [0.15, 0.152, 0.205]), ov(x, y, z, [0, 0.495, -0.165], [0.162, 0.17, 0.185]), 0.11); return smin(d, cap(x, y, z, 0, 0.52, 0.16, 0, 0.76, 0.24, 0.118, 0.082), 0.09); };
  const neck = (x, y, z) => cap(x, y, z, 0, 0.62, 0.2, 0, 0.8, 0.255, 0.108, 0.1);
  const skull = (x, y, z) => { let d = ov(x, y, z, [0, 0.885, 0.285], [0.146, 0.132, 0.145]); d = smin(d, cap(x, y, z, 0, 0.85, 0.36, 0, 0.822, 0.47, 0.092, 0.062), 0.07); return smin(d, ov(Math.abs(x), y, z, [0.055, 0.835, 0.36], [0.075, 0.062, 0.08]), 0.05); };
  const ear = (x, y, z) => { const ax = Math.abs(x), c = Math.cos(0.72), s = Math.sin(0.72), u = (ax - 0.115) * c - (y - 0.955) * s, v = (ax - 0.115) * s + (y - 0.955) * c, w = z - 0.225 + 0.2 * v; const e = Math.hypot(u / (0.056 * mix(1, 0.62, sstep(0.05, 0.16, v))), (v - 0.075) / 0.1, w / 0.026) - 1, i = Math.hypot(u / (0.038 * mix(1, 0.6, sstep(0.05, 0.16, v))), (v - 0.08) / 0.08, (w - 0.024) / 0.022) - 1; return [smax(e * 0.026, -i * 0.02, 0.008), i]; };
  const ped = (x, y, z) => cap(Math.abs(x), y, z, 0.058, 0.97, 0.275, 0.083, 1.075, 0.205, 0.033, 0.026);
  const whole = (x, y, z) => { let d = smin(trunk(x, y, z), neck(x, y, z), 0.05); if (y < 0.64) return d; return smin(smin(smin(d, skull(x, y, z), 0.11), ear(x, y, z)[0], 0.02), ped(x, y, z), 0.022); };
  /* 兩道黑紋：從角根往鼻樑靠攏 */
  const vee = (x, y, z) => { const ax = Math.abs(x); return z < 0.17 ? 9 : cap(ax, y, 0, 0.056, 1.06, 0, 0.044, 0.95, 0, 0.0155, 0.0155) < cap(ax, y, 0, 0.044, 0.95, 0, 0.017, 0.862, 0, 0.0155, 0.0075) ? cap(ax, y, 0, 0.056, 1.06, 0, 0.044, 0.95, 0, 0.0155, 0.0155) : cap(ax, y, 0, 0.044, 0.95, 0, 0.017, 0.862, 0, 0.0155, 0.0075); };
  /* 喉嚨到胸口的白：頭和身體用同一個算法，接縫才看不出來 */
  const bib = (x, y, z) => { const w = 0.012 + 0.062 * sstep(0.53, 0.77, y); return sstep(w + 0.012, w - 0.012, Math.abs(x)) * sstep(0.53, 0.58, y) * sstep(0.86, 0.8, y) * sstep(0.18, 0.22, z); };
  const headT = (x, y, z) => { const ax = Math.abs(x); let c = bodyT(x, y, z); c = blend(c, R2, sstep(0.9, 1.0, y) * sstep(0.2, 0.3, z)); c = blend(c, hex('#8a5030'), sstep(0.36, 0.44, z) * sstep(0.83, 0.87, y) * 0.55); c = blend(c, W, sstep(0.815, 0.795, y - 0.05 * sstep(0.4, 0.47, z)) * sstep(0.26, 0.34, z)); c = blend(c, W, bib(x, y, z)); c = blend(c, hex('#ec8f6e'), spot(ax, y, 0.118, 0.838, 0.034, 0.022, 0.6) * sstep(0.3, 0.35, z) * 0.75); return c; };
  const bodyT = (x, y, z) => { let c = blend(R, hex('#8f522f'), sstep(0.52, 0.66, y) * sstep(0.14, 0.0, z) * 0.55); c = blend(c, W, sstep(0.375, 0.34, y) * sstep(0.12, 0.07, Math.abs(x))); return blend(c, W, bib(x, y, z)); };
  const [m0, inner] = cut(meshify(whole, [-0.25, 0.25, 0.29, 1.13, -0.38, 0.56], 0.0098), (x, y, z) => (y > 0.9 && Math.abs(x) > 0.1 ? ear(x, y, z)[1] * 0.02 - 0.002 : 9)), [fur, bars] = cut(m0, (x, y, z) => (y > 0.85 && y < 1.07 ? vee(x, y, z) : 9)), nw = (x, y, z) => ['body', 'head', 1 - sstep(0.62, 0.78, y) * sstep(0.08, 0.18, z)];
  const antler = part(both(meshify((x, y, z) => { let d = cap(x, y, z, 0.084, 1.078, 0.203, 0.1, 1.17, 0.168, 0.021, 0.017); d = smin(d, cap(x, y, z, 0.1, 1.17, 0.168, 0.085, 1.232, 0.178, 0.017, 0.006), 0.015); d = smin(d, cap(x, y, z, 0.086, 1.098, 0.205, 0.092, 1.122, 0.238, 0.013, 0.005), 0.012); return smin(d, ov(x, y, z, [0.084, 1.08, 0.203], [0.031, 0.013, 0.031]), 0.008); }, [0.04, 0.14, 1.05, 1.26, 0.13, 0.26], 0.0068)), (x, y) => blend(hex('#b39670'), hex('#f3e6c8'), sstep(1.09, 1.2, y)), [500, 140], { bone: 'head', kind: 'gloss' });
  const leg = (jx, jz, back) => { const f = (x, y, z) => { const X = x - jx, Z = z - jz; let d = back ? smin(cap(X, y, Z, 0, 0.42, 0, 0, 0.235, -0.045, 0.082, 0.036), cap(X, y, Z, 0, 0.235, -0.045, 0, 0.05, 0.0, 0.034, 0.025), 0.03) : cap(X, y, Z, 0, 0.4, 0, 0, 0.05, 0, 0.058, 0.025); return smax(d, 0.045 - y, 0.012); }, hoof = (x, y, z) => { const X = x - jx, Z = z - jz; let d = cap(X, y, Z, 0, 0.058, 0.0, 0, 0.012, 0.014, 0.025, 0.037); d = smax(d, -cap(X, y, Z, 0, 0.0, 0.075, 0, 0.06, 0.035, 0.0055), 0.006); return smax(d, 0.002 - y, 0.006); };
    return [part(meshify(f, [jx - 0.11, jx + 0.11, 0.03, 0.54, jz - 0.14, jz + 0.11], 0.0098), (x, y) => blend(R, DK, sstep(0.3, 0.16, y)), [380, 120], { kind: 'hair' }), part(meshify(hoof, [jx - 0.05, jx + 0.05, -0.01, 0.1, jz - 0.05, jz + 0.08], 0.0072), '#2c2224', [170, 50], { kind: 'gloss' })]; };
  const tailF = (x, y, z) => smin(cap(x, y, z, 0, 0.575, -0.32, 0, 0.5, -0.4, 0.034, 0.036), cap(x, y, z, 0, 0.5, -0.4, 0, 0.455, -0.405, 0.036, 0.014), 0.02), [tU, tD] = cut(meshify(tailF, [-0.06, 0.06, 0.42, 0.63, -0.46, -0.27], 0.0085), (x, y, z) => (z + 0.355) * 1 + (y - 0.52) * -0.9 > 0 ? -1 : 1);
  return [
    part(fur, (x, y, z) => (y > 0.66 && z > 0.1 ? headT(x, y, z) : bodyT(x, y, z)), [5200, 1250], { kind: 'hair', weights: nw }), part(inner, '#f3c7a8', [260, 70], { kind: 'skin', bone: 'head' }), part(bars, '#4a2f25', [320, 90], { kind: 'hair', bone: 'head' }), antler,
    part(meshify((x, y, z) => smax(ov(x, y, z, [0, 0.848, 0.522], [0.041, 0.03, 0.024]), -ov(Math.abs(x), y, z, [0.02, 0.842, 0.548], [0.008, 0.006, 0.01]), 0.006), box([0, 0.848, 0.522], [0.041, 0.03, 0.024], 0.01), 0.0062), '#2c2224', [260, 80], { bone: 'head', kind: 'gloss' }),
    part(line(skull, [[-0.036, 0.8], [-0.018, 0.789], [0, 0.797], [0.018, 0.789], [0.036, 0.8]], 0.0038), '#5c382a', [80, 30], { bone: 'head', ao: false }),
    part(both(line(skull, [[0.052, 0.872], [0.044, 0.852], [0.046, 0.834]], 0.0062, 10)), '#4a2f25', [90, 30], { bone: 'head', ao: false }),
    ...eyes(skull, [0.096, 0.9], [0.037, 0.044, 0.019]),
    part(tU, '#a5603a', [160, 50], { kind: 'hair', bone: 'tail1' }), part(tD, '#fbf0dc', [160, 50], { kind: 'hair', bone: 'tail1' }),
    ...[['armL', -0.078, 0.12, 0], ['armR', 0.078, 0.12, 0], ['legL', -0.088, -0.2, 1], ['legR', 0.088, -0.2, 1]].flatMap(([bone, x, z, b]) => leg(x, z, b).map(p => ({ ...p, bone }))),
  ];
}

/* ---------- 臺灣藍鵲：黑頭、紅嘴紅腳、黃眼睛，長長的尾巴末端是白的 ---------- */
function magpie(fly = false) {
  const BL = hex('#2f5fd0'), BL2 = hex('#5b8ae6'), BK = hex('#23222e');
  const torso = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.31, -0.02], [0.125, 0.122, 0.185]), ov(x, y, z, [0, 0.335, 0.07], [0.118, 0.12, 0.11]), 0.07); d = smin(d, cap(x, y, z, 0, 0.36, 0.07, 0, 0.47, 0.1, 0.105, 0.1), 0.07); return smin(d, cap(x, y, z, 0, 0.3, -0.14, 0, 0.275, -0.26, 0.075, 0.035), 0.08); };
  const skull = (x, y, z) => smin(ov(x, y, z, [0, 0.515, 0.12], [0.132, 0.118, 0.13]), ov(Math.abs(x), y, z, [0.055, 0.487, 0.17], [0.07, 0.058, 0.065]), 0.045), nk = (x, y, z) => cap(x, y, z, 0, 0.4, 0.085, 0, 0.5, 0.11, 0.108, 0.1), whole = (x, y, z) => smin(smin(torso(x, y, z), nk(x, y, z), 0.03), skull(x, y, z), 0.04);
  const bib = (x, y, z) => 0.33 + 0.3 * (0.1 - z) + 0.5 * x * x - y + 0.004 * Math.cos(Math.atan2(x, z) * 16), [low, blk] = cut(meshify(whole, [-0.17, 0.17, 0.16, 0.67, -0.32, 0.28], 0.0085), bib);
  const lowT = (x, y, z) => blend(blend(hex('#4f6fb5'), hex('#a9bfe6'), sstep(0.27, 0.19, y) * 0.8), BL, sstep(0.3, 0.38, y));
  const headT = (x, y, z) => blend(BK, hex('#a8443f'), spot(Math.abs(x), y, 0.108, 0.468, 0.028, 0.018, 0.6) * sstep(0.14, 0.18, z) * 0.6);
  const beakU = (x, y, z) => { let d = cap(x * 1.0, y, z, 0, 0.502, 0.215, 0, 0.482, 0.345, 0.041, 0.012); d = smin(d, cap(x, y, z, 0, 0.485, 0.33, 0, 0.465, 0.362, 0.014, 0.005), 0.015); return smax(d, 0.478 - y - 0.12 * Math.max(0, z - 0.3), 0.006); }, beakL = (x, y, z) => smax(cap(x, y, z, 0, 0.482, 0.215, 0, 0.466, 0.325, 0.032, 0.008), y - 0.473 + 0.05 * Math.max(0, z - 0.24), 0.005);
  const wingF = (x, y, z) => { const u = z + 0.05, v = y - 0.345 - 0.22 * (z + 0.05), plan = (Math.hypot(u / 0.165, v / 0.083) - 1) * 0.083; return smax(smax(torso(x, y, z) - 0.02, 0.002 - torso(x, y, z), 0.004), Math.max(plan, 0.03 - x), 0.012); };
  const wing = part(meshify(wingF, [0.02, 0.18, 0.2, 0.47, -0.26, 0.14], 0.0075), (x, y, z) => blend(BL, BL2, sstep(0.34, 0.42, y) * 0.55), [800, 220]);
  const fl = [0, 1, 2, 3, 4].flatMap(i => twin(feather([0.128 - i * 0.008, 0.292 + i * 0.026, -0.1], [0.062 - i * 0.008, 0.262 + i * 0.019, -0.32 + i * 0.018], [1, 0.25 + i * 0.12, 0.12], 0.026, 0.0095, (x, y, z) => blend(blend(i < 2 ? hex('#25418f') : BL, hex('#1d2140'), i < 2 ? 0.45 : 0), C.white, sstep(-0.315 + i * 0.018, -0.326 + i * 0.018, z)), [150, 50]), 'armL', 'armR'));
  /* 尾羽：中間兩根最長，尾端是白的，兩側一階一階變短、白尖上方有黑帶 */
  const quill = (x0, x1, len, y0, up, w, i) => { const P = smooth([[x0, y0, -0.22], [mix(x0, x1, 0.4), y0 - 0.012, -0.22 - len * 0.35], [mix(x0, x1, 0.8), y0 - 0.05, -0.22 - len * 0.72], [x1, y0 - 0.075 + up, -0.22 - len]], 26), K = hairKit([0.1, 0.1, 0.1]); K.strand(P, [x0 * 2, 1, 0], { w, t: 0.018, round: 0.55, fat: 0.55, blunt: 0.75, groove: 0.8 }); const ze = -0.22 - len, m = K.mesh(); return part(m, (x, y, z) => { const c = blend(BL, BL2, 0.35 * sstep(-0.25, -0.6, z)); return i ? blend(blend(c, hex('#1b1d33'), sstep(ze + 0.115, ze + 0.1, z)), C.white, sstep(ze + 0.058, ze + 0.045, z)) : blend(c, C.white, sstep(ze + 0.115, ze + 0.095, z)); }, [420, 110], { bone: 'tail1' }); };
  const tail = [quill(0.012, 0.024, 0.74, 0.292, 0.03, 0.034, 0), quill(-0.012, -0.024, 0.7, 0.29, 0.02, 0.034, 0), ...[[0.026, 0.066, 0.45, 0.28], [0.034, 0.092, 0.34, 0.274], [0.04, 0.108, 0.25, 0.268]].flatMap(([a, b, l, y], i) => [quill(a, b, l, y, 0.0, 0.031, i + 1), quill(-a, -b, l, y, 0.0, 0.031, i + 1)])];
  const open = () => { const Q = []; for (let i = 0; i < 7; i++) { const t = i / 6; Q.push([[0.07 + 0.24 * t, 0.02], [0.085 + 0.27 * t, -0.17 + 0.0 * t], 0.028]); } for (let i = 0; i < 7; i++) { const t = i / 6, g = -1.4 + 1.18 * t, L = 0.215 + 0.06 * Math.sin(t * 2.6), a = [0.33 + 0.03 * t, 0.03 + 0.045 * t]; Q.push([a, [a[0] + Math.cos(g) * L, a[1] + Math.sin(g) * L], 0.0225]); }
    return openWing({ y: 0.36, lift: 0.62, quills: Q, tri: [130, 44], tint: (a, b) => along(a, b, u => blend(blend(BL, hex('#1d2a66'), a[0] > 0.32 ? 0.35 + 0.4 * u : 0), C.white, sstep(0.9, 0.93, u))), lining: [[[0.05, 0.04], 0.06], [[0.2, 0.065], 0.052], [[0.34, 0.06], 0.034], [[0.41, 0.08], 0.014]], liningT: (x, y, z) => blend(BL, BL2, sstep(0.02, 0.1, z) * 0.6) }); };
  const tuck = part(both(meshify((x, y, z) => { let d = cap(x, y, z, 0.045, 0.215, -0.09, 0.045, 0.2, -0.17, 0.015, 0.011); for (const q of [-0.016, 0, 0.016]) d = smin(d, cap(x, y, z, 0.045, 0.2, -0.17, 0.045 + q, 0.198, -0.21, 0.009, 0.006), 0.006); return d; }, [0.01, 0.08, 0.17, 0.24, -0.23, -0.06], 0.005)), '#e8473a', [360, 90], { kind: 'gloss' });
  return [...sink([
    part(low, lowT, [900, 260]), part(blk, headT, [1900, 520], { weights: (x, y) => ['body', 'head', 1 - sstep(0.38, 0.47, y)] }),
    part(meshify(beakU, [-0.06, 0.06, 0.44, 0.56, 0.16, 0.38], 0.0062), '#e8473a', [420, 130], { bone: 'head', kind: 'gloss' }), part(meshify(beakL, [-0.05, 0.05, 0.43, 0.5, 0.16, 0.35], 0.0062), '#cf352c', [200, 60], { bone: 'head', kind: 'gloss' }),
    ...eyes(skull, [0.08, 0.536], [0.038, 0.039, 0.018], { iris: '#ffdc48', pupil: 0.76 }),
    ...(fly ? [...open(), tuck] : [...twin(wing, 'armL', 'armR'), ...fl]), ...tail], fly ? -0.2 : 0.06), ...(fly ? [] : birdLegs({ x: 0.056, top: 0.15, z: 0.01, r: 0.0155, toe: 0.075, color: '#e8473a', nail: '#5a2a28' })),
  ];
}
/** 檔案裡的高度從 0 開始存，低於地面的點拉回來 */
const floor = f => () => f().map(p => { for (let i = 1; i < p.m.pos.length; i += 3) if (p.m.pos[i] < 0.002) p.m.pos[i] = 0.002; return p; });
export const WILD = Object.fromEntries(Object.entries({ heron, mongoose, frog: () => frog(0), frogsing: () => frog(1), eagle, eaglefly: eagleFly, muntjac, magpie: () => magpie(), magpiefly: () => magpie(true) }).map(([k, f]) => [k, floor(f)]));
