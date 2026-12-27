/**
 * 3D 場景 local-ferry：渡口的以前。跟山下校園同一組世界座標（景美溪照 world/layout.js 的 JINGMEI），今昔用同一個鏡頭。
 *
 * 觀察點（給 line.json 的 places 用）：
 *   站位 { "room": null, "x": 197.6, "z": -33.6, "y": 0, "r": 2.2 }，河濱步道靠河的那一側
 *   鏡頭 view / at：[197.5, 2.6, -36, 214, 0.2, -84]，視角 50。今天看到的是寬寬的景美溪和對岸的房子
 * 位置只能說「大約在這一帶」。船、亭子、農舍、茶園是照一般木柵農村想像的示意，沒有寫年代，也不是考據圖。
 * 取景：main 時光相機用；boat 近看渡船；card 卡片。
 */
import { JINGMEI } from '../../../../world/layout.js';
import { C, bamboo, banana, boat, bundle, farmhouse, field, grove, hills, paddy, patches, piece, raft, ribbon, river, rock, shrub, smooth, terraces, thatch, tufts, waterMat, woods } from '../../../../world/past/bits.js';
import { birds, duck, egret, hen, ox, person, troupe } from '../../../../world/past/people.js';

const A = [197.5, -36], F = [0.325, -0.9457], R = [0.9457, 0.325], P = (r, f) => [A[0] + F[0] * f + R[0] * r, A[1] + F[1] * f + R[1] * r];
const LINE = smooth(JINGMEI.slice(2, 12), 3), T = Math.atan2(-F[0], -F[1]);   // T：面向鏡頭
const INDIGO = '#4f6f8c', EARTH = '#8a7358', SAND = '#b9a27a', DARK = '#4b4640';
const folk = { sleeve: 'long', bare: true, pants: DARK };

export default {
  title: '渡口的以前', bounds: 27, center: P(1, 14),
  build(k) {
    const act = troupe(k), rv = river(k, LINE, { half: 9.4, bank: 2.4, y: -0.5, mat: waterMat('wide'), shore: '#c2a976' }); hills(k); field(k, { holes: [rv.hole] }); act.tick(t => rv.tick(t));
    /* 土路：從田裡走到渡口，再下到水邊 */
    const road = smooth([P(-44, 46), P(-26, 33), P(-13, 22), P(-5, 15.6), P(0.4, 12.4)], 1.4), ramp = smooth([P(0.4, 12.4), P(1.4, 12.1), P(2.4, 11.8)], 0.5);
    piece(k, 0, 0, 0, 0, h => h.ground(() => { ribbon(h, road, [-1, 0.012], [1, 0.012], C.dirt); ribbon(h, smooth([P(-2, -8), P(-3.4, 4), P(-3, 13)], 1.4), [-0.8, 0.01], [0.8, 0.01], C.dirt); ribbon(h, ramp, [-1.3, i => 0.02 - i * 0.05], [1.3, i => 0.02 - i * 0.05], C.dirt2); }));
    piece(k, 0, 0, 0, 0, h => { for (let i = 0; i < 4; i++) { const [x, z] = P(1.7 + i * 0.62, 12 - i * 0.12); h.box(x, -0.26 - i * 0.13, z, 1.9, 0.7, 0.66, i % 2 ? C.stone : C.stone2, 0.02, T + Math.PI / 2 + 0.1); } });
    /* 渡船：靠在岸邊，船夫撐篙，兩個人已經坐好 */
    const [bx, bz] = P(5.1, 12.9), ride = act.joint(bx, -0.5, bz, T + 1.0, () => {
      boat(k, 0, 0, 0, {}); person(k, 0, 0.55, { act, ...folk, y: 0.33, pose: 'sit', turn: Math.PI, style: 'bun', top: '#a86a6a', basket: true }); person(k, 0.12, -0.72, { act, ...folk, y: 0.33, pose: 'sit', turn: 0.3, style: 'hat', top: SAND });
      const m = person(k, 0, -1.9, { act, ...folk, y: 0.12, turn: 0.7, style: 'hat', top: INDIGO, pose: 'hold' }); m.g.add(piece(k, 0.12, 0, 0.34, 0, h => h.rod([0.35, -1.1, 0.5], [-0.5, 2.9, -0.5], 0.028, '#b9b45c', 0.011, 6))); act.tick(t => { m.g.rotation.x = Math.sin(t * 0.9) * 0.07; m.g.rotation.z = Math.cos(t * 0.9) * 0.05; });
      piece(k, 0.1, 0.12, 1.45, 0, h => { h.ball(-0.18, 0.24, 0, [0.26, 0.25, 0.22], '#d8c69a', 0.014, 9); h.ball(0.28, 0.2, 0.1, [0.22, 0.21, 0.2], '#cdb98a', 0.014, 9); });
    }); act.tick(t => { ride.position.y = -0.5 + Math.sin(t * 1.2) * 0.045; ride.rotation.z = Math.sin(t * 1.0) * 0.022; });
    piece(k, 0, 0, 0, 0, h => { const [a, b] = P(3.5, 11.6), [c, d] = P(4.7, 12.4); h.rod([a, 0.05, b], [c, -0.02, d], 0.02, C.wood, 0); h.box((a + c) / 2, -0.02, (b + d) / 2, 0.42, 0.07, Math.hypot(c - a, d - b) + 0.8, C.woodPale, 0.018, Math.atan2(c - a, d - b)); const [e, f] = P(2.6, 14.6); h.cyl(e, 0.2, f, 0.09, 0.08, 1.1, C.wood, 0.02, 7); h.rod([e, 0.5, f], [bx - 0.4, 0, bz - 0.9], 0.018, '#d8c69a', 0, 4); });
    /* 河中間：竹筏慢慢划過去 */
    { const a = [205.6, -66], b = [219, -77], g = act.joint(a[0], -0.46, a[1], 0, () => { raft(k, 0, 0, 0, { bench: false, l: 4.6 }); const m = person(k, 0, -1.3, { act, ...folk, far: true, y: 0.16, style: 'hat', top: '#7d94a8', pose: 'hold' }); m.g.add(piece(k, 0, 0, 0.34, 0, h => h.rod([0.3, -0.9, 0.3], [-0.35, 2.7, -0.4], 0.026, '#b9b45c', 0, 5))); person(k, 0, 0.5, { act, ...folk, far: true, y: 0.44, pose: 'sit', style: 'bun', top: '#b98a5a' }); }); act.tick(t => { const u = 0.5 - 0.5 * Math.cos(t * 0.07 + 0.9); g.position.set(a[0] + (b[0] - a[0]) * u, -0.46 + Math.sin(t * 1.4) * 0.03, a[1] + (b[1] - a[1]) * u); g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); }); }
    /* 等船的人和茅草亭 */
    const hut = P(-3.6, 16.6); thatch(k, ...hut, T + 0.25, { w: 3.4 }); person(k, ...P(-4.1, 17.1), { ...folk, turn: T + 0.2, y: 0.48, far: true, pose: 'sit', style: 'bun', hair: '#8b8d92', top: '#6d7f92' }); person(k, ...P(-3, 17), { ...folk, turn: T + 0.5, y: 0.48, far: true, pose: 'sit', s: 0.8, style: 'bob', top: '#c98a6a' });
    person(k, ...P(-0.9, 13.6), { ...folk, turn: T + 1.9, style: 'hat', top: '#7d94a8', load: 'sack' }); person(k, ...P(-1.9, 15.4), { ...folk, turn: T + 1.4, far: true, style: 'short', top: SAND, pose: 'point' });
    act.walk(person(k, 0, 0, { act, ...folk, far: true, style: 'hat', top: INDIGO, load: 'basket' }), [P(-26, 33), P(-13, 22), P(-6, 16.4)], { start: 9.5, speed: 0.62 }); act.walk(person(k, 0, 0, { act, ...folk, far: true, style: 'hat', top: EARTH, load: 'sack' }), [P(-26, 33), P(-13, 22), P(-6, 16.4)], { start: 5.8, speed: 0.62 });
    /* 這一岸：水田、水牛、農舍、竹林 */
    for (const [r, f, w, d] of [[-19, 13, 9, 8], [-30, 20, 10, 9], [-22, 42, 11, 9], [-36, 58, 12, 10]]) paddy(k, ...P(r, f), w, d, { turn: T });
    farmhouse(k, ...P(-27, 60), T + 0.3, { roof: 'straw', wings: 1 }); farmhouse(k, ...P(-46, 34), T + 0.7, { wings: 2 }); ox(k, ...P(-11.4, 28), T + 1.2, { s: 1.05 }); person(k, ...P(-9.8, 29), { ...folk, far: true, turn: T + 1.2, style: 'hat', top: EARTH, s: 0.85 });
    for (const [r, f, s] of [[-13.6, 40, 1.15], [-15.8, 43, 1.25], [-11.2, 46, 1.1], [-33, 66, 1.2], [-8.6, 52, 1.2]]) bamboo(k, ...P(r, f), s, 0, true); banana(k, ...P(-7.2, 19.4), 1.15); banana(k, ...P(-8.6, 21.2), 1); hen(k, ...P(-5.8, 12.8), T + 1, { act, s: 1.1 }); hen(k, ...P(-6.8, 13.6), T - 0.8, { act, s: 1, col: '#e3d6bb', start: 2 });
    grove(k, [[...P(-10.2, 9.6), 1.5]], { cast: true }); grove(k, [[-20, 26, 1.2], [-16, 58, 1.4], [-40, 74, 1.6], [-22, 78, 1.5], [-52, 20, 1.6]].map(([r, f, s]) => [...P(r, f), s]));
    /* 對岸：梯田茶園、農舍 */
    bundle(k, '對岸', () => {
      terraces(k, 262, -178, { r: 40, steps: 7, rise: 2.1, a0: -2.5, a1: 0.5, seg: 20 }); terraces(k, 283, -104, { r: 36, steps: 6, rise: 2, a0: -3, a1: -0.1, seg: 18 }); terraces(k, 236, -236, { r: 30, steps: 5, rise: 1.9, a0: -2.2, a1: 0.9, seg: 14, rows: 1 });
      farmhouse(k, 236.5, -94, -1.15, { wings: 2 }); farmhouse(k, 238, -132, -0.85, { roof: 'straw', wings: 1 }); farmhouse(k, 246, -62, -1.7, { wings: 1 });
      for (const [x, z, s] of [[230, -106, 1.2], [232.6, -108, 1.3], [231, -82, 1.1], [240, -146, 1.3], [234, -146, 1.2], [241, -74, 1.2]]) bamboo(k, x, z, s, 0, true); grove(k, [[228.6, -72, 1.15], [230.6, -128, 1.2], [229, -152, 1.3], [250, -118, 1.4], [252, -80, 1.4], [234, -48, 1.3], [244, -40, 1.5]]);
    }, { cast: false });
    for (const [x, z, t] of [[244.6, -104, -1.2], [246, -112, -1], [243, -150, -0.8]]) person(k, x, z, { ...folk, far: true, turn: t, style: 'hat', top: SAND, creel: true });
    woods(k, Array.from({ length: 44 }, (_, i) => { const u = i / 43, q = (i * 0.618) % 1; return u < 0.55 ? [...P(-96 + u * 170, 128 + q * 24 - u * 20), 3.4 + q * 2.6] : [286 + q * 26, -230 + (u - 0.55) * 480, 3.6 + q * 2.4]; }));
    /* 水邊 */
    patches(k, [[-8, 24, 3.4], [-15, 34, 4], [-5, 7, 2.6], [-24, 28, 4], [-12, 15, 2.4]].map(([r, f, s]) => [...P(r, f), s]));
    tufts(k, 150, q => { const i = 24 + Math.floor(q() * 46), a = LINE[i], b = LINE[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = q() < 0.72 ? 1 : -1, d = s * (10.4 + q() * 3.6), x = a[0] - (b[1] - a[1]) / l * d, z = a[1] + (b[0] - a[0]) / l * d, [c, e] = P(2, 12); return Math.hypot(x - c, z - e) < 2.8 || Math.hypot(x - A[0], z - A[1]) < 9 ? null : [x, z, -0.12]; }, { h: 0.95, cols: ['#a9ab5c', '#879445', '#c3bd7c', '#6e8a45'] }); tufts(k, 110, q => P(-14 + q() * 14, 3 + q() * 18), { h: 0.3, seed: 8 });
    for (const [r, f, s] of [[3.6, 8.4, 1], [4.4, 9.2, 0.6], [2.4, 17, 1.1], [1.5, 20.6, 0.8], [6, 5.4, 0.9]]) rock(k, ...P(r, f), s, { y: -0.36 }); shrub(k, ...P(-0.6, 17.6), 1, { cols: ['#e8b94a', '#eeece4'] }); shrub(k, ...P(-6.4, 10.6), 1.1);
    egret(k, ...P(8.6, 14.4), T + 2.2, { y: -0.52, s: 1.3 }); egret(k, ...P(3.4, 21.4), T + 1.6, { y: -0.46, s: 1.25 }); for (let i = 0; i < 3; i++) duck(k, 0, 0, { act, y: -0.5, s: 1.5, col: i === 1 ? '#a5875b' : '#f4f1ea', path: [P(8, 9), P(10.6, 13), P(12, 18), P(10.4, 17), P(8.8, 13), P(7, 9)], start: i * 1.9 + 1, speed: 0.3 });
    birds(k, act, [226, 17, -120], { r: 15, s: 1.8, n: 5 }); return act.done();
  },
  views: { main: [197.5, 2.6, -36, 214, 0.2, -84, 50], boat: [...at3(0.6, 6.6, 1.5), ...at3(4.6, 13, 0.35), 42], card: [...at3(-1.2, 3.6, 2.6), ...at3(3.4, 14, 0.45), 44] },
};
function at3(r, f, y) { const [x, z] = P(r, f); return [x, y, z]; }
