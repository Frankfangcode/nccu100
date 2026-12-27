/** 距離場小工具＋表面網格化：角色的每個部位都用「軟黏土」方式捏出來，再轉成平滑網格 */
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, rx, ry, rz) => {
  const a = Math.hypot(x / rx, y / ry, z / rz); if (a < 1e-5) return -Math.min(rx, ry, rz);
  return a * (a - 1) / Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
};
/** 兩端粗細不同的膠囊 */
export const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  const h = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(px - dx * h, py - dy * h, pz - dz * h) - mix(ra, rb, h);
};
export const rbox = (x, y, z, hx, hy, hz, r) => {
  const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r;
};
export const rot = (u, v, a) => { const c = Math.cos(a), s = Math.sin(a); return [u * c - v * s, u * s + v * c]; };
/** 平滑折線取樣（Catmull-Rom，x 需遞增） */
export const curve = pts => x => {
  const n = pts.length; if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0; while (x > pts[i + 1][0]) i++;
  const [x0, y0] = pts[Math.max(i - 1, 0)], [x1, y1] = pts[i], [x2, y2] = pts[i + 1], [x3, y3] = pts[Math.min(i + 2, n - 1)];
  const h = x2 - x1, t = (x - x1) / h, m1 = (y2 - y0) / (x2 - x0 || 1) * h, m2 = (y3 - y1) / (x3 - x1 || 1) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * m2;
};
export const rng = seed => { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const h3 = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967295 * 2 - 1; };
export const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
};
export const grad = (f, x, y, z, e = 0.0015) => {
  const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1;
  return [a / l, b / l, c / l, l / (2 * e)];
};

/** 表面網（surface nets）：f 的零等值面 → { pos, nor, idx }。box = [x0,x1,y0,y1,z0,z1]，cell = 格子大小 */
export function meshify(f, box, cell, { eps = 0.0015 } = {}) {
  const [x0, x1, y0, y1, z0, z1] = box, nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, nz = Math.ceil((z1 - z0) / cell) + 1;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(x0 + i * cell, y0 + j * cell, z0 + k * cell);
  const V = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = [F[id(i, j, k)], F[id(i + 1, j, k)], F[id(i, j + 1, k)], F[id(i + 1, j + 1, k)], F[id(i, j, k + 1)], F[id(i + 1, j, k + 1)], F[id(i, j + 1, k + 1)], F[id(i + 1, j + 1, k + 1)]];
    let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); sz += (a >> 2) + t * ((b >> 2) - (a >> 2)); c++; }
    V[id(i, j, k)] = pos.length / 3; pos.push(x0 + (i + sx / c) * cell, y0 + (j + sy / c) * cell, z0 + (k + sz / c) * cell);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[id(i, j, k)] < 0;
    if (s !== F[id(i + 1, j, k)] < 0) quad(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)], !s);
    if (s !== F[id(i, j + 1, k)] < 0) quad(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)], !s);
    if (s !== F[id(i, j, k + 1)] < 0) quad(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)], !s);
  }
  const P = new Float32Array(pos), N = new Float32Array(pos.length);
  for (let i = 0; i < P.length; i += 3) {   // 投影回真正的表面，法線直接取距離場的梯度
    for (let it = 0; it < 3; it++) { const d = f(P[i], P[i + 1], P[i + 2]), g = grad(f, P[i], P[i + 1], P[i + 2], eps), s = clamp(d / Math.max(g[3], 0.3), -cell * 0.6, cell * 0.6); P[i] -= g[0] * s; P[i + 1] -= g[1] * s; P[i + 2] -= g[2] * s; }
    const g = grad(f, P[i], P[i + 1], P[i + 2], eps * 2); N[i] = g[0]; N[i + 1] = g[1]; N[i + 2] = g[2];
  }
  return { pos: P, nor: N, idx: new Uint32Array(idx) };
}
