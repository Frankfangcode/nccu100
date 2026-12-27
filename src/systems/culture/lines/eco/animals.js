/**
 * 指南山的三種動物：大赤鼯鼠、穿山甲、貓頭鷹（參考領角鴞）。Q 版、描邊，跟遊戲裡的小穿同一個調子，但是是另外的野生動物。
 *
 *   const act = troupe(k);  const o = owl(k, act, x, y, z, 轉, 大小);  … return act.done();
 * 會動的關節都交給 troupe（world/past/people.js），三隻一起也只畫兩三次。前面都是 +z。
 * 動作一律只用秒數算，任何一秒都畫得出來。
 */
import { piece } from '../../../../world/past/bits.js';

const EYE = '!#1b1420', SHINE = '!#ffffff';
const scaled = (g, s) => { g.scale.setScalar(s); return g; };

/* ---------- 貓頭鷹 ---------- */
const owlBody = h => {
  h.ball(0, 0.3, 0, [0.2, 0.28, 0.175], '#8a6848', 0.02, 10); h.ball(0, 0.27, 0.06, [0.145, 0.215, 0.14], '#cdb188', 0, 9);
  for (let i = 0; i < 6; i++) h.bud((i % 3 - 1) * 0.075, 0.2 + (i > 2 ? 0.12 : 0), 0.19 - Math.abs(i % 3 - 1) * 0.02, 0.018, '#7a5a3c');
  for (const s of [-1, 1]) { h.ball(s * 0.075, 0.025, 0.09, [0.05, 0.03, 0.07], '#d9a24a', 0.01, 6); }
  h.box(0, 0.08, -0.17, 0.17, 0.04, 0.2, '#6f5238', 0.014, 0, 0, -0.5);
};
const owlWing = s => h => h.ball(s * 0.03, -0.17, -0.01, [0.055, 0.225, 0.13], '#6f5238', 0.016, 8, 0, s * 0.08);
const owlHead = h => {
  h.ball(0, 0.03, 0, [0.215, 0.18, 0.185], '#8a6848', 0.02, 10);
  for (const s of [-1, 1]) {
    h.ball(s * 0.085, 0.03, 0.085, [0.108, 0.112, 0.1], '#e0caa2', 0, 9); h.ball(s * 0.085, 0.035, 0.155, 0.06, '!#e08a3a', 0.008, 8); h.ball(s * 0.085, 0.035, 0.196, [0.036, 0.04, 0.022], EYE, 0, 7); h.ball(s * 0.085 + 0.014, 0.052, 0.215, 0.011, SHINE, 0, 5);
    h.cyl(s * 0.135, 0.2, 0, 0.055, 0.004, 0.14, '#6f5238', 0.014, 6, 0, -s * 0.35);
  }
  h.cyl(0, -0.02, 0.205, 0.028, 0.004, 0.075, '#d9a24a', 0.008, 6, 0, 0, 2.5);
};
/** 站著的貓頭鷹：頭慢慢轉，偶爾眨眼似地縮一下 */
export function owl(k, act, x, y, z, turn = 0, s = 1) {
  let head; const g = scaled(act.joint(x, y, z, turn, () => { piece(k, 0, 0, 0, 0, owlBody); for (const q of [-1, 1]) piece(k, q * 0.17, 0.46, 0, 0, owlWing(q)); head = act.joint(0, 0.6, 0, 0, () => piece(k, 0, 0, 0, 0, owlHead)); }), s);
  act.tick(t => { const u = (t % 9) / 9; head.rotation.y = u < 0.35 ? 0 : u < 0.45 ? (u - 0.35) * 13 : u < 0.62 ? 1.3 : u < 0.78 ? 1.3 - (u - 0.62) * 16 : u < 0.9 ? -1.26 : -1.26 + (u - 0.9) * 12.6; head.rotation.z = Math.sin(t * 0.9) * 0.05; });
  return { g, head };
}
/** 飛行中的貓頭鷹：翅膀攤開。回傳 { g, flap(角度) } */
export function owlFlying(k, act, x, y, z, turn = 0, s = 1) {
  const wings = []; const g = scaled(act.joint(x, y, z, turn, () => {
    piece(k, 0, -0.32, 0, 0, h => { owlBody(h); }); act.joint(0, 0.26, 0.05, 0, () => piece(k, 0, 0, 0, 0, owlHead));
    for (const q of [-1, 1]) wings.push(act.joint(q * 0.14, 0.02, 0, 0, () => piece(k, 0, 0, 0, 0, h => { h.box(q * 0.3, 0, -0.02, 0.56, 0.035, 0.3, '#7b5b3e', 0.016, 0, 0); h.box(q * 0.62, 0, -0.06, 0.22, 0.03, 0.22, '#6f5238', 0.016); for (let i = 0; i < 4; i++) h.box(q * (0.16 + i * 0.15), -0.004, -0.2, 0.1, 0.022, 0.12, i % 2 ? '#cdb188' : '#6f5238', 0.01); })));
  }), s);
  return { g, flap(a) { wings[0].rotation.z = -a; wings[1].rotation.z = a; } };
}

/* ---------- 大赤鼯鼠：張開皮膜，方方的像風箏 ---------- */
const gliderBody = h => {
  h.box(0, 0, -0.02, 0.84, 0.03, 0.56, '#9a5434', 0.02); h.box(0, -0.022, -0.02, 0.76, 0.02, 0.5, '#e0b088', 0);
  h.ball(0, 0.035, 0.02, [0.135, 0.095, 0.36], '#7d4029', 0.02, 10);
  for (const s of [-1, 1]) for (const [v, w] of [[0.27, 0.3], [-0.3, -0.36]]) { h.limb([s * 0.1, 0.02, v * 0.8], [s * 0.47, 0.005, w], 0.045, 0.035, '#5e3222', 0.014, 7); h.ball(s * 0.5, 0.005, w + 0.02 * Math.sign(v), [0.05, 0.03, 0.055], '#3f2a24', 0.01, 6); }
};
const gliderHead = h => {
  h.ball(0, 0, 0, [0.125, 0.115, 0.13], '#7d4029', 0.018, 10); h.ball(0, -0.035, 0.09, [0.07, 0.055, 0.06], '#e0b088', 0.01, 8); h.ball(0, -0.012, 0.15, 0.02, EYE, 0, 6);
  for (const s of [-1, 1]) { h.ball(s * 0.075, 0.035, 0.088, [0.036, 0.042, 0.03], EYE, 0, 7); h.ball(s * 0.075 + 0.012, 0.052, 0.112, 0.01, SHINE, 0, 5); h.ball(s * 0.085, 0.115, -0.01, [0.04, 0.05, 0.022], '#5e3222', 0.012, 7); }
};
const gliderTail = h => { h.limb([0, 0, 0], [0, 0, -0.34], 0.055, 0.085, '#6a3725', 0.018, 8); h.limb([0, 0, -0.34], [0, 0.01, -0.66], 0.085, 0.06, '#4f2b20', 0.018, 8); };
export function glider(k, act, x, y, z, turn = 0, s = 1) {
  let tail, head; const g = scaled(act.joint(x, y, z, turn, () => { piece(k, 0, 0, 0, 0, gliderBody); head = act.joint(0, 0.07, 0.4, 0, () => piece(k, 0, 0, 0, 0, gliderHead)); tail = act.joint(0, 0.03, -0.34, 0, () => piece(k, 0, 0, 0, 0, gliderTail)); }), s);
  act.tick(t => { tail.rotation.x = Math.sin(t * 2.4) * 0.12; tail.rotation.y = Math.sin(t * 1.7) * 0.16; });
  return { g, head, tail };
}
/** 滑翔的路：u 0～1，從 a 到 b，先沉一點，快到的時候往上收 */
export function glide(a, b, u) { const e = u * u * (3 - 2 * u); return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - Math.sin(u * Math.PI) * 0.7, a[2] + (b[2] - a[2]) * e]; }

/* ---------- 穿山甲 ---------- */
const A = '#9e7a52', B = '#7c5a38';
const pangBody = h => {
  h.ball(0, 0, 0, [0.2, 0.175, 0.37], '#c9a47c', 0.02, 11);
  for (let r = 0; r < 7; r++) { const t = -0.82 + r * 0.27, w = Math.sqrt(1 - t * t); for (let i = -2; i <= 2; i++) { const f = (i + (r % 2 ? 0.25 : -0.25)) * 0.52; h.ball(Math.sin(f) * 0.2 * w, Math.cos(f) * 0.175 * w, 0.37 * t, [0.085 * (0.55 + 0.45 * w), 0.03, 0.105], (r + i) % 2 ? A : B, 0.007, 6, 0, -f, -0.32 - t * 0.3); } }
};
const pangHead = h => { h.ball(0, 0, 0.03, [0.105, 0.095, 0.13], '#d2ad86', 0.016, 9); h.limb([0, -0.02, 0.1], [0, -0.055, 0.27], 0.062, 0.03, '#d2ad86', 0.014, 8); h.ball(0, -0.055, 0.3, 0.02, '!#3a2a22', 0, 6); for (let i = 0; i < 3; i++) h.ball(0, 0.085 - i * 0.012, 0.09 - i * 0.075, [0.07, 0.024, 0.06], i % 2 ? A : B, 0.006, 6, 0, 0, 0.35 - i * 0.3); for (const s of [-1, 1]) { h.ball(s * 0.066, 0.02, 0.115, [0.02, 0.024, 0.02], EYE, 0, 6); h.ball(s * 0.068, 0.03, 0.13, 0.007, SHINE, 0, 4); h.ball(s * 0.098, 0.015, 0.02, [0.018, 0.03, 0.028], '#c08f6a', 0.008, 6); } };
const pangLeg = front => h => { h.limb([0, 0, 0], [0, -0.13, 0.02], 0.052, 0.05, '#5e4632', 0.014, 7); for (const i of [-1, 0, 1]) h.cyl(i * 0.028, -0.155, 0.065, 0.014, 0.003, front ? 0.075 : 0.05, '#e8dccb', 0.005, 5, 0, 0, 1.75); };
const pangTail = h => { h.limb([0, 0, 0.04], [0, -0.05, -0.3], 0.125, 0.08, B, 0.018, 8); h.limb([0, -0.05, -0.3], [0, -0.075, -0.58], 0.078, 0.03, A, 0.016, 7); for (let i = 0; i < 4; i++) h.ball(0, 0.085 - i * 0.035, -0.06 - i * 0.12, [0.085 - i * 0.014, 0.025, 0.09], i % 2 ? A : B, 0.006, 6, 0, 0, 0.12); };
export function pangolin(k, act, x, y, z, turn = 0, s = 1) {
  const legs = []; let head, tail, body; const g = scaled(act.joint(x, y, z, turn, () => {
    body = act.joint(0, 0.27, 0, 0, () => { piece(k, 0, 0, 0, 0, pangBody); head = act.joint(0, -0.01, 0.35, 0, () => piece(k, 0, 0, 0, 0, pangHead)); tail = act.joint(0, 0, -0.33, 0, () => piece(k, 0, 0, 0, 0, pangTail)); });
    for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) legs.push(act.joint(a * 0.125, 0.18, b * 0.2, 0, () => piece(k, 0, 0, 0, 0, pangLeg(b > 0))));
  }), s);
  /** 走路的樣子：p 是走了幾公尺，on 是有沒有在走 */
  const step = (p, on = 1) => { legs.forEach((l, i) => { l.rotation.x = Math.sin(p * 9 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.5 * on; }); body.position.y = 0.27 + Math.abs(Math.sin(p * 9)) * 0.012 * on; body.rotation.z = Math.sin(p * 9) * 0.035 * on; tail.rotation.y = Math.sin(p * 4.5) * 0.2 * on; head.rotation.x = Math.sin(p * 4.5) * 0.09 * on; };
  return { g, head, tail, body, step };
}
/** 沿著折線走來走去。回傳 at(公尺) → { x, z, turn }，頭尾會慢慢轉身 */
export function route(pts) {
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = S.at(-1);
  return { length: L, at(d) { const v = Math.max(0, Math.min(L, d)); let i = 1; while (i < S.length - 1 && S[i] < v) i++; const u = (v - S[i - 1]) / (S[i] - S[i - 1] || 1), a = pts[i - 1], b = pts[i]; return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, turn: Math.atan2(b[0] - a[0], b[1] - a[1]) }; } };
}
