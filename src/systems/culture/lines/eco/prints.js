/**
 * 四種腳印（示意）。形狀沒有查到官方的足跡圖，是照身體的樣子畫的，見 README.md「請專家確認」。
 * 都是貼地的平面，不描邊。h 是 past/bits.js 的 piece 給的工具；y(x, z) 是地面高度，不寫就是平地。
 */
export const MUD = '#6a5236';
const flatY = () => 0;
/** 貼地的橢圓 */
export function dab(h, x, y, z, rx, rz, col, turn = 0, n = 10) {
  const c = Math.cos(turn), s = Math.sin(turn), p = i => { const a = i / n * Math.PI * 2, u = Math.sin(a) * rx, v = Math.cos(a) * rz; return [x + u * c + v * s, y, z - u * s + v * c]; };
  h.ground(() => { for (let i = 0; i < n; i++) h.tri([x, y, z], p(i), p(i + 1), col); });
}
/** 相對於一個腳印的位置：前是 +z */
const on = (x, z, turn, u, v) => [x + u * Math.cos(turn) + v * Math.sin(turn), z - u * Math.sin(turn) + v * Math.cos(turn)];
/* 一個腳印只查一次高度：查高度比較慢，而且一步之內的坡看不出來 */
/** 穿山甲：圓圓的腳掌，前面三個爪尖 */
export function round(h, x, z, turn = 0, s = 1, col = MUD, y = flatY) { const Y = y(x, z); dab(h, x, Y + 0.05, z, 0.085 * s, 0.1 * s, col, turn, 9); for (const i of [-1, 0, 1]) { const [a, b] = on(x, z, turn, i * 0.06 * s, 0.145 * s - Math.abs(i) * 0.018 * s); dab(h, a, Y + 0.05, b, 0.018 * s, 0.036 * s, col, turn + i * 0.3, 5); } }
/** 大赤鼯鼠：小小的手掌，細細的趾頭 */
export function hand(h, x, z, turn = 0, s = 1, col = MUD, y = flatY) { const Y = y(x, z); dab(h, x, Y + 0.05, z, 0.042 * s, 0.05 * s, col, turn, 7); for (const i of [-1.5, -0.5, 0.5, 1.5]) { const [a, b] = on(x, z, turn, i * 0.034 * s, 0.078 * s - Math.abs(i) * 0.012 * s); dab(h, a, Y + 0.05, b, 0.012 * s, 0.032 * s, col, turn + i * 0.26, 5); } }
/** 貓頭鷹：兩根腳趾向前，兩根向後 */
export function claw(h, x, z, turn = 0, s = 1, col = MUD, y = flatY) { const Y = y(x, z); for (const [a, l] of [[-0.42, 0.19], [0.42, 0.19], [Math.PI - 0.5, 0.13], [Math.PI + 0.5, 0.13]]) { const [u, v] = on(x, z, turn, Math.sin(a) * l * 0.55 * s, Math.cos(a) * l * 0.55 * s); dab(h, u, Y + 0.05, v, 0.026 * s, l * 0.55 * s, col, turn + a, 7); } dab(h, x, Y + 0.052, z, 0.04 * s, 0.04 * s, col, turn, 7); }
/** 拖鞋：腳掌、腳跟，中間一格一格的花紋 */
export function slipper(h, x, z, turn = 0, s = 1, col = MUD, y = flatY) { const Y = y(x, z);
  for (const [v, rx, rz] of [[0.1, 0.105, 0.145], [-0.12, 0.08, 0.105]]) { const [a, b] = on(x, z, turn, 0, v * s); dab(h, a, Y + 0.05, b, rx * s, rz * s, col, turn, 12); }
  const [m, n] = on(x, z, turn, 0, -0.01 * s); dab(h, m, Y + 0.05, n, 0.07 * s, 0.1 * s, col, turn, 8);
  for (let i = -3; i <= 4; i++) { const w = (i > 0 ? 0.15 : 0.11) * s, [a, b] = on(x, z, turn, 0, i * 0.05 * s); h.flat(a, Y + 0.056, b, w, 0.016 * s, '#94784f', turn); }
}
/** 沿著線一左一右地走。kind(h, x, z, turn, s, col, y)；gap 一步多遠，wide 兩腳多開；tail 中間拖一條線 */
export function walk(h, pts, kind, { gap = 0.34, wide = 0.13, s = 1, col = MUD, y = flatY, tail = false, from = 0 } = {}) {
  let carry = from, n = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = pts[i], [c, d] = pts[i + 1], l = Math.hypot(c - a, d - b) || 1e-6, ux = (c - a) / l, uz = (d - b) / l, turn = Math.atan2(ux, uz);
    for (; carry < l; carry += gap) { const q = n++ % 2 ? 1 : -1, x = a + ux * carry + uz * wide * q, z = b + uz * carry - ux * wide * q; kind(h, x, z, turn + q * -0.12, s, col, y); }
    carry -= l;
    if (tail) h.ground(() => { const w = 0.017 * Math.max(1, s * 0.8), m = Math.max(1, Math.round(l / 0.3)), q = t => { const e = Math.sin((t * l + i * 2) * 2.1) * 0.05, x = a + ux * l * t + uz * e, z = b + uz * l * t - ux * e; return [x, y(x, z) + 0.047, z]; }; for (let t = 0; t < m; t++) { const A = q(t / m), B = q((t + 1) / m), nx = uz * w, nz = -ux * w; h.quad([A[0] - nx, A[1], A[2] - nz], [A[0] + nx, A[1], A[2] + nz], [B[0] + nx, B[1], B[2] + nz], [B[0] - nx, B[1], B[2] - nz], col); h.quad([B[0] - nx, B[1], B[2] - nz], [B[0] + nx, B[1], B[2] + nz], [A[0] + nx, A[1], A[2] + nz], [A[0] - nx, A[1], A[2] - nz], col); } });
  }
}
/** 一根軟軟的羽毛，躺在地上 */
export function plume(h, x, y, z, turn = 0, s = 1) {
  h.at(x, y, z, turn, () => { const n = 9, edge = i => { const u = i / n; return Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) ** 0.7 * 0.085 * s; }, v = i => (-0.1 + 0.34 * i / n) * s;
    for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const c = i % 3 === 2 ? '#efe2c4' : '#a07a4e', a = [0, 0.05, v(i)], b = [q * edge(i), 0.036, v(i) + 0.03 * s], d = [q * edge(i + 1), 0.036, v(i + 1) + 0.03 * s], e = [0, 0.05, v(i + 1)]; h.quad(a, b, d, e, c); h.quad(e, d, b, a, c); }
    h.rod([0, 0.045, -0.22 * s], [0, 0.058, 0.24 * s], 0.008 * s, '#f3ead2', 0.004, 5); });
}
