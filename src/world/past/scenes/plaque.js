/**
 * 木校牌的三個時刻，三個小布景放得很遠：card 立著，旁邊一把尺（高 178 公分，查得到）；flood 1977 年 9 月的大水裡漂著（示意）；
 * home 2024 年回到達賢圖書館，一個扶著它的背影。背影是示意，不畫成認得出來的真人。
 */
import * as THREE from 'three';
import { C, backdrop, dice, field, grove, piece, ruler, school, shelf, waterMat, woods } from '../bits.js';
import { person, troupe } from '../people.js';
import { plaque } from '../landmarks.js';

const F = 220, H = -220;   // 大水、達賢的位置
export default {
  title: '木校牌', bounds: 16, center: [0, 0],
  build(k) {
    const act = troupe(k); backdrop(k);
    /* 立著：展示臺、背板、高度尺，和一個抬頭看的人 */
    piece(k, 0, 0, 0, 0, h => { h.box(0, -0.06, 0.6, 9, 0.12, 6, '#b98d5c', 0); for (let i = -4; i < 5; i++) h.flat(i, 0.004, 0.6, 0.03, 6, '#96703f'); h.box(0, 2, -1.7, 9, 4.2, 0.2, '#dccfb2', 0.03); h.box(0, 0.16, -1.56, 9, 0.32, 0.08, C.wood2, 0.01); h.box(0, 0.14, 0, 1.5, 0.28, 0.9, '#8a6a42', 0.02); h.box(0, 0.3, 0, 1.36, 0.05, 0.78, '#a57a4f', 0.012); h.rod([0, 0.3, -0.34], [0, 1.6, -0.06], 0.035, C.wood, 0.01); });
    plaque(k, 0, 0.32 + 0.89, 0.02); ruler(k, 0.52, 0.32, 0.06, 1.78, '178 公分', { w: 1.05, size: 0.3 }); person(k, -1.02, 0.62, { turn: 2.3, top: '#7fa3c4', pants: '#4a5570', style: 'side', pack: '#d9a24a' });
    /* 大水：校門泡在水裡，只剩上半截 */
    const mud = waterMat(true); mud.fragmentShader = mud.fragmentShader.replace('0.36,0.62,0.66', '0.42,0.33,0.20').replace('0.52,0.78,0.78', '0.60,0.49,0.31').replace('*0.35', '*0.5'); const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 170), mud); sea.geometry.userData.own = true; sea.rotation.x = -Math.PI / 2; sea.position.set(F, 1.02, -20); sea.name = '大水'; k.root.add(sea);
    { const g = new THREE.CylinderGeometry(96, 96, 90, 28, 6, true), p = g.attributes.position, a = new THREE.Color('#c3cdcc'), b = new THREE.Color('#71869a'), c = new THREE.Color(), v = []; for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, Math.min(1, Math.max(0, (p.getY(i) + 42) / 60))); v.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(v, 3)); g.userData.own = true; const m = new THREE.Mesh(g, k.basic({ vertexColors: true, side: THREE.BackSide, fog: false })); m.position.set(F, 42, -10); m.name = '陰天'; k.root.add(m); }
    k.group(F, 0, 0, 0, () => {
      piece(k, 0, 0, 0, 0, h => { for (const s of [-1, 1]) { h.box(s * 3.2, 1.75, -4, 1.06, 3.5, 1.04, C.wall, 0.04); h.box(s * 3.2, 3.56, -4, 1.36, 0.2, 1.34, C.white, 0.035); h.ball(s * 3.2, 4.1, -4, 0.3, '#fff3d2', 0.02, 10); h.box(s * 11, 0.75, -4, 11, 1.5, 0.3, C.brick, 0.03); h.box(s * 11, 1.54, -4, 11.1, 0.12, 0.42, C.stone2, 0.025); } h.box(-3.2, 1.9, -3.46, 0.5, 1.8, 0.02, '#b9a888', 0); });
      school(k, 0, -40, 0, { w: 40, floors: 2, bay: 3.7 }); grove(k, [[-9, -9, 1.3], [10, -11, 1.35], [-17, -18, 1.5], [19, -20, 1.5], [-28, -10, 1.6], [30, -12, 1.6]]); woods(k, Array.from({ length: 34 }, (_, i) => [-76 + i * 4.6, -58 - (i * 7 % 13), 3.4 + (i % 3)]));
    });
    const bob = (x, y, z, turn, fn, p = 0, tilt = 0.05) => { const g = act.joint(x, y, z, turn, fn); act.tick(t => { g.position.y = y + Math.sin(t * 1.3 + p) * 0.06; g.rotation.x = Math.sin(t * 1.1 + p) * tilt; g.rotation.z = Math.cos(t * 0.9 + p) * tilt; }); return g; };
    const board = k.group(F + 0.1, 1.08, 0.4, 0, () => {}); board.name = '漂著的校牌'; const lying = plaque(k, 0, 0, 0); lying.rotation.set(-0.98, 0, 1.2, 'YXZ'); board.add(lying); for (const [r, w] of [[1.08, 0.05], [1.45, 0.035]]) { const ring = act.joint(F + 0.05, 1.03, 0.45, -0.34, () => piece(k, 0, 0, 0, 0, h => h.ground(() => h.lathe(0, 0, 0, [[r + w, 0], [r, 0]], '!#cbb78e', 0, 26, false, 0, 0, 0, 1, 1, 0.52)))); act.tick(t => { const u = 1 + Math.sin(t * 1.3 + r * 4) * 0.05; ring.scale.set(u, 1, u); }); } act.tick(t => { board.position.y = 1.2 + Math.sin(t * 1.3) * 0.06; board.rotation.set(Math.sin(t * 1.1) * 0.05, Math.sin(t * 0.4) * 0.06, Math.cos(t * 0.9) * 0.05); });
    bob(F - 1.7, 1.04, -1.2, 0.4, () => piece(k, 0, 0, 0, 0, h => { h.rod([-0.8, 0, 0], [0.8, 0.05, 0.1], 0.07, C.wood, 0.02, 6, 0.04); h.rod([0.2, 0, 0], [0.5, 0.3, -0.2], 0.03, C.wood, 0.012, 5); for (let i = 0; i < 4; i++) h.lump(0.5 + i * 0.12, 0.2, -0.2 + i * 0.07, 0.14, C.leaf2); }), 1); bob(F + 1.9, 1.02, -0.5, 1.1, () => piece(k, 0, 0, 0, 0, h => { h.cyl(0, 0.02, 0, 0.2, 0.24, 0.34, '#6f8fa8', 0.014, 12); h.cyl(0, 0.2, 0, 0.21, 0.21, 0.01, '#4f6f86', 0, 12); }), 2.4, 0.16); bob(F + 1.1, 1.0, -2.3, 0.2, () => piece(k, 0, 0, 0, 0, h => { h.box(0, 0.12, 0, 0.5, 0.06, 0.34, C.woodPale, 0.014); for (const a of [-1, 1]) for (const b of [-1, 1]) h.box(a * 0.19, -0.04, b * 0.12, 0.05, 0.3, 0.05, C.wood, 0.01); }), 4);
    { const R = dice(5), rain = act.joint(F, 0, 0, 0, () => piece(k, 0, 0, 0, 0, h => h.ground(() => { for (let i = 0; i < 260; i++) { const z = -0.6 - R() * 18, x = (R() - 0.5) * (7 - z), y = R() * 14; h.rod([x, y, z], [x - 0.09, y + 0.62, z], 0.008 + (2.2 - z) * 0.0012, '#e3ecef', 0, 3); } }))); act.tick(t => { rain.position.y = -((t * 9) % 6) + 1; }); }
    /* 回家：達賢圖書館 2 樓，書架、落地窗 */
    k.group(H, 0, 0, 0, () => {
      piece(k, 0, 0, 0, 0, h => { h.box(0, -0.05, 0, 13, 0.1, 10, '#c0986a', 0); for (let i = -6; i < 7; i++) h.flat(i, 0.004, 0, 0.03, 10, '#a37c50'); h.box(0, 0.2, -3.6, 13, 0.4, 0.3, C.white, 0.02); h.box(0, 3.9, -3.6, 13, 0.5, 0.36, C.white, 0.03); for (let i = -3; i <= 3; i++) h.box(i * 1.9, 2, -3.6, 0.12, 3.5, 0.16, C.concDark, 0.016); h.box(0, 2.6, -3.6, 13, 0.08, 0.12, C.concDark, 0); h.box(0.3, 0.18, -0.3, 0.96, 0.36, 0.8, C.white, 0.025); h.rod([0.3, 0.36, -0.62], [0.3, 1.5, -0.38], 0.03, C.wood, 0.01); });
      shelf(k, -4, -2.6, 0.5, { w: 2.8, h: 2.7 }); shelf(k, 4.2, -2.7, -0.5, { w: 2.8, h: 2.7 }); woods(k, Array.from({ length: 16 }, (_, i) => [-24 + i * 3.2, -24 - (i % 3) * 4, 3 + (i % 4) * 0.5])); grove(k, [[-3.4, -12, 0.95], [3.4, -14, 1.05]]);
      const p = plaque(k, 0.3, 0.36 + 0.89, -0.3); p.rotation.x = -0.05; const o = person(k, -0.36, -0.02, { turn: 2.16, style: 'side', hair: '#c9cbcd', top: '#8a9a7c', pants: '#5b5f6b', sleeve: 'long', s: 1.06 }); o.armR.rotation.set(-1.75, 0, 0.1); o.armL.rotation.set(-1.3, 0, -0.1);
    });
    field(k, { x: H, w: 60, d: 60, y: -0.08, col: C.grass }); act.tick(t => mud.tick(t)); return act.done();
  },
  views: { card: [0.5, 1.5, 4.6, 0.06, 1.2, 0, 33], flood: [F - 0.5, 2.35, 4.3, F + 0.05, 1.5, -0.9, 40], home: [H + 1.35, 1.55, 4.6, H + 0.05, 1.18, -0.3, 34] },
};
