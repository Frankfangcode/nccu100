/**
 * 遊戲裡的雄鷹：公仔風的大鷹，圓肚子、大眼睛、會眨眼、會拍翅膀。自己設計的角色，不是校隊真正的吉祥物，也不是主角變身的那一隻。
 *
 *   const e = eagle(k, act, x, y, z, 轉, 大小)
 *     k、act 是 past/kit.js 的工具和 people.js 的 troupe(k)，整隻合成一個網格，只畫兩次
 *   e.pose('stand' | 'wave' | 'cheer' | 'fly' | 'run' | 'flop' | 'swim' | 'sad')   擺一個姿勢（靜止也好看，減少動態時就停在這裡）
 *   e.live(t, '姿勢')                                                              照秒數動：呼吸、眨眼、拍翅膀
 *   e.wear(OK 繃幾個, 泳鏡, 卡片)                                                  身上的東西，隨時可以換
 *   e.wings(角度)                                                                  0 垂下，1.57 水平，2.6 舉高
 *   standing(姿勢, [OK 繃, 泳鏡, 卡片])                                                            放在校園裡的一整隻（道具用），userData.e 是上面那個 e
 */
import * as THREE from 'three';
import { makeKit } from '../../../../world/past/kit.js';
import { piece } from '../../../../world/past/bits.js';
import { troupe } from '../../../../world/past/people.js';

export const FEATHER = '#f0b83c';
const BROWN = '#8d5a35', DARK = '#6a4026', CREAM = '#e6ddc9', NAVY = '#33409a', FOOT = '#e5923a', INK = '#2a1f2b', BLUSH = '#e8957e';

const body = h => {
  h.lathe(0, 0, 0, [[0, 0.2], [0.25, 0.2], [0.45, 0.36], [0.55, 0.62], [0.535, 0.88], [0.44, 1.1], [0.3, 1.24], [0, 1.27]], BROWN, 0.02, 16, true, 0, 0, 0, 1, 1, 0.92);
  h.lathe(0, 0, 0, [[0.462, 0.355], [0.572, 0.62], [0.558, 0.88], [0.462, 1.1], [0.4, 1.17]], NAVY, 0.02, 16, true, 0, 0, 0, 1, 1, 0.92);   // 背心
  h.lathe(0, 0, 0, [[0.458, 0.33], [0.478, 0.35], [0.505, 0.41], [0.49, 0.43]], FEATHER, 0, 16, true, 0, 0, 0, 1, 1, 0.92);
  // 背號 100，跟著肚子的弧度貼
  const dot = (x, y, w, t) => { const z = 0.525 * Math.sqrt(Math.max(0, 1 - (x / 0.575) ** 2)); h.box(x, y, z, w, t, 0.05, '#efe6d0', 0, Math.asin(Math.min(0.95, x / 0.575)) * 0.9); };
  dot(-0.235, 0.76, 0.06, 0.26); dot(-0.265, 0.86, 0.05, 0.05); for (const x of [-0.045, 0.185]) { dot(x - 0.065, 0.76, 0.048, 0.26); dot(x + 0.065, 0.76, 0.048, 0.26); dot(x, 0.867, 0.13, 0.05); dot(x, 0.653, 0.13, 0.05); }
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; h.rod([Math.sin(a) * 0.32, 1.2, Math.cos(a) * 0.29], [Math.sin(a) * 0.55, 1.0 - (i % 2) * 0.05, Math.cos(a) * 0.505], 0.115, CREAM, 0.012, 5, 0.02); }   // 一圈蓬蓬的毛
  for (const i of [-1, 0, 1]) { h.box(i * 0.13, 0.42, -0.62, 0.15, 0.06, 0.46, DARK, 0.014, i * -0.22, 0, 0.42); h.box(i * 0.19, 0.29, -0.86, 0.14, 0.062, 0.14, FEATHER, 0.012, i * -0.22, 0, 0.42); }
};
const foot = d => h => { h.cyl(0, 0.12, 0, 0.06, 0.07, 0.24, FOOT, 0.012, 8); for (const i of [-1, 0, 1]) h.ball(i * 0.085, -0.015, 0.1 - Math.abs(i) * 0.035, [0.058, 0.05, 0.15], FOOT, 0.012, 8, i * 0.42); h.ball(0, -0.01, -0.08, [0.05, 0.045, 0.08], FOOT, 0.012, 6); };
const head = h => {
  h.ball(0, 0.26, 0, [0.47, 0.41, 0.43], CREAM, 0.018, 16); h.lathe(0, 0, 0, [[0.3, -0.06], [0.4, 0.02], [0.44, 0.16]], CREAM, 0, 14, true);
  for (const [x, y, z, r, l] of [[0, 0.72, -0.02, 0, 0.2], [-0.1, 0.68, -0.06, 0.45, 0.165], [0.1, 0.68, -0.06, -0.45, 0.165], [0, 0.64, -0.2, 0, 0.16]]) h.ball(x, y, z, [0.065, l, 0.075], FEATHER, 0.014, 9, 0, r, -0.35);   // 頭上的金毛
  h.ball(0, 0.17, 0.43, [0.165, 0.115, 0.2], FEATHER, 0.015, 12); h.ball(0, 0.075, 0.585, [0.075, 0.11, 0.065], FEATHER, 0.013, 9); h.ball(0, 0.06, 0.42, [0.11, 0.05, 0.13], '#d98a2c', 0.012, 9);   // 嘴
  for (const s of [-1, 1]) {
    h.ball(s * 0.185, 0.32, 0.335, [0.125, 0.15, 0.085], '#f3efe4', 0.012, 12, s * 0.35); h.ball(s * 0.172, 0.315, 0.4, [0.078, 0.105, 0.05], INK, 0, 12, s * 0.3); h.ball(s * 0.172 - 0.028, 0.36, 0.44, [0.026, 0.032, 0.02], '#ffffff', 0, 7); h.ball(s * 0.172 + 0.026, 0.275, 0.442, [0.013, 0.016, 0.012], '#ffffff', 0, 5);
    h.box(s * 0.205, 0.515, 0.335, 0.23, 0.058, 0.09, DARK, 0.012, s * 0.42, s * 0.13); h.ball(s * 0.32, 0.17, 0.29, [0.07, 0.042, 0.035], BLUSH, 0, 8, s * 0.8);
  }
};
const wing = d => h => {
  h.ball(d * 0.02, -0.3, 0, [0.105, 0.37, 0.27], BROWN, 0.016, 11); h.ball(d * 0.055, -0.2, 0.03, [0.09, 0.24, 0.2], '#a06a40', 0, 10);
  for (let j = 0; j < 4; j++) { const f = j - 1.5, y = -0.66 + Math.abs(f) * 0.05; h.ball(d * 0.015, y, f * 0.13, [0.06, 0.2, 0.08], DARK, 0.013, 7, 0, 0, f * -0.16); h.ball(d * 0.02, y - 0.15, f * 0.15, [0.05, 0.085, 0.062], FEATHER, 0.011, 7, 0, 0, f * -0.16); }
};
/** OK 繃：[掛在誰身上, x, y, z, 轉, 歪, 仰] */
const PATCH = [['head', -0.2, 0.6, 0.28, -0.5, -0.6, -0.5], ['body', -0.36, 0.5, 0.4, -0.75, 0.5, 0], ['wingR', 0.135, -0.3, 0.06, 1.45, 0.6, 0]];
const patch = h => { h.box(0, 0, 0, 0.21, 0.08, 0.05, '#e8b98c', 0.01); h.box(0, 0, 0.012, 0.075, 0.064, 0.05, '#f4e3cc', 0); };
/** 泳鏡，戴在嘴巴上 */
const goggles = h => { for (const s of [-1, 1]) { h.lathe(s * 0.11, 0.115, 0.6, [[0.062, -0.03], [0.1, -0.03], [0.1, 0.03], [0.062, 0.03]], '#d9483b', 0.01, 12, false, s * 0.22, 0, Math.PI / 2); h.ball(s * 0.11, 0.115, 0.6, [0.07, 0.07, 0.02], '#8cc7dd', 0, 8, s * 0.22); h.rod([s * 0.2, 0.12, 0.58], [s * 0.4, 0.16, 0.12], 0.018, '#d9483b', 0.006, 4); } };
/** 小朋友的卡片：夾在翅膀尖端，翅膀往前伸的時候卡片面對前方 */
const cardOn = h => h.at(0, -0.8, 0.02, 0, () => { h.m = h.mat(0, 0, 0, 0, 0, 0.95); h.box(0, 0.1, 0.05, 0.4, 0.3, 0.02, '#f4efe2', 0.012); h.box(0, 0.17, 0.064, 0.28, 0.035, 0.01, '#d9483b', 0); h.box(-0.03, 0.1, 0.064, 0.22, 0.035, 0.01, '#3f7fb5', 0); h.ball(0.1, 0.035, 0.064, [0.045, 0.045, 0.01], '#f0b83c', 0, 8); });

export function eagle(k, act, x, y, z, turn = 0, size = 1.08) {
  const e = { eyes: [], patch: [] }, on = fn => () => piece(k, 0, 0, 0, 0, fn);
  const stick = who => PATCH.forEach(([w, px, py, pz, ry, rz, rx], i) => { if (w === who) e.patch[i] = act.joint(px, py, pz, ry, on(h => h.at(0, 0, 0, 0, () => { h.m = h.mat(0, 0, 0, 0, rz, rx); patch(h); }))); });
  e.g = act.joint(x, y, z, turn, () => {
    e.sway = act.joint(0, 0, 0, 0, () => {
      e.legL = act.joint(-0.2, 0.06, 0.04, -0.12, on(foot(-1))); e.legR = act.joint(0.2, 0.06, 0.04, 0.12, on(foot(1)));
      e.body = act.joint(0, 0, 0, 0, () => {
        on(body)(); stick('body');
        e.head = act.joint(0, 1.18, 0, 0, () => { on(head)(); e.goggles = act.joint(0, 0, 0, 0, on(goggles)); stick('head'); for (const s of [-1, 1]) e.eyes.push(act.joint(s * 0.187, 0.325, 0.342, s * 0.35, on(h => { h.ball(-0.004, 0, 0.012, [0.134, 0.158, 0.132], CREAM, 0.012, 12); for (const i of [-1, 0, 1]) h.box(i * 0.052, -0.02 - (i ? 0 : 0.012), 0.142 - Math.abs(i) * 0.016, 0.06, 0.02, 0.02, INK, 0, i * 0.45, i * 0.22); }))); });
        e.wingL = act.joint(-0.47, 1.0, 0, 0, on(wing(-1))); e.wingR = act.joint(0.47, 1.0, 0, 0, () => { on(wing(1))(); e.card = act.joint(0, 0, 0, 0, on(cardOn)); stick('wingR'); });
      });
    });
    act.shadow(0.62);
  });
  e.g.scale.setScalar(size); e.y = y;
  e.wear = (n = 0, swim = false, letter = false) => { e.patch.forEach((q, i) => q.scale.setScalar(i < n ? 1 : 0.001)); e.goggles.scale.setScalar(swim ? 1 : 0.001); e.card.scale.setScalar(letter ? 1 : 0.001); return e; };
  e.blink = shut => e.eyes.forEach(v => v.scale.setScalar(shut ? 1 : 0.001));
  e.wings = (a, b = a, fore = 0) => { e.wingL.rotation.set(-fore, 0, -a); e.wingR.rotation.set(-fore, 0, b); };
  e.reset = () => { e.sway.position.set(0, 0, 0); e.sway.rotation.set(0, 0, 0); e.body.rotation.set(0, 0, 0); e.body.scale.set(1, 1, 1); e.head.rotation.set(0, 0, 0); e.legL.rotation.set(0, -0.12, 0); e.legR.rotation.set(0, 0.12, 0); e.blink(false); };
  const POSE = {
    stand() { e.wings(0.16); }, wave() { e.wings(2.5, 2.2); e.head.rotation.set(0.12, 0, 0.1); }, cheer() { e.wings(2.45); e.head.rotation.x = -0.12; },
    fly() { e.wings(1.75); e.sway.rotation.x = 0.35; e.legL.rotation.x = e.legR.rotation.x = 0.9; e.head.rotation.x = -0.3; },
    run() { e.wings(1.3, 1.5); e.sway.rotation.x = 0.28; e.legL.rotation.x = -0.9; e.legR.rotation.x = 0.9; e.head.rotation.x = -0.2; },
    flop() { e.wings(1.62); e.sway.rotation.x = 1.42; e.sway.position.set(0, 0.42, -0.75); e.head.rotation.x = -0.95; e.legL.rotation.x = 0.5; e.legR.rotation.x = 0.7; },
    swim() { e.wings(1.9, 1.9, 0.2); e.sway.rotation.x = 0.85; e.head.rotation.x = -0.75; }, sad() { e.wings(0.14); e.wingR.rotation.set(-1.05, 0, -0.3); e.head.rotation.set(0.3, 0.12, 0.1); },
  };
  e.pose = name => { e.reset(); (POSE[name] || POSE.stand)(); return e; };
  e.live = (t, name = 'stand') => {
    e.pose(name); const s = Math.sin(t * 2.1); e.body.scale.set(1 - s * 0.012, 1 + s * 0.016, 1 - s * 0.012); e.blink((t % 3.3) < 0.13 || (t % 7.9) < 0.12);
    if (name === 'wave') { const w = Math.sin(t * 7.5); e.wings(2.35 + w * 0.4, 2.35 - w * 0.4); e.sway.position.y = Math.max(0, Math.sin(t * 3.75)) * 0.1; e.head.rotation.z = Math.sin(t * 1.4) * 0.12; }
    else if (name === 'cheer') { const j = Math.abs(Math.sin(t * 4.2)); e.sway.position.y = j * 0.16; e.wings(2.05 + j * 0.55); }
    else if (name === 'stand') { e.head.rotation.set(0, Math.sin(t * 0.7) * 0.28, Math.sin(t * 1.1) * 0.05); e.wings(0.16 + Math.max(0, Math.sin(t * 0.9) - 0.8) * 1.6); }
    else if (name === 'sad') e.head.rotation.x += Math.sin(t * 1.2) * 0.04;
    else if (name === 'fly') e.wings(1.75 + Math.sin(t * 9) * 0.55);
  };
  return e.wear().pose('stand');
}

/** 放在校園裡的一整隻。tick 時叫 node.userData.e.live(t, 姿勢)；玩法要自己控制時把 userData.held 設成 true */
export function standing(name = 'stand', wear = [3], size) {
  const root = new THREE.Group(), k = makeKit(root), act = troupe(k), e = eagle(k, act, 0, 0, 0, 0, size); act.done(); e.wear(...wear).pose(name);
  root.traverse(o => { if (o.isSkinnedMesh && o.name === '會動的人物') o.castShadow = true; }); root.userData = { e, name }; return root;
}
/** 一根金色的羽毛，躺著放 */
export const feather = (h, x, y, z, s = 1, turn = 0) => h.at(x, y, z, turn, () => { h.ball(0, 0.03 * s, 0, [0.075 * s, 0.022 * s, 0.26 * s], FEATHER, 0.01, 8, 0, 0.15); h.rod([0, 0.045 * s, -0.4 * s], [0, 0.05 * s, 0.22 * s], 0.012 * s, '#fbeab4', 0.005, 4); });
/** 鷹的正面輪廓（翅膀張開），高約 1.7、寬約 2.4，中心在肚子。破洞、草地上的印子共用 */
export function outlineShape(s = 1) {
  const R = [[0, 0.98], [0.07, 1.12], [0.12, 0.94], [0.3, 0.84], [0.37, 0.62], [0.33, 0.42], [0.5, 0.4], [0.82, 0.62], [1.12, 0.74], [1.24, 0.62], [1.12, 0.52], [1.2, 0.38], [1.02, 0.34], [1.05, 0.18], [0.86, 0.16], [0.84, 0], [0.58, 0], [0.55, -0.3], [0.42, -0.52], [0.46, -0.66], [0.3, -0.62], [0.2, -0.7], [0.12, -0.6]];
  return [...R, ...R.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x * s, y * s));
}
