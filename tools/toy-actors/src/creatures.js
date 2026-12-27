/** 不是人的角色：國貿系蔡同學（水豚）、穿山甲小穿、老校長的馬。
 *  單位直接用遊戲公尺，位置就是模型站著不動時的位置；關節位置照遊戲原本的模型（capybara-factory.js、pangolin.js、old-principal）。
 *  bone 是跟著哪一根骨頭：前腳 armL／armR、後腳 legL／legR、尾巴 tail1 到 tail5，L 在 −x。 */
import { hairKit } from './hair-kit.js';
import { blend, cap, clamp, decal, drop, ell, ell2, join, meshify, mirror, mix, noise, ov, rbox, smax, smin, smooth, sstep, tube, rng } from './kit.js';
const both = m => join([m, mirror(m)]), box = (c, r, p = 0.02) => [c[0] - r[0] - p, c[0] + r[0] + p, c[1] - r[1] - p, c[1] + r[1] + p, c[2] - r[2] - p, c[2] + r[2] + p];
/** 豆豆眼：亮亮的黑珠子加兩個反光點 */
function eyes(f, at, r, o = {}) {
  const put = (dx, dy, off, a, b, c, cell) => { const q = drop(f, at[0] + dx, at[1] + dy, off, o.z0 || 1.4)[0]; return meshify((x, y, z) => ell(x - q[0], y - q[1], z - q[2], a, b, c), box(q, [a, b, c], cell * 1.5), cell); }, [a, b, c] = r, k = { bone: 'eyes', ao: false };
  return [
    { m: both(put(0, 0, 0, a, b, c, a * 0.24)), slot: 'FIX', color: o.color || '#241718', kind: 'eye', tint: (x, y) => blend([1, 1, 1], [2.3, 1.8, 1.6], sstep(at[1] - b * 0.1, at[1] - b * 0.95, y)), tri: [240, 90], ...k },
    { m: join([1, -1].flatMap(s => { const p = put(-0.26 * a * s, 0.36 * b, c * 0.72, a * 0.35, b * 0.33, c * 0.4, a * 0.16), q = put(0.3 * a * s, -0.4 * b, c * 0.68, a * 0.18, b * 0.15, c * 0.3, a * 0.13); return s > 0 ? [p, q] : [mirror(p), mirror(q)]; })), slot: 'FIX', color: '#ffffff', kind: 'glow', tri: [140, 60], ...k },
  ];
}
const line = (f, pts, r, n = 14, z0 = 1.4) => { const q = smooth(pts.map(v => [...v, 0]), n).map(v => drop(f, v[0], v[1], r * 0.2, z0)); return tube(q.map(v => v[0]), r, { up: i => q[i][1], flat: 0.65, sides: 6, taper: 0.14 }); };
const blush = (ax, y, c, r) => 0.8 * (1 - sstep(0.2, 1.15, Math.hypot((ax - c[0]) / r[0], (y - c[1]) / r[1])));

/* ---------- 國貿系蔡同學：一條吐司一樣圓滾滾的水豚，頭上頂著柚子 ---------- */
function capybara() {
  const FUR = '#b07a4c', DK = [0.62, 0.55, 0.52];
  const neck = (x, y, z) => cap(x, y, z, 0, 0.46, 0.02, 0, 0.58, 0.3, 0.215, 0.165);
  const torso = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.39, -0.09], [0.292, 0.286, 0.39]), ov(x, y, z, [0, 0.385, -0.27], [0.284, 0.285, 0.25]), 0.1); d = smin(d, neck(x, y, z), 0.1); return smax(d, 0.105 - y, 0.07) + 0.0035 * noise(x * 9, y * 9, z * 5); };
  const headF = (x, y, z) => { let d = smin(rbox(x, y - 0.655, z - 0.375, 0.17 - 0.05 * clamp((y - 0.65) * 3), 0.145, 0.165, 0.115), rbox(x, y - 0.61, z - 0.535, 0.142, 0.118 - 0.12 * clamp(z - 0.55), 0.125, 0.088), 0.07); d = smin(d, ov(Math.abs(x), y, z, [0.085, 0.565, 0.5], [0.085, 0.07, 0.1]), 0.05); return d; };
  const ears = (x, y, z) => { const ax = Math.abs(x) - 0.128, d = ov(ax, y, z, [0, 0.8, 0.29], [0.044, 0.05, 0.028]); return smax(d, -ov(ax, y, z, [0.004, 0.802, 0.318], [0.026, 0.032, 0.018]), 0.012); };
  const nos = (x, y, z) => ov(Math.abs(x), y, z, [0.047, 0.655, 0.662], [0.019, 0.014, 0.03]);
  const H = (x, y, z) => smax(smin(headF(x, y, z), ears(x, y, z), 0.022), -nos(x, y, z), 0.012);
  const headTint = (x, y, z) => { const ax = Math.abs(x); let c = [1, 1, 1]; c = blend(c, [1.16, 1.13, 1.06], sstep(0.6, 0.52, y) * 0.8); c = blend(c, [0.62, 0.52, 0.5], 1 - sstep(0.82, 1.08, Math.hypot(ax / 0.092, (y - 0.663) / 0.05)) * 1 - sstep(0.6, 0.57, z)); c = blend(c, [0.3, 0.24, 0.24], sstep(0.006, -0.002, nos(x, y, z))); c = blend(c, [1.25, 0.8, 0.76], blush(ax, y, [0.128, 0.6], [0.04, 0.026]) * sstep(0.4, 0.46, z)); return blend(c, [0.7, 0.58, 0.56], sstep(0.775, 0.8, y) * sstep(0.085, 0.1, ax) * 0.8); };
  const leg = (jx, jz) => { const f = (x, y, z) => { const X = x - jx, Z = z - jz; let d = cap(X, y, Z, 0, 0.24, 0, 0, 0.1, 0.004, 0.078, 0.066); d = smin(d, ov(X, y, Z, [0, 0.045, 0.026], [0.072, 0.046, 0.09]), 0.035); for (const q of [-0.026, 0.026]) d = smax(d, -cap(X, y, Z, q, 0.05, 0.13, q, 0.075, 0.095, 0.008), 0.01); return smax(d, 0.002 - y, 0.01); }; return { m: meshify(f, [jx - 0.11, jx + 0.11, -0.01, 0.36, jz - 0.11, jz + 0.14], 0.0125), slot: 'TOP', tint: (x, y) => blend([1, 1, 1], DK, sstep(0.2, 0.09, y)), tri: [340, 110] }; };
  const yz = [0, 0.873, 0.37], yuzu = (x, y, z) => { const d = ov(x, y, z, yz, [0.085, 0.078, 0.085]), t = Math.hypot(x, z - yz[2]); return d + 0.01 * Math.exp(-((t / 0.024) ** 2)) * (y > yz[1] ? 1 : 0) + 0.0012 * noise(x * 90, y * 90, z * 90); };
  const leaf = (x, y, z) => { const u = x - 0.034, v = z - yz[2] + 0.004, w = y - 0.958 - 0.4 * u + 3.5 * u * u; return smax(Math.hypot(u / 0.046, v / 0.024) * 0.024 - 0.024, Math.abs(w) - 0.006, 0.006); };
  return [
    { m: meshify(torso, [-0.33, 0.33, 0.08, 0.76, -0.56, 0.5], 0.02), slot: 'TOP', tint: (x, y) => blend([1, 1, 1], [1.14, 1.1, 1.02], sstep(0.3, 0.16, y)), tri: [1100, 340], bone: 'body', weights: (x, y, z) => ['body', 'head', 1 - 0.75 * sstep(0.12, 0.34, z) * sstep(0.45, 0.6, y)] },
    { m: meshify(H, [-0.21, 0.21, 0.44, 0.88, 0.17, 0.7], 0.0115), slot: 'TOP', tint: headTint, tri: [1700, 520], bone: 'head', kind: 'skin' },
    { m: line(H, [[-0.045, 0.572], [-0.022, 0.561], [0, 0.571], [0.022, 0.561], [0.045, 0.572]], 0.005), slot: 'FIX', color: '#5b3a2c', bone: 'head', tri: [90, 40], ao: false },
    ...eyes(headF, [0.114, 0.704], [0.0235, 0.027, 0.0135]),
    { m: both(line(headF, [[0.086, 0.737], [0.114, 0.739], [0.148, 0.712]], 0.0066)), slot: 'FIX', color: '#6e4a2f', bone: 'head', tri: [120, 40], ao: false },
    { ...leg(-0.17, 0.2), bone: 'armL' }, { ...leg(0.17, 0.2), bone: 'armR' }, { ...leg(-0.17, -0.28), bone: 'legL' }, { ...leg(0.17, -0.28), bone: 'legR' },
    { m: meshify(yuzu, box(yz, [0.085, 0.08, 0.085]), 0.013), slot: 'BAG', kind: 'gloss', bone: 'head', tri: [260, 90] },
    { m: join([meshify(leaf, [-0.02, 0.09, 0.93, 1.0, 0.33, 0.4], 0.007), tube([[0, 0.94, yz[2]], [0.002, 0.957, yz[2]], [0.008, 0.968, yz[2]]], 0.006, { sides: 6 })]), slot: 'FIX', color: '#4fa552', bone: 'head', tri: [110, 40] },
  ].map(p => ({ ...p, base: FUR }));
}

/* ---------- 穿山甲小穿：一片片疊起來的鱗片、尖鼻子、大眼睛 ---------- */
function pangolin() {
  const C = [0, 0.32, 0], R = [0.2, 0.185, 0.355], core = (x, y, z) => ov(x, y, z, C, R);
  /** 一排排交錯的鱗片，像屋瓦一樣後緣翹起來 */
  const plates = []; for (let i = 0; i < 8; i++) { const z = 0.275 - i * 0.087, k = Math.sqrt(Math.max(0.05, 1 - (z / 0.372) ** 2)), odd = i % 2; for (let j = -4; j <= 4; j++) { const a = (j + (odd ? 0.5 : 0)) * 0.56; if (Math.abs(a) > 1.9) continue; plates.push({ a, z, k, i, j, w: 0.03 + 0.042 * k, l: 0.05 + 0.027 * k }); } }
  const plate = (p, x, y, z) => { const c = Math.cos(p.a), s = Math.sin(p.a), nx = x, ny = y - C[1], rr = nx * s + ny * c, tt = nx * c - ny * s, r0 = 1 / Math.hypot(s / R[0], c / R[1]) * p.k, u = rr - r0, v = z - p.z, sl = clamp(0.535 * (p.z / 0.355) / p.k, -1.0, 0.85), tilt = sl + 0.17, n = Math.hypot(1, tilt), U = (u + v * tilt + (z - p.z) ** 2 * 1.2) / n, V = (v - u * tilt) / n, q = Math.pow(Math.pow(Math.abs(tt / p.w), 2.4) + Math.pow(Math.abs(V / p.l), 2.4), 1 / 2.4); return Math.hypot(Math.max(q - 0.7, 0) * 0.056, U - 0.004 + tt * tt * 1.6) - 0.0165; };
  let hit = null; const shell = (x, y, z) => { let d = core(x, y, z) + 0.004, m = 9; hit = null; for (const p of plates) { if (Math.abs(z - p.z) > 0.115) continue; const e = plate(p, x, y, z); if (e < m) { m = e; hit = p; } d = smin(d, e, 0.008); } return d; };
  const A = [1, 1, 1], tone = p => (p ? mix(0.84, 1.08, ((p.i * 7 + p.j * 13 + 40) % 5) / 4) : 1);
  const shellTint = (x, y, z) => { const e = core(x, y, z); shell(x, y, z); if (!hit || plate(hit, x, y, z) > 0.006) return [0.62, 0.58, 0.56]; const t = tone(hit), back = sstep(0.03, -0.05, z - hit.z); void e; return [t * (0.86 + 0.32 * back), t * (0.84 + 0.32 * back), t * (0.84 + 0.28 * back)]; };
  const SK = '#e3bf97', belly = (x, y, z) => smax(ov(x, y, z, [0, 0.285, 0.015], [0.178, 0.158, 0.335]), y - 0.33, 0.03);
  const skull = (x, y, z) => { let d = ov(x, y, z, [0, 0.3, 0.4], [0.128, 0.12, 0.135]); d = smin(d, ov(Math.abs(x), y, z, [0.055, 0.268, 0.44], [0.066, 0.055, 0.07]), 0.04); d = smin(d, cap(x, y, z, 0, 0.268, 0.47, 0, 0.258, 0.585, 0.058, 0.03), 0.05); return d; };
  const ear = (x, y, z) => { const ax = Math.abs(x); return smax(ov(ax, y, z, [0.127, 0.325, 0.355], [0.026, 0.04, 0.034]), -ov(ax, y, z, [0.146, 0.325, 0.368], [0.014, 0.024, 0.02]), 0.01); };
  const head = (x, y, z) => smin(skull(x, y, z), ear(x, y, z), 0.015);
  const hp = []; for (const [t, list] of [[14, [0]], [38, [-52, 0, 52]], [66, [-78, -26, 26, 78]]]) for (const a of list) hp.push([t, a]);
  const caps = join(hp.map(([t, a]) => { const T = t * Math.PI / 180, S = a * Math.PI / 180, n = [Math.sin(S) * Math.sin(T + 0.2), Math.cos(T * 0.9), -Math.cos(S) * Math.sin(T) + 0.1], c = [n[0] * 0.122, 0.3 + n[1] * 0.118, 0.395 + n[2] * 0.122], L = Math.hypot(...n), N = n.map(v => v / L), back = [Math.sin(S) * 0.25, -0.35 * Math.sin(T), -1], bd = back[0] * N[0] + back[1] * N[1] + back[2] * N[2], B0 = back.map((v, i) => v - N[i] * bd), bl = Math.hypot(...B0), B = B0.map(v => v / bl), X = [N[1] * B[2] - N[2] * B[1], N[2] * B[0] - N[0] * B[2], N[0] * B[1] - N[1] * B[0]], f = (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], u = p[0] * N[0] + p[1] * N[1] + p[2] * N[2], v = p[0] * B[0] + p[1] * B[1] + p[2] * B[2], w = p[0] * X[0] + p[1] * X[1] + p[2] * X[2], q = Math.hypot(w / 0.052, v / 0.056); return Math.hypot(Math.max(q - 0.72, 0) * 0.048, u - 0.002 - v * 0.16 + w * w * 4) - 0.0125; }; return meshify(f, box(c, [0.075, 0.075, 0.075], 0), 0.0105); }));
  const leg = (jx, jz) => { const f = (x, y, z) => { const X = x - jx, Z = z - jz; let d = cap(X, y, Z, 0, 0.25, 0, 0, 0.09, 0.004, 0.062, 0.049); return smax(smin(d, ov(X, y, Z, [0, 0.038, 0.018], [0.056, 0.04, 0.068]), 0.03), 0.004 - y, 0.01); }; return { m: meshify(f, [jx - 0.1, jx + 0.1, -0.01, 0.36, jz - 0.1, jz + 0.12], 0.012), slot: 'BAG2', tri: [260, 90] }; };
  const claws = (jx, jz) => ({ m: join([-0.034, 0, 0.034].map(q => meshify((x, y, z) => cap(x, y, z, jx + q, 0.034, jz + 0.078, jx + q * 1.15, 0.013, jz + 0.112, 0.0135, 0.004), [jx + q - 0.025, jx + q + 0.025, -0.01, 0.055, jz + 0.05, jz + 0.13], 0.007))), slot: 'SHIRT', tri: [120, 40], kind: 'gloss' });
  const TR = [0.142, 0.122, 0.098, 0.074, 0.05, 0.03];
  const tail = i => { const z0 = -0.32 - 0.13 * i, r0 = TR[i], r1 = TR[i + 1], f = (x, y, z) => { const Y = (y - 0.32) / 0.84, v = z - z0; let d = cap(x, Y, v, 0, 0, 0.03, 0, 0, -0.125, r0 * 0.94, r1 * 0.94) * 0.9; for (const row of [0, 1]) { const zc = -0.022 - row * 0.066, rr = mix(r0, r1, -zc / 0.13); for (let j = -3; j <= 3; j++) { const a = (j + (row ? 0.5 : 0)) * 0.62; if (Math.abs(a) > 1.9) continue; const c = Math.cos(a), s = Math.sin(a), R0 = x * s + Y * c - rr, T = x * c - Y * s, V = v - zc, U = R0 + V * 0.26, W = V + R0 * 0.26, q = Math.hypot(T / (0.03 + rr * 0.24), W / 0.054); d = smin(d, Math.hypot(Math.max(q - 0.7, 0) * 0.05, U - 0.002) - 0.0125, 0.007); } } return d; }; return { m: meshify(f, [-r0 - 0.06, r0 + 0.06, 0.32 - r0 - 0.05, 0.32 + r0 + 0.05, z0 - 0.2, z0 + 0.08], 0.0125), slot: 'TOP', tint: (x, y, z) => { const v = (z - z0 + 0.022) / 0.066, q = 0.94 + 0.12 * (((i * 3 + Math.round(v) * 2 + 20) % 4) / 3); return [q, q, q]; }, tri: [[620, 480, 360, 260, 180][i], [180, 140, 110, 80, 60][i]], bone: 'tail' + (i + 1) }; };
  const skinTint = (x, y, z) => { const ax = Math.abs(x); let c = [1, 1, 1]; c = blend(c, [1.1, 0.74, 0.72], blush(ax, y, [0.082, 0.268], [0.03, 0.019]) * sstep(0.4, 0.44, z)); return blend(c, [1.06, 0.8, 0.76], sstep(0.128, 0.14, ax) * 0.7); };
  return [
    { m: meshify(shell, [-0.27, 0.27, 0.1, 0.58, -0.45, 0.42], 0.0125), slot: 'TOP', tint: shellTint, tri: [4400, 1000], bone: 'body', weights: (x, y, z) => ['body', 'tail1', 1 - 0.6 * sstep(-0.27, -0.38, z)] },
    { m: meshify(belly, [-0.2, 0.2, 0.1, 0.36, -0.35, 0.38], 0.018), slot: 'SKIN', kind: 'skin', tri: [260, 90], bone: 'body' },
    { m: meshify(head, [-0.17, 0.17, 0.15, 0.45, 0.24, 0.64], 0.0095), slot: 'SKIN', kind: 'skin', tint: skinTint, tri: [1200, 380], bone: 'head' },
    { m: caps, slot: 'TOP', tint: (x, y, z) => { const q = 0.94 + 0.1 * noise(x * 14 + 3, y * 9, z * 14); return [q, q, q]; }, tri: [900, 260], bone: 'head' },
    { m: meshify((x, y, z) => ov(x, y, z, [0, 0.262, 0.612], [0.026, 0.0225, 0.022]), box([0, 0.262, 0.612], [0.026, 0.023, 0.022], 0.01), 0.0065), slot: 'FIX', color: '#33211f', kind: 'gloss', bone: 'head', tri: [140, 50] },
    { m: line(skull, [[-0.032, 0.246], [-0.016, 0.236], [0, 0.243], [0.016, 0.236], [0.032, 0.246]], 0.0036), slot: 'FIX', color: '#8a5a45', bone: 'head', tri: [80, 30], ao: false },
    ...eyes(skull, [0.068, 0.318], [0.0235, 0.029, 0.013]),
    ...[['armL', -0.13, 0.2], ['armR', 0.13, 0.2], ['legL', -0.13, -0.2], ['legR', 0.13, -0.2]].flatMap(([bone, x, z]) => [{ ...leg(x, z), bone }, { ...claws(x, z), bone }]),
    ...[0, 1, 2, 3, 4].map(tail),
  ].map(p => ({ ...p, base: SK }));
}

/* ---------- 老校長的馬：圓滾滾的小馬，大頭、短腿、一束束厚厚的鬃毛 ---------- */
function horse() {
  const trunk = (x, y, z) => { let d = smin(ov(x, y, z, [0, 0.82, -0.02], [0.262, 0.262, 0.46]), ov(x, y, z, [0, 0.85, -0.33], [0.262, 0.272, 0.25]), 0.12); d = smin(d, ov(x, y, z, [0, 0.86, 0.3], [0.24, 0.255, 0.225]), 0.12); return smin(d, cap(x, y, z, 0, 0.93, 0.33, 0, 1.2, 0.47, 0.185, 0.135), 0.1); };
  const neck = (x, y, z) => cap(x, y, z, 0, 1.0, 0.39, 0, 1.4, 0.545, 0.168, 0.132);
  const skullF = (x, y, z) => { let d = ov(x, y, z, [0, 1.465, 0.63], [0.176, 0.172, 0.182]); d = smin(d, cap(x, y, z, 0, 1.43, 0.7, 0, 1.365, 0.83, 0.142, 0.125), 0.09); d = smin(d, ov(Math.abs(x), y, z, [0.05, 1.355, 0.86], [0.098, 0.1, 0.098]), 0.06); return d; };
  const nos = (x, y, z) => ov(Math.abs(x), y, z, [0.062, 1.395, 0.953], [0.018, 0.024, 0.026]);
  const ears = (x, y, z) => { const ax = Math.abs(x), u = ax - 0.098 - (y - 1.6) * 0.22, d = smin(ov(u, y, z, [0, 1.63, 0.585], [0.046, 0.075, 0.036]), ov(u, y, z, [0, 1.705, 0.59], [0.018, 0.04, 0.016]), 0.04); return smax(d, -ov(u, y, z, [0.004, 1.64, 0.62], [0.026, 0.06, 0.022]), 0.012); };
  const head = (x, y, z) => smax(smin(smin(skullF(x, y, z), neck(x, y, z), 0.09), ears(x, y, z), 0.025), -nos(x, y, z), 0.014);
  const headTint = (x, y, z) => { const ax = Math.abs(x); let c = [1, 1, 1]; c = blend(c, [0.5, 0.4, 0.4], sstep(0.008, -0.003, nos(x, y, z))); c = blend(c, [1.05, 0.72, 0.72], blush(ax, y, [0.142, 1.4], [0.04, 0.03]) * sstep(0.7, 0.76, z)); return c; };
  /** 口鼻和額頭那一條是奶油色 */
  const pale = (x, y, z) => { const ax = Math.abs(x), muz = (z + 0.3 * (1.42 - y) - 0.812) * 0.9, w = 0.03 + 0.016 * sstep(1.46, 1.54, y) - 0.03 * sstep(1.55, 1.615, y), bl = Math.min(w - ax, z - 0.6, 1.6 - y, y - 1.4); return Math.max(muz, bl); };
  const leg = (jx, jz) => { const g = (x, y, z) => [x - jx, y, z - jz], shin = (x, y, z) => { const [X, Y, Z] = g(x, y, z); let d = cap(X, Y, Z, 0, 0.7, 0, 0, 0.36, 0, 0.122, 0.077); d = smin(d, cap(X, Y, Z, 0, 0.36, 0, 0, 0.14, 0.004, 0.076, 0.082), 0.04); return smax(d, 0.1 - Y, 0.02); }, hoof = (x, y, z) => { const [X, Y, Z] = g(x, y, z); return smax(cap(X, Y, Z * 0.94, 0, 0.12, 0.004, 0, -0.02, 0.014, 0.088, 0.112), 0.003 - Y, 0.014); }, fluff = (x, y, z) => { const [X, Y, Z] = g(x, y, z), a = Math.atan2(X, Z), r = Math.hypot(X, Z); return smax(ell(X, Y - 0.125, Z - 0.003, 0.124, 0.075, 0.126) + 0.007 * Math.cos(a * 9), 0.078 + 0.016 * Math.cos(a * 9) - Y, 0.012) + (r < 0.01 ? 0 : 0); }; const B = [jx - 0.15, jx + 0.15, -0.01, 0.86, jz - 0.15, jz + 0.16];
    return [{ m: meshify(shin, [...B.slice(0, 2), 0.08, 0.86, ...B.slice(4)], 0.017), slot: 'TOP', tri: [360, 120] }, { m: meshify(fluff, [jx - 0.15, jx + 0.15, 0.04, 0.22, jz - 0.15, jz + 0.15], 0.0135), slot: 'SHIRT', tint: () => [1, 0.95, 0.87], tri: [420, 120] }, { m: meshify(hoof, [jx - 0.13, jx + 0.13, -0.02, 0.14, jz - 0.13, jz + 0.15], 0.015), slot: 'HAIR', kind: 'gloss', tri: [180, 60] }]; };
  /** 鬃毛：沿著脖子後面一束束往旁邊垂 */
  const mane = (() => { const H = hairKit([0.2, 0.2, 0.2]), path = smooth([[0, 1.665, 0.6], [0, 1.6, 0.47], [0, 1.47, 0.385], [0, 1.32, 0.33], [0, 1.18, 0.262], [0, 1.09, 0.17]], 30); const o = { t: 0.055, round: 0.75, fat: 0.42, sway: 0.4 };
    [2, 6.5, 11, 15.5, 20, 24.5].forEach((q, i) => { for (const s of [1, -1]) { const k = Math.min(29, Math.round(q + (s < 0 ? 2 : 0))), p = path[k], w = 0.086 - 0.002 * i; H.strand(smooth([p, [s * 0.075, p[1] + 0.028, p[2] - 0.045], [s * 0.152, p[1] - 0.045, p[2] - 0.04], [s * 0.178, p[1] - 0.15, p[2] - 0.012], [s * 0.172, p[1] - 0.225, p[2] + 0.025]], 14), [s * 0.3, 0.6, -0.7], { ...o, w }); } });
    for (const [x, z, bx] of [[-0.045, 0.62, -0.085], [0.0, 0.63, -0.012], [0.045, 0.62, 0.075]]) H.strand(smooth([[x * 0.4, 1.65, 0.555], [x, 1.668, z], [bx, 1.622, 0.752], [bx * 1.15, 1.545, 0.812]], 14), [0, 1, 0.2], { ...o, w: 0.072, t: 0.05 }); return H.mesh(); })();
  const tail = (() => { const H = hairKit([0.2, 0.2, 0.2]), o = { t: 0.105, round: 0.9, fat: 0.45, sway: 0.6 }; for (const [x, e, w] of [[-0.05, -0.02, 0.095], [0.05, 0.0, 0.095], [0, 0.05, 0.11]]) H.strand(smooth([[0, 0.93, -0.5], [x * 0.7, 0.985, -0.62], [x * 1.3, 0.9, -0.74], [x * 1.5, 0.68, -0.79 - e], [x * 1.1, 0.47, -0.74 - e], [x * 0.7, 0.36, -0.655 - e]], 18), [0, 0.8, -0.6], { ...o, w }); return H.mesh(); })();
  const slab = (f, reg, o, t, bx, cell) => meshify((x, y, z) => smax(smax(f(x, y, z) - o - t, o - t - f(x, y, z), 0.004), reg(x, y, z), 0.012), bx, cell), Z0 = -0.03;
  const cloth = (x, y, z) => { const w = 0.225; return smax(Math.hypot(Math.max(Math.abs(z - Z0) - w + 0.06, 0), Math.max(0.8 - y + 0.06, 0)) - 0.06, 0.74 - y, 0.01); }, seat = (x, y, z) => { let d = ov(x, y, z, [0, 1.075, Z0], [0.175, 0.052, 0.2]); d = smin(d, cap(x, y, z, -0.055, 1.11, Z0 + 0.175, 0.055, 1.11, Z0 + 0.175, 0.04), 0.05); d = smin(d, cap(x, y, z, -0.1, 1.105, Z0 - 0.185, 0.1, 1.105, Z0 - 0.185, 0.045), 0.05); return smax(d, -(trunk(x, y, z) + 0.004), 0.01); };
  const ringOn = (f, c, n, r, w, N = 34) => { const L = Math.hypot(...n), nn = n.map(v => v / L), u = [1, 0, 0], v = [0, nn[2], -nn[1]], P = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2, d = u.map((q, k) => q * Math.cos(a) + v[k] * Math.sin(a)); let lo = 0, hi = 0.6; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; f(...c.map((q, j) => q + d[j] * m)) < w ? lo = m : hi = m; } return c.map((q, j) => q + d[j] * lo); }); return tube(P, r, { closed: true, sides: 7 }); };
  const rein = tube(smooth([[0.152, 1.37, 0.83], [0.205, 1.31, 0.66], [0.215, 1.262, 0.42], [0.208, 1.285, 0.22], [0.196, 1.33, 0.12]], 20), 0.0125, { sides: 6 });   // 尾端停在騎的人手裡（systems/old-principal）
  const legs = [['armL', -0.17, 0.33], ['armR', 0.17, 0.33], ['legL', -0.17, -0.3], ['legR', 0.17, -0.3]].flatMap(([bone, x, z]) => leg(x, z).map(p => ({ ...p, bone })));
  return [
    { m: meshify(trunk, [-0.3, 0.3, 0.52, 1.36, -0.62, 0.64], 0.023), slot: 'TOP', tint: (x, y) => blend([1, 1, 1], [1.2, 1.2, 1.18], sstep(0.72, 0.58, y)), tri: [1100, 340], bone: 'body', weights: (x, y, z) => ['body', 'head', 1 - sstep(0.98, 1.2, y) * sstep(0.2, 0.36, z)] },
    { m: meshify(head, [-0.23, 0.23, 0.95, 1.78, 0.18, 1.0], 0.0165), slot: 'TOP', tint: headTint, tri: [1700, 520], bone: 'head', weights: (x, y) => ['head', 'body', sstep(0.98, 1.16, y)], bands: { f: pale, slot: 'SHIRT' } },
    { m: mane, slot: 'HAIR', kind: 'hair', tri: [1500, 380], bone: 'head', weights: (x, y) => ['head', 'body', sstep(0.92, 1.12, y)] }, { m: tail, slot: 'HAIR', kind: 'hair', tri: [700, 180], bone: 'tail1' },
    ...eyes(skullF, [0.118, 1.492], [0.04, 0.053, 0.021]),
    { m: both(line(skullF, [[0.07, 1.556], [0.106, 1.568], [0.138, 1.55]], 0.0085)), slot: 'HAIR', bone: 'head', tri: [110, 40], ao: false },
    { m: line(skullF, [[-0.06, 1.318], [-0.025, 1.302], [0.025, 1.302], [0.06, 1.318]], 0.0062), slot: 'FIX', color: '#7c4a3a', bone: 'head', tri: [80, 30], ao: false },
    { m: slab(trunk, cloth, 0.018, 0.012, [-0.33, 0.33, 0.7, 1.16, -0.32, 0.26], 0.016), slot: 'BAG', kind: 'twill', tri: [900, 280], bone: 'body', bands: { f: (x, y, z) => cloth(x, y, z) + 0.03, slot: 'BAG2' } },
    { m: meshify(seat, [-0.2, 0.2, 1.0, 1.18, -0.28, 0.2], 0.0155), slot: 'BAG2', kind: 'gloss', tri: [420, 140], bone: 'body' },
    { m: ringOn(trunk, [0, 0.82, 0.13], [0, 0, 1], 0.017, 0.004), slot: 'BAG2', tri: [260, 90], bone: 'body' },
    { m: join([ringOn(skullF, [0, 1.38, 0.8], [0, -0.42, 1], 0.0125, 0.003), ringOn(skullF, [0, 1.49, 0.62], [0, 0.95, 0.75], 0.0125, 0.003)]), slot: 'BAG2', tri: [420, 140], bone: 'head' },
    { m: join([1, -1].map(s => { const m = meshify((x, y, z) => Math.hypot(Math.hypot(z - 0.83, y - 1.37) - 0.021, x - 0.15) - 0.0065, [0.12, 0.18, 1.33, 1.41, 0.79, 0.87], 0.008); return s > 0 ? m : mirror(m); })), slot: 'FIX', color: '#e9c25a', kind: 'metal', tri: [160, 0], bone: 'head' },
    { m: both(rein), slot: 'BAG2', tri: [260, 90], bone: 'head', ao: false, weights: (x, y, z) => ['head', 'body', sstep(0.25, 0.75, z)] },
    ...legs,
  ];
}
void rng; void decal; void ell2;
export const CREATURES = { capybara, pangolin, horse };
