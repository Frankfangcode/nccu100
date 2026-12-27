/**
 * 1977 年 9 月大水之前的校門，側面掛著木校牌。獨立座標：門在 z = 0，面向 +z 的馬路。
 * 查得到的只有「木製校牌掛在校門側面、高 178 公分」；門柱、圍牆、裡面的樓都是一般 1970 年代台灣校園的樣子，不是考據圖。
 */
import { C, bench, bike, dog, field, flowers, globe, grove, hills, house, icecart, palm, paper, patches, piece, poles, school, shrub, tufts, wall, woods } from '../bits.js';
import { birds, person, rider, troupe } from '../people.js';
import { plaque } from '../landmarks.js';

const SX = -3.2, SY = 1.72;   // 木牌的中心
export default {
  title: '當年的校門與木校牌', bounds: 19, center: [0, -6],
  pins: { sign: [[SX, SY + 0.89, 0.59], [SX, SY - 0.89, 0.59]] },
  build(k) {
    const act = troupe(k), { THREE } = k; hills(k); field(k);
    /* 門前的馬路、門裡的大道 */
    piece(k, 0, 0, 0, 0, h => { h.flat(0, 0.004, 9.4, 160, 9.6, C.road); h.flat(0, 0.008, 3.2, 160, 2.8, '#b3a588'); h.box(0, 0.05, 4.7, 160, 0.14, 0.26, C.stone2, 0); for (let i = -20; i < 20; i++) h.flat(i * 4, 0.012, 9.4, 1.9, 0.14, '#d9d2bd'); });
    { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 46), paper(k, 128, 128, (g, w, h) => { g.fillStyle = '#b5aa93'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { g.fillStyle = ['#a59a83', '#c4baa4', '#ab9f88'][i % 3]; g.fillRect((i * 53.7) % w, (i * 97.3) % h, 3, 3); } g.strokeStyle = '#94896f'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); }, [2, 15])); m.geometry.userData.own = true; m.rotation.x = -Math.PI / 2; m.position.set(0, 0.012, -21); m.receiveShadow = true; m.name = '大道'; k.root.add(m); }
    /* 門柱：洗石子，頂上一顆圓燈；左邊掛木校牌 */
    piece(k, 0, 0, 0, 0, h => { for (const s of [-1, 1]) { h.box(s * 3.2, 0.28, 0, 1.3, 0.56, 1.24, C.stone, 0.035); h.box(s * 3.2, 1.75, 0, 1.06, 3.5, 1.04, C.wall, 0.04); for (const y of [0.62, 2.9]) h.box(s * 3.2, y, 0, 1.1, 0.07, 1.08, C.stone, 0); h.box(s * 3.2, 3.56, 0, 1.36, 0.2, 1.34, C.white, 0.035); h.box(s * 3.2, 3.72, 0, 0.9, 0.14, 0.9, C.stone2, 0.025);
      h.box(s * 5.5, 1.35, 0, 0.7, 2.7, 0.8, C.wall, 0.035); h.box(s * 5.5, 2.78, 0, 0.94, 0.17, 1.04, C.white, 0.03); h.box(s * 4.35, 2.42, 0, 1.6, 0.2, 0.5, C.white, 0.025);
      for (let i = 0; i < 9; i++) h.box(s * 2.62, 1.0, -0.62 - i * 0.29, 0.05, 1.9, 0.05, '#3f6a55', 0.01); for (const y of [0.22, 1.0, 1.86]) h.box(s * 2.62, y, -1.78, 0.07, 0.08, 2.5, '#3f6a55', 0.012); } });
    for (const s of [-1, 1]) globe(k, s * 3.2, 3.78, 0, 0.3); plaque(k, SX, SY, 0.56);
    wall(k, [-26, 0], [-5.9, 0], { h: 1.5 }); wall(k, [5.9, 0], [26, 0], { h: 1.5 });
    /* 門房 */
    piece(k, 7.7, 0, -3.6, 0, h => { h.box(0, 1.25, 0, 2.5, 2.5, 2.3, C.cream, 0.035); h.box(0, 0.4, 0, 2.56, 0.8, 2.36, C.brick, 0); h.box(0, 2.6, 0, 3.2, 0.2, 3, C.white, 0.035); h.box(-0.35, 1.62, 1.17, 1.3, 0.98, 0.08, C.wood2, 0.015); h.face(-0.35, 1.62, 1.215, 1.14, 0.84, C.glass); h.face(-0.35, 1.62, 1.22, 0.06, 0.84, C.wood2); h.at(-1.26, 0, 0, -Math.PI / 2, () => { h.box(0, 1.02, 0, 0.86, 2.02, 0.08, '#5f8a78', 0.015); h.face(0, 1.5, 0.045, 0.5, 0.5, C.glass2); }); });
    /* 裡面：校舍、椰子樹、花圃、國父銅像之類認不出來的東西都不放 */
    school(k, 0, -46, 0, { w: 44, floors: 3, bay: 3.7 }); school(k, -21, -25, Math.PI / 2, { w: 26, floors: 2, roof: C.tile }); school(k, 22, -27, -Math.PI / 2, { w: 24, floors: 2, roof: C.tile });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) palm(k, s * 5.1, -7.5 - i * 8.4, 0.98 + (i % 2) * 0.08, { far: i > 1 }); for (const s of [-1, 1]) for (const z of [-11.7, -20.1]) flowers(k, s * 4.6, z, 1.2, 4.6, ['#d9584a', '#f2c84b', '#e58a8f'], { gap: 0.42, seed: 5 - z });
    grove(k, [[-9.4, -4.6, 1.3], [12.4, -6.4, 1.25]], { cast: true }); grove(k, [[-14, -12, 1.5], [15.6, -15, 1.4], [-27, -5, 1.6], [28, -6, 1.6], [-34, -18, 1.7], [36, -20, 1.7], [-12, -36, 1.3], [13, -37, 1.3]]);
    woods(k, Array.from({ length: 46 }, (_, i) => { const u = i / 45, q = (i * 0.618) % 1; return [-88 + u * 176, -66 - q * 22 - Math.sin(u * 3.14) * 6, 3.2 + q * 2.6]; }));
    patches(k, [[-11, -9, 4], [10, -11, 3.4], [-9, -20, 4], [10, -24, 5], [-18, -3, 3]]);
    shrub(k, -7.3, 0.95, 0.95, { cols: ['#d9584a', '#eeece4'] }); shrub(k, -9.2, 1, 0.8, { far: true }); shrub(k, 6.9, 0.95, 0.9, { cols: ['#f2c84b'], far: true }); tufts(k, 90, R => { const s = R() < 0.5 ? -1 : 1; return [s * (6 + R() * 18), R() < 0.4 ? 0.4 + R() * 0.7 : -1 - R() * 7]; }, { h: 0.34 });
    /* 門口的一天：等人的、騎車的、賣冰的 */
    bike(k, -6.4, 1.6, 1.9); bike(k, -7.5, 1.5, 1.8, { col: '#7a3b34' }); bench(k, 9.8, 1.5, 0); dog(k, 4.7, 2.5, -0.5); icecart(k, 11.4, 3.1, -1.1); poles(k, [[-24, 4.2], [-9.5, 4.2], [17, 4.2], [34, 4.2]], { h: 7 });
    person(k, 10.3, 2.5, { turn: -0.7, style: 'hat', top: '#8fb0c4', pants: '#5d5548', far: true }); person(k, 9.2, 2.6, { turn: 1.3, s: 0.82, top: '#e2a24a', pants: '#4a5570', far: true });
    person(k, 5.2, 1.3, { turn: -0.5, top: '#eeece4', pants: '#4a5570', bell: true, style: 'side', bag: '#7c8a55', pose: 'read' });
    act.walk(person(k, 0, 0, { act, top: '#eeece4', skirt: '#33466e', style: 'bob', bag: '#6d7a4c' }), [[0.75, 3.6], [0.3, -4], [0.6, -30]], { start: 3.5, speed: 0.8 }); act.walk(person(k, 0, 0, { act, top: '#d98a94', pants: '#5b4a5e', bell: true, style: 'long' }), [[1.5, 3.9], [1.1, -4], [1.4, -30]], { start: 3.7, speed: 0.8 });
    rider(k, act, [[-1.4, -34], [-1.5, -3], [-1.0, 3], [3, 7.4], [18, 8.6], [40, 8.8]], { start: 27, speed: 2.1, top: '#7fa3c4', style: 'short', pants: '#4b4f5e' }); person(k, 6.4, -2.2, { turn: -0.9, top: '#6f7f5a', pants: '#4b4f45', far: true }); person(k, -2, -17, { turn: 0.3, far: true, top: '#c98a4a', bell: true }); person(k, 2.4, -24, { turn: 2.8, far: true, style: 'bob', skirt: '#7a4a5a' });
    birds(k, act, [-4, 15, -34], { r: 13, s: 1.3 }); house(k, -26, 24, Math.PI, { w: 9 }); return act.done();
  },
  views: { main: [1.6, 1.62, 7.4, -0.4, 1.75, 0, 50], sign: [-1.9, 1.6, 3.7, -3.35, 1.78, 0, 42], card: [0.7, 1.9, 6.2, -1.7, 1.95, 0, 46] },
};
