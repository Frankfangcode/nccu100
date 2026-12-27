/**
 * 雄鷹傳說的 3D 場景（格式看 src/world/past/index.js 開頭）。都是照故事想像的，不是真的照片。
 *   flag   攤在草地上的隊旗，背面是蠟筆畫的飛行計畫（拼圖用）
 *   diary  練習日記的四張：run 助跑、flop 肚子著地、swim 學蝶式、fly 飛離屋頂
 *   team   球場上的合照：court 練球、fly 飛進場、lift 抬進場、run 跑進場
 *   gym    蓋到一半的體育館：build
 * 同一個場景用 look(取景名) 換樣子，雄鷹只蓋一隻。
 */
import { C, backdrop, dice, piece, rock, shrub, tufts } from '../../../../world/past/bits.js';
import { person, troupe } from '../../../../world/past/people.js';
import { eagle, feather, outlineShape } from './eagle.js';
import { PLAN, paintPlan } from './flag-art.js';

const INK = '#2a1f2b';
/** 只留一組布景 */
const stageSet = groups => name => { for (const [k, g] of Object.entries(groups)) g.visible = k.split(' ').includes(name); };
const named = (k, name, fn, y = 0) => { const g = k.group(0, y, 0, 0, fn); g.name = name; return g; };
/** 平躺的鷹形，y 是高度 */
function mark(k, h, x, y, z, turn, s, col) { const pts = outlineShape(s), tris = k.THREE.ShapeUtils.triangulateShape(pts, []); h.at(x, y, z, turn, () => h.ground(() => { for (const [a, b, c] of tris) h.tri([pts[a].x, 0, -pts[a].y], [pts[b].x, 0, -pts[b].y], [pts[c].x, 0, -pts[c].y], col); })); }

/* ---------- 隊旗的背面 ---------- */
export const flag = {
  title: '隊旗背面的飛行計畫', bounds: 8, views: { back: [0, 5.05, 0.9, 0, 0, 0.02, 40] },
  build(k) {
    k.ground(40, 40, '#86c35a'); tufts(k, 260, R => { const x = (R() - 0.5) * 9, z = (R() - 0.5) * 7; return Math.abs(x) < 2.35 && Math.abs(z) < 1.8 ? null : [x, z]; }, { h: 0.2 });
    const t = k.canvasTex(...PLAN, paintPlan), g = new k.THREE.PlaneGeometry(4.1, 3.08, 24, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.11 + Math.sin(p.getX(i) * 2.3 + 1) * 0.025 + Math.sin(p.getY(i) * 3.1) * 0.02); g.computeVertexNormals(); g.userData.own = true;
    const m = new k.THREE.Mesh(g, k.basic({ map: t, color: '#f1ede4' })); m.rotation.x = -Math.PI / 2; m.name = '隊旗'; k.root.add(m);
    piece(k, 0, 0, 0, 0, h => { h.box(0, 0.02, 0, 4.16, 0.05, 3.14, '#4f419c', 0.03); feather(h, 1.98, 0.08, -1.5, 0.9, 0.7); feather(h, -2.05, 0.08, 1.42, 0.8, 2.4); });
  },
};

/* ---------- 練習日記 ---------- */
export const diary = {
  title: '雄鷹的練習日記', bounds: 16,
  views: { run: [3.6, 1.5, 4.6, -0.1, 1.02, 0, 38], flop: [2.7, 2.3, 4.5, -0.15, 0.45, -0.3, 38], swim: [2.5, 31.7, 4, -0.1, 30.55, 0, 38], fly: [2.4, 10.9, 6, 0, 10.15, 0, 42] },
  build(k) {
    backdrop(k); for (const [x, z, s] of [[-9, -12, 1.2], [-4, -16, 1.35], [3, -14, 1.1], [9, -17, 1.4], [14, -11, 1.2], [-15, -8, 1.3]]) k.tree(x, z, s);
    const run = named(k, '跑道', () => piece(k, 0, 0, 0, 0, h => {
      h.flat(0, 0.01, -0.4, 46, 5.4, '#3f79bd'); for (let i = 0; i < 6; i++) h.flat(0, 0.016, -3 + i * 1.05, 46, 0.07, '#e9e6dc');
      for (const [x, y, z, r] of [[-1.15, 0.16, 0.1, 0.24], [-1.6, 0.28, -0.15, 0.32], [-2.1, 0.2, 0.2, 0.2], [-1.45, 0.52, 0.1, 0.16]]) h.ball(x, y, z, [r, r * 0.86, r], '#e2d9c4', 0.014, 9);   // 揚起來的灰塵
      for (const [x, z] of [[-3.4, -4.6], [-1.2, -4.6], [1, -4.6], [3.2, -4.6]]) h.box(x + 1.1, 0.7, z, 2.3, 0.08, 0.08, '#e9e6dc', 0.013), h.box(x, 0.45, z, 0.09, 0.9, 0.09, '#e9e6dc', 0.013);
    }));
    const flop = named(k, '草地上', () => piece(k, 0, 0, 0, 0, h => {
      mark(k, h, -0.15, 0.02, 0.1, 0, 1.42, '#6f5a37'); mark(k, h, -3.2, 0.02, -2.1, 0.5, 1.2, '#5f7a3c'); feather(h, 1.5, 0.02, 0.9, 1, 0.5); feather(h, -1.75, 0.02, 1.1, 0.9, 2.2);
      for (const [x, y, z, r] of [[0.85, 1.75, -0.4, 0.6], [-0.9, 1.95, -0.2, -0.5], [0.1, 2.2, -0.6, 0.2]]) h.at(x, y, z, r, () => { h.m = h.mat(0, 0, 0, 0, r, 0.8); feather(h, 0, 0, 0, 0.85, 0); });
      const R = dice(4); for (let i = 0; i < 16; i++) { const a = i * 0.39, d = 1.35 + R() * 0.4; h.ball(Math.sin(a) * d * 1.15, 0.05, Math.cos(a) * d * 0.95, [0.07 + R() * 0.07, 0.06, 0.08], i % 3 ? '#7b5b43' : C.grass2, 0.008, 5); }
    }));
    const swim = named(k, '泳池', () => piece(k, 0, 0, 0, 0, h => {
      h.flat(0, 0.3, -1, 40, 16, '#49a9c9'); h.box(0, 0.35, -9.4, 40, 0.7, 1, '#d5cdbb', 0.03); h.box(0, 3, -13, 44, 6, 0.6, '#b9cdd3', 0.03); for (let i = -4; i <= 4; i++) h.box(i * 4.4, 3.4, -12.6, 3, 2.6, 0.1, '#86c0d8', 0.03);
      for (const z of [-5.4, -2.4, 1.6]) for (let i = 0; i < 40; i++) h.ball(-8 + i * 0.42, 0.33, z, [0.17, 0.11, 0.11], Math.floor(i / 4) % 2 ? '#eeece4' : '#d9483b', 0.01, 6);
      for (let i = 0; i < 12; i++) { const a = i * 0.5236; h.ball(Math.sin(a) * 1.05, 0.34, 0.15 + Math.cos(a) * 0.72, [0.2, 0.07, 0.16], '#dff1f4', 0.01, 7); }   // 水花
      for (const [x, y, z, r] of [[-1.35, 1.35, 0.2, 0.09], [-1.6, 1.0, 0.4, 0.07], [1.4, 1.4, 0, 0.1], [1.75, 1.05, 0.3, 0.07], [-1.05, 1.7, -0.1, 0.06], [1.1, 1.75, 0.2, 0.06]]) h.ball(x, y, z, [r, r * 1.35, r], '#dff1f4', 0.01, 7);
      for (const [x, z, a] of [[-2.6, -0.4, 0.2], [2.9, -0.8, -0.3], [-4.6, 0.6, 0], [5, 0.2, 0.1]]) h.flat(x, 0.312, z, 1.1, 0.06, '#c4e6ee', a);
    }), 30);
    const fly = named(k, '屋頂上', () => piece(k, 0, 0, 0, 0, h => {
      h.box(0, -0.35, -3.4, 26, 0.5, 6, '#c6bdac', 0.04); h.box(0, -0.3, -0.35, 26.2, 1.05, 0.3, '#2f4f9e', 0.04); h.box(0, -0.3, -0.18, 9, 0.52, 0.04, '#e9e6dc', 0); h.box(0, -0.3, -0.15, 8.6, 0.38, 0.04, '#d63a3e', 0);
      feather(h, -2.5, 1.1, -0.5, 0.8, 1); feather(h, 2.3, 0.6, 0.2, 0.7, 0.3);
    }), 9);
    const act = troupe(k), e = eagle(k, act, 0, 0, 0, 0.45), live = act.done(), set = stageSet({ run, flop, swim, fly });
    const AT = { run: [0, 0.16, 0, 0.75, 'run', 0], flop: [-0.15, 0.03, 0.1, 0, 'flop', 1], swim: [0, 29.88, 0, 0.3, 'swim', 2, true], fly: [0, 9.95, 0, 0.25, 'fly', 3] };
    return { ...live, look(name) { const v = AT[name] || AT.fly; set(name); e.wear(v[5], v[6]).pose(v[4]); e.g.position.set(v[0], v[1], v[2]); e.g.rotation.y = v[3]; if (name === 'swim') e.wings(2.05, 2.05, 0.35); if (name === 'flop') e.blink(true); k.root.updateMatrixWorld(true); } };
  },
};

/* ---------- 球場合照 ---------- */
const SEATS = ['#e0783a', '#e0783a', '#e59050', '#d9d2c2', '#d9d2c2', '#8d919b'];
export const team = {
  title: '球場上的合照', bounds: 14, sky: 'none',
  views: { court: [5.6, 2.5, 6.6, -1.6, 1.55, -2.4, 46], fly: [0.5, 1.8, 7.6, 0, 1.42, 0, 41], lift: [-0.7, 1.6, 7.6, 0, 1.6, 0, 41], run: [1.5, 1.7, 7.4, 0.1, 1.22, 0, 41] },
  build(k) {
    piece(k, 0, 0, 0, 0, h => {
      h.flat(0, 0, 0, 44, 30, '#c98f4c'); const R = dice(3); for (let i = 0; i < 70; i++) h.flat(-14 + R() * 28, 0.004, -7 + R() * 15, 1.6 + R(), 0.16, R() > 0.5 ? '#d39c58' : '#bf8543');
      h.flat(0, 0.008, -8.6, 44, 3.4, '#2b3478'); for (const [x, z, w, d] of [[0, -6.9, 28, 0.08], [0, 0, 0.08, 14], [-14, 0, 0.08, 14]]) h.flat(x, 0.01, z, w, d, '#eeece4'); h.flat(-11.2, 0.009, 0, 5.8, 4.9, '#4a5296');
      for (let i = 0; i < 28; i++) { const a = i / 28 * 6.2832; h.flat(Math.sin(a) * 1.8, 0.011, Math.cos(a) * 1.8, 0.42, 0.08, '#eeece4', a); }
      h.box(0, 0.68, -10.4, 44, 1.36, 0.3, '#2f3a86', 0.03); for (let r = 0; r < 5; r++) { h.box(0, 1 + r * 0.42, -11.1 - r * 0.85, 44, 2 + r * 0.84, 0.86, r % 2 ? '#a9a59d' : '#b9b5ad', 0); for (let i = 0; i < 46; i++) { if (i % 13 === 12) continue; const x = -14 + i * 0.62, c = SEATS[(i * 7 + r * 3) % 6], y = 2.05 + r * 0.84; h.box(x, y + 0.3, -11.05 - r * 0.85, 0.5, 0.09, 0.4, c, 0); h.box(x, y + 0.55, -11.26 - r * 0.85, 0.5, 0.46, 0.08, c, r < 1 ? 0.012 : 0); } }
      h.box(0, 9, -17, 46, 9, 0.4, '#a8744a', 0); for (let i = -14; i <= 14; i++) h.box(i * 1.5, 9, -16.76, 0.06, 9, 0.06, '#8d5f3b', 0);
      h.ground(() => { h.box(-19.6, 4, -3, 0.4, 14, 30, '#4a4f5c', 0); h.box(0, 12.4, -4, 46, 0.4, 30, '#3a3f4e', 0); }); h.box(-19.3, 0.68, -3, 0.3, 1.36, 30, '#2f3a86', 0.03); h.box(-19.3, 8.4, -3, 0.1, 1.4, 26, '#8aa4ad', 0.03);
      // 籃架
      h.box(-15.7, 0.7, 0, 1.1, 1.4, 1.6, '#3e8fd6', 0.03); h.box(-14.2, 3.55, 0, 2.9, 0.2, 0.2, '#3e8fd6', 0.02); h.rod([-15.4, 1.3, 0], [-14.4, 3.5, 0], 0.1, '#3e8fd6', 0.02); h.box(-12.83, 3.45, 0, 0.06, 1.05, 1.8, '#e9eef0', 0.02); h.box(-12.79, 3.28, 0, 0.03, 0.45, 0.6, '#d63a2f', 0); h.box(-12.78, 3.28, 0, 0.032, 0.38, 0.52, '#e9eef0', 0);
      for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, b = (i + 1) / 14 * 6.2832; h.rod([-12.42 + Math.cos(a) * 0.23, 3.05, Math.sin(a) * 0.23], [-12.42 + Math.cos(b) * 0.23, 3.05, Math.sin(b) * 0.23], 0.022, '#ff6a1a', 0.006, 4); h.rod([-12.42 + Math.cos(a) * 0.22, 3.04, Math.sin(a) * 0.22], [-12.42 + Math.cos(a + 0.5) * 0.14, 2.64, Math.sin(a + 0.5) * 0.14], 0.008, '#f4f1ea', 0, 3); }
    });
    for (const [i, t] of ['雄起來打', '主場開幕'].entries()) k.sign(t, -3.2 + i * 6.4, 7.7, -16.6, 5, 1.4, { back: '#4f419c', ink: '#fffaf0', font: '"M PLUS Rounded 1c","Noto Sans TC",sans-serif' });
    const act = troupe(k), navy = { top: '#33409a', pants: '#252b52', shoe: '#e9e6dc' };
    const crew = [
      person(k, 0, 0, { ...navy, skin: '#7a4b30', hair: '#1d1512', act }), person(k, 0, 0, { ...navy, skin: '#8a5a3b', hair: '#1d1512', act }), person(k, 0, 0, { ...navy, hair: '#2a2320', style: 'side', act }), person(k, 0, 0, { top: '#e9e6dc', pants: '#2f3446', skin: '#6d4229', hair: '#1d1512', shoe: '#e9e6dc', far: true, act }),
      person(k, 0, 0, { top: '#e0813a', pants: '#2f3a6b', hair: '#4a2f26', style: 'bob', act }), person(k, 0, 0, { top: '#e9a9bb', skirt: '#5a6278', hair: '#3a2618', style: 'long', act }), person(k, 0, 0, { s: 0.68, top: '#f2c84b', pants: '#3f7fb5', hair: '#2f2622', style: 'short', act }), person(k, 0, 0, { top: '#e0893f', pants: '#4a3a30', hair: '#231a12', far: true, act }),
    ];
    const e = eagle(k, act, 0, 0, 0, 0, 1.08), ball = act.joint(0, 1, 0, 0, () => piece(k, 0, 0, 0, 0, h => { h.ball(0, 0, 0, 0.14, '#e8762a', 0.014, 12); h.lathe(0, 0, 0, [[0.142, -0.008], [0.142, 0.008]], INK, 0, 14); })), live = act.done();
    const up = p => { p.armL.rotation.set(0, 0, -2.6); p.armR.rotation.set(0, 0, 2.6); }, hold = p => { p.armL.rotation.set(-0.35, 0, -2.85); p.armR.rotation.set(-0.35, 0, 2.85); }, down = p => { p.armL.rotation.set(0, 0, -0.2); p.armR.rotation.set(0, 0, 0.2); }, wave = p => { down(p); p.armR.rotation.z = 2.5; }, dash = (p, f = 1) => { p.armL.rotation.set(-0.9 * f, 0, -0.3); p.armR.rotation.set(0.9 * f, 0, 0.3); p.legL.rotation.x = 0.7 * f; p.legR.rotation.x = -0.7 * f; };
    /** 每張照片誰站哪裡：[x, z, 轉, 動作] */
    const SPOTS = {
      fly: [[-2.05, -0.7, 0.3, up], [-1.2, -1.5, 0.15, wave], [2.05, -0.7, -0.3, up], [1.25, -1.5, -0.15, up], [-2.75, 0.35, 0.45, up], [2.75, 0.4, -0.45, wave], [1.35, 1.35, -2.75, up], [0.05, -1.9, 0, up]],
      lift: [[-0.62, 0.42, 0, hold], [0.64, 0.42, 0, hold], [-0.66, -0.5, 0, hold], [0.66, -0.5, 0, hold], [-1.95, 0.25, 0.35, up], [2.0, 0.2, -0.35, wave], [1.5, 1.3, -2.7, up], [2.75, -0.7, -0.4, up]],
      run: [[-2.5, -1.1, 0.35, p => dash(p)], [-1.45, -2, 0.3, p => dash(p, -1)], [2.4, -1.6, 0.3, p => dash(p)], [1.2, -2.3, 0.3, p => dash(p, -1)], [-2.75, 0.25, 0.8, up], [2.85, 0.35, -0.5, wave], [-1.6, 0.95, 0.5, p => dash(p)], [3.2, -1.2, -0.5, up]],
      court: [[-5.6, 0.9, -1.4, p => { down(p); p.armR.rotation.set(-2.5, 0, 0.15); }], [-8.2, 1.9, 1.9, up], [-7.4, -2.6, 0.6, down], [-3.6, -2.9, -0.9, down], [2, -3.6, -0.7, up], [3.1, -3.4, -0.6, wave], [3.9, -2.6, -0.8, up], [-3, 1.7, -1.3, down]],
    };
    const BIRD = { fly: [0, 1.0, 0.35, 0, 'fly'], lift: [0, 1.32, 0, 0, 'cheer'], run: [0.15, 0.1, 0.65, 0.35, 'run'], court: [0.9, 0.02, -2.7, -0.5, 'cheer'] };
    return { ...live, look(name) { const v = BIRD[name] || BIRD.fly; crew.forEach((p, i) => { const [x, z, a, f] = (SPOTS[name] || SPOTS.fly)[i]; p.g.position.set(x, 0, z); p.g.rotation.y = a; p.legL.rotation.x = p.legR.rotation.x = 0; f(p); }); e.wear(3).pose(v[4]); e.g.position.set(v[0], v[1], v[2]); e.g.rotation.y = v[3]; if (name === 'fly') { e.sway.rotation.x = 0.12; e.head.rotation.x = -0.12; } ball.position.set(...(name === 'court' ? [-9.6, 3.5, 0.45] : [-2.9, 0.15, 1.15])); k.root.updateMatrixWorld(true); } };
  },
};
/* ---------- 蓋到一半的體育館 ---------- */
export const gym = {
  title: '蓋到一半的體育館', bounds: 30, views: { build: [13.5, 7.2, 25.5, -1.6, 4.1, -2, 44] },
  build(k) {
    backdrop(k); const act = troupe(k), CON = '#b5afa2', CON2 = '#9c978b';
    piece(k, 0, 0, 0, 0, h => {
      h.flat(0, 0.01, 2, 44, 34, C.dirt); h.flat(6, 0.016, 12, 30, 7, C.dirt2, 0.12); const R = dice(11); for (let i = 0; i < 40; i++) h.flat(-20 + R() * 40, 0.02, -8 + R() * 26, 0.6 + R() * 1.6, 0.3 + R() * 0.5, R() > 0.5 ? '#c4a97a' : '#a38459', R() * 3);
      h.box(0, 0.6, -3, 27, 1.2, 15, CON, 0.05); for (let i = 0; i < 6; i++) h.box(0, 0.1 + i * 0.2, 5.8 - i * 0.42, 24, 0.2 + i * 0.02, 0.44, i % 2 ? CON : CON2, 0.012);
      // 已經立起來的柱子、梁；右邊還沒蓋
      for (let i = 0; i < 7; i++) { const x = -12 + i * 4, H = i < 5 ? 7 : 4.4 - (i - 5) * 1.4; h.box(x, 1.2 + H / 2, 3.2, 0.9, H, 0.9, CON, 0.04); h.box(x, 1.2 + H / 2, -9, 0.9, H, 0.9, CON2, 0.04); if (i < 5) { h.rod([x, 6.4, 3.2], [x - 1.3, 8.1, 3.2], 0.26, CON, 0.03, 5); h.rod([x, 6.4, 3.2], [x + 1.3, 8.1, 3.2], 0.26, CON, 0.03, 5); } for (const [a, b] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) h.rod([x + a, 1.2 + H, 3.2 + b], [x + a, 2 + H + (i > 4 ? 0.7 : 0.1), 3.2 + b], 0.035, '#8f5645', 0.008, 4); }
      h.box(-4, 8.6, 3.2, 18, 0.9, 1.1, CON, 0.05); h.box(-4, 8.6, -9, 18, 0.9, 1.1, CON2, 0.05); for (let i = 0; i < 4; i++) h.box(-12 + i * 4, 8.6, -3, 0.7, 0.8, 11.4, CON2, 0.04); h.box(-9.6, 5.2, -9.3, 7, 7.4, 0.35, '#c7a27a', 0.04); h.box(-13, 5.2, -3, 0.35, 7.4, 11, '#c7a27a', 0.04);
      // 竹子鷹架
      for (let i = 0; i < 8; i++) h.rod([-13.4 + i * 2.6, 0, 5.1], [-13.4 + i * 2.6, 9.6 - (i > 5 ? (i - 5) * 1.4 : 0), 5.1], 0.075, C.bamboo, 0.014, 6); for (let j = 0; j < 4; j++) { h.rod([-14, 2.4 + j * 2.1, 5.1], [5.4 - j * 0.6, 2.4 + j * 2.1, 5.1], 0.065, '#8fa552', 0.014, 6); h.box(-4.4 - j * 0.3, 2.36 + j * 2.1, 4.65, 17 - j * 0.6, 0.08, 0.7, C.woodPale, 0.014); } for (let i = 0; i < 3; i++) h.rod([-13 + i * 6, 0.2, 5.25], [-9 + i * 6, 8.6, 5.25], 0.055, '#8fa552', 0.012, 5);
      // 沙堆、磚頭、水泥袋、手推車
      h.lathe(9.6, 0, 9.4, [[2.3, 0], [1.4, 0.75], [0.4, 1.35], [0, 1.42]], '#d9bd86', 0.03, 12, true); h.lathe(13.2, 0, 7.8, [[1.7, 0], [0.9, 0.6], [0, 0.95]], '#a8a091', 0.03, 10, true); for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r > 2 ? 2 : 0); i++) h.box(3.4 + i * 0.62, 0.17 + r * 0.32, 9.6, 0.58, 0.3, 1.1, (i + r) % 3 ? C.brick : '#b9785f', 0.012); for (let i = 0; i < 5; i++) h.box(-1.6 + (i % 3) * 0.95 + (i > 2 ? 0.4 : 0), 0.18 + (i > 2 ? 0.32 : 0), 10.2, 0.9, 0.34, 0.6, '#d5cdbb', 0.014, 0.1 * (i % 2));
      h.at(6.8, 0, 12.4, 0.5, () => { h.box(0, 0.62, 0, 0.9, 0.42, 1.25, '#4a7a9a', 0.02, 0, 0, 0.1); h.cyl(0, 0.24, 0.72, 0.24, 0.24, 0.1, '#33363f', 0.014, 12, 0, Math.PI / 2); for (const s of [-1, 1]) h.rod([s * 0.32, 0.55, -0.5], [s * 0.32, 0.8, -1.35], 0.035, C.wood2, 0.01, 5); });
      // 吊東西的木頭架子
      h.rod([7.2, 0, -0.5], [7.2, 11.5, -0.5], 0.17, C.wood, 0.03, 7); h.rod([7.2, 7.5, -0.5], [12.4, 12.6, 1.2], 0.12, C.wood, 0.025, 6); h.rod([7.2, 11.5, -0.5], [12.4, 12.6, 1.2], 0.03, '#3a3d48', 0.008, 4);
    });
    k.sign('體育館新建工程', -5, 2.6, 10.4, 4.6, 1, { back: '#efe6d0', turn: 0.16 }); piece(k, -5, 0, 10.36, 0.16, h => { for (const s of [-1, 1]) h.box(s * 1.9, 1.05, -0.06, 0.12, 2.1, 0.1, C.wood, 0.014); });
    // 景美溪的堤防在後面
    piece(k, 0, 0, 0, 0, h => { h.box(0, 1.1, -19, 90, 2.2, 2.6, '#a8a091', 0.05); h.box(0, 2.3, -19, 90, 0.2, 3, C.stone2, 0.03); }); for (const [x, z, s] of [[-19, -13, 1.3], [-24, -4, 1.4], [18, -14, 1.3], [23, -8, 1.2], [-20, 6, 1.1]]) k.tree(x, z, s); shrub(k, -15, 11, 1.1); shrub(k, 17, 12, 1); rock(k, 1, 13.5, 0.7);
    const W = { style: 'hat', sleeve: 'long' }; person(k, 1.4, 11.2, { ...W, top: '#7fa3c4', pose: 'point', turn: 2.6, act }); person(k, 2.7, 12.3, { top: '#eeece4', pants: '#4a4f5c', pose: 'read', turn: -2.3, glasses: '#3a3d48', act });
    act.walk(person(k, 0, 0, { ...W, top: '#c9a86a', pants: '#5a4a3a', act }), [[-10, 8], [-2, 8.4], [4, 7.8]], { start: 3 }); act.walk(person(k, 0, 0, { ...W, top: '#b9c4a0', y: 4.52, act }), [[-11, 4.62], [2, 4.62]], { start: 7 }); person(k, -7.4, 4.62, { ...W, top: '#8fb0c9', y: 6.62, pose: 'reach', turn: Math.PI, act }); person(k, 6.2, 11.3, { ...W, top: '#d9a25a', pose: 'crouch', turn: 1.2, act });
    const load = act.joint(12.4, 12.5, 1.2, 0, () => piece(k, 0, 0, 0, 0, h => { h.rod([0, 0, 0], [0, -4.6, 0], 0.025, '#3a3d48', 0.006, 4); h.box(0, -4.9, 0, 1.9, 0.3, 0.3, CON, 0.02, 0.5); })); act.tick(t => { load.rotation.z = Math.sin(t * 0.9) * 0.06; });
    return act.done();
  },
};
