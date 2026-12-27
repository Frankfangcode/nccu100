/**
 * 青春政大的小照片。每一張角落都有同一根貼著 OK 繃的大拇指（parts.js 的 thumb）。格式看 world/past/index.js 開頭。
 *   snap    山下的四張，直接拍現在的校園：獅子、噴水池、招領攤（偷拍的）、最後那張
 *   up      山居站，公車剛開走。照宿舍區的世界座標蓋，跟遊戲裡站在 life-stop 看到的對得上
 *   bed     示意寢室，跟 room.js 同一份模型
 *   home    全家福；meal 安九的晚餐；lights 那天晚上的台北（宿舍區的世界座標，給時光相機滑過去用）
 */
import * as THREE from 'three';
import { GRAD, canvasTex } from '../../../../render/kit.js';
import { scene as campus } from '../../../../core/engine.js';
import { C, bundle, dice, piece, shrub } from '../../../../world/past/bits.js';
import { person } from '../../../../world/past/people.js';
import { createTaipeiView } from '../../../../world/buildings/uphill-campus/taipei-view.js';
import { BUS, QING, ROUND, SPOTS, bus, dorm, holding, sheet, stand, standSign, tent, thumb } from './parts.js';

/** 每個取景自己的大拇指，拍別的取景時藏起來。沒寫位置就用一般的 */
function thumbs(k, views, spots = {}) { const list = Object.entries(views).map(([n, v]) => { if (spots[n] === null) return [n, null]; const g = k.group(0, 0, 0, 0, () => thumb(k, v, spots[n])); g.name = `大拇指 ${n}`; return [n, g]; }); return n => { for (const [m, g] of list) if (g) g.visible = m === n; }; }

/* ---------- 山下的四張 ---------- */
const SNAP = { lion: [-33.6, 2.4, -86.6, -35.6, 2.6, -83.2, 46], pool: [8, 1.8, -20, -2, 6, -60, 44], booth: [-34.4, 2.3, -87.2, -28.2, 1.4, -79.8, 36], wave: [-32.4, 1.7, -84, -28.5, 1.36, -80, 36] };
export const snap = {
  title: '擋到鏡頭的照片', base: 'campus', alone: true, staged: ['booth', 'wave'], bounds: 16, center: [-29, -81], views: SNAP,
  build(k) {
    const only = thumbs(k, SNAP, { pool: { tip: [0.38, -0.5], root: [1.2, -1.6], r: 0.34 }, booth: { tip: [0.56, -0.5], root: [1.35, -1.5] }, wave: { tip: [0.68, -0.6], root: [1.4, -1.45], r: 0.26 } });
    if (!campus.getObjectByName('culture-prop-life-booth')?.visible) k.group(-27.5, 0, -78.3, 0, () => { piece(k, 0, 0, 0, 0, h => { stand(h); tent(h); }); standSign(k); });   // 還沒走近過攤子，校園裡就還沒有它
    const busy = bundle(k, '在忙的阿晴', () => { person(k, -26.4, -78.7, { ...QING, turn: -1.9, pose: 'hold' }).head.rotation.x = 0.3; person(k, -28.4, -77.5, { top: '#7fa3c4', pants: '#4a5570', hair: '#2f2622', turn: 1.9, pack: '#6a9a4a' }); person(k, -29.5, -76.8, { top: '#d98a94', skirt: '#4a5068', style: 'long', turn: 1.8, bag: '#c9a86a' }); });
    const wave = k.group(0, 0, 0, 0, () => holding(k, -28.9, -80.4, -2.35)); wave.name = '舉紙的阿晴';
    const look = n => { only(n); busy.visible = n === 'booth'; wave.visible = n === 'wave'; }; look('lion'); return { look };
  },
};

/* ---------- 山居站：公車剛開走 ---------- */
const UP = { bus: [9.5, 14.2, 15, 2.6, 15.6, 2, 50], card: [15.5, 14.6, 17.5, 0.5, 14.8, 4, 40] };
const T = 12;
/** 粉色方磚牆加一排排窗，貼圖的一格是一扇窗 */
function facade(nx, ny, base = '#e2c3b3') {
  const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const R = dice(9); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) if (R() < 0.13) { g.fillStyle = '#e8ae9b'; g.fillRect(x, y, 8, 8); } g.fillStyle = 'rgba(160,120,105,.35)'; for (let i = 0; i <= 128; i += 8) { g.fillRect(i, 0, 1, h); g.fillRect(0, i, w, 1); }
    g.fillStyle = '#7d6f72'; g.fillRect(50, 24, 70, 6); g.fillRect(52, 98, 66, 4); g.fillStyle = '#f1eee6'; g.fillRect(54, 30, 62, 68); g.fillStyle = '#6b808d'; for (const [a, b] of [[58, 34], [87, 34]]) { g.fillRect(a, b, 25, 22); g.fillRect(a, 60, 25, 34); } g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(58, 34, 54, 9); }, [nx, ny]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshToonMaterial({ map: t, gradientMap: GRAD });
}
export const up = {
  title: '山上的站牌', bounds: 26, center: [4, 4], views: UP,
  build(k) {
    k.ground(400, 400, '#6d8f45', 0, T - 0.03, 0); const mats = [];
    const wall = (x, y, z, w, h, turn, nx, ny) => { const m = facade(nx, ny), g = new THREE.PlaneGeometry(w, h); g.userData.own = true; mats.push(m); const p = new THREE.Mesh(g, m); p.position.set(x, y, z); p.rotation.y = turn; p.receiveShadow = true; p.name = '窗牆'; k.root.add(p); };
    piece(k, 0, 0, 0, 0, h => {
      h.ground(() => { h.box(0, T - 0.01, 14.5, 120, 0.03, 16, '#5b6270', 0); h.box(4.2, T + 0.02, 4.4, 10.2, 0.05, 4.4, '#cfc8bb', 0.012); for (const [x, z, w, d] of [[4, 8.2, 10, 0.14], [4, 10.6, 10, 0.14], [-1, 9.4, 0.14, 2.5], [9, 9.4, 0.14, 2.5]]) h.flat(x, T + 0.012, z, w, d, '#f2d36b'); for (const x of [16.5, 19.2]) h.flat(x, T + 0.012, 17.5, 0.1, 5, '#f4f4ee'); });
      // 塔樓：六層，樓下是騎樓
      const B = '#e2c3b3'; h.box(4.2, T + 3.2 + 6, -5.6, 9.1, 12, 23, B, 0.05); h.box(4.2, T + 15.35, -5.6, 9.5, 0.4, 23.4, '#8a7a78', 0.03); h.box(4.2, T + 1.6, 1.6, 8.6, 3.2, 0.3, '#efe9dd', 0); h.box(4.2, T + 3.1, 4.4, 9.2, 0.24, 3.2, '#f3efe6', 0.02);
      for (const x of [-0.12, 2.05, 4.25, 6.45, 8.52]) { h.box(x, T + 1.9, 5.7, 0.55, 2.4, 0.55, B, 0.025); h.box(x, T + 0.45, 5.7, 0.58, 0.9, 0.58, '#7d7480', 0.02); }
      h.box(1.1, T + 1.25, 1.8, 1.5, 2.3, 0.08, '#8fb0bd', 0.02); h.box(7.3, T + 1.3, 1.8, 1.7, 2.5, 0.08, '#2f343f', 0.02); h.box(4.15, T + 1.75, 1.82, 2.1, 0.9, 0.08, '#a5683a', 0.02); h.box(3.2, T + 0.48, 3, 1.7, 0.09, 0.42, '#9c6c40', 0.014); for (const s of [-0.7, 0.7]) h.box(3.2 + s, T + 0.22, 3, 0.07, 0.44, 0.36, '#4a4f5c', 0.008);
      for (let f = 0; f < 5; f++) for (let i = 0; i < 4; i++) h.box(0.15 + i * 2.275, T + 4.05 + f * 2.4, 6.02, 0.62, 0.46, 0.34, '#dcdad2', 0.014);   // 冷氣
      // 右邊退後的 ABC 區、橘色雨棚；左邊遠遠的六舍
      h.box(28.5, T + 7.6, -10.5, 39, 15.2, 15.8, B, 0.05); h.box(28.5, T + 3.1, -2.4, 38, 0.3, 1.2, '#7d6f72', 0.02); h.box(24, T + 2.7, -1.6, 14, 0.2, 2.4, '#e07a2c', 0.02); h.box(11.6, T + 2.55, -0.2, 4.6, 0.16, 1.9, '#2f6f4f', 0.02); for (const x of [9.6, 13.6]) h.box(x, T + 1.25, 0.5, 0.1, 2.5, 0.1, '#9aa3ab', 0.012); h.box(11.6, T + 0.5, -0.2, 3.4, 0.09, 0.42, '#9c6c40', 0.014); h.box(11.6, T + 1.5, -1.05, 4, 1.7, 0.06, '#dfe6e2', 0.012);
      h.box(-24, T + 5, 0, 26, 10, 9, '#cfc6ae', 0.05); for (let f = 0; f < 4; f++) for (let i = 0; i < 10; i++) { h.box(-35 + i * 2.5, T + 1.7 + f * 2.45, 4.56, 1.1, 1.25, 0.06, '#5c7686', 0.012); h.box(-33.8 + i * 2.5, T + 1.7 + f * 2.45, 4.56, 0.7, 1.25, 0.06, '#7e4a40', 0); }
      // 站牌、指路牌
      h.box(5, T + 1.25, 6.9, 0.09, 2.5, 0.09, '#9aa3ab', 0.012); h.box(5, T + 2.2, 6.96, 0.66, 0.9, 0.06, '#2f6f4f', 0.014); h.box(5, T + 0.9, 13.5, 0.12, 1.8, 0.12, '#3f4a50', 0.014); h.box(5, T + 1.75, 13.6, 2.1, 0.62, 0.08, '#2f6f4f', 0.016);
    });
    wall(4.2, T + 9.2, 5.93, 9.1, 12, 0, 4, 5); wall(8.77, T + 9.2, -5.6, 23, 12, Math.PI / 2, 10, 5); wall(28.5, T + 9, -2.57, 39, 12, 0, 17, 5);
    const txt = (x, y, z, w, h, px, t, o = {}) => sheet(k, x, y, z, w, h, px, (g, W, H) => { g.fillStyle = o.back || '#2f6f4f'; g.fillRect(0, 0, W, H); g.fillStyle = o.ink || '#fff8df'; g.font = `900 ${o.size}px ${o.font || ROUND}`; t.forEach((s, i) => g.fillText(s, W / 2, H * (i + 0.5) / t.length, W - 16)); }, { name: t[0] });
    txt(5, T + 1.75, 13.65, 2, 0.54, 320, ['→ 安九・自強九舍'], { size: 40 }); txt(5, T + 2.2, 7, 0.58, 0.82, 128, ['公車', '山上'], { size: 52 }); txt(4.15, T + 1.75, 1.87, 1.96, 0.78, 256, ['政大書院'], { back: '#a5683a', ink: '#2a1f2b', size: 52, font: '"Noto Serif TC","Songti TC",serif' });
    k.group(0.6, T, BUS.z, Math.PI, () => bus(k)); for (const [x, z, s] of [[-5.2, 3.5, 1.1], [-9, 6, 1.2], [14.5, 1.5, 1], [22, 2.5, 1.2]]) k.tree(x, z, s, T); shrub(k, -3.4, 5.4, 0.9, { y: T, cols: ['#c94f6a'] }); shrub(k, 16.8, 1.6, 0.9, { y: T, cols: ['#c94f6a'] });
    piece(k, 0, 0, 0, 0, h => { for (const [x, z, r, c] of [[-60, -60, 30, '#5f9447'], [-30, -80, 34, '#569a48'], [40, -70, 30, '#6d9d4c'], [80, -50, 34, '#569a48']]) h.lump(x, T + 4, z, [r, 16, r * 0.7], c, x); });
    const look = thumbs(k, UP, { bus: { tip: [0.62, -0.42], root: [1.4, -1.4], r: 0.28 }, card: null }); look('card'); return { look, dispose: () => mats.forEach(m => { m.map.dispose(); m.dispose(); }) };
  },
};

/* ---------- 示意寢室 ---------- */
const [dx, dy, dz] = SPOTS.desk, BEDV = { desk: [0.95, 1.62, -1.55, dx - 0.1, 0.96, dz - 0.05, 46], room: [-1.6, 1.95, 3.7, 0.55, 1.2, -2.2, 60] };
export const bed = {
  title: '示意寢室', bounds: 9, sky: 'none', views: BEDV,
  build(k) { dorm(k, true); k.root.traverse(o => { o.castShadow = false; }); const look = thumbs(k, BEDV, { desk: { tip: [0.62, -0.46], root: [1.35, -1.45], r: 0.28 }, room: null }); look('room'); return { look }; },
};

/* ---------- 全家福 ---------- */
const HOME = { main: [0, 1.25, 3.5, 0, 0.98, 0, 40] };
export const home = {
  title: '阿晴家的全家福', bounds: 7, sky: 'none', views: HOME,
  build(k) {
    piece(k, 0, 0, 0, 0, h => {
      h.ground(() => { h.quad([-6, 0, 5], [6, 0, 5], [6, 0, -2.4], [-6, 0, -2.4], '#c39a68'); }); h.box(0, 2, -2.3, 12, 4, 0.2, '#e8d3ab', 0); h.box(0, 0.12, -2.18, 12, 0.24, 0.06, '#c9a877', 0); h.box(0, 0.02, 0.5, 3.8, 0.03, 2.4, '#8fb0a0', 0.012); h.box(0, 0.036, 0.5, 3.3, 0.01, 1.9, '#a9c4b4', 0);
      h.box(0, 0.36, -1.35, 3.5, 0.5, 1, '#5f8f86', 0.025); h.box(0, 0.86, -1.78, 3.5, 0.8, 0.28, '#6b9d93', 0.025); for (const s of [-1, 1]) h.box(s * 1.78, 0.52, -1.35, 0.26, 0.72, 1.02, '#548078', 0.022); h.box(-1.2, 0.86, -1.5, 0.5, 0.44, 0.16, '#f2c84b', 0.014, 0.2, 0.12); h.box(1.25, 0.86, -1.5, 0.48, 0.44, 0.16, '#d9584a', 0.014, -0.2, -0.1);   // 沙發
      h.box(1.95, 2.1, -2.17, 1.2, 1.4, 0.06, '#f6f3ea', 0.016); h.box(1.95, 2.1, -2.13, 1.04, 1.24, 0.02, '#8fc3dc', 0); h.box(1.95, 2.1, -2.11, 0.05, 1.24, 0.02, '#f6f3ea', 0); for (const [x, y, w, t, c] of [[-1.5, 2.25, 0.6, 0.46, '#8a5a36'], [-0.7, 2.4, 0.44, 0.34, '#8a5a36']]) { h.box(x, y, -2.17, w, t, 0.05, c, 0.012); h.box(x, y, -2.14, w - 0.1, t - 0.1, 0.01, c && (x < -1 ? '#9cc4a0' : '#e9b48f'), 0); }
      h.lathe(-2.5, 0, -1.4, [[0, 0], [0.24, 0], [0.32, 0.5], [0, 0.5]], '#c96f4a', 0.018, 12); for (let i = 0; i < 9; i++) { const a = i * 0.7; h.ball(-2.5 + Math.sin(a) * 0.3, 0.95 + (i % 3) * 0.24, -1.4 + Math.cos(a) * 0.25, [0.13, 0.34, 0.07], i % 2 ? '#5f9a56' : '#76ad62', 0.012, 8, a, 0, 0.5); }
    });
    const mom = person(k, -0.62, -0.15, { top: '#c9665a', pants: '#5a4a5e', hair: '#4a3228', style: 'bun', pose: 'wave', face: 'happy', turn: 0.12 }), me = person(k, 0.16, -0.3, { ...QING, face: 'happy', turn: -0.05 }); mom.head.rotation.z = -0.08; me.head.rotation.z = 0.12; me.armL.rotation.set(-0.3, 0, -0.5);
    piece(k, -0.2, 0, 0.62, 0.5, h => { const F = '#c08a54'; h.ball(0, 0.3, 0, [0.16, 0.19, 0.24], F, 0.014, 10); h.ball(0, 0.56, 0.12, [0.17, 0.16, 0.16], F, 0.014, 10); h.ball(0, 0.51, 0.27, [0.085, 0.07, 0.08], '#f1dcc0', 0.01, 8); h.ball(0, 0.54, 0.345, 0.028, '#2a1f2b', 0, 6); for (const s of [-1, 1]) { h.ball(s * 0.16, 0.6, 0.08, [0.05, 0.13, 0.08], '#8f5f36', 0.01, 8); h.ball(s * 0.065, 0.6, 0.265, [0.02, 0.028, 0.014], '#2a1f2b', 0, 6); h.cyl(s * 0.08, 0.12, 0.14, 0.045, 0.05, 0.26, F, 0.01, 8); h.ball(s * 0.12, 0.09, -0.12, [0.06, 0.09, 0.13], F, 0.01, 8); } h.rod([0, 0.3, -0.2], [0.06, 0.52, -0.34], 0.03, F, 0.01, 6); h.lathe(0, 0.42, 0.04, [[0.14, 0], [0.14, 0.035]], '#d63a2f', 0.006, 12); h.ball(0, 0.47, 0.275, [0.02, 0.03, 0.04], '#e8707a', 0, 6); });   // 狗
    thumb(k, HOME.main, { tip: [0.42, -0.36], root: [1.25, -1.35], r: 0.36 });
  },
};

/* ---------- 安九的晚餐 ---------- */
const MEAL = { main: [0.1, 1.72, 1.42, 0.02, 0.92, -0.42, 56], card: [1.5, 1.7, 1.9, 0, 0.95, -0.6, 48] };
export const meal = {
  title: '一個人的晚餐', bounds: 9, sky: 'none', views: MEAL,
  build(k) {
    const TOP = 0.8;
    piece(k, 0, 0, 0, 0, h => {
      h.ground(() => h.quad([-9, 0, 5], [9, 0, 5], [9, 0, -9], [-9, 0, -9], '#d9d2c0')); for (let i = -9; i <= 9; i++) { h.box(i, 0.002, -2, 0.02, 0.004, 14, '#c4bba5', 0); h.box(0, 0.002, i - 2, 18, 0.004, 0.02, '#c4bba5', 0); }
      const table = (x, z, w) => { h.box(x, TOP - 0.04, z, w, 0.07, 0.86, '#e0a04c', 0.02); h.box(x, 0.38, z, 0.14, 0.74, 0.5, '#8f8a82', 0.016); }; table(0, 0, 2.3); for (const [x, z] of [[-3.1, -0.4], [3.1, -0.3], [-1.7, -2.5], [1.6, -2.6], [4.6, -2.7], [-4.8, -2.4]]) table(x, z, 2.1);
      const stool = (x, z) => { h.cyl(x, 0.44, z, 0.2, 0.2, 0.08, '#33363f', 0.014, 14); h.cyl(x, 0.2, z, 0.04, 0.05, 0.42, '#8f8a82', 0.01, 8); }; for (const [x, z] of [[0, -0.85], [-0.75, -0.85], [0.8, -0.85], [-3.1, -1.2], [3.1, -1.1], [-1.7, -3.2], [1.6, -3.3], [-1.2, -1.8], [1.1, -1.9]]) stool(x, z);
      // 近的這一邊：他的餐盤
      h.box(0, TOP + 0.012, 0.17, 0.78, 0.025, 0.46, '#3f7f74', 0.012); h.box(0, TOP + 0.032, 0.17, 0.7, 0.012, 0.38, '#4f958a', 0);
      const bowl = (x, z, r, c, in1, o = 0.01) => { h.lathe(x, TOP + 0.035, z, [[0, 0], [r * 0.5, 0], [r, r * 0.62], [0, r * 0.62]], c, o, 16); h.lathe(x, TOP + 0.035 + r * 0.56, z, [[r * 0.88, 0], [r * 0.6, r * 0.3], [0, r * 0.42]], in1, 0, 14, true); }; bowl(-0.21, 0.24, 0.125, '#fffaf0', '#fffdf4'); bowl(0.23, 0.26, 0.11, '#d9584a', '#e8b45a');
      h.lathe(0.02, TOP + 0.035, 0.09, [[0, 0], [0.12, 0], [0.17, 0.03], [0, 0.03]], '#fffaf0', 0.008, 18); h.ball(-0.03, TOP + 0.085, 0.08, [0.075, 0.035, 0.05], '#a5683a', 0.006, 9); h.ball(0.09, TOP + 0.08, 0.05, [0.045, 0.03, 0.045], '#f2c84b', 0.005, 8); for (let i = 0; i < 5; i++) h.ball(0.03 + (i % 3) * 0.035, TOP + 0.085, 0.13 + (i % 2) * 0.03, 0.028, '#6fae4e', 0.004, 6);
      for (let i = 0; i < 9; i++) h.bud(-0.21 + Math.sin(i * 2.4) * 0.055, TOP + 0.15, 0.24 + Math.cos(i * 2.4) * 0.055, 0.012, '#ffffff'); for (const s of [0, 0.022]) h.rod([-0.45 + s * 1.5, TOP + 0.022, 0.02], [-0.44 + s * 1.5, TOP + 0.022, 0.32], 0.011, '#c9443a', 0.005, 6);
      // 對面沒有人的位子：一副筷子、一個空碗、一張面紙，擺得很整齊
      h.box(0.02, TOP + 0.004, -0.27, 0.46, 0.008, 0.24, '#fffaf0', 0.006); bowl(-0.06, -0.27, 0.1, '#8fc3dc', '#5f93ad'); for (const c of [0, 0.034]) h.rod([0.14 + c, TOP + 0.022, -0.16], [0.13 + c, TOP + 0.022, -0.39], 0.011, '#c9443a', 0.005, 6); h.lathe(0.42, TOP, -0.22, [[0, 0], [0.045, 0], [0.055, 0.13], [0, 0.13]], '#e6ddc8', 0.008, 12); h.lathe(-0.62, TOP, -0.05, [[0, 0], [0.06, 0], [0.06, 0.16], [0, 0.16]], '#d9584a', 0.01, 12); for (let i = 0; i < 7; i++) h.rod([-0.62 + Math.sin(i) * 0.02, TOP + 0.1, -0.05 + Math.cos(i) * 0.02], [-0.62 + Math.sin(i) * 0.045, TOP + 0.33, -0.05 + Math.cos(i) * 0.045], 0.006, '#e0c08a', 0, 4);
      // 後面：柱子、櫃檯、招牌的底
      h.box(-2.25, 1.9, -3.9, 0.7, 3.8, 0.7, '#ee9a2e', 0.04); h.box(3.4, 1.9, -4.4, 0.7, 3.8, 0.7, '#ee9a2e', 0.04); h.box(0, 0.55, -5.6, 16, 1.1, 0.8, '#4a3a34', 0.03); h.box(0, 1.14, -5.6, 16.2, 0.08, 0.95, '#e6e0d2', 0.016); h.ground(() => { h.box(0, 2.3, -6.9, 20, 4.6, 0.2, '#e9d9b8', 0); for (const s of [-1, 1]) h.box(s * 8, 2.3, -2, 0.2, 4.6, 14, '#e4d3b0', 0); }); for (let i = 0; i < 6; i++) h.box(-6 + i * 2.4, 1.42, -5.7, 0.8, 0.5, 0.5, i % 2 ? '#dfe3e2' : '#c9ccd0', 0.016); 
    });
    for (const [x, t, b, i] of [[-4.6, '滷味', '#f6efdc', '#8c2f3a'], [-0.7, '炒飯', '#e8762a', '#fffaf0'], [1.9, '今日有湯', '#8c2f3a', '#fffaf0'], [5.4, '安九', '#2f5f9e', '#fffaf0']]) sheet(k, x, 2.1, -6.76, 1.9, 0.72, 256, (g, w, h) => { g.fillStyle = b; g.fillRect(0, 0, w, h); g.fillStyle = i; g.font = `900 ${t.length > 2 ? 52 : 68}px ${ROUND}`; g.fillText(t, w / 2, h / 2); }, { name: t });
    person(k, -3.3, -1.25, { top: '#7fa3c4', pants: '#4a5570', pose: 'sit', y: 0.48, turn: 0, far: true }); person(k, 1.7, -3.35, { top: '#d98a94', pants: '#4a5570', style: 'long', pose: 'sit', y: 0.48, turn: 0.1, far: true }); person(k, -0.9, -5.0, { top: '#eeece4', pants: '#4a4f5c', turn: Math.PI, pack: '#5a8fb0', far: true });
    const look = thumbs(k, MEAL, { main: { tip: [0.66, -0.46], root: [1.4, -1.45], r: 0.28 }, card: null }); look('main'); return { look };
  },
};

/* ---------- 那天晚上的燈 ---------- */
const NIGHT = { card: [-74.8, 11.6, -10.6, -248, 78, -700, 34], main: [-74.8, 11.6, -10.6, -248, 78, -700, 34] };
export const lights = {
  title: '那天晚上的台北', sky: 'night', bounds: 40, center: [-78, -30], views: NIGHT,
  build(k) {
    const view = createTaipeiView(), spare = [], tex = (dark, on, half) => { const t = canvasTex(64, 128, (g, w, h) => { g.fillStyle = dark; g.fillRect(0, 0, w, h); let n = 0; for (let y = 6; y < h - 4; y += 12) for (let x = 5; x < w - 4; x += 14) if (!half || (n++ * 7) % 11 < 7) { g.fillStyle = Array.isArray(on) ? on[n % on.length] : on; g.fillRect(x, y, 9, 6); } }); spare.push(t); return t; };
    view.traverse(o => { if (!o.isMesh) return; const m = o.material; spare.push(m, o.geometry); m.gradientMap = GRAD; if (o.userData.cityWindows) { m.map = tex('#ffffff', '#c9d2d8'); m.emissive = new THREE.Color('#ffffff'); m.emissiveMap = tex('#000000', ['#ffd98a', '#fff1c8', '#ffc56b'], true); m.emissiveIntensity = 1.15; } if (o.name === '台北101') { m.emissive = new THREE.Color('#4fd1c5'); m.emissiveIntensity = 0.85; } }); k.root.add(view);
    // 近的這一邊：草坡、馬路、欄杆、路燈。高度照觀景步道的樣子
    const LAMPS = [[-86, 1.2, -52], [-70, 1.2, -58], [-54, 1.6, -52], [-99, 0.6, -46], [-40, 2, -46]];
    piece(k, 0, 0, 0, 0, h => {
      h.ground(() => { h.quad([-190, 0, -30], [60, 0, -30], [60, 0, -96], [-190, 0, -96], '#6d8f45'); h.quad([-190, 0, -96], [60, 0, -96], [60, -34, -190], [-190, -34, -190], '#4f7a45'); h.quad([-190, 9.2, -12], [60, 9.2, -12], [60, 0, -32], [-190, 0, -32], '#7a9148'); h.quad([-190, 9.2, 30], [60, 9.2, 30], [60, 9.2, -12], [-190, 9.2, -12], '#6d8f45'); h.quad([-190, 0.05, -44], [60, 0.05, -50], [60, 0.05, -58], [-190, 0.05, -52], '#444d58'); });
      for (let i = 0; i < 40; i++) { const x = -132 + i * 2.6; h.box(x, 0.55, -92, 0.14, 1.1, 0.14, '#7a5a43', 0.012); } for (const y of [0.45, 0.9]) h.box(-80, y, -92, 104, 0.1, 0.08, '#7a5a43', 0.01);
      for (let i = 0; i < 15; i++) { const x = -92 + i * 2.6; h.box(x, 8.7, -16.6, 0.09, 1.1, 0.09, '#e6e6e0', 0.01); } for (const y of [8.75, 9.2]) h.box(-74, y, -16.6, 37, 0.07, 0.07, '#e6e6e0', 0.01);
      for (const [x, y, z] of LAMPS) { h.cyl(x, y + 2.2, z, 0.08, 0.06, 4.4, '#8a929a', 0.014, 7); h.box(x + 0.4, y + 4.4, z, 0.9, 0.1, 0.18, '#8a929a', 0.012); }
      const R = dice(5); for (let i = 0; i < 26; i++) { const x = -150 + i * 5.4 + R() * 3, r = 2 + R() * 1.6; h.lump(x, r * 0.5, -97 - R() * 6, [r, r * 0.9, r], ['#35604a', '#3f6d4a', '#2f5a48'][i % 3], x); }
    });
    // 燈泡會亮，所以另外放（自己發光的不會被合併）
    const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), k.basic({ color: '#fff1c8', fog: false }), LAMPS.length + 1), o = new THREE.Object3D(); bulb.geometry.userData.own = true; bulb.name = '路燈'; LAMPS.forEach(([x, y, z], i) => { o.position.set(x + 0.8, y + 4.32, z); o.scale.setScalar(0.24); o.updateMatrix(); bulb.setMatrixAt(i, o.matrix); }); o.position.set(-330, 262, -760); o.scale.setScalar(17); o.updateMatrix(); bulb.setMatrixAt(LAMPS.length, o.matrix); bulb.frustumCulled = false; k.root.add(bulb);
    // 星星
    const N = 130, P = new Float32Array(N * 3), R = dice(12); for (let i = 0; i < N; i++) { const a = -1.4 + R() * 2.4, e = 0.24 + R() * 0.75; P.set([-73 + Math.sin(a) * Math.cos(e) * 430, 12 + Math.sin(e) * 430, -13 - Math.cos(a) * Math.cos(e) * 430], i * 3); }
    const sky = new THREE.BufferGeometry(); sky.setAttribute('position', new THREE.BufferAttribute(P, 3)); const dots = new THREE.Points(sky, new THREE.PointsMaterial({ color: '#eaf0ff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 })); dots.name = '星星'; spare.push(sky, dots.material); k.root.add(dots);
    k.tree(-60, -24, 1.4, 2.4); k.tree(-104, -20, 1.5, 4); k.tree(-52, -34, 1.2, 0.4);
    const look = thumbs(k, NIGHT, { card: { tip: [0.6, -0.5], root: [1.35, -1.5], r: 0.28 }, main: null }); look('main');
    return { look, dispose: () => spare.forEach(x => x.dispose()) };
  },
};
