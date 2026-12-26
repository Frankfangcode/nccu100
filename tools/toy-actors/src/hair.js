/** 刺刺頭：遊戲裡是圓球插九個圓錐，這裡改成一片片從頭頂長出來、尖端翹起的厚髮束，刺的位置照原版。頭座標。
 *  方向用 [t, p]（度）：t 是離頭頂的角度，p 是繞一圈的角度（0 = 臉、90 = 他的左邊） */
import { clamp, curve, ell, meshify, mix, smax, sstep } from './kit.js';
const N = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], D = Math.PI / 180;
const dirOf = ([t, p]) => [Math.sin(t * D) * Math.sin(p * D), Math.cos(t * D), Math.sin(t * D) * Math.cos(p * D)];
const slerp = (a, b, v) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); if (w < 1e-4) return a; const s = Math.sin(w), k = Math.sin((1 - v) * w) / s, q = Math.sin(v * w) / s; return a.map((c, i) => c * k + b[i] * q); };
export function buildHair(HR, ear) {
  const out = { pos: [], nor: [], uv: [], tan: [], rnd: [], idx: [] }; let count = 0;
  const surf = (n, h) => { const r = 1 / Math.hypot(n[0] / HR[0], n[1] / HR[1], n[2] / HR[2]); return n.map(c => c * (r + h)); };
  /** a、b 起點與終點方向；w 半寬；t 厚度；h 離頭皮高度 [起, 中, 尾]；bow 中段往側邊彎；tip 尖端額外位移 */
  function lock({ a, b, w, t = 0.085, h = [0.03, 0.09, 0.2], bow = 0, tip = [0, 0, 0], seg = 27, fat = 0.42, tone = null, out: E = 1, round = 0.42 }) {
    const A = dirOf(a), B = dirOf(b), Hc = curve([[0, h[0]], [0.45, h[1]], [1, h[2]]]), side0 = N(X(A, B)), P = []; count++;
    for (let i = 0; i <= seg; i++) { const v = i / seg, n = slerp(A, B, 1 - Math.pow(1 - v, E)), p = surf(n, E > 1 ? mix(Hc(v), h[1] + (h[2] - h[1]) * Math.pow(clamp((v - 0.4) / 0.6), 1.35), sstep(0.4, 0.6, v)) : Hc(v)), k = bow * Math.sin(v * Math.PI); P.push(add(add(p, side0, k), tip, v * v * v)); }
    const TT = P.map((_, i) => N(add(P[Math.min(i + 1, seg)], P[Math.max(i - 1, 0)], -1))); let Nn = N(A.map((c, i) => c / HR[i]));
    const wid = curve([[0, 0.06], [fat * 0.3, 0.55], [fat * 0.7, 0.94], [fat, 1], [mix(fat, 1, 0.42), 0.76], [mix(fat, 1, 0.76), 0.34], [1, 0.012]]), thk = curve([[0, 0.05], [0.14, 0.6], [0.35, 1], [0.7, 0.74], [0.9, 0.34], [1, 0.02]]), K = 21, top = 16, base = out.pos.length / 3, V = [];
    for (let i = 0; i <= seg; i++) {
      const T = TT[i]; Nn = N(add(Nn, T, -dot(Nn, T))); const S = X(T, Nn), v = i / seg, W = w * wid(v), Dp = t * thk(v);
      for (let k = 0; k <= K; k++) { const up = k <= top, u = up ? -Math.cos(k / top * Math.PI) : Math.cos((k - top) / (K - top) * Math.PI), e = Math.max(0, 1 - u * u), g = up ? 1 - 0.03 * Math.exp(-(((u - 0.38 * Math.sin(count * 7.3)) / 0.13) ** 2)) * sstep(0.1, 0.35, v) * sstep(0.95, 0.7, v) : 1;
        const y = up ? Dp * (0.62 * Math.pow(e, 0.6) + 0.38 * Math.pow(1 - Math.abs(u), 0.95)) * g : -Dp * round * Math.pow(e, 0.7), sag = -0.75 * (u * W) ** 2 / 0.56 * sstep(0.95, 0.4, v);
        V.push(add(add(P[i], S, u * W), Nn, y + sag)); out.uv.push(clamp(u * 0.5 + 0.5), v); out.tan.push(...T); out.rnd.push(tone ?? (count * 0.6180339) % 1); }
    }
    const at = (i, k) => V[clamp(i, 0, seg) * (K + 1) + ((k % K) + K) % K]; for (let i = 0; i <= seg; i++) for (let k = 0; k <= K; k++) { const n = N(X(add(at(i, k + 1), at(i, k - 1), -1), add(at(i + 1, k), at(i - 1, k), -1))); out.pos.push(...V[i * (K + 1) + k]); out.nor.push(...n); }
    for (let i = 0; i < seg; i++) for (let k = 0; k < K; k++) { const q = base + i * (K + 1) + k, r = q + K + 1; out.idx.push(q, r, q + 1, r, r + 1, q + 1); }
  }
  /* ---------- 最底層：後頸與兩側，貼著頭往下收尖，把底下整個蓋住 ---------- */
  for (const s of [1, -1]) {
    lock({ a: [30, 168 * s], b: [123, 169 * s], w: 0.16, t: 0.062, h: [0.026, 0.05, 0.055], fat: 0.6 });
    lock({ a: [30, 148 * s], b: [121, 148 * s], w: 0.155, t: 0.062, h: [0.026, 0.052, 0.07], fat: 0.6 });
    lock({ a: [30, 128 * s], b: [117, 128 * s], w: 0.14, t: 0.06, h: [0.026, 0.05, 0.075], fat: 0.62 });
    lock({ a: [30, 111 * s], b: [105, 113 * s], w: 0.125, t: 0.058, h: [0.026, 0.05, 0.075], fat: 0.6 });
    lock({ a: [10, 92 * s], b: [80, 95 * s], w: 0.17, t: 0.066, h: [0.028, 0.058, 0.07], fat: 0.6 });
    lock({ a: [34, 82 * s], b: [106, 79 * s], w: 0.075, t: 0.05, h: [0.026, 0.044, 0.036], fat: 0.6 });
    lock({ a: [6, 77 * s], b: [90, 77 * s], w: 0.14, t: 0.064, h: [0.028, 0.058, 0.06], fat: 0.58 });
  }
  /* ---------- 後面與兩側的刺：位置照原版，根部貼著頭、尖端往外翹 ---------- */
  for (const s of [1, -1]) {
    lock({ a: [10, 104 * s], b: [82, 111 * s], w: 0.155, t: 0.1, h: [0.03, 0.095, 0.27], out: 1.75, round: 0.85, fat: 0.44, tip: [0.025 * s, 0.085, 0] });
    lock({ a: [10, 140 * s], b: [88, 150 * s], w: 0.17, t: 0.105, h: [0.03, 0.1, 0.26], out: 1.75, round: 0.85, fat: 0.44, tip: [0.01 * s, 0.08, -0.02] });
  }
  lock({ a: [8, 180], b: [98, 181], w: 0.18, t: 0.105, h: [0.03, 0.1, 0.27], out: 1.75, round: 0.85, fat: 0.44, tip: [0, 0.08, -0.03] });
  for (const s of [1, -1]) lock({ a: [6, 128 * s], b: [60, 135 * s], w: 0.155, t: 0.135, h: [0.035, 0.12, 0.3], out: 1.95, round: 0.95, fat: 0.4, tip: [0.015 * s, 0.035, -0.02] });
  lock({ a: [4, 180], b: [35, 180], w: 0.14, t: 0.14, h: [0.03, 0.12, 0.34], out: 1.95, round: 0.95, fat: 0.38, tip: [0, 0.05, -0.03] });
  /* ---------- 瀏海：五片鋸齒＋鬢角 ---------- */
  for (const s of [1, -1]) lock({ a: [6, 60 * s], b: [95, 58 * s], w: 0.135, t: 0.07, h: [0.03, 0.074, 0.068], fat: 0.58 });
  lock({ a: [6, -46], b: [89.5, -42], w: 0.145, t: 0.076, h: [0.035, 0.086, 0.085], bow: 0.012, fat: 0.62 }); lock({ a: [6, 43], b: [89, 41], w: 0.145, t: 0.076, h: [0.035, 0.086, 0.085], bow: -0.012, fat: 0.62 });
  lock({ a: [5, -28], b: [83.5, -21], w: 0.135, t: 0.078, h: [0.04, 0.094, 0.092], fat: 0.62 }); lock({ a: [5, 26], b: [82, 20], w: 0.135, t: 0.078, h: [0.04, 0.094, 0.092], fat: 0.62 });
  lock({ a: [4, 0], b: [86, -1.5], w: 0.145, t: 0.084, h: [0.045, 0.104, 0.1], fat: 0.62 });
  /* ---------- 頭頂三撮：原版最明顯的特徵 ---------- */
  for (const s of [1, -1]) lock({ a: [40, 142 * s], b: [35, 44 * s], w: 0.135, t: 0.15, h: [0.0, 0.1, 0.33], out: 2, round: 1, tip: [0.03 * s, 0.03, -0.02], fat: 0.36 });
  lock({ a: [20, 184], b: [13, 6], w: 0.155, t: 0.17, h: [0.03, 0.13, 0.36], out: 2, round: 1, tip: [0.02, 0.02, -0.02], fat: 0.38 });
  for (const k of ['pos', 'nor', 'uv', 'tan', 'rnd']) out[k] = new Float32Array(out[k]); out.idx = new Uint32Array(out.idx);
  /* 貼著頭皮的底層 */
  const line = curve([[0, 0.24], [0.8, 0.22], [1.0, 0.14], [1.14, 0.1], [1.27, 0.09], [1.38, 0.09], [1.6, 0.09], [1.76, 0.05], [1.92, -0.09], [2.2, -0.25], [2.65, -0.315], [3.15, -0.33]]), capF = (x, y, z) => smax(smax(ell(x, y, z, ...HR) - 0.034, (line(Math.abs(Math.atan2(x, z))) - y) * 0.85, 0.03), -(ear(x, y, z) - 0.012), 0.015);
  return { clumps: out, cap: meshify(capF, [-0.66, 0.66, -0.4, 0.62, -0.64, 0.62], 0.03) };
}
