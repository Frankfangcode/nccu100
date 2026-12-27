/** 髮束工具：一片片從髮旋長出來、尖端收尖的厚髮束。座標是頭座標，方向用 [t, p]（度）：
 *  t 是離頭頂的角度，p 是繞一圈的角度（0 = 臉、90 = 他的左邊、180 = 後腦） */
import { clamp, curve, mix, sstep } from './kit.js';
const N = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); }, X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], D = Math.PI / 180;
export const dirOf = ([t, p]) => [Math.sin(t * D) * Math.sin(p * D), Math.cos(t * D), Math.sin(t * D) * Math.cos(p * D)];
const slerp = (a, b, v) => { const w = Math.acos(clamp(dot(a, b), -1, 1)); if (w < 1e-4) return a; const s = Math.sin(w), k = Math.sin((1 - v) * w) / s, q = Math.sin(v * w) / s; return a.map((c, i) => c * k + b[i] * q); };
export function hairKit(HR) {
  const out = { pos: [], nor: [], idx: [], tone: [], sway: [] }; let count = 0;
  const surf = (n, h) => { const r = 1 / Math.hypot(n[0] / HR[0], n[1] / HR[1], n[2] / HR[2]); return n.map(c => c * (r + h)); };
  /** 沿著一串點長出一片髮束；n0 是起點朝外的方向 */
  function strand(P, n0, { w, t, fat = 0.42, round = 0.42, sway = 0, blunt = 0, groove = 1 }) {
    const seg = P.length - 1, TT = P.map((_, i) => N(add(P[Math.min(i + 1, seg)], P[Math.max(i - 1, 0)], -1))); let Nn = N(n0); count++;
    const e0 = mix(0.012, 0.55, blunt), e1 = mix(0.34, 0.86, blunt), e2 = mix(0.76, 0.97, blunt);
    const wid = curve([[0, 0.06], [fat * 0.3, 0.55], [fat * 0.7, 0.94], [fat, 1], [mix(fat, 1, 0.42), e2], [mix(fat, 1, 0.76), e1], [1, e0]]), thk = curve([[0, 0.05], [0.14, 0.6], [0.35, 1], [0.7, mix(0.74, 0.95, blunt)], [0.9, mix(0.34, 0.8, blunt)], [1, mix(0.02, 0.3, blunt)]]), K = 17, top = 12, base = out.pos.length / 3, V = [], tn = (count * 0.6180339) % 1;
    for (let i = 0; i <= seg; i++) {
      const T = TT[i]; Nn = N(add(Nn, T, -dot(Nn, T))); const S = X(T, Nn), v = i / seg, W = w * wid(v), Dp = t * thk(v);
      for (let k = 0; k <= K; k++) { const up = k <= top, u = up ? -Math.cos(k / top * Math.PI) : Math.cos((k - top) / (K - top) * Math.PI), e = Math.max(0, 1 - u * u), g = up ? 1 - 0.05 * groove * Math.exp(-(((u - 0.38 * Math.sin(count * 7.3)) / 0.16) ** 2)) * sstep(0.1, 0.35, v) * sstep(0.95, 0.7, v) : 1;
        const y = up ? Dp * (0.62 * Math.pow(e, 0.6) + 0.38 * Math.pow(1 - Math.abs(u), 0.95)) * g : -Dp * round * Math.pow(e, 0.7), sag = -0.75 * (u * W) ** 2 / 0.56 * sstep(0.95, 0.4, v);
        V.push(add(add(P[i], S, u * W), Nn, y + sag)); out.tone.push(0.93 + 0.14 * tn + 0.05 * sstep(0.45, 1, v)); out.sway.push(sway * v * v); }
    }
    const at = (i, k) => V[clamp(i, 0, seg) * (K + 1) + ((k % K) + K) % K]; for (let i = 0; i <= seg; i++) for (let k = 0; k <= K; k++) { const n = N(X(add(at(i, k + 1), at(i, k - 1), -1), add(at(i + 1, k), at(i - 1, k), -1))); out.pos.push(...V[i * (K + 1) + k]); out.nor.push(...n); }
    for (let i = 0; i < seg; i++) for (let k = 0; k < K; k++) { const q = base + i * (K + 1) + k, r = q + K + 1; out.idx.push(q, q + 1, r, r, q + 1, r + 1); }
  }
  /** 貼著頭的髮束。a、b 起點與終點方向；h 離頭皮高度 [起, 中, 尾]；out 越大尖端越往外翹；bow 中段往側邊彎；tip 尖端位移 */
  function lock({ a, b, w, t = 0.085, h = [0.03, 0.09, 0.2], bow = 0, tip = [0, 0, 0], seg = 20, out: E = 1, ...o }) {
    const A = dirOf(a), B = dirOf(b), Hc = curve([[0, h[0]], [0.45, h[1]], [1, h[2]]]), side0 = N(X(A, B)), P = [];
    for (let i = 0; i <= seg; i++) { const v = i / seg, n = slerp(A, B, 1 - Math.pow(1 - v, E)), p = surf(n, E > 1 ? mix(Hc(v), h[1] + (h[2] - h[1]) * Math.pow(clamp((v - 0.4) / 0.6), 1.35), sstep(0.4, 0.6, v)) : Hc(v)); P.push(add(add(p, side0, bow * Math.sin(v * Math.PI)), tip, v * v * v)); }
    strand(P, A.map((c, i) => c / HR[i]), { w, t, ...o });
  }
  return { lock, strand, surf, mesh() { const r = {}; for (const k of ['pos', 'nor', 'tone', 'sway']) r[k] = new Float32Array(out[k]); r.idx = new Uint32Array(out.idx); return r; } };
}
