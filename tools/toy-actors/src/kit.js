/** 捏角色用的共用工具：骨架權重、上色遮罩、貼花（嘴巴、鼻子）、笑眼弧線 */
import { cap, clamp, curve, ell, grad, meshify, mix, smin, sstep } from './sdf.js';
export { cap, clamp, curve, ell, grad, meshify, mix, smin, sstep }; export { smax, rbox, rot, noise, rng } from './sdf.js';

export const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const ov = (x, y, z, c, r) => ell(x - c[0], y - c[1], z - c[2], r[0], r[1], r[2]);
/** 二維橢圓遮罩，邊緣柔和但乾淨 */
export const disc = (x, y, rx, ry, a = 0, soft = 0.08) => { const c = Math.cos(a), s = Math.sin(a), u = x * c - y * s, v = x * s + y * c; return 1 - sstep(1 - soft, 1 + soft, Math.hypot(u / rx, v / ry)); };
export const spin = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];   // 跟 GLSL 版 spin(a) * v 同方向

/** 把每個頂點分給最近的骨頭，交界處平滑過渡 */
export function skin(m, own, k = 0.05) {
  const names = Object.keys(own), n = m.pos.length / 3, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], d = names.map((b, j) => [own[b](...p), j]).sort((a, b) => a[0] - b[0]).slice(0, 4), w = d.map(([q]) => Math.exp(-Math.min((q - d[0][0]) / k, 30))), W = w.reduce((a, b) => a + b, 0); let left = 255;
    d.forEach(([, j], q) => { const v = q === 0 ? 0 : Math.round(w[q] / W * 255); si[i * 4 + q] = j; sw[i * 4 + q] = v; left -= v; }); sw[i * 4] = left;
  }
  m.si = si; m.sw = sw; m.bones = names; return m;
}
export function paint(m, f) { const n = m.pos.length / 3, c = new Uint8Array(n * 3); for (let i = 0; i < n; i++) { const q = f(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2], m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]); for (let j = 0; j < 3; j++) c[i * 3 + j] = Math.round(clamp(q[j]) * 255); } 
  /* 沿著網格把交界稍微抹開，毛色邊緣才不會有鋸齒 */
  for (let it = 0; it < 2; it++) { const S = new Float32Array(n * 3), W = new Uint16Array(n); for (let i = 0; i < m.idx.length; i += 3) for (let e = 0; e < 3; e++) { const a = m.idx[i + e], b = m.idx[i + (e + 1) % 3]; for (let j = 0; j < 3; j++) { S[a * 3 + j] += c[b * 3 + j]; S[b * 3 + j] += c[a * 3 + j]; } W[a]++; W[b]++; } for (let i = 0; i < n; i++) if (W[i]) for (let j = 0; j < 3; j++) c[i * 3 + j] = Math.round(c[i * 3 + j] * 0.4 + S[i * 3 + j] / W[i] * 0.6); }
  m.col = c; return m; }

/** 從正面（沿 -z）把點投到表面 f 上，再往外推 off */
export function drop(f, x, y, off = 0.003, z0 = 1.4) { let z = z0; for (let i = 0; i < 80; i++) { const d = f(x, y, z); if (d < 1e-4) break; z -= d * 0.8; } const g = grad(f, x, y, z, 0.004); return [[x + g[0] * off, y + g[1] * off, z + g[2] * off], g.slice(0, 3)]; }
/** 貼花：用二維形狀 sd(x, y) < 0 切出一片，貼在表面上。邊緣沿等值線切，近看也俐落 */
export function decal(f, sd, box, cell, off = 0.003, puff = 0) {
  const [x0, x1, y0, y1] = box, nx = Math.ceil((x1 - x0) / cell), ny = Math.ceil((y1 - y0) / cell), pos = [], nor = [], idx = [], key = new Map();
  const V = (x, y) => { const k = Math.round(x * 2e4) + ',' + Math.round(y * 2e4); if (key.has(k)) return key.get(k); const h = puff ? puff * Math.sqrt(clamp(-sd(x, y) / (puff * 1.6))) : 0, [p, g] = drop(f, x, y, off + h); pos.push(...p); nor.push(...g); key.set(k, pos.length / 3 - 1); return pos.length / 3 - 1; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const X = x0 + i * cell, Y = y0 + j * cell, c = [[X, Y], [X + cell, Y], [X + cell, Y + cell], [X, Y + cell]], d = c.map(q => sd(...q)), poly = [];
    for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4], da = d[k], db = d[(k + 1) % 4]; if (da < 0) poly.push(a); if ((da < 0) !== (db < 0)) { const t = da / (da - db); poly.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
    if (poly.length > 2) { const id = poly.map(q => V(...q)); for (let k = 1; k < id.length - 1; k++) idx.push(id[0], id[k], id[k + 1]); }
  }
  const m = { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
  if (puff) recalc(m); return m;
}
export function recalc(m) { const n = new Float32Array(m.pos.length), p = m.pos; for (let i = 0; i < m.idx.length; i += 3) { const [a, b, c] = [m.idx[i] * 3, m.idx[i + 1] * 3, m.idx[i + 2] * 3], u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let k = 0; k < 3; k++) n[q + k] += x[k]; } for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; for (let k = 0; k < 3; k++) n[i + k] /= l; } m.nor = n; return m; }
export const seg2 = (x, y, a, b, r) => { const dx = b[0] - a[0], dy = b[1] - a[1], h = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - a[0] - dx * h, y - a[1] - dy * h) - r; };
export const poly2 = (pts, r) => (x, y) => { let d = 9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, seg2(x, y, pts[i], pts[i + 1], r)); return d; };
export const ell2 = (x, y, rx, ry) => { const a = Math.hypot(x / rx, y / ry); if (a < 1e-5) return -Math.min(rx, ry); return a * (a - 1) / Math.hypot(x / (rx * rx), y / (ry * ry)); };

/** 沿著曲線長出的圓條（笑眼、嘴線、鏡框、繩子）。pts 可以先投到表面上 */
export function tube(pts, r, { closed = false, sides = 12, flat = 1, up = null, taper = 0 } = {}) {
  const n = pts.length, pos = [], nor = [], idx = [], N = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; let U = up ? N(up(0)) : null;
  for (let i = 0; i < n; i++) {
    const a = pts[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)], b = pts[closed ? (i + 1) % n : Math.min(i + 1, n - 1)], T = N([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (up) U = N(up(i)); if (!U) U = Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const k = U[0] * T[0] + U[1] * T[1] + U[2] * T[2]; U = N(U.map((v, q) => v - T[q] * k)); const B = X(T, U), rr = taper ? r * Math.pow(clamp(Math.min(i, n - 1 - i) / (n * taper)), 0.5) + 1e-4 : r;
    for (let j = 0; j < sides; j++) { const t = j / sides * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); for (let q = 0; q < 3; q++) pos.push(pts[i][q] + (B[q] * c + U[q] * s * flat) * rr); nor.push(...N([0, 1, 2].map(q => B[q] * c * flat + U[q] * s))); }
  }
  const m = closed ? n : n - 1; for (let i = 0; i < m; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides, c = ((i + 1) % n) * sides + j, d = ((i + 1) % n) * sides + (j + 1) % sides; idx.push(a, b, c, b, d, c); }
  if (!closed) for (const [e, s] of [[0, 1], [n - 1, -1]]) { const o = pos.length / 3, a = pts[e], b = pts[e + s], T = N([a[0] - b[0], a[1] - b[1], a[2] - b[2]]); const rr = taper ? 0 : r; pos.push(a[0] + T[0] * rr * 0.8, a[1] + T[1] * rr * 0.8, a[2] + T[2] * rr * 0.8); nor.push(...T); for (let j = 0; j < sides; j++) { const p = e * sides + j, q = e * sides + (j + 1) % sides; s > 0 ? idx.push(o, q, p) : idx.push(o, p, q); } }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
}
/** 折線細分成平滑曲線 */
export function smooth(pts, n = 40, closed = false) { const P = i => closed ? pts[(i + pts.length) % pts.length] : pts[clamp(i, 0, pts.length - 1)], m = closed ? pts.length : pts.length - 1, out = []; for (let k = 0; k < (closed ? n : n + 1); k++) { const u = k / n * m, i = Math.min(Math.floor(u), m - 1), t = u - i, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); out.push(b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t))); } return out; }
/** 笑眼：往上彎的弧線，貼在臉上 */
export const smileArc = (f, x, y, w, h, r) => { const pts = []; for (let i = 0; i <= 26; i++) { const u = i / 13 - 1; pts.push(drop(f, x + u * w, y + h * (1 - u * u) - h * 0.45, r * 0.25)); } return tube(pts.map(p => p[0]), r, { up: i => pts[i][1], flat: 0.7, sides: 12 }); };
export const move = (m, q) => { for (let i = 0; i < m.pos.length; i += 3) { const r = q(m.pos[i], m.pos[i + 1], m.pos[i + 2]); m.pos[i] = r[0]; m.pos[i + 1] = r[1]; m.pos[i + 2] = r[2]; } return m; };
export const join = list => { const pos = [], nor = [], idx = [], col = []; for (const m of list) { const o = pos.length / 3; for (const v of m.pos) pos.push(v); for (const v of m.nor) nor.push(v); for (const i of m.idx) idx.push(i + o); if (m.col) for (const v of m.col) col.push(v); } const r = { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) }; if (col.length) r.col = new Uint8Array(col); return r; };
export const mirror = m => { const r = { ...m, pos: m.pos.slice(), nor: m.nor.slice(), idx: m.idx.slice() }; for (let i = 0; i < r.pos.length; i += 3) { r.pos[i] *= -1; r.nor[i] *= -1; } for (let i = 0; i < r.idx.length; i += 3) { const t = r.idx[i + 1]; r.idx[i + 1] = r.idx[i + 2]; r.idx[i + 2] = t; } return r; };
