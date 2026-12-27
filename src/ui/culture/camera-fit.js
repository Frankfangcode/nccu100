/**
 * 時光相機的取景數學。純函式，不碰 DOM 和 3D 引擎，用 Node 就能測（scripts/culture-camera.test.mjs）。
 *
 * 底片座標：400 × 400，中心 200,200，往右往下變大。
 * 姿勢 p：at 位置、yaw 左右、pitch 上下、k 焦距（往前 1 公尺、偏 1 公尺，在底片上是幾格）；d、r、u 是前、右、上三個方向。
 * 每一幀會用到的函式都把結果寫進既有的陣列，不建立新物件。
 */
export const RAD = Math.PI / 180, MID = 200;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const makePose = () => ({ at: [0, 0, 0], yaw: 0, pitch: 0, k: 400, d: [0, 0, 0], r: [0, 0, 0], u: [0, 0, 0] });
/** 依 yaw、pitch 更新三個方向。yaw 0 朝 -z，往右變大 */
export function turn(p) {
  const { d, r, u } = p, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), st = Math.sin(p.pitch), ct = Math.cos(p.pitch);
  d[0] = sy * ct; d[1] = st; d[2] = -cy * ct; r[0] = cy; r[2] = sy; u[0] = -sy * st; u[1] = ct; u[2] = cy * st;
  return p;
}
/** 從 p 出發：左右多轉 yaw、上下多轉 pitch，再往右 side、往上 up、往前 push 公尺，寫進 out（方向要再叫 turn） */
export function tilt(out, p, yaw = 0, pitch = 0, side = 0, up = 0, push = 0) {
  for (let i = 0; i < 3; i++) out.at[i] = p.at[i] + p.r[i] * side + p.u[i] * up + p.d[i] * push;
  out.yaw = p.yaw + yaw; out.pitch = p.pitch + pitch; out.k = p.k; return out;
}
/** 鏡頭從 a 滑到 b，s 是 0～1。轉彎走近的那一邊，寫進 out */
export function glide(out, a, b, s) {
  for (let i = 0; i < 3; i++) out.at[i] = a.at[i] + (b.at[i] - a.at[i]) * s;
  out.yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * s; out.pitch = a.pitch + (b.pitch - a.pitch) * s; out.k = a.k * (b.k / a.k) ** s; return turn(out);
}
/** 把一條折線重新切成 n 段一樣長的，回傳 n + 1 個點 */
export function resample(path, n) {
  const far = [0]; for (let i = 1; i < path.length; i++) far.push(far[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const all = far.at(-1); let j = 0;
  return Array.from({ length: n + 1 }, (_, i) => { const s = all * i / n; while (j < path.length - 2 && s > far[j + 1]) j++; const f = (s - far[j]) / (far[j + 1] - far[j] || 1), [a, b] = path[j], [c, d] = path[j + 1]; return [a + (c - a) * f, b + (d - b) * f]; });
}
/** 兩個姿勢看的方向差多少：回傳夾角的 cos（內積），1 是完全一樣 */
export const facing = (p, q) => p.d[0] * q.d[0] + p.d[1] * q.d[1] + p.d[2] * q.d[2];

const F = [0, 0], B = [0, 0, 0, 0];
/** 世界座標 → 底片座標。回傳共用的陣列，要留著用就自己複製 */
export function film(p, w) {
  const x = w[0] - p.at[0], y = w[1] - p.at[1], z = w[2] - p.at[2], f = Math.max(.01, x * p.d[0] + y * p.d[1] + z * p.d[2]);
  F[0] = MID + (x * p.r[0] + z * p.r[2]) / f * p.k; F[1] = MID - (x * p.u[0] + y * p.u[1] + z * p.u[2]) / f * p.k;
  return F;
}
/** 幾個點在底片上的外框 [左, 上, 右, 下]。同樣是共用的陣列 */
export function bounds(p, points) {
  B[0] = B[1] = 1e9; B[2] = B[3] = -1e9;
  for (const w of points) { film(p, w); B[0] = Math.min(B[0], F[0]); B[1] = Math.min(B[1], F[1]); B[2] = Math.max(B[2], F[0]); B[3] = Math.max(B[3], F[1]); }
  return B;
}
/**
 * 取景：把 points 的外框轉到 into 的正中央，再調焦距讓它剛好放得下，重複幾輪就收斂。
 * hx、hy 是取景框從中心往外看得到幾格；into 會先縮到看得到的範圍，所以每種螢幕都放得下。
 * into 的寬或高是 0，那一邊就只對齊、不管大小；兩邊都是 0 就用固定的焦距 k。look 是固定方向（度），只算焦距。
 */
export function fit(p, { at, points, into, look, k }, hx = MID, hy = MID) {
  const see = (v, h) => clamp(v, MID - h + 8, MID + h - 8), wide = into[2] > into[0], tall = into[3] > into[1];
  const x0 = wide ? see(into[0], hx) : into[0], x1 = wide ? see(into[2], hx) : into[2], y0 = tall ? see(into[1], hy) : into[1], y1 = tall ? see(into[3], hy) : into[3];
  p.at.splice(0, 3, ...at); p.k = k || 400;
  if (look) { p.yaw = look[0] * RAD; p.pitch = look[1] * RAD; }
  else { const w = points[0], dx = w[0] - at[0], dz = w[2] - at[2]; p.yaw = Math.atan2(dx, -dz); p.pitch = Math.atan2(w[1] - at[1], Math.hypot(dx, dz)); }
  for (let i = 0; i < 12; i++) {
    const b = bounds(turn(p), points), over = Math.max(wide ? (b[2] - b[0]) / (x1 - x0) : 0, tall ? (b[3] - b[1]) / (y1 - y0) : 0), before = p.k;
    if (over) p.k /= over;
    if (look) continue;
    p.yaw += Math.atan((b[0] + b[2] - 2 * MID) / 2 / before - (x0 + x1 - 2 * MID) / 2 / p.k) / Math.cos(p.pitch);
    p.pitch -= Math.atan((b[1] + b[3] - 2 * MID) / 2 / before - (y0 + y1 - 2 * MID) / 2 / p.k);
  }
  return turn(p);
}

/** 點在不在多邊形裡 */
export function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) hit = !hit; }
  return hit;
}
/** 多邊形的重心與面積 [x, y, 面積] */
export function centroid(poly) {
  let x = 0, y = 0, s = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[j], [c, d] = poly[i], w = a * d - c * b; s += w; x += (a + c) * w; y += (b + d) * w; }
  return [x / 3 / s, y / 3 / s, Math.abs(s) / 2];
}

/* ---------- 給 lens.js 和 photo.js 用的 ---------- */
/**
 * 取景框裡從 a 到 b（0～1，左到右）那一塊，換成畫布像素：[x, y, 寬, 高]，從左下角算。
 * box 是取景框 [左, 上, 寬, 高]（CSS px），W、H 是畫布大小，k 是一個 CSS px 有幾個像素。
 * 兩塊接在一起不會漏一條縫，也不會疊到，因為邊界用同一個算法取整數。
 */
export function slice(box, W, H, k, a, b) {
  const x0 = clamp(Math.round((box[0] + box[2] * a) * k), 0, W), x1 = clamp(Math.round((box[0] + box[2] * b) * k), 0, W), y0 = clamp(Math.round(H - (box[1] + box[3]) * k), 0, H), y1 = clamp(Math.round(H - box[1] * k), 0, H);
  return [x0, y0, x1 - x0, y1 - y0];
}
/** 比 4：3 窄的畫面，把上下視角放大，左右看得到的範圍才不變 */
export const lensFov = (fov, aspect) => (aspect >= 4 / 3 ? fov : Math.atan(Math.tan(fov * RAD / 2) * 4 / 3 / aspect) * 2 / RAD);
/** 照片洗多大：長邊 long 個像素，都是偶數 */
export const printSize = (w, h, long) => (w >= h ? [long, Math.round(long * h / w / 2) * 2] : [Math.round(long * w / h / 2) * 2, long]);
/** 看懂照片的代號：「場景#取景」，或「campus@相機 x,y,z,看向 x,y,z,視角」 */
export function photoRef(ref) {
  const [, id, sign, rest] = String(ref).match(/^([^#@]+)([#@])(.+)$/) || [ref, String(ref), '#', 'card']; if (sign === '#') return { id, name: rest };
  const view = rest.split(',').map(Number); if (id !== 'campus' || view.length < 6 || view.some(Number.isNaN)) throw new Error(`看不懂這個鏡頭：${ref}`); return { id, name: rest, view };
}
